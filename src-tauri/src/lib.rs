use once_cell::sync::Lazy;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::{DialogExt, FilePath, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

static STARTUP_PATH: Lazy<Mutex<Option<String>>> = Lazy::new(|| Mutex::new(None));

struct AppState {
    current_path: Mutex<Option<String>>,
}

fn is_markdown_path(path: &Path) -> bool {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
    {
        Some(ext) => ext == "md" || ext == "markdown",
        None => false,
    }
}

fn file_path_to_string(path: FilePath) -> Option<String> {
    path.into_path().ok().map(|p| p.to_string_lossy().into_owned())
}

fn capture_startup_path() {
    let mut found: Option<String> = None;
    for arg in std::env::args().skip(1) {
        if arg.starts_with('-') {
            continue;
        }
        let path = PathBuf::from(&arg);
        if is_markdown_path(&path) {
            found = Some(path.to_string_lossy().into_owned());
            break;
        }
    }
    if let Ok(mut guard) = STARTUP_PATH.lock() {
        *guard = found;
    }
}

/// Fast fail: do not spend time on updater when GitHub is unreachable.
async fn github_quickly_reachable() -> bool {
    match tokio::time::timeout(
        Duration::from_millis(1200),
        tokio::net::TcpStream::connect(("github.com", 443)),
    )
    .await
    {
        Ok(Ok(_)) => true,
        _ => false,
    }
}

async fn soft_check_updates(app: AppHandle) {
    if !github_quickly_reachable().await {
        return;
    }

    let updater = match app.updater() {
        Ok(u) => u,
        Err(_) => return,
    };

    let check = tokio::time::timeout(Duration::from_secs(4), updater.check()).await;
    let update = match check {
        Ok(Ok(Some(update))) => update,
        _ => return,
    };

    let version = update.version.clone();
    let notes = update
        .body
        .clone()
        .unwrap_or_else(|| "نسخه جدید آماده است.".to_string());
    let msg = format!(
        "نسخه {} موجود است.\n\n{}\n\nالان به‌روزرسانی شود؟",
        version,
        truncate_chars(&notes, 400)
    );

    let app2 = app.clone();
    app.dialog()
        .message(msg)
        .title("به‌روزرسانی RTL Markdown Viewer")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::YesNo)
        .show(move |accepted| {
            if !accepted {
                return;
            }
            tauri::async_runtime::spawn(async move {
                let result = tokio::time::timeout(
                    Duration::from_secs(180),
                    update.download_and_install(|_chunk, _total| {}, || {}),
                )
                .await;
                if !matches!(result, Ok(Ok(()))) {
                    app2.dialog()
                        .message("دانلود یا نصب به‌روزرسانی انجام نشد. بعداً دوباره تلاش کنید.")
                        .title("به‌روزرسانی")
                        .kind(MessageDialogKind::Warning)
                        .blocking_show();
                }
            });
        });
}

fn truncate_chars(s: &str, max: usize) -> String {
    let count = s.chars().count();
    if count <= max {
        return s.to_string();
    }
    let mut out: String = s.chars().take(max).collect();
    out.push('…');
    out
}

#[tauri::command]
fn take_startup_path() -> Option<String> {
    STARTUP_PATH.lock().ok().and_then(|mut g| g.take())
}

#[tauri::command]
fn get_current_path(state: State<'_, AppState>) -> Option<String> {
    state.current_path.lock().ok().and_then(|g| g.clone())
}

#[tauri::command]
fn set_current_path(state: State<'_, AppState>, path: Option<String>) -> Result<(), String> {
    let mut guard = state
        .current_path
        .lock()
        .map_err(|_| "state lock failed".to_string())?;
    *guard = path;
    Ok(())
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
    }
    std::fs::write(&path, contents).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_window_title(app: AppHandle, title: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.set_title(&title).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pick_markdown_open(app: AppHandle) -> Option<String> {
    let file = app
        .dialog()
        .file()
        .add_filter("Markdown", &["md", "markdown"])
        .blocking_pick_file()?;
    file_path_to_string(file)
}

#[tauri::command]
fn pick_markdown_save(app: AppHandle, default_path: Option<String>) -> Option<String> {
    let mut builder = app
        .dialog()
        .file()
        .add_filter("Markdown", &["md", "markdown"]);
    if let Some(path) = default_path {
        builder = builder.set_file_name(path);
    } else {
        builder = builder.set_file_name("document.md");
    }
    let file = builder.blocking_save_file()?;
    file_path_to_string(file)
}

#[tauri::command]
fn ask_discard(app: AppHandle) -> bool {
    app.dialog()
        .message("تغییرات ذخیره نشده‌اند. ادامه می‌دهید؟")
        .title("RTL Markdown Viewer")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::YesNo)
        .blocking_show()
}

#[tauri::command]
fn show_error(app: AppHandle, title: String, message: String) {
    app.dialog()
        .message(message)
        .title(title)
        .kind(MessageDialogKind::Error)
        .blocking_show();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    capture_startup_path();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppState {
            current_path: Mutex::new(None),
        })
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                // Let the UI appear first; never block launch.
                tokio::time::sleep(Duration::from_secs(2)).await;
                soft_check_updates(handle).await;
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            take_startup_path,
            get_current_path,
            set_current_path,
            read_text_file,
            write_text_file,
            set_window_title,
            pick_markdown_open,
            pick_markdown_save,
            ask_discard,
            show_error
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
