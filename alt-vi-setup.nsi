; alt-VI Launcher NSIS Installer
; Build with: makensis alt-vi-setup.nsi

Unicode True

!include "MUI2.nsh"
!include "x64.nsh"

!define APP_NAME "alt-VI Launcher"
!define APP_VERSION "0.1.0"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}"

Name "${APP_NAME}"
OutFile "alt-vi-setup.exe"
InstallDir "$PROGRAMFILES64\alt-VI\Launcher"
RequestExecutionLevel admin

!define MUI_ABORTWARNING
!define MUI_ICON "alt-vi.ico"
!define MUI_UNICON "alt-vi.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\alt-vi-launcher.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Launch ${APP_NAME}"

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "English"

Section "MainSection" SEC01
  SetShellVarContext all
  SetOutPath "$INSTDIR"
  
  ; Copy files from portable package
  File /r "build-out-windows\alt-vi-launcher-portable\*.*"
  
  ; Create shortcuts
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\alt-vi-launcher.exe"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}.lnk" "$INSTDIR\alt-vi-launcher.exe"
  
  ; Uninstaller
  WriteUninstaller "$INSTDIR\uninstall.exe"

  ; Add/Remove Programs entry
  SectionGetSize ${SEC01} $0
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "Publisher" "alt-VI"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\alt-vi-launcher.exe,0"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKLM "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoRepair" 1
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "EstimatedSize" $0
  
  ; Registry
  WriteRegStr HKLM "Software\alt-VI\Launcher" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "Software\alt-VI\Launcher" "Version" "${APP_VERSION}"
  
SectionEnd

Section "Uninstall"
  SetShellVarContext all

  ; Remove files
  RMDir /r "$INSTDIR"
  
  ; Remove shortcuts
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}.lnk"
  
  ; Remove registry
  DeleteRegKey HKLM "${UNINSTALL_KEY}"
  DeleteRegKey HKLM "Software\alt-VI\Launcher"
  DeleteRegKey HKLM "Software\alt-VI"
  
SectionEnd
