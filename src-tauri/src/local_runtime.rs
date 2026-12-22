//! 로컬 AI 찾기 · 설치 · 실행.
//!
//! - 찾기: 이 PC(127.0.0.1)에서 이미 도는 Ollama, LM Studio 등을 확인한다.
//! - 설치: 버전과 지문(SHA-256)을 고정한 llama.cpp 실행 파일과 모델 파일만 받는다.
//! - 실행: llama-server를 127.0.0.1에만 열고, 앱이 꺼지면 함께 꺼지게 묶는다.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::ipc::Channel;
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

pub struct FileSpec {
    pub file: &'static str,
    pub url: &'static str,
    pub size: u64,
    pub sha256: &'static str,
}

/// llama.cpp b13144, Windows x64 CPU판 (MIT)
pub const RUNTIME: FileSpec = FileSpec {
    file: "llama-b13144-bin-win-cpu-x64.zip",
    url: "https://github.com/ggml-org/llama.cpp/releases/download/b13144/llama-b13144-bin-win-cpu-x64.zip",
    size: 25_666_299,
    sha256: "ef9f60c6caa438accfc94aa398137167fe3a257ba8687093e539835346e5d463",
};
const RUNTIME_DIR: &str = "llama-b13144-cpu-x64";
const SERVER_EXE: &str = "llama-server.exe";
const COMPLETE_MARK: &str = ".complete";

pub struct ModelSpec {
    pub id: &'static str,
    pub label: &'static str,
    pub note: &'static str,
    pub min_ram_gb: f64,
    pub file: FileSpec,
}

/// 내려받는 모델 목록. 주소는 커밋 번호로 고정한다. (둘 다 Apache-2.0)
pub const MODELS: &[ModelSpec] = &[
    ModelSpec {
        id: "qwen3.5-4b",
        label: "Qwen3.5 4B (기본)",
        note: "그래픽카드 없는 PC 기준 시험에서 정확도와 속도가 가장 나았던 모델",
        // 16GB로 파는 PC도 내장 그래픽 몫을 빼면 15GB대로 보인다.
        min_ram_gb: 11.0,
        file: FileSpec {
            file: "Qwen3.5-4B-Q4_K_M.gguf",
            url: "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf",
            size: 2_740_937_888,
            sha256: "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
        },
    },
    ModelSpec {
        id: "qwen3.5-2b",
        label: "Qwen3.5 2B (가벼움)",
        note: "메모리 8GB PC용. 4B보다 가볍고 문안 품질은 떨어짐. 초안용으로만 쓰고 원문과 대조 필요",
        min_ram_gb: 5.0,
        file: FileSpec {
            file: "Qwen3.5-2B-Q4_K_M.gguf",
            url: "https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/Qwen3.5-2B-Q4_K_M.gguf",
            size: 1_280_835_840,
            sha256: "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223",
        },
    },
];

pub fn find_model(id: &str) -> Result<&'static ModelSpec, String> {
    MODELS
        .iter()
        .find(|m| m.id == id)
        .ok_or_else(|| format!("지원하지 않는 모델입니다: {id}"))
}

fn recommended_model(ram_gb: f64) -> &'static str {
    MODELS
        .iter()
        .find(|m| ram_gb >= m.min_ram_gb)
        .unwrap_or(&MODELS[MODELS.len() - 1])
        .id
}

fn runtime_dir(root: &Path) -> PathBuf {
    root.join(RUNTIME_DIR)
}

fn model_path(root: &Path, spec: &ModelSpec) -> PathBuf {
    root.join("models").join(spec.file.file)
}

fn runtime_installed(root: &Path) -> bool {
    let dir = runtime_dir(root);
    dir.join(COMPLETE_MARK).is_file() && dir.join(SERVER_EXE).is_file()
}

fn model_installed(root: &Path, spec: &ModelSpec) -> bool {
    fs::metadata(model_path(root, spec))
        .map(|m| m.len() == spec.file.size)
        .unwrap_or(false)
}

pub fn installed_model_ids(root: &Path) -> Vec<String> {
    if !runtime_installed(root) {
        return Vec::new();
    }
    MODELS
        .iter()
        .filter(|m| model_installed(root, m))
        .map(|m| m.id.to_string())
        .collect()
}

pub fn install_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|d| d.join("local-ai"))
        .map_err(|e| format!("설치 폴더 확인 실패: {e}"))
}

fn part_path(dest: &Path) -> PathBuf {
    let mut name = dest.file_name().unwrap_or_default().to_os_string();
    name.push(".part");
    dest.with_file_name(name)
}

// ───────────────────────── 진행 상황 ─────────────────────────

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    /// download | verify | extract | copy | start
    pub stage: &'static str,
    pub label: String,
    pub done: u64,
    pub total: u64,
}

type ProgressFn<'a> = &'a (dyn Fn(Progress) + Send + Sync);

