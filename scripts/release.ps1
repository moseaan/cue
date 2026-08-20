# Ship a CUE version so About → Check for updates can download it.
#
# Check for updates does NOT look at git commits. It fetches
# https://github.com/moseaan/cue/releases/latest/download/latest.json
# and compares that version to the installed app. A source push is not enough;
# this script builds the signed NSIS installer and uploads a GitHub Release.
#
# Usage (from C:\Users\369\src\cue):
#   bun run release -- 0.1.3
#   bun run release -- 0.1.3 "Removed About header"

param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Version,
    [Parameter(Position = 1)]
    [string]$Notes = ""
)

$ErrorActionPreference = "Stop"

if ($Version -notmatch '^\d+\.\d+\.\d+$') {
    throw "Version must look like 0.1.3, got '$Version'"
}

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$keyPath = Join-Path $env:USERPROFILE ".tauri\cue.key"
if (-not (Test-Path $keyPath)) {
    throw "Missing updater signing key: $keyPath"
}

$env:Path = "$env:LOCALAPPDATA\Microsoft\WinGet\Links;$env:USERPROFILE\.cargo\bin;C:\Program Files\CMake\bin;C:\VulkanSDK\1.4.357.0\Bin;$env:Path"
$env:CARGO_TARGET_DIR = "C:\cvt"
$env:VULKAN_SDK = "C:\VulkanSDK\1.4.357.0"
$env:CMAKE_POLICY_VERSION_MINIMUM = "3.5"
$env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content $keyPath -Raw).Trim()
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""

function Set-FileVersion([string]$Path, [string]$OldPattern, [string]$NewText) {
    $text = Get-Content -Raw -Path $Path
    $updated = [regex]::Replace($text, $OldPattern, $NewText, 1)
    if ($updated -eq $text) {
        throw "Failed to bump version in $Path"
    }
    Set-Content -Path $Path -Value $updated -NoNewline
}

Write-Host "Bumping version to $Version"

Set-FileVersion (Join-Path $Root "package.json") '"version": "\d+\.\d+\.\d+"' "`"version`": `"$Version`""
Set-FileVersion (Join-Path $Root "src-tauri\tauri.conf.json") '"version": "\d+\.\d+\.\d+"' "`"version`": `"$Version`""
Set-FileVersion (Join-Path $Root "src-tauri\Cargo.toml") '(?m)^version = "\d+\.\d+\.\d+"' "version = `"$Version`""
Set-FileVersion (Join-Path $Root "src-tauri\Cargo.lock") '(?s)name = "cue"\r?\nversion = "\d+\.\d+\.\d+"' "name = `"cue`" `nversion = `"$Version`""
Set-FileVersion (Join-Path $Root "README.md") 'CUE_\d+\.\d+\.\d+_x64-setup.exe' "CUE_${Version}_x64-setup.exe"
Set-FileVersion (Join-Path $Root "BUILD.md") 'CUE_\d+\.\d+\.\d+_x64-setup.exe' "CUE_${Version}_x64-setup.exe"
Set-FileVersion (Join-Path $Root "src\components\settings\about\AboutSettings.tsx") 'setVersion\("\d+\.\d+\.\d+"\)' "setVersion(`"$Version`")"
Set-FileVersion (Join-Path $Root "src\components\footer\Footer.tsx") 'setVersion\("\d+\.\d+\.\d+"\)' "setVersion(`"$Version`")"

Get-Process cue -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host "Building signed NSIS installer..."
bunx --bun tauri build --bundles nsis
if ($LASTEXITCODE -ne 0) { throw "tauri build failed" }

$setup = "C:\cvt\release\bundle\nsis\CUE_${Version}_x64-setup.exe"
$sigPath = "$setup.sig"
if (-not (Test-Path $setup)) { throw "Missing installer $setup" }
if (-not (Test-Path $sigPath)) { throw "Missing signature $sigPath — signing key failed" }

$signature = (Get-Content $sigPath -Raw).Trim()
if (-not $Notes) {
    $Notes = "CUE $Version"
}
$pubDate = [DateTime]::UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ")
$url = "https://github.com/moseaan/cue/releases/download/v$Version/CUE_${Version}_x64-setup.exe"

$manifest = [ordered]@{
    version  = $Version
    notes    = $Notes
    pub_date = $pubDate
    platforms = [ordered]@{
        "windows-x86_64"      = [ordered]@{ url = $url; signature = $signature }
        "windows-x86_64-nsis" = [ordered]@{ url = $url; signature = $signature }
    }
}
$latestPath = "C:\cvt\release\bundle\nsis\latest.json"
$manifest | ConvertTo-Json -Depth 6 | Set-Content -Path $latestPath -Encoding utf8

Write-Host "Committing and tagging v$Version"
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock README.md BUILD.md src/components/settings/about/AboutSettings.tsx src/components/footer/Footer.tsx
git commit -m "Release CUE $Version"
git tag -f "v$Version"
git push origin HEAD:main
git push origin "v$Version" --force

$releaseNotes = @"
CUE $Version

$Notes

Install with ``CUE_${Version}_x64-setup.exe``, or use About → Check for updates from an older CUE.
"@

if (gh release view "v$Version" --repo moseaan/cue 2>$null) {
    gh release upload "v$Version" $setup $sigPath $latestPath --repo moseaan/cue --clobber
    gh release edit "v$Version" --repo moseaan/cue --title "CUE $Version" --notes $releaseNotes
} else {
    gh release create "v$Version" $setup $sigPath $latestPath --repo moseaan/cue --title "CUE $Version" --notes $releaseNotes
}

Write-Host ""
Write-Host "Published https://github.com/moseaan/cue/releases/tag/v$Version"
Write-Host "Older CUE installs can now click About → Check for updates."
