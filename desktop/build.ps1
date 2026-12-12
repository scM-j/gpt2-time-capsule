param([string]$Base='E:\GPT-2 Time Capsule',[string]$Compiler='ISCC.exe')
$ErrorActionPreference='Stop'
$build="$Base\desktop-build"
$runtime="$build\Time Capsule\resources\runtime"
$env:TEMP=$env:TMP="$Base\tmp"
$py="$Base\venv\Scripts\python.exe"
if(!(Test-Path $py)){throw 'Prepare a clean Windows x64 Python 3.12 venv from windows-lock.txt first.'}
if(Test-Path "$build\Time Capsule"){throw 'Use an empty staging directory to avoid stale files.'}
New-Item -ItemType Directory -Force $runtime,$env:TEMP|Out-Null
Push-Location $build
try{
 & $py -B "$PSScriptRoot\fetch.py"
 if($LASTEXITCODE){throw 'Runtime verification failed'}
 robocopy "$build\python" $runtime /E /NFL /NDL /NJH /NJS /R:1 /W:1
 if($LASTEXITCODE -ge 8){throw 'Python runtime copy failed'}
 @("python312.zip",".","Lib\site-packages","..\app")|Set-Content "$runtime\python312._pth" -Encoding ascii
 robocopy "$Base\venv\Lib\site-packages" "$runtime\Lib\site-packages" /E /XD __pycache__ pip pip-25.0.1.dist-info /XF *.pyc /NFL /NDL /NJH /NJS /R:1 /W:1
 if($LASTEXITCODE -ge 8){throw 'Package copy failed'}
 & "$PSScriptRoot\stage.ps1" -Base $Base
 & $Compiler /Q "/DRoot=$build" "$PSScriptRoot\setup.iss"
 if($LASTEXITCODE){throw 'Inno Setup failed'}
 Get-FileHash "$build\release\*.exe" -Algorithm SHA256
} finally {Pop-Location}
