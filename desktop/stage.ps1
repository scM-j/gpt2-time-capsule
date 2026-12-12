param([string]$Base="E:\GPT-2 Time Capsule")
$ErrorActionPreference="Stop"
$build="$Base\desktop-build"
$stage="$build\Time Capsule"
$dest="$stage\resources\app"
$root=Split-Path $PSScriptRoot
New-Item -ItemType Directory -Force $dest|Out-Null
if(!(Test-Path "$stage\GPT-2 Time Capsule.exe")){
 robocopy "$build\electron" $stage /E /XF default_app.asar /NFL /NDL /NJH /NJS /R:1 /W:1
 if($LASTEXITCODE -ge 8){throw 'Electron copy failed'}
 Rename-Item -LiteralPath "$stage\electron.exe" -NewName 'GPT-2 Time Capsule.exe'
}
& "$PSScriptRoot\icon.ps1"
foreach($file in 'package.json','main.cjs','capsule.ico'){Copy-Item "$PSScriptRoot\$file" $dest -Force}
foreach($file in 'app.js','chat.js','playground.js','library.js','registry.json','ui.css','index.html','server.py','models.py','engine.py','conversation.py'){Copy-Item "$root\$file" $dest -Force}
& "$build\rcedit.exe" "$stage\GPT-2 Time Capsule.exe" --set-icon "$dest\capsule.ico" --set-version-string ProductName 'GPT-2 Time Capsule' --set-version-string FileDescription 'GPT-2 Time Capsule' --set-version-string CompanyName 'Time Capsule' --set-version-string OriginalFilename 'GPT-2 Time Capsule.exe' --set-version-string InternalName 'GPT-2 Time Capsule' --set-file-version 0.4.0 --set-product-version 0.4.0
if($LASTEXITCODE){throw "Resource update failed"}
Get-Item "$stage\GPT-2 Time Capsule.exe"|Select-Object FullName,Length
