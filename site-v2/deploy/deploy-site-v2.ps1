# Vabes site v2 - build, upload and switch vabes.app atomically. Previous releases are kept.
# Usage (PowerShell, from anywhere):  powershell -ExecutionPolicy Bypass -File D:\project\vabes.app\site-v2\deploy\deploy-site-v2.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $root
$rel = 'site-v2-' + (Get-Date -Format 'yyyyMMdd-HHmm')
Write-Host "== Vabes site v2 release $rel" -ForegroundColor Cyan
node site-v2/build.mjs; if ($LASTEXITCODE) { throw 'build failed' }
New-Item -ItemType Directory -Force .tmp | Out-Null
$arc = ".tmp\vabes-$rel.tar.gz"
tar -czf $arc -C site-v2\dist .; if ($LASTEXITCODE) { throw 'tar failed' }
scp $arc "webmoon:/var/www/vabes.app/deploy/vabes-$rel.tar.gz"; if ($LASTEXITCODE) { throw 'upload failed' }
$script = (Get-Content site-v2\deploy\remote-deploy.sh -Raw).Replace("`r`n", "`n")
$script | ssh webmoon "tr -d '\r' | REL=$rel bash -s" | Tee-Object -FilePath ".tmp\deploy-$rel.log"; if ($LASTEXITCODE) { throw 'remote switch failed' }
node site-v2/deploy/verify-public.mjs $rel; if ($LASTEXITCODE) { throw 'public verification failed - see log, rollback command above' }
Write-Host "== DONE: https://vabes.app/ru/  (log .tmp\deploy-$rel.log)" -ForegroundColor Green
