@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在按最新规则整理头像；已有正确头像不会改动，新增账号会自动补随机池。
python "apply-avatar-rules.py" --apply
if errorlevel 1 (
  echo.
  echo 执行失败，请把上面的报错发给负责人。
) else (
  echo.
  echo 完成。主工程已更新，原工程备份路径显示在上面。
)
echo.
pause
