$ErrorActionPreference = 'Stop'

# Registers a Windows Scheduled Task (AtLogon) and starts MIT Campus server detached
$projectDir = Split-Path -Parent $PSScriptRoot
$vbsPath = Join-Path $PSScriptRoot 'start-mit-server.vbs'
$taskName = 'MITCampusServer'
$currentUser = if ($env:USERDOMAIN) { "$env:USERDOMAIN\$env:USERNAME" } else { $env:USERNAME }

# Clean up older Startup shortcut if present so Task Scheduler is the single source of truth
$startupDir = [Environment]::GetFolderPath('Startup')
if (-not $startupDir -and $env:APPDATA) {
    $startupDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'
}
if ($startupDir) {
    $oldShortcut = Join-Path $startupDir 'MIT Campus Server.lnk'
    if (Test-Path $oldShortcut) {
        Remove-Item $oldShortcut -Force
    }
}

$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\wscript.exe" -Argument "`"$vbsPath`"" -WorkingDirectory $projectDir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $currentUser
$principal = New-ScheduledTaskPrincipal -UserId $currentUser -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Seconds 0) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Auto-start MIT Campus Website & Real-Time Admin Server' -Force | Out-Null
Write-Output "Registered Scheduled Task: $taskName ($currentUser)"

Start-ScheduledTask -TaskName $taskName
Write-Output "Started MIT Campus server via Windows Task Scheduler."
