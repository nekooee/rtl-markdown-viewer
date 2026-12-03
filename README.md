<div dir="rtl">

# RTL Markdown Viewer

**نمایشگر و ویرایشگر مارک‌داون راست‌به‌چپ (RTL) برای ویندوز** — مناسب متن فارسی (فارسی / Farsi) و عربی، پیش‌نمایش زنده، باز کردن فایل‌های `.md` و `.markdown`، کاملاً آفلاین، با فونت **وزیرمتن (Vazirmatn)** و پشتیبانی از نمودارهای Mermaid.

**عارض ومحرر ماركداون من اليمين لليسار لنظام ويندوز** — مناسب للنصوص العربية والفارسية، معاينة مباشرة، فتح ملفات `.md`، يعمل دون اتصال، بخط **وزيرمتن**، مع دعم مخططات Mermaid.

</div>

## English

**Open-source RTL Markdown viewer and editor for Windows** — Persian (Farsi) & Arabic friendly, right-to-left layout, live preview, open `.md` / `.markdown` files, offline desktop app (Tauri / Rust), Vazirmatn font, Mermaid diagrams, soft updates from GitHub Releases.

**Keywords:** markdown viewer, markdown editor, RTL, right-to-left, Persian, Farsi, Arabic, Windows desktop, Tauri, Rust, offline, Vazirmatn, Mermaid, live preview, open source, NSIS installer.

### پشتیبانی از برنامه
حمایت شما باعث تداوم این پروژه و بروزرسانی مداوم آن خواهد شد 💝  
[پرداخت](https://www.coffeete.ir/nekooee)

### حمایت از طریق رمزارز
تون‌کوین (TON):
<div dir="rtl">
    <img width="150" height="150" src="assets/ton-address.png" alt="آدرس تون‌کوین">
</div>

## Features

- Live Markdown preview with RTL layout (Persian & Arabic)
- Open / Save / Save As for `.md` and `.markdown`
- Windows file association (Open with / double-click)
- Offline Mermaid diagrams
- English menus (File / Help) — clear for Persian and Arabic users
- Soft update check: only if GitHub is reachable; fails fast when offline; snooze until a newer version
- Help → Check for Updates (manual)

## Download

Install from [GitHub Releases](https://github.com/nekooee/rtl-markdown-viewer/releases)  
Web preview: [markdown.bitneshan.com](https://markdown.bitneshan.com)

Latest installer: [v0.1.0](https://github.com/nekooee/rtl-markdown-viewer/releases/tag/v0.1.0)

## Build on Windows

Requirements: Node.js, Rust (`x86_64-pc-windows-gnu` or MSVC), MinGW or VS Build Tools, WebView2.

Updater signing private key must be available as `E:\dev\tauri-keys\rtl-markdown-viewer.key` (or set `TAURI_SIGNING_PRIVATE_KEY`).

```powershell
cd desktop
.\build.ps1
```

Outputs: `desktop\release\` (installer, `.sig`, `latest.json`).

## Topics / SEO tags

`markdown` · `markdown-viewer` · `markdown-editor` · `rtl` · `right-to-left` · `persian` · `farsi` · `arabic` · `windows` · `desktop-app` · `tauri` · `rust` · `open-source` · `offline` · `vazirmatn` · `mermaid` · `live-preview` · `viewer` · `editor` · `nsis`

## Authors

- bitneshan — bitneshan@gmail.com
- nekooee — nekooee@gmail.com

## License

MIT — free to use, share, and modify.
