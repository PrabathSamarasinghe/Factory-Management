param(
  [ValidateSet('admin', 'trips', 'accounts', 'inventory', 'all')]
  [string]$App,

  [string]$GatewayUrl = 'https://galatura-dev-gateway.onrender.com',

  [switch]$SkipHealthCheck
)

$ErrorActionPreference = 'Stop'

function Resolve-PythonCommand {
  $candidates = @(
    @{ Exe = 'python'; Args = @() },
    @{ Exe = 'py'; Args = @('-3') },
    @{ Exe = 'python3'; Args = @() }
  )
  foreach ($candidate in $candidates) {
    if (Get-Command $candidate.Exe -ErrorAction SilentlyContinue) {
      $checkArgs = $candidate.Args + @('-c', 'import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)')
      & $candidate.Exe @checkArgs 2>$null
      if ($LASTEXITCODE -eq 0) {
        return $candidate
      }
    }
  }
  throw 'Python 3.11 or newer is required. Install Python from https://www.python.org/downloads/ (check "Add Python to PATH") and retry.'
}

if (-not [uri]::IsWellFormedUriString($GatewayUrl, [UriKind]::Absolute)) {
  throw 'GatewayUrl must be an absolute HTTP or HTTPS URL.'
}
$gatewayUri = [uri]$GatewayUrl
if ($gatewayUri.Scheme -notin @('http', 'https')) {
  throw 'GatewayUrl must use HTTP or HTTPS.'
}
$GatewayUrl = $GatewayUrl.TrimEnd('/')

$pythonCmd = Resolve-PythonCommand
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$venvPath = Join-Path $repoRoot '.venv-desktop'
$pythonPath = Join-Path $venvPath 'Scripts\python.exe'

$appOptions = @{
  '1' = @{ Key = 'admin'; Name = 'Admin'; Package = 'desktop-admin' }
  '2' = @{ Key = 'trips'; Name = 'Trips'; Package = 'desktop-trips[scale]' }
  '3' = @{ Key = 'accounts'; Name = 'Accounts'; Package = 'desktop-accounts' }
  '4' = @{ Key = 'inventory'; Name = 'Inventory'; Package = 'desktop-inventory' }
}

if (-not $App) {
  Write-Output 'Choose the Galatura app(s) for this PC:'
  Write-Output '  1. Admin Console (C1)'
  Write-Output '  2. Trips & Weighing (C4)'
  Write-Output '  3. Accounts & Payroll (C5)'
  Write-Output '  4. Inventory & Stock (C6)'
  Write-Output '  5. All desktop apps'
  $selection = (Read-Host 'Enter 1, 2, 3, 4, or 5').Trim()
  if ($selection -eq '5') {
    $App = 'all'
  } elseif ($appOptions.ContainsKey($selection)) {
    $App = $appOptions[$selection].Key
  } else {
    throw 'Invalid selection. Run the installer again and choose 1, 2, 3, 4, or 5.'
  }
}

$selectedApps = if ($App -eq 'all') {
  @($appOptions['1'], $appOptions['2'], $appOptions['3'], $appOptions['4'])
} else {
  @($appOptions.Values | Where-Object { $_.Key -eq $App })
}

if (-not (Test-Path $pythonPath)) {
  Write-Output 'Creating isolated desktop Python environment (.venv-desktop)...'
  $venvArgs = $pythonCmd.Args + @('-m', 'venv', $venvPath)
  & $pythonCmd.Exe @venvArgs
  if ($LASTEXITCODE -ne 0) {
    throw 'Failed to create the desktop Python environment.'
  }
}

Write-Output 'Updating pip...'
& $pythonPath -m pip install --upgrade pip --quiet
if ($LASTEXITCODE -ne 0) {
  Write-Warning 'Could not upgrade pip; continuing with the bundled version.'
}

$installArgs = @('-m', 'pip', 'install', '-e', (Join-Path $repoRoot 'apps\desktop-core'))
foreach ($selectedApp in $selectedApps) {
  $installArgs += @('-e', (Join-Path $repoRoot ('apps\' + $selectedApp.Package)))
}

$names = ($selectedApps | ForEach-Object { $_.Name }) -join ', '
Write-Output "Installing Galatura desktop app(s): $names..."
& $pythonPath @installArgs
if ($LASTEXITCODE -ne 0) {
  throw 'Failed to install the Galatura desktop application(s).'
}

if (-not $SkipHealthCheck) {
  Write-Output "Checking gateway connectivity ($GatewayUrl/healthz)..."
  try {
    $health = Invoke-RestMethod -Uri "$GatewayUrl/healthz" -TimeoutSec 20
    Write-Output "Gateway is reachable (status: $($health.status))."
  } catch {
    Write-Warning "Could not reach $GatewayUrl/healthz right now ($($_.Exception.Message)). You can still launch the app once online."
  }
}

& (Join-Path $PSScriptRoot 'create-shortcuts.ps1') -App $App -GatewayUrl $GatewayUrl

Write-Output ''
Write-Output "Installed successfully: $names"
Write-Output "Gateway URL: $GatewayUrl"
Write-Output 'Desktop shortcut(s) are ready. Double-click a shortcut to launch.'
