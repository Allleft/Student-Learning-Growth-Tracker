"""Create a separate, commit-matched M1-R1.1 evidence ZIP without replacing M1-R1."""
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
baseline = 'b7f40082d0d80a873b49436b4c90d605759a6e93'
old_archive = repo.parent / 'Stacker_M1_R1_Evidence.zip'
old_sha = 'a2145b6779c1efe12a75e90cdbc95c3357e1ecbc802939e7f94f8b26c17d8f7c'
evidence = repo / '.local/r1-1'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def git(*arguments, binary=False):
    result = subprocess.check_output(['git', '-c', f'safe.directory={repo.as_posix()}', *arguments], cwd=repo)
    return result if binary else result.decode('utf-8').strip()

def write(relative, data):
    target = package / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data if isinstance(data, bytes) else data.encode('utf-8'))

if repo == package or repo in package.parents:
    raise SystemExit('Evidence must be outside the repository.')
if any(item.exists() for item in (archive_path, package, extracted)):
    raise SystemExit('Choose a new destination; existing evidence is never overwritten.')
if digest(old_archive.read_bytes()) != old_sha:
    raise SystemExit('Original M1-R1 evidence hash differs.')
if git('status', '--porcelain') or git('branch', '--show-current') != 'feature/m1-core':
    raise SystemExit('Commit deliverable changes on the expected branch first.')
commit = git('rev-parse', 'HEAD')
delivery = json.loads((evidence / 'delivery.json').read_text(encoding='utf-8-sig'))
if delivery['localSHA'] != commit or delivery['remoteSHA'] != commit:
    raise SystemExit('Local/remote delivery SHA mismatch.')
for entry in json.loads((evidence / 'verification/tested-source.json').read_text(encoding='utf-8')):
    if digest(git('show', f"HEAD:{entry['path']}", binary=True)) != entry['sha256']:
        raise SystemExit('Committed code differs from tested source: ' + entry['path'])
source_files = git('ls-tree', '-r', '--name-only', 'HEAD').splitlines()
for name in source_files:
    parts = Path(name).parts
    if Path(name).is_absolute() or '..' in parts or any(part in ('node_modules', 'dist', '.git', '.local', 'test-results', 'playwright-report') for part in parts) or Path(name).name.startswith('.env') or Path(name).suffix.lower() in ('.png', '.jpg', '.pdf', '.zip'):
        raise SystemExit('Forbidden source path: ' + name)
    write('source/' + name, git('show', f'HEAD:{name}', binary=True))
for name in ('ROOT_CAUSE.md', 'FIX_SUMMARY.md', 'TEST_REPORT.md'):
    write('reports/' + name, git('show', f'HEAD:docs/M1_R1_1/{name}', binary=True))
shutil.copytree(evidence / 'verification', package / 'verification')
shutil.copytree(evidence / 'screenshots', package / 'screenshots')
write('git/diff.patch', git('diff', '--binary', baseline, commit, binary=True))
write('git/diff_stat.txt', git('diff', '--stat', baseline, commit))
write('git/commit_sha.txt', commit)
write('git/remote_sha.txt', delivery['remoteSHA'])
write('git/delivery.json', json.dumps(delivery, indent=2))
write('git/status.txt', 'Clean working tree')
write('git/file_list.txt', '\n'.join(source_files))
unit = json.loads((evidence / 'verification/unit_results.json').read_text(encoding='utf-8'))
browser = json.loads((evidence / 'verification/e2e_results.json').read_text(encoding='utf-8'))
if unit['numFailedTests'] or browser['stats']['unexpected']:
    raise SystemExit('Failing tests cannot be packaged as verified.')
manifest = {
    'project': 'Stacker M1-R1.1', 'branch': 'feature/m1-core', 'baselineCommit': baseline,
    'commit': commit, 'generatedAt': datetime.now(timezone.utc).isoformat(),
    'clientTimezone': 'Australia/Sydney', 'originalEvidenceSHA256': old_sha,
    'tests': {'unitAndComponent': unit['numPassedTests'], 'browser': browser['stats']['expected'], 'failed': 0},
    'sourceMatchesCommit': True, 'delivery': delivery, 'files': [],
}
for item in sorted(package.rglob('*')):
    if item.is_file():
        data = item.read_bytes()
        manifest['files'].append({'path': item.relative_to(package).as_posix(), 'size': len(data), 'sha256': digest(data)})
write('MANIFEST.json', json.dumps(manifest, indent=2))
with zipfile.ZipFile(archive_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for item in sorted(package.rglob('*')):
        if item.is_file():
            archive.write(item, (Path(package.name) / item.relative_to(package)).as_posix())
with zipfile.ZipFile(archive_path) as archive:
    if archive.testzip() is not None:
        raise SystemExit('ZIP CRC failed.')
    for member in archive.infolist():
        if extracted not in (extracted / member.filename).resolve().parents:
            raise SystemExit('Unsafe extraction path.')
    archive.extractall(extracted)
verified = extracted / package.name
actual_files = {item.relative_to(verified).as_posix() for item in verified.rglob('*') if item.is_file()}
if actual_files != {item['path'] for item in manifest['files']} | {'MANIFEST.json'}:
    raise SystemExit('Extracted file list mismatch.')
for entry in manifest['files']:
    data = (verified / entry['path']).read_bytes()
    if len(data) != entry['size'] or digest(data) != entry['sha256']:
        raise SystemExit('Extracted content mismatch: ' + entry['path'])
for name in source_files:
    if (verified / 'source' / name).read_bytes() != git('show', f'HEAD:{name}', binary=True):
        raise SystemExit('Source differs from final Git commit.')
if digest(old_archive.read_bytes()) != old_sha:
    raise SystemExit('Original evidence changed.')
result = {'path': str(archive_path), 'size': archive_path.stat().st_size,
          'sha256': digest(archive_path.read_bytes()), 'manifestVerification': 'PASS',
          'verifiedFiles': len(manifest['files']), 'commit': commit,
          'sourceMatchesCommit': True, 'originalEvidenceUnchanged': True}
(evidence / 'package-result.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result, indent=2))
