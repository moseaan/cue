//! Private llama.cpp sidecar that serves S1-mini by Superwhisper.
//!
//! Listens only on 127.0.0.1:17891. Never touches ports 8080/8081.
//! On quit we kill only the child we spawned.

use log::{error, info, warn};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

pub const S1MINI_HOST: &str = "127.0.0.1";
pub const S1MINI_PORT: u16 = 17891;
pub const S1MINI_ALIAS: &str = "s1-mini";
pub const S1MINI_PROVIDER_ID: &str = "s1mini";

const S1MINI_GGUF: &str = "s1-mini-q4_k_m.gguf";
const EXPECTED_MODEL_BYTES: u64 = 484_219_808;
const SOURCE_LLAMA_DIR: &str = r"C:\Users\369\Documents\My AI\llama-cuda";
const SOURCE_MODEL: &str = r"C:\Users\369\Documents\My AI\llama-cuda\s1-mini-q4_k_m.gguf";
const HF_MODEL_URL: &str =
    "https://huggingface.co/superwhisper/s1-mini-GGUF/resolve/main/s1-mini-q4_k_m.gguf";
const HANDY_MODELS_DIR: &str = r"C:\Users\369\AppData\Roaming\com.pais.handy\models";

const SIDECAR_FILES: &[&str] = &[
    "llama-server.exe",
    "llama-server-impl.dll",
    "llama.dll",
    "llama-common.dll",
    "ggml.dll",
    "ggml-base.dll",
    "ggml-rpc.dll",
    "libomp140.x86_64.dll",
    "mtmd.dll",
    "ggml-cuda.dll",
    "cudart64_12.dll",
    "cublas64_12.dll",
    "cublasLt64_12.dll",
    "ggml-cpu-alderlake.dll",
    "ggml-cpu-cannonlake.dll",
    "ggml-cpu-cascadelake.dll",
    "ggml-cpu-cooperlake.dll",
    "ggml-cpu-haswell.dll",
    "ggml-cpu-icelake.dll",
    "ggml-cpu-ivybridge.dll",
    "ggml-cpu-piledriver.dll",
    "ggml-cpu-sandybridge.dll",
    "ggml-cpu-sapphirerapids.dll",
    "ggml-cpu-skylakex.dll",
    "ggml-cpu-sse42.dll",
    "ggml-cpu-x64.dll",
    "ggml-cpu-zen4.dll",
];

pub struct SidecarState {
    child: Mutex<Option<Child>>,
}

impl SidecarState {
    pub fn new() -> Self {
        Self {
            child: Mutex::new(None),
        }
    }
}

pub fn start(app: &AppHandle) {
    app.manage(SidecarState::new());
    let handle = app.clone();
    thread::spawn(move || {
        if let Err(err) = seed_stt_models(&handle) {
            warn!("STT model seed skipped: {err}");
        }
        if let Err(err) = ensure_and_spawn(&handle) {
            error!("S1-mini sidecar failed: {err}");
            let _ = handle.emit("sidecar-error", err);
        }
    });
}

