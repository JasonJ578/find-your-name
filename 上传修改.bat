@echo off
cd /d "%~dp0"
title 上传修改
echo ========================================
echo  上传当前修改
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

git add .
git diff --cached --quiet
if not errorlevel 1 (
  echo 没有检测到修改，不需要上传。
  pause
  exit /b 0
)

echo 本次改动：
git status --short
echo.
set /p msg=请输入这次改了什么（例如：[微界] 首页：改标题）：
if "%msg%"=="" set msg=更新页面

echo.
echo [1/3] 提交...
git commit -m "%msg%"
if errorlevel 1 goto error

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
echo 出错了。把上面的报错发给负责人。
pause
exit /b 1