import test from 'node:test';
import assert from 'node:assert/strict';

import {
  Gd,
  Gt,
  cf,
  lf,
  of,
  rf,
  sf,
  yt,
} from '../src/providerClients.js';
import {
  callGenerativeAI,
  callGenerativeAIMultimodal,
  callGenerativeAIStream,
  callGenerativeAIVision,
} from '../src/api.js';
import {
  resetSelectedOpenAIModelId,
  setSelectedOpenAIModelId,
} from '../src/openAiModelCatalog.js';
import { runEditorialReview } from '../src/editorialBrushupRuntime.js';
import { createNanoCharacterHandoff } from '../src/nanoCharacterHandoff.js';
import { scenarioFixture } from '../scripts/fixtures/nanoScenarioFixture.mjs';

const OPENAI_KEY = 'sk-unit-test-secret-0000000000009999';
const GEMINI_KEY = 'AIzaSyUnitTestSecretKey000000000009999';
const TEST_IMAGE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function jsonErrorResponse(status, payload, statusText = 'Error') {
  return new Response(JSON.stringify(payload), {
    status,
    statusText,
    headers: { 'content-type': 'application/json' },
  });
}

function verificationBlockedResponse() {
  return jsonErrorResponse(403, { error: { message: 'request-not-allowed' } }, 'Forbidden');
}

function assertVerificationGuidance(message) {
  assert.match(message, /検証環境|送信が許可されていません/);
  assert.match(message, /生成許可/);
  assert.match(message, /開き直/);
  assert.doesNotMatch(message, /API\s*Keyが無効|APIキーが無効|使用回数の上限|Quota Exceeded/i);
  assert.doesNotMatch(message, /request-not-allowed/);
}

function assertNoSecretOrRawBodyLeak(message, forbiddenTokens = []) {
  assert.ok(!message.includes(OPENAI_KEY), 'must not leak OpenAI API key');
  assert.ok(!message.includes(GEMINI_KEY), 'must not leak Gemini API key');
  for (const token of forbiddenTokens) {
    assert.ok(!message.includes(token), `must not leak raw token: ${token}`);
  }
}

test('providerClients OpenAI routes stop after 1 attempt on verification 403 request-not-allowed', async t => {
  resetSelectedOpenAIModelId();
  const cases = [
    { name: 'Gt (Responses default)', run: () => Gt(OPENAI_KEY, 'gpt-6-luna', 'story prompt') },
    { name: 'yt (Responses stream default)', run: () => yt(OPENAI_KEY, 'gpt-6-luna', 'story prompt', () => {}) },
    { name: 'yt (Responses SSE stream)', run: () => yt(OPENAI_KEY, 'gpt-6-luna', 'story prompt', () => {}, null, { openAiResponsesStream: true }) },
    { name: 'of (Chat Completions)', run: () => of(OPENAI_KEY, 'story prompt', null, { openAiResponsesBeta: false }) },
    { name: 'cf (Chat Completions stream)', run: () => cf(OPENAI_KEY, 'story prompt', () => {}, null, { openAiResponsesBeta: false }) },
    { name: 'Gd/rf (OpenAI vision)', run: () => Gd(OPENAI_KEY, 'describe image', TEST_IMAGE, 'image/png') },
    { name: 'lf/sf (OpenAI multimodal)', run: () => lf(OPENAI_KEY, 'describe images', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
  ];

  for (const item of cases) {
    await t.test(item.name, async st => {
      let calls = 0;
      const modelsSeen = [];
      st.mock.method(globalThis, 'fetch', async (_url, init) => {
        calls += 1;
        const body = init?.body ? JSON.parse(init.body) : {};
        modelsSeen.push(body.model);
        return verificationBlockedResponse();
      });

      await assert.rejects(item.run, err => {
        assertVerificationGuidance(err.message);
        assertNoSecretOrRawBodyLeak(err.message);
        return true;
      });
      assert.equal(calls, 1, `${item.name} must stop after 1 attempt`);
      assert.deepEqual(modelsSeen, ['gpt-6-luna']);
    });
  }
});

test('providerClients respects selected OpenAI model and stops in 1 attempt on verification 403 request-not-allowed', async t => {
  setSelectedOpenAIModelId('gpt-6.2-sol');
  try {
    let calls = 0;
    const modelsSeen = [];
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
      calls += 1;
      modelsSeen.push(JSON.parse(init.body).model);
      return verificationBlockedResponse();
    });

    await assert.rejects(
      () => yt(OPENAI_KEY, 'gpt-6.2-sol', 'prompt', () => {}),
      err => {
        assertVerificationGuidance(err.message);
        return true;
      },
    );
    assert.equal(calls, 1);
    assert.deepEqual(modelsSeen, ['gpt-6.2-sol']);
  } finally {
    resetSelectedOpenAIModelId();
  }
});