pub fn stop(app: &AppHandle) {
    if let Some(state) = app.try_state::<SidecarState>() {
        if let Ok(mut guard) = state.child.lock() {
            if let Some(mut child) = guard.take() {
                let pid = child.id();
                info!("Stopping S1-mini sidecar pid {pid}");
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

fn local_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map_err(|e| format!("local data dir: {e}"))
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    crate::portable::app_data_dir(app).map_err(|e| format!("app data dir: {e}"))
}

fn seed_stt_models(app: &AppHandle) -> Result<(), String> {
    let dest_root = app_data_dir(app)?.join("models");
    fs::create_dir_all(&dest_root).map_err(|e| e.to_string())?;

    let handy = PathBuf::from(HANDY_MODELS_DIR);
    if !handy.is_dir() {
        return Ok(());
    }

    for name in [
        "parakeet-tdt-0.6b-v3-int8",
        "parakeet-tdt-0.6b-v3",
        "parakeet-tdt-0.6b-v2-int8",
    ] {
        let src = handy.join(name);
        let dest = dest_root.join(name);
        if src.exists() && !dest.exists() {
            info!("Copying STT model {name} from Handy (read-only source)");
            copy_recursive(&src, &dest).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn ensure_and_spawn(app: &AppHandle) -> Result<(), String> {
    if already_listening() {
        info!("S1-mini already listening on {S1MINI_HOST}:{S1MINI_PORT}");
        return Ok(());
    }

    let local = local_data_dir(app)?;
    let sidecar_dir = local.join("sidecar");
    let model_dir = local.join("models");
    fs::create_dir_all(&sidecar_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&model_dir).map_err(|e| e.to_string())?;

    stage_sidecar_binaries(&sidecar_dir)?;
    let model_path = stage_model(&model_dir)?;

    let exe = sidecar_dir.join("llama-server.exe");
    if !exe.exists() {
        return Err(format!("llama-server.exe missing at {}", exe.display()));
    }

    info!(
        "Starting S1-mini sidecar: {} -m {} --port {S1MINI_PORT} -ngl 0",
        exe.display(),
        model_path.display()
    );

    let mut cmd = Command::new(&exe);
    cmd.current_dir(&sidecar_dir)
        .arg("-m")
        .arg(&model_path)
        .arg("--alias")
        .arg(S1MINI_ALIAS)
        .arg("--host")
        .arg(S1MINI_HOST)
        .arg("--port")
        .arg(S1MINI_PORT.to_string())
        .arg("-c")
        .arg("2048")
        .arg("--temp")
        .arg("0")
        .arg("--jinja")
        .arg("--reasoning")
        .arg("off")
        .arg("-ngl")
        .arg("0")
        // Windows command-line quoting mangles JSON; llama.cpp accepts the env form.
        .env(
            "LLAMA_ARG_CHAT_TEMPLATE_KWARGS",
            r#"{"enable_thinking":false}"#,
        )
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let child = cmd.spawn().map_err(|e| format!("spawn llama-server: {e}"))?;
    let pid = child.id();

    if let Some(state) = app.try_state::<SidecarState>() {
        if let Ok(mut guard) = state.child.lock() {
            *guard = Some(child);
        }
    }

    if !wait_healthy(Duration::from_secs(15)) {
        return Err(format!(
            "S1-mini sidecar (pid {pid}) did not become healthy on {S1MINI_HOST}:{S1MINI_PORT}"
        ));
    }

    info!("S1-mini sidecar healthy on {S1MINI_HOST}:{S1MINI_PORT} (pid {pid})");
    Ok(())
}

fn stage_sidecar_binaries(dest: &Path) -> Result<(), String> {
    let src_dir = PathBuf::from(SOURCE_LLAMA_DIR);
    if !src_dir.is_dir() {
        if dest.join("llama-server.exe").exists() {
            return Ok(());
        }
        return Err(format!(
            "llama.cpp sidecar source missing: {}",
            src_dir.display()
        ));
    }

    for name in SIDECAR_FILES {
        let src = src_dir.join(name);
        let dest_file = dest.join(name);
        if src.exists() && !same_size(&src, &dest_file) {
            fs::copy(&src, &dest_file).map_err(|e| format!("copy {name}: {e}"))?;
        }
    }
    Ok(())
}

fn stage_model(dest_dir: &Path) -> Result<PathBuf, String> {
    let dest = dest_dir.join(S1MINI_GGUF);
    if dest.exists() {
        if dest.metadata().map(|m| m.len()).unwrap_or(0) == EXPECTED_MODEL_BYTES {
            return Ok(dest);
        }
        warn!(
            "S1-mini GGUF at {} has unexpected size; recopying",
            dest.display()
        );
    }

    let src = PathBuf::from(SOURCE_MODEL);
    if src.exists() && src.metadata().map(|m| m.len()).unwrap_or(0) == EXPECTED_MODEL_BYTES {
        info!("Copying S1-mini GGUF from local llama-cuda");
        fs::copy(&src, &dest).map_err(|e| format!("copy S1-mini model: {e}"))?;
        return Ok(dest);
    }

    info!("Downloading S1-mini GGUF from Hugging Face");
    download_file(HF_MODEL_URL, &dest)?;
    Ok(dest)
}

fn download_file(url: &str, dest: &Path) -> Result<(), String> {
    let tmp = dest.with_extension("gguf.part");
    let status = Command::new("curl")
        .args(["-L", "--fail", "--retry", "3", "-o"])
        .arg(&tmp)
        .arg(url)
        .status()
        .map_err(|e| format!("curl: {e}"))?;
    if !status.success() {
        let _ = fs::remove_file(&tmp);
        return Err(format!("download failed: {url}"));
    }
    fs::rename(&tmp, dest).map_err(|e| e.to_string())?;
    Ok(())
}

fn already_listening() -> bool {
    health_ok()
}

fn wait_healthy(timeout: Duration) -> bool {
    let start = Instant::now();
    while start.elapsed() < timeout {
        if health_ok() {
            return true;
        }
        thread::sleep(Duration::from_millis(400));
    }
    false
}

fn health_ok() -> bool {
    let url = format!("http://{S1MINI_HOST}:{S1MINI_PORT}/v1/models");
    let client = match reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()
    {
        Ok(c) => c,
        Err(_) => return false,
    };
    match client.get(&url).send() {
        Ok(resp) => resp.status().is_success(),
        Err(_) => false,
    }
}

fn same_size(a: &Path, b: &Path) -> bool {
    match (a.metadata(), b.metadata()) {
        (Ok(am), Ok(bm)) => am.len() == bm.len(),
        _ => false,
    }
}

fn copy_recursive(src: &Path, dest: &Path) -> io::Result<()> {
    if src.is_dir() {
        fs::create_dir_all(dest)?;
        for entry in fs::read_dir(src)? {
            let entry = entry?;
            copy_recursive(&entry.path(), &dest.join(entry.file_name()))?;
        }
    } else {
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::copy(src, dest)?;
    }
    Ok(())
}
