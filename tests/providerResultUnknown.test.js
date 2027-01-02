import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { Gd, Gt, cf, go, lf, of, yt } from '../src/providerClients.js';
import {
  callGenerativeAI,
  callGenerativeAIMultimodal,
  callGenerativeAIStream,
  callGenerativeAIVision,
} from '../src/api.js';
import { resetSelectedOpenAIModelId } from '../src/openAiModelCatalog.js';
import { installEditorialBrushupRuntime, runEditorialReview } from '../src/editorialBrushupRuntime.js';

const OPENAI_KEY = 'sk-unit-test-secret-0000000000009999';
const GEMINI_KEY = 'AIzaSyUnitTestSecretKey000000000009999';
const IMAGE = { base64: 'iVBORw0KGgo=', mimeType: 'image/png' };
const RAW = 'RAW_UPSTREAM_BODY_MARKER_409';
// Exact texts returned by local-api-check session.mjs and screen/manga-bridge.js.
const UNKNOWN_TEXTS = [
  '通信が中断されました。提供元での処理結果は不明です。再送前にジョブと保存履歴を確認してください。',
  '応答が上限 67108864 B を超えました。提供元での処理結果は不明です。再送前にジョブと保存履歴を確認してください。',
  '応答を安全に表示できませんでした。提供元での処理結果は不明です。再送前にジョブと保存履歴を確認してください。',
  'ローカル中継との通信が中断されました。処理結果は不明です。再送前にジョブと保存履歴を確認してください。',
];
const errorResponse = (status, payload) => Response.json(payload, { status });
const unknownResponse = (text = UNKNOWN_TEXTS[0]) => errorResponse(409, { error: { message: text } });

const routes = [
  ['OpenAI Gt', () => Gt(OPENAI_KEY, 'gpt-6-luna', 'p')],
  ['OpenAI yt', () => yt(OPENAI_KEY, 'gpt-6-luna', 'p', () => {})],
  ['OpenAI yt SSE', () => yt(OPENAI_KEY, 'gpt-6-luna', 'p', () => {}, null, { openAiResponsesStream: true })],
  ['OpenAI of chat', () => of(OPENAI_KEY, 'p', null, { openAiResponsesBeta: false })],
  ['OpenAI cf chat stream', () => cf(OPENAI_KEY, 'p', () => {}, null, { openAiResponsesBeta: false })],
  ['OpenAI Gd vision', () => Gd(OPENAI_KEY, 'p', IMAGE.base64, IMAGE.mimeType)],
  ['OpenAI lf images', () => lf(OPENAI_KEY, 'p', [IMAGE])],
  ['OpenAI api text', () => callGenerativeAI(OPENAI_KEY, 'gpt-6-luna', 'p')],
  ['OpenAI api stream', () => callGenerativeAIStream(OPENAI_KEY, 'gpt-6-luna', 'p', () => {})],
  ['OpenAI api vision', () => callGenerativeAIVision(OPENAI_KEY, 'p', IMAGE.base64, IMAGE.mimeType)],
  ['OpenAI api images', () => callGenerativeAIMultimodal(OPENAI_KEY, 'p', [IMAGE])],
  ['Gemini Gt', () => Gt(GEMINI_KEY, 'gemini-helium', 'p')],
  ['Gemini yt', () => yt(GEMINI_KEY, 'gemini-helium', 'p', () => {})],
  ['Gemini Gd vision', () => Gd(GEMINI_KEY, 'p', IMAGE.base64, IMAGE.mimeType)],
  ['Gemini lf images', () => lf(GEMINI_KEY, 'p', [IMAGE])],
  ['Gemini api text', () => callGenerativeAI(GEMINI_KEY, 'gemini-helium', 'p')],
  ['Gemini api stream', () => callGenerativeAIStream(GEMINI_KEY, 'gemini-helium', 'p', () => {})],
  ['Gemini api vision', () => callGenerativeAIVision(GEMINI_KEY, 'p', IMAGE.base64, IMAGE.mimeType)],
  ['Gemini api images', () => callGenerativeAIMultimodal(GEMINI_KEY, 'p', [IMAGE])],
];

function assertUnknownGuidance(error) {
  assert.equal(error.terminal, true);
  assert.match(error.message, /結果不明/);
  assert.match(error.message, /二重課金/);
  assert.match(error.message, /再送前に.*ジョブと保存履歴.*確認/);
  assert.doesNotMatch(error.message, /APIキーが無効|認証エラー|API制限/);
  return true;
}

