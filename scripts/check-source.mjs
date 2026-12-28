import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});
const serverFiles = walk(path.join(root, 'server/src')).filter((f) => f.endsWith('.js'));
let failed = false;
for (const file of serverFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`FAIL syntax: ${path.relative(root, file)}\n${result.stderr}`);
  }
}
const importPattern = /(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g;
for (const file of walk(path.join(root, 'client/src')).filter((f) => /\.(jsx?|tsx?)$/.test(f))) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1];
    if (!specifier.startsWith('.')) continue;
    const target = path.resolve(path.dirname(file), specifier);
    const candidates = [target, ...['.js', '.jsx', '.ts', '.tsx'].map((ext) => target + ext), path.join(target, 'index.js'), path.join(target, 'index.jsx')];
    if (!candidates.some((candidate) => fs.existsSync(candidate))) {
      failed = true;
      process.stderr.write(`FAIL import: ${path.relative(root, file)} -> ${specifier}\n`);
    }
  }
}
if (failed) process.exit(1);
console.log(`PASS: syntax checked ${serverFiles.length} backend files; frontend relative imports resolved.`);