const CANCELLED: &str = "설치를 멈췄습니다. 받은 부분은 남아 있어 다시 누르면 이어서 받습니다.";

// ───────────────────────── 내려받기 ─────────────────────────

pub async fn download(
    spec: &FileSpec,
    label: &str,
    dest: &Path,
    cancel: &AtomicBool,
    progress: ProgressFn<'_>,
) -> Result<(), String> {
    let part = part_path(dest);
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("설치 폴더 생성 실패: {e}"))?;
    }
    let client = reqwest::Client::builder()
        .https_only(true)
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .user_agent("local-ai-setup")
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))?;

    let mut failures = 0u32;
    loop {
        let have = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
        if have == spec.size {
            break;
        }
        if have > spec.size {
            let _ = fs::remove_file(&part);
            continue;
        }
        if cancel.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }
        match download_once(&client, spec, label, &part, have, cancel, progress).await {
            Ok(()) => {}
            Err(DownloadError::Fatal(msg)) => return Err(msg),
            Err(DownloadError::Retry(msg)) => {
                let now = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
                // 조금이라도 더 받았으면 실패 횟수를 다시 센다.
                failures = if now > have { 1 } else { failures + 1 };
                if failures >= 5 {
                    return Err(format!(
                        "{label} 내려받기 실패: {msg}\n기관 방화벽이 막는 경우 [파일로 설치]를 이용하세요."
                    ));
                }
                tokio::time::sleep(Duration::from_secs(1 << failures)).await;
            }
        }
    }

    verify_and_commit(spec, label, part, dest.to_path_buf(), progress).await
}

enum DownloadError {
    Retry(String),
    Fatal(String),
}

async fn download_once(
    client: &reqwest::Client,
    spec: &FileSpec,
    label: &str,
    part: &Path,
    have: u64,
    cancel: &AtomicBool,
    progress: ProgressFn<'_>,
) -> Result<(), DownloadError> {
    use DownloadError::{Fatal, Retry};

    let mut req = client.get(spec.url);
    if have > 0 {
        req = req.header("Range", format!("bytes={have}-"));
    }
    let mut resp = req.send().await.map_err(|e| Retry(e.to_string()))?;
    let status = resp.status().as_u16();
    let resumed = status == 206;
    if status == 416 {
        let _ = fs::remove_file(part);
        return Err(Retry("이어받기 위치 오류".into()));
    }
    if status == 429 || status >= 500 {
        return Err(Retry(format!("HTTP {status}")));
    }
    if status != 200 && !resumed {
        return Err(Fatal(format!(
            "{label} 내려받기가 거부되었습니다 (HTTP {status}).\n기관 방화벽이 막는 경우 [파일로 설치]를 이용하세요."
        )));
    }
    let start = if resumed { have } else { 0 };
    // 보안장비가 차단 안내 페이지를 대신 돌려주면 크기가 다르다.
    if let Some(len) = resp.content_length() {
        if start + len != spec.size {
            return Err(Fatal(format!(
                "{label}: 받을 파일의 크기가 다릅니다. 기관 방화벽이 다른 화면을 보냈을 수 있으니 [파일로 설치]를 이용하세요."
            )));
        }
    }

    let mut file = fs::OpenOptions::new()
        .create(true)
        .write(true)
        .append(resumed)
        .truncate(!resumed)
        .open(part)
        .map_err(|e| Fatal(format!("파일 쓰기 실패: {e}")))?;

    let mut done = start;
    let mut last = Instant::now() - Duration::from_secs(1);
    loop {
        if cancel.load(Ordering::SeqCst) {
            return Err(Fatal(CANCELLED.to_string()));
        }
        match resp.chunk().await {
            Ok(Some(bytes)) => {
                done += bytes.len() as u64;
                if done > spec.size {
                    return Err(Fatal(format!("{label}: 정해진 크기보다 큰 파일이 와서 멈췄습니다.")));
                }
                file.write_all(&bytes)
                    .map_err(|e| Fatal(format!("파일 쓰기 실패(디스크 공간 확인): {e}")))?;
                if last.elapsed() >= Duration::from_millis(250) {
                    last = Instant::now();
                    progress(Progress {
                        stage: "download",
                        label: label.to_string(),
                        done,
                        total: spec.size,
                    });
                }
            }
            Ok(None) => break,
            Err(e) => return Err(Retry(e.to_string())),
        }
    }
    if done < spec.size {
        return Err(Retry("연결이 중간에 끊겼습니다".into()));
    }
    Ok(())
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// `src`를 읽으며 지문을 계산하고, `copy_to`가 있으면 같은 내용을 쓴다.
fn hash_file(src: &Path, copy_to: Option<&Path>) -> Result<String, String> {
    let mut reader = fs::File::open(src).map_err(|e| format!("파일 열기 실패: {e}"))?;
    let mut writer = match copy_to {
        Some(p) => Some(fs::File::create(p).map_err(|e| format!("파일 쓰기 실패: {e}"))?),
        None => None,
    };
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 4 * 1024 * 1024];
    loop {
        let n = reader.read(&mut buf).map_err(|e| format!("파일 읽기 실패: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        if let Some(w) = writer.as_mut() {
            w.write_all(&buf[..n])
                .map_err(|e| format!("파일 쓰기 실패(디스크 공간 확인): {e}"))?;
        }
    }
    Ok(hex(&hasher.finalize()))
}

async fn verify_and_commit(
    spec: &FileSpec,
    label: &str,
    part: PathBuf,
    dest: PathBuf,
    progress: ProgressFn<'_>,
) -> Result<(), String> {
    progress(Progress {
        stage: "verify",
        label: label.to_string(),
        done: 0,
        total: 0,
    });
    let expected = spec.sha256;
    let label = label.to_string();
    run_blocking(move || {
        if hash_file(&part, None)? != expected {
            let _ = fs::remove_file(&part);
            return Err(format!(
                "{label}: 파일 지문(SHA-256)이 달라 지웠습니다. 다시 시도해 주세요."
            ));
        }
        fs::rename(&part, &dest).map_err(|e| format!("파일 저장 실패: {e}"))
    })
    .await
}

async fn run_blocking<T: Send + 'static>(
    f: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| format!("작업 실행 실패: {e}"))?
}