test('a sent generation with an unknown result is never resent', async t => {
  resetSelectedOpenAIModelId();
  for (const [name, run] of routes) {
    await t.test(name, async st => {
      for (const text of UNKNOWN_TEXTS) {
        let calls = 0;
        const mock = st.mock.method(globalThis, 'fetch', async () => { calls += 1; return unknownResponse(text); });
        await assert.rejects(run, assertUnknownGuidance);
        assert.equal(calls, 1);
        mock.mock.restore();
      }
    });
  }
});

test('other 409 responses keep model fallback and report neither a key failure nor the raw body', async t => {
  resetSelectedOpenAIModelId();
  for (const [name, run] of routes) {
    await t.test(name, async st => {
      let posts = 0;
      st.mock.method(globalThis, 'fetch', async (_url, init) => {
        if (init?.method !== 'POST') return Response.json({ models: [{ name: 'models/gemini-helium' }] });
        posts += 1;
        return errorResponse(409, { error: { message: `authentication 401 conflict ${RAW} ${OPENAI_KEY}`, status: 'ABORTED' } });
      });
      await assert.rejects(run, error => {
        assert.match(error.message, /409/);
        assert.doesNotMatch(error.message, /APIキーが無効|認証エラー|API制限|結果不明/);
        assert.ok(!error.message.includes(RAW) && !error.message.includes(OPENAI_KEY));
        return true;
      });
      assert.ok(posts > 1, 'an ordinary conflict still tries the next model');
    });
  }
});

test('empty responses keep their existing stop or fallback and do not blame the key', async t => {
  resetSelectedOpenAIModelId();
  for (const [name, run] of routes.filter(([name]) => /Gt|Gd|lf|api (?:text|vision|images)/.test(name))) {
    await t.test(name, async st => {
      let posts = 0;
      st.mock.method(globalThis, 'fetch', async (url, init) => {
        if (init?.method !== 'POST') return Response.json({ models: [{ name: 'models/gemini-helium' }] });
        posts += 1;
        return Response.json(String(url).includes('openai') ? { choices: [] } : { candidates: [] });
      });
      await assert.rejects(run, error => {
        assert.doesNotMatch(error.message, /APIキーが無効|認証エラー|API制限|結果不明/);
        return true;
      });
      // An incomplete Chat Completions answer already stops by design; the others try the next model.
      const chatOnly = /^OpenAI (?:Gd|lf|api)/.test(name);
      assert.ok(chatOnly ? posts === 1 : posts > 1, `${name}: ${posts}`);
    });
  }
});

test('Gemini keeps real key, quota and safety causes without the raw body', async t => {
  const cases = [
    [400, { message: `API key not valid. ${RAW}`, status: 'INVALID_ARGUMENT' }, /認証エラー/, { error: { message: `API key not valid. ${RAW}` } }],
    [429, { message: `Quota exceeded ${RAW}`, status: 'RESOURCE_EXHAUSTED' }, /API制限/],
    [400, { message: `Rejected for safety ${RAW}`, status: 'INVALID_ARGUMENT' }, /コンテンツ制限/],
    [503, { message: `overloaded ${RAW}`, status: 'UNAVAILABLE' }, /503/],
  ];
  for (const [status, error, expected, diagnosis] of cases) {
    for (const run of [() => Gt(GEMINI_KEY, 'gemini-helium', 'p'), () => callGenerativeAI(GEMINI_KEY, 'gemini-helium', 'p')]) {
      const mock = t.mock.method(globalThis, 'fetch', async (_url, init) => init?.method === 'POST'
        ? errorResponse(status, { error })
        : Response.json(diagnosis || { models: [{ name: 'models/gemini-helium' }] }, { status: diagnosis ? 400 : 200 }));
      await assert.rejects(run, failure => {
        assert.match(failure.message, expected);
        assert.ok(!failure.message.includes(RAW), failure.message);
        return true;
      });
      mock.mock.restore();
    }
  }
});

test('a revoked verification permission is named in the key check', async t => {
  t.mock.method(globalThis, 'fetch', async () => errorResponse(403, { error: { message: 'request-not-allowed' } }));
  const result = await go(GEMINI_KEY);
  assert.match(result, /失効/);
  assert.match(result, /生成許可/);
  assert.doesNotMatch(result, /APIキーが無効|request-not-allowed/);
});

