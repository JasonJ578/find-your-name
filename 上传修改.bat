@echo off
chcp 936 >nul
cd /d "%~dp0"
title 上传修改
echo ========================================
echo  上传当前修改
echo ========================================
echo.
echo 本脚本只检查这个文件夹里的改动：%~dp0
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo 没有找到 git 命令。
  echo 请安装 Git for Windows：https://git-scm.com/download/win
  echo 安装时选择 "Git from the command line and also from 3rd-party software"。
  pause
  exit /b 1
)

git add .
git diff --cached --quiet
if not errorlevel 1 goto nocommit

echo 本次改动：
git status --short
echo.
echo 提示：说明里不要用 ^& ^| ^< ^> 引号、百分号这些符号，会被命令行截断。
set /p msg=请输入这次改了什么（例如：[微界] 首页：改标题）：
if "%msg%"=="" set msg=更新页面
echo.
echo [1/3] 提交...
git commit -m "%msg%"
if errorlevel 1 goto error
goto checkahead

:nocommit
echo 没有未提交的修改，跳过提交。

:checkahead
echo.
echo 检查线上是否有新提交...
set fetchfail=0
git fetch origin
if errorlevel 1 set fetchfail=1
if "%fetchfail%"=="1" echo 警告：这次没连上 GitHub，下面按上次同步的记录判断。

set ahead=0
for /f "delims=" %%i in ('git rev-list --count origin/main..HEAD 2^>nul') do set ahead=%%i
if not "%ahead%"=="0" goto upload

echo.
if "%fetchfail%"=="1" (
  echo 没连上 GitHub，无法确认线上是否最新；等网络恢复后再双击一次。
) else (
  echo 本地和线上已经一致，没有需要上传的内容。
)
pause
exit /b 0

:upload
echo 待上传的提交：%ahead% 个
echo.
echo [2/3] 拉取线上最新...
git pull --rebase origin main
if errorlevel 1 (
  echo.
  echo 拉取时出现冲突。不要关窗口，把报错发给负责人。
  pause
  exit /b 1
)

echo [3/3] 推送...
git push
if errorlevel 1 goto error

echo.
echo 上传完成。当前版本：
git log --oneline -1
echo.
pause
exit /b 0

:error
echo.
echo 出错了。提交可能已经留在本地，网络恢复后再双击一次即可；仍不行就把报错发给负责人。
pause
exit /b 1
