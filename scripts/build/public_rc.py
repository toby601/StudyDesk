from pathlib import Path
import sys, hashlib, zipfile, re, json
w, helper = map(lambda x: Path(x).resolve(), sys.argv[1:])
runtime = Path('node_modules/electron/dist')
version = Path('VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+\.\d+(?:-rc\.\d+)?', version): raise ValueError('Invalid version')
out = w/f'StudyDesk-Windows-x64-{version}.zip'
src = w/'StudyDesk-source.zip'
def sha(p): return hashlib.file_digest(p.open('rb'),'sha256').hexdigest()
def archive(p): return zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=3)
def files(root):
    for f in root.rglob('*'):
        if f.is_file() and not set(f.parts).intersection({'.git','__pycache__','linked-deps'}): yield f
def check(f):
    if f.is_symlink() or f.name.lower() in {'auth.json','cookies','settings.json.bak','credentials.json','.env','local state'} or f.suffix.lower() in {'.sqlite','.db','.key','.pfx','.log','.pem'} or f.name.startswith('.env.'):
        raise ValueError(str(f))
    if sha(f) in ['98b47f198200fb994a1ed457b3f61f4a7b82b1fc296972c23f434d02c329c1cb', '48238de11d8b8a16578759a47923eed24149fad9abe7f5a59f8cccb08eda8c23']: return  # audited synthetic redaction tests
    if re.search(rb'(?i)(?:[a-z]:[/\\]+users[/\\]+[^/\\\s"]+[/\\]+(?:documents|appdata)[/\\]+|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----|sk-(?:proj-)?[a-zA-Z0-9_-]{42,})', f.read_bytes()):
        raise ValueError(str(f))
# Only package the reviewed, reproducible Windows helper.
if sha(helper) != 'cd8fa45489434891c7f53e7019367a0cad4cf8f51b729c547877704b392c96d8':
    raise ValueError('Re-audit native helper before changing the approved digest')
for f in files(w/'package'):
    check(f)
    rel=f.relative_to(w/'package').as_posix().lower()
    if not rel.startswith('resources/demo-course/packs/exam-2-math112/') and set(rel.split('/')) & {'studydata','packs','assistant','cookies','history','qa-profile','draftattachments'}:
        raise ValueError(rel)
from desktop_notices import collect
assets = collect(w/'package')
with archive(src) as z:
    z.write('out/THIRD_PARTY_LICENSES.txt','THIRD_PARTY_LICENSES.txt')
    z.writestr('ASSET_LICENSES.txt',assets)
    z.write('release-public.pem','release-public.pem')
    for name in ('LICENSE','LICENSES.chromium.html'):
        z.write(runtime/name,'electron-notices/'+name)
    for folder in 'src scripts native build resources server tests docs examples'.split():
        for f in files(Path(folder)):
            if f.as_posix().startswith(('docs/media/','docs/app-store/')) or 'node_modules' in f.parts or f.suffix=='.exe': continue
            check(f)
            z.write(f,f.as_posix())
    for f in Path('.').iterdir():
        if f.is_file() and (f.suffix in {'.md','.ts','.json','.yml'} or f.name in {'VERSION','.npmrc','StudyDesk-Guide.txt'}):
            check(f)
            z.write(f,f.name)
    deps=w/'package/node_modules'
    for f in files(deps): z.write(f,'vendor/'+f.relative_to(deps).as_posix())
with zipfile.ZipFile(src) as z:
    notices=z.read('THIRD_PARTY_LICENSES.txt').decode('utf8')
    for holder in ['Fedor Indutny','Julian Gruber','Vladimir Krivosheev','Sebastian Mayr']:
        assert holder in notices
    assert not z.testzip() and 'src/main/index.ts' in z.namelist()
with archive(out) as z:
    for name in 'chrome_100_percent.pak chrome_200_percent.pak d3dcompiler_47.dll dxcompiler.dll dxil.dll ffmpeg.dll icudtl.dat LICENSE LICENSES.chromium.html resources.pak snapshot_blob.bin v8_context_snapshot.bin version vk_swiftshader_icd.json vk_swiftshader.dll vulkan-1.dll'.split():
        z.write(runtime/name,'StudyDesk/'+name)
    for f in (runtime/'locales').glob('*.pak'): z.write(f,'StudyDesk/locales/'+f.name)
    z.write(w/'StudyDesk.exe','StudyDesk/StudyDesk.exe')
    r='StudyDesk/resources/'
    z.writestr(r+'ASSET_LICENSES.txt',assets)
    z.write(helper,r+'bin/aula-tsnet.exe')
    for f in map(Path,['LICENSE.md','NOTICE.md','THIRD_PARTY_NOTICES.md','out/THIRD_PARTY_LICENSES.txt','native/tsnet/THIRD_PARTY_GO.txt','StudyDesk-Guide.txt',src]):
        z.write(f,r+f.name)
    z.write('StudyDesk-Guide.txt','开始使用.txt')
    z.write(w/'public.asar',r+'app.asar')
    u=w/'public.asar.unpacked'
    for f in files(u):
        check(f)
        z.write(f,r+'app.asar.unpacked/'+f.relative_to(u).as_posix())
dest=w/'verified'
if dest.exists() and any(dest.iterdir()): raise RuntimeError('Use empty verification directory')
with zipfile.ZipFile(out) as z:
    assert not z.testzip()
    assert not any(set(n.removeprefix('StudyDesk/resources/app.asar.unpacked/resources/demo-course/Packs/exam-2-math112/').lower().split('/')) & {'studydata','auth.json','.env','qa-profile','packs','cookies','history'} for n in z.namelist())
    z.extractall(dest)
    count=len(z.namelist())
assert sha(dest/r/'app.asar')==sha(w/'public.asar')
assert sha(dest/r/src.name)==sha(src)
assert sha(dest/r/'bin/aula-tsnet.exe')==sha(helper)
assert sha(dest/r/'THIRD_PARTY_GO.txt')==sha(Path('native/tsnet/THIRD_PARTY_GO.txt'))
digest=sha(out)
(w/(out.name+'.sha256')).write_text(digest+'  '+out.name+'\n')

def compact_preview_staging(work):
    """Keep launch files untouched. Compact only matching preview staging copies."""
    import os
    import subprocess
    if sys.platform != 'win32' or not work.name.endswith('-preview'):
        return
    tool = Path(os.environ['SystemRoot']) / 'System32' / 'compact.exe'
    for name, relative in [('StudyDesk.exe', 'StudyDesk.exe'),
                           ('public.asar', 'resources/app.asar')]:
        staging = work / name
        live = work / 'verified' / 'StudyDesk' / relative
        try:
            info = staging.lstat()
            if info.st_nlink != 1 or info.st_file_attributes & 0x400 or not staging.is_file():
                continue
            if not live.resolve().is_relative_to(work) or not live.is_file():
                continue
            before = sha(staging)
            if before != sha(live):
                continue
            result = subprocess.run([str(tool), '/C', '/EXE:LZX', '/Q', str(staging)],
                                    capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW)
        except OSError as exc:
            print(f'Skipped preview compression for {name}: {exc}', file=sys.stderr)
            continue
        if sha(staging) != before:
            raise RuntimeError(f'Preview staging checksum changed: {name}')
        if result.returncode:
            print(f'Skipped preview compression for {name}', file=sys.stderr)

compact_preview_staging(w)

print(json.dumps(dict(files=count,archive=digest,helper=sha(helper),source=sha(src),asar=sha(w/'public.asar')),indent=2))
