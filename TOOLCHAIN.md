# Windows build toolchain (this machine)

Use the lightweight MinGW path — not Visual Studio.

| Component | Path |
|---|---|
| MinGW / GCC | `E:\Program Files\mingw64` |
| Rust (`rustup`) | `E:\dev\rustup` |
| Cargo | `E:\dev\cargo` |

Default Rust target: `stable-x86_64-pc-windows-gnu`

Build:

```powershell
cd D:\webproject\markdown\desktop
.\build.ps1
```
