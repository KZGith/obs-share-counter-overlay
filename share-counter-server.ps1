$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$countFile = Join-Path $root "count.txt"
$port = 8913
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)

function Get-Count {
    if (-not (Test-Path -LiteralPath $countFile)) { return 0 }
    $value = 0
    [void][int]::TryParse((Get-Content -LiteralPath $countFile -Raw).Trim(), [ref]$value)
    return [Math]::Min(999, [Math]::Max(0, $value))
}

function Send-Response($stream, [int]$status, [string]$contentType, [byte[]]$body) {
    $reason = if ($status -eq 200) { "OK" } elseif ($status -eq 404) { "Not Found" } else { "Bad Request" }
    $header = "HTTP/1.1 $status $reason`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store, no-cache, must-revalidate`r`nConnection: close`r`n`r`n"
    $headerBytes = [Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    $stream.Write($body, 0, $body.Length)
    $stream.Flush()
}

try {
    $listener.Start()
} catch [System.Net.Sockets.SocketException] {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port/api/count" -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) {
            Write-Host "Share Counter is already running. You can close this window."
            exit 0
        }
    } catch {
        # The port is occupied by something other than this Share Counter.
    }
    throw
}
Write-Host "Share Counter is running. Keep this window open while OBS is open."
Write-Host "Overlay: http://127.0.0.1:$port/overlay.html"

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::UTF8, $false, 4096, $true)
            $requestLine = $reader.ReadLine()
            if (-not $requestLine) { continue }
            $parts = $requestLine.Split(" ")
            $method = $parts[0]
            $target = $parts[1]
            $contentLength = 0
            while (($line = $reader.ReadLine()) -ne "") {
                if ($line -match '^Content-Length:\s*(\d+)') { $contentLength = [int]$Matches[1] }
            }

            $requestBody = ""
            if ($contentLength -gt 0) {
                $chars = New-Object char[] $contentLength
                $read = $reader.ReadBlock($chars, 0, $contentLength)
                $requestBody = -join $chars[0..($read - 1)]
            }

            $path = ([Uri]("http://127.0.0.1:$port" + $target)).AbsolutePath
            if ($path -eq "/api/action") {
                $query = [Uri]("http://127.0.0.1:$port" + $target)
                $action = [Uri]::UnescapeDataString(($query.Query.TrimStart("?") -replace '^name=', ''))
                $count = Get-Count
                if ($action -eq "increment") { $count = [Math]::Min(999, $count + 1) }
                elseif ($action -eq "decrement") { $count = [Math]::Max(0, $count - 1) }
                elseif ($action -eq "reset") { $count = 0 }
                elseif ($action -eq "unlock") { $count = 30 }
                else {
                    Send-Response $stream 400 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes('{"error":"invalid action"}'))
                    continue
                }
                Set-Content -LiteralPath $countFile -Value $count -NoNewline
                $json = '{"count":' + $count + '}'
                Send-Response $stream 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
                continue
            }

            if ($path -eq "/api/count") {
                if ($method -eq "POST") {
                    try {
                        $incoming = ($requestBody | ConvertFrom-Json).count
                        $count = [Math]::Min(999, [Math]::Max(0, [int]$incoming))
                        Set-Content -LiteralPath $countFile -Value $count -NoNewline
                    } catch {
                        Send-Response $stream 400 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes('{"error":"invalid count"}'))
                        continue
                    }
                }
                $json = '{"count":' + (Get-Count) + '}'
                Send-Response $stream 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
                continue
            }

            $files = @{
                "/" = @("overlay.html", "text/html; charset=utf-8")
                "/overlay.html" = @("overlay.html", "text/html; charset=utf-8")
                "/styles.css" = @("styles.css", "text/css; charset=utf-8")
                "/counter.js" = @("counter.js", "application/javascript; charset=utf-8")
                "/unlock-sound.mp3" = @("unlock-sound.mp3", "audio/mpeg")
            }
            if (-not $files.ContainsKey($path)) {
                Send-Response $stream 404 "text/plain; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes("Not found"))
                continue
            }
            $entry = $files[$path]
            $assetPath = Join-Path $root $entry[0]
            if (-not (Test-Path -LiteralPath $assetPath -PathType Leaf)) {
                Send-Response $stream 404 "text/plain; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes("Not found"))
                continue
            }
            $bytes = [IO.File]::ReadAllBytes($assetPath)
            Send-Response $stream 200 $entry[1] $bytes
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
