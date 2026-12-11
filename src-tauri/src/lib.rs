use once_cell::sync::Lazy;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, State};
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

fn dismissed_update_file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("dismissed-update-version.txt"))
}

fn read_dismissed_version(app: &AppHandle) -> Option<String> {
    let path = dismissed_update_file(app)?;
    fs::read_to_string(path)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn write_dismissed_version(app: &AppHandle, version: &str) {
    if let Some(path) = dismissed_update_file(app) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(path, version.trim());
    }
}

fn clear_dismissed_version(app: &AppHandle) {
    if let Some(path) = dismissed_update_file(app) {
        let _ = fs::remove_file(path);
    }
}

/// Remove leftover updater / installer files from TEMP so nothing junk remains.
fn cleanup_update_artifacts() {
    let Ok(temp) = std::env::var("TEMP").or_else(|_| std::env::var("TMP")) else {
        return;
    };
    let temp = PathBuf::from(temp);
    let Ok(entries) = fs::read_dir(&temp) else {
        return;
    };

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let lower = name.to_ascii_lowercase();
        let looks_like_our_installer = (lower.contains("rtl") && lower.contains("markdown"))
            || lower.contains("rtl-markdown-viewer")
            || (lower.starts_with("tauri-updater-") && lower.ends_with(".exe"));
        if !looks_like_our_installer {
            continue;
        }
        if !(lower.ends_with(".exe")
            || lower.ends_with(".nsis.zip")
            || lower.ends_with(".sig")
            || lower.ends_with(".tmp")
            || lower.ends_with(".msi"))
        {
            continue;
        }
        let path = entry.path();
        if path.is_file() {
            let _ = fs::remove_file(path);
        }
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

fn truncate_chars(s: &str, max: usize) -> String {
    let count = s.chars().count();
    if count <= max {
        return s.to_string();
    }
    let mut out: String = s.chars().take(max).collect();
    out.push('…');
    out
}

async fn install_update(app: AppHandle, update: tauri_plugin_updater::Update) {
    let result = tokio::time::timeout(
        Duration::from_secs(180),
        update.download_and_install(|_chunk, _total| {}, || {}),
    )
    .await;

    cleanup_update_artifacts();

    if !matches!(result, Ok(Ok(()))) {
        app.dialog()
            .message("Update download or install failed. Try again later from Help → Check for Updates.")
            .title("Update")
            .kind(MessageDialogKind::Warning)
            .blocking_show();
    } else {
        clear_dismissed_version(&app);
        // After a successful install the process usually exits; cleanup above covers leftovers.
    }
}

fn prompt_update(app: AppHandle, update: tauri_plugin_updater::Update, interactive: bool) {
    let version = update.version.clone();
    if !interactive {
        if let Some(dismissed) = read_dismissed_version(&app) {
            if dismissed == version {
                return;
            }
        }
    }

    let notes = update
        .body
        .clone()
        .unwrap_or_else(|| "A new version is ready.".to_string());
    let msg = format!(
        "Version {} is available.\n\n{}\n\nDownload and install now?",
        version,
        truncate_chars(&notes, 400)
    );

    let app2 = app.clone();
    let version_for_dismiss = version.clone();
    app.dialog()
        .message(msg)
        .title("Update — RTL Markdown Viewer")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::YesNo)
        .show(move |accepted| {
            if !accepted {
                // User closed / declined: do not ask again until a newer version appears.
                write_dismissed_version(&app2, &version_for_dismiss);
                return;
            }
            tauri::async_runtime::spawn(async move {
                install_update(app2, update).await;
            });
        });
}

