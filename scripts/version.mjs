// VERSION_HISTORY.md → src/lib/version.generated.ts, package.json 버전 동기화
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const md = readFileSync(join(root, 'VERSION_HISTORY.md'), 'utf8');

const releases = [];
for (const line of md.split('\n')) {
  const h = line.match(/^##\s+(\d+\.\d+\.\d+)\s*·\s*(\d{4}-\d{2}-\d{2})(?:\s*·\s*(.+))?\s*$/);
  if (h) {
    releases.push({ version: h[1], date: h[2], title: h[3]?.trim() ?? null, notes: [] });
    continue;
  }
  const b = line.match(/^-\s+(.+)$/);
  if (b && releases.length) releases[releases.length - 1].notes.push(b[1].trim());
}
if (!releases.length) throw new Error('VERSION_HISTORY.md에서 버전을 못 찾았어요');

const out = `// 자동 생성 파일: VERSION_HISTORY.md를 고치고 \`node scripts/version.mjs\`를 실행하세요\nexport type Release = { version: string; date: string; title: string | null; notes: string[] };\nexport const RELEASES: Release[] = ${JSON.stringify(releases, null, 2)};\n`;
const target = join(root, 'src/lib/version.generated.ts');
let prev = '';
try { prev = readFileSync(target, 'utf8'); } catch {}
if (prev !== out) writeFileSync(target, out);

for (const p of ['package.json', 'toss/package.json']) {
  const file = join(root, p);
  const json = readFileSync(file, 'utf8');
  const next = json.replace(/("version":\s*")[^"]+(")/, `$1${releases[0].version}$2`);
  if (next !== json) writeFileSync(file, next);
}
console.log(`version ${releases[0].version} (${releases.length} releases)`);
