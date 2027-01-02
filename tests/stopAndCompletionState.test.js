import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { installEditorialBrushupRuntime } from '../src/editorialBrushupRuntime.js';
import { createNanoCharacterHandoff } from '../src/nanoCharacterHandoff.js';
import { installPublicOutputCleanup } from '../src/outputCleanup.js';
import { Gt, yt } from '../src/providerClients.js';
import { callGenerativeAI, callGenerativeAIStream } from '../src/api.js';
import { getProviderStop, markProviderStop } from '../src/providerStop.js';
import { np, op } from '../src/editorialEvaluationHelpers.js';
import { Hf } from '../src/consistencyAuditHelpers.js';
import { createStandardThoughtScoreMarkup, parseStandardThoughtScores } from '../src/standardThoughtScores.js';
import { scenarioFixture } from '../scripts/fixtures/nanoScenarioFixture.mjs';

const GEMINI_KEY = 'AIzaSyUnitTestSecretKey000000000009999';
const unknown = () => Object.assign(new Error('【結果不明】409'), { code: 'PROVIDER_RESULT_UNKNOWN', terminal: true });
const DRAFT = '彼女は改札で立ち止まり、切符を確かめた。'.repeat(80);
const review = score => `AI総合点: ${score}点\nAI講評: 講評です。\n良い点: 場面が具体的。\n問題点: 結末が弱い。\n改稿方針: 結末を直す。\nモード契約適合: 適合`;

async function withPage(run) {
  const makeNode = () => {
    const listeners = {};
    const classes = new Set();
    return { textContent: '', innerHTML: '', dataset: {}, style: {}, disabled: false,
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle() {}, contains: c => classes.has(c) },
      setAttribute() {}, removeEventListener() {}, querySelector: () => null,
      addEventListener: (type, fn) => { listeners[type] = fn; }, fire: type => listeners[type]?.({}) };
  };
  const nodes = Object.fromEntries(['btn-longify-beta', 'longify-beta', 'btn-generate', 'settings', 'output', 'longify-beta-review', 'longify-beta-status']
    .map(id => [id, makeNode()]));
  const observers = [];
  class MutationObserver { constructor(fn) { observers.push(fn); } observe() {} disconnect() {} }
  const doc = { documentElement: { dataset: {} }, defaultView: { MutationObserver },
    getElementById: id => nodes[id] ?? null,
    querySelector: selector => selector.startsWith('#mode-chips') ? { dataset: { v: 'short_short' }, textContent: 'ショート' } : null };
  const saved = { document: globalThis.document, MutationObserver: globalThis.MutationObserver, setInterval: globalThis.setInterval };
  const ticks = [];
  Object.assign(globalThis, { document: doc, MutationObserver, setInterval: fn => { ticks.push(fn); return 1; } });
  try {
    installPublicOutputCleanup();
    const cleanup = () => ticks[0]();
    globalThis.setInterval = saved.setInterval;
    await run({ nodes, doc, cleanup });
  } finally {
    Object.assign(globalThis, saved);
  }
}

test('a failed or cancelled brush-up keeps an interrupted draft unsigned and marked', async t => {
  for (const [name, failure] of [
    ['HTTP 409', unknown()],
    ['HTTP 429', new Error('HTTP 429 quota')],
    ['user stop', new DOMException('AI通信を中断しました', 'AbortError')],
  ]) {
    await t.test(name, () => withPage(async ({ nodes, doc, cleanup }) => {
      nodes.output.textContent = DRAFT;
      markProviderStop('draft', unknown(), doc, DRAFT);
      const dispose = installEditorialBrushupRuntime({ doc, callAi: async () => { throw failure; },
        timers: { setInterval: () => 1, clearInterval() {}, setTimeout: fn => setTimeout(fn, 0) } });
      nodes['btn-longify-beta'].fire('click');
      assert.equal(getProviderStop(doc)?.kind, 'draft', 'the draft can be preserved while the brush-up runs');
      await new Promise(resolve => setTimeout(resolve, 10));
      cleanup();
      dispose();
      assert.equal(nodes.output.textContent, DRAFT);
      assert.deepEqual(getProviderStop(doc), { kind: 'draft', code: 'PROVIDER_RESULT_UNKNOWN' });
    }));
  }
});

