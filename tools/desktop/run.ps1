param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('admin', 'trips', 'accounts', 'inventory')]
  [string]$App,

  [string]$GatewayUrl = 'https://galatura-dev-gateway.onrender.com'
)

$ErrorActionPreference = 'Stop'

if (-not [uri]::IsWellFormedUriString($GatewayUrl, [UriKind]::Absolute)) {
  throw 'GatewayUrl must be an absolute HTTP or HTTPS URL.'
}
$gatewayUri = [uri]$GatewayUrl
if ($gatewayUri.Scheme -notin @('http', 'https')) {
  throw 'GatewayUrl must use HTTP or HTTPS.'
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$candidates = @(
  (Join-Path $repoRoot ('.venv-desktop\Scripts\galatura-{0}.exe' -f $App)),
  (Join-Path $repoRoot ('.venv\Scripts\galatura-{0}.exe' -f $App))
)
$appPath = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $appPath) {
  throw 'Desktop apps are not installed. Double-click tools\desktop\install.bat or run .\tools\desktop\setup.ps1 first.'
}

$env:GALATURA_GATEWAY_URL = $GatewayUrl.TrimEnd('/')
& $appPath
if ($LASTEXITCODE -ne 0) {
  throw "The Galatura $App app exited with code $LASTEXITCODE."
}
