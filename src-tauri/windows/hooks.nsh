; Force .md / .markdown to open with RTL Markdown Viewer after install.
; Tauri already registers the ProgID; this sets Defaults + Default Apps listing.

!ifndef RMV_ASSOC_PROGID
  !define RMV_ASSOC_PROGID "RtlMarkdownViewer.Markdown"
!endif

!macro RMV_SET_DEFAULT_EXT EXT
  ; Remember previous default (if any) so uninstall can restore it
  ReadRegStr $R9 SHELL_CONTEXT "Software\Classes\.${EXT}" ""
  StrCmp "$R9" "${RMV_ASSOC_PROGID}" rmv_skip_backup_${EXT}
    WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}" "RtlMarkdownViewer_backup" "$R9"
  rmv_skip_backup_${EXT}:

  WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}" "" "${RMV_ASSOC_PROGID}"
  WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "${RMV_ASSOC_PROGID}" ""
!macroend

!macro RMV_RESTORE_DEFAULT_EXT EXT
  ReadRegStr $R9 SHELL_CONTEXT "Software\Classes\.${EXT}" "RtlMarkdownViewer_backup"
  StrCmp "$R9" "" rmv_clear_${EXT}
    WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}" "" "$R9"
    Goto rmv_done_${EXT}
  rmv_clear_${EXT}:
    ; Only clear if we still own the default
    ReadRegStr $R8 SHELL_CONTEXT "Software\Classes\.${EXT}" ""
    StrCmp "$R8" "${RMV_ASSOC_PROGID}" 0 rmv_done_${EXT}
      DeleteRegValue SHELL_CONTEXT "Software\Classes\.${EXT}" ""
  rmv_done_${EXT}:
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.${EXT}" "RtlMarkdownViewer_backup"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "${RMV_ASSOC_PROGID}"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Make sure ProgID open command points at this install
  WriteRegStr SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}" "" "Markdown Document"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}\DefaultIcon" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\",0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}\shell" "" "open"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}\shell\open" "" "Open with RTL Markdown Viewer"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""

  !insertmacro RMV_SET_DEFAULT_EXT "md"
  !insertmacro RMV_SET_DEFAULT_EXT "markdown"

  ; Appear under Windows “Default apps” / “Choose defaults by file type”
  WriteRegStr SHELL_CONTEXT "Software\RtlMarkdownViewer\Capabilities" "ApplicationName" "RTL Markdown Viewer"
  WriteRegStr SHELL_CONTEXT "Software\RtlMarkdownViewer\Capabilities" "ApplicationDescription" "RTL Markdown viewer and editor for Persian and Arabic"
  WriteRegStr SHELL_CONTEXT "Software\RtlMarkdownViewer\Capabilities\FileAssociations" ".md" "${RMV_ASSOC_PROGID}"
  WriteRegStr SHELL_CONTEXT "Software\RtlMarkdownViewer\Capabilities\FileAssociations" ".markdown" "${RMV_ASSOC_PROGID}"
  WriteRegStr SHELL_CONTEXT "Software\RegisteredApplications" "RTL Markdown Viewer" "Software\RtlMarkdownViewer\Capabilities"

  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\${MAINBINARYNAME}.exe\SupportedTypes" ".md" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\${MAINBINARYNAME}.exe\SupportedTypes" ".markdown" ""
  WriteRegStr SHELL_CONTEXT "Software\Classes\Applications\${MAINBINARYNAME}.exe\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""

  ; Refresh Explorer so icons / double-click pick up the new default immediately
  System::Call 'shell32::SHChangeNotify(i 0x8000000, i 0, p 0, p 0)'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro RMV_RESTORE_DEFAULT_EXT "md"
  !insertmacro RMV_RESTORE_DEFAULT_EXT "markdown"

  DeleteRegKey SHELL_CONTEXT "Software\Classes\${RMV_ASSOC_PROGID}"
  DeleteRegKey SHELL_CONTEXT "Software\RtlMarkdownViewer"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "RTL Markdown Viewer"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Applications\${MAINBINARYNAME}.exe"

  System::Call 'shell32::SHChangeNotify(i 0x8000000, i 0, p 0, p 0)'
!macroend
