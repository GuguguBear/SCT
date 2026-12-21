# 发布 SCT 自动更新包到公开更新通道 GuguguBear/SCT-releases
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

$repo = "GuguguBear/SCT-releases"
$publishedVersion = ""
try {
    $published = Invoke-RestMethod "https://github.com/$repo/releases/latest/download/latest.json"
    $publishedVersion = [string]$published.version
} catch {
    Write-Host "暂时读不到已发布版本，将按本地版本继续检查。" -ForegroundColor Yellow
}

$conf = Get-Content (Join-Path $Root "src-tauri\tauri.conf.json") -Raw | ConvertFrom-Json
$version = [string]$conf.version
if ($publishedVersion) {
    $localParts = $version.Split(".")
    $publishedParts = $publishedVersion.Split(".")
    $localValue = ([int]$localParts[0] * 1000000) + ([int]$localParts[1] * 1000) + [int]$localParts[2]
    $publishedValue = ([int]$publishedParts[0] * 1000000) + ([int]$publishedParts[1] * 1000) + [int]$publishedParts[2]
    if ($localValue -le $publishedValue) {
        Write-Step "已发布版本是 $publishedVersion，先提高版本号"
        $version = & (Join-Path $Root "bump-version.ps1")
    }
}
$tag = "v$version"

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
    gh repo create $repo --public --description "SCT signed update packages"
}
$branch = gh api "repos/$repo" --jq ".default_branch"
if (-not $branch) {
    $tmp = Join-Path $env:TEMP "sct-releases-init"
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item -ItemType Directory -Path $tmp | Out-Null
    Push-Location $tmp
    try {
        git init -b main | Out-Null
        "# SCT Releases`n`nThis public repository only hosts signed SCT update packages.`n" | Set-Content -Path README.md -Encoding utf8
        git add README.md
        git -c user.name="GuguguBear" -c user.email="8349826+GuguguBear@users.noreply.github.com" commit -m "Initialize public SCT update channel." | Out-Null
        git remote add origin "https://github.com/$repo.git"
        git push -u origin main
    } finally {
        Pop-Location
    }
}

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
$latestPath = Join-Path $Root "release\latest.json"
$latestJson = $latest | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($latestPath, $latestJson, [System.Text.UTF8Encoding]::new($false))

Write-Step "上传 $tag"
$msi = Get-ChildItem (Join-Path $Root "release") -Filter "*.msi" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "*_${version}_*" } |
    Select-Object -First 1
$assets = @($nsis.FullName, $sigPath, $latestPath)
if ($msi) { $assets += $msi.FullName }

$previous = $ErrorActionPreference
$ErrorActionPreference = "Continue"
gh release view $tag --repo $repo 1>$null 2>$null
$releaseExists = $LASTEXITCODE -eq 0
$ErrorActionPreference = $previous
if ($releaseExists) {
    gh release upload $tag @assets --repo $repo --clobber
} else {
    gh release create $tag @assets --repo $repo --title "SCT $version" --notes $Notes
}

Write-Host ""
$uploaded = Invoke-RestMethod "https://github.com/$repo/releases/latest/download/latest.json"
if ([string]$uploaded.version -ne $version) {
    throw "更新通道版本仍是 $($uploaded.version)，不是 $version。旧程序不会更新。"
}
$uploadedUrl = [string]$uploaded.platforms.'windows-x86_64'.url
if ($uploadedUrl -notlike "*_${version}_*") {
    throw "更新通道安装包地址仍是 $uploadedUrl，不是 $version。旧程序会下到错误的安装包。"
}

Write-Host ""
Write-Host "已发布 $tag 到 https://github.com/$repo/releases/tag/$tag" -ForegroundColor Green
