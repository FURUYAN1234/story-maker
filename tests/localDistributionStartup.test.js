import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('../', import.meta.url));

test('distributed Windows launcher can start without a sibling manga checkout', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  const launcher = fs.readFileSync(path.join(appRoot, 'start_Story_app.bat'), 'utf8');
  assert.match(launcher, /scripts\\start-windows\.ps1/);
  const setup = fs.readFileSync(path.join(appRoot, 'scripts/start-windows.ps1'), 'utf8');
  assert.match(setup, /& \$node \$npm run start:local -- --open --base \.\//);
  assert.equal(scripts['start:local'], 'vite');
  assert.equal(scripts['prestart:local'], 'node scripts/check-nano-bundled-contract.mjs');
  assert.equal(scripts.predev, 'npm run check:nano-4koma-contract');
});

test('standalone check validates the shipped contract and rejects a changed or missing file', (t) => {
  const extractedZip = fs.mkdtempSync(path.join(os.tmpdir(), 'story-maker-launch-'));
  t.after(() => fs.rmSync(extractedZip, { recursive: true, force: true }));

  for (const file of [
    'scripts/check-nano-bundled-contract.mjs',
    'scripts/nanoContractSources.mjs',
    'scripts/nano-contract-baseline.json',
    'src/vendor/nanoMangaPageComposition.js',
    'src/vendor/page-production-contract.js',
    'src/vendor/shared-image-quality.js',
  ]) {
    const target = path.join(extractedZip, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(appRoot, file), target);
  }
  const runCheck = () => spawnSync(process.execPath, ['scripts/check-nano-bundled-contract.mjs'], {
    cwd: extractedZip,
    encoding: 'utf8',
    env: { ...process.env, NANO_BANANA_PRO_ROOT: path.join(extractedZip, 'absent-manga-app') },
  });

  const clean = runCheck();
  assert.equal(clean.status, 0, clean.stderr);

  const composition = 'src/vendor/nanoMangaPageComposition.js';
  fs.appendFileSync(path.join(extractedZip, composition), '\n// modified contract\n');
  const changed = runCheck();
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /does not match.*nanoMangaPageComposition\.js/i);
  fs.copyFileSync(path.join(appRoot, composition), path.join(extractedZip, composition));

  const sharedQuality = 'src/vendor/shared-image-quality.js';
  fs.appendFileSync(path.join(extractedZip, sharedQuality), '\n// modified dependency\n');
  const changedDependency = runCheck();
  assert.equal(changedDependency.status, 1);
  assert.match(changedDependency.stderr, /does not match.*shared-image-quality\.js/i);
  fs.unlinkSync(path.join(extractedZip, sharedQuality));
  const missingDependency = runCheck();
  assert.equal(missingDependency.status, 1);
  assert.match(missingDependency.stderr, /missing.*shared-image-quality\.js/i);
  fs.copyFileSync(path.join(appRoot, sharedQuality), path.join(extractedZip, sharedQuality));

  fs.unlinkSync(path.join(extractedZip, 'src/vendor/page-production-contract.js'));
  const missing = runCheck();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /missing.*page-production-contract\.js/i);
});
