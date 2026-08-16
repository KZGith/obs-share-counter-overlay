Option Explicit

Dim shell, fileSystem, projectDir, command
Set shell = CreateObject("WScript.Shell")
Set fileSystem = CreateObject("Scripting.FileSystemObject")

projectDir = fileSystem.GetParentFolderName(WScript.ScriptFullName)
command = "cmd.exe /c " & Chr(34) & Chr(34) & projectDir & "\START SHARE COUNTER.bat" & Chr(34) & Chr(34)

shell.Run command, 1, False