test('editorial review does not resend an unknown result', async t => {
  resetSelectedOpenAIModelId();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls += 1; return unknownResponse(); });
  await assert.rejects(() => runEditorialReview({
    text: 'これは十分な長さの本文です。'.repeat(20), mode: 'short_short', modeLabel: 'ショート',
    callAi: prompt => Gt(OPENAI_KEY, 'gpt-6-luna', prompt), requireStructured: true,
  }), assertUnknownGuidance);
  assert.equal(calls, 1);
});

test('a short-draft rewrite with an unknown result stops once and keeps the received draft', async t => {
  const previous = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const sse = data => new Response(data ? `data: ${JSON.stringify(data)}\n\n` : '', { headers: { 'content-type': 'text/event-stream' } });
  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector: selector => selector === '#mode-chips button.active' ? { dataset: { v: 'medium' }, textContent: 'medium' } : null,
    getElementById: () => null,
  };
  let replies;
  let calls;
  globalThis.window = { fetch: async () => { calls += 1; return replies.shift() ?? unknownResponse(); } };
  try {
    await import(`../src/qualityBoost.js?unknown=${Date.now()}`);
    globalThis.fetch = (...args) => window.fetch(...args);
    const providers = [
      ['OpenAI', onChunk => cf(OPENAI_KEY, 'mode: medium\nWrite a medium story.', onChunk, null, { openAiResponsesBeta: false }),
        text => ({ choices: [{ delta: { content: text } }] })],
      ['Gemini', onChunk => yt(GEMINI_KEY, 'gemini-helium', 'mode: medium\nWrite a medium story.', onChunk),
        text => ({ candidates: [{ content: { parts: [{ text }] } }] })],
    ];
    for (const [name, run, payload] of providers) {
      for (const draft of ['短い初稿。'.repeat(100), '']) {
        await t.test(`${name} ${draft ? 'short' : 'empty'} draft`, async () => {
          replies = [sse(draft && payload(draft))];
          calls = 0;
          let received = '';
          await assert.rejects(() => run(chunk => { received += chunk.text; }), assertUnknownGuidance);
          assert.equal(calls, 2, 'one generation and one rewrite request');
          assert.equal(received, draft);
        });
      }
    }
  } finally {
    Object.assign(globalThis, previous);
  }
});

const legacy = readFileSync(new URL('../src/legacyMain.js', import.meta.url), 'utf8');
const between = (from, to) => {
  const start = legacy.indexOf(from);
  const end = legacy.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return legacy.slice(start, end);
};
const unknownError = Object.assign(new Error('結果不明'), { code: 'PROVIDER_RESULT_UNKNOWN', terminal: true });

test('the consistency audit returns the stop instead of starting a chapter rebuild', async () => {
  const build = new Function('captureAiOperation', 'sharedAiProviders', 'isProviderStop', 'Tn', 'Ko', 'qf', 'Hf', 'E', 'isConsistencyAuditReadable',
    `${between('async function pn(', 'async function rp(')};return pn;`);
  const issue = { severity: '重大', type: 'x', description: 'y' };
  const run = async (answers, options) => {
    let calls = 0;
    const Gt = async () => {
      calls += 1;
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      return { text: answer };
    };
    const pn = build(() => ({ bind: fn => fn, check() {} }), { Gt }, error => error?.code === 'PROVIDER_RESULT_UNKNOWN',
      [{ value: 'm' }], () => 'audit', () => 'audit', text => text === 'bad' ? [issue] : [], () => 'fix', text => text !== 'unreadable');
    return { result: await pn('key', '本文です。', {}, options), calls };
  };
  for (const failOnAuditError of [true, false]) {
    const audit = await run([unknownError], { failOnAuditError });
    assert.equal(audit.calls, 1);
    assert.equal(audit.result.providerStop, unknownError);
    assert.equal(audit.result.text, '本文です。');

    const fix = await run(['bad', unknownError], { failOnAuditError });
    assert.equal(fix.calls, 2);
    assert.equal(fix.result.providerStop, unknownError);
    assert.equal(fix.result.remainingCriticalCount, 1);
  }
  // Ordinary audit failures keep their existing behavior.
  await assert.rejects(run([new Error('HTTP 503')], { failOnAuditError: true }), /矛盾検査APIエラー/);
  const skipped = (await run([new Error('HTTP 503')], {})).result;
  assert.equal(skipped.providerStop, undefined);
  // An audit that did not finish is never the same as "no contradictions".
  assert.equal(skipped.auditIncomplete, true);
  assert.equal((await run(['unreadable'], {})).result.auditIncomplete, true);
  assert.equal((await run(['bad', new Error('HTTP 503')], {})).result.auditIncomplete, true);
  assert.equal((await run(['ok'], {})).result.auditIncomplete, undefined);
});

