@echo off
setlocal
cd /d "%~dp0.."
if not exist build\sdk\Microsoft.Web.WebView2\build\native\include\WebView2.h (
  nuget install Microsoft.Web.WebView2 -Version 1.0.2903.40 -ExcludeVersion -OutputDirectory build\sdk -Source https://api.nuget.org/v3/index.json -NonInteractive || exit /b 1
)
if not defined VSCMD_VER (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VSROOT=%%i"
)
if not defined VSCMD_VER call "%VSROOT%\VC\Auxiliary\Build\vcvars64.bat" || exit /b 1
python windows\build.py || exit /b 1
