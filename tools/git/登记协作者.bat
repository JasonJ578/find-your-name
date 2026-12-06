@echo off
cd /d "%~dp0\..\.."
title 登记协作者

where git >nul 2>nul
if errorlevel 1 (
  echo 没有找到 git 命令。请先安装 Git for Windows。
  pause
  exit /b 1
)

echo ========================================
echo  登记协作者身份证
echo ========================================
echo.

set /p gh=请输入你的 GitHub 用户名：
if "%gh%"=="" (
  echo 用户名不能为空。
  pause
  exit /b 1
)
set /p email=请输入你的 GitHub 邮箱：
if "%email%"=="" (
  echo 邮箱不能为空。
  pause
  exit /b 1
)

if not exist "协作者身份证" mkdir "协作者身份证"
set "idfile=协作者身份证\%gh%.json"

powershell -NoProfile -Command "$j=@{github='%gh%';email='%email%';registeredAt=(Get-Date -Format 'yyyy-MM-dd')} | ConvertTo-Json; [IO.File]::WriteAllText('%CD%\%idfile%',$j,[Text.UTF8Encoding]::new($false))"

git config --local user.name "%gh%"
git config --local user.email "%email%"

git add "%idfile%"
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "登记协作者：%gh%"
) else (
  echo 身份证已存在，跳过提交。
)

if not exist ".git\hooks" mkdir ".git\hooks"
copy /Y "tools\git\pre-push" ".git\hooks\pre-push" >nul

echo.
echo 已登记：%gh%
echo 现在可以正常 commit / push。没有身份证的协作者会被 pre-push 拒绝。
echo.
pause
