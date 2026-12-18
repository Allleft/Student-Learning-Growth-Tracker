"""Create and recheck the RC.2 dual-architecture Mac ZIP using only the standard library."""
import argparse
import hashlib
import json
import stat
import struct
import subprocess
import tarfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = '1.0.0-rc.2'
NAME = 'Stacker_macOS_' + VERSION
WINDOWS = 'Stacker_Windows_' + VERSION
BASE = '26b8d3777bbcc5832577b34a116bcc76c92ab09a'
WIN_SHA = '1e4ff3a8bc15621cd971b7b560aa5784b7254fca4a563d2b7b57a50f127a9eae'
NODE = 'v24.13.1'
SOURCE = 'https://nodejs.org/dist/' + NODE + '/'
PINS = {
    'arm64': '8c039d59f2fec6195e4281ad5b0d02b9a940897b4df7b849c6fb48be6787bba6',
    'x64': '527f0578d9812e7dfa225121bda0b1546a6a0e4b5f556295fc8299c272de5fbf',
}
MANIFEST = 'checksums/MANIFEST.json'
COMMANDS = {'Start Stacker.command', 'Stop Stacker.command'}
EXEC = COMMANDS | {'runtime/darwin-' + cpu + '/bin/node' for cpu in PINS}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, indent=2, ensure_ascii=False) + '\n').encode()


def macho(data, cpu):
    magic, arch, _, kind, count = struct.unpack_from('<5I', data)
    require(magic == 0xfeedfacf and kind == 2, 'Expected Mach-O 64 executable')
    require(arch == {'arm64': 0x100000c, 'x64': 0x1000007}[cpu], 'Wrong CPU')
    offset = 32
    minimum = signature = None
    for _ in range(count):
        command, length = struct.unpack_from('<II', data, offset)
        require(8 <= length <= len(data) - offset, 'Invalid load command')
        if command == 0x32:
            platform, minimum = struct.unpack_from('<II', data, offset + 8)
            require(platform == 1, 'Expected macOS')
        if command == 0x1d:
            start, size = struct.unpack_from('<II', data, offset + 8)
            require(size and start + size <= len(data), 'Bad signature range')
            signature = size
        offset += length
    require(minimum == 0xd0500 and signature, 'Unexpected target or missing signature')
    return dict(machine='arm64' if cpu == 'arm64' else 'x86_64', minimum='13.5',
                signatureBytes=signature, executableSha256=sha(data))


def runtimes(folder, files):
    sums = (folder / 'SHASUMS256.txt').read_text().splitlines()
    checks = {}
    for cpu, expected in PINS.items():
        stem = 'node-' + NODE + '-darwin-' + cpu
        name = stem + '.tar.gz'
        archive = folder / name
        require(expected + '  ' + name in sums and sha(archive.read_bytes()) == expected, name)
        with tarfile.open(archive) as tar:
            node = tar.extractfile(stem + '/bin/node').read()
            license_data = tar.extractfile(stem + '/LICENSE').read()
        require(b'Copyright Node.js contributors' in license_data, 'Missing Node license')
        require(files.setdefault('runtime/LICENSE', license_data) == license_data, 'Licenses differ')
        files['runtime/darwin-' + cpu + '/bin/node'] = node
        checks[cpu] = dict(source=SOURCE + name, archiveSha256=expected, **macho(node, cpu))
    return checks


def from_windows(path, files):
    require(sha(path.read_bytes()) == WIN_SHA, 'Expected accepted Windows RC.2 ZIP')
    with zipfile.ZipFile(path) as z:
        meta = json.loads(z.read(WINDOWS + '/' + MANIFEST))
        require(meta['version']['commit'] == BASE and meta['version']['schema'] == 4, 'Baseline mismatch')
        for row in meta['files']:
            name = row['path']
            if name.startswith(('app/', 'images/')) or name == 'licenses/THIRD_PARTY_NOTICES.txt':
                data = z.read(WINDOWS + '/' + name)
                require(sha(data) == row['sha256'] and len(data) == row['size'], name)
                files[name] = data


