"""Build or verify a portable release from a clean Windows build and local prerequisites."""
import argparse
import hashlib
import json
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHA = 'e3be0545990c90995d7bf3a7af5d64af1f2e0fc1bbd9b79c27f7abc1e9676e50'
RUNTIME = 'v24.13.1'
SOURCE = 'https://nodejs.org/dist/' + RUNTIME + '/win-x64/node.exe'
HEADER = 'checksums/MANIFEST.json'


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def manifest(root):
    return [{'path': p.relative_to(root).as_posix(), 'size': p.stat().st_size, 'sha256': sha(p)}
            for p in sorted(root.rglob('*')) if p.is_file() and p != root / HEADER]


def verify(root):
    version = read(root / 'VERSION.json')
    meta = read(root / HEADER)
    if meta['files'] != manifest(root) or meta['version'] != version:
        raise ValueError('Manifest mismatch')
    required = ['Start Stacker.cmd', 'Stop Stacker.cmd', 'README_FIRST.txt', 'TEACHER_GUIDE_EN.html',
                'TEACHER_GUIDE_ZH.html', 'runtime/LICENSE', 'runtime/node.exe', 'app/index.html',
                'server/server.mjs', 'licenses/THIRD_PARTY_NOTICES.txt']
    for name in required:
        if not (root / name).stat().st_size:
            raise ValueError(name)
    if sha(root / 'runtime/node.exe') != SHA or version['version'] != read(ROOT / 'package.json')['version']:
        raise ValueError('Runtime or application version mismatch')
    print('Verified', len(meta['files']), 'files', version['version'], version['commit'])


def build(args):
    version = read(ROOT / 'VERSION.json')
    lock = read(ROOT / 'package-lock.json')
    if not version['version'] == read(ROOT / 'package.json')['version'] == lock['version'] == lock['packages']['']['version']:
        raise ValueError('Inconsistent version')
    version.update(runtime=RUNTIME, runtimeSource=SOURCE, runtimeSha256=SHA,
                   commit=subprocess.check_output(['git', '-c', 'safe.directory='+ROOT.as_posix(),
                                                    'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip())
    out = args.out.resolve()
    root = out / ('Stacker_Windows_' + version['version'])
    root.mkdir(parents=True)
    runtime = args.node or Path(shutil.which('node.exe'))
    if sha(runtime) != SHA or SHA+'  win-x64/node.exe' not in (args.inputs/'SHASUMS256.txt').read_text():
        raise ValueError('Expected official Windows x64 runtime')
    if 'Copyright Node.js contributors' not in (args.inputs/'LICENSE').read_text(encoding='utf-8'):
        raise ValueError('Missing Node license')
    (root/'runtime').mkdir()
    shutil.copyfile(runtime, root/'runtime/node.exe')
    shutil.copyfile(args.inputs/'LICENSE', root/'runtime/LICENSE')
    write(root/'VERSION.json', version)
    for script in ['Start Stacker.cmd', 'Stop Stacker.cmd']:
        (root/script).write_text((ROOT/'portable'/script).read_text(), encoding='utf-8', newline='\r\n')
    (root/'server').mkdir()
    shutil.copyfile(ROOT/'portable/server/server.mjs', root/'server/server.mjs')
    dist = args.dist or ROOT/'dist'
    if not any(version['version'].encode() in p.read_bytes() for p in (dist/'assets').glob('index-*.js')):
        raise ValueError('Rebuild the versioned client')
    for file in dist.rglob('*'):
        if not file.is_file():
            continue
        if file.suffix not in ('.html', '.js', '.svg', '.css', '.png', '.woff2', '.ico'):
            raise ValueError('Unexpected build artifact '+file.name)
        target = root/'app'/file.relative_to(dist)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, target)
    if not (root/'app/index.html').is_file():
        raise ValueError('Missing index')
    notices = ['Stacker third-party notices. Node.js and its component notices are in runtime/LICENSE.']
    for key, package in lock['packages'].items():
        if not key or (package.get('dev') and key != 'node_modules/tailwindcss'):
            continue
        folder = ROOT/key
        licenses = [p for p in folder.iterdir() if p.is_file() and any(
            name in p.name.lower() for name in ['license', 'notice', 'copying'])]
        if (folder/'licenses').exists():
            licenses.extend((folder/'licenses').glob('LICENSE*'))
        if not licenses:
            raise ValueError('Check license for '+key)
        notices.append(key.split('node_modules/')[-1]+' '+package['version'])
        notices.extend(p.read_text(encoding='utf-8') for p in sorted(licenses))
    (root/'licenses').mkdir()
    (root/'licenses/THIRD_PARTY_NOTICES.txt').write_text('\n\n'.join(notices), encoding='utf-8')
    if not args.stage:
        for name in ['README_FIRST.txt', 'TEACHER_GUIDE_EN.html', 'TEACHER_GUIDE_ZH.html']:
            shutil.copyfile(ROOT/'portable'/name, root/name)
        (root/'images').mkdir()
        for name in ['05_InClass_Assessment','07_Compare','10_Quick_Entry','14_Learning_Trends','18_Distribution']:
            shutil.copyfile(args.inputs/'guide-images'/(name+'.png'), root/'images'/(name+'.png'))
    write(root/HEADER, {'version': version, 'files': manifest(root)})
    if args.stage:
        print('Preview staging only', root)
        return
    verify(root)
    archive = out/(root.name+'.zip')
    with zipfile.ZipFile(archive, 'x', zipfile.ZIP_DEFLATED) as z:
        for p in sorted(root.rglob('*')):
            if p.is_file():
                z.write(p, p.relative_to(out).as_posix())
    target = out/(root.name+'_Verified')
    target.mkdir()
    with zipfile.ZipFile(archive) as z:
        if z.testzip() or len(z.namelist()) != len(manifest(root))+1:
            raise ValueError('Archive error')
        z.extractall(target)
    verify(target/root.name)
    if sha(target/root.name/HEADER) != sha(root/HEADER):
        raise ValueError('Extracted manifest changed')
    print(archive, archive.stat().st_size, sha(archive))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inputs', type=Path, default=ROOT/'.local/rc2')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--node', type=Path)
    parser.add_argument('--dist', type=Path)
    parser.add_argument('--stage', action='store_true', help='Stage a preview before capturing guide images')
    build(parser.parse_args())
