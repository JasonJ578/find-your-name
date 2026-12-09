# 版本署名：读提交记录里的上传者
#
# 约定：上传修改.bat 提交时，在提交说明末尾写一行 "Uploaded-by: <GitHub 用户名>"。
# 这里把那一行读出来显示。没有这一行的旧提交（或网页 / 别的工具直接提交的），
# 退回显示提交作者，并在名字后面标「作者」。
#
# 用法：
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\git\版本署名.ps1 -Current
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\git\版本署名.ps1 -From <旧提交> -To <新提交> -Title "线上新版本"
#
# 输出（-Current）：
#   当前版本 b66ab7b · 上传者 JasonJ578 · 12-08 21:00
#     [网页工坊] 详情页：加返回原帖
#
# 输出（-From / -To）：
#   线上新版本（1 个）：
#    1. 55e6902  JasonJ578  12-08 18:20  [网页工坊] 详情页：加返回原帖
param(
  [string]$From,
  [string]$To = 'HEAD',
  [string]$Title = '拉取到的版本',
  [int]$Limit = 20,
  [switch]$Current
)

$ErrorActionPreference = 'Stop'

# 控制台是 GBK（936）：让 git 按 GBK 输出，PowerShell 也按 GBK 解码和显示，
# 提交说明里的中文才不会乱码。
try {
  $gbk = [Text.Encoding]::GetEncoding(936)
  [Console]::OutputEncoding = $gbk
  $OutputEncoding = $gbk
} catch { }

$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSCommandPath))
Set-Location $root

function Get-Uploader([string]$Rev) {
  $body = @(& git log -1 --encoding=gbk --format='%B' $Rev 2>$null) -join "`n"
  $m = [regex]::Match($body, '(?im)^\s*(?:Uploaded-by|上传者)\s*[:：]\s*(\S.*?)\s*$')
  if ($m.Success) { return $m.Groups[1].Value.Trim() }
  return $null
}

function Get-CommitInfo([string]$Rev) {
  $raw = @(& git log -1 --encoding=gbk --format='%h%n%an%n%ct%n%s' $Rev 2>$null)
  if ($raw.Count -lt 4) { return $null }

  $when = ''
  try { $when = [DateTimeOffset]::FromUnixTimeSeconds([int64]$raw[2]).ToLocalTime().ToString('MM-dd HH:mm') } catch { }

  $uploader = Get-Uploader $Rev
  $fromAuthor = $false
  if (-not $uploader) {
    $uploader = $raw[1]
    $fromAuthor = $true
  }

  [pscustomobject]@{
    Hash       = $raw[0]
    Uploader   = $uploader
    FromAuthor = $fromAuthor
    When       = $when
    Subject    = ($raw[3..($raw.Count - 1)] -join ' ')
  }
}

function Format-Name($Info) {
  if ($Info.FromAuthor) { return ('{0}（作者）' -f $Info.Uploader) }
  return $Info.Uploader
}

if ($Current) {
  $info = Get-CommitInfo 'HEAD'
  if (-not $info) {
    Write-Host 'X 读不到当前版本（这里不是 git 仓库？）'
    exit 1
  }
  Write-Host ('当前版本 {0} · 上传者 {1} · {2}' -f $info.Hash, (Format-Name $info), $info.When)
  Write-Host ('  {0}' -f $info.Subject)
  exit 0
}

if (-not $From) {
  Write-Host 'X 缺少 -From（要对比的旧提交）。'
  exit 1
}

$fromFull = $null
$toFull = $null
try { $fromFull = @(& git rev-parse --verify --quiet "$From^{commit}" 2>$null) | Select-Object -First 1 } catch { }
try { $toFull = @(& git rev-parse --verify --quiet "$To^{commit}" 2>$null) | Select-Object -First 1 } catch { }

if (-not $fromFull) {
  Write-Host ('X 找不到提交：{0}' -f $From)
  exit 1
}
if (-not $toFull) {
  Write-Host ('X 找不到提交：{0}' -f $To)
  exit 1
}

$range = '{0}..{1}' -f $fromFull.Trim(), $toFull.Trim()
$total = [int](@(& git rev-list --count $range 2>$null) -join '')

if ($total -eq 0) {
  Write-Host '没有新版本。'
  exit 0
}

Write-Host ('{0}（{1} 个）：' -f $Title, $total)

$revs = @(& git rev-list ('--max-count={0}' -f $Limit) $range 2>$null)
$legacy = 0
$i = 0
foreach ($rev in $revs) {
  $i++
  $info = Get-CommitInfo $rev
  if (-not $info) { continue }
  if ($info.FromAuthor) { $legacy++ }
  Write-Host (' {0,2}. {1}  {2}  {3}  {4}' -f $i, $info.Hash, (Format-Name $info), $info.When, $info.Subject)
}

if ($total -gt $revs.Count) {
  Write-Host ('  …… 还有 {0} 个更旧的没显示。' -f ($total - $revs.Count))
}
if ($legacy -gt 0) {
  Write-Host '  （标「作者」的是没有上传记录的旧提交，按提交作者显示）'
}

exit 0
