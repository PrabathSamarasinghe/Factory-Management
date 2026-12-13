param(
  [string[]]$Apps = @('attendance', 'collection', 'monitor'),
  [string]$AndroidSdkRoot = ''
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

if ([string]::IsNullOrWhiteSpace($AndroidSdkRoot)) {
  $AndroidSdkRoot = $env:ANDROID_SDK_ROOT
}
if ([string]::IsNullOrWhiteSpace($AndroidSdkRoot)) {
  $AndroidSdkRoot = $env:ANDROID_HOME
}
if ([string]::IsNullOrWhiteSpace($AndroidSdkRoot)) {
  $AndroidSdkRoot = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
if (-not (Test-Path (Join-Path $AndroidSdkRoot 'platform-tools\adb.exe'))) {
  throw "Android SDK not found at '$AndroidSdkRoot'. Set ANDROID_SDK_ROOT or pass -AndroidSdkRoot."
}

$env:ANDROID_HOME = $AndroidSdkRoot
$env:ANDROID_SDK_ROOT = $AndroidSdkRoot
$validApps = @('attendance', 'collection', 'monitor')

foreach ($app in $Apps) {
  if ($app -notin $validApps) {
    throw "Unsupported app '$app'. Choose attendance, collection, or monitor."
  }

  $androidDir = Join-Path $repoRoot "apps\mobile-$app\android"
  $gradleWrapper = Join-Path $androidDir 'gradlew.bat'
  if (-not (Test-Path $gradleWrapper)) {
    throw "Android Gradle wrapper not found for mobile-$app."
  }

  Push-Location $androidDir
  try {
    & $gradleWrapper assembleRelease -PreactNativeArchitectures=arm64-v8a
    if ($LASTEXITCODE -ne 0) {
      throw "Android standalone build failed for mobile-$app."
    }
  }
  finally {
    Pop-Location
  }

  Write-Output "Built apps\mobile-$app\android\app\build\outputs\apk\release\app-release.apk"
}