test('providerClients Gemini routes stop after 1 attempt on verification 403 request-not-allowed without diagnosis', async t => {
  const cases = [
    { name: 'Gt (Gemini text)', run: () => Gt(GEMINI_KEY, 'gemini-helium', 'story prompt') },
    { name: 'yt (Gemini stream)', run: () => yt(GEMINI_KEY, 'gemini-helium', 'story prompt', () => {}) },
    { name: 'Gd (Gemini vision)', run: () => Gd(GEMINI_KEY, 'describe image', TEST_IMAGE, 'image/png') },
    { name: 'lf (Gemini multimodal)', run: () => lf(GEMINI_KEY, 'describe images', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
  ];

  for (const item of cases) {
    await t.test(item.name, async st => {
      let calls = 0;
      st.mock.method(globalThis, 'fetch', async () => {
        calls += 1;
        return verificationBlockedResponse();
      });

      await assert.rejects(item.run, err => {
        assertVerificationGuidance(err.message);
        assertNoSecretOrRawBodyLeak(err.message);
        return true;
      });
      assert.equal(calls, 1, `${item.name} must stop after 1 attempt without fallback or diagnosis`);
    });
  }
});

test('src/api.js OpenAI and Gemini routes stop after 1 attempt on verification 403 request-not-allowed', async t => {
  resetSelectedOpenAIModelId();
  const cases = [
    { name: 'callGenerativeAI (OpenAI)', run: () => callGenerativeAI(OPENAI_KEY, 'gpt-6-luna', 'story prompt') },
    { name: 'callGenerativeAIStream (OpenAI)', run: () => callGenerativeAIStream(OPENAI_KEY, 'gpt-6-luna', 'story prompt', () => {}) },
    { name: 'callGenerativeAIVision (OpenAI)', run: () => callGenerativeAIVision(OPENAI_KEY, 'describe', TEST_IMAGE, 'image/png') },
    { name: 'callGenerativeAIMultimodal (OpenAI)', run: () => callGenerativeAIMultimodal(OPENAI_KEY, 'describe', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
    { name: 'callGenerativeAI (Gemini)', run: () => callGenerativeAI(GEMINI_KEY, 'gemini-helium', 'story prompt') },
    { name: 'callGenerativeAIStream (Gemini)', run: () => callGenerativeAIStream(GEMINI_KEY, 'gemini-helium', 'story prompt', () => {}) },
    { name: 'callGenerativeAIVision (Gemini)', run: () => callGenerativeAIVision(GEMINI_KEY, 'describe', TEST_IMAGE, 'image/png') },
    { name: 'callGenerativeAIMultimodal (Gemini)', run: () => callGenerativeAIMultimodal(GEMINI_KEY, 'describe', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
  ];

  for (const item of cases) {
    await t.test(item.name, async st => {
      let calls = 0;
      st.mock.method(globalThis, 'fetch', async () => {
        calls += 1;
        return verificationBlockedResponse();
      });

      await assert.rejects(item.run, err => {
        assertVerificationGuidance(err.message);
        assertNoSecretOrRawBodyLeak(err.message);
        return true;
      });
      assert.equal(calls, 1, `${item.name} must stop after 1 attempt`);
    });
  }
});

test('general OpenAI failures never falsely assert invalid API key or usage limit and never leak raw body or secrets', async t => {
  resetSelectedOpenAIModelId();
  const rawLeak = 'SENSITIVE_UPSTREAM_BODY_MARKER_771';
  const scenarios = [
    {
      name: 'general HTTP 403 (non verification)',
      responder: () => jsonErrorResponse(403, { error: { message: `org restricted ${rawLeak} ${OPENAI_KEY}` } }, 'Forbidden'),
      expectedPattern: /権限エラー|HTTP 403/,
      forbiddenPattern: /API\s*Keyが無効|APIキーが無効|使用回数の上限|Quota Exceeded|生成許可を有効にした検証環境/i,
    },
    {
      name: 'HTTP 503 server error',
      responder: () => jsonErrorResponse(503, { error: { message: `upstream overloaded ${rawLeak} ${OPENAI_KEY}` } }, 'Service Unavailable'),
      expectedPattern: /サーバーエラー|HTTP 503/,
      forbiddenPattern: /API\s*Keyが無効|APIキーが無効|使用回数の上限|Quota Exceeded/i,
    },
    {
      name: 'HTTP 404 model not found',
      responder: () => jsonErrorResponse(404, { error: { message: `model missing ${rawLeak} ${OPENAI_KEY}` } }, 'Not Found'),
      expectedPattern: /モデルエラー|HTTP 404/,
      forbiddenPattern: /API\s*Keyが無効|APIキーが無効|使用回数の上限|Quota Exceeded/i,
    },
    {
      name: 'network error',
      responder: async () => { throw new Error(`socket hang up ${rawLeak} ${OPENAI_KEY}`); },
      expectedPattern: /接続エラー/,
      forbiddenPattern: /API\s*Keyが無効|APIキーが無効|使用回数の上限|Quota Exceeded/i,
    },
  ];

  const entrypoints = [
    { name: 'providerClients.Gt', run: () => Gt(OPENAI_KEY, 'gpt-6-luna', 'prompt') },
    { name: 'providerClients.yt', run: () => yt(OPENAI_KEY, 'gpt-6-luna', 'prompt', () => {}) },
    { name: 'providerClients.rf', run: () => rf(OPENAI_KEY, 'prompt', TEST_IMAGE, 'image/png') },
    { name: 'providerClients.sf', run: () => sf(OPENAI_KEY, 'prompt', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
    { name: 'api.callGenerativeAI', run: () => callGenerativeAI(OPENAI_KEY, 'gpt-6-luna', 'prompt') },
    { name: 'api.callGenerativeAIStream', run: () => callGenerativeAIStream(OPENAI_KEY, 'gpt-6-luna', 'prompt', () => {}) },
    { name: 'api.callGenerativeAIVision', run: () => callGenerativeAIVision(OPENAI_KEY, 'prompt', TEST_IMAGE, 'image/png') },
    { name: 'api.callGenerativeAIMultimodal', run: () => callGenerativeAIMultimodal(OPENAI_KEY, 'prompt', [{ base64: TEST_IMAGE, mimeType: 'image/png' }]) },
  ];

  for (const scenario of scenarios) {
    for (const entry of entrypoints) {
      await t.test(`${entry.name} / ${scenario.name}`, async st => {
        st.mock.method(globalThis, 'fetch', scenario.responder);
        await assert.rejects(entry.run, err => {
          assert.match(err.message, scenario.expectedPattern);
          assert.doesNotMatch(err.message, scenario.forbiddenPattern);
          assertNoSecretOrRawBodyLeak(err.message, [rawLeak]);
          return true;
        });
      });
    }
  }
});

test('actual 401 and 429 keep accurate authentication and limit messages without leaking raw body or secrets', async t => {
  resetSelectedOpenAIModelId();
  const rawLeak = 'SENSITIVE_AUTH_QUOTA_BODY_882';
  const entrypoints = [
    { name: 'providerClients.Gt', run: () => Gt(OPENAI_KEY, 'gpt-6-luna', 'prompt') },
    { name: 'providerClients.yt', run: () => yt(OPENAI_KEY, 'gpt-6-luna', 'prompt', () => {}) },
    { name: 'providerClients.Gd', run: () => Gd(OPENAI_KEY, 'prompt', TEST_IMAGE, 'image/png') },
    { name: 'api.callGenerativeAI', run: () => callGenerativeAI(OPENAI_KEY, 'gpt-6-luna', 'prompt') },
    { name: 'api.callGenerativeAIStream', run: () => callGenerativeAIStream(OPENAI_KEY, 'gpt-6-luna', 'prompt', () => {}) },
  ];

  for (const entry of entrypoints) {
    await t.test(`${entry.name} / 401`, async st => {
      st.mock.method(globalThis, 'fetch', () => jsonErrorResponse(401, {
        error: { message: `Incorrect API key ${OPENAI_KEY} ${rawLeak}`, code: 'invalid_api_key' },
      }, 'Unauthorized'));
      await assert.rejects(entry.run, err => {
        assert.match(err.message, /認証エラー/);
        assert.match(err.message, /401/);
        assert.doesNotMatch(err.message, /使用回数の上限|429/);
        assertNoSecretOrRawBodyLeak(err.message, [rawLeak]);
        return true;
      });
    });

    await t.test(`${entry.name} / 429`, async st => {
      st.mock.method(globalThis, 'fetch', () => jsonErrorResponse(429, {
        error: { message: `Rate limit reached ${OPENAI_KEY} ${rawLeak}`, code: 'rate_limit_exceeded' },
      }, 'Too Many Requests'));
      await assert.rejects(entry.run, err => {
        assert.match(err.message, /API制限/);
        assert.match(err.message, /429/);
        assert.doesNotMatch(err.message, /認証エラー|401/);
        assertNoSecretOrRawBodyLeak(err.message, [rawLeak]);
        return true;
      });
    });
  }
});

test('OpenAI model fallback remains intact for 429 and 503 when a subsequent model succeeds', async t => {
  resetSelectedOpenAIModelId();
  for (const status of [429, 503]) {
    await t.test(`Gt fallback after HTTP ${status}`, async st => {
      let calls = 0;
      const models = [];
      st.mock.method(globalThis, 'fetch', async (_url, init) => {
        calls += 1;
        const body = JSON.parse(init.body);
        models.push(body.model);
        if (calls === 1) {
          return jsonErrorResponse(status, { error: { message: 'temporary issue' } });
        }
        return new Response(JSON.stringify({ output_text: 'fallback succeeded' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      });

      const result = await Gt(OPENAI_KEY, 'gpt-6-luna', 'prompt');
      assert.equal(result.text, 'fallback succeeded');
      assert.equal(result.usedModel, 'gpt-5.6-luna (Responses beta)');
      assert.deepEqual(models, ['gpt-6-luna', 'gpt-5.6-luna']);
    });
  }
});

test('qualityBoost fetch wrapper never rewrites or destroys non-OK stream responses', async () => {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const originalCalls = [];

  globalThis.document = {
    documentElement: { dataset: {} },
    querySelector(selector) {
      if (selector === '#mode-chips button.active') {
        return { dataset: { v: 'medium' }, textContent: 'medium' };
      }
      return null;
    },
    getElementById(id) {
      if (id === 'mode-custom') return { value: 'medium' };
      return null;
    },
  };

  globalThis.window = {
    fetch: async (input, init = {}) => {
      originalCalls.push({ input: String(input), body: typeof init.body === 'string' ? JSON.parse(init.body) : {} });
      return verificationBlockedResponse();
    },
  };

  try {
    await import(`../src/qualityBoost.js?error-guard=${Date.now()}`);

    const openAiResp = await window.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-6-luna',
        stream: true,
        messages: [{ role: 'user', content: 'mode: medium\nWrite a medium story.' }],
      }),
    });
    assert.equal(openAiResp.ok, false);
    assert.equal(openAiResp.status, 403);
    assert.deepEqual(await openAiResp.json(), { error: { message: 'request-not-allowed' } });
    assert.equal(originalCalls.length, 1, 'OpenAI 403 stream response must not trigger qualityBoost rewrite fetch');

    originalCalls.length = 0;
    const geminiResp = await window.fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:streamGenerateContent?alt=sse', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'mode: medium\nWrite a medium story.' }] }],
      }),
    });
    assert.equal(geminiResp.ok, false);
    assert.equal(geminiResp.status, 403);
    assert.deepEqual(await geminiResp.json(), { error: { message: 'request-not-allowed' } });
    assert.equal(originalCalls.length, 1, 'Gemini 403 stream response must not trigger qualityBoost rewrite fetch');
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
  }
});

test('auxiliary editorial review and STEP1 character handoff stop after 1 attempt on verification 403 request-not-allowed', async t => {
  resetSelectedOpenAIModelId();
  let calls = 0;
  const routeEvents = [];
  const prevDispatch = globalThis.dispatchEvent;
  const prevCustomEvent = globalThis.CustomEvent;
  globalThis.CustomEvent = class extends Event {
    constructor(type, init = {}) {
      super(type);
      this.detail = init.detail;
    }
  };
  globalThis.dispatchEvent = event => {
    if (event?.type === 'story-maker:openai-model-route') routeEvents.push(event.detail);
    return true;
  };
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return verificationBlockedResponse();
  });

  try {
    await assert.rejects(
      () => runEditorialReview({
        text: 'タイトル: テスト\n\nこれは十分な長さの本文です。'.repeat(10),
        mode: 'short_short',
        modeLabel: 'ショート',
        callAi: prompt => Gt(OPENAI_KEY, 'gpt-6-luna', prompt),
        requireStructured: true,
      }),
      err => {
        assertVerificationGuidance(err.message);
        return true;
      },
    );
    assert.equal(calls, 1, 'editorial review must not retry on verification 403 request-not-allowed');
    assert.deepEqual(routeEvents.map(e => `${e.phase}:${e.modelId}`), ['trying:gpt-6-luna']);

    calls = 0;
    const states = [];
    const sampleScenario = scenarioFixture({ count: 6 });

    const handoff = createNanoCharacterHandoff({
      getInput: () => ({
        mode: '4koma_scenario',
        source: sampleScenario,
        busy: false,
        settled: true,
        characters: [{ name: '係員', note: '', characterSheetImported: false }],
      }),
      callAi: prompt => Gt(OPENAI_KEY, 'gpt-6-luna', prompt),
      onState: next => states.push(next),
    });
    await handoff.sync();
    assert.equal(calls, 1, 'STEP1 character handoff must stop after 1 attempt on verification 403 request-not-allowed');
    const finalState = states.at(-1);
    assert.equal(finalState?.phase, 'failed');
    assertVerificationGuidance(finalState?.error || '');
  } finally {
    globalThis.dispatchEvent = prevDispatch;
    globalThis.CustomEvent = prevCustomEvent;
  }
});
