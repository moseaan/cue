# Building CUE (Windows)

CUE is a fork of Handy 0.9.5. Windows is the only v0.1 ship target.

## Toolchain

- Rust stable
- Bun
- CMake on PATH
- Vulkan SDK (`VULKAN_SDK` set)
- Visual Studio 2022 Build Tools (C++)
- `CARGO_TARGET_DIR=C:\cvt` (avoids Windows MAX_PATH failures)

## Commands

```
set CARGO_TARGET_DIR=C:\cvt
cd C:\Users\369\src\cue
bun install
bun run tauri build --bundles nsis
```

Installer: `C:\cvt\release\bundle\nsis\CUE_0.1.0_x64-setup.exe`

Dev:

```
bun run tauri dev
```

Do not leave Handy’s Azure `signCommand` in `tauri.conf.json`.
