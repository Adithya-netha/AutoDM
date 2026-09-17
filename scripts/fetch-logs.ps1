<#
.SYNOPSIS
    Downloads and inspects archived container logs from the VPS to your local PC.
.DESCRIPTION
    Connects to the VPS via SSH/SCP and downloads archived logs from ~/drop-autopilot/logs/archive/
    to local ./logs/archive/. Supports filtering by service, recency (-Latest, -Days), or downloading all.
.EXAMPLE
    .\scripts\fetch-logs.ps1
    Downloads archives from the last 24 hours (default).
.EXAMPLE
    .\scripts\fetch-logs.ps1 -Latest
    Downloads only the most recent archive for each service.
.EXAMPLE
    .\scripts\fetch-logs.ps1 -Service web
    Downloads archives only for the 'web' service.
.EXAMPLE
    .\scripts\fetch-logs.ps1 -Days 7
    Downloads archives from the last 7 days.
.EXAMPLE
    .\scripts\fetch-logs.ps1 -All
    Downloads all archived logs.
#>

[CmdletBinding()]
param(
    [Alias("Host")]
    [string]$HostName,

    [Alias("Username")]
    [string]$User,

    [string]$KeyPath,

    [int]$Port = 22,

    [ValidateSet("web", "webhook-worker", "queue-consumer", "redis", "")]
    [string]$Service = "",

    [switch]$Latest,

    [int]$Days = 0,

    [switch]$All,

    [string]$DestDir = ".\logs\archive"
)

# ------------------------------------------------------------------------------
# 1. Credentials Auto-Discovery from .env if not explicitly passed
# ------------------------------------------------------------------------------
function Load-EnvFile {
    param([string]$FilePath)
    if (Test-Path $FilePath) {
        Get-Content $FilePath | ForEach-Object {
            $line = $_.Trim()
            if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
                $parts = $line.Split("=", 2)
                $key = $parts[0].Trim()
                $val = $parts[1].Trim()
                # Strip inline comments if not quoted
                if ($val.StartsWith('"') -and $val.EndsWith('"')) {
                    $val = $val.Trim('"')
                } elseif ($val.StartsWith("'") -and $val.EndsWith("'")) {
                    $val = $val.Trim("'")
                } elseif ($val.Contains("#")) {
                    $val = $val.Split("#")[0].Trim()
                }
                if (-not [string]::IsNullOrEmpty($key) -and -not (Test-Path "Env:$key")) {
                    [Environment]::SetEnvironmentVariable($key, $val, "Process")
                }
            }
        }
    }
}

# Try loading .env from current directory or parent directory
Load-EnvFile -FilePath ".\.env"
Load-EnvFile -FilePath "..\.env"

if (-not $HostName) { $HostName = $env:VPS_HOST }
if (-not $User) { $User = $env:VPS_USERNAME }
if (-not $KeyPath -and $env:VPS_SSH_KEY_PATH) { $KeyPath = $env:VPS_SSH_KEY_PATH }
if ($KeyPath -and $KeyPath.StartsWith("~")) { $KeyPath = $KeyPath.Replace("~", $HOME) }

$parsedPort = 22
if ($env:VPS_SSH_PORT -and [int]::TryParse($env:VPS_SSH_PORT.Trim(), [ref]$parsedPort)) {
    if ($parsedPort -gt 0) { $Port = $parsedPort }
}

if (-not $HostName) {
    Write-Host "`n[NOTICE] VPS connection details not found in .env" -ForegroundColor Yellow
    $PromptedHost = Read-Host "Enter VPS IP or hostname (or press Enter to cancel)"
    if ($PromptedHost.Trim()) {
        $HostName = $PromptedHost.Trim()
        if (-not $User) {
            $PromptedUser = Read-Host "Enter VPS username (default: root)"
            $User = if ($PromptedUser.Trim()) { $PromptedUser.Trim() } else { "root" }
        }
    } else {
        Write-Host "`nError: VPS Host is required to download logs!" -ForegroundColor Red
        Write-Host "You can provide it in two ways:" -ForegroundColor Yellow
        Write-Host "  Option 1 (Recommended): Add to your local .env file:" -ForegroundColor White
        Write-Host "     VPS_HOST=your.vps.ip.or.domain" -ForegroundColor Cyan
        Write-Host "     VPS_USERNAME=root (or ubuntu)" -ForegroundColor Cyan
        Write-Host "  Option 2: Pass as flags directly:" -ForegroundColor White
        Write-Host "     .\scripts\fetch-logs.ps1 -HostName <ip> -User <user> -All" -ForegroundColor Cyan
        return
    }
}

# ------------------------------------------------------------------------------
# 2. Prepare Destination & Remote Paths
# ------------------------------------------------------------------------------
$ResolvedDestDir = [System.IO.Path]::GetFullPath($DestDir)
if (-not (Test-Path $ResolvedDestDir)) {
    New-Item -ItemType Directory -Force -Path $ResolvedDestDir | Out-Null
}

$SshTarget = if ($User) { "$User@$HostName" } else { $HostName }
$RemoteArchiveDir = '~/drop-autopilot/logs/archive'

# Build SSH / SCP options
$SshOpts = @("-p", $Port, "-o", "StrictHostKeyChecking=accept-new")
$ScpOpts = @("-P", $Port, "-o", "StrictHostKeyChecking=accept-new")

