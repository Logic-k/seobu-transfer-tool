//! 클라우드 AI 연결(선택 기능).
//!
//! - 정해 둔 회사의 https 주소로만 보낸다. 주소는 화면에서 바꿀 수 없다.
//! - API 키는 Windows 자격 증명 관리자에 저장하고, 화면(웹) 쪽으로 돌려주지 않는다.

use std::time::Duration;

use anthropic::types::beta::messages::{
    BetaContentBlock, BetaFallbacksParam, BetaMessageParam, BetaStopReason, MessageCreateParams,
};
use anthropic::types::models::ModelListParams;
use anthropic::{ApiErrorKind, CallError};
use serde::Deserialize;

const KEY_SERVICE: &str = "SeobuTransferTool/cloud-ai";
const MAX_TOKENS: i64 = 16_000;
const CUT_NOTE: &str = "\n\n(답변이 길어 여기서 잘렸습니다)";

#[derive(Clone, Copy, Debug, PartialEq)]
enum Provider {
    Anthropic,
    OpenAi,
    Gemini,
}

impl Provider {
    fn parse(id: &str) -> Result<Self, String> {
        match id {
            "anthropic" => Ok(Self::Anthropic),
            "openai" => Ok(Self::OpenAi),
            "gemini" => Ok(Self::Gemini),
            _ => Err(format!("지원하지 않는 클라우드 AI입니다: {id}")),
        }
    }

    fn id(self) -> &'static str {
        match self {
            Self::Anthropic => "anthropic",
            Self::OpenAi => "openai",
            Self::Gemini => "gemini",
        }
    }

    fn base_url(self) -> &'static str {
        match self {
            Self::Anthropic => "https://api.anthropic.com",
            Self::OpenAi => "https://api.openai.com/v1",
            Self::Gemini => "https://generativelanguage.googleapis.com/v1beta/openai",
        }
    }
}

// ───────────────────────── API 키 ─────────────────────────

fn key_entry(p: Provider) -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEY_SERVICE, p.id())
        .map_err(|e| format!("Windows 자격 증명 관리자를 열 수 없습니다: {e}"))
}

fn load_key(p: Provider) -> Result<Option<String>, String> {
    match key_entry(p)?.get_password() {
        Ok(k) => Ok(Some(k)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(format!("API 키 읽기 실패: {e}")),
    }
}

fn require_key(p: Provider) -> Result<String, String> {
    load_key(p)?.ok_or_else(|| "먼저 API 키를 저장해 주세요.".to_string())
}

fn clean_key(raw: &str) -> Result<&str, String> {
    let key = raw.trim();
    if !(16..=400).contains(&key.len()) || !key.chars().all(|c| c.is_ascii_graphic()) {
        return Err("API 키 형식이 올바르지 않습니다. 키만 그대로 붙여 넣어 주세요.".to_string());
    }
    Ok(key)
}

#[tauri::command]
pub fn cloud_ai_save_key(provider: String, api_key: String) -> Result<(), String> {
    let p = Provider::parse(&provider)?;
    key_entry(p)?
        .set_password(clean_key(&api_key)?)
        .map_err(|e| format!("API 키 저장 실패: {e}"))
}

#[tauri::command]
pub fn cloud_ai_has_key(provider: String) -> Result<bool, String> {
    Ok(load_key(Provider::parse(&provider)?)?.is_some())
}

#[tauri::command]
pub fn cloud_ai_delete_key(provider: String) -> Result<(), String> {
    match key_entry(Provider::parse(&provider)?)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("API 키 삭제 실패: {e}")),
    }
}

// ───────────────────────── 모델 목록 · 질의 ─────────────────────────

#[tauri::command]
pub async fn cloud_ai_list_models(provider: String) -> Result<Vec<String>, String> {
    let p = Provider::parse(&provider)?;
    let key = require_key(p)?;
    match p {
        Provider::Anthropic => claude_models(&claude_client(&key)?).await,
        _ => compat_models(&https_client()?, p, p.base_url(), &key).await,
    }
}

