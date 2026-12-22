use std::fs;
use std::path::PathBuf;
use std::time::Duration;
use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

mod cloud_ai;
mod local_runtime;

use local_runtime::{OllamaTags, OpenAiModels, RuntimeState};

fn validate_external_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("허용되지 않는 URL 형식입니다.".to_string());
    }
    let lower = trimmed.to_lowercase();
    let without_scheme = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))
        .unwrap_or("");
    let host = without_scheme
        .split('/')
        .next()
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("");

    let allowed = host == "pen.go.kr"
        || host.ends_with(".pen.go.kr")
        || host == "law.go.kr"
        || host.ends_with(".law.go.kr")
        || host == "edurecruit.go.kr"
        || host.ends_with(".edurecruit.go.kr")
        || host == "neis.go.kr"
        || host.ends_with(".neis.go.kr")
        || host == "moe.go.kr"
        || host.ends_with(".moe.go.kr")
        || host == "github.com"
        || host.ends_with(".github.com");

    if !allowed {
        return Err(format!("허용되지 않은 외부 도메인입니다: {host}"));
    }
    Ok(trimmed.to_string())
}

fn validate_localhost_url(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("로컬 AI 주소는 http:// 로 시작해야 합니다.".to_string());
    }
    let without_scheme = trimmed
        .strip_prefix("http://")
        .or_else(|| trimmed.strip_prefix("https://"))
        .unwrap_or("");
    let host_port = without_scheme.split('/').next().unwrap_or("");
    let host = host_port.split(':').next().unwrap_or("").to_lowercase();

    if host != "127.0.0.1" && host != "localhost" {
        return Err("보안상 로컬 AI는 127.0.0.1 또는 localhost 주소만 허용됩니다.".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_autorag_url(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err("AutoRAG 서버 주소는 http:// 또는 https:// 로 시작해야 합니다.".to_string());
    }
    let without_scheme = trimmed
        .strip_prefix("http://")
        .or_else(|| trimmed.strip_prefix("https://"))
        .unwrap_or("");
    let authority = without_scheme.split('/').next().unwrap_or("");
    let host_only = if authority.starts_with('[') {
        authority
            .split(']')
            .next()
            .unwrap_or("")
            .trim_start_matches('[')
            .to_lowercase()
    } else {
        authority.split(':').next().unwrap_or("").to_lowercase()
    };

    let is_private_ip = host_only
        .parse::<std::net::Ipv4Addr>()
        .map(|ip| ip.is_loopback() || ip.is_private())
        .unwrap_or(false);

    let allowed = !host_only.is_empty()
        && (host_only == "localhost"
            || host_only == "::1"
            || is_private_ip
            || host_only.ends_with(".local")
            || host_only.starts_with("homedroid"));

    if !allowed {
        return Err(format!(
            "보안상 AutoRAG 서버는 로컬(127.0.0.1/localhost) 또는 사설망(192.168.x.x·10.x.x.x·homedroid) 주소만 허용됩니다: {host_only}"
        ));
    }
    Ok(trimmed.to_string())
}

fn validate_homedroid_sync_url(base_url: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    let is_https = trimmed.starts_with("https://");
    let is_http = trimmed.starts_with("http://");
    if !is_https && !is_http {
        return Err("HomeDroid 동기화 주소는 https:// 또는 http:// 로 시작해야 합니다.".to_string());
    }
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or("");
    let authority = without_scheme.split('/').next().unwrap_or("");
    let host_only = if authority.starts_with('[') {
        authority
            .split(']')
            .next()
            .unwrap_or("")
            .trim_start_matches('[')
            .to_lowercase()
    } else {
        authority.split(':').next().unwrap_or("").to_lowercase()
    };

    if host_only.is_empty() {
        return Err("올바른 HomeDroid 서버 주소를 입력하세요.".to_string());
    }

    if host_only.ends_with(".ts.net") {
        if !is_https {
            return Err("Tailscale Funnel(*.ts.net) 주소는 보안상 https:// 만 허용됩니다.".to_string());
        }
        return Ok(trimmed.to_string());
    }

    let ipv4_parsed = host_only.parse::<std::net::Ipv4Addr>().ok();
    let is_private_or_tailnet_ip = ipv4_parsed
        .map(|ip| {
            let oct = ip.octets();
            let is_cgnat = oct[0] == 100 && (64..=127).contains(&oct[1]);
            ip.is_loopback() || ip.is_private() || is_cgnat
        })
        .unwrap_or(false);

    let allowed = host_only == "localhost"
        || host_only == "::1"
        || is_private_or_tailnet_ip
        || host_only.ends_with(".local")
        || host_only.starts_with("homedroid");

    if !allowed {
        return Err(format!(
            "보안상 Tailscale Funnel(https://*.ts.net), Tailnet(100.64~127.*), 사설망(192.168.*·10.*) 또는 localhost만 허용됩니다: {host_only}"
        ));
    }
    Ok(trimmed.to_string())
}

fn validate_jev_url(endpoint: &str) -> Result<String, String> {
    let trimmed = endpoint.trim();
    if !trimmed.starts_with("https://") {
        return Err("Jev API 주소는 https:// 만 허용됩니다.".to_string());
    }
    let lower = trimmed.to_lowercase();
    let without_scheme = lower.strip_prefix("https://").unwrap_or("");
    let host = without_scheme
        .split('/')
        .next()
        .unwrap_or("")
        .split(':')
        .next()
        .unwrap_or("");
    if host != "api.typesafe.ai" && host != "jevtypesafeai.com" {
        return Err(format!("허용되지 않은 Jev API 호스트입니다: {host}"));
    }
    Ok(trimmed.to_string())
}

fn parse_jev_key_file(content: &str) -> Option<String> {
    let cleaned = content.trim_start_matches('\u{feff}').trim();
    let first = cleaned.lines().next()?.trim();
    if first.is_empty() {
        return None;
    }
    if let Some((left, right)) = first.split_once('=') {
        if !left.trim().is_empty() && !first.starts_with("api_") && !first.starts_with("jv_") {
            let val = right.trim().trim_matches('"').trim_matches('\'').trim();
            return if val.is_empty() { None } else { Some(val.to_string()) };
        }
    }
    Some(first.to_string())
}

fn sanitize_filename(name: &str) -> String {
    let base = PathBuf::from(name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("export.bin")
        .to_string();
    base.chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ => c,
        })
        .collect()
}

