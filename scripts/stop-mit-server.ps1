# Stops the background MIT Campus Node.js server
$procs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $_.CommandLine -match 'server\.js'
}

if (-not $procs) {
    Write-Output "MIT Campus server is not currently running."
    exit 0
}

foreach ($p in $procs) {
    Stop-Process -Id $p.ProcessId -Force
    Write-Output "Stopped MIT Campus server (PID $($p.ProcessId))."
}
