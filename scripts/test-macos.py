"""Exercise an isolated CI build on a native Mac using the shipped shell entry points."""
import hashlib
import json
import os
import platform
import socket
import subprocess
import sys
import urllib.request
from pathlib import Path

assert sys.platform == 'darwin' and os.environ.get('GITHUB_ACTIONS') == 'true'
archive = Path(sys.argv[1]).resolve()
target = archive.parent / '教师 使用测试'
subprocess.run(['ditto', '-x', '-k', archive, target], check=True)
root = target / archive.stem
version = json.loads((root / 'VERSION.json').read_text())
assert version['validationOnly']
arch = 'arm64' if platform.machine() == 'arm64' else 'x64'
print('Native macOS', platform.mac_ver(), arch)
for cpu in ('arm64', 'x64'):
    binary = root / 'runtime' / ('darwin-' + cpu) / 'bin/node'
    assert binary.stat().st_mode & 0o777 == 0o755
    subprocess.run(['file', binary], check=True)
    subprocess.run(['codesign', '--verify', '--strict', '--verbose=2', binary], check=True)
    subprocess.run(['codesign', '-dv', '--verbose=2', binary], check=True)
    if cpu == arch:
        node = binary
        assert subprocess.check_output([binary, '-p', 'process.arch'], text=True).strip() == cpu
for path in [*root.glob('*.command'), root / 'server/launch.sh']:
    if path.suffix == '.command':
        assert path.stat().st_mode & 0o777 == 0o755
    subprocess.run(['/bin/sh', '-n', path], check=True)


def run(action='Start', success=True, browser=False):
    env = dict(os.environ)
    if not browser:
        env['STACKER_TEST'] = '1'
    result = subprocess.run([root / (action + ' Stacker.command')], cwd='/',
                            env=env, capture_output=True, text=True, timeout=20)
    print(action, result.stdout, result.stderr)
    assert (result.returncode == 0) == success
    return result.stdout + result.stderr


def get(path):
    with urllib.request.urlopen(version['origin'] + path, timeout=4) as r:
        return r.read()


def health():
    result = get('/health').decode()
    assert result.startswith('Stacker/' + version['version'] + '/')
    return result


def stopped():
    with socket.socket() as s:
        assert s.connect_ex(('127.0.0.1', 8159)) != 0


stopped()
# The control socket is user-local. A dead socket or unrelated HTTP service never authorises a kill.
other = subprocess.Popen([node, '-e', """
const s=require('node:http').createServer((req,res)=>res.end('other'))
s.listen(8159,'127.0.0.1',()=>console.log('listening'))
"""], stdout=subprocess.PIPE)
try:
    assert other.stdout.readline().strip() == b'listening'
    assert 'Port 8159' in run(success=False)
    run('Stop')
    assert other.poll() is None and get('/health') == b'other'
finally:
    other.terminate()
    other.wait(timeout=5)
print('PASS conflict and unrelated Node protection')
try:
    assert 'Open the address above' not in run(browser=True)
    print('PASS macOS open returned success')
    first = health()
    run()
    assert first == health()
    assert get('/') == (root / 'app/index.html').read_bytes()
    print('PASS detached, ready and duplicate start')
    run('Stop')
    stopped()
    run('Stop')
    control = Path('/tmp') / ('stacker-' + str(os.getuid())) / (first.split('/')[2] + '.sock')
    with socket.socket(socket.AF_UNIX) as s:
        s.bind(str(control))
    run('Stop')
    run()
    assert first != health()
    print('PASS repeated stop, stale socket recovery and restart')
    run('Stop')
    root = root.rename(target / '移动后 Stacker')
    run()
    health()
    print('PASS moved folder')
    if '--browser-tests' in sys.argv:
        env = dict(os.environ, STACKER_PORTABLE='1', STACKER_RC_TEST='1')
        subprocess.run(['npx', 'playwright', 'test', 'tests/e2e/fullYear.spec.ts',
                        '--workers=2', '--reporter=line'], env=env, check=True)
        digest = json.loads(Path('.local/rc2/verification/isolation.json').read_text())['resetDigest']
        assert digest == '5797b2cc146c34abbf7e43b4d96070345e760215fbf2897e8d18daa7bc2863b1'
        print('PASS RC.2 sample digest', digest)
        assets = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                  for p in (root / 'app').rglob('*') if p.is_file()}
        print('Assets', assets)
        # Fingerprint of the seven accepted Windows RC.2 client files.
        fingerprint = hashlib.sha256(json.dumps(assets, sort_keys=True).encode()).hexdigest()
        assert fingerprint == '630aade9c355bd3d470d00051e90bbffa6a334cfb997250f64cc5afea2dbef38'
finally:
    run('Stop')
stopped()
print('PASS stopped on', arch)
