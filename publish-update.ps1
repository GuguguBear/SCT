# 发布 SCT 自动更新包到开源仓库 GuguguBear/SCT
# 过渡期内同时发布到 GuguguBear/SCT-releases，让尚未升级的旧客户端仍能更新。
# 客户端只从公开 Releases 下载已签名安装包。不要把本机路径、口令或局域网地址写进仓库。
# 用法:
#   .\publish-update.ps1
#   .\publish-update.ps1 -Notes "修复覆盖层"
# 每次发布都会先把版本号升高，否则已安装的旧程序不会更新。

[CmdletBinding()]
param(
    [string]$Notes = "SCT 更新"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:ProgramFiles\nodejs;$env:Path"

function Write-Step([string]$Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Invoke-Native([string]$File, [string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$File $($Arguments -join ' ') 失败，退出码 $LASTEXITCODE"
    }
}

function Get-PublishedVersion([string]$Repo) {
    try {
        $published = Invoke-RestMethod "https://github.com/$Repo/releases/latest/download/latest.json"
        return [string]$published.version
    } catch {
        return ""
    }
}

function Convert-VersionValue([string]$Value) {
    $parts = $Value.Split(".")
    return ([int]$parts[0] * 1000000) + ([int]$parts[1] * 1000) + [int]$parts[2]
}

function Publish-ReleaseAssets([string]$Repo, [string]$Tag, [string]$Title, [string]$Notes, [string[]]$Assets) {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    gh release view $Tag --repo $Repo 1>$null 2>$null
    $releaseExists = $LASTEXITCODE -eq 0
    $ErrorActionPreference = $previous
    if ($releaseExists) {
        gh release upload $Tag @Assets --repo $Repo --clobber
    } else {
        gh release create $Tag @Assets --repo $Repo --title $Title --notes $Notes
    }
}

function Assert-PublishedChannel([string]$Repo, [string]$Version) {
    $uploaded = $null
    for ($attempt = 1; $attempt -le 8; $attempt++) {
        try {
            $uploaded = Invoke-RestMethod "https://github.com/$Repo/releases/latest/download/latest.json"
            if ([string]$uploaded.version -eq $Version) { break }
        } catch {
            $uploaded = $null
        }
        Start-Sleep -Seconds 3
    }
    if (-not $uploaded) {
        throw "$Repo 更新通道暂时读不到 latest.json。"
    }
    if ([string]$uploaded.version -ne $Version) {
        throw "$Repo 更新通道版本仍是 $($uploaded.version)，不是 $Version。旧程序不会更新。"
    }
    $uploadedUrl = [string]$uploaded.platforms.'windows-x86_64'.url
    if ($uploadedUrl -notlike "*_${Version}_*") {
        throw "$Repo 更新通道安装包地址仍是 $uploadedUrl，不是 $Version。旧程序会下到错误的安装包。"
    }
}

$repo = "GuguguBear/SCT"
$legacyRepo = "GuguguBear/SCT-releases"
$publishedVersion = Get-PublishedVersion $repo
$legacyVersion = Get-PublishedVersion $legacyRepo
if (-not $publishedVersion) {
    Write-Host "开源仓库还没有更新清单，将按旧更新通道和本地版本继续检查。" -ForegroundColor Yellow
}
if ($legacyVersion) {
    if (-not $publishedVersion -or (Convert-VersionValue $legacyVersion) -gt (Convert-VersionValue $publishedVersion)) {
        $publishedVersion = $legacyVersion
    }
}

$conf = Get-Content (Join-Path $Root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
$version = [string]$conf.version
if ($publishedVersion) {
    $localValue = Convert-VersionValue $version
    $publishedValue = Convert-VersionValue $publishedVersion
    if ($localValue -le $publishedValue) {
        Write-Step "已发布版本是 $publishedVersion，先提高版本号"
        $version = & (Join-Path $Root "bump-version.ps1")
    }
}
$tag = "v$version"

Write-Step "发布前检查"
Invoke-Native "npx" @("tsc", "--noEmit")
Push-Location (Join-Path $Root "website")
try {
    Invoke-Native "npx" @("tsc", "--noEmit")
} finally {
    Pop-Location
}
Invoke-Native "cargo" @("test", "--manifest-path", (Join-Path $Root "src-tauri\Cargo.toml"))
Invoke-Native "node" @((Join-Path $Root "scripts\check-public-secrets.mjs"))

Write-Step "检查 GitHub 登录"
gh auth status | Out-Host

Write-Step "确认开源仓库可以发布更新"
gh repo view $repo --json name | Out-Null
gh repo view $legacyRepo --json name | Out-Null

Write-Step "编译并签名 $version"
& (Join-Path $Root "build.ps1") -Mode Release
if ($LASTEXITCODE -ne 0) {
    throw "编译失败"
}

$nsis = Get-ChildItem (Join-Path $Root "release") -Filter "*-setup.exe" |
    Where-Object { $_.Name -like "*_${version}_*" } |
    Select-Object -First 1
if (-not $nsis) {
    throw "没有找到 $version 的 NSIS 安装包"
}
$sigPath = "$($nsis.FullName).sig"
if (-not (Test-Path $sigPath)) {
    throw "没有找到签名文件 $sigPath。请确认 %USERPROFILE%\.tauri\sct.key 存在。"
}

$signature = (Get-Content $sigPath -Raw).Trim()
$assetName = $nsis.Name
if ($assetName -notlike "*_${version}_*") {
    throw "安装包 $assetName 与版本 $version 不一致"
}
$sigText = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($signature))
if ($sigText -notmatch [regex]::Escape("file:$assetName") -or $sigText -notmatch [regex]::Escape("version:$version")) {
    throw "签名文件与 $assetName / $version 不一致"
}

function Write-LatestJson([string]$TargetRepo) {
    $downloadUrl = "https://github.com/$TargetRepo/releases/download/$tag/$assetName"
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
    $latestPath = Join-Path $Root "release\latest.json"
    $latestJson = $latest | ConvertTo-Json -Depth 6
    [System.IO.File]::WriteAllText($latestPath, $latestJson, [System.Text.UTF8Encoding]::new($false))
    return $latestPath
}

$msi = Get-ChildItem (Join-Path $Root "release") -Filter "*.msi" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "*_${version}_*" } |
    Select-Object -First 1
$apk = Join-Path $Root "release\SCT-tablet.apk"
if (-not (Test-Path $apk)) {
    throw "没有找到平板 APK $apk"
}

Write-Step "上传 $tag 到开源仓库"
$latestPath = Write-LatestJson $repo
$assets = @($nsis.FullName, $sigPath, $latestPath, $apk)
if ($msi) { $assets += $msi.FullName }
Publish-ReleaseAssets $repo $tag "SCT $version" $Notes $assets

Write-Step "同步 $tag 到过渡更新通道"
$legacyLatestPath = Write-LatestJson $legacyRepo
$legacyAssets = @($nsis.FullName, $sigPath, $legacyLatestPath, $apk)
if ($msi) { $legacyAssets += $msi.FullName }
Publish-ReleaseAssets $legacyRepo $tag "SCT $version" $Notes $legacyAssets

Write-Host ""
Assert-PublishedChannel $repo $version
Assert-PublishedChannel $legacyRepo $version

Write-Host ""
Write-Host "已发布 $tag 到 https://github.com/$repo/releases/tag/$tag" -ForegroundColor Green
Write-Host "过渡期内也同步到 https://github.com/$legacyRepo/releases/tag/$tag" -ForegroundColor Green
