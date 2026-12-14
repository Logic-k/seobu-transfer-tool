use std::fs;
use std::path::PathBuf;
use std::time::Duration;
use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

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

#[derive(Deserialize)]
struct OllamaTagsResp {
    models: Option<Vec<OllamaModel>>,
}

#[derive(Deserialize)]
struct OllamaModel {
    name: String,
}

#[derive(Deserialize)]
struct OpenAiModelsResp {
    data: Option<Vec<OpenAiModel>>,
}

#[derive(Deserialize)]
struct OpenAiModel {
    id: String,
}

#[tauri::command]
async fn local_ai_list_models(provider: String, base_url: String) -> Result<Vec<String>, String> {
    let base = validate_localhost_url(&base_url)?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))?;

    if provider == "ollama" {
        let resp = client
            .get(format!("{base}/api/tags"))
            .send()
            .await
            .map_err(|e| format!("Ollama 서버({base}) 연결 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("Ollama 응답 오류: HTTP {}", resp.status()));
        }
        let parsed: OllamaTagsResp = resp
            .json()
            .await
            .map_err(|e| format!("Ollama 응답 파싱 오류: {e}"))?;
        let names = parsed
            .models
            .unwrap_or_default()
            .into_iter()
            .map(|m| m.name)
            .collect();
        Ok(names)
    } else {
        let resp = client
            .get(format!("{base}/v1/models"))
            .send()
            .await
            .map_err(|e| format!("로컬 AI 서버({base}) 연결 실패: {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("서버 응답 오류: HTTP {}", resp.status()));
        }
        let parsed: OpenAiModelsResp = resp
            .json()
            .await
            .map_err(|e| format!("모델 목록 파싱 오류: {e}"))?;
        let names = parsed
            .data
            .unwrap_or_default()
            .into_iter()
            .map(|m| m.id)
            .collect();
        Ok(names)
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
}

#[derive(Deserialize)]
struct OpenAiChatResp {
    choices: Option<Vec<OpenAiChoice>>,
}

#[derive(Deserialize)]
struct OpenAiChoice {
    message: Option<OllamaMsgContent>,
}

#[tauri::command]
async fn local_ai_chat(
    provider: String,
    base_url: String,
    model: String,
    system_prompt: String,
    user_prompt: String,
) -> Result<String, String> {
    let base = validate_localhost_url(&base_url)?;
    if model.trim().is_empty() {
        return Err("사용할 로컬 AI 모델을 먼저 선택하세요.".to_string());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))?;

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
        };
        let resp = client
            .post(format!("{base}/v1/chat/completions"))
            .json(&body)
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
        let text = parsed
            .choices
            .and_then(|mut c| if c.is_empty() { None } else { Some(c.remove(0)) })
            .and_then(|c| c.message)
            .and_then(|m| m.content)
            .unwrap_or_else(|| "(응답 내용이 비어 있습니다)".to_string());
        Ok(text)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            open_external_url,
            save_to_downloads,
            open_downloads_folder,
            local_ai_list_models,
            local_ai_chat
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