#[tauri::command]
pub async fn cloud_ai_chat(
    provider: String,
    model: String,
    system_prompt: String,
    user_prompt: String,
) -> Result<String, String> {
    let p = Provider::parse(&provider)?;
    let model = model.trim();
    if model.is_empty() {
        return Err("클라우드 AI 모델을 먼저 선택하세요.".to_string());
    }
    let key = require_key(p)?;
    match p {
        Provider::Anthropic => {
            claude_chat(&claude_client(&key)?, model, &system_prompt, &user_prompt).await
        }
        _ => {
            compat_chat(&https_client()?, p.base_url(), &key, model, &system_prompt, &user_prompt)
                .await
        }
    }
}

fn status_message(status: u16, detail: &str) -> String {
    let detail: String = detail.chars().take(300).collect();
    match status {
        // 오류 본문에 키 일부가 섞여 올 수 있어 401·403은 본문을 보여 주지 않는다.
        401 | 403 => "API 키가 맞지 않거나 권한이 없습니다. 키를 다시 저장해 주세요.".to_string(),
        402 => "API 잔액 또는 결제 설정을 확인해 주세요.".to_string(),
        404 => "선택한 모델을 쓸 수 없습니다. 모델 목록을 다시 불러와 골라 주세요.".to_string(),
        429 => "사용 한도를 넘었거나 잔액이 부족합니다. 잠시 뒤 다시 시도하거나 결제 상태를 확인해 주세요."
            .to_string(),
        500.. => format!("클라우드 AI 쪽 일시 오류입니다 (HTTP {status}). 잠시 뒤 다시 시도해 주세요."),
        _ => format!("클라우드 AI 오류 (HTTP {status}): {detail}"),
    }
}

// Claude: 공식 Rust SDK

fn claude_client(key: &str) -> Result<anthropic::Client, String> {
    // 환경변수(다른 주소·키)를 읽지 않는 기본 생성자를 쓰고 주소를 못 박는다.
    anthropic::Client::builder()
        .api_key(key)
        .base_url(Provider::Anthropic.base_url())
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|e| format!("Claude 연결 준비 실패: {e}"))
}

fn claude_error(e: CallError) -> String {
    match e {
        CallError::Api(e) if e.kind() == ApiErrorKind::Authentication => status_message(401, ""),
        CallError::Api(e) => status_message(e.status().as_u16(), e.message().unwrap_or("")),
        CallError::Timeout(_) => "클라우드 AI 응답 시간이 초과되었습니다.".to_string(),
        CallError::Connection(_) => {
            "클라우드 AI에 연결하지 못했습니다. 인터넷이나 기관 방화벽을 확인해 주세요.".to_string()
        }
        other => format!("Claude 응답 처리 실패: {other}"),
    }
}

async fn claude_models(client: &anthropic::Client) -> Result<Vec<String>, String> {
    let mut pager = client.models().list(ModelListParams::new()).auto_pager();
    let mut ids = Vec::new();
    while let Some(m) = pager.try_next().await.map_err(claude_error)? {
        ids.push(m.id);
    }
    Ok(ids)
}

/// 안전 분류기가 거절하면 서버가 다른 Claude 모델로 이어 답하게 하는 기능을 받는 모델
fn supports_fallback(model: &str) -> bool {
    [
        "claude-fable-5-2",
        "claude-fable-5-1",
        "claude-opus-5-6",
        "claude-opus-5-5",
        "claude-opus-5",
        "claude-sonnet-5-6",
        "claude-sonnet-5-5",
    ]
    .contains(&model)
}

