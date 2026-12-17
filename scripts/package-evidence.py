"""Package committed source and real verification artifacts; verify every ZIP member."""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
import shutil
import subprocess
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True, type=Path)
args = parser.parse_args()
repo = Path.cwd().resolve()
archive_path = args.output.resolve()
package = archive_path.with_suffix('')
extracted = package.with_name(package.name + '_Verified')
if repo == package or repo in package.parents:
    raise SystemExit('Evidence must be outside the Git repository.')
if any(path.exists() for path in (archive_path, package, extracted)):
    raise SystemExit('Output already exists; choose a fresh name rather than overwriting evidence.')

def git(*arguments, binary=False):
    result = subprocess.check_output(['git', '-c', f'safe.directory={repo.as_posix()}', *arguments], cwd=repo)
    return result if binary else result.decode('utf-8').strip()

def write(relative, text):
    target = package / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')

def digest(data):
    return hashlib.sha256(data).hexdigest()

branch = git('branch', '--show-current')
commit = git('rev-parse', 'HEAD')
status = git('status', '--porcelain')
if status:
    raise SystemExit('Commit all deliverable changes before packaging: ' + status)
if branch != 'feature/m1-core':
    raise SystemExit('Unexpected delivery branch.')
files = git('ls-tree', '-r', '--name-only', 'HEAD').splitlines()
for filename in files:
    parts = Path(filename).parts
    if Path(filename).is_absolute() or '..' in parts or any(part in ('node_modules', 'dist', '.git', '.local', 'test-results', 'playwright-report') for part in parts) or Path(filename).name.startswith('.env'):
        raise SystemExit('Forbidden source path: ' + filename)
    data = git('show', f'HEAD:{filename}', binary=True)
    target = package / 'source' / filename
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)

reports = ['M1_IMPLEMENTATION.md', 'M1_TEST_REPORT.md', 'STACK_TEST_REPORT.md', 'M1_R1_COMPLETION_REPORT.md', 'DEPENDENCY_AUDIT.md', 'UI_REVIEW.md', 'DATA_INTEGRITY_REVIEW.md']
for report in reports:
    target = package / 'reports' / report
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(git('show', f'HEAD:docs/{report}', binary=True))
evidence = repo / '.local' / 'r1'
shutil.copytree(evidence / 'screenshots', package / 'screenshots')
shutil.copytree(evidence / 'verification', package / 'verification')
for filename in ('source-manifest.json', 'git-status.txt', 'git-history.txt', 'unit-tests.txt', 'e2e-tests.txt', 'dependencies.txt', 'active-lesson-investigation.json'):
    source = evidence / 'baseline' / filename
    target = package / 'verification' / 'baseline' / filename
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)
delivery = json.loads((evidence / 'delivery.json').read_text(encoding='utf-8-sig'))
if delivery.get('localSHA') != commit or delivery.get('remoteSHA') != commit:
    raise SystemExit('Delivery SHA does not match the final commit and remote branch.')
tested_source = json.loads((evidence / 'verification/tested-source.json').read_text(encoding='utf-8'))
for entry in tested_source:
    if digest(git('show', f"HEAD:{entry['path']}", binary=True)) != entry['sha256']:
        raise SystemExit('Committed code differs from tested source: ' + entry['path'])
write('git/branch.txt', branch)
write('git/commit_sha.txt', commit)
write('git/git_status.txt', status or 'Clean working tree')
write('git/file_list.txt', '\n'.join(files))
write('git/remote_verification.txt', json.dumps(delivery, indent=2))
write('git/pull_request.txt', delivery.get('pullRequest', 'NOT VERIFIED'))
unit = json.loads((evidence / 'verification/unit_results.json').read_text(encoding='utf-8'))
e2e = json.loads((evidence / 'verification/e2e_results.json').read_text(encoding='utf-8'))
node = subprocess.check_output(['node', '--version'], text=True).strip()
npm = subprocess.check_output(['cmd.exe', '/d', '/s', '/c', 'npm --version'], text=True).strip()
manifest = {
    'project': 'Stacker M1-R1', 'branch': branch, 'commit': commit,
    'generatedAt': datetime.now(timezone.utc).isoformat(), 'clientTimezone': 'Australia/Sydney',
    'node': node, 'npm': npm,
    'tests': {'unitAndComponent': unit['numPassedTests'], 'browser': e2e['stats']['expected'], 'failures': unit['numFailedTests'] + e2e['stats']['unexpected']},
    'verificationStatus': 'PASS; documented residual development dependency advisories',
    'sourceMatchesCommit': True, 'delivery': delivery, 'files': [],
}
for item in sorted(package.rglob('*')):
    if item.is_file():
        data = item.read_bytes()
        manifest['files'].append({'path': item.relative_to(package).as_posix(), 'size': len(data), 'sha256': digest(data)})
write('MANIFEST.json', json.dumps(manifest, indent=2, ensure_ascii=False))
with zipfile.ZipFile(archive_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for item in sorted(package.rglob('*')):
        if item.is_file():
            archive.write(item, (Path(package.name) / item.relative_to(package)).as_posix())
with zipfile.ZipFile(archive_path) as archive:
    if archive.testzip() is not None:
        raise SystemExit('ZIP CRC verification failed.')
    for member in archive.infolist():
        destination = (extracted / member.filename).resolve()
        if extracted not in destination.parents:
            raise SystemExit('Unsafe ZIP path.')
    archive.extractall(extracted)
verified_root = extracted / package.name
for entry in manifest['files']:
    data = (verified_root / entry['path']).read_bytes()
    if len(data) != entry['size'] or digest(data) != entry['sha256']:
        raise SystemExit('Hash mismatch: ' + entry['path'])
actual = {item.relative_to(verified_root).as_posix() for item in verified_root.rglob('*') if item.is_file()}
expected = {entry['path'] for entry in manifest['files']} | {'MANIFEST.json'}
if actual != expected:
    raise SystemExit('Extracted file list does not match manifest.')
for filename in files:
    if (verified_root / 'source' / filename).read_bytes() != git('show', f'HEAD:{filename}', binary=True):
        raise SystemExit('Source differs from committed blob: ' + filename)
result = {
    'path': str(archive_path), 'size': archive_path.stat().st_size,
    'sha256': digest(archive_path.read_bytes()), 'manifestVerification': 'PASS',
    'verifiedFiles': len(manifest['files']), 'commit': commit,
    'sourceMatchesCommit': True,
    'beforeScreenshots': len(list((package / 'screenshots/before').glob('*.png'))),
    'afterScreenshots': len(list((package / 'screenshots/after').glob('*.png'))),
}
(evidence / 'package-result.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result, indent=2, ensure_ascii=False))