test('a stopped chapter is saved and paused without the next chapter or evaluation', async () => {
  const build = new Function('F', 'ke', 'Ge', 'wp', 'Jt', 'rp', 'rr', 'Wh', 'bp', 'op', 's', 'gt', 'document',
    `${between('function ri(e)', 'function Zh(')};return $p;`);
  const run = async novel => {
    const sent = [];
    const logs = [];
    const advance = build(text => logs.push(text), () => {}, () => {}, async () => {}, async () => sent.push('next'),
      async () => { sent.push('evaluation'); }, () => {}, () => ({}), () => {}, () => '', { apiKey: 'k' }, () => {},
      { getElementById: () => null, querySelector: () => null });
    await advance(novel, novel.currentChapter);
    return { sent, logs: logs.join('\n'), novel };
  };
  const stopped = await run({ active: true, isPaused: false, currentChapter: 1, totalChapters: 3, providerStop: unknownError });
  assert.deepEqual(stopped.sent, []);
  assert.equal(stopped.novel.isPaused, true);
  assert.match(stopped.logs, /結果不明/);
  const finished = await run({ active: true, currentChapter: 3, totalChapters: 3, providerStop: unknownError });
  assert.deepEqual(finished.sent, []);
  assert.deepEqual((await run({ active: true, currentChapter: 1, totalChapters: 3 })).sent, ['next']);
  assert.deepEqual((await run({ active: true, currentChapter: 3, totalChapters: 3 })).sent, ['evaluation']);
});

test('both chapter rebuild loops exclude a provider stop', () => {
  assert.match(legacy, /if\(K&&G<j&&!s\.longNovel\.providerStop&&!isProviderStop\(M\)\)/);
  assert.match(legacy, /if\(T&&K<H&&!n\.providerStop&&!isProviderStop\(I\)\)/);
});

test('a provider stop prevents the automatic review until the user starts again', async () => {
  const makeNode = (extra = {}) => {
    const listeners = {};
    return { textContent: '', innerHTML: '', dataset: {}, disabled: false,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, removeEventListener() {}, querySelector: () => null,
      addEventListener: (type, fn) => { listeners[type] = fn; }, fire: type => listeners[type]?.({}), ...extra };
  };
  const run = async stop => {
    const nodes = Object.fromEntries(['btn-longify-beta', 'longify-beta', 'btn-generate', 'settings', 'output', 'longify-beta-review', 'longify-beta-status']
      .map(id => [id, makeNode()]));
    const doc = { documentElement: { dataset: { providerStop: 'draft', providerStopCode: 'OLD' } }, defaultView: { MutationObserver: class { observe() {} disconnect() {} } },
      getElementById: id => nodes[id] ?? null, querySelector: () => ({ dataset: { v: 'short_short' }, textContent: 'ショート' }) };
    let poll;
    let calls = 0;
    const dispose = installEditorialBrushupRuntime({ doc, callAi: async () => { calls += 1; throw new Error('test stop'); },
      timers: { setInterval: fn => { poll = fn; return 1; }, clearInterval() {}, setTimeout: fn => setTimeout(fn, 0) } });
    nodes['btn-generate'].fire('click');
    assert.equal(doc.documentElement.dataset.providerStop, undefined, 'a new generation clears the previous stop');
    nodes.output.textContent = `${'彼女は改札で立ち止まり、切符を確かめた。'.repeat(80)}`;
    if (stop) Object.assign(doc.documentElement.dataset, { providerStop: 'draft', providerStopCode: 'PROVIDER_RESULT_UNKNOWN' });
    poll();
    await new Promise(resolve => setTimeout(resolve, 10));
    dispose();
    return { calls, status: nodes['longify-beta-status'].textContent };
  };
  const stopped = await run(true);
  assert.equal(stopped.calls, 0);
  assert.match(stopped.status, /送信を停止/);
  assert.ok((await run(false)).calls > 0, 'ordinary generations still start the automatic review');
});
