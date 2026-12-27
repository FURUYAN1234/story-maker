import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  checkContractSourceHashes, checkContractSources, contractSourceFiles,
  defaultNanoRoot, readContractTarget, reviewedContract, sourceHash,
} from '../scripts/nanoContractSources.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

function runContract(nanoRoot) {
  return spawnSync(process.execPath, ['scripts/check-nano-4koma-contract.mjs'], {
    cwd: root, env: { ...process.env, NANO_BANANA_PRO_ROOT: nanoRoot },
    encoding: 'utf8', timeout: 20000,
  });
}

test('missing manga source blocks the compatibility command instead of reporting success', () => {
  const missing = fs.mkdtempSync(path.join(os.tmpdir(), 'story-manga-missing-'));
  try {
    const result = runContract(missing);
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /missing|not found/i);
    assert.doesNotMatch(result.stdout + result.stderr, /skipped/i);
  } finally { fs.rmSync(missing, { recursive: true, force: true }); }
});

test('contract snapshots detect each source change and missing baseline without flagging unrelated files or Windows newlines', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'story-manga-contract-'));
  const baseline = { files: {} };
  try {
    for (const file of contractSourceFiles) {
      const text = fs.readFileSync(path.join(defaultNanoRoot, file), 'utf8');
      const target = path.join(scratch, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text.replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n'));
      baseline.files[file] = sourceHash(text);
    }
    fs.writeFileSync(path.join(scratch, 'unrelated.txt'), 'A separate application feature changed.');
    assert.deepEqual(checkContractSources(scratch, baseline), []);
    for (const file of contractSourceFiles) {
      const target = path.join(scratch, file);
      const original = fs.readFileSync(target, 'utf8');
      fs.appendFileSync(target, '\n// changed contract behavior\n');
      assert.deepEqual(checkContractSources(scratch, baseline).map(error => error.includes(file)), [true]);
      fs.writeFileSync(target, original);
    }
    const removed = contractSourceFiles[0];
    fs.rmSync(path.join(scratch, removed));
    assert.match(checkContractSources(scratch, baseline).join('\n'), /Missing manga contract source/);
    assert.match(checkContractSources(scratch, { files: {} }).join('\n'), /Missing reviewed baseline/);
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
});

