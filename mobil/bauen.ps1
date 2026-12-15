# Baut die Android-App (Test-APK) aus der aktuellen Oberfläche des Desktop-Programms.
# Ergebnis: ..\dist\HomeOffice-Android-<Version>.apk (signiert mit dem Schlüssel aus %USERPROFILE%\.officehome-lizenz)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path "$env:USERPROFILE\.officehome-lizenz\android-signatur.properties")) { throw 'Signierschlüssel fehlt (%USERPROFILE%\.officehome-lizenz\android-signatur.properties).' }
Push-Location $PSScriptRoot
try {
node vorbereiten.js
npx cap sync android
Push-Location android
.\gradlew.bat assembleRelease --no-daemon -q
Pop-Location
$v = (Get-Content ..\package.json -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force ..\dist | Out-Null
Copy-Item android\app\build\outputs\apk\release\app-release.apk "..\dist\HomeOffice-Android-$v.apk" -Force
Write-Host "Fertig: dist\HomeOffice-Android-$v.apk"
} finally { Pop-Location }