test('only an adopted rewrite turns an interrupted draft into a finished, signed text', async t => {
  for (const [name, candidateScore, adopted] of [['adopted', 95, true], ['rejected', 60, false]]) {
    await t.test(name, () => withPage(async ({ nodes, doc, cleanup }) => {
      nodes.output.textContent = DRAFT;
      markProviderStop('draft', unknown(), doc, DRAFT);
      const answers = [review(80), DRAFT.replace('切符', '古い切符') + '\n\n彼女は静かに歩き出した。', review(candidateScore)];
      const dispose = installEditorialBrushupRuntime({ doc, callAi: async () => answers.shift(),
        timers: { setInterval: () => 1, clearInterval() {}, setTimeout: fn => setImmediate(fn) } });
      nodes['btn-longify-beta'].fire('click');
      for (let i = 0; i < 400 && doc.documentElement.dataset.editorialBrushupResult === 'running'; i += 1) await new Promise(resolve => setTimeout(resolve, 5));
      cleanup();
      dispose();
      assert.equal(doc.documentElement.dataset.editorialBrushupResult, 'completed', nodes['longify-beta-status'].textContent);
      assert.equal(getProviderStop(doc)?.kind, adopted ? undefined : 'draft');
      assert.equal(/Story Maker V/i.test(nodes.output.textContent), adopted);
      if (!adopted) assert.equal(nodes.output.textContent, DRAFT);
    }));
  }
});

test('a draft put back after a cancelled new generation is still not signed', () => withPage(async ({ nodes, doc, cleanup }) => {
  nodes.output.textContent = DRAFT;
  markProviderStop('draft', unknown(), doc, DRAFT);
  delete doc.documentElement.dataset.providerStop; // a new generation clears the mark
  nodes.output.textContent = '新しい本文';
  assert.equal(getProviderStop(doc), null);
  nodes.output.textContent = DRAFT;
  cleanup();
  assert.equal(nodes.output.textContent, DRAFT);
  nodes.output.dataset.manualOutput = 'true';
  assert.equal(getProviderStop(doc), null, 'text the user entered is not an interrupted draft');
}));

test('failed character settings are not resent until the user retries or changes the input', async () => {
  const base = { source: scenarioFixture({ count: 6 }), mode: '4koma_scenario', settled: true, busy: false, characters: [] };
  let input = base;
  let calls = 0;
  let state;
  const controller = createNanoCharacterHandoff({ getInput: () => input, onState: next => { state = next; },
    callAi: async () => { calls += 1; throw unknown(); } });
  await controller.sync();
  assert.equal(calls, 1);
  for (const change of [{ mode: 'novel' }, { busy: true }, { settled: false }, { source: '途中の台本' }]) {
    input = { ...base, ...change };
    await controller.sync();
    input = base;
    await controller.sync();
    assert.equal(calls, 1, JSON.stringify(change));
    assert.equal(state.phase, 'failed', 'the reason and the retry button stay visible');
    assert.match(state.error, /結果不明/);
  }
  await controller.sync({ retry: true });
  assert.equal(calls, 2);
  input = { ...base, characters: [{ name: '', note: '別の設定' }] };
  await controller.sync();
  assert.equal(calls, 3, 'changed input is a new request');
  input = base;
  await controller.sync();
  assert.equal(calls, 3, 'the earlier failed input is still remembered');
});

