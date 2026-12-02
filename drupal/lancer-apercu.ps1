# Petit serveur local pour consulter les aperçus dans le navigateur.
# Lancement : double-clic sur lancer-apercu.cmd, dans le dossier drupal/ (ou clic droit > Exécuter avec PowerShell).
# Arrêt : fermer la fenêtre ou Ctrl+C.
$port = 8080
$racine = Split-Path -Parent $MyInvocation.MyCommand.Path
$types = @{
  '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'
  '.json'='application/json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'
  '.woff2'='font/woff2'; '.woff'='font/woff'; '.ico'='image/x-icon'; '.txt'='text/plain; charset=utf-8'
  '.twig'='text/plain; charset=utf-8'; '.yml'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8'
}
$ecoute = New-Object System.Net.HttpListener
$ecoute.Prefixes.Add("http://localhost:$port/")
try { $ecoute.Start() } catch { Write-Host "Le port $port est déjà utilisé. Le serveur tourne peut-être déjà : http://localhost:$port/apercu/index.html"; Read-Host 'Entrée pour fermer'; exit }
$adresse = "http://localhost:$port/apercu/index.html"
Write-Host "Aperçus disponibles sur $adresse"
Write-Host "Laisse cette fenêtre ouverte pendant la consultation. Ctrl+C pour arrêter."
Start-Process $adresse
while ($ecoute.IsListening) {
  $ctx = $ecoute.GetContext()
  $rep = $ctx.Response
  try {
    $chemin = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($chemin -eq '') { $rep.Redirect('/apercu/index.html'); $rep.Close(); continue }
    $fichier = [System.IO.Path]::GetFullPath((Join-Path $racine $chemin))
    if (-not $fichier.StartsWith($racine, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fichier -PathType Leaf)) {
      $rep.StatusCode = 404; $o = [Text.Encoding]::UTF8.GetBytes('Page introuvable'); $rep.OutputStream.Write($o, 0, $o.Length)
    } else {
      $ext = [System.IO.Path]::GetExtension($fichier).ToLower()
      $rep.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      $rep.AddHeader('Cache-Control', 'no-store')
      $o = [System.IO.File]::ReadAllBytes($fichier)
      $rep.ContentLength64 = $o.Length
      $rep.OutputStream.Write($o, 0, $o.Length)
    }
  } catch { } finally { $rep.Close() }
}
