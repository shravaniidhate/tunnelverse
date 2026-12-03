param(
  [int]$Port = 4173,
  [switch]$EnableDiskSave = $true
)

$ErrorActionPreference = "Stop"
$root = (Get-Location).Path
$utf8 = New-Object System.Text.UTF8Encoding($false)

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".webm" = "video/webm"
  ".vtt"  = "text/vtt; charset=utf-8"
  ".glb"  = "model/gltf-binary"
  ".wasm" = "application/wasm"
  ".md"   = "text/markdown; charset=utf-8"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()

Write-Host "TunnelVerse editable server running at http://localhost:$Port/"
Write-Host "Press Ctrl+C to stop."

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
      $reqPath = $ctx.Request.Url.AbsolutePath

      if ($EnableDiskSave -and $ctx.Request.HttpMethod -eq "POST" -and $reqPath -eq "/__dev/save") {
        $name = $ctx.Request.QueryString["name"]
        if ($name -match '^(paths|modules|assessments|scenarios|models|i18n|demo|gamification|approvals|photos)$') {
          $sr = New-Object System.IO.StreamReader($ctx.Request.InputStream, $utf8)
          $body = $sr.ReadToEnd()
          $targetFile = Join-Path $root "data\$name.json"
          [System.IO.File]::WriteAllText($targetFile, $body, $utf8)
          $ok = $utf8.GetBytes('{"saved":true}')
          $ctx.Response.ContentType = "application/json; charset=utf-8"
          $ctx.Response.ContentLength64 = $ok.Length
          $ctx.Response.OutputStream.Write($ok, 0, $ok.Length)
        } else {
          $ctx.Response.StatusCode = 400
        }
        continue
      }

      $relPath = $reqPath.TrimStart('/') -replace '/', '\'
      $candidate = if ([string]::IsNullOrEmpty($relPath)) { Join-Path $root "index.html" } else { Join-Path $root $relPath }
      $fullCandidate = [System.IO.Path]::GetFullPath($candidate)

      # Prevent directory traversal outside workspace root
      if (-not $fullCandidate.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $ctx.Response.StatusCode = 403
        continue
      }

      $fileToServe = $null
      if ([System.IO.File]::Exists($fullCandidate)) {
        $fileToServe = $fullCandidate
      } elseif (-not [System.IO.Path]::HasExtension($reqPath)) {
        # SPA history routing fallback to index.html
        $fileToServe = Join-Path $root "index.html"
      }

      if ($fileToServe) {
        $ext = [System.IO.Path]::GetExtension($fileToServe).ToLowerInvariant()
        $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
        $ctx.Response.Headers.Add("Cache-Control", "no-store")
        $bytes = [System.IO.File]::ReadAllBytes($fileToServe)
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $ctx.Response.StatusCode = 404
        $notFound = $utf8.GetBytes("Not found")
        $ctx.Response.ContentLength64 = $notFound.Length
        $ctx.Response.OutputStream.Write($notFound, 0, $notFound.Length)
      }
    } finally {
      $ctx.Response.Close()
    }
  }
} finally {
  $listener.Stop()
}