test('Gemini timeouts stop once; user cancellation stays a cancellation', async t => {
  const hang = calls => async (_url, init) => {
    if (init?.method !== 'POST') return Response.json({ models: [] });
    calls.push(1);
    return new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true }));
  };
  for (const [name, run] of [
    ['Gt', options => Gt(GEMINI_KEY, 'gemini-helium', 'p', null, options)],
    ['yt', options => yt(GEMINI_KEY, 'gemini-helium', 'p', () => {}, null, options)],
    ['api', options => callGenerativeAI(GEMINI_KEY, 'gemini-helium', 'p', null, options)],
    ['api stream', options => callGenerativeAIStream(GEMINI_KEY, 'gemini-helium', 'p', () => {}, null, options)],
  ]) {
    await t.test(name, async st => {
      const calls = [];
      st.mock.method(globalThis, 'fetch', hang(calls));
      await assert.rejects(run({ timeoutMs: 5 }), error => {
        assert.equal(error.code, 'PROVIDER_RESULT_UNKNOWN');
        assert.match(error.message, /時間切れ/);
        return error.name !== 'AbortError';
      });
      assert.equal(calls.length, 1);
      if (name.startsWith('api')) return;
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 5);
      await assert.rejects(run({ timeoutMs: 1000, signal: controller.signal }), { name: 'AbortError' });
      assert.equal(calls.length, 2);
    });
  }
});

