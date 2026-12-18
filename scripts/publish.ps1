<#
.SYNOPSIS
  site-visual-editor 发布脚本（零 Node.js 依赖）

.DESCRIPTION
  一条命令完成：版本号 bump -> 构建 dist -> CHANGELOG 更新 -> git commit -> git tag -> push
  有 Node.js 时自动执行 npm publish。

.PARAMETER Bump
  major / minor / patch（默认 patch: 1.0.0 -> 1.0.1）

.PARAMETER Version
  直接指定版本号，如 "2.0.0"

.PARAMETER DryRun
  只预览，不写任何文件

.PARAMETER SkipBuild
  跳过 dist 构建

.PARAMETER SkipGit
  跳过 git commit/tag/push

.EXAMPLE
  .\scripts\publish.ps1 -Bump patch
  .\scripts\publish.ps1 -Version 2.0.0
  .\scripts\publish.ps1 -DryRun
#>
param(
  [ValidateSet('major','minor','patch')]
  [string]$Bump = 'patch',
  [string]$Version = '',
  [switch]$DryRun,
  [switch]$SkipBuild,
  [switch]$SkipGit
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot -Parent
$enc = [System.Text.UTF8Encoding]::new($false)
$ts = Get-Date

function Write-Step([string]$msg) { Write-Output ""; Write-Output "==== $msg ====" }
function Write-Ok([string]$msg)  { Write-Output "  OK  $msg" }
function Write-Warn([string]$msg){ Write-Output "  WARN  $msg" }
function Write-Err([string]$msg) { Write-Output "  ERR  $msg" }

function Bump-Version([string]$current, [string]$type) {
  if($type -match '^\d+\.\d+\.\d+$') { return $type }
  $p = $current -split '\.'
  switch($type) {
    'major' { $p[0]=[int]$p[0]+1; $p[1]=0; $p[2]=0 }
    'minor' { $p[1]=[int]$p[1]+1; $p[2]=0 }
    'patch' { $p[2]=[int]$p[2]+1 }
  }
  return $p -join '.'
}

function Get-GitExe() {
  $candidates = @(
    'git.exe',
    (Join-Path $repoRoot '..\.tools\git\cmd\git.exe')
  )
  foreach($c in $candidates) {
    try { $null = & $c --version 2>&1; if($LASTEXITCODE -eq 0) { return $c } } catch {}
  }
  return $null
}

# ============================================================
# 1. 版本号
# ============================================================
Write-Step "读取 package.json"
$pkgPath = Join-Path $repoRoot 'package.json'
$pkg = [System.IO.File]::ReadAllText($pkgPath, $enc) | ConvertFrom-Json
$oldVersion = $pkg.version
if($Version) { $newVersion = $Version } else { $newVersion = Bump-Version $oldVersion $Bump }
Write-Ok "v$oldVersion  ->  v$newVersion   (bump=$Bump)"

if($DryRun) {
  Write-Output ""
  Write-Output "==== DRY RUN ===="
  Write-Output "  计划: package.json + CHANGELOG 更新"
  Write-Output "        构建 dist/ (从 scripts/umd-template.js 模板)"
  Write-Output "        git commit + tag v$newVersion + push"
  Write-Output "        npm publish (如果有 Node.js)"
  exit 0
}

# 版本倒退保护
if([version]$newVersion -lt [version]$oldVersion) {
  Write-Warn "目标版本 $newVersion 低于 $oldVersion"
  $ans = Read-Host "输入 YES 确认继续，其他键中止"
  if($ans -ne 'YES') { Write-Output "已中止"; exit 0 }
}

# ============================================================
# 2. package.json
# ============================================================
Write-Step "更新 package.json"
$raw = [System.IO.File]::ReadAllText($pkgPath, $enc)
$raw = [regex]::Replace($raw, '"version":\s*"\d+\.\d+\.\d+"', "`"version`": `"$newVersion`"")
[System.IO.File]::WriteAllText($pkgPath, $raw, $enc)
Write-Ok "version: $newVersion"

# ============================================================
# 3. CHANGELOG
# ============================================================
Write-Step "更新 CHANGELOG.md"
$clPath = Join-Path $repoRoot 'CHANGELOG.md'
$today = $ts.ToString('yyyy-MM-dd')
$entry = "## [$newVersion] - $today`n`n### Added`n- (新增功能)`n`n### Changed`n- (变更)`n`n### Fixed`n- (bug 修复)`n`n"
if(-not (Test-Path $clPath)) {
  $header = "# Changelog`n`n本文件记录所有重要变更。格式参考 Keep a Changelog，版本号遵循 SemVer。`n`n"
  [System.IO.File]::WriteAllText($clPath, $header + $entry, $enc)
  Write-Ok "新建 CHANGELOG.md"
} else {
  $oldCL = [System.IO.File]::ReadAllText($clPath, $enc)
  [System.IO.File]::WriteAllText($clPath, $entry + $oldCL, $enc)
  Write-Ok "插入 v$newVersion"
}

# ============================================================
# 4. 构建 dist
# ============================================================
if($SkipBuild) {
  Write-Warn "跳过构建 (SkipBuild)"
} else {
  Write-Step "构建 dist/"
  $distDir = Join-Path $repoRoot 'dist'
  [System.IO.Directory]::CreateDirectory($distDir) | Out-Null

  # 读源模块
  $coreJS   = [System.IO.File]::ReadAllText((Join-Path $repoRoot 'src\core.js'), $enc)
  $editorJS = [System.IO.File]::ReadAllText((Join-Path $repoRoot 'src\editor.js'), $enc)
  $ghPubJS  = [System.IO.File]::ReadAllText((Join-Path $repoRoot 'src\github-publish.js'), $enc)
  $genDate  = $ts.ToString('yyyy-MM-ddTHH:mm:ssZ')

  # 读 UMD 模板（这是 .js 文件，PowerShell 只做纯文本替换）
  $tplPath = Join-Path $repoRoot 'scripts\umd-template.js'
  if(-not (Test-Path $tplPath)) { Write-Err "找不到 scripts\umd-template.js"; exit 1 }
  $tpl = [System.IO.File]::ReadAllText($tplPath, $enc)

  # 替换占位符 — 纯文本替换，不解析 JS 语法
  $umd = $tpl.Replace('{{VERSION}}', $newVersion)
  $umd = $umd.Replace('{{DATE}}', $genDate)
  $umd = $umd.Replace('{{CORE_JS}}', $coreJS)
  $umd = $umd.Replace('{{EDITOR_JS}}', $editorJS)
  $umd = $umd.Replace('{{GHPUB_JS}}', $ghPubJS)

  # 写完整版
  $umdPath = Join-Path $distDir 'site-visual-editor.js'
  [System.IO.File]::WriteAllText($umdPath, $umd, $enc)
  Write-Ok "UMD full    $($umd.Length) bytes  dist/site-visual-editor.js"

  # Min（纯文本处理：注释/空行/多余空白）
  $m = $umd
  $m = [regex]::Replace($m, '/\*[\s\S]*?\*/', '')       # /* */ 注释
  $m = [regex]::Replace($m, '(?m)^\s*//.*$', '')         # // 注释
  $m = [regex]::Replace($m, '(?m)^\s+', '')              # 行首空白
  $m = [regex]::Replace($m, '(?m)\s+$', '')               # 行尾空白
  $m = [regex]::Replace($m, '\n{2,}', "`n")              # 压缩多空行
  $m = [regex]::Replace($m, '[ \t]{2,}', ' ')             # 多空格变单空格
  $m = [regex]::Replace($m, '\) \{', '){')                # ) { -> ){
  $m = $m.Trim()
  [System.IO.File]::WriteAllText((Join-Path $distDir 'site-visual-editor.min.js'), $m, $enc)
  $reduce = 100 - [Math]::Round($m.Length * 100 / $umd.Length)
  $pct = "$reduce%"
  Write-Ok ('Minified    ' + $m.Length + ' bytes  dist/site-visual-editor.min.js  (-' + $pct + ')')

  # CJS 版 — 简单的几行 require + 包装
  $cjsPath = Join-Path $distDir 'site-visual-editor.cjs'
  $cjsLines = @(
    '// site-visual-editor v' + $newVersion + ' - CommonJS',
    '// Generated: ' + $genDate,
    '"use strict";',
    'var coreMod = require("../src/core.js");',
    'var editorMod = require("../src/editor.js");',
    'var ghMod = require("../src/github-publish.js");',
    '',
    'var SiteVisualEditor = {',
    '  version: "' + $newVersion + '",',
    '  applyDecorations: coreMod.applyDecorations,',
    '  snapshotFromDOM: coreMod.snapshotFromDOM,',
    '  Editor: editorMod.Editor,',
    '  createGithubPublisher: ghMod.createGithubPublisher,',
    '  GithubApi: ghMod.GithubApi,',
    '  start: function(opts){',
    '    if(typeof window === "undefined") return null;',
    '    if(coreMod.applyDecorations && opts && opts.fields){',
    '      coreMod.applyDecorations({ fields: opts.fields, storageKey: opts.storageKey, theme: opts.theme });',
    '    }',
    '    if(editorMod.Editor && opts && opts.fields){',
    '      var pubFn = null;',
    '      if(ghMod.createGithubPublisher && opts.github && opts.github.token){',
    '        var pub = ghMod.createGithubPublisher(opts.github, opts.github.publishOpts);',
    '        pubFn = function(data){ var ed = new editorMod.Editor(opts); return pub.publishBundle(ed.generateBundle()); };',
    '      }',
    '      var ed = new editorMod.Editor(opts);',
    '      if(pubFn) ed.onPublish = pubFn;',
    '      return ed.init();',
    '    }',
    '    return null;',
    '  }',
    '};',
    'module.exports = SiteVisualEditor;'
  )
  [System.IO.File]::WriteAllText($cjsPath, ($cjsLines -join "`n"), $enc)
  $cjsLen = (Get-Item $cjsPath).Length
  Write-Ok "CJS         $cjsLen bytes  dist/site-visual-editor.cjs"

  # 完整性检查
  Write-Output ""
  Write-Output "  --- API 完整性 ---"
  $checks = @(
    @{ Name='applyDecorations'; Match='applyDecorations' },
    @{ Name='Editor class';     Match='function Editor' },
    @{ Name='GithubApi';        Match='GithubApi' },
    @{ Name='createGithubPub';  Match='createGithubPublisher' },
    @{ Name='edit=1 detect';    Match='edit=1' }
  )
  $allOk = $true
  foreach($c in $checks) {
    $ok = $umd -match [regex]::Escape($c.Match)
    if($ok) { Write-Output "    $($c.Name.PadRight(20)) OK" } else { Write-Output "    $($c.Name.PadRight(20)) MISSING"; $allOk=$false }
  }
  if(-not $allOk) { Write-Err "构建产物缺少关键 API — 检查 src/ 源文件" }
}

# ============================================================
# 5. Git + npm publish
# ============================================================
if($SkipGit) {
  Write-Warn "SkipGit - 跳过 Git 操作"
  exit 0
}

Write-Step "Git commit + tag + push"
$git = Get-GitExe
if(-not $git) { Write-Err "找不到 git.exe"; exit 1 }
Set-Location $repoRoot
Write-Ok "git: $git"

& $git add -A 2>&1 | Out-Null
& $git commit -m "chore(release): v$newVersion" 2>&1 | Out-Null
& $git tag -f "v$newVersion" 2>&1 | Out-Null
& $git push origin main 2>&1 | Out-Null
& $git push origin "v$newVersion" 2>&1 | Out-Null
Write-Ok "commit + tag v$newVersion + push"

# npm publish
Write-Step "npm publish"
$nodeOk = $false
& node --version 2>&1 | Out-Null
if($LASTEXITCODE -eq 0) { $nodeOk = $true }
if($nodeOk) {
  Write-Ok "检测到 Node.js - 执行 npm publish"
  try {
    Set-Location $repoRoot
    & npm publish --access public 2>&1 | ForEach-Object { Write-Output "  $_" }
    if($LASTEXITCODE -eq 0) { Write-Ok "npm publish 成功!" }
    else { Write-Warn "npm publish 失败 - 手动重试" }
  } catch { Write-Warn "npm publish 异常: $_" }
} else {
  Write-Warn "未检测到 Node.js - 跳过 npm publish"
  Write-Output ""
  Write-Output "  有 Node 后运行:"
  Write-Output "    cd site-visual-editor"
  Write-Output "    npm login"
  Write-Output "    npm publish --access public"
}

# 完成
Write-Output ""
Write-Output "================================================"
Write-Output "  v$newVersion 发布完成!"
Write-Output "================================================"
Write-Output "  GitHub:  https://github.com/doner-lab/site-visual-editor"
Write-Output "  Tag:     https://github.com/doner-lab/site-visual-editor/releases/tag/v$newVersion"
Write-Output "  npm:     https://www.npmjs.com/package/site-visual-editor"
Write-Output ""
Write-Output "下次用:"
Write-Output '  .\scripts\publish.ps1 -Bump patch   # 1.0.1'
Write-Output '  .\scripts\publish.ps1 -Bump minor   # 1.1.0'
Write-Output '  .\scripts\publish.ps1 -Bump major   # 2.0.0'
Write-Output '  .\scripts\publish.ps1 -Version 3.0.0'
Write-Output ""
