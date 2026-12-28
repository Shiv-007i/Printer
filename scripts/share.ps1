# Hosts the demo from this laptop and prints two public links (free Cloudflare quick tunnels).
#   npm run share         start everything (or reconnect) and print the links
#   npm run share:stop    take the public links and the app down
# The links stay up while the laptop is on and awake. After a restart, run `npm run share` again:
# it prints the links again (they are new if the link containers had to start over).
param([switch]$Stop)

# Not 'Stop': PowerShell 5.1 would then crash on docker's stderr when Docker is off, before we can start it.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)
$compose = @('compose', '--profile', 'app', '--profile', 'share')

if ($Stop) {
  docker @compose stop
  Write-Host 'Public links and the app are stopped.'
  exit 0
}

# 1. Docker Desktop must be running.
# `docker info` hangs forever if Docker crashed while starting, so give each check a time limit.
function Test-Docker {
  $check = Start-Process docker 'info' -WindowStyle Hidden -PassThru
  $null = $check.Handle # without this, PowerShell 5.1 loses the exit code
  if (-not $check.WaitForExit(20000)) { $check.Kill(); return $false }
  return $check.ExitCode -eq 0
}

if (-not (Test-Docker)) {
  # Installed for this user only, or for everyone.
  $desktop = "$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe",
    "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe" | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $desktop) { throw 'Docker Desktop is not installed.' }
  # After an unclean shutdown Docker can't replace its old socket files and crashes on start. They can't
  # be deleted either, so move their folders aside; Docker makes new ones. No images or databases are in them.
  if (-not (Get-Process 'com.docker.backend', 'Docker Desktop' -ErrorAction SilentlyContinue)) {
    foreach ($dir in "$env:LOCALAPPDATA\Docker\run", "$env:LOCALAPPDATA\docker-secrets-engine") {
      if (-not (Test-Path $dir)) { continue }
      Rename-Item $dir "$(Split-Path $dir -Leaf).stale-$(Get-Date -Format yyyyMMdd-HHmmss)"
      New-Item -ItemType Directory $dir | Out-Null
    }
  }
  Write-Host 'Starting Docker Desktop...'
  Start-Process $desktop
  $deadline = (Get-Date).AddMinutes(3)
  do {
    Start-Sleep -Seconds 3
    $up = Test-Docker
  } until ($up -or (Get-Date) -gt $deadline)
  if (-not $up) { throw 'Docker Desktop did not start within 3 minutes. Quit it from the system tray and run this again.' }
}

# 2. The app (student site, shop counter, server, database) and the two link containers.
Write-Host 'Starting the app and the public links (the first run builds, which takes a few minutes)...'
docker @compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'docker compose failed.' }

# 3. Each link container prints its https://<random>.trycloudflare.com address once connected.
#    Some networks (many college and office Wi-Fi) block tunnels; then there is no public link.
function Get-Link([string]$service) {
  $deadline = (Get-Date).AddSeconds(60)
  do {
    # Only the current run: Docker keeps the log across restarts, with dead links from earlier runs.
    $since = docker inspect -f '{{.State.StartedAt}}' (docker @compose ps -aq $service)
    $log = docker @compose logs --no-log-prefix --since $since $service 2>&1 | Out-String
    $found = [regex]::Matches($log, 'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com')
    if ($found.Count -gt 0) { return $found[$found.Count - 1].Value }
    Start-Sleep -Seconds 2
  } until ((Get-Date) -gt $deadline)
  return $null
}

# Links for people on the same Wi-Fi as this laptop (work even where tunnels are blocked).
$lanIp = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
  Select-Object -First 1).IPv4Address.IPAddress

$student = Get-Link 'student-link'
$operator = Get-Link 'operator-link'

if ($student -and $operator) {
  $public = @"
Anyone, anywhere (public links):
  Students:     $student
  Shop counter: $operator
"@
} else {
  $public = @"
No public links: this network blocks Cloudflare's tunnel. Connect the laptop to another network
(home Wi-Fi or a phone hotspot) and run npm run share again.
"@
}

$text = @"
CampusPrint demo ($(Get-Date -Format 'dd MMM yyyy, h:mm tt'))

$public

On the same Wi-Fi as this laptop:
  Students:     http://$($lanIp):8080
  Shop counter: http://$($lanIp):8081

Student logins: 22cs001@xyzcollege.edu.in ... 22ce020@xyzcollege.edu.in, password student123
Shop counter:   operator1@xyzcollege.edu.in, password operator123
Works while this laptop is on, awake and online.
"@
$text | Set-Content -Encoding utf8 'share-links.txt'
Write-Host ''
Write-Host $text
