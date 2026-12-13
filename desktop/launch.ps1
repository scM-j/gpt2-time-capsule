param([switch]$PrepareOnly)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Import-Module (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Utility\Microsoft.PowerShell.Utility.psd1')
Import-Module (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Archive\Microsoft.PowerShell.Archive.psd1')
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$appRoot = $PSScriptRoot
$runtime = Join-Path $appRoot 'runtime-0.4.1'
$cache = Join-Path $appRoot 'downloads'
$source = Join-Path $appRoot 'app'
$upstream = 'https://github.com/electron/electron/releases/download/v45.7.0'
$proxy = $env:HTTPS_PROXY
if (!$proxy) { $proxy = $env:HTTP_PROXY }

function Receive-File($Url,$Path) {
    $options = @{ Uri=$Url; OutFile=$Path; UseBasicParsing=$true; TimeoutSec=600 }
    if ($proxy) { $options.Proxy = $proxy }
    Invoke-WebRequest @options
}

function Get-PinnedFile($Url,$Name,$Hash) {
    $destination = Join-Path $cache $Name
    if ((Test-Path -LiteralPath $destination) -and (Get-FileHash $destination).Hash -eq $Hash) {
        return $destination
    }
    Write-Host "Downloading $Name"
    Receive-File $Url "$destination.part"
    if ((Get-FileHash "$destination.part").Hash -ne $Hash) { throw "Checksum mismatch for $Name." }
    Move-Item -LiteralPath "$destination.part" -Destination $destination -Force
    return $destination
}

function Install-VisualCppRuntime {
    $vc = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64' -ErrorAction SilentlyContinue
    if ($vc.Installed -eq 1 -and [version]($vc.Version.TrimStart('v')) -ge [version]'14.50') { return }
    $installer = Join-Path $cache 'vc_redist.x64.exe'
    Receive-File 'https://aka.ms/vc14/vc_redist.x64.exe' $installer
    $signature = Get-AuthenticodeSignature -LiteralPath $installer
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation(?:,|$)') {
        throw 'The Visual C++ Runtime installer did not have a valid Microsoft signature.'
    }
    $process = Start-Process -FilePath $installer -ArgumentList '/install','/norestart' -Wait -PassThru
    if ($process.ExitCode -eq 3010) { throw 'Restart Windows to finish installing the Visual C++ Runtime, then reopen Time Capsule.' }
    if ($process.ExitCode -notin 0,1638) { throw "Visual C++ Runtime installation returned $($process.ExitCode)." }
}

function Initialize-TimeCapsule {
    Write-Host 'First launch needs Internet access. Preparing the runtimes...'
    Install-VisualCppRuntime
    $electron = Get-PinnedFile "$upstream/electron-v45.7.0-win32-x64.zip" 'electron.zip' '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82'
    $ffmpeg = Get-PinnedFile "$upstream/ffmpeg-v45.7.0-win32-x64.zip" 'electron-ffmpeg.zip' '8f978142f682b048c9b592d44d21d460fd82fdd8b67de5601dd9f69e4a9ae67f'
    $python = Get-PinnedFile 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip' 'python.zip' '4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3'
    $pip = Get-PinnedFile 'https://files.pythonhosted.org/packages/c9/bc/b7db44f5f39f9d0494071bddae6880eb645970366d0a200022a1a93d57f5/pip-25.0.1-py3-none-any.whl' 'pip-25.0.1-py3-none-any.whl' 'c46efd13b6aa8279f33f2864459c8ce587ea6a1a59ee20de055868d8f7688f7f'
    $stage = Join-Path $appRoot ('runtime-stage-' + [Guid]::NewGuid().ToString('N'))
    try {
        New-Item -ItemType Directory -Path $stage | Out-Null
        Expand-Archive -LiteralPath $electron -DestinationPath "$stage\electron"
        Expand-Archive -LiteralPath $ffmpeg -DestinationPath "$stage\electron" -Force
        Expand-Archive -LiteralPath $python -DestinationPath "$stage\python"
        $site = Join-Path $stage 'python\Lib\site-packages'
        New-Item -ItemType Directory -Path $site -Force | Out-Null
        [IO.File]::WriteAllLines("$stage\python\python312._pth",@('python312.zip','.','Lib\site-packages',$source))
        $env:TEMP = $env:TMP = $cache
        $env:PIP_CONFIG_FILE = 'NUL'
        $pipArgs = @('--isolated','--disable-pip-version-check','--cache-dir',(Join-Path $cache 'pip-cache'))

        & "$stage\python\python.exe" -B "$appRoot\run-pip.py" $pip @pipArgs install --index-url 'https://pypi.org/simple' --no-deps --require-hashes --only-binary ':all:' --target $site -r "$appRoot\windows-lock-hashed.txt"
        if ($LASTEXITCODE) { throw 'Python dependency installation failed.' }
        & "$stage\python\python.exe" -B -c 'import torch; assert torch.version.cuda is None; from transformers import GPT2LMHeadModel'
        if ($LASTEXITCODE) { throw 'Python runtime self-check failed.' }
        New-Item -ItemType File -Path "$stage\ready" | Out-Null
        Move-Item -LiteralPath $stage -Destination $runtime
    } finally {
        if ((Split-Path -Parent $stage) -eq $appRoot -and (Split-Path -Leaf $stage) -match '^runtime-stage-[0-9a-f]{32}$' -and (Test-Path -LiteralPath $stage)) {
            Remove-Item -LiteralPath $stage -Recurse -Force
        }
    }
}

try {
    if (!(Test-Path -LiteralPath "$runtime\ready")) {
        New-Item -ItemType Directory -Force $cache | Out-Null
        $setupLock = [IO.File]::Open((Join-Path $cache 'setup.lock'),'OpenOrCreate','ReadWrite','None')
        try {
            if (!(Test-Path -LiteralPath "$runtime\ready")) { Initialize-TimeCapsule }
        } finally { $setupLock.Dispose() }
    }
    if (!$PrepareOnly) {
        $env:CAPSULE_PYTHON = Join-Path $runtime 'python\python.exe'
        Start-Process -FilePath "$runtime\electron\electron.exe" -ArgumentList ('"'+$source+'"') -WorkingDirectory $source
    }
} catch {
    Write-Host "Time Capsule setup failed. $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Fix the network or runtime issue, then reopen the shortcut. Verified downloads are reused.'
    if (!$PrepareOnly) { Read-Host 'Press Enter to close' | Out-Null }
    exit 1
}