/// 서버 실행에 필요한 파일만 푼다. (원격 연결 도구 등 다른 실행 파일은 풀지 않음)
fn is_needed_entry(name: &str) -> bool {
    !name.contains(['/', '\\', ':'])
        && (name == SERVER_EXE || name.ends_with(".dll") || name.starts_with("LICENSE"))
}

fn extract_runtime(zip_path: &Path, root: &Path) -> Result<(), String> {
    let target = runtime_dir(root);
    let staging = root.join(format!("{RUNTIME_DIR}.tmp"));
    if staging.exists() {
        fs::remove_dir_all(&staging).map_err(|e| format!("임시 폴더 정리 실패: {e}"))?;
    }
    fs::create_dir_all(&staging).map_err(|e| format!("임시 폴더 생성 실패: {e}"))?;

    let file = fs::File::open(zip_path).map_err(|e| format!("압축 파일 열기 실패: {e}"))?;
    let mut zip = zip::ZipArchive::new(file).map_err(|e| format!("압축 파일 오류: {e}"))?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|e| format!("압축 파일 오류: {e}"))?;
        let name = match entry.name() {
            Ok(n) => n.to_string(),
            Err(_) => continue,
        };
        if !is_needed_entry(&name) {
            continue;
        }
        let mut out = fs::File::create(staging.join(&name))
            .map_err(|e| format!("압축 풀기 실패({name}): {e}"))?;
        std::io::copy(&mut entry, &mut out)
            .map_err(|e| format!("압축 풀기 실패({name}): {e}"))?;
    }
    if !staging.join(SERVER_EXE).is_file() {
        return Err("압축 파일 안에 실행 파일이 없습니다.".to_string());
    }
    fs::write(staging.join(COMPLETE_MARK), b"ok").map_err(|e| format!("설치 표시 실패: {e}"))?;
    if target.exists() {
        fs::remove_dir_all(&target).map_err(|e| format!("이전 설치 정리 실패: {e}"))?;
    }
    fs::rename(&staging, &target).map_err(|e| {
        format!("설치 마무리 실패(백신이 실행 파일을 검사 중일 수 있으니 잠시 뒤 다시 시도): {e}")
    })
}

async fn install_runtime_zip(
    zip_path: PathBuf,
    root: &Path,
    progress: ProgressFn<'_>,
) -> Result<(), String> {
    progress(Progress {
        stage: "extract",
        label: "실행 엔진".into(),
        done: 0,
        total: 0,
    });
    let root = root.to_path_buf();
    run_blocking(move || {
        extract_runtime(&zip_path, &root)?;
        let _ = fs::remove_file(&zip_path);
        Ok(())
    })
    .await
}

pub async fn install(
    root: &Path,
    model: &ModelSpec,
    cancel: &AtomicBool,
    progress: ProgressFn<'_>,
) -> Result<(), String> {
    if !runtime_installed(root) {
        let zip_path = root.join("downloads").join(RUNTIME.file);
        download(&RUNTIME, "실행 엔진", &zip_path, cancel, progress).await?;
        install_runtime_zip(zip_path, root, progress).await?;
    }
    if !model_installed(root, model) {
        download(&model.file, model.label, &model_path(root, model), cancel, progress).await?;
    }
    Ok(())
}

