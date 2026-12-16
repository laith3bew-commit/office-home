# Neue Version veröffentlichen: Version in package.json erhöhen, dann  .\release.ps1  ausführen.
# Baut die Setup.exe, erzeugt latest.yml und lädt alles als GitHub-Release hoch; die iPhone-Web-App geht auf GitHub Pages.
# Installierte Programme finden das Update danach von selbst.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$repo = 'laith3bew-commit/office-home'
$exe = "OfficeHome-Setup-$version.exe"

npx electron-builder --win nsis --publish never
# Android-App mit derselben Version (die App findet das Update über die GitHub-Releases)
& .\mobil\bauen.ps1
Set-Location $PSScriptRoot
if (-not (Test-Path "dist\HomeOffice-Android-$version.apk")) { throw "Android-App wurde nicht gebaut." }
if (-not (Test-Path "dist\$exe")) { throw "dist\$exe wurde nicht gebaut." }

$bytes = [IO.File]::ReadAllBytes((Resolve-Path "dist\$exe"))
$sha = [Convert]::ToBase64String([System.Security.Cryptography.SHA512]::Create().ComputeHash($bytes))
$date = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
$yml = "version: $version`nfiles:`n  - url: $exe`n    sha512: $sha`n    size: $($bytes.Length)`npath: $exe`nsha512: $sha`nreleaseDate: '$date'`n"
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'dist\latest.yml'), $yml)

gh release create "v$version" "dist\$exe" "dist\$exe.blockmap" "dist\latest.yml" "dist\HomeOffice-Android-$version.apk" -R $repo --title "Office Home $version" --notes "Office Home $version"
Write-Host "Veröffentlicht: https://github.com/$repo/releases/tag/v$version"

# iPhone/iPad-Web-App (2.25): mobil/iphone (von mobil/bauen.ps1 frisch erzeugt) auf den Zweig gh-pages → GitHub Pages
if (-not (Test-Path 'mobil\iphone\index.html')) { throw "Web-App mobil\iphone fehlt." }
$pages = Join-Path $env:TEMP "oh-pages-$version"
if (Test-Path $pages) { Remove-Item -Recurse -Force $pages }
Copy-Item -Recurse 'mobil\iphone' $pages
$ursprung = (git remote get-url origin)
Push-Location $pages
git init -q -b gh-pages
git add -A
git -c user.name="laith3bew-commit" -c user.email="laith3bew-commit@users.noreply.github.com" commit -q -m "Web-App $version"
git push -q -f $ursprung gh-pages
Pop-Location
Remove-Item -Recurse -Force $pages
$an = $true; try { gh api "repos/$repo/pages" --silent 2>$null; if ($LASTEXITCODE -ne 0) { $an = $false } } catch { $an = $false }
if (-not $an) { gh api -X POST "repos/$repo/pages" -f "source[branch]=gh-pages" -f "source[path]=/" --silent }
Write-Host "Web-App: https://laith3bew-commit.github.io/office-home/"

