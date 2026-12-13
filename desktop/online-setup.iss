#ifndef Payload
#error Define Payload as the absolute path to the application-only staging directory.
#endif
#ifndef Output
#error Define Output as the absolute path to the release directory.
#endif
[Setup]
AppId=GPT2TimeCapsule-Online-0C676BAA
AppName=GPT-2 Time Capsule
AppVersion=0.4.1
AppPublisher=Time Capsule
VersionInfoVersion=0.4.1.0
DefaultDirName={localappdata}\Programs\GPT-2 Time Capsule
DefaultGroupName=GPT-2 Time Capsule
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
WizardStyle=modern
SetupIconFile=capsule.ico
UninstallDisplayIcon={app}\app\capsule.ico
OutputDir={#Output}
OutputBaseFilename=GPT-2-Time-Capsule-0.4.1-win-x64-Online-Setup
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=no

[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\GPT-2 Time Capsule"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\launch.ps1"""; WorkingDir: "{app}"; IconFilename: "{app}\app\capsule.ico"; AppUserModelID: "TimeCapsule.GPT2"

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\launch.ps1"""; Description: "Launch GPT-2 Time Capsule and download the runtimes"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent unchecked

[UninstallDelete]
Type: filesandordirs; Name: "{app}\runtime-0.4.1"
Type: filesandordirs; Name: "{app}\downloads"
