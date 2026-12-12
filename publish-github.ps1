# ============================================================================
#  Publish "Iron Curtain" to GitHub  --  via REST API
#
#  Why not `git push`?
#    github.com is unreachable from this machine (connection reset / timeout),
#    while api.github.com works. Files are uploaded through the Git Data API.
#
#  Empty-repo note:
#    The blob/tree/commit API refuses to run on a repository with zero commits
#    (409 "Git Repository is empty"), so we first create README.md through the
#    Contents API to bootstrap the repo, then upload everything in one commit.
#
#  Run via publish-github.bat
# ============================================================================
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
# 文件名含中文时必须显式指定输出编码，否则路径会变成乱码/八进制转义
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
try { $OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$root = $PSScriptRoot
Set-Location $root

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$repoName = 'iron-curtain'
$branch = 'main'
$desc = 'Iron Curtain card game - 4 player political card game (HTML/JS + zero-dep Node server)'
$api = 'https://api.github.com'
$tokenFile = Join-Path $root 'token.txt'

function Show-Info($text, $title) {
    if ($env:IC_SILENT -eq '1') { Write-Host ('[' + $title + '] ' + $text); return }
    [System.Windows.Forms.MessageBox]::Show($text, $title,
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Information) | Out-Null
}

# ---------------------------------------------------------------- git (file list)
$git = 'C:\Program Files\Git\cmd\git.exe'
if (-not (Test-Path $git)) {
    $cmd = Get-Command git -ErrorAction SilentlyContinue
    if ($cmd) { $git = $cmd.Source }
    else { Show-Info 'Git not found. Please install Git for Windows first.' 'Error'; exit 1 }
}

# ---------------------------------------------------------------- optional proxy
# If a local proxy is running (common ports), route API traffic through it.
$proxy = $env:HTTPS_PROXY
if (-not $proxy) {
    foreach ($port in @(7890, 7897, 10809, 1080, 8080)) {
        try {
            $c = New-Object System.Net.Sockets.TcpClient
            $ok = $c.ConnectAsync('127.0.0.1', $port).Wait(120)
            $c.Close()
            if ($ok) { $proxy = 'http://127.0.0.1:' + $port; break }
        } catch { }
    }
}
if ($proxy) {
    Write-Host ('Using proxy: ' + $proxy)
    [System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy($proxy, $true)
}

# ---------------------------------------------------------------- token input
$token = ''
if (Test-Path $tokenFile) { $token = (Get-Content $tokenFile -Raw).Trim() }

if (-not $token) {
    $form = New-Object System.Windows.Forms.Form
    $form.Text = 'Publish to GitHub'
    $form.Size = New-Object System.Drawing.Size(720, 300)
    $form.StartPosition = 'CenterScreen'
    $form.TopMost = $true
    $form.MaximizeBox = $false
    $form.MinimizeBox = $false

    $lbl = New-Object System.Windows.Forms.Label
    $lbl.Location = New-Object System.Drawing.Point(18, 14)
    $lbl.Size = New-Object System.Drawing.Size(670, 130)
    $lbl.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 9.5)
    $lbl.Text = @"
Paste your GitHub token below (Ctrl+V), then click OK.

Need a token?  https://github.com/settings/tokens/new
  Note -> any name        Expiration -> 7 days        Scope -> check [repo]

The token is saved to token.txt (git-ignored) so you will NOT need to paste it
again next time. It is never uploaded to the repository.

Uploading ~177 files takes 1-3 minutes. Keep this window open.
"@

    $tb = New-Object System.Windows.Forms.TextBox
    $tb.Location = New-Object System.Drawing.Point(20, 152)
    $tb.Size = New-Object System.Drawing.Size(660, 28)
    $tb.Font = New-Object System.Drawing.Font('Consolas', 11)

    $ok = New-Object System.Windows.Forms.Button
    $ok.Text = 'OK - publish'
    $ok.Location = New-Object System.Drawing.Point(460, 196)
    $ok.Size = New-Object System.Drawing.Size(110, 34)
    $ok.DialogResult = [System.Windows.Forms.DialogResult]::OK

    $cancel = New-Object System.Windows.Forms.Button
    $cancel.Text = 'Cancel'
    $cancel.Location = New-Object System.Drawing.Point(580, 196)
    $cancel.Size = New-Object System.Drawing.Size(100, 34)
    $cancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel

    $form.Controls.AddRange(@($lbl, $tb, $ok, $cancel))
    $form.AcceptButton = $ok
    $form.CancelButton = $cancel

    if ($form.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }
    $token = $tb.Text.Trim()
    Set-Content -Path $tokenFile -Value $token -Encoding ASCII -NoNewline
}

if (-not $token -or $token.Length -lt 20) {
    Show-Info 'Token looks invalid (too short). Nothing was changed.' 'Cancelled'
    exit 1
}

$headers = @{
    Authorization = "token $token"
    'User-Agent'  = 'iron-curtain-publisher'
    Accept        = 'application/vnd.github+json'
}

function Api-Get($path) { Invoke-RestMethod -Uri ($api + $path) -Headers $headers -Method Get }
function Api-Send($method, $path, $obj) {
    $json = $obj | ConvertTo-Json -Depth 20 -Compress
    $body = [System.Text.Encoding]::UTF8.GetBytes($json)
    Invoke-RestMethod -Uri ($api + $path) -Headers $headers -Method $method -Body $body -ContentType 'application/json; charset=utf-8'
}

# ---------------------------------------------------------------- verify token
Write-Host 'Checking token ...'
try { $me = Api-Get '/user' } catch {
    Show-Info ("Token check failed.`n`n" + $_.Exception.Message + "`n`nCommon causes: typo, expired, or [repo] scope not checked.") 'Error'
    exit 1
}
$version = '1.0.0'
$pkgPath = Join-Path $root 'package.json'
if (Test-Path $pkgPath) { try { $version = (Get-Content $pkgPath -Raw | ConvertFrom-Json).version } catch { } }

$owner = $me.login
Write-Host ('Signed in as ' + $owner)

$repoPath = '/' + $owner + '/' + $repoName

# ---------------------------------------------------------------- repo exists?
Write-Host 'Checking repository ...'
$repoExists = $true
try { Api-Get ('/repos' + $repoPath) | Out-Null } catch { $repoExists = $false }
if (-not $repoExists) {
    Write-Host 'Creating repository ...'
    Api-Send 'POST' '/user/repos' @{ name = $repoName; description = $desc; private = $false; auto_init = $false } | Out-Null
    Start-Sleep -Seconds 2
    Write-Host 'Repository created.'
} else {
    Write-Host 'Repository exists, will update it.'
}

# ---------------------------------------------------------------- bootstrap if empty
$parentSha = $null
try {
    $refInfo = Api-Get ('/repos' + $repoPath + '/git/ref/heads/' + $branch)
    $parentSha = $refInfo.object.sha
    Write-Host ('Existing branch ' + $branch + ' at ' + $parentSha.Substring(0, 7))
} catch {
    Write-Host 'Repository is empty - bootstrapping with an initial README ...'
    $readmeBytes = [System.Text.Encoding]::UTF8.GetBytes('# ' + $repoName + "`n`n" + $desc + "`n")
    Api-Send 'PUT' ('/repos' + $repoPath + '/contents/README.md') @{
        message = 'Initialise repository'
        content = [System.Convert]::ToBase64String($readmeBytes)
        branch  = $branch
    } | Out-Null
    Start-Sleep -Seconds 2
    $refInfo = Api-Get ('/repos' + $repoPath + '/git/ref/heads/' + $branch)
    $parentSha = $refInfo.object.sha
    Write-Host ('  bootstrapped at ' + $parentSha.Substring(0, 7))
}

# ---------------------------------------------------------------- collect files
Write-Host 'Collecting files ...'
# core.quotepath=false：禁止 git 把中文文件名转成八进制转义
$files = @(& $git -c core.quotepath=false ls-files)
# 安全双保险：任何名字像 token 的文件都不上传（.gitignore 已排除，这里再挡一次）
$files = $files | Where-Object { $_ -notmatch '(^|[\\/])(token[^\\/]*\.txt|.*\.token|signing\.txt)$' }
if (-not $files -or $files.Count -eq 0) { Show-Info 'No tracked files found.' 'Error'; exit 1 }
Write-Host ('  ' + $files.Count + ' files')

# ---------------------------------------------------------------- upload blobs
$tree = New-Object System.Collections.ArrayList
$i = 0
$failed = $null
foreach ($rel in $files) {
    $i++
    # 用 .NET 拼路径：中文路径安全，且路径非法时返回 false 而不是抛异常
    $full = $root.TrimEnd('\') + '\' + ($rel -replace '/', '\')
    if (-not [System.IO.File]::Exists($full)) {
        Write-Host ('  skip (missing): ' + $rel)
        continue
    }
    $b64 = [System.Convert]::ToBase64String([System.IO.File]::ReadAllBytes($full))
    if ($i % 20 -eq 0 -or $i -eq $files.Count) { Write-Host ('  uploading ' + $i + '/' + $files.Count) }
    try {
        $blob = Api-Send 'POST' ('/repos' + $repoPath + '/git/blobs') @{ content = $b64; encoding = 'base64' }
    } catch {
        $failed = $rel + '  ->  ' + $_.Exception.Message
        break
    }
    [void]$tree.Add(@{ path = ($rel -replace '\\', '/'); mode = '100644'; type = 'blob'; sha = $blob.sha })
}

if ($failed) {
    Show-Info ("Upload failed at: " + $failed + "`n`nCheck your network, then run the script again.") 'Error'
    exit 1
}

Write-Host 'Creating tree ...'
$newTree = Api-Send 'POST' ('/repos' + $repoPath + '/git/trees') @{ tree = $tree.ToArray() }

# ---------------------------------------------------------------- commit + move branch
$commitBody = @{
    message = ('Iron Curtain v' + $version + ' - 8 characters, dual-character rotation, room-code multiplayer')
    tree    = $newTree.sha
    parents = @($parentSha)
}
Write-Host 'Creating commit ...'
$commit = Api-Send 'POST' ('/repos' + $repoPath + '/git/commits') $commitBody

Write-Host 'Updating branch ...'
Api-Send 'PATCH' ('/repos' + $repoPath + '/git/refs/heads/' + $branch) @{ sha = $commit.sha; force = $true } | Out-Null
try { Api-Send 'PATCH' ('/repos' + $repoPath) @{ default_branch = $branch } | Out-Null } catch { }

$url = 'https://github.com/' + $owner + '/' + $repoName
Write-Host ''
Write-Host ('Done: ' + $url) -ForegroundColor Green
Show-Info ("Published successfully!`n`nRepository:`n" + $url + "`n`nSend this to your friend. On the server run:`n`n  git clone " + $url + ".git`n  cd " + $repoName + "`n  node server/server.js 6642`n`nAfter you update the game, run this script again;`nyour friend only needs:  git pull") 'Success'