async fn claude_chat(
    client: &anthropic::Client,
    model: &str,
    system: &str,
    user: &str,
) -> Result<String, String> {
    let mut params =
        MessageCreateParams::new(model, [BetaMessageParam::user(user)], MAX_TOKENS).system(system);
    if supports_fallback(model) {
        params = params
            .add_beta("server-side-fallback-2026-07-01")
            .fallbacks(BetaFallbacksParam::Default);
    }
    let message = client
        .beta()
        .messages()
        .create(params)
        .await
        .map_err(claude_error)?;
    if message.stop_reason == Some(BetaStopReason::Refusal) {
        return Err("Claude가 안전 정책에 따라 이 질문에 답하지 않았습니다. 표현을 바꿔 보세요.".into());
    }
    let mut text: String = message
        .content
        .iter()
        .filter_map(|b| match b {
            BetaContentBlock::Text(t) => Some(t.text.as_str()),
            _ => None,
        })
        .collect();
    if message.stop_reason == Some(BetaStopReason::MaxTokens) {
        text.push_str(CUT_NOTE);
    }
    non_empty(text)
}

fn non_empty(text: String) -> Result<String, String> {
    if text.trim().is_empty() {
        return Err("클라우드 AI가 빈 답을 보냈습니다. 다시 시도해 주세요.".to_string());
    }
    Ok(text)
}

// OpenAI · Gemini: OpenAI 호환 형식

fn https_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))
}

async fn send_json<T: serde::de::DeserializeOwned>(
    req: reqwest::RequestBuilder,
) -> Result<T, String> {
    let resp = req.send().await.map_err(|e| {
        if e.is_timeout() {
            "클라우드 AI 응답 시간이 초과되었습니다.".to_string()
        } else {
            "클라우드 AI에 연결하지 못했습니다. 인터넷이나 기관 방화벽을 확인해 주세요.".to_string()
        }
    })?;
    let status = resp.status();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("클라우드 AI 응답 수신 실패: {e}"))?;
    if !status.is_success() {
        let json: serde_json::Value = serde_json::from_str(&body).unwrap_or_default();
        // Gemini는 오류를 배열로 감싸 보내기도 한다.
        let err = json.get(0).unwrap_or(&json);
        let detail = err["error"]["message"].as_str().unwrap_or("");
        return Err(status_message(status.as_u16(), detail));
    }
    serde_json::from_str(&body).map_err(|e| format!("클라우드 AI 응답 형식 오류: {e}"))
}

#[derive(Deserialize)]
struct ModelList {
    data: Vec<ModelId>,
}

#[derive(Deserialize)]
struct ModelId {
    id: String,
}

/// 목록에 섞여 오는 그림·음성·임베딩 모델을 뺀다.
fn is_text_model(p: Provider, id: &str) -> bool {
    let family = match p {
        Provider::OpenAi => {
            id.starts_with("gpt-")
                || id.starts_with("chatgpt-")
                || (id.starts_with('o') && id[1..].starts_with(|c: char| c.is_ascii_digit()))
        }
        _ => id.starts_with("gemini-"),
    };
    family
        && ![
            "audio", "realtime", "image", "tts", "transcribe", "embedding", "instruct", "live", "search",
        ]
        .iter()
        .any(|w| id.contains(w))
}

async fn compat_models(
    client: &reqwest::Client,
    p: Provider,
    base: &str,
    key: &str,
) -> Result<Vec<String>, String> {
    let list: ModelList = send_json(client.get(format!("{base}/models")).bearer_auth(key)).await?;
    let mut ids: Vec<String> = list
        .data
        .into_iter()
        .map(|m| m.id.trim_start_matches("models/").to_string())
        .filter(|id| is_text_model(p, id))
        .collect();
    ids.sort_by(|a, b| b.cmp(a));
    Ok(ids)
}

#[derive(Deserialize)]
struct ChatResp {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: ChoiceMessage,
    finish_reason: Option<String>,
}

#[derive(Deserialize)]
struct ChoiceMessage {
    content: Option<String>,
}

