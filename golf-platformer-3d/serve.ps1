param(
  [int]$Port = 8080
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Endpoint = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Loopback, $Port)
$Listener = New-Object System.Net.Sockets.TcpListener($Endpoint)
$Listener.Start()

Write-Host "Golf Explorer 3D disponible sur http://127.0.0.1:$Port/" -ForegroundColor Green
Write-Host "Appuyez sur Ctrl+C pour arreter le serveur." -ForegroundColor Gray

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png"  = "image/png"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Stream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $RequestLine = $Reader.ReadLine()
      if (-not [string]::IsNullOrEmpty($RequestLine)) {
        while (($HeaderLine = $Reader.ReadLine()) -ne "" -and $null -ne $HeaderLine) {}

        $Parts = $RequestLine.Split(" ")
        $RawPath = if ($Parts.Length -ge 2) { $Parts[1] } else { "/" }
        $CleanPath = ($RawPath.Split("?")[0]).TrimStart("/")
        if ([string]::IsNullOrWhiteSpace($CleanPath)) { $CleanPath = "index.html" }
        $CleanPath = $CleanPath -replace '\.\.', ''
        $FullPath = Join-Path $Root ($CleanPath -replace '/', '\')

        if (Test-Path $FullPath -PathType Leaf) {
          $Ext = [System.IO.Path]::GetExtension($FullPath).ToLower()
          $Mime = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
          $Body = [System.IO.File]::ReadAllBytes($FullPath)
          $Header = "HTTP/1.1 200 OK`r`nContent-Type: $Mime`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
          $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
          $Stream.Write($Body, 0, $Body.Length)
        } else {
          $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
          $Header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain`r`nContent-Length: $($NotFound.Length)`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
          $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
          $Stream.Write($NotFound, 0, $NotFound.Length)
        }
        $Stream.Flush()
      }
    } finally {
      $Client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
