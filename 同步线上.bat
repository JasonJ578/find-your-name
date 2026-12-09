@echo off
chcp 936 >nul
cd /d "%~dp0"
title 同步线上版本
echo ========================================
echo  强制同步为线上版本
echo ========================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo 没有找到 git 命令。
  echo 请安装 Git for Windows：https://git-scm.com/download/win
  echo 安装时选择 "Git from the command line and also from 3rd-party software"。
  pause
  exit /b 1
)

echo 警告：这会丢弃你本地所有“已跟踪文件”的修改。
echo 未跟踪的新文件不会被删除。
echo.
set /p confirm=输入 Y 继续，其他任意键取消：
if /i not "%confirm%"=="Y" goto cancel

echo.
echo [1/2] 拉取线上最新...
git fetch origin
if errorlevel 1 goto error

powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git\版本署名.ps1" -From HEAD -To origin/main -Title "线上新版本"
echo.

echo [2/2] 覆盖本地...
git reset --hard origin/main
if errorlevel 1 goto error

echo.
echo 完成。
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\git\版本署名.ps1" -Current
echo.
pause
exit /b 0

:cancel
echo.
echo 已取消。
pause
exit /b 1

:error
echo.
echo 出错了。把上面的报错发给负责人。
pause
exit /b 1