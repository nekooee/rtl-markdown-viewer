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

# Resolve Rust/Cargo from env or the default user install (no machine-specific paths).
if ($env:CARGO_HOME -and (Test-Path (Join-Path $env:CARGO_HOME "bin"))) {
  $CargoBin = Join-Path $env:CARGO_HOME "bin"
} else {
  $CargoBin = Join-Path $env:USERPROFILE ".cargo\bin"
}
$env:PATH = "$CargoBin;" + $env:PATH
$gcc = Get-Command gcc -ErrorAction SilentlyContinue
if (-not $gcc) {
  throw "gcc/MinGW not found on PATH. Install MinGW (WinLibs or similar) and ensure gcc.exe is available."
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

Write-Host "==> Ensuring staged CSS/JS use Vazirmatn (no Iran Sans)"
$cssPath = Join-Path $Ui "style.css"
$css = Get-Content -Raw -Encoding UTF8 $cssPath
# Legacy renames if an older source snapshot still mentions Iran Sans.
$css = [regex]::Replace($css, 'is-iransans', 'is-vazirmatn')
$css = [regex]::Replace($css, 'IRANSans', 'Vazirmatn')
$css = [regex]::Replace($css, 'fonts/iransans/[^")]+', 'fonts/vazirmatn/vazirmatn-arabic-400-normal.woff2')
Set-Content -Path $cssPath -Value $css -Encoding UTF8

$jsPath = Join-Path $Ui "app.js"
$js = Get-Content -Raw -Encoding UTF8 $jsPath
$js = [regex]::Replace($js, 'iransans', 'vazirmatn')
$js = [regex]::Replace($js, 'ایران‌سنس', 'Vazirmatn')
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

# Updater signing: set TAURI_SIGNING_PRIVATE_KEY, or TAURI_SIGNING_PRIVATE_KEY_PATH to a local key file.
if (-not $env:TAURI_SIGNING_PRIVATE_KEY) {
  $keyPath = $env:TAURI_SIGNING_PRIVATE_KEY_PATH
  if ($keyPath -and (Test-Path $keyPath)) {
    $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw -Encoding UTF8 $keyPath
  } else {
    throw "Set TAURI_SIGNING_PRIVATE_KEY or TAURI_SIGNING_PRIVATE_KEY_PATH for updater signing."
  }
}
if ($null -eq $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD) {
  $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
}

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
  # UTF-8 without BOM — Tauri updater / serde_json reject a leading BOM and then
  # soft-check fails silently on startup.
  $json = ($latest | ConvertTo-Json -Depth 6)
  [System.IO.File]::WriteAllText($latestPath, $json, [System.Text.UTF8Encoding]::new($false))
  Write-Host "Wrote $latestPath (asset=$assetName)"
} else {
  Write-Host "WARN: updater artifacts incomplete; latest.json not written"
  Write-Host "  setup=$([bool]$setup) sig=$([bool]$sigFile) zip=$([bool]$zip) cargoTarget=$cargoTarget"
}

Write-Host "==> Done. Installer(s) in $Release"
Get-ChildItem $Release | Select-Object Name, Length, LastWriteTime
