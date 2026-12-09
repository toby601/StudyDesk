param([Parameter(Mandatory=$true)][string]$Work)
$ErrorActionPreference='Stop'
$Work=(Resolve-Path -LiteralPath $Work).Path
$v=(Get-Content -LiteralPath VERSION -Raw).Trim()
if ($v -notmatch '^\d+\.\d+\.\d+(?:-rc\.\d+)?$') {throw 'Invalid version'}
$zip=Join-Path $Work "StudyDesk-Windows-x64-$v.zip"
$out=Join-Path $Work "StudyDesk-Setup-x64-$v.exe"
$hash=(Get-FileHash -LiteralPath $zip).Hash.ToLowerInvariant()
if ((Get-Content -LiteralPath "$zip.sha256" -Raw).Split(' ')[0] -ne $hash) {throw 'ZIP checksum mismatch'}
$payload=Join-Path $Work 'Payload.cs'
python "$PSScriptRoot\setup_payload.py" $Work $v $hash
if($LASTEXITCODE){throw 'Cannot prepare uninstall manifest'}
$remove=Join-Path $Work 'Uninstall.exe'
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /win32icon:build\icon.ico /r:System.Windows.Forms.dll /r:Microsoft.CSharp.dll "/out:$remove" $payload "$PSScriptRoot\StudyDeskRemove.cs"
if($LASTEXITCODE){throw 'Uninstaller compiler failed'}
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /win32icon:build\icon.ico /r:System.IO.Compression.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll "/resource:$remove,Uninstall.exe" "/resource:$zip,StudyDesk.zip" "/out:$out" $payload "$PSScriptRoot\StudyDeskSetup.cs"
if($LASTEXITCODE){throw 'Compiler failed'}
[IO.File]::WriteAllText("$out.sha256", (Get-FileHash -LiteralPath $out).Hash.ToLowerInvariant()+'  '+[IO.Path]::GetFileName($out))
Get-Item -LiteralPath $out | Select-Object Name,Length

$manifest=[ordered]@{product='StudyDesk';platform='win32-x64';version=$v;sha256=(Get-FileHash -LiteralPath $out).Hash.ToLowerInvariant()}
[IO.File]::WriteAllText((Join-Path $Work 'StudyDesk-release.json'),($manifest|ConvertTo-Json))