def verify(archive, dest, files):
    dest.mkdir(parents=True, exist_ok=False)
    prefix = NAME + '/'
    with zipfile.ZipFile(archive) as z:
        expected = {prefix + n for n in files}
        require(z.testzip() is None and len(z.infolist()) == len(expected)
                and set(z.namelist()) == expected, 'ZIP file list or CRC mismatch')
        for item in z.infolist():
            name = item.filename[len(prefix):]
            require('\\' not in name and dest.resolve() in (dest / item.filename).resolve().parents, name)
            mode = item.external_attr >> 16
            require(item.create_system == 3 and stat.S_ISREG(mode), 'Expected Unix file')
            require(stat.S_IMODE(mode) == (0o755 if name in EXEC else 0o644), name)
            path = Path(z.extract(item, dest))
            path.chmod(stat.S_IMODE(mode))
            require(path.stat().st_size == len(files[name]) and
                    sha(path.read_bytes()) == sha(files[name]), 'Changed on extraction ' + name)
    print('CRC, Unix modes, extracted sizes and SHA256 OK', len(files), flush=True)


def build(args):
    files = {}
    checks = runtimes(args.inputs, files)
    version = json.loads((ROOT / 'VERSION.json').read_text())
    require(version['version'] == VERSION and version['schema'] == 4, 'Unexpected version')
    head = subprocess.check_output(['git', '-c', 'safe.directory=' + ROOT.as_posix(),
                                    'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    version.update(platform='darwin-arm64+x64', runtime=NODE, runtimes=checks, commit=head,
                   applicationCommit=BASE, checksumSource=SOURCE + 'SHASUMS256.txt')
    if args.runner_dist:
        # Hosted runners cannot access the teacher archive. Never distribute this test build.
        require(args.out.resolve().is_relative_to(ROOT / '.local'), 'Runner build must stay local')
        version.update(validationOnly=True)
        for path in args.runner_dist.rglob('*'):
            if path.is_file():
                files['app/' + path.relative_to(args.runner_dist).as_posix()] = path.read_bytes()
    else:
        from_windows(args.windows, files)
        for name in ['README_FIRST.txt', 'TEACHER_GUIDE_EN.html', 'TEACHER_GUIDE_ZH.html']:
            files[name] = (ROOT / 'portable/macos' / name).read_bytes()
    for name in COMMANDS | {'server/launch.sh'}:
        data = (ROOT / 'portable/macos' / name).read_bytes()
        require(data.startswith(b'#!/bin/sh\n') and b'\r' not in data, name)
        files[name] = data
    files['server/server.mjs'] = (ROOT / 'portable/server/server.mjs').read_bytes()
    files['VERSION.json'] = encode(version)
    rows = [dict(path=n, size=len(b), sha256=sha(b), mode='0755' if n in EXEC else '0644')
            for n, b in sorted(files.items())]
    files[MANIFEST] = encode(dict(version=version, files=rows))
    args.out.mkdir(parents=True, exist_ok=True)
    archive = args.out / (NAME + '.zip')
    dest = args.out / (NAME + '_Verified')
    require(not dest.exists(), 'Choose a new output directory')
    with zipfile.ZipFile(archive, 'x') as z:
        for name, data in sorted(files.items()):
            item = zipfile.ZipInfo(NAME + '/' + name, (2026, 12, 18, 0, 0, 0))
            item.create_system = 3
            item.external_attr = (stat.S_IFREG | (0o755 if name in EXEC else 0o644)) << 16
            z.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED)
    verify(archive, dest, files)
    print(json.dumps(dict(commit=head, runtimes=checks, zip=archive.name,
                          size=archive.stat().st_size, sha256=sha(archive.read_bytes()))))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inputs', type=Path, default=ROOT / '.local/mac/inputs')
    parser.add_argument('--windows', type=Path, default=ROOT.parent / (WINDOWS + '.zip'))
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--runner-dist', type=Path, help='CI only, omit guides and use a local build')
    build(parser.parse_args())