/// 사용자가 고른 파일이 우리가 아는 파일이면 지문을 대조하며 복사한다.
/// 돌려주는 값: 설치한 항목 이름. 모르는 파일이면 None.
pub async fn import_file(
    src: &Path,
    root: &Path,
    progress: ProgressFn<'_>,
) -> Result<Option<String>, String> {
    let size = fs::metadata(src)
        .map_err(|e| format!("파일 확인 실패: {e}"))?
        .len();
    let model = MODELS.iter().find(|m| m.file.size == size);
    let (spec, label, dest) = if size == RUNTIME.size {
        (&RUNTIME, "실행 엔진", root.join("downloads").join(RUNTIME.file))
    } else if let Some(m) = model {
        (&m.file, m.label, model_path(root, m))
    } else {
        return Ok(None);
    };

    progress(Progress {
        stage: "copy",
        label: label.to_string(),
        done: 0,
        total: 0,
    });
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("설치 폴더 생성 실패: {e}"))?;
    }
    // 내려받다 만 `.part`를 덮어쓰지 않도록 이름을 달리한다.
    let tmp = dest.with_extension("import");
    let (src, dest2, expected) = (src.to_path_buf(), dest.clone(), spec.sha256);
    let matched = run_blocking(move || {
        if hash_file(&src, Some(&tmp))? != expected {
            let _ = fs::remove_file(&tmp);
            return Ok(false);
        }
        fs::rename(&tmp, &dest2).map_err(|e| format!("파일 저장 실패: {e}"))?;
        let _ = fs::remove_file(part_path(&dest2));
        Ok(true)
    })
    .await?;
    if !matched {
        return Ok(None);
    }
    if model.is_none() {
        install_runtime_zip(dest, root, progress).await?;
    }
    Ok(Some(label.to_string()))
}

// ───────────────────────── 실행 ─────────────────────────

struct Running {
    child: Child,
    #[cfg(windows)]
    _job: win::Job,
    model_id: &'static str,
    port: u16,
    token: String,
}

impl Drop for Running {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[derive(Default)]
pub struct RuntimeState {
    running: tokio::sync::Mutex<Option<Running>>,
    busy: AtomicBool,
    cancel: AtomicBool,
}

/// 설치·삭제가 동시에 두 번 돌지 않게 한다.
struct BusyGuard<'a>(&'a AtomicBool);

impl<'a> BusyGuard<'a> {
    fn take(state: &'a RuntimeState) -> Result<Self, String> {
        if state.busy.swap(true, Ordering::SeqCst) {
            return Err("이미 설치 작업이 진행 중입니다.".to_string());
        }
        state.cancel.store(false, Ordering::SeqCst);
        Ok(Self(&state.busy))
    }
}

impl Drop for BusyGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

pub struct Endpoint {
    pub base_url: String,
    pub token: String,
}

pub fn local_client(timeout: Duration) -> Result<reqwest::Client, String> {
    // 기관 프록시로 새지 않도록 로컬 연결은 프록시와 자동 이동을 모두 끈다.
    reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(timeout)
        .build()
        .map_err(|e| format!("HTTP 클라이언트 오류: {e}"))
}

pub async fn ensure_running(
    state: &RuntimeState,
    root: &Path,
    model_id: &str,
) -> Result<Endpoint, String> {
    let spec = find_model(model_id)?;
    let mut slot = state.running.lock().await;
    if let Some(run) = slot.as_mut() {
        if run.model_id == spec.id && matches!(run.child.try_wait(), Ok(None)) {
            return Ok(Endpoint {
                base_url: format!("http://127.0.0.1:{}", run.port),
                token: run.token.clone(),
            });
        }
    }
    *slot = None;

    if !runtime_installed(root) || !model_installed(root, spec) {
        return Err("로컬 AI가 아직 설치되지 않았습니다. [설치하고 연결]을 먼저 눌러 주세요.".into());
    }
    let mut run = spawn_server(root, spec)?;
    let endpoint = Endpoint {
        base_url: format!("http://127.0.0.1:{}", run.port),
        token: run.token.clone(),
    };
    wait_ready(&mut run, &endpoint, root).await?;
    *slot = Some(run);
    Ok(endpoint)
}

