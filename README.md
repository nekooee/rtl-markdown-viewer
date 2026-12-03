<div dir="rtl">

# RTL Markdown Viewer

نمایشگر و ویرایشگر مارک‌داون راست‌به‌چپ برای ویندوز؛ مناسب متن فارسی و عربی، پیش‌نمایش زنده، باز کردن فایل `.md`، کاملاً آفلاین، با فونت وزیرمتن.

عارض ومحرر ماركداون من اليمين لليسار لنظام ويندوز؛ مناسب للنصوص العربية والفارسية، معاينة مباشرة، فتح ملفات `.md`، يعمل دون اتصال، بخط وزيرمتن.

</div>

## English

RTL Markdown viewer and editor for Windows — Arabic & Persian friendly, open `.md` files, live preview, offline, optional updates from GitHub Releases. Font: **Vazirmatn**.

## Features

- Live Markdown preview with RTL layout
- Open / Save / Save As for `.md` and `.markdown`
- File association (Open with / double-click)
- Offline Mermaid diagrams
- Soft update check: only if GitHub is reachable; fails fast when offline

## Download

Install from [Releases](https://github.com/nekooee/rtl-markdown-viewer/releases).

## Build on Windows

Requirements: Node.js, Rust (`x86_64-pc-windows-gnu` or MSVC), MinGW or VS Build Tools, WebView2.

Updater signing private key must be available as `E:\dev\tauri-keys\rtl-markdown-viewer.key` (or set `TAURI_SIGNING_PRIVATE_KEY`).

```powershell
cd desktop
.\build.ps1
```

Outputs: `desktop\release\` (installer, `.nsis.zip`, `.sig`, `latest.json`).

## Authors

- bitneshan — bitneshan@gmail.com
- nekooee — nekooee@gmail.com

## License

MIT
