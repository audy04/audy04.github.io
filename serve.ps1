# =========================================================
#  Serveur local pour prévisualiser le portfolio
#  Utilisation : clic droit > "Exécuter avec PowerShell"
#  ou dans un terminal :  powershell -ExecutionPolicy Bypass -File serve.ps1
#  Puis ouvre http://localhost:8080  (Ctrl+C pour arrêter)
# =========================================================
param([int]$Port = 8080)

$root = (Resolve-Path $PSScriptRoot).Path.TrimEnd("\") + "\"   # le "\" final empêche d'accepter un dossier voisin (ex : PORTFOLIO-secret)
$mime = @{
  ".html" = "text/html; charset=utf-8"; ".css" = "text/css; charset=utf-8"; ".js" = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"; ".yml" = "text/yaml; charset=utf-8"; ".svg" = "image/svg+xml"
  ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"; ".gif" = "image/gif"; ".webp" = "image/webp"
  ".ico" = "image/x-icon"; ".pdf" = "application/pdf"; ".txt" = "text/plain; charset=utf-8"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Portfolio disponible sur http://localhost:$Port  (Ctrl+C pour arreter)" -ForegroundColor Green
Start-Process "http://localhost:$Port"

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart("/")
      if ($rel -eq "" -or $rel.EndsWith("/")) { $rel += "index.html" }
      $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
      # Sécurité : interdit de sortir du dossier du site
      if (-not $full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
        $res.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes("404 - introuvable")
      } else {
        $ext = [IO.Path]::GetExtension($full).ToLower()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
        $res.Headers.Add("Cache-Control", "no-cache")
        $res.Headers.Add("X-Content-Type-Options", "nosniff")
        $res.Headers.Add("X-Frame-Options", "DENY")
        $bytes = [IO.File]::ReadAllBytes($full)
      }
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      Write-Host "$($res.StatusCode) /$rel"
    } catch { $res.StatusCode = 500 } finally { $res.Close() }
  }
} finally { $listener.Stop() }