fn spawn_server(root: &Path, spec: &'static ModelSpec) -> Result<Running, String> {
    let port = std::net::TcpListener::bind(("127.0.0.1", 0))
        .and_then(|l| l.local_addr())
        .map_err(|e| format!("사용할 포트를 찾지 못했습니다: {e}"))?
        .port();
    let mut raw = [0u8; 24];
    getrandom::fill(&mut raw).map_err(|e| format!("연결 암호 생성 실패: {e}"))?;
    let token = hex(&raw);

    let log = fs::File::create(root.join("server.log")).map_err(|e| format!("기록 파일 오류: {e}"))?;
    let log2 = log.try_clone().map_err(|e| format!("기록 파일 오류: {e}"))?;
    let dir = runtime_dir(root);
    let mut cmd = Command::new(dir.join(SERVER_EXE));
    cmd.current_dir(&dir)
        .arg("-m")
        .arg(model_path(root, spec))
        .args(["--host", "127.0.0.1", "--port", &port.to_string()])
        .args(["--ctx-size", "8192", "--parallel", "1"])
        .args(["--alias", spec.id])
        // 생각 단계를 켜면 CPU에서는 몇 배 느려진다.
        .args(["--reasoning", "off"])
        .args(["--offline", "--no-ui", "--cors-origins", "localhost"])
        // 다른 프로그램이나 웹페이지가 이 서버를 쓰지 못하게 매번 새 암호를 쓴다.
        .env("LLAMA_API_KEY", &token)
        .stdin(Stdio::null())
        .stdout(log)
        .stderr(log2);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg_attr(not(windows), allow(unused_mut))]
    let mut child = cmd.spawn().map_err(|e| {
        format!("로컬 AI 실행 실패(백신이나 보안 프로그램이 막았을 수 있음): {e}")
    })?;
    #[cfg(windows)]
    let job = match win::Job::attach(&child) {
        Ok(job) => job,
        Err(e) => {
            let _ = child.kill();
            return Err(e);
        }
    };
    Ok(Running {
        child,
        #[cfg(windows)]
        _job: job,
        model_id: spec.id,
        port,
        token,
    })
}

async fn wait_ready(run: &mut Running, ep: &Endpoint, root: &Path) -> Result<(), String> {
    let client = local_client(Duration::from_secs(3))?;
    let started = Instant::now();
    while started.elapsed() < Duration::from_secs(180) {
        if let Ok(Some(status)) = run.child.try_wait() {
            // 0xC0000135: 필요한 DLL 없음
            if status.code() == Some(0xC000_0135_u32 as i32) {
                return Err(VC_HELP.to_string());
            }
            return Err(format!(
                "로컬 AI가 켜지다가 멈췄습니다 ({status}).\n{}",
                log_tail(root)
            ));
        }
        // 암호를 넣은 요청이 통해야 우리가 띄운 서버가 맞다.
        let ready = client
            .get(format!("{}/health", ep.base_url))
            .send()
            .await
            .map(|r| r.status().is_success())
            .unwrap_or(false)
            && client
                .get(format!("{}/v1/models", ep.base_url))
                .bearer_auth(&ep.token)
                .send()
                .await
                .map(|r| r.status().is_success())
                .unwrap_or(false);
        if ready {
            return Ok(());
        }
        tokio::time::sleep(Duration::from_millis(400)).await;
    }
    Err("로컬 AI가 3분 안에 켜지지 않았습니다. 메모리가 부족하면 가벼운 모델을 써 보세요.".into())
}

const VC_HELP: &str = "이 PC에 Microsoft Visual C++ 재배포 패키지(x64)가 없어 로컬 AI를 켤 수 없습니다. 전산 담당자에게 'Visual C++ 2015-2022 재배포 가능 패키지 x64' 설치를 요청하세요.";

fn log_tail(root: &Path) -> String {
    let raw = fs::read(root.join("server.log")).unwrap_or_default();
    let text = String::from_utf8_lossy(&raw);
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    lines[lines.len().saturating_sub(4)..].join("\n")
}

// ───────────────────────── 찾기 ─────────────────────────

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DetectedServer {
    pub kind: &'static str,
    pub name: &'static str,
    /// 기존 연결 설정의 provider 값
    pub provider: &'static str,
    pub base_url: String,
    pub running: bool,
    /// 꺼져 있지만 앱에서 켤 수 있음
    pub can_start: bool,
    pub models: Vec<String>,
}

const KNOWN_SERVERS: &[(&str, &str, &str, u16)] = &[
    ("ollama", "Ollama", "ollama", 11434),
    ("lmstudio", "LM Studio", "openai_compatible", 1234),
    ("llamacpp", "llama.cpp 서버", "openai_compatible", 8080),
    ("jan", "Jan", "openai_compatible", 1337),
    ("koboldcpp", "KoboldCpp", "openai_compatible", 5001),
    ("gpt4all", "GPT4All", "openai_compatible", 4891),
];

#[derive(Deserialize)]
pub struct OllamaTags {
    pub models: Option<Vec<OllamaTag>>,
}

#[derive(Deserialize)]
pub struct OllamaTag {
    pub name: String,
    #[serde(default)]
    pub remote_host: Option<String>,
}

/// Ollama의 클라우드 모델은 목록에는 로컬처럼 보이지만 질문이 외부 서버로 나간다.
pub fn is_ollama_cloud_name(name: &str) -> bool {
    let n = name.trim().to_lowercase();
    n.ends_with(":cloud") || n.ends_with("-cloud")
}

