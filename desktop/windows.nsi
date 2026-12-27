Unicode True
!include "MUI2.nsh"
Name "Literactiva Studio"
OutFile "release/Literactiva-Studio-${VERSION}-Windows-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Literactiva Studio"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "literactiva.ico"
!define MUI_UNICON "literactiva.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Literactiva.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\LiteractivaStudio"
Section
  SetOutPath "$INSTDIR"
  File "release/Literactiva.exe"
  File "literactiva.ico"
  File "release/Avisos.txt"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$SMPROGRAMS\Literactiva Studio.lnk" "$INSTDIR\Literactiva.exe" "" "$INSTDIR\literactiva.ico"
  CreateShortcut "$DESKTOP\Literactiva Studio.lnk" "$INSTDIR\Literactiva.exe" "" "$INSTDIR\literactiva.ico"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Literactiva Studio"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\literactiva.ico"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Literactiva Studio.lnk"
  Delete "$DESKTOP\Literactiva Studio.lnk"
  Delete "$INSTDIR\Literactiva.exe"
  Delete "$INSTDIR\literactiva.ico"
  Delete "$INSTDIR\Avisos.txt"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