fn resolve_unique_download_path(app: &tauri::AppHandle, file_name: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .download_dir()
        .map_err(|e| format!("다운로드 폴더 확인 실패: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("다운로드 폴더 생성 실패: {e}"))?;

    let clean = sanitize_filename(file_name);
    let candidate = dir.join(&clean);
    if !candidate.exists() {
        return Ok(candidate);
    }

    let path_obj = PathBuf::from(&clean);
    let stem = path_obj
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("file");
    let ext = path_obj
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("");

    for i in 1..=99 {
        let numbered = if ext.is_empty() {
            format!("{stem}_{i}")
        } else {
            format!("{stem}_{i}.{ext}")
        };
        let p = dir.join(numbered);
        if !p.exists() {
            return Ok(p);
        }
    }
    Ok(candidate)
}

#[tauri::command]
fn open_external_url(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let safe = validate_external_url(&url)?;
    app.opener()
        .open_url(safe, None::<&str>)
        .map_err(|e| format!("브라우저 열기 실패: {e}"))
}

fn validate_personal_http_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if trimmed.is_empty()
        || trimmed.chars().any(|c| c.is_whitespace() || c.is_control())
        || !(trimmed.starts_with("https://") || trimmed.starts_with("http://"))
    {
        return Err("http:// 또는 https:// 형식의 올바른 웹 주소만 열 수 있습니다.".to_string());
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
fn open_personal_url(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let safe = validate_personal_http_url(&url)?;
    app.opener()
        .open_url(safe, None::<&str>)
        .map_err(|e| format!("개인 링크 열기 실패: {e}"))
}

#[derive(Serialize, Debug, PartialEq)]
struct LiveBoardNotice {
    #[serde(rename = "boardId")]
    board_id: String,
    #[serde(rename = "nttSn")]
    ntt_sn: String,
    title: String,
    date: String,
    url: String,
    #[serde(rename = "isNotice")]
    is_notice: bool,
}

fn resolve_official_board(board_id: &str) -> Option<(&'static str, &'static str)> {
    match board_id {
        "seobu_elem_hr" => Some((
            "https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9883&bbsId=3653",
            "https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=",
        )),
        "seobu_notice" => Some((
            "https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9479&bbsId=3602",
            "https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9479&bbsId=3602&nttSn=",
        )),
        "seobu_elem_edu" => Some((
            "https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=9884&bbsId=3654",
            "https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9884&bbsId=3654&nttSn=",
        )),
        "seobu_recruit" => Some((
            "https://home.pen.go.kr/seobu/na/ntt/selectNttList.do?mi=15979&bbsId=4754",
            "https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=15979&bbsId=4754&nttSn=",
        )),
        "pen_dep10_hr" => Some((
            "https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596",
            "https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31203&bbsId=2596&nttSn=",
        )),
        "pen_dep10_edu" => Some((
            "https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31202&bbsId=2588",
            "https://www.pen.go.kr/dep10/na/ntt/selectNttInfo.do?mi=31202&bbsId=2588&nttSn=",
        )),
        "pen_recruit_temp" => Some((
            "https://www.pen.go.kr/main/na/ntt/selectNttList.do?mi=30367&bbsId=2364",
            "https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=",
        )),
        _ => None,
    }
}

fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    let decoded = out
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&nbsp;", " ")
        .replace("&#x27;", "'");
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn extract_attr_digits(fragment: &str, attr: &str) -> Option<String> {
    let idx = fragment.find(attr)?;
    let rest = &fragment[idx + attr.len()..];
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    if digits.is_empty() {
        None
    } else {
        Some(digits)
    }
}

fn extract_date_yyyy_mm_dd(text: &str) -> String {
    let bytes = text.as_bytes();
    if bytes.len() < 10 {
        return String::new();
    }
    for i in 0..=bytes.len() - 10 {
        let slice = &bytes[i..i + 10];
        if slice[0] == b'2'
            && slice[1] == b'0'
            && slice[2].is_ascii_digit()
            && slice[3].is_ascii_digit()
            && (slice[4] == b'.' || slice[4] == b'-')
            && slice[5].is_ascii_digit()
            && slice[6].is_ascii_digit()
            && (slice[7] == b'.' || slice[7] == b'-')
            && slice[8].is_ascii_digit()
            && slice[9].is_ascii_digit()
        {
            if let Ok(s) = std::str::from_utf8(slice) {
                return s.to_string();
            }
        }
    }
    String::new()
}

fn clean_board_title(raw: &str) -> String {
    let mut title = strip_html_tags(raw);
    loop {
        let trimmed = title.trim_end();
        if let Some(stripped) = trimmed.strip_suffix("새글") {
            title = stripped.trim_end().to_string();
        } else {
            break;
        }
    }
    title
}

fn parse_pen_board_html(board_id: &str, detail_base: &str, html: &str) -> Vec<LiveBoardNotice> {
    let mut results = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let mut page_cursor = html;

    while let Some(tb_start) = page_cursor.find("<tbody") {
        let after_tb = &page_cursor[tb_start..];
        let tb_end = after_tb.find("</tbody>").unwrap_or(after_tb.len());
        let body = &after_tb[..tb_end];
        page_cursor = if tb_end < after_tb.len() {
            &after_tb[tb_end + 8..]
        } else {
            ""
        };

        let mut cursor = body;
        while let Some(tr_start) = cursor.find("<tr") {
            let after_start = &cursor[tr_start..];
            let tr_end = after_start.find("</tr>").unwrap_or(after_start.len());
            let row = &after_start[..tr_end];
            cursor = if tr_end < after_start.len() {
                &after_start[tr_end + 5..]
            } else {
                ""
            };

            if row.contains("비밀글") {
                continue;
            }

            let ntt_sn = extract_attr_digits(row, "data-id=\"")
                .or_else(|| extract_attr_digits(row, "nttSn="));
            let Some(sn) = ntt_sn else {
                continue;
            };

            let anchor_slice = if let Some(btn_pos) = row.find("nttInfoBtn") {
                let open_a = row[..btn_pos].rfind("<a").unwrap_or(0);
                &row[open_a..]
            } else if let Some(open_a) = row.find("<a") {
                &row[open_a..]
            } else {
                continue;
            };

            let Some(tag_close) = anchor_slice.find('>') else {
                continue;
            };
            let after_tag = &anchor_slice[tag_close + 1..];
            let Some(close_a) = after_tag.find("</a>") else {
                continue;
            };
            let title = clean_board_title(&after_tag[..close_a]);
            if title.is_empty() {
                continue;
            }

            let is_notice = row.contains("sttus_blue") || row.contains(">공지<");
            let date = extract_date_yyyy_mm_dd(row);
            if !seen.insert(sn.clone()) {
                continue;
            }

            results.push(LiveBoardNotice {
                board_id: board_id.to_string(),
                ntt_sn: sn.clone(),
                title,
                date,
                url: format!("{detail_base}{sn}"),
                is_notice,
            });

            if results.len() >= 20 {
                return results;
            }
        }
    }

    results
}

fn ensure_tls_provider() {
    static INIT: std::sync::Once = std::sync::Once::new();
    INIT.call_once(|| {
        #[allow(deprecated)]
        let _ = rustls::crypto::ring::default_provider().install_default();
    });
}

#[tauri::command]
async fn fetch_pen_board_notices(board_id: String) -> Result<Vec<LiveBoardNotice>, String> {
    ensure_tls_provider();
    let (list_url, detail_base) = resolve_official_board(board_id.trim())
        .ok_or_else(|| format!("지원하지 않는 공식 게시판 ID입니다: {board_id}"))?;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))?;

    let resp = client
        .get(list_url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) SeobuTransferTool/1.0",
        )
        .send()
        .await
        .map_err(|e| format!("교육청 홈페이지 접속 실패 (네트워크·방화벽 확인): {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("교육청 게시판 응답 오류: HTTP {}", resp.status()));
    }

    let html = resp
        .text()
        .await
        .map_err(|e| format!("게시판 본문 수신 실패: {e}"))?;

    Ok(parse_pen_board_html(board_id.trim(), detail_base, &html))
}

#[tauri::command]
fn save_to_downloads(
    app: tauri::AppHandle,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    let dest = resolve_unique_download_path(&app, &file_name)?;
    fs::write(&dest, &bytes).map_err(|e| format!("파일 저장 실패: {e}"))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
fn open_downloads_folder(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app
        .path()
        .download_dir()
        .map_err(|e| format!("다운로드 폴더 확인 실패: {e}"))?;
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("탐색기 실행 실패: {e}"))?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        app.opener()
            .open_path(dir.to_string_lossy().to_string(), None::<&str>)
            .map_err(|e| format!("폴더 열기 실패: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn local_ai_list_models(
    app: tauri::AppHandle,
    provider: String,
    base_url: String,
) -> Result<Vec<String>, String> {
    if provider == "managed" {
        return Ok(local_runtime::installed_model_ids(&local_runtime::install_root(&app)?));
    }
    let base = validate_localhost_url(&base_url)?;
    let client = local_runtime::local_client(Duration::from_secs(8))?;

    if provider == "ollama" {
        let resp = client
            .get(format!("{base}/api/tags"))
            .send()
            .await
            .map_err(|e| format!("Ollama 서버({base}) 연결 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Ollama 응답 오류: HTTP {}", resp.status()));
        }
        let parsed: OllamaTags = resp
            .json()
            .await
            .map_err(|e| format!("Ollama 응답 파싱 오류: {e}"))?;
        Ok(local_runtime::usable_ollama_models(parsed))
    } else {
        let resp = client
            .get(format!("{base}/v1/models"))
            .send()
            .await
            .map_err(|e| format!("로컬 AI 서버({base}) 연결 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("서버 응답 오류: HTTP {}", resp.status()));
        }
        let parsed: OpenAiModels = resp
            .json()
            .await
            .map_err(|e| format!("모델 목록 파싱 오류: {e}"))?;
        Ok(local_runtime::usable_openai_models(parsed))
    }
}

#[derive(Serialize)]
struct ChatMsg<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Serialize)]
struct OllamaChatReq<'a> {
    model: &'a str,
    messages: Vec<ChatMsg<'a>>,
    stream: bool,
}

