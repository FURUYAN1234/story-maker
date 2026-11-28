import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { NANO_SCENARIO_RULES, NANO_AUTOMATIC_STYLES, NANO_SCENARIO_CONTRACT } from '../src/nanoScenarioContract.js';
import { Jo } from '../src/promptBuilder.js';
import { buildPrompt } from '../src/prompt.js';
import { buildQualityContract } from '../src/modeContracts.js';
import { buildOutputModeStrictContract, buildFinalOutputFormatCheck } from '../src/outputModeContracts.js';
import { checkContractSources, defaultNanoRoot, sourceHash } from './nanoContractSources.mjs';
import { SCENARIO_PAGE_COMPOSITION } from '../src/vendor/nanoMangaPageComposition.js';
import { checkParserCompatibility } from './nanoParserCompatibility.mjs';

const nanoRoot = defaultNanoRoot;

const nanoPromptFile = path.join(nanoRoot, 'src', 'lib', 'prompts.js');
// Updated after reviewing the current adjacent Nano Banana Pro STEP2 contract.
const baseline = JSON.parse(fs.readFileSync(new URL('./nano-contract-baseline.json', import.meta.url), 'utf8'));
const legacy = process.argv.includes('--legacy-8.2.4');
const layoutSource = 'src/lib/manga-page-composition.js';
const contractBaseline = legacy
  ? { ...baseline.legacy, files: { ...baseline.files, ...baseline.legacy.files } }
  : baseline;

function fail(message) {
  console.error(`[nano-4koma-contract] ${message}`);
  process.exitCode = 1;
}

function hash(text) {
  return crypto.createHash('sha256').update(text.trim()).digest('hex');
}

function extractNanoStep2Contract(source) {
  const startToken = '[1コマ目: 起]';
  const endToken = '全てのセリフの末尾に必ず';
  const start = source.indexOf(startToken);
  if (start < 0) return '';
  const end = source.indexOf(endToken, start);
  if (end < 0) return '';
  const lineEnd = source.indexOf('\n', end);
  return source.slice(start, lineEnd >= 0 ? lineEnd : end + endToken.length).trim();
}

if (!fs.existsSync(nanoPromptFile)) {
  fail(`Manga prompt source not found at ${nanoPromptFile}. Restore the adjacent checkout or set NANO_BANANA_PRO_ROOT.`);
  process.exit(1);
}
if (legacy && JSON.parse(fs.readFileSync(path.join(nanoRoot, 'package.json'), 'utf8')).version !== baseline.legacy.mangaVersion) {
  fail('Legacy compatibility requires the reviewed manga v8.2.4 source.');
}
for (const error of checkContractSources(nanoRoot, contractBaseline)) fail(error);
if (process.exitCode) process.exit(process.exitCode);
if (baseline.files[layoutSource] !== sourceHash(fs.readFileSync(new URL('../src/vendor/nanoMangaPageComposition.js', import.meta.url), 'utf8'))) fail('The bundled PageComposition validator differs from the reviewed current manga source. Review and synchronize it.');
if (sourceHash(fs.readFileSync(path.join(nanoRoot, 'src/lib/page-production-contract.js'), 'utf8')) !== sourceHash(fs.readFileSync(new URL('../src/vendor/page-production-contract.js', import.meta.url), 'utf8'))) fail('The bundled internal book-mode dependency differs from the reviewed manga source.');
if (process.exitCode) process.exit(process.exitCode);

