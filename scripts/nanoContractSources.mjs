import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
export const defaultNanoRoot = process.env.NANO_BANANA_PRO_ROOT
  ? path.resolve(process.env.NANO_BANANA_PRO_ROOT)
  : path.resolve(root, '..', 'nano-banana-pro');
export const reviewedContract = JSON.parse(fs.readFileSync(new URL('./nano-contract-baseline.json', import.meta.url), 'utf8'));

export function readContractTarget(nanoRoot = defaultNanoRoot, { legacy = false } = {}) {
  const packageFile = path.join(nanoRoot, 'package.json');
  const { version } = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
  if (typeof version !== 'string' || !version.trim()) throw new Error(`Missing manga package version in ${packageFile}.`);
  if (legacy) {
    if (version !== reviewedContract.legacy.mangaVersion) throw new Error('Legacy compatibility requires the reviewed manga v8.2.4 source.');
    return { version, baseline: reviewedContract.legacy };
  }
  if (version === reviewedContract.legacy.mangaVersion) throw new Error('Use --legacy-8.2.4 to check the manga v8.2.4 source.');

  // A new package version must still match the complete current contract.
  const baseline = reviewedContract.previousReleases.find(release =>
    release.mangaVersion === version || release.compatibleVersions?.includes(version),
  ) ?? reviewedContract;
  return { version, baseline };
}

// These input-boundary files complement the emitted prompt/rule comparisons.
// A changed hash requests review; it does not prove an incompatibility.
export const contractSourceFiles = [
  'docs/scenario_spec.md',
  'src/lib/scenario-provider.js',
  'src/lib/scenario-validation.js',
  'src/lib/panel-utils.js',
  'src/lib/bubble-text.js',
  'src/lib/manga-page-composition.js',
  'src/lib/page-production-contract.js',
  'src/lib/story-structure.js',
  'src/lib/ending-mode-policy.js',
  'src/lib/reference-assets.js',
];

export function sourceHash(text) {
  return crypto.createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('hex');
}

function sourceFilesFor(baseline) {
  return new Set([...contractSourceFiles, ...Object.keys(baseline.files ?? {})]);
}

export function checkContractSourceHashes(hashes, baseline) {
  const errors = [];
  for (const file of sourceFilesFor(baseline)) {
    if (!Object.hasOwn(hashes, file)) errors.push(`Missing manga contract source: ${file}`);
    else if (!/^[a-f0-9]{64}$/.test(baseline.files?.[file] || '')) errors.push(`Missing reviewed baseline: ${file}`);
    else if (hashes[file] !== baseline.files[file]) {
      errors.push(`Manga contract source changed: ${file}. Review the diff and Story Maker compatibility before updating its baseline.`);
    }
  }
  return errors;
}

export function checkContractSources(nanoRoot = defaultNanoRoot, baseline) {
  if (baseline === undefined) {
    try { baseline = readContractTarget(nanoRoot).baseline; }
    catch (error) { return [error.message]; }
  }
  const hashes = {};
  for (const file of sourceFilesFor(baseline)) {
    const absolute = path.join(nanoRoot, file);
    if (fs.existsSync(absolute)) hashes[file] = sourceHash(fs.readFileSync(absolute, 'utf8'));
  }
  return checkContractSourceHashes(hashes, baseline);
}

const bundledSources = {
  'nanoMangaPageComposition.js': 'src/lib/manga-page-composition.js',
  'page-production-contract.js': 'src/lib/page-production-contract.js',
  'shared-image-quality.js': 'src/lib/shared-image-quality.js',
};

export function checkBundledContractSources() {
  const errors = [];
  for (const [fileName, upstreamPath] of Object.entries(bundledSources)) {
    const file = path.join(root, 'src', 'vendor', fileName);
    if (!fs.existsSync(file)) {
      errors.push('Missing bundled file: ' + fileName);
    } else if (sourceHash(fs.readFileSync(file, 'utf8')) !== reviewedContract.files[upstreamPath]) {
      errors.push('Bundled file does not match the reviewed contract: ' + fileName);
    }
  }
  return errors;
}