#[derive(Deserialize)]
struct OllamaChatResp {
    message: Option<OllamaMsgContent>,
}

#[derive(Deserialize)]
struct OllamaMsgContent {
    content: Option<String>,
}

#[derive(Serialize)]
struct OpenAiChatReq<'a> {
    model: &'a str,
    messages: Vec<ChatMsg<'a>>,
    temperature: f32,
    #[serde(skip_serializing_if = "Option::is_none")]
    max_tokens: Option<u32>,
}

#[derive(Deserialize)]
struct OpenAiChatResp {
    choices: Option<Vec<OpenAiChoice>>,
}

#[derive(Deserialize)]
struct OpenAiChoice {
    message: Option<OllamaMsgContent>,
    finish_reason: Option<String>,
}

#[tauri::command]
async fn local_ai_chat(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
    provider: String,
    base_url: String,
    model: String,
    system_prompt: String,
    user_prompt: String,
) -> Result<String, String> {
    if model.trim().is_empty() {
        return Err("사용할 로컬 AI 모델을 먼저 선택하세요.".to_string());
    }
    if provider == "ollama" && local_runtime::is_ollama_cloud_name(&model) {
        return Err("이 모델은 Ollama 클라우드에서 실행되어 질문이 외부로 나갑니다. 로컬 모델을 골라 주세요.".to_string());
    }
    let managed = if provider == "managed" {
        let root = local_runtime::install_root(&app)?;
        Some(local_runtime::ensure_running(&state, &root, model.trim()).await?)
    } else {
        None
    };
    let base = match &managed {
        Some(ep) => ep.base_url.clone(),
        None => validate_localhost_url(&base_url)?,
    };
    // 그래픽카드 없는 PC는 규정 발췌를 읽고 답하는 데 몇 분이 걸릴 수 있다.
    let client = local_runtime::local_client(Duration::from_secs(900))?;

    let msgs = vec![
        ChatMsg {
            role: "system",
            content: &system_prompt,
        },
        ChatMsg {
            role: "user",
            content: &user_prompt,
        },
    ];

    if provider == "ollama" {
        let body = OllamaChatReq {
            model: model.trim(),
            messages: msgs,
            stream: false,
        };
        let resp = client
            .post(format!("{base}/api/chat"))
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Ollama 질의 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Ollama 오류: HTTP {}", resp.status()));
        }
        let parsed: OllamaChatResp = resp
            .json()
            .await
            .map_err(|e| format!("Ollama 응답 파싱 오류: {e}"))?;
        Ok(parsed
            .message
            .and_then(|m| m.content)
            .unwrap_or_else(|| "(응답 내용이 비어 있습니다)".to_string()))
    } else {
        let body = OpenAiChatReq {
            model: model.trim(),
            messages: msgs,
            temperature: 0.2,
            max_tokens: managed.as_ref().map(|_| 1200),
        };
        let mut req = client.post(format!("{base}/v1/chat/completions")).json(&body);
        if let Some(ep) = &managed {
            req = req.bearer_auth(&ep.token);
        }
        let resp = req
            .send()
            .await
            .map_err(|e| format!("로컬 AI 질의 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("서버 오류: HTTP {}", resp.status()));
        }
        let parsed: OpenAiChatResp = resp
            .json()
            .await
            .map_err(|e| format!("응답 파싱 오류: {e}"))?;
        let choice = parsed.choices.and_then(|c| c.into_iter().next());
        let cut = choice
            .as_ref()
            .is_some_and(|c| c.finish_reason.as_deref() == Some("length"));
        let mut text = choice
            .and_then(|c| c.message)
            .and_then(|m| m.content)
            .unwrap_or_else(|| "(응답 내용이 비어 있습니다)".to_string());
        if cut {
            text.push_str("\n\n(답변이 길어 여기서 잘렸습니다)");
        }
        Ok(text)
    }
}