if ($KeyPath -and (Test-Path $KeyPath)) {
    $SshOpts += @("-i", $KeyPath)
    $ScpOpts += @("-i", $KeyPath)
}

Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host " [FETCH LOGS] Connecting to $SshTarget on port $Port..." -ForegroundColor Cyan
Write-Host " Destination: $ResolvedDestDir" -ForegroundColor Cyan
Write-Host "======================================================================" -ForegroundColor Cyan

# ------------------------------------------------------------------------------
# 3. Determine File List to Download
# ------------------------------------------------------------------------------
$Pattern = if ($Service) { "${Service}_*.log.gz" } else { "*.log.gz" }

$FilesToFetch = @()

if ($Latest) {
    Write-Host "Filtering: Fetching latest archive per service..." -ForegroundColor Yellow
    $ServicesToCheck = if ($Service) { @($Service) } else { @("web", "webhook-worker", "queue-consumer", "redis") }
    foreach ($s in $ServicesToCheck) {
        $FindCmd = "ls -1t ${RemoteArchiveDir}/${s}_*.log.gz 2>/dev/null | head -n 1"
        $RemoteFile = (& ssh @SshOpts $SshTarget $FindCmd).Trim()
        if ($RemoteFile) {
            $FilesToFetch += $RemoteFile
        }
    }
}
elseif ($Days -gt 0) {
    Write-Host "Filtering: Fetching archives modified in the last $Days days..." -ForegroundColor Yellow
    $FindCmd = "find ${RemoteArchiveDir} -name '$Pattern' -type f -mtime -$Days 2>/dev/null"
    $RemoteFiles = & ssh @SshOpts $SshTarget $FindCmd
    foreach ($f in $RemoteFiles) {
        if ($f.Trim()) { $FilesToFetch += $f.Trim() }
    }
}
elseif ($All) {
    Write-Host "Filtering: Fetching ALL archives ($Pattern)..." -ForegroundColor Yellow
    $FindCmd = "find ${RemoteArchiveDir} -name '$Pattern' -type f 2>/dev/null"
    $RemoteFiles = & ssh @SshOpts $SshTarget $FindCmd
    foreach ($f in $RemoteFiles) {
        if ($f.Trim()) { $FilesToFetch += $f.Trim() }
    }
}
else {
    # Default: archives from the last 24 hours
    Write-Host "Filtering: Fetching archives from the last 24 hours (default)..." -ForegroundColor Yellow
    $FindCmd = "find ${RemoteArchiveDir} -name '$Pattern' -type f -mtime -1 2>/dev/null"
    $RemoteFiles = & ssh @SshOpts $SshTarget $FindCmd
    foreach ($f in $RemoteFiles) {
        if ($f.Trim()) { $FilesToFetch += $f.Trim() }
    }
    # If no files found in last 24h, grab the latest 3 files
    if ($FilesToFetch.Count -eq 0) {
        Write-Host "No archives found in last 24h. Falling back to most recent archives..." -ForegroundColor Yellow
        $FindCmd = "ls -1t ${RemoteArchiveDir}/${Pattern} 2>/dev/null | head -n 4"
        $FallbackFiles = & ssh @SshOpts $SshTarget $FindCmd
        foreach ($f in $FallbackFiles) {
            if ($f.Trim()) { $FilesToFetch += $f.Trim() }
        }
    }
}

if ($FilesToFetch.Count -eq 0) {
    Write-Host "No log archives matched your criteria on $SshTarget." -ForegroundColor Yellow
    return
}

Write-Host "Found $($FilesToFetch.Count) archive(s) to download:" -ForegroundColor Green
$FilesToFetch | ForEach-Object { Write-Host " - $_" }

# ------------------------------------------------------------------------------
# 4. Download Files via SCP
# ------------------------------------------------------------------------------
Write-Host "`nDownloading archives..." -ForegroundColor Cyan
foreach ($RemoteFile in $FilesToFetch) {
    $FileName = Split-Path -Leaf $RemoteFile
    $LocalPath = Join-Path $ResolvedDestDir $FileName
    & scp @ScpOpts "${SshTarget}:${RemoteFile}" "$LocalPath"
    if (Test-Path $LocalPath) {
        $Size = (Get-Item $LocalPath).Length / 1KB
        Write-Host " [OK] Downloaded: $FileName ($([math]::Round($Size, 1)) KB)" -ForegroundColor Green

        # Automatically decompress to .log for instant inspection in VS Code
        $DecompressedPath = $LocalPath -replace '\.gz$', ''
        try {
            $inStream = [System.IO.File]::OpenRead($LocalPath)
            $outStream = [System.IO.File]::Create($DecompressedPath)
            $gzStream = [System.IO.Compression.GZipStream]::new($inStream, [System.IO.Compression.CompressionMode]::Decompress)
            $gzStream.CopyTo($outStream)
            $gzStream.Dispose()
            $outStream.Dispose()
            $inStream.Dispose()

            # Delete the .gz archive after successful extraction
            if (Test-Path $DecompressedPath) {
                Remove-Item -Path $LocalPath -Force
                $ExtractedFileName = Split-Path -Leaf $DecompressedPath
                Write-Host "   -> Extracted to $ExtractedFileName (cleaned up .gz)" -ForegroundColor DarkGray
            }
        } catch { }
    }
}

Write-Host "`n======================================================================" -ForegroundColor Green
Write-Host " Successfully downloaded and extracted log archives to:" -ForegroundColor Green
Write-Host " $ResolvedDestDir" -ForegroundColor Green
Write-Host " You can directly click and open any .log file in VS Code!" -ForegroundColor Cyan
Write-Host "======================================================================" -ForegroundColor Green