/// Soft check: fail fast offline; never hang the UI.
/// `interactive`: show "up to date" / offline messages (Help → Check for Updates).
async fn soft_check_updates(app: AppHandle, interactive: bool) {
    if !github_quickly_reachable().await {
        if interactive {
            app.dialog()
                .message("GitHub is not reachable. Check your internet connection and try again.")
                .title("Check for Updates")
                .kind(MessageDialogKind::Info)
                .blocking_show();
        }
        return;
    }

    let updater = match app.updater() {
        Ok(u) => u,
        Err(_) => {
            if interactive {
                app.dialog()
                    .message("Updater is not available in this build.")
                    .title("Check for Updates")
                    .kind(MessageDialogKind::Warning)
                    .blocking_show();
            }
            return;
        }
    };

    let check = tokio::time::timeout(Duration::from_secs(4), updater.check()).await;
    let update = match check {
        Ok(Ok(Some(update))) => update,
        Ok(Ok(None)) => {
            if interactive {
                app.dialog()
                    .message("You are on the latest version.")
                    .title("Check for Updates")
                    .kind(MessageDialogKind::Info)
                    .blocking_show();
            }
            return;
        }
        _ => {
            if interactive {
                app.dialog()
                    .message("Could not check for updates. Try again later.")
                    .title("Check for Updates")
                    .kind(MessageDialogKind::Warning)
                    .blocking_show();
            }
            return;
        }
    };

    prompt_update(app, update, interactive);
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let new_file = MenuItem::with_id(app, "file_new", "New Tab", true, Some("CmdOrCtrl+N"))?;
    let open = MenuItem::with_id(app, "file_open", "Open…", true, Some("CmdOrCtrl+O"))?;
    let save = MenuItem::with_id(app, "file_save", "Save", true, Some("CmdOrCtrl+S"))?;
    let save_as =
        MenuItem::with_id(app, "file_save_as", "Save As…", true, Some("CmdOrCtrl+Shift+S"))?;
    let exit = MenuItem::with_id(app, "file_exit", "Exit", true, Some("Alt+F4"))?;
    let file = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &new_file,
            &open,
            &save,
            &save_as,
            &PredefinedMenuItem::separator(app)?,
            &exit,
        ],
    )?;

    let check_updates =
        MenuItem::with_id(app, "help_check_updates", "Check for Updates…", true, None::<&str>)?;
    let about = MenuItem::with_id(app, "help_about", "About", true, None::<&str>)?;
    let help = Submenu::with_items(
        app,
        "Help",
        true,
        &[&check_updates, &PredefinedMenuItem::separator(app)?, &about],
    )?;

    Menu::with_items(app, &[&file, &help])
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
fn pick_markdown_open_many(app: AppHandle) -> Vec<String> {
    let files = match app
        .dialog()
        .file()
        .add_filter("Markdown", &["md", "markdown"])
        .blocking_pick_files()
    {
        Some(files) => files,
        None => return Vec::new(),
    };
    files
        .into_iter()
        .filter_map(file_path_to_string)
        .collect()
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
        .message("You have unsaved changes. Continue without saving?")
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
    cleanup_update_artifacts();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppState {
            current_path: Mutex::new(None),
        })
        .setup(|app| {
            let menu = build_menu(app.handle())?;
            app.set_menu(menu)?;

            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                // Let the UI appear first; never block launch.
                tokio::time::sleep(Duration::from_secs(2)).await;
                soft_check_updates(handle, false).await;
            });
            Ok(())
        })
        .on_menu_event(|app, event| {
            match event.id().as_ref() {
                "file_new" => {
                    let _ = app.emit("menu-new", ());
                }
                "file_open" => {
                    let _ = app.emit("menu-open", ());
                }
                "file_save" => {
                    let _ = app.emit("menu-save", ());
                }
                "file_save_as" => {
                    let _ = app.emit("menu-save-as", ());
                }
                "file_exit" => {
                    app.exit(0);
                }
                "help_check_updates" => {
                    let handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        soft_check_updates(handle, true).await;
                    });
                }
                "help_about" => {
                    let version = app.package_info().version.to_string();
                    app.dialog()
                        .message(format!(
                            "RTL Markdown Viewer\nVersion {}\n\nOpen-source Markdown viewer for Persian & Arabic (RTL).\nhttps://github.com/nekooee/rtl-markdown-viewer",
                            version
                        ))
                        .title("About")
                        .kind(MessageDialogKind::Info)
                        .blocking_show();
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            take_startup_path,
            get_current_path,
            set_current_path,
            read_text_file,
            write_text_file,
            set_window_title,
            pick_markdown_open,
            pick_markdown_open_many,
            pick_markdown_save,
            ask_discard,
            show_error
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
