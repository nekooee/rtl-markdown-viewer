<div dir="rtl">

# RTL Markdown Viewer and Editor

**نمایشگر و ویرایشگر مارک‌داون راست‌به‌چپ (RTL) برای ویندوز** — مناسب متن فارسی (فارسی / Farsi) و عربی، پیش‌نمایش زنده، باز کردن فایل‌های `.md` و `.markdown`، کاملاً آفلاین، با فونت **وزیرمتن (Vazirmatn)** و پشتیبانی از نمودارهای Mermaid.

### بالعربية

هذا برنامج مفتوح المصدر لعرض وتحرير ملفات الماركداون على نظام ويندوز، مُصمَّم خصيصاً للنصوص من اليمين إلى اليسار (RTL). يتيح كتابة وقراءة المحتوى بالعربية والفارسية بسهولة، مع معاينة فورية أثناء الكتابة، والعمل دون الحاجة إلى اتصال بالإنترنت، وخط وزيرمتن، ودعم مخططات Mermaid، وتحديثات اختيارية من GitHub.

</div>

## English

**Open-source RTL Markdown viewer and editor for Windows** — Persian (Farsi) & Arabic friendly, right-to-left layout, live preview, open `.md` / `.markdown` files, offline desktop app (Tauri / Rust), Vazirmatn font, Mermaid diagrams, soft updates from GitHub Releases.

**Keywords:** markdown viewer, markdown editor, RTL, right-to-left, Persian, Farsi, Arabic, Windows desktop, Tauri, Rust, offline, Vazirmatn, Mermaid, live preview, open source, NSIS installer.

### Screenshot
<div dir="rtl">
  <img src="assets/screenshot.png" alt="RTL Markdown Viewer and Editor — live preview" width="1100">
</div>

### پشتیبانی از برنامه
حمایت شما باعث تداوم این پروژه و بروزرسانی مداوم آن خواهد شد 💝  
[پرداخت](https://www.coffeete.ir/nekooee)

### حمایت از طریق رمزارز
**Support via cryptocurrency**  
**الدعم عبر العملات المشفّرة**

تون‌کوین (TON) / TON coin:
<div dir="rtl">
    <img width="150" height="150" src="assets/ton-address.png" alt="آدرس تون‌کوین / TON address / عنوان TON">
</div>

## Features

- Live Markdown preview with RTL layout (Persian & Arabic)
- Open / Save / Save As for `.md` and `.markdown`
- Windows file association: installer sets `.md` / `.markdown` to open with this app by default
- Offline Mermaid diagrams
- English menus (File / Help) — clear for Persian and Arabic users
- RTL / LTR direction switch (default RTL; remembered next launch)
- Soft update check: only if GitHub is reachable; fails fast when offline; snooze until a newer version
- Help → Check for Updates (manual)

## Download

Install from [GitHub Releases](https://github.com/nekooee/rtl-markdown-viewer/releases)

Latest installer: [v0.1.3](https://github.com/nekooee/rtl-markdown-viewer/releases/tag/v0.1.3)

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

## License

Creative Commons Attribution-NonCommercial 4.0 International (**CC BY-NC 4.0**).

See [LICENSE](LICENSE) and https://creativecommons.org/licenses/by-nc/4.0/
