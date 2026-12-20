# 编译 SCT Android APK
# 用法: .\build-apk.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Project = Join-Path $Root "android-apk"
$Sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$JavaHome = Get-ChildItem "C:\Program Files\Microsoft" -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "jdk-17*" } |
    Select-Object -First 1 -ExpandProperty FullName

if (-not $JavaHome) { throw "未找到 JDK 17" }
if (-not (Test-Path (Join-Path $Sdk "platforms\android-34"))) { throw "未找到 Android SDK 34" }

$env:JAVA_HOME = $JavaHome
$env:ANDROID_HOME = $Sdk
$env:Path = "$JavaHome\bin;$env:Path"

$gradleVer = "8.7"
$gradleHome = Join-Path $env:LOCALAPPDATA "SCT\gradle-$gradleVer"
$gradleBat = Join-Path $gradleHome "bin\gradle.bat"
if (-not (Test-Path $gradleBat)) {
    $zip = Join-Path $env:TEMP "gradle-$gradleVer-bin.zip"
    if (-not (Test-Path $zip)) {
        Invoke-WebRequest -Uri "https://services.gradle.org/distributions/gradle-$gradleVer-bin.zip" -OutFile $zip
    }
    New-Item -ItemType Directory -Force -Path (Join-Path $env:LOCALAPPDATA "SCT") | Out-Null
    Expand-Archive $zip -DestinationPath (Join-Path $env:LOCALAPPDATA "SCT") -Force
}

"sdk.dir=$($Sdk.Replace('\','\\'))" | Set-Content -Path (Join-Path $Project "local.properties") -Encoding ascii

Push-Location $Project
try {
    & $gradleBat assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "APK 编译失败" }
} finally {
    Pop-Location
}

$apk = Join-Path $Project "app\build\outputs\apk\debug\app-debug.apk"
if (-not (Test-Path $apk)) { throw "没有生成 APK" }
$outDir = Join-Path $Root "release"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$dest = Join-Path $outDir "SCT-tablet-debug.apk"
Copy-Item $apk $dest -Force
Write-Host "APK: $dest"
