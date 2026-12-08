# 网页工坊 · 一键回归
# 双击同目录上一层的「跑回归.cmd」即可，不用改这个文件。
# 作用：自己起一个无头 Chrome → 跑 dev/cdp-test.js → 关 Chrome → 结果写到 dev/last-test.log

param([switch]$NoPause)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot   # dev 的上一层 = 工程根目录
$LogPath = Join-Path $Root 'dev\last-test.log'

function Fail($msg) {
  Write-Host ''
  Write-Host "× $msg" -ForegroundColor Red
  Write-Host ''
  if (-not $NoPause) { Write-Host '按回车关闭窗口…' }
  if (-not $NoPause) { [void](Read-Host) }
  exit 1
}

# ---------- 1. 找 Chrome ----------
$chromeCandidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)
$chrome = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $chrome) { Fail '没找到 Chrome / Edge，请先安装 Chrome 再试。' }

# ---------- 2. 找 Node ----------
$node = $null
$cmd = Get-Command node -ErrorAction SilentlyContinue
if ($cmd) { $node = $cmd.Source }
if (-not $node) {
  $bundled = Get-ChildItem "$env:USERPROFILE\.dsh\dsh-runtimes\*\dependencies\node\bin\node.exe" -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if ($bundled) { $node = $bundled.FullName }
}
if (-not $node) {
  Fail "没找到 Node.js。回归脚本需要 Node 24+；也可以装 Node 后重试。`n查找过的位置：PATH、%USERPROFILE%\.dsh\dsh-runtimes\*\dependencies\node\bin\node.exe"
}

# ---------- 3. 挑一个没被占用的调试端口 ----------
$port = $null
foreach ($p in 9310..9320) {
  $busy = $false
  try {
    $null = Invoke-WebRequest -Uri "http://127.0.0.1:$p/json/version" -UseBasicParsing -TimeoutSec 1
    $busy = $true
  } catch { $busy = $false }
  if (-not $busy) { $port = $p; break }
}
if (-not $port) { Fail '9310–9320 端口都被占用了，请关掉其它调试实例后重试。' }

# ---------- 4. 起无头 Chrome ----------
$profileDir = Join-Path $env:TEMP ("md-verify-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null

$indexUrl = 'file:///' + ((Join-Path $Root 'index.html') -replace '\\', '/') -replace ' ', '%20'
$chromeArgs = @(
  '--headless=new',
  "--remote-debugging-port=$port",
  "--user-data-dir=$profileDir",
  '--no-first-run', '--no-default-browser-check',
  '--disable-gpu', '--disable-dev-shm-usage',
  '--window-size=1440,1000',
  $indexUrl
)

Write-Host ''
Write-Host "网页工坊 · 一键回归" -ForegroundColor Cyan
Write-Host "  工程：$Root"
Write-Host "  浏览器：$chrome"
Write-Host "  端口：$port"
Write-Host ''

$chromeProc = Start-Process -FilePath $chrome -ArgumentList $chromeArgs -PassThru
$result = 2
try {
  # 等调试端口就绪（最多 20 秒）
  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $null = Invoke-WebRequest -Uri "http://127.0.0.1:$port/json/version" -UseBasicParsing -TimeoutSec 1
      $ready = $true
      break
    } catch { }
  }
  if (-not $ready) { throw 'Chrome 调试端口没起来（可能被杀毒软件拦了）。' }

  if (Test-Path $LogPath) { Remove-Item $LogPath -Force -ErrorAction SilentlyContinue }
  Write-Host '开始跑全部自检（约 3–5 分钟），请不要关窗口…' -ForegroundColor Yellow
  Write-Host ''

  & $node (Join-Path $Root 'dev\cdp-test.js') $port 2>&1 | Tee-Object -FilePath $LogPath
  $result = $LASTEXITCODE

  # 兼容基线检查（不依赖浏览器；样例刚被 cdp-test 重新生成）
  & $node (Join-Path $Root 'dev\compat-check.js') 2>&1 | Tee-Object -FilePath $LogPath -Append
  $compat = $LASTEXITCODE
  if ($compat -ne 0 -and $result -eq 0) { $result = 1 }
} catch {
  Write-Host ''
  Write-Host ("× " + $_.Exception.Message) -ForegroundColor Red
  $result = 2
} finally {
  # 只关我们起的这一棵 Chrome 进程树，不动你自己开的浏览器
  if ($chromeProc -and -not $chromeProc.HasExited) {
    & taskkill /PID $chromeProc.Id /T /F *> $null
  }
  Remove-Item $profileDir -Recurse -Force -ErrorAction SilentlyContinue
}

# ---------- 5. 汇总 ----------
$line = ''
if (Test-Path $LogPath) {
  $hits = Select-String -Path $LogPath -Pattern '^RESULT ' -ErrorAction SilentlyContinue
  if ($hits) { $line = $hits[-1].Line }
}
$fails = 0
if (Test-Path $LogPath) {
  $fails = (Select-String -Path $LogPath -Pattern '^FAIL ' -ErrorAction SilentlyContinue | Measure-Object).Count
}

Write-Host ''
if ($result -eq 0) {
  Write-Host ("√ 全部通过" + $(if ($line) { "（$line）" } else { '' })) -ForegroundColor Green
} else {
  Write-Host ("× 有失败：$fails 项" + $(if ($line) { "（$line）" } else { '' })) -ForegroundColor Red
}
if ($compat -ne $null -and $compat -ne 0) {
  Write-Host '× 兼容基线检查未通过（见日志兼容段；有意改动请跑 --update 并在变更记录写明原因）' -ForegroundColor Red
}
if (Test-Path $LogPath) {
  Write-Host "完整日志：$LogPath"
  Write-Host '失败时把日志里以 FAIL 开头的行发我即可。'
}
Write-Host ''
  if (-not $NoPause) { Write-Host '按回车关闭窗口…'; [void](Read-Host) }
exit $result