// Imported rule exports cover camera, gestures, props, reading/tails, facial
// acting, payoff staging and wardrobe, beyond the old output-block-only hash.
// Load pure contract modules without the peer application's dev-server plugins,
// ports, proxies or filesystem watcher. No API/generation is performed.
const server = await createServer({ root: nanoRoot, configFile: false, envFile: false, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null } });
try {
  // Nano now assembles both panel modes dynamically. Inspect the emitted ordinary
  // four-panel contract rather than relying on a literal source-template heading.
  const { getScenarioPrompt } = await server.ssrLoadModule('/src/lib/prompts.js');
  const nanoContract = extractNanoStep2Contract(getScenarioPrompt({ inputMode: 'manual', manualTopic: '契約確認', targetDate: '2026-10-15', punchlineType: 'Auto', comedyTone: 'standard', customLocation: '', customOutfit: '', newsContext: '', ragReactions: '' }));
  if (!nanoContract) fail('Nano Banana Pro STEP2 contract block was not found. Review Story Maker 4koma_scenario before deploy.');
  else if (hash(nanoContract) !== contractBaseline.step2ContractSha256) fail('Nano Banana Pro STEP2 contract changed. Review Story Maker 4koma_scenario before deploy.');
  for (const rule of NANO_SCENARIO_RULES) {
    const current = await server.ssrLoadModule('/src/lib/'+rule.file);
    const legacyHash = legacy && contractBaseline.ruleSha256?.[rule.name];
    const matches = legacyHash ? hash(current[rule.name]) === legacyHash : current[rule.name] === rule.text;
    if (!matches) fail(rule.name+' changed. Review the shared Story Maker scenario contract.');
  }
  const current = await server.ssrLoadModule('/src/lib/constants.js');
  const styles = Object.entries(current.STYLE_DRAWING_CONTRACTS).filter(([, value]) => value.automatic).map(([tag]) => ({ tag, recipe: current.COMPACT_EMOTION_STYLES[tag] || current.EMOTION_STYLES[tag].prompt }));
  if (JSON.stringify(styles) !== JSON.stringify(NANO_AUTOMATIC_STYLES)) fail('Automatic styles or drawing recipes changed. Review Story Maker scenario styles.');
  const freeLayoutPrompt = getScenarioPrompt({ scenarioMode: 'experimental-manga', inputMode: 'manual', manualTopic: '契約確認', targetDate: '2026-11-14', punchlineType: 'Auto', comedyTone: 'standard', customLocation: '', customOutfit: '', newsContext: '', ragReactions: '' });
  // PageComposition is attached at Nano's provider boundary; Story embeds the
  // identical instruction in generation and the identical validator at output.
  if (!freeLayoutPrompt.includes('4〜8')) fail('Manga free-layout panel-count contract changed.');
  if (hash(freeLayoutPrompt.replace(/\r\n?/g, '\n')) !== contractBaseline.freeLayoutPromptSha256) fail('Manga emitted free-layout contract changed. Review Story Maker generation and parser compatibility before updating the baseline.');
  if (!NANO_SCENARIO_CONTRACT.includes(SCENARIO_PAGE_COMPOSITION)) fail('Story generation is missing current page composition guidance.');
  const cases = await checkParserCompatibility(server, { legacy });
  const version = legacy ? baseline.legacy.mangaVersion : baseline.mangaVersion;
  console.log(`[nano-4koma-contract] Actual manga v${version} parser: ${cases} compatibility cases passed.`);
} catch (error) {
  fail(error.message);
} finally { await server.close(); }

const settings = { mode: '4koma_scenario' };
for (const prompt of [Jo(settings).prompt, buildPrompt(settings), buildQualityContract(settings.mode), buildOutputModeStrictContract(settings), buildFinalOutputFormatCheck(settings)]) {
  for (const marker of ['4〜8', 'PanelCountReason:', 'PageComposition:', 'VisualEvidence:', 'BalloonLayout:', 'セリフなし', '無言なら[]', 'anchor', 'route', 'corners', 'insetOf']) {
    if (!prompt.includes(marker)) fail('An emitted Story prompt is missing '+marker);
  }
  if (/無言.*だけのコマは禁止|重複禁止|全コマで吹き出し用セリフ/.test(prompt)) fail('An emitted Story prompt retains contradictory obsolete rules.');
}
if (!Jo(settings).prompt.includes(NANO_SCENARIO_CONTRACT)) fail('The ordinary generation entry point must include the shared Nano rules.');

if (!process.exitCode) console.log(legacy
  ? '[nano-4koma-contract] Legacy rectangular scenarios, unchanged dialogue and parser limits verified against v8.2.4.'
  : '[nano-4koma-contract] Current manga source, page composition and Story generation/revision contracts match (4–8 panels, including diagonal and inset frames).');