async fn compat_chat(
    client: &reqwest::Client,
    base: &str,
    key: &str,
    model: &str,
    system: &str,
    user: &str,
) -> Result<String, String> {
    let body = serde_json::json!({
        "model": model,
        "messages": [
            { "role": "system", "content": system },
            { "role": "user", "content": user },
        ],
    });
    let req = client
        .post(format!("{base}/chat/completions"))
        .bearer_auth(key)
        .json(&body);
    let resp: ChatResp = send_json(req).await?;
    let choice = resp
        .choices
        .into_iter()
        .next()
        .ok_or_else(|| "클라우드 AI가 답을 보내지 않았습니다.".to_string())?;
    let mut text = choice.message.content.unwrap_or_default();
    if choice.finish_reason.as_deref() == Some("length") {
        text.push_str(CUT_NOTE);
    }
    non_empty(text)
}

#[cfg(test)]
mod tests {
    use super::*;
    use anthropic::transport::mock::MockHttpClient;
    use anthropic::types::beta::messages::BetaMessage;
    use std::io::{Read, Write};

    /// 요청 하나를 받아 정해진 답을 돌려주는 가짜 서버. 받은 요청 원문을 돌려준다.
    fn fake_server(status: &str, body: &str) -> (String, std::thread::JoinHandle<String>) {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let reply = format!(
            "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        let handle = std::thread::spawn(move || {
            let (mut s, _) = listener.accept().unwrap();
            let mut buf = vec![0u8; 65536];
            let n = s.read(&mut buf).unwrap();
            s.write_all(reply.as_bytes()).unwrap();
            String::from_utf8_lossy(&buf[..n]).to_string()
        });
        (base, handle)
    }

    fn plain_client() -> reqwest::Client {
        crate::ensure_tls_provider();
        reqwest::Client::builder().no_proxy().build().unwrap()
    }

    #[test]
    fn rejects_unknown_providers_and_malformed_keys() {
        assert!(Provider::parse("https://evil.example.com").is_err());
        assert!(clean_key("짧음").is_err());
        assert!(clean_key("키: sk-abcdefghijklmnop").is_err());
        assert_eq!(clean_key(" sk-abcdefghijklmnop\n").unwrap(), "sk-abcdefghijklmnop");
        for p in [Provider::Anthropic, Provider::OpenAi, Provider::Gemini] {
            assert!(p.base_url().starts_with("https://"));
        }
    }

    #[test]
    fn compat_provider_lists_text_models_and_hides_key_on_auth_error() {
        tauri::async_runtime::block_on(async {
            let (base, _h) = fake_server(
                "200 OK",
                r#"{"data":[{"id":"models/gemini-3.8-flash"},{"id":"models/gemini-embedding-2"},{"id":"models/gemini-2.5-flash-image"}]}"#,
            );
            let ids = compat_models(&plain_client(), Provider::Gemini, &base, "k").await;
            assert_eq!(ids.unwrap(), vec!["gemini-3.8-flash"]);

            let (base, h) = fake_server(
                "401 Unauthorized",
                r#"{"error":{"message":"Incorrect API key provided: sk-secret"}}"#,
            );
            let err = compat_chat(&plain_client(), &base, "sk-secret", "m", "s", "u").await;
            assert!(!err.unwrap_err().contains("sk-secret"));
            assert!(h.join().unwrap().starts_with("POST /chat/completions"));
        });
    }

    #[test]
    fn claude_sends_fallback_only_to_supported_models_and_reports_refusal() {
        tauri::async_runtime::block_on(async {
            let api = MockHttpClient::new();
            api.push_message(BetaMessage::mock("답변"));
            let ans = claude_chat(&api.client(), "claude-opus-5-6", "규정", "질문").await;
            assert_eq!(ans.unwrap(), "답변");
            assert_eq!(api.last_request().json()["fallbacks"], "default");

            api.push_message(BetaMessage::mock("답변"));
            claude_chat(&api.client(), "claude-haiku-5-5", "규정", "질문").await.unwrap();
            assert!(api.last_request().json().get("fallbacks").is_none());

            let mut refused = BetaMessage::mock("");
            refused.stop_reason = Some(BetaStopReason::Refusal);
            api.push_message(refused);
            assert!(claude_chat(&api.client(), "claude-opus-5-6", "규정", "질문").await.is_err());
        });
    }
}