fn is_chat_model(name: &str) -> bool {
    let n = name.to_lowercase();
    !["embed", "rerank", "bge-"].iter().any(|w| n.contains(w))
}

pub fn usable_ollama_models(tags: OllamaTags) -> Vec<String> {
    tags.models
        .unwrap_or_default()
        .into_iter()
        .filter(|m| m.remote_host.as_deref().unwrap_or("").is_empty())
        .map(|m| m.name)
        .filter(|n| !is_ollama_cloud_name(n) && is_chat_model(n))
        .collect()
}

#[derive(Deserialize)]
pub struct OpenAiModels {
    pub data: Vec<OpenAiModel>,
}

#[derive(Deserialize)]
pub struct OpenAiModel {
    pub id: String,
}

pub fn usable_openai_models(list: OpenAiModels) -> Vec<String> {
    list.data
        .into_iter()
        .map(|m| m.id)
        .filter(|n| is_chat_model(n))
        .collect()
}

async fn probe(client: &reqwest::Client, provider: &str, base: &str) -> Option<Vec<String>> {
    if provider == "ollama" {
        let resp = client.get(format!("{base}/api/tags")).send().await.ok()?;
        let tags = resp.error_for_status().ok()?.json::<OllamaTags>().await.ok()?;
        Some(usable_ollama_models(tags))
    } else {
        let resp = client.get(format!("{base}/v1/models")).send().await.ok()?;
        let list = resp.error_for_status().ok()?.json::<OpenAiModels>().await.ok()?;
        Some(usable_openai_models(list))
    }
}

/// 설치는 되어 있지만 꺼져 있는 프로그램을 켜는 명령. 정해진 설치 위치만 본다.
fn start_command(kind: &str) -> Option<(PathBuf, &'static [&'static str])> {
    let (path, args): (PathBuf, &'static [&'static str]) = match kind {
        "ollama" => (
            PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join(r"Programs\Ollama\ollama app.exe"),
            &[],
        ),
        "lmstudio" => (
            PathBuf::from(std::env::var_os("USERPROFILE")?).join(r".lmstudio\bin\lms.exe"),
            &["server", "start"],
        ),
        _ => return None,
    };
    path.is_file().then_some((path, args))
}

pub async fn detect_servers() -> Result<Vec<DetectedServer>, String> {
    let client = local_client(Duration::from_millis(1500))?;
    let mut tasks = Vec::new();
    for &(kind, name, provider, port) in KNOWN_SERVERS {
        let client = client.clone();
        tasks.push(tauri::async_runtime::spawn(async move {
            let base_url = format!("http://127.0.0.1:{port}");
            let models = probe(&client, provider, &base_url).await;
            let can_start = models.is_none() && start_command(kind).is_some();
            (models.is_some() || can_start).then(|| DetectedServer {
                kind,
                name,
                provider,
                base_url,
                running: models.is_some(),
                can_start,
                models: models.unwrap_or_default(),
            })
        }));
    }
    let mut found = Vec::new();
    for t in tasks {
        if let Ok(Some(server)) = t.await {
            found.push(server);
        }
    }
    Ok(found)
}

// ───────────────────────── 화면에서 부르는 명령 ─────────────────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelInfo {
    id: &'static str,
    label: &'static str,
    note: &'static str,
    file: &'static str,
    url: &'static str,
    size: u64,
    min_ram_gb: f64,
    installed: bool,
    partial_bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeStatus {
    supported: bool,
    vc_runtime_ok: bool,
    ram_gb: f64,
    disk_free_bytes: Option<u64>,
    install_dir: String,
    runtime_installed: bool,
    runtime_file: &'static str,
    runtime_url: &'static str,
    runtime_size: u64,
    running_model: Option<&'static str>,
    recommended_model: &'static str,
    models: Vec<ModelInfo>,
}

#[tauri::command]
pub async fn local_ai_status(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
) -> Result<RuntimeStatus, String> {
    let root = install_root(&app)?;
    // 켜지는 중이면 기다리지 않고 '실행 중 아님'으로 답한다.
    let running_model = match state.running.try_lock() {
        Ok(mut slot) => slot
            .as_mut()
            .and_then(|r| matches!(r.child.try_wait(), Ok(None)).then_some(r.model_id)),
        Err(_) => None,
    };
    let ram_gb = sys_ram_gb();
    Ok(RuntimeStatus {
        supported: cfg!(all(windows, target_arch = "x86_64")),
        vc_runtime_ok: vc_runtime_ok(),
        ram_gb,
        disk_free_bytes: disk_free(&root),
        install_dir: root.to_string_lossy().to_string(),
        runtime_installed: runtime_installed(&root),
        runtime_file: RUNTIME.file,
        runtime_url: RUNTIME.url,
        runtime_size: RUNTIME.size,
        running_model,
        recommended_model: recommended_model(ram_gb),
        models: MODELS
            .iter()
            .map(|m| ModelInfo {
                id: m.id,
                label: m.label,
                note: m.note,
                file: m.file.file,
                url: m.file.url,
                size: m.file.size,
                min_ram_gb: m.min_ram_gb,
                installed: model_installed(&root, m),
                partial_bytes: fs::metadata(part_path(&model_path(&root, m)))
                    .map(|p| p.len())
                    .unwrap_or(0),
            })
            .collect(),
    })
}

