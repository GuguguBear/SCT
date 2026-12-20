# 发布 SCT 自动更新包到公开更新通道 GuguguBear/SCT-releases
# 源码仓库保持私人；客户端只从公开 Releases 下载已签名安装包。
# 用法:
#   .\publish-update.ps1
#   .\publish-update.ps1 -Notes "修复覆盖层"

[CmdletBinding()]
param(
    [string]$Notes = "SCT 更新"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:ProgramFiles\nodejs;$env:USERPROFILE\.cargo\bin;$env:Path"

function Write-Step([string]$Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

$conf = Get-Content (Join-Path $Root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
$version = [string]$conf.version
$tag = "v$version"
$repo = "GuguguBear/SCT-releases"

Write-Step "检查 GitHub 登录"
gh auth status | Out-Host

Write-Step "确认公开更新仓库"
$exists = $true
try {
    gh repo view $repo --json name | Out-Null
} catch {
    $exists = $false
}
if (-not $exists) {
    gh repo create $repo --public --description "SCT signed update packages" --confirm
}

Write-Step "编译并签名 $version"
& (Join-Path $Root "build.ps1") -Mode Release
if ($LASTEXITCODE -ne 0) {
    throw "编译失败"
}

$nsis = Get-ChildItem (Join-Path $Root "src-tauri\target\release\bundle\nsis") -Filter "*-setup.exe" | Select-Object -First 1
if (-not $nsis) {
    throw "没有找到 NSIS 安装包"
}
$sigPath = "$($nsis.FullName).sig"
if (-not (Test-Path $sigPath)) {
    throw "没有找到签名文件 $sigPath。请确认 %USERPROFILE%\.tauri\sct.key 存在。"
}

$signature = (Get-Content $sigPath -Raw).Trim()
$assetName = $nsis.Name
$downloadUrl = "https://github.com/$repo/releases/download/$tag/$assetName"
$latest = [ordered]@{
    version = $version
    notes = $Notes
    pub_date = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = [ordered]@{
        "windows-x86_64" = [ordered]@{
            signature = $signature
            url = $downloadUrl
        }
    }
}
$latestPath = Join-Path $Root "src-tauri\target\release\bundle\latest.json"
$latest | ConvertTo-Json -Depth 6 | Set-Content -Path $latestPath -Encoding utf8

Write-Step "上传 $tag"
$msi = Get-ChildItem (Join-Path $Root "src-tauri\target\release\bundle\msi") -Filter "*.msi" -ErrorAction SilentlyContinue | Select-Object -First 1
$assets = @($nsis.FullName, $sigPath, $latestPath)
if ($msi) { $assets += $msi.FullName }

gh release view $tag --repo $repo 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) {
    gh release upload $tag @assets --repo $repo --clobber
} else {
    gh release create $tag @assets --repo $repo --title "SCT $version" --notes $Notes
}

Write-Host ""
Write-Host "已发布 $tag 到 https://github.com/$repo/releases/tag/$tag" -ForegroundColor Green
