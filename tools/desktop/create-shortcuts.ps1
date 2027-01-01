param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('admin', 'trips', 'accounts', 'inventory', 'all')]
  [string]$App,

  [string]$GatewayUrl = 'https://galatura-dev-gateway.onrender.com'
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$venvPath = Join-Path $repoRoot '.venv-desktop'
if (-not (Test-Path (Join-Path $venvPath 'Scripts\pythonw.exe'))) {
  $fallback = Join-Path $repoRoot '.venv'
  if (Test-Path (Join-Path $fallback 'Scripts\pythonw.exe')) {
    $venvPath = $fallback
  } else {
    throw 'Desktop Python is missing. Run .\tools\desktop\setup.ps1 first.'
  }
}

$pythonwPath = Join-Path $venvPath 'Scripts\pythonw.exe'
$desktopPath = [Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)
if (-not $desktopPath -or -not (Test-Path $desktopPath)) {
  throw 'Could not find the current user Desktop folder.'
}

$defaultGateway = 'https://galatura-dev-gateway.onrender.com'
$normalizedGateway = $GatewayUrl.TrimEnd('/')

$appCatalog = @{
  admin     = @{ Name = 'Galatura Admin'; Module = 'galatura_admin'; Description = 'Galatura administration (C1)' }
  trips     = @{ Name = 'Galatura Trips'; Module = 'galatura_trips'; Description = 'Galatura trips and weighing (C4)' }
  accounts  = @{ Name = 'Galatura Accounts'; Module = 'galatura_accounts'; Description = 'Galatura accounts and payroll (C5)' }
  inventory = @{ Name = 'Galatura Inventory'; Module = 'galatura_inventory'; Description = 'Galatura inventory and stock (C6)' }
}

$keys = if ($App -eq 'all') { @('admin', 'trips', 'accounts', 'inventory') } else { @($App) }
$shell = New-Object -ComObject WScript.Shell

foreach ($key in $keys) {
  $selectedApp = $appCatalog[$key]
  $shortcutPath = Join-Path $desktopPath ($selectedApp.Name + '.lnk')
  $shortcut = $shell.CreateShortcut($shortcutPath)

  if ($normalizedGateway -eq $defaultGateway) {
    $shortcut.TargetPath = $pythonwPath
    $shortcut.Arguments = '-m ' + $selectedApp.Module
  } else {
    # Custom gateway URL: launch via a small windowless VBS wrapper that sets GALATURA_GATEWAY_URL.
    $launcherDir = Join-Path $venvPath 'launchers'
    New-Item -ItemType Directory -Path $launcherDir -Force | Out-Null
    $vbsPath = Join-Path $launcherDir ("launch-$key.vbs")
    $escapedGateway = $normalizedGateway.Replace('"', '""')
    $escapedPythonw = $pythonwPath.Replace('"', '""')
    $vbs = @"
Set sh = CreateObject("WScript.Shell")
sh.Environment("PROCESS")("GALATURA_GATEWAY_URL") = "$escapedGateway"
sh.CurrentDirectory = "$($repoRoot.Replace('"', '""'))"
sh.Run """$escapedPythonw"" -m $($selectedApp.Module)", 0, False
"@
    Set-Content -Path $vbsPath -Value $vbs -Encoding ASCII
    $shortcut.TargetPath = 'wscript.exe'
    $shortcut.Arguments = """$vbsPath"""
  }

  $shortcut.WorkingDirectory = $repoRoot
  $shortcut.Description = $selectedApp.Description
  $shortcut.IconLocation = "$pythonwPath,0"
  $shortcut.Save()
  Write-Output "Created $shortcutPath"
}