#[tauri::command]
pub async fn local_ai_detect() -> Result<Vec<DetectedServer>, String> {
    detect_servers().await
}

#[tauri::command]
pub async fn local_ai_start_app(kind: String) -> Result<DetectedServer, String> {
    let (exe, args) =
        start_command(&kind).ok_or_else(|| "설치된 프로그램을 찾지 못했습니다.".to_string())?;
    let mut cmd = Command::new(exe);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    cmd.spawn().map_err(|e| format!("프로그램 실행 실패: {e}"))?;
    for _ in 0..20 {
        tokio::time::sleep(Duration::from_millis(1000)).await;
        if let Some(s) = detect_servers()
            .await?
            .into_iter()
            .find(|s| s.kind == kind && s.running)
        {
            return Ok(s);
        }
    }
    Err("프로그램을 켰지만 20초 안에 연결되지 않았습니다. 해당 프로그램 화면을 확인해 주세요.".into())
}

#[tauri::command]
pub async fn local_ai_install(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
    model_id: String,
    on_progress: Channel<Progress>,
) -> Result<(), String> {
    let _busy = BusyGuard::take(&state)?;
    let model = find_model(&model_id)?;
    if !cfg!(all(windows, target_arch = "x86_64")) {
        return Err("자동 설치는 64비트 Windows PC에서만 지원합니다.".into());
    }
    if !vc_runtime_ok() {
        return Err(VC_HELP.to_string());
    }
    let root = install_root(&app)?;
    if !model_installed(&root, model) {
        let have = fs::metadata(part_path(&model_path(&root, model)))
            .map(|m| m.len())
            .unwrap_or(0);
        let need = model.file.size.saturating_sub(have) + 500_000_000;
        if let Some(free) = disk_free(&root) {
            if free < need {
                return Err(format!(
                    "디스크 공간이 부족합니다. {:.1}GB가 필요한데 {:.1}GB 남았습니다.",
                    need as f64 / 1e9,
                    free as f64 / 1e9
                ));
            }
        }
    }
    let send = |p: Progress| {
        let _ = on_progress.send(p);
    };
    install(&root, model, &state.cancel, &send).await?;
    send(Progress {
        stage: "start",
        label: model.label.into(),
        done: 0,
        total: 0,
    });
    ensure_running(&state, &root, model.id).await.map(|_| ())
}

#[tauri::command]
pub fn local_ai_cancel_install(state: tauri::State<'_, RuntimeState>) {
    state.cancel.store(true, Ordering::SeqCst);
}

#[derive(Serialize)]
pub struct ImportResult {
    imported: Vec<String>,
    rejected: Vec<String>,
}

#[tauri::command]
pub async fn local_ai_import_files(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
    on_progress: Channel<Progress>,
) -> Result<ImportResult, String> {
    let _busy = BusyGuard::take(&state)?;
    let root = install_root(&app)?;
    let dialog = app
        .dialog()
        .file()
        .set_title("받아 둔 실행 엔진(.zip)과 모델(.gguf) 고르기")
        .add_filter("로컬 AI 파일", &["zip", "gguf"]);
    let picked = run_blocking(move || Ok(dialog.blocking_pick_files())).await?;

    let send = |p: Progress| {
        let _ = on_progress.send(p);
    };
    let mut result = ImportResult {
        imported: Vec::new(),
        rejected: Vec::new(),
    };
    for file in picked.unwrap_or_default() {
        let path = file
            .into_path()
            .map_err(|e| format!("파일 위치 확인 실패: {e}"))?;
        match import_file(&path, &root, &send).await? {
            Some(label) => result.imported.push(label),
            None => result.rejected.push(
                path.file_name()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_string(),
            ),
        }
    }
    Ok(result)
}

#[tauri::command]
pub async fn local_ai_runtime_start(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
    model_id: String,
) -> Result<(), String> {
    let root = install_root(&app)?;
    ensure_running(&state, &root, &model_id).await.map(|_| ())
}

#[tauri::command]
pub async fn local_ai_runtime_stop(state: tauri::State<'_, RuntimeState>) -> Result<(), String> {
    *state.running.lock().await = None;
    Ok(())
}

