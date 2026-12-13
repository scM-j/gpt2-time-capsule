param(
    [Parameter(Mandatory=$true)][string]$BuildDirectory,
    [Parameter(Mandatory=$true)][string]$Compiler
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot
$build = [IO.Path]::GetFullPath($BuildDirectory)
$payload = Join-Path $build 'payload'
$output = Join-Path $build 'release'
if (Test-Path -LiteralPath $payload) { throw 'Use a new build directory for each installer.' }
$app = New-Item -ItemType Directory -Path "$payload\app" -Force
New-Item -ItemType Directory -Path $output -Force | Out-Null

foreach ($name in 'launch.ps1','run-pip.py','windows-lock-hashed.txt') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $payload
}
foreach ($name in 'package.json','main.cjs','capsule.ico') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $app.FullName
}
foreach ($name in 'app.js','chat.js','playground.js','library.js','registry.json','ui.css','index.html','server.py','models.py','engine.py','conversation.py','LICENSE','THIRD-PARTY.md') {
    Copy-Item -LiteralPath (Join-Path $project $name) -Destination $app.FullName
}
Copy-Item -LiteralPath "$project\WINDOWS-ONLINE.md" -Destination $payload
& $Compiler '/Q' "/DPayload=$payload" "/DOutput=$output" "$PSScriptRoot\online-setup.iss"
if ($LASTEXITCODE) { throw "Inno Setup returned $LASTEXITCODE." }
$installer = Get-Item -LiteralPath "$output\GPT-2-Time-Capsule-0.4.1-win-x64-Online-Setup.exe"
$hash = (Get-FileHash -LiteralPath $installer.FullName).Hash.ToLowerInvariant()
"$hash  $($installer.Name)" | Set-Content -Encoding Ascii "$output\SHA256SUMS.txt"
$installer
