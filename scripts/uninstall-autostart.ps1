$ErrorActionPreference = 'Stop'

# Unregisters the MIT Campus Scheduled Task and stops the background server
$taskName = 'MITCampusServer'
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Output "Removed Scheduled Task: $taskName"
}

$startupDir = [Environment]::GetFolderPath('Startup')
if (-not $startupDir -and $env:APPDATA) {
    $startupDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'
}
if ($startupDir) {
    $shortcutPath = Join-Path $startupDir 'MIT Campus Server.lnk'
    if (Test-Path $shortcutPath) {
        Remove-Item $shortcutPath -Force
        Write-Output "Removed Startup shortcut: $shortcutPath"
    }
}

& (Join-Path $PSScriptRoot 'stop-mit-server.ps1')