#[tauri::command]
pub async fn local_ai_uninstall(
    app: tauri::AppHandle,
    state: tauri::State<'_, RuntimeState>,
) -> Result<(), String> {
    let _busy = BusyGuard::take(&state)?;
    let mut slot = state.running.lock().await;
    *slot = None;
    let root = install_root(&app)?;
    // 중간에 실패해도 반쯤 지워진 엔진을 설치된 것으로 보지 않게 표식부터 지운다.
    let _ = fs::remove_file(runtime_dir(&root).join(COMPLETE_MARK));
    if root.exists() {
        fs::remove_dir_all(&root).map_err(|e| format!("삭제 실패: {e}"))?;
    }
    Ok(())
}

// ───────────────────────── Windows 정보 ─────────────────────────

fn vc_runtime_ok() -> bool {
    if !cfg!(windows) {
        return true;
    }
    let Some(windir) = std::env::var_os("SystemRoot") else {
        return true;
    };
    let sys = PathBuf::from(windir).join("System32");
    ["vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll"]
        .iter()
        .all(|f| sys.join(f).is_file())
}

#[cfg(windows)]
fn sys_ram_gb() -> f64 {
    win::total_ram().map(|b| b as f64 / 1_073_741_824.0).unwrap_or(0.0)
}
#[cfg(not(windows))]
fn sys_ram_gb() -> f64 {
    0.0
}

#[cfg(windows)]
fn disk_free(path: &Path) -> Option<u64> {
    // 아직 없는 폴더일 수 있으니 있는 상위 폴더로 올라간다.
    path.ancestors().find(|p| p.exists()).and_then(win::disk_free)
}
#[cfg(not(windows))]
fn disk_free(_path: &Path) -> Option<u64> {
    None
}

#[cfg(windows)]
mod win {
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::io::AsRawHandle;
    use std::path::Path;
    use std::process::Child;
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

    /// 앱이 어떻게 꺼지든(강제 종료 포함) 서버도 함께 꺼지게 하는 묶음.
    pub struct Job(HANDLE);

    // SAFETY: 작업 개체 핸들은 어느 스레드에서 닫아도 된다.
    unsafe impl Send for Job {}

    impl Job {
        pub fn attach(child: &Child) -> Result<Self, String> {
            let fail = |what: &str| format!("{what}: {}", std::io::Error::last_os_error());
            // SAFETY: 모든 포인터는 호출 동안 살아 있는 지역 변수를 가리킨다.
            unsafe {
                let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
                if handle.is_null() {
                    return Err(fail("실행 묶음 생성 실패"));
                }
                let job = Self(handle);
                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                if SetInformationJobObject(
                    handle,
                    JobObjectExtendedLimitInformation,
                    std::ptr::from_ref(&info).cast(),
                    std::mem::size_of_val(&info) as u32,
                ) == 0
                {
                    return Err(fail("실행 묶음 설정 실패"));
                }
                if AssignProcessToJobObject(handle, child.as_raw_handle() as HANDLE) == 0 {
                    return Err(fail("실행 묶음 연결 실패"));
                }
                Ok(job)
            }
        }
    }

    impl Drop for Job {
        fn drop(&mut self) {
            // SAFETY: 이 구조체만 가진 유효한 핸들이다.
            unsafe { CloseHandle(self.0) };
        }
    }

    pub fn total_ram() -> Option<u64> {
        // SAFETY: dwLength를 채운 구조체를 넘긴다.
        unsafe {
            let mut m: MEMORYSTATUSEX = std::mem::zeroed();
            m.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
            (GlobalMemoryStatusEx(&mut m) != 0).then_some(m.ullTotalPhys)
        }
    }

    pub fn disk_free(path: &Path) -> Option<u64> {
        let wide: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
        let mut free = 0u64;
        // SAFETY: wide는 0으로 끝나고 free는 호출 동안 살아 있다.
        let ok = unsafe {
            GetDiskFreeSpaceExW(
                wide.as_ptr(),
                &mut free,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            )
        };
        (ok != 0).then_some(free)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hides_cloud_and_embedding_models_from_local_lists() {
        let tags: OllamaTags = serde_json::from_str(
            r#"{"models":[
                {"name":"qwen3.5:4b"},
                {"name":"gpt-oss:120b-cloud"},
                {"name":"glm-5:cloud"},
                {"name":"mine:latest","remote_host":"https://ollama.com:443"},
                {"name":"nomic-embed-text:latest"}]}"#,
        )
        .unwrap();
        assert_eq!(usable_ollama_models(tags), vec!["qwen3.5:4b"]);
    }

    #[test]
    fn picks_model_by_memory_and_extracts_only_needed_files() {
        assert_eq!(recommended_model(15.7), "qwen3.5-4b");
        assert_eq!(recommended_model(7.8), "qwen3.5-2b");
        assert!(is_needed_entry("llama-server.exe") && is_needed_entry("ggml.dll"));
        assert!(!is_needed_entry("llama-connect.exe"));
        assert!(!is_needed_entry("../evil.dll") && !is_needed_entry(r"..\evil.dll"));
    }
}