test('each package selects one complete reviewed snapshot and rejects files from the other release', (t) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'story-manga-versions-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const targetFor = (version, options) => {
    fs.writeFileSync(path.join(scratch, 'package.json'), JSON.stringify({ version }));
    return readContractTarget(scratch, options);
  };
  const production = targetFor('8.2.9').baseline;
  const prior = targetFor('8.3.0').baseline;
  const previous = targetFor('8.3.2').baseline;
  const foreground = targetFor('8.3.9').baseline;
  const formerCandidate = targetFor('8.4.0').baseline;
  const candidate = targetFor('8.4.1').baseline;
  assert.equal(production.mangaVersion, '8.2.9');
  assert.equal(prior.mangaVersion, '8.3.0');
  assert.equal(previous.mangaVersion, '8.3.2');
  assert.equal(foreground.mangaVersion, '8.3.9');
  assert.equal(formerCandidate.mangaVersion, '8.4.0');
  assert.equal(candidate.mangaVersion, '8.4.1');
  assert.match(foreground.ruleSha256.SCENARIO_EXPRESSIVE_STAGING_CONTRACT, /^[a-f0-9]{64}$/);
  assert.equal(candidate.ruleSha256?.SCENARIO_EXPRESSIVE_STAGING_CONTRACT, undefined);
  for (const patch of [1, 3, 4, 5, 6, 7, 8]) assert.equal(targetFor('8.3.' + patch).baseline, previous);
  const changed = ['docs/scenario_spec.md', 'src/lib/scenario-validation.js', 'src/lib/reference-assets.js'];
  for (const [older, newer, expected] of [
    [production, prior, changed],
    [prior, previous, ['src/lib/panel-utils.js', 'src/lib/manga-page-composition.js']],
    [previous, foreground, ['src/lib/scenario-provider.js', 'src/lib/manga-page-composition.js']],
    [foreground, formerCandidate, ['src/lib/scenario-provider.js', 'src/lib/scenario-validation.js', 'src/lib/panel-utils.js']],
    [formerCandidate, candidate, ['src/lib/panel-utils.js']],
  ]) {
    assert.deepEqual(contractSourceFiles.filter(file => older.files[file] !== newer.files[file]), expected);
    for (const [selected, other] of [[older, newer], [newer, older]]) {
      assert.deepEqual(checkContractSourceHashes(selected.files, selected), []);
      for (const file of expected) {
        const mixed = { ...selected.files, [file]: other.files[file] };
        const errors = checkContractSourceHashes(mixed, selected);
        assert.equal(errors.length, 1);
        assert.ok(errors[0].includes('source changed: ' + file));
      }
    }
  }
  for (const version of ['8.2.6', '8.2.7', '8.2.8']) assert.equal(targetFor(version).baseline, production);
  const reviewed874 = targetFor('8.7.4').baseline;
  const reviewed877 = targetFor('8.7.7').baseline;
  const reviewed859 = targetFor('8.5.9').baseline;
  const quality = 'src/lib/shared-image-quality.js';
  const reviewed878 = targetFor('8.7.8').baseline;
  const reviewed879 = targetFor('8.7.9').baseline;
  assert.equal(reviewed877.mangaVersion, '8.7.7');
  assert.equal(reviewed878.mangaVersion, '8.7.8');
  assert.equal(reviewed879.mangaVersion, '8.7.9');
  const reviewed880 = targetFor('8.8.0').baseline;
  assert.equal(reviewed880.mangaVersion, '8.8.0');
  assert.equal(targetFor('8.8.1').baseline, reviewed880);
  const reviewed882 = targetFor('8.8.2').baseline;
  assert.equal(reviewed882.mangaVersion, '8.8.2');
  const reviewed883 = targetFor('8.8.3').baseline;
  for (const version of ['9.0.0', '9.0.1']) assert.equal(targetFor(version).baseline, reviewed883);
  const reviewed902 = targetFor('9.0.2').baseline;
  assert.equal(reviewed902, reviewedContract);
  const draft = 'src/lib/gemini-scenario-draft.js';
  assert.deepEqual(checkContractSourceHashes(reviewed902.files, reviewed902), []);
  assert.deepEqual(checkContractSourceHashes({ ...reviewed902.files, [draft]: 'changed' }, reviewed902), [
    'Manga contract source changed: ' + draft + '. Review the diff and Story Maker compatibility before updating its baseline.',
  ]);
  assert.equal(reviewed883.mangaVersion, '8.8.3');
  const provider = 'src/lib/scenario-provider.js';
  const panel = 'src/lib/panel-utils.js';
  for (const [older, newer, expected] of [
    [reviewed877, reviewed878, [provider, panel]],
    [reviewed878, reviewed879, [panel, quality]],
    [reviewed879, reviewed880, ['src/lib/manga-page-composition.js']],
    [reviewed880, reviewed882, [provider, 'src/lib/scenario-validation.js']],
    [reviewed882, reviewed883, [panel, 'src/lib/manga-page-composition.js']],
    [reviewed883, reviewed902, [provider]],
    [reviewed877, reviewed879, [provider, panel, quality]],
  ]) {
    const sources = [...contractSourceFiles, quality];
    assert.deepEqual(sources.filter(file => older.files[file] !== newer.files[file]), expected);
    for (const [selected, other] of [[older, newer], [newer, older]]) {
      assert.deepEqual(checkContractSourceHashes(selected.files, selected), []);
      for (const file of expected) {
        const mixed = { ...selected.files, [file]: other.files[file] };
        const errors = checkContractSourceHashes(mixed, selected);
        assert.equal(errors.length, 1);
        assert.ok(errors[0].includes('source changed: ' + file));
      }
    }
  }
  assert.equal(reviewed874.mangaVersion, '8.7.4');
  for (const version of ['8.7.5', '8.7.6']) assert.equal(targetFor(version).baseline, reviewed874);
  const updated = ['src/lib/scenario-provider.js', 'src/lib/manga-page-composition.js'];
  assert.deepEqual(contractSourceFiles.filter(file => reviewed874.files[file] !== reviewed877.files[file]), updated);
  for (const [selected, other] of [[reviewed874, reviewed877], [reviewed877, reviewed874]]) {
    assert.deepEqual(checkContractSourceHashes(selected.files, selected), []);
    for (const file of updated) {
      const mixed = { ...selected.files, [file]: other.files[file] };
      assert.match(checkContractSourceHashes(mixed, selected).join('\n'), new RegExp('source changed: '+file));
    }
  }
  assert.equal(reviewed859.mangaVersion, '8.5.9');
  assert.equal(Object.hasOwn(reviewed859.files, quality), false);
  assert.deepEqual(checkContractSourceHashes(reviewed859.files, reviewed859), []);
  const missingQuality = { ...reviewed874.files };
  delete missingQuality[quality];
  assert.deepEqual(checkContractSourceHashes(missingQuality, reviewed874), ['Missing manga contract source: ' + quality]);
  assert.match(checkContractSourceHashes({ ...reviewed874.files, [quality]: 'changed' }, reviewed874).join('\n'), /source changed: src\/lib\/shared-image-quality\.js/);
  const future = targetFor('99.0.0');
  assert.equal(future.version, '99.0.0');
  assert.equal(future.baseline, reviewedContract);
  assert.equal(checkContractSourceHashes({ ...future.baseline.files, [changed[0]]: 'unreviewed' }, future.baseline).length, 1);
  assert.throws(() => targetFor('8.2.4'), /--legacy-8\.2\.4/);
  assert.throws(() => targetFor('8.3.0', { legacy: true }), /requires.*v8\.2\.4/);
  const legacy = targetFor('8.2.4', { legacy: true }).baseline;
  assert.equal(legacy.mangaVersion, '8.2.4');
  assert.deepEqual(checkContractSourceHashes(legacy.files, legacy), []);
  assert.throws(() => targetFor(undefined), /Missing manga package version/);
  assert.match(checkContractSources(scratch).join('\n'), /Missing manga package version/);
});

