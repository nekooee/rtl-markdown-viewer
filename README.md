<div dir="rtl">

# RTL Markdown Viewer and Editor

**نمایشگر و ویرایشگر مارک‌داون راست‌به‌چپ (RTL) برای ویندوز** — مناسب متن فارسی (فارسی / Farsi) و عربی، پیش‌نمایش زنده، باز کردن فایل‌های `.md` و `.markdown`، کاملاً آفلاین، با فونت **وزیرمتن (Vazirmatn)** و پشتیبانی از نمودارهای Mermaid.

### بالعربية

هذا برنامج مفتوح المصدر لعرض وتحرير ملفات الماركداون على نظام ويندوز، مُصمَّم خصيصاً للنصوص من اليمين إلى اليسار (RTL). يتيح كتابة وقراءة المحتوى بالعربية والفارسية بسهولة، مع معاينة فورية أثناء الكتابة، والعمل دون الحاجة إلى اتصال بالإنترنت، وخط وزيرمتن، ودعم مخططات Mermaid، وتحديثات اختيارية من GitHub.

</div>

## English

**Open-source Markdown viewer and editor for Windows.** Use LTR or RTL — right-to-left is optional, not required. Especially helpful for Persian (Farsi) and Arabic, but anyone can install and write in English or other LTR languages. Live preview, open `.md` / `.markdown` files, offline desktop app (Tauri / Rust), Vazirmatn font, Mermaid diagrams, soft updates from GitHub Releases.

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

- Live Markdown preview (LTR or RTL — switch anytime)
- Multi-tab editing (Notepad++-style): one tab per file, `+` for a new blank tab, tabs restored after restart
- Tab context menu: Close this tab / Close other tabs / Close all
- Open / Save / Save As for `.md` and `.markdown` (multi-select Open)
- Windows file association: installer sets `.md` / `.markdown` to open with this app by default
- Offline Mermaid diagrams
- English menus (File / Help), including File → New Tab
- Optional RTL for Persian & Arabic (default RTL; remembered next launch; LTR works fine too)
- Soft update check: only if GitHub is reachable; fails fast when offline; snooze until a newer version
- Help → Check for Updates (manual)

## Try online (web demo)

نسخهٔ آزمایشی تحت وب (رایگان، بدون نصب):  
**[https://nekooee.github.io/rtl-markdown-viewer/](https://nekooee.github.io/rtl-markdown-viewer/)**

Try the live browser demo (no install):  
**https://nekooee.github.io/rtl-markdown-viewer/**

The Windows desktop app still has Open/Save, file association, and offline updates; the web demo is for a quick look in the browser.

## Download

Install from [GitHub Releases](https://github.com/nekooee/rtl-markdown-viewer/releases)

Latest installer: [v0.1.5](https://github.com/nekooee/rtl-markdown-viewer/releases/tag/v0.1.5)

## Build on Windows

Requirements: Node.js, Rust (`x86_64-pc-windows-gnu` or MSVC), MinGW or VS Build Tools (with `gcc` on `PATH`), WebView2.

For signed updater artifacts, set `TAURI_SIGNING_PRIVATE_KEY` (key contents) or `TAURI_SIGNING_PRIVATE_KEY_PATH` (path to your local private key file). Do not commit the key.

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
