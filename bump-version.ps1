# 同步提高 SCT 版本号。自动更新只接受比当前安装版本更高的版本。
# 用法:
#   .\bump-version.ps1
#   .\bump-version.ps1 -Version 0.1.2

[CmdletBinding()]
param(
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

function Read-Text([string]$Path) {
    return [System.IO.File]::ReadAllText($Path)
}

function Write-Text([string]$Path, [string]$Text) {
    [System.IO.File]::WriteAllText($Path, $Text, [System.Text.UTF8Encoding]::new($false))
}

function Parse-Version([string]$Value) {
    $clean = $Value.Trim().TrimStart("v")
    if ($clean -notmatch '^(\d+)\.(\d+)\.(\d+)$') {
        throw "版本号必须是 x.y.z，当前是 $Value"
    }
    return [pscustomobject]@{
        Major = [int]$Matches[1]
        Minor = [int]$Matches[2]
        Patch = [int]$Matches[3]
        Text  = $clean
    }
}

function Compare-Version($Left, $Right) {
    if ($Left.Major -ne $Right.Major) { return $Left.Major - $Right.Major }
    if ($Left.Minor -ne $Right.Minor) { return $Left.Minor - $Right.Minor }
    return $Left.Patch - $Right.Patch
}

$confPath = Join-Path $Root "src-tauri\tauri.conf.json"
$conf = Read-Text $confPath | ConvertFrom-Json
$current = Parse-Version ([string]$conf.version)

if ([string]::IsNullOrWhiteSpace($Version)) {
    $next = "{0}.{1}.{2}" -f $current.Major, $current.Minor, ($current.Patch + 1)
} else {
    $next = (Parse-Version $Version).Text
}

if ((Compare-Version (Parse-Version $next) $current) -le 0) {
    throw "新版本 $next 必须高于当前版本 $($current.Text)"
}

$packagePath = Join-Path $Root "package.json"
$package = Read-Text $packagePath
$package = [regex]::Replace($package, '("version": ")[^"]+(")', "`${1}$next`${2}", 1)
Write-Text $packagePath $package

$lockPath = Join-Path $Root "package-lock.json"
$lock = Read-Text $lockPath
$lock = [regex]::Replace($lock, '("name": "sct",\r?\n\s*"version": ")[^"]+', "`${1}$next", 2)
Write-Text $lockPath $lock

$confText = Read-Text $confPath
$confText = [regex]::Replace($confText, '("version": ")[^"]+(")', "`${1}$next`${2}", 1)
Write-Text $confPath $confText

$cargoPath = Join-Path $Root "src-tauri\Cargo.toml"
$cargo = Read-Text $cargoPath
$cargo = [regex]::Replace($cargo, '(?m)^(version = ")[^"]+(")', "`${1}$next`${2}", 1)
Write-Text $cargoPath $cargo

$cargoLockPath = Join-Path $Root "src-tauri\Cargo.lock"
$cargoLock = Read-Text $cargoLockPath
$cargoLock = [regex]::Replace($cargoLock, '(name = "sct"\r?\nversion = ")[^"]+(")', "`${1}$next`${2}", 1)
Write-Text $cargoLockPath $cargoLock

$websitePackagePath = Join-Path $Root "website\package.json"
if (Test-Path $websitePackagePath) {
    $websitePackage = Read-Text $websitePackagePath
    $websitePackage = [regex]::Replace($websitePackage, '("version": ")[^"]+(")', "`${1}$next`${2}", 1)
    Write-Text $websitePackagePath $websitePackage
}

$websiteIndexPath = Join-Path $Root "website\index.html"
if (Test-Path $websiteIndexPath) {
    $websiteIndex = Read-Text $websiteIndexPath
    $websiteIndex = [regex]::Replace($websiteIndex, '("softwareVersion": ")[^"]+(")', "`${1}$next`${2}", 1)
    Write-Text $websiteIndexPath $websiteIndex
}

$mainPath = Join-Path $Root "src\main.ts"
$main = Read-Text $mainPath
$main = $main.Replace('let appVersion = "' + $current.Text + '"', 'let appVersion = "' + $next + '"')
$main = $main.Replace('getVersion().catch(() => "' + $current.Text + '")', 'getVersion().catch(() => "' + $next + '")')
Write-Text $mainPath $main

$gradlePath = Join-Path $Root "android-apk\app\build.gradle"
if (Test-Path $gradlePath) {
    $gradle = Read-Text $gradlePath
    $code = 1
    if ($gradle -match 'versionCode\s+(\d+)') { $code = [int]$Matches[1] + 1 }
    $gradle = [regex]::Replace($gradle, 'versionCode\s+\d+', "versionCode $code", 1)
    $gradle = [regex]::Replace($gradle, 'versionName\s+"[^"]+"', "versionName `"$next`"", 1)
    Write-Text $gradlePath $gradle
}

Write-Host "版本已从 $($current.Text) 更新为 $next"
return $next
