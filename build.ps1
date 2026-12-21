# SCT 全自动编译脚本
# 用法:
#   .\build.ps1
#   .\build.ps1 -Mode Debug
#   .\build.ps1 -Mode Check
#   .\build.ps1 -SkipInstall
# 默认会同时编译 Windows 安装包和平板 APK。

[CmdletBinding()]
param(
    [ValidateSet("Release", "Debug", "Check")]
    [string]$Mode = "Release",
    [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

function Write-Step([string]$Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Write-Ok([string]$Text) {
    Write-Host "    $Text" -ForegroundColor Green
}

function Write-WarnLine([string]$Text) {
    Write-Host "    $Text" -ForegroundColor Yellow
}

function Refresh-Path {
    $machine = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $user = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $cargo = Join-Path $env:USERPROFILE ".cargo\bin"
    $npm = Join-Path $env:APPDATA "npm"
    $env:Path = "$machine;$user;$cargo;$npm"
}

function Test-Cmd([string]$Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Invoke-Native([string]$File, [string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$File $($Arguments -join ' ') 失败，退出码 $LASTEXITCODE"
    }
}

function Install-Winget([string]$Id, [string]$Label) {
    if (-not (Test-Cmd "winget")) {
        throw "未找到 winget，无法自动安装 $Label。请先安装 $Label 后重试。"
    }
    Write-WarnLine "正在安装 $Label ($Id)..."
    Invoke-Native "winget" @(
        "install", "--id", $Id, "-e",
        "--accept-package-agreements", "--accept-source-agreements"
    )
    Refresh-Path
}

function Ensure-Tool([string]$Command, [string]$WingetId, [string]$Label) {
    if (Test-Cmd $Command) {
        Write-Ok "$Label 已就绪"
        return
    }
    if ($SkipInstall) {
        throw "缺少 $Label，且指定了 -SkipInstall。"
    }
    Install-Winget $WingetId $Label
    if (-not (Test-Cmd $Command)) {
        throw "$Label 安装后仍不可用。请关闭终端后重新运行本脚本。"
    }
    Write-Ok "$Label 安装完成"
}

function Ensure-Msvc {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
    if (Test-Path $vswhere) {
        $path = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
        if ($path) {
            Write-Ok "MSVC 已就绪: $path"
            return
        }
    }
    if ($SkipInstall) {
        throw "缺少 Visual Studio C++ 生成工具，且指定了 -SkipInstall。"
    }
    Install-Winget "Microsoft.VisualStudio.2022.BuildTools" "Visual Studio 2022 Build Tools"
    Write-WarnLine "如安装程序要求重启，请重启后再运行本脚本。"
}

function Ensure-WebView2 {
    $keys = @(
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    )
    foreach ($key in $keys) {
        if (Test-Path $key) {
            Write-Ok "WebView2 已就绪"
            return
        }
    }
    Write-WarnLine "未检测到 WebView2 Runtime。编译仍可继续，运行时需要安装。"
}

function Ensure-Vendor {
    $needed = @(
        "vendor\starcitizen-sdk\crates\sc-telemetry-proto\proto\sc\game\telemetry\v1\api.proto",
        "vendor\starcitizen-sdk\crates\sc-field-catalog\fields.toml",
        "src-tauri\Cargo.toml",
        "package.json"
    )
    foreach ($item in $needed) {
        $path = Join-Path $Root $item
        if (-not (Test-Path $path)) {
            throw "缺少必要文件: $item"
        }
    }
    Write-Ok "项目文件完整"
}

function Install-Npm {
    $lock = Join-Path $Root "package-lock.json"
    $modules = Join-Path $Root "node_modules"
    $needInstall = -not (Test-Path $modules)
    if (-not $needInstall -and (Test-Path $lock)) {
        $needInstall = (Get-Item $lock).LastWriteTime -gt (Get-Item $modules).LastWriteTime
    }
    if (-not $needInstall -and -not (Test-Path (Join-Path $modules ".bin\tsc.cmd")) -and -not (Test-Path (Join-Path $modules "typescript\bin\tsc"))) {
        $needInstall = $true
    }
    if ($needInstall) {
        if (Test-Path $lock) {
            Write-WarnLine "正在执行 npm ci..."
            Invoke-Native "npm" @("ci")
        } else {
            Write-WarnLine "正在执行 npm install..."
            Invoke-Native "npm" @("install")
        }
    } else {
        Write-Ok "npm 依赖已就绪"
    }
}

function Get-AppVersion {
    $conf = Get-Content (Join-Path $Root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
    return [string]$conf.version
}

function Copy-ReleaseArtifacts {
    $profile = if ($Mode -eq "Debug") { "debug" } else { "release" }
    $version = Get-AppVersion
    $outDir = Join-Path $Root "release"
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null

    $exe = Join-Path $Root "src-tauri\target\$profile\sct.exe"
    if (Test-Path $exe) {
        Copy-Item $exe (Join-Path $outDir "sct.exe") -Force
    }

    $bundle = Join-Path $Root "src-tauri\target\$profile\bundle"
    if (Test-Path $bundle) {
        Get-ChildItem $bundle -Recurse -File | Where-Object {
            $_.Name -like "*_${version}_*" -or $_.Name -like "*_${version}-*" -or $_.Name -eq "latest.json"
        } | ForEach-Object {
            Copy-Item $_.FullName (Join-Path $outDir $_.Name) -Force
        }
    }
}

function Get-Artifacts {
    $outDir = Join-Path $Root "release"
    if (-not (Test-Path $outDir)) { return @() }
    return @(Get-ChildItem $outDir -File | Where-Object { $_.Name -ne ".gitkeep" })
}

Refresh-Path
Write-Host "SCT 全自动编译" -ForegroundColor White
Write-Host "目录: $Root"
Write-Host "模式: $Mode"

Write-Step "检查项目文件"
Ensure-Vendor

Write-Step "检查编译环境"
Ensure-Tool "node" "OpenJS.NodeJS.LTS" "Node.js"
Ensure-Tool "npm" "OpenJS.NodeJS.LTS" "npm"
Ensure-Tool "rustc" "Rustlang.Rustup" "Rust"
Ensure-Tool "cargo" "Rustlang.Rustup" "Cargo"
Ensure-Tool "protoc" "Google.Protobuf" "Protocol Buffers"
Ensure-Msvc
Ensure-WebView2

Write-Ok ("Node " + (node -v))
Write-Ok ("npm " + (npm -v))
Write-Ok (rustc -V)
Write-Ok (protoc --version)

Write-Step "安装前端依赖"
Install-Npm

Write-Step "编译前端"
Invoke-Native "npm" @("run", "build")
Write-Ok "前端编译完成"

if ($Mode -eq "Check") {
    Write-Step "检查 Rust 工程"
    Push-Location (Join-Path $Root "src-tauri")
    try {
        Invoke-Native "cargo" @("check")
    } finally {
        Pop-Location
    }
    Write-Ok "检查通过，未生成安装包"
    exit 0
}

Write-Step "编译 Tauri 应用"
$keyPath = Join-Path $env:USERPROFILE ".tauri\sct.key"
if (Test-Path $keyPath) {
    $env:TAURI_SIGNING_PRIVATE_KEY = $keyPath
    # Windows cannot keep an empty environment variable. Without CI, Tauri
    # treats the missing password as a prompt, even when the key has none.
    if (-not $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD) {
        $env:CI = "true"
    }
    Write-Ok "已加载更新签名密钥"
} else {
    Write-WarnLine "未找到 $keyPath，本次构建不会生成可自动更新的签名包"
}
if ($Mode -eq "Debug") {
    Invoke-Native "npm" @("run", "tauri", "--", "build", "--debug")
} else {
    Invoke-Native "npm" @("run", "tauri", "--", "build")
}

Write-Step "编译平板 APK"
Invoke-Native "powershell" @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", (Join-Path $Root "build-apk.ps1")
)

Write-Step "汇总打包文件到 release"
Copy-ReleaseArtifacts
Write-Ok (Join-Path $Root "release")

Write-Step "编译结果"
$artifacts = Get-Artifacts
if (-not $artifacts -or $artifacts.Count -eq 0) {
    throw "编译结束，但没有找到输出文件。"
}
foreach ($item in $artifacts) {
    Write-Ok $item.FullName
}

Write-Host ""
Write-Host "编译完成。" -ForegroundColor Green
