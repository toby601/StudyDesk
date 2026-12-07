from pathlib import Path
import hashlib, json, zipfile, sys
folder, version, digest = sys.argv[1:]
w = Path(folder)
entries=[]
with zipfile.ZipFile(w/f'StudyDesk-Windows-x64-{version}.zip') as z:
    for n in z.namelist():
        if not n.startswith('StudyDesk/'): continue
        rel=n[10:]
        if any(x in ('','.','..') for x in rel.split('/')) or any(x in rel for x in ':\\'): raise ValueError(n)
        entries.append(hashlib.sha256(z.read(n)).hexdigest().upper()+' '+rel.replace('/','\\'))
if not entries: raise ValueError('empty payload')
(w/'Payload.cs').write_text('static class Payload { public const string Version="'+version+'", Hash="'+digest+'";\n'
    r'public const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\StudyDesk-"+Version;'
    r'public const string TestKey=@"Software\StudyDesk-QA-Uninstall-'+digest[:16]+'";'
    ' public static readonly string[] Files=new string[]{'+','.join(map(json.dumps,entries))+'}; }','utf8')
