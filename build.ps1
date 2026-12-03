param(
  [switch]$Dev,
  [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ParentWeb = Split-Path -Parent $Root
$BundledWeb = Join-Path $Root "web-src"
# Prefer bundled web-src (GitHub checkout). Fall back to parent markdown web project when developing locally.
$RepoRoot = if (Test-Path (Join-Path $BundledWeb "app.js")) { $BundledWeb } else { $ParentWeb }
$Ui = Join-Path $Root "ui"
$Vendor = Join-Path $Root "vendor"
$Release = Join-Path $Root "release"
$SrcTauri = Join-Path $Root "src-tauri"
Write-Host "UI source: $RepoRoot"

# Toolchain on E: (Rust + MinGW). Prefer these over anything on C:.
$CargoBin = if (Test-Path "E:\dev\cargo\bin") { "E:\dev\cargo\bin" } else { Join-Path $env:USERPROFILE ".cargo\bin" }
$MingwBin = "E:\Program Files\mingw64\bin"
$env:RUSTUP_HOME = if (Test-Path "E:\dev\rustup") { "E:\dev\rustup" } else { $env:RUSTUP_HOME }
$env:CARGO_HOME = if (Test-Path "E:\dev\cargo") { "E:\dev\cargo" } else { $env:CARGO_HOME }
$env:PATH = "$MingwBin;$CargoBin;" + $env:PATH
if (-not (Test-Path (Join-Path $MingwBin "gcc.exe"))) {
  throw "MinGW not found at $MingwBin. Install WinLibs MinGW there first."
}

function Ensure-Dir([string]$Path) {
  New-Item -ItemType Directory -Force -Path $Path | Out-Null
}

function Download-File([string]$Url, [string]$OutFile) {
  Ensure-Dir (Split-Path -Parent $OutFile)
  Write-Host "Downloading $Url"
  Invoke-WebRequest -Uri $Url -OutFile $OutFile -UseBasicParsing
}

Write-Host "==> Staging UI from web project"
if (Test-Path $Ui) { Remove-Item -Recurse -Force $Ui }
Ensure-Dir $Ui
Ensure-Dir (Join-Path $Ui "fonts\vazirmatn")
Ensure-Dir $Vendor
Ensure-Dir $Release

$copyFiles = @("index.html", "app.js", "style.css", "favicon.svg", "favicon.png", "apple-touch-icon.png")
foreach ($f in $copyFiles) {
  $src = Join-Path $RepoRoot $f
  if (-not (Test-Path $src)) { throw "Missing source file: $src" }
  Copy-Item $src (Join-Path $Ui $f) -Force
}
Copy-Item (Join-Path $Root "desktop-bridge.js") (Join-Path $Ui "desktop-bridge.js") -Force

$mermaid = Join-Path $Vendor "mermaid.min.js"
if (-not (Test-Path $mermaid)) {
  Download-File "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js" $mermaid
}
Copy-Item $mermaid (Join-Path $Ui "mermaid.min.js") -Force

$vazirFiles = @(
  @{ Name = "vazirmatn-latin-ext-400-normal.woff2"; Weight = 400 },
  @{ Name = "vazirmatn-latin-ext-500-normal.woff2"; Weight = 500 },
  @{ Name = "vazirmatn-latin-ext-700-normal.woff2"; Weight = 700 },
  @{ Name = "vazirmatn-arabic-400-normal.woff2"; Weight = 400 },
  @{ Name = "vazirmatn-arabic-500-normal.woff2"; Weight = 500 },
  @{ Name = "vazirmatn-arabic-700-normal.woff2"; Weight = 700 },
  @{ Name = "vazirmatn-latin-400-normal.woff2"; Weight = 400 },
  @{ Name = "vazirmatn-latin-500-normal.woff2"; Weight = 500 },
  @{ Name = "vazirmatn-latin-700-normal.woff2"; Weight = 700 }
)

$vazirDir = Join-Path $Vendor "vazirmatn"
Ensure-Dir $vazirDir
foreach ($vf in $vazirFiles) {
  $dest = Join-Path $vazirDir $vf.Name
  if (-not (Test-Path $dest)) {
    Download-File ("https://cdn.jsdelivr.net/npm/@fontsource/vazirmatn@5.2.8/files/" + $vf.Name) $dest
  }
  Copy-Item $dest (Join-Path $Ui "fonts\vazirmatn\$($vf.Name)") -Force
}

Write-Host "==> Rewriting staged CSS/JS for Vazirmatn (desktop only)"
$cssPath = Join-Path $Ui "style.css"
$css = Get-Content -Raw -Encoding UTF8 $cssPath
$fontFace = @"
@font-face {
  font-family: Vazirmatn;
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("fonts/vazirmatn/vazirmatn-arabic-400-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-ext-400-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-400-normal.woff2") format("woff2");
}
@font-face {
  font-family: Vazirmatn;
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url("fonts/vazirmatn/vazirmatn-arabic-500-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-ext-500-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-500-normal.woff2") format("woff2");
}
@font-face {
  font-family: Vazirmatn;
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url("fonts/vazirmatn/vazirmatn-arabic-700-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-ext-700-normal.woff2") format("woff2"),
       url("fonts/vazirmatn/vazirmatn-latin-700-normal.woff2") format("woff2");
}

"@
$css = [regex]::Replace($css, '(?s)@font-face\s*\{.*?\}\s*', '')
$css = $fontFace + $css
# Case-sensitive: do class rename before font-family rename (PowerShell -replace is case-insensitive by default).
$css = [regex]::Replace($css, 'is-iransans', 'is-vazirmatn')
$css = [regex]::Replace($css, 'IRANSans', 'Vazirmatn')
Set-Content -Path $cssPath -Value $css -Encoding UTF8

$jsPath = Join-Path $Ui "app.js"
$js = Get-Content -Raw -Encoding UTF8 $jsPath
$js = [regex]::Replace($js, 'iransans', 'vazirmatn')
$js = [regex]::Replace($js, 'ایران‌سنس', 'وزیرمتن')
Set-Content -Path $jsPath -Value $js -Encoding UTF8

$htmlPath = Join-Path $Ui "index.html"
$html = Get-Content -Raw -Encoding UTF8 $htmlPath
$html = $html -replace 'href="style\.css\?v=\d+"', 'href="style.css"'
$html = [regex]::Replace($html, '<script src="https://cdn\.jsdelivr\.net/npm/mermaid@[^"]+"></script>\s*', '')
$html = [regex]::Replace($html, '<script src="app\.js(?:\?v=\d+)?"></script>\s*', '')
$html = [regex]::Replace($html, '<script src="desktop-bridge\.js"></script>\s*', '')
$html = $html -replace '</body>', "<script src=`"mermaid.min.js`"></script>`r`n<script src=`"app.js`"></script>`r`n<script src=`"desktop-bridge.js`"></script>`r`n</body>"
Set-Content -Path $htmlPath -Value $html -Encoding UTF8

if (-not $SkipInstall) {
  Write-Host "==> npm install"
  Push-Location $Root
  try {
    npm install
  } finally {
    Pop-Location
  }
}

$iconSource = Join-Path $RepoRoot "apple-touch-icon.png"
$iconsDir = Join-Path $SrcTauri "icons"
Ensure-Dir $iconsDir
if (-not (Test-Path (Join-Path $iconsDir "icon.ico"))) {
  Write-Host "==> Generating icons"
  Push-Location $Root
  try {
    npx --yes @tauri-apps/cli icon $iconSource
  } finally {
    Pop-Location
  }
}

if ($Dev) {
  Write-Host "==> tauri dev"
  Push-Location $Root
  try {
    npx tauri dev
  } finally {
    Pop-Location
  }
  return
}

$signingKey = "E:\dev\tauri-keys\rtl-markdown-viewer.key"
if (-not (Test-Path $signingKey)) {
  throw "Missing updater signing key: $signingKey"
}
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw -Encoding UTF8 $signingKey
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""

Write-Host "==> tauri build (NSIS + updater artifacts)"
Push-Location $Root
try {
  npx tauri build
} finally {
  Pop-Location
}

# Prefer CARGO_TARGET_DIR when the environment redirects cargo output (e.g. sandbox cache).
$cargoTarget = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { Join-Path $SrcTauri "target" }
$bundleNsis = Join-Path $cargoTarget "release\bundle\nsis"
$bundleMsi = Join-Path $cargoTarget "release\bundle\msi"
$releaseBin = Join-Path $cargoTarget "release"
Ensure-Dir $Release
if (Test-Path $bundleNsis) {
  Copy-Item (Join-Path $bundleNsis "*") $Release -Force
}
if (Test-Path $bundleMsi) {
  Copy-Item (Join-Path $bundleMsi "*") $Release -Force
}

# Portable run from release\ needs WebView2Loader beside the exe
$builtExe = Join-Path $releaseBin "rtl-markdown-viewer.exe"
$builtDll = Join-Path $releaseBin "WebView2Loader.dll"
if (Test-Path $builtExe) { Copy-Item $builtExe $Release -Force }
if (Test-Path $builtDll) { Copy-Item $builtDll $Release -Force }

# latest.json for GitHub Releases updater endpoint
$conf = Get-Content -Raw -Encoding UTF8 (Join-Path $SrcTauri "tauri.conf.json") | ConvertFrom-Json
$version = [string]$conf.version
$setup = Get-ChildItem $Release -Filter "*-setup.exe" |
  Where-Object { $_.Name -like "*_${version}_*" } |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1
if (-not $setup) {
  $setup = Get-ChildItem $Release -Filter "*-setup.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}
$sigFile = Get-ChildItem $Release -Filter "*.sig" | Where-Object {
  $_.Name -eq ($setup.Name + ".sig") -or $_.Name -like "*_${version}_*setup.exe.sig" -or $_.Name -like "*_${version}_*.nsis.zip.sig"
} | Select-Object -First 1
if (-not $sigFile) {
  $sigFile = Get-ChildItem $Release -Filter "*.sig" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}
$zip = Get-ChildItem $Release -Filter "*.nsis.zip" |
  Where-Object { $_.Name -like "*_${version}_*" } |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1
$updateAsset = if ($zip) { $zip } else { $setup }
if ($updateAsset -and $sigFile) {
  $signature = (Get-Content -Raw -Encoding UTF8 $sigFile.FullName).Trim()
  # GitHub Releases replaces spaces with dots in asset download URLs.
  $assetName = ($updateAsset.Name -replace ' ', '.')
  $latest = [ordered]@{
    version = $version
    notes   = "RTL Markdown Viewer $version"
    pub_date = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = [ordered]@{
      "windows-x86_64" = [ordered]@{
        signature = $signature
        url = "https://github.com/nekooee/rtl-markdown-viewer/releases/download/v$version/$assetName"
      }
    }
  }
  $latestPath = Join-Path $Release "latest.json"
  ($latest | ConvertTo-Json -Depth 6) | Set-Content -Path $latestPath -Encoding UTF8
  Write-Host "Wrote $latestPath (asset=$assetName)"
} else {
  Write-Host "WARN: updater artifacts incomplete; latest.json not written"
  Write-Host "  setup=$([bool]$setup) sig=$([bool]$sigFile) zip=$([bool]$zip) cargoTarget=$cargoTarget"
}

Write-Host "==> Done. Installer(s) in $Release"
Get-ChildItem $Release | Select-Object Name, Length, LastWriteTime