test('a Gemini short-draft rewrite separates a timeout from a user stop', async t => {
  const previous = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const payload = text => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`;
  const draft = '短い初稿。'.repeat(100);
  const hang = signal => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  globalThis.document = { documentElement: { dataset: {} }, getElementById: () => null,
    querySelector: selector => selector === '#mode-chips button.active' ? { dataset: { v: 'medium' }, textContent: 'medium' } : null };
  let calls = 0;
  let replies;
  globalThis.window = { fetch: async (_url, init) => { if (init?.method !== 'POST') return Response.json({ models: [] }); calls += 1; return (replies.shift() ?? (i => hang(i.signal)))(init); } };
  const complete = () => new Response(payload(draft), { headers: { 'content-type': 'text/event-stream' } });
  const cut = init => new Response(new ReadableStream({ start(stream) {
    stream.enqueue(new TextEncoder().encode(payload(draft)));
    init.signal.addEventListener('abort', () => stream.error(init.signal.reason), { once: true });
  } }), { headers: { 'content-type': 'text/event-stream' } });
  try {
    await import(`../src/qualityBoost.js?timeout=${Date.now()}`);
    globalThis.fetch = (...args) => window.fetch(...args);
    await t.test('the scores the model gave the adopted text survive the reasoning cleanup', async () => {
      for (const scored of [true, false]) {
        const thought = `<thought>秘密の構想\n${scored ? '伏線回収度: 91\n起承転結の構造: 72\n' : ''}</thought>\n`;
        replies = [() => new Response(payload(thought + draft), { headers: { 'content-type': 'text/event-stream' } }),
          ...Array.from({ length: 3 }, () => () => Response.json({ candidates: [{ content: { parts: [{ text: thought + draft }] } }] }))];
        let received = '';
        await yt(GEMINI_KEY, 'gemini-helium', 'mode: medium\nWrite a medium story.', chunk => { received += chunk.text; });
        assert.deepEqual(parseStandardThoughtScores(received), scored
          ? { plotRecovery: 91, structure: 72, constraint: null }
          : { plotRecovery: null, structure: null, constraint: null });
        assert.doesNotMatch(received, /秘密の構想/);
        assert.match(received, /【完】$/);
      }
    });
    for (const [name, first, requests] of [['during the rewrite', complete, 2], ['while receiving', cut, 1]]) {
      for (const stop of ['timeout', 'user']) {
        await t.test(`${stop} ${name}`, async () => {
          replies = [first];
          calls = 0;
          let received = '';
          const controller = new AbortController();
          if (stop === 'user') setTimeout(() => controller.abort(), 20);
          await assert.rejects(
            yt(GEMINI_KEY, 'gemini-helium', 'mode: medium\nWrite a medium story.', chunk => { received += chunk.text; }, null,
              { timeoutMs: stop === 'timeout' ? 20 : 5000, signal: controller.signal }),
            stop === 'timeout' ? { code: 'PROVIDER_RESULT_UNKNOWN' } : { name: 'AbortError' },
          );
          assert.equal(calls, requests);
          if (stop === 'timeout') assert.equal(received, draft, 'the received draft is kept without an ending mark');
        });
      }
    }
  } finally {
    Object.assign(globalThis, previous);
  }
});

test('the completion status is a pass only for finished checks and measured scores', async () => {
  const { buildStandardCompletionReport, getAuditState, isEvaluationComplete } = await import('../src/standardCompletionReport.js');
  const good = { plotRecovery: 91, structure: 88, constraint: 95 };
  const none = parseStandardThoughtScores('採点の記載なし');
  const report = overrides => buildStandardCompletionReport({ auditState: 'passed', evaluationComplete: true, scores: good, ...overrides });
  assert.equal(report({}).status, '完了 (合格)');
  assert.match(report({}).scoreText, /91 点/);
  assert.equal(report({ auditState: 'not-applicable' }).passed, true);
  for (const [overrides, reason] of [
    [{ auditState: 'incomplete' }, /矛盾検査未完了/],
    [{ auditState: 'critical' }, /重大な矛盾/],
    [{ evaluationComplete: false }, /AI評価未完了/],
    [{ scores: { ...good, structure: 70 } }, /基準未達/],
    [{ scores: { ...good, structure: null } }, /一部未取得/],
    [{ scores: none }, /未取得/],
  ]) {
    const result = report(overrides);
    assert.equal(result.passed, false);
    assert.match(result.status, reason);
    assert.doesNotMatch(result.status, /合格/);
  }
  const empty = report({ scores: none }).scoreText;
  assert.equal(empty.match(/未取得/g).length, 3);
  assert.doesNotMatch(empty, /\d 点|合格/);

  assert.equal(getAuditState(null), 'incomplete');
  assert.equal(getAuditState({ remainingCriticalCount: 0 }), 'passed');
  assert.equal(getAuditState({ remainingCriticalCount: 2 }), 'critical');
  for (const flag of ['providerStop', 'auditIncomplete', 'operationalAuditSkipped']) {
    assert.equal(getAuditState({ remainingCriticalCount: 0, [flag]: true }), 'incomplete');
  }
  const partial = np('{"scores":{"fact_logic":80,"emotional_arc":null,"human_noise":""}}');
  assert.deepEqual([partial.scores.fact_logic, partial.scores.emotional_arc, partial.scores.human_noise, partial.scores.de_biasing], [80, null, null, null]);
  assert.match(op(partial), /感情曲線: 未取得/);
  assert.equal(isEvaluationComplete(partial), false);
  assert.equal(isEvaluationComplete(null), false);
  assert.equal(parseStandardThoughtScores('伏線回収度: 950').plotRecovery, null);
  assert.match(createStandardThoughtScoreMarkup(none, { final: true }), /未取得/);
});

test('consistency answers are read in JSON mode and unreadable ones are not "no contradictions"', async () => {
  const { isConsistencyAuditReadable } = await import('../src/consistencyAuditHelpers.js');
  const issue = { type: '時系列エラー', severity: '重大', location: 'x', description: 'y' };
  for (const [answer, count] of [['[]', 0], ['{"issues":[]}', 0], [JSON.stringify([issue]), 1], [JSON.stringify({ issues: [issue] }), 1], [JSON.stringify(issue), 1]]) {
    assert.equal(isConsistencyAuditReadable(answer), true, answer);
    assert.equal(Hf(answer).length, count, answer);
  }
  for (const answer of ['', '矛盾はありません', '{}', '[{"foo":1}]', '[{"type":']) assert.equal(isConsistencyAuditReadable(answer), false, answer);
});

test('the standard generation never invents a score', () => {
  const legacy = readFileSync(new URL('../src/legacyMain.js', import.meta.url), 'utf8');
  const start = legacy.indexOf('async function mh()');
  const body = legacy.slice(start, legacy.indexOf('async function Qo()', start));
  assert.doesNotMatch(body, /Math\.random/);
  assert.doesNotMatch(body, /完了 \(合格\)|— 合格/);
  assert.match(body, /buildStandardCompletionReport\(\{auditState,evaluationComplete:isEvaluationComplete\(nn\),scores:le\}\)/);
});
