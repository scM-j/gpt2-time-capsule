#ifndef Root
#define Root "E:\GPT-2 Time Capsule\desktop-build"
#endif
#define Product "GPT-2 Time Capsule"
#define Exe "GPT-2 Time Capsule.exe"
[Setup]
AppId=GPT2TimeCapsule-Desktop-0C676BAA
AppName={#Product}
AppVersion=0.4.0
AppPublisher=Time Capsule
VersionInfoVersion=0.4.0.0
DefaultDirName={code:AppFolder}
DefaultGroupName={#Product}
DisableProgramGroupPage=yes
DisableDirPage=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
SetupIconFile=capsule.ico
UninstallDisplayIcon={app}\{#Exe}
OutputDir={#Root}\release
OutputBaseFilename=GPT-2-Time-Capsule-0.4.0-win-x64-Setup
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=no
SetupLogging=no
[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "chinesesimp"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
[Files]
Source: "{#Root}\Time Capsule\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\{#Product}"; Filename: "{app}\{#Exe}"; WorkingDir: "{app}"; AppUserModelID: "TimeCapsule.GPT2"
Name: "{userdesktop}\{#Product}"; Filename: "{app}\{#Exe}"; WorkingDir: "{app}"; AppUserModelID: "TimeCapsule.GPT2"; Tasks: desktopicon
[Run]
Filename: "{app}\{#Exe}"; Description: "{cm:LaunchProgram,{#Product}}"; Flags: nowait postinstall skipifsilent
[Code]
function AppFolder(Param: String): String;
begin
  if DirExists('E:\GPT-2 Time Capsule\models') then
    Result := 'E:\GPT-2 Time Capsule\Desktop'
  else
    Result := ExpandConstant('{localappdata}\Programs\GPT-2 Time Capsule');
end;