test('the actual command reports the version of the parser it executed', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(defaultNanoRoot, 'package.json'), 'utf8'));
  const result = runContract(defaultNanoRoot);
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const report = result.stdout.match(/Actual manga v(\S+) parser: (\d+) compatibility cases passed\./);
  assert.ok(report, result.stdout);
  assert.equal(report[1], version);
  assert.ok(Number(report[2]) >= 36, result.stdout);
});

test('the actual command blocks an unreviewed parser change before running compatibility cases', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'story-manga-drift-'));
  try {
    const { baseline } = readContractTarget(defaultNanoRoot);
    for (const file of new Set([...contractSourceFiles, ...Object.keys(baseline.files), 'src/lib/prompts.js', 'package.json'])) {
      const target = path.join(scratch, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(defaultNanoRoot, file), target);
    }
    assert.deepEqual(checkContractSources(scratch), [], 'the source must match its reviewed version before mutation');
    const parser = path.join(scratch, 'src/lib/scenario-validation.js');
    const original = fs.readFileSync(parser, 'utf8');
    const changed = original.replace('return [4, 4]', 'return [5, 5]');
    assert.notEqual(changed, original, 'the mutation must alter the four-panel contract');
    fs.writeFileSync(parser, changed);
    const result = runContract(scratch);
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /source changed: src\/lib\/scenario-validation.js/);
    assert.equal(result.stderr.trim().split(/\r?\n/).length, 1, result.stderr);
    assert.doesNotMatch(result.stdout, /cases passed/);
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
});