#[tauri::command]
async fn typesafe_jev_decide(
    endpoint: String,
    api_key: String,
    payload: serde_json::Value,
) -> Result<serde_json::Value, String> {
    ensure_tls_provider();
    let url = validate_jev_url(&endpoint)?;
    let key = api_key.trim();
    if key.is_empty() {
        return Err("TypeSafe API Key를 먼저 입력하세요.".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 생성 실패: {e}"))?;

    let resp = client
        .post(&url)
        .header("Authorization", format!("Bearer {key}"))
        .header("Content-Type", "application/json")
        .header("User-Agent", "SeobuTransferTool/1.0.2")
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Jev API 요청 실패: {e}"))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Jev 응답 수신 실패: {e}"))?;

    if !status.is_success() {
        let preview: String = text.chars().take(300).collect();
        return Err(format!("Jev API 오류 (HTTP {status}): {preview}"));
    }

    serde_json::from_str::<serde_json::Value>(&text)
        .map_err(|e| format!("Jev JSON 파싱 실패: {e}"))
}

#[tauri::command]
fn detect_local_jev_key() -> Result<Option<String>, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(p) = exe.parent() {
            candidates.push(p.join("JEV_Key1.txt"));
            if let Some(pp) = p.parent() {
                candidates.push(pp.join("JEV_Key1.txt"));
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd.join("JEV_Key1.txt"));
    }

    for path in candidates {
        if path.is_file() {
            if let Ok(raw) = fs::read_to_string(&path) {
                if let Some(parsed) = parse_jev_key_file(&raw) {
                    return Ok(Some(parsed));
                }
            }
        }
    }
    Ok(None)
}

