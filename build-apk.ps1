# 编译 SCT Android APK
# 用法: .\build-apk.ps1
# 签名材料只放在本机用户目录，不进仓库。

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

$secretDir = Join-Path $env:USERPROFILE ".sct"
$storePath = Join-Path $secretDir "tablet-release.jks"
$passPath = Join-Path $secretDir "tablet-release.pass"
New-Item -ItemType Directory -Force -Path $secretDir | Out-Null
if (-not (Test-Path $passPath)) {
    $pass = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
    [System.IO.File]::WriteAllText($passPath, $pass, [System.Text.UTF8Encoding]::new($false))
}
$storePass = (Get-Content $passPath -Raw).Trim()
if (-not (Test-Path $storePath)) {
    $keytool = Join-Path $JavaHome "bin\keytool.exe"
    & $keytool -genkeypair -noprompt -alias sct-tablet -keyalg RSA -keysize 2048 -validity 10000 `
        -keystore $storePath -storepass $storePass -keypass $storePass `
        -dname "CN=SCT Tablet, OU=SCT, O=StarCitizenTools, L=Local, ST=Local, C=US"
    if ($LASTEXITCODE -ne 0) { throw "无法创建平板 APK 签名库" }
}

$env:SCT_TABLET_STORE = $storePath
$env:SCT_TABLET_STORE_PASS = $storePass
$env:SCT_TABLET_KEY_ALIAS = "sct-tablet"

"sdk.dir=$($Sdk.Replace('\','\\'))" | Set-Content -Path (Join-Path $Project "local.properties") -Encoding ascii

Push-Location $Project
try {
    & $gradleBat assembleRelease --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "APK 编译失败" }
} finally {
    Pop-Location
}

$apk = Join-Path $Project "app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apk)) { throw "没有生成 APK" }
$outDir = Join-Path $Root "release"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$dest = Join-Path $outDir "SCT-tablet.apk"
Copy-Item $apk $dest -Force
Write-Host "APK: $dest"
