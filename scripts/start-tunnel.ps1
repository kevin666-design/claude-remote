param([switch]$Quick)
$envFile = Join-Path $PSScriptRoot "..\\.env"

if ($Quick) {
  Write-Host "啟動快速隧道（臨時 URL）..." -ForegroundColor Cyan
  cloudflared tunnel --url http://localhost:3799
} else {
  if (-not (Test-Path $envFile)) {
    Write-Error ".env 檔案不存在"
    exit 1
  }
  $token = Get-Content $envFile |
    Where-Object { $_ -match "^CLOUDFLARE_TUNNEL_TOKEN=" } |
    ForEach-Object { $_ -replace "^CLOUDFLARE_TUNNEL_TOKEN=", "" } |
    Select-Object -First 1

  if (-not $token) {
    Write-Host "未設定 CLOUDFLARE_TUNNEL_TOKEN，改用快速隧道..." -ForegroundColor Yellow
    cloudflared tunnel --url http://localhost:3799
  } else {
    Write-Host "使用 Cloudflare Tunnel token 啟動..." -ForegroundColor Green
    cloudflared tunnel run --token $token
  }
}
