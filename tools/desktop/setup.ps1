$ErrorActionPreference = 'Stop'

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  throw 'Python 3.11 or newer is required. Install Python and retry.'
}
& python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)"
if ($LASTEXITCODE -ne 0) {
  throw 'Python 3.11 or newer is required. Install Python and retry.'
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$venvPath = Join-Path $repoRoot '.venv-desktop'
$pythonPath = Join-Path $venvPath 'Scripts\python.exe'

Write-Output 'Choose the Galatura app for this PC:'
Write-Output '  1. Admin'
Write-Output '  2. Trips'
Write-Output '  3. Accounts'
Write-Output '  4. Inventory'
$selection = Read-Host 'Enter 1, 2, 3, or 4'

$appOptions = @{
  '1' = @{ Key = 'admin'; Name = 'Admin'; Package = 'desktop-admin' }
  '2' = @{ Key = 'trips'; Name = 'Trips'; Package = 'desktop-trips' }
  '3' = @{ Key = 'accounts'; Name = 'Accounts'; Package = 'desktop-accounts' }
  '4' = @{ Key = 'inventory'; Name = 'Inventory'; Package = 'desktop-inventory' }
}
if (-not $appOptions.ContainsKey($selection)) {
  throw 'Invalid selection. Run the installer again and choose 1, 2, 3, or 4.'
}
$selectedApp = $appOptions[$selection]

if (-not (Test-Path $pythonPath)) {
  & python -m venv $venvPath
  if ($LASTEXITCODE -ne 0) {
    throw 'Failed to create the desktop Python environment.'
  }
}

$packages = @(
  (Join-Path $repoRoot 'apps\desktop-core'),
  (Join-Path $repoRoot ('apps\' + $selectedApp.Package))
)
$installArgs = @('-m', 'pip', 'install')
foreach ($package in $packages) {
  $installArgs += @('-e', $package)
}

Write-Output "Installing the Galatura $($selectedApp.Name) app..."
& $pythonPath @installArgs
if ($LASTEXITCODE -ne 0) {
  throw 'Failed to install the Galatura desktop applications.'
}

& (Join-Path $PSScriptRoot 'create-shortcuts.ps1') -App $selectedApp.Key

Write-Output "Galatura $($selectedApp.Name) is installed and its Desktop shortcut is ready."
