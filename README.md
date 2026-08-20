# Cue

Speech to text for Windows. Hold a hotkey, talk, release. Cue turns speech into words on this PC, optionally cleans them with **S1-mini by Superwhisper**, then pastes into whatever app was focused.

Cue is a standalone tray utility. It is not Cuewing Studio and does not share settings with Handy.

Derived from [Handy](https://github.com/cjpais/Handy) (MIT). Cleanup model is **S1-mini by Superwhisper**.

## How to use

1. Install Cue. Leave Handy installed if you want; the hotkeys are different.
2. Launch once, finish onboarding, leave it in the tray.
3. Click into Discord / Chrome / Notepad.
4. Hold Ctrl+Alt+Space, speak, release. Raw-ish text pastes.
5. Hold Ctrl+Alt+Shift+Space to dictate + S1-mini cleanup (or turn “cleanup always” on in settings and just use the first hotkey).
6. Esc cancels an in-flight take.
7. Tray icon → Settings / Quit.

## Hotkeys

| Action | Default |
| --- | --- |
| Transcribe | `Ctrl+Alt+Space` |
| Transcribe + cleanup | `Ctrl+Alt+Shift+Space` |
| Cancel | `Esc` |

## Cleanup

S1-mini by Superwhisper runs locally on `127.0.0.1:17891`. It is not a chatbot. Thinking is off. If cleanup is down, Cue pastes the raw transcript.

Settings → Cleanup:

- Styling: Casual / Semi-casual / Semi-formal / Formal (default Semi-formal)
- Structure: Prose / Lists
- Context: General / Email
- Toggle: Cleanup on every transcription

## CLI

```
cue --toggle-transcription
cue --toggle-post-process
cue --cancel
cue --start-hidden
```

## Build (Windows)

Toolchain: Rust, Bun, CMake, Vulkan SDK, Visual Studio 2022 C++ Build Tools.

```
set CARGO_TARGET_DIR=C:\cvt
cd C:\Users\369\src\cue
bun install
bun run tauri build -- --bundles nsis
```

Installer: `C:\cvt\release\bundle\nsis\Cue_0.1.2_x64-setup.exe`

## Identity

- Display name: Cue
- Binary: `cue.exe`
- Identifier: `com.cue.voice`
- Data: `%APPDATA%\com.cue.voice` and `%LOCALAPPDATA%\com.cue.voice`

## Updates

About → **Check for updates** does **not** look at git commits. It only
fetches [`latest.json`](https://github.com/moseaan/cue/releases/latest/download/latest.json)
from a GitHub **Release** and downloads a signed installer. Pushing source
to `main` does not update installed copies.

To ship a version so that button works:

```
cd C:\Users\369\src\cue
bun run release -- 0.1.3
```

That bumps the version, builds `CUE_0.1.3_x64-setup.exe`, signs it, pushes
the tag, and uploads the Release (`setup.exe`, `.sig`, `latest.json`).
After that, any older CUE can click **Check for updates**.

Pushing a `v*` tag without the script also triggers `.github/workflows/release.yml`
on GitHub (skipped if the Release already has an installer).

## License

MIT. Cue / Sean Anthony 2026. Handy (cjpais) MIT retained. S1-mini by Superwhisper is Apache-2.0 plus naming clause — see `THIRD_PARTY.md`.
