' Launches MIT Campus Node.js server silently in the background (no console window)
Option Explicit

Dim fso, shell, wmi, procs, proc, scriptDir, projectDir, dataDir, logFile, serverJs, nodeExe, innerCmd, cmdLine, alreadyRunning

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
projectDir = fso.GetParentFolderName(scriptDir)
dataDir = fso.BuildPath(projectDir, "data")
logFile = fso.BuildPath(dataDir, "server.log")
serverJs = fso.BuildPath(projectDir, "server.js")

If Not fso.FolderExists(dataDir) Then
    fso.CreateFolder(dataDir)
End If

alreadyRunning = False
On Error Resume Next
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
If Err.Number = 0 Then
    Set procs = wmi.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'")
    For Each proc In procs
        If Not IsNull(proc.CommandLine) Then
            If InStr(1, proc.CommandLine, "server.js", vbTextCompare) > 0 Then
                alreadyRunning = True
                Exit For
            End If
        End If
    Next
End If
Err.Clear
On Error GoTo 0

If Not alreadyRunning Then
    nodeExe = "node"
    If fso.FileExists("C:\Program Files\nodejs\node.exe") Then
        nodeExe = """C:\Program Files\nodejs\node.exe"""
    End If

    shell.CurrentDirectory = projectDir
    innerCmd = nodeExe & " """ & serverJs & """ >> """ & logFile & """ 2>&1"
    cmdLine = "cmd.exe /c """ & innerCmd & """"
    shell.Run cmdLine, 0, False
End If
