$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$SourceRbxm = Join-Path $RepoRoot "dist\FigtoBlox.rbxm"
$PluginsDir = Join-Path $env:LOCALAPPDATA "Roblox\Plugins"

if (-not (Test-Path $PluginsDir)) {
    New-Item -ItemType Directory -Force -Path $PluginsDir | Out-Null
}

if (Get-Command rojo -ErrorAction SilentlyContinue) {
    Write-Host "Building latest FigtoBlox.rbxm via Rojo..." -ForegroundColor Cyan
    rojo build (Join-Path $RepoRoot "studio-plugin\default.project.json") -o $SourceRbxm
}

$TargetRbxm = Join-Path $PluginsDir "FigtoBlox.rbxm"
Copy-Item -LiteralPath $SourceRbxm -Destination $TargetRbxm -Force
Write-Host "✅ Installed FigtoBlox plugin to: $TargetRbxm" -ForegroundColor Green