#[tauri::command]
async fn autorag_request(
    base_url: String,
    path: String,
    method: String,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let safe_base = validate_autorag_url(&base_url)?;
    let clean_path = path.trim();
    if !clean_path.starts_with('/')
        || clean_path.contains("..")
        || clean_path.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err("잘못된 AutoRAG API 경로입니다.".to_string());
    }
    let url = format!("{safe_base}{clean_path}");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 생성 실패: {e}"))?;

    let resp = match method.trim().to_uppercase().as_str() {
        "GET" => client
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("AutoRAG 서버 연결 실패 ({url}): {e}"))?,
        "POST" => client
            .post(&url)
            .json(&body.unwrap_or_else(|| serde_json::json!({})))
            .send()
            .await
            .map_err(|e| format!("AutoRAG 서버 연결 실패 ({url}): {e}"))?,
        other => return Err(format!("지원하지 않는 HTTP 메서드입니다: {other}")),
    };

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("AutoRAG 응답 읽기 실패: {e}"))?;
    if !status.is_success() {
        return Err(format!("AutoRAG HTTP {}: {text}", status.as_u16()));
    }

    serde_json::from_str::<serde_json::Value>(&text)
        .map_err(|e| format!("AutoRAG JSON 파싱 실패: {e}"))
}

#[tauri::command]
async fn homedroid_sync_request(
    base_url: String,
    path: String,
    method: String,
    token: Option<String>,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let safe_base = validate_homedroid_sync_url(&base_url)?;
    let clean_path = path.trim();
    if !clean_path.starts_with('/')
        || clean_path.contains("..")
        || clean_path.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err("잘못된 HomeDroid API 경로입니다.".to_string());
    }
    let url = format!("{safe_base}{clean_path}");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 생성 실패: {e}"))?;

    let method_upper = method.trim().to_uppercase();
    let mut req = match method_upper.as_str() {
        "GET" => client.get(&url),
        "POST" => client.post(&url).json(&body.unwrap_or_else(|| serde_json::json!({}))),
        "PATCH" => client.patch(&url).json(&body.unwrap_or_else(|| serde_json::json!({}))),
        "DELETE" => client.delete(&url),
        other => return Err(format!("지원하지 않는 HTTP 메서드입니다: {other}")),
    };

    if let Some(tok) = token {
        let t = tok.trim();
        if !t.is_empty() {
            req = req.header("Authorization", format!("Bearer {t}"));
        }
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("HomeDroid 서버 연결 실패 ({url}): {e}"))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("HomeDroid 응답 읽기 실패: {e}"))?;
    if !status.is_success() {
        return Err(format!("HomeDroid HTTP {}: {text}", status.as_u16()));
    }

    if text.trim().is_empty() {
        return Ok(serde_json::json!({ "ok": true }));
    }

    serde_json::from_str::<serde_json::Value>(&text)
        .map_err(|e| format!("HomeDroid JSON 파싱 실패: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    ensure_tls_provider();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(RuntimeState::default())
        .invoke_handler(tauri::generate_handler![
            open_external_url,
            open_personal_url,
            fetch_pen_board_notices,
            save_to_downloads,
            open_downloads_folder,
            local_ai_list_models,
            local_ai_chat,
            local_runtime::local_ai_status,
            local_runtime::local_ai_detect,
            local_runtime::local_ai_start_app,
            local_runtime::local_ai_install,
            local_runtime::local_ai_cancel_install,
            local_runtime::local_ai_import_files,
            local_runtime::local_ai_runtime_start,
            local_runtime::local_ai_runtime_stop,
            local_runtime::local_ai_uninstall,
            cloud_ai::cloud_ai_save_key,
            cloud_ai::cloud_ai_has_key,
            cloud_ai::cloud_ai_delete_key,
            cloud_ai::cloud_ai_list_models,
            cloud_ai::cloud_ai_chat,
            typesafe_jev_decide,
            detect_local_jev_key,
            autorag_request,
            homedroid_sync_request
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_allowed_official_and_personal_urls() {
        assert!(validate_external_url("https://home.pen.go.kr/seobu/main.do").is_ok());
        assert!(validate_external_url("https://edurecruit.go.kr").is_ok());
        assert!(validate_external_url("https://www.law.go.kr/법령/교육공무원법").is_ok());
        assert!(validate_external_url("https://evil.example.com").is_err());

        assert!(validate_personal_http_url("https://example.org/doc").is_ok());
        assert!(validate_personal_http_url("javascript:alert(1)").is_err());
        assert!(validate_personal_http_url("file:///C:/secret.txt").is_err());
    }

    #[test]
    fn validates_autorag_local_and_private_lan_urls() {
        assert!(validate_autorag_url("http://127.0.0.1:8765").is_ok());
        assert!(validate_autorag_url("http://localhost:8765/").is_ok());
        assert!(validate_autorag_url("http://192.168.0.10:8765").is_ok());
        assert!(validate_autorag_url("http://10.0.0.5:8765").is_ok());
        assert!(validate_autorag_url("http://172.16.5.2:8765").is_ok());
        assert!(validate_autorag_url("http://homedroid.local:8765").is_ok());

        assert!(validate_autorag_url("https://evil.example.com").is_err());
        assert!(validate_autorag_url("http://8.8.8.8:8765").is_err());
        assert!(validate_autorag_url("http://172.32.0.1:8765").is_err());
    }

    #[test]
    fn validates_homedroid_funnel_and_tailnet_urls() {
        assert!(validate_homedroid_sync_url("https://homedroid.tail6815cf.ts.net:8443/").is_ok());
        assert!(validate_homedroid_sync_url("http://100.80.12.34:8095").is_ok());
        assert!(validate_homedroid_sync_url("http://192.168.45.65:8095").is_ok());
        assert!(validate_homedroid_sync_url("http://homedroid:8095").is_ok());
        assert!(validate_homedroid_sync_url("http://127.0.0.1:8096").is_ok());

        assert!(validate_homedroid_sync_url("http://homedroid.tail6815cf.ts.net:8443").is_err());
        assert!(validate_homedroid_sync_url("https://evil.example.com").is_err());
        assert!(validate_homedroid_sync_url("http://8.8.8.8:8095").is_err());
    }

    #[test]
    fn parses_seobu_and_pen_board_rows() {
        let html = r#"
        <table><tbody>
          <tr>
            <td class="mPre"><strong class="sttus_blue">공지</strong></td>
            <td class="ta_l"><a href="javascript:" data-id="1048368" class="nttInfoBtn">
              2027.3.1.자 초등교사 &amp; 전보관련 기초 자료
            </a></td>
            <td>유초등교육지원과</td>
            <td>2026.12.09</td>
          </tr>
          <tr>
            <td>11</td>
            <td class="ta_l"><a href="javascript:" data-id="1048368" class="nttInfoBtn">중복 행</a></td>
            <td>유초등교육지원과</td>
            <td>2026.12.09</td>
          </tr>
          <tr>
            <td>10</td>
            <td class="ta_l"><a href="javascript:" data-id="1046789" class="nttInfoBtn">2027.3.1.자 초등교사 전보특례 요건 공고</a></td>
            <td>유초등교육지원과</td>
            <td>2026.11.25</td>
          </tr>
        </tbody></table>
        "#;

        let items = parse_pen_board_html(
            "seobu_elem_hr",
            "https://home.pen.go.kr/seobu/na/ntt/selectNttInfo.do?mi=9883&bbsId=3653&nttSn=",
            html,
        );
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].ntt_sn, "1048368");
        assert_eq!(items[0].title, "2027.3.1.자 초등교사 & 전보관련 기초 자료");
        assert_eq!(items[0].date, "2026.12.09");
        assert!(items[0].is_notice);
        assert_eq!(items[1].ntt_sn, "1046789");
        assert!(!items[1].is_notice);

        // Multi-tbody, private post skipping, and trailing "새글" cleanup
        let multi_html = r#"
        <table><tbody><tr><th>검색</th></tr></tbody></table>
        <table><tbody>
          <tr>
            <td>1</td>
            <td><em class="hid">비밀글</em><a href="javascript:" data-id="99999" class="nttInfoBtn">비공개글</a></td>
            <td>2026.12.17</td>
          </tr>
          <tr>
            <td>2</td>
            <td><a href="javascript:" data-id="1186789" class="nttInfoBtn">2027학년도 초등 기간제교사 채용 공고 &nbsp;새글</a></td>
            <td>2026.12.17</td>
          </tr>
        </tbody></table>
        "#;
        let recruit_items = parse_pen_board_html(
            "pen_recruit_temp",
            "https://www.pen.go.kr/main/na/ntt/selectNttInfo.do?mi=30367&bbsId=2364&nttSn=",
            multi_html,
        );
        assert_eq!(recruit_items.len(), 1);
        assert_eq!(recruit_items[0].ntt_sn, "1186789");
        assert_eq!(recruit_items[0].title, "2027학년도 초등 기간제교사 채용 공고");
    }

    #[test]
    #[ignore]
    fn live_fetch_seobu_and_pen_boards() {
        for board_id in ["seobu_elem_hr", "pen_dep10_hr", "pen_recruit_temp"] {
            let rows = tauri::async_runtime::block_on(fetch_pen_board_notices(board_id.to_string()))
                .unwrap_or_else(|e| panic!("failed fetching {board_id}: {e}"));
            println!("LIVE {board_id}: {} rows", rows.len());
            for r in rows.iter().take(3) {
                println!("  [{}] {} | {}", r.date, r.ntt_sn, r.title);
            }
            assert!(rows.len() >= 3, "{board_id} returned too few rows: {}", rows.len());
        }
    }
}
