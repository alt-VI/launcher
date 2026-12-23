!define APP_NAME "alt-vi-launcher"
!define APP_VERSION "0.8.1"
!define INSTALLER_NAME "alt-vi-setup.exe"
!define SHORTCUT_NAME "alt-VI Launcher.lnk"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\alt-VI Launcher"

Unicode True
RequestExecutionLevel admin

!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"

!define MUI_ICON "alt-vi.ico"
!define MUI_UNICON "alt-vi.ico"

Name "alt-VI Launcher ${APP_VERSION}"
OutFile "${INSTALLER_NAME}"
InstallDir "$PROGRAMFILES64\${APP_NAME}"

Var CreateDesktopShortcut
Var ShortcutDialog
Var ShortcutCheckbox

Function .onInit
  ; Default (and silent-install default): create the desktop shortcut.
  StrCpy $CreateDesktopShortcut "1"
FunctionEnd

Function ShortcutPageCreate
  !insertmacro MUI_HEADER_TEXT "Desktop shortcut" "Choose whether alt:VI Launcher adds a shortcut to your desktop."
  nsDialogs::Create 1018
  Pop $ShortcutDialog
  ${If} $ShortcutDialog == error
    Abort
  ${EndIf}
  ${NSD_CreateCheckbox} 0 30u 100% 12u "Create desktop shortcut"
  Pop $ShortcutCheckbox
  ${If} $CreateDesktopShortcut == "1"
    ${NSD_Check} $ShortcutCheckbox
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function ShortcutPageLeave
  ${NSD_GetState} $ShortcutCheckbox $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $CreateDesktopShortcut "1"
  ${Else}
    StrCpy $CreateDesktopShortcut "0"
  ${EndIf}
FunctionEnd

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
Page custom ShortcutPageCreate ShortcutPageLeave
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH

!insertmacro MUI_LANGUAGE "English"

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "build-out-windows\alt-vi-launcher-portable\*.*"
  File "alt-vi.ico"

  ; Replace any shortcut from an earlier install/update: one entry only.
  ; CreateShortCut records the current $OUTDIR as the link's working directory.
  SetOutPath "$INSTDIR"
  Delete "$DESKTOP\${SHORTCUT_NAME}"
  ${If} $CreateDesktopShortcut == "1"
    CreateShortcut "$DESKTOP\${SHORTCUT_NAME}" "$INSTDIR\alt-vi-launcher.exe" "" "$INSTDIR\alt-vi.ico" 0 SW_SHOWNORMAL "" "alt-VI Launcher"
  ${EndIf}

  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayName" "alt-VI Launcher"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "Publisher" "alt-VI"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\alt-vi-launcher.exe,0"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKLM "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$DESKTOP\${SHORTCUT_NAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTALL_KEY}"
SectionEnd
