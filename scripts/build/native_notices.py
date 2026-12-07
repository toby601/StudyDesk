"""Collect module-level notices for the Windows network helper."""
from pathlib import Path
import subprocess, os
root = Path(__file__).resolve().parents[2] / 'native/tsnet'
def go(*args):
    return subprocess.check_output(['go',*args], cwd=root, text=True, encoding='utf8',
        env={**os.environ,'GOOS':'windows','GOARCH':'amd64','CGO_ENABLED':'0'}).strip()
modules = set(go('list','-mod=readonly','-deps','-f','{{if .Module}}{{.Module.Path}}|{{.Module.Version}}|{{.Module.Dir}}{{end}}','.').splitlines())
parts = ['StudyDesk | Windows amd64 | aula-tsnet.exe',go('version'),(Path(go('env','GOROOT'))/'LICENSE').read_text('utf8')]
count = 0
for row in sorted(modules):
    if not row or row.startswith('aula/tsnet|'): continue
    name, version, folder = row.split('|')
    files = sorted(p for p in Path(folder).iterdir() if p.is_file() and p.name.upper().split('.')[0] in {'LICENSE','COPYING','NOTICE','PATENTS','COPYRIGHT','AUTHORS'})
    if not any(f.name.upper().split('.')[0] in {'LICENSE','COPYING'} for f in files): raise ValueError(name)
    parts.append('=== '+name+' '+version+' ===')
    count += 1
    for f in files: parts.extend([f.name,f.read_text('utf8')])
(root/'THIRD_PARTY_GO.txt').write_text('\n\n'.join(parts)+'\n','utf8')
print(count,'module notices and Go runtime')
