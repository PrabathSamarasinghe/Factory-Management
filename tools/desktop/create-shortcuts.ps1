param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('admin', 'trips', 'accounts', 'inventory')]
  [string]$App
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$pythonwPath = Join-Path $repoRoot '.venv-desktop\Scripts\pythonw.exe'
$desktopPath = [Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)

if (-not (Test-Path $pythonwPath)) {
  throw 'Desktop Python is missing. Run .\tools\desktop\setup.ps1 first.'
}
if (-not $desktopPath -or -not (Test-Path $desktopPath)) {
  throw 'Could not find the current user Desktop folder.'
}

$apps = @{
  admin = @{ Name = 'Galatura Admin'; Module = 'galatura_admin'; Description = 'Galatura administration' }
  trips = @{ Name = 'Galatura Trips'; Module = 'galatura_trips'; Description = 'Galatura trips and weighing' }
  accounts = @{ Name = 'Galatura Accounts'; Module = 'galatura_accounts'; Description = 'Galatura accounts' }
  inventory = @{ Name = 'Galatura Inventory'; Module = 'galatura_inventory'; Description = 'Galatura inventory' }
}
$selectedApp = $apps[$App]

$shell = New-Object -ComObject WScript.Shell
$shortcutPath = Join-Path $desktopPath ($selectedApp.Name + '.lnk')
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $pythonwPath
$shortcut.Arguments = '-m ' + $selectedApp.Module
$shortcut.WorkingDirectory = $repoRoot
$shortcut.Description = $selectedApp.Description
$shortcut.IconLocation = "$pythonwPath,0"
$shortcut.Save()
Write-Output "Created $shortcutPath"
