; Uninstall: remove the "Launch at Windows startup" entry so it doesn't point at a
; deleted exe. Electron names it after the AppUserModelId. User data is kept.
; An update also runs the old uninstaller: then keep the entry (${isUpdated}).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.brainwavebpo.tasktracker"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "com.brainwavebpo.tasktracker"
  ${endIf}
!macroend
