"""Match published fonts to their installed originals and collect license notices."""
from pathlib import Path
from struct import unpack_from
from hashlib import sha256
import json, re

def digest(p): return sha256(p.read_bytes()).hexdigest()

def font_notice(path):
    b = path.read_bytes()
    for i in range(unpack_from('>H',b,4)[0]):
        tag,_,pos,size = unpack_from('>4sIII',b,12+i*16)
        if tag != b'name': continue
        t = b[pos:pos+size]
        _,n,d = unpack_from('>HHH',t)
        for j in range(n):
            platform,_,_,key,length,off = unpack_from('>6H',t,6+j*12)
            if platform == 3 and key == 13:
                text = t[d+off:d+off+length].decode('utf-16-be')
                if 'SIL Open Font License' in text: return text
    raise ValueError(path)

def collect(stage):
    tree = Path('node_modules')
    originals = {}
    sections = ['StudyDesk | Font and PDF asset notices']
    for name in ['inter','newsreader']:
        root = tree/'@fontsource-variable'/name
        sections.append((root/'LICENSE').read_text('utf8'))
        for f in (root/'files').glob('*.woff2'): originals[digest(f)] = name
    for f in (tree/'katex/dist/fonts').glob('*.woff2'):
        originals[digest(f)] = f.stem
    fonts = sorted((stage/'out/renderer/assets').glob('*.woff*'))
    if not fonts: raise ValueError('No fonts found')
    for f in fonts:
        name = originals[digest(f)]
        sections.append(f.name+' | '+name)
        if name.startswith('KaTeX_'):
            sections.append(font_notice(tree/'katex/dist/fonts'/(name+'.ttf')))
    licenses = sorted((stage/'node_modules/pdfjs-dist').rglob('LICENSE*'))
    if not licenses: raise ValueError('PDF.js notices missing')
    for f in licenses:
        sections.extend([f.relative_to(stage).as_posix(),f.read_text('utf8')])
    notices = (stage/'out/THIRD_PARTY_LICENSES.txt').read_text('utf8')
    entries = set(re.findall(r'^  (\S+) (\S+) \(',notices,re.M))
    for f in (stage/'node_modules').rglob('package.json'):
        dep = json.loads(f.read_text('utf8'))
        if dep.get('version') and (dep['name'],dep['version']) not in entries:
            raise ValueError('Missing license: '+str(f))
    print(len(fonts),'fonts,',len(licenses),'PDF notices,',len(entries),'package versions')
    return '\n\n'.join(sections)+'\n'
