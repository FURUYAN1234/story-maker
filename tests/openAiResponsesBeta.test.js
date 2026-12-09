import assert from 'node:assert/strict';
import {
  buildOpenAiResponsesRequestBody,
  extractOpenAiResponsesText,
  resolveLongOutputOptions,
  resolveOpenAiResponsesBetaConfig,
} from '../src/openAiResponsesBeta.js';
import {
  resetSelectedOpenAIModelId,
  setSelectedOpenAIModelId,
} from '../src/openAiModelCatalog.js';
import { Gt, yt } from '../src/providerClients.js';
import { runLongifyBeta } from '../src/longifyBeta.js';

function fakeRuntime(search) {
  return {
    location: {
      search,
    },
  };
}

function streamFromText(parts) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const part of parts) {
        controller.enqueue(encoder.encode(part));
      }
      controller.close();
    },
  });
}

assert.equal(resolveLongOutputOptions('通常本文', { timeoutMs: 300000 }).timeoutMs, 300000);
assert.equal(resolveLongOutputOptions('【長編（10000字）直接生成契約】\n本文', { timeoutMs: 300000 }).timeoutMs, 600000);
assert.equal(resolveLongOutputOptions('講評', { timeoutMs: 120000, editorialStage: 'review' }).timeoutMs, 120000);

const enabledConfig = resolveOpenAiResponsesBetaConfig(
  { openAiResponsesBetaAllowed: true },
  fakeRuntime('?gpt5xBeta=1')
);
assert.equal(enabledConfig.enabled, true);
assert.deepEqual(enabledConfig.models, [
  'gpt-6-luna',
  'gpt-5.6-luna',
]);

const defaultConfig = resolveOpenAiResponsesBetaConfig({}, fakeRuntime(''));
assert.equal(defaultConfig.enabled, true);
assert.equal(defaultConfig.source, 'default');
assert.equal(defaultConfig.models[0], 'gpt-6-luna');

for (const id of ['gpt-6.2-sol', 'gpt-6.2-astra']) {
  setSelectedOpenAIModelId(id);
  const config = resolveOpenAiResponsesBetaConfig({}, fakeRuntime(''));
  const body = buildOpenAiResponsesRequestBody(config.models[0], 'test');
  assert.equal(body.model, id);
  assert.equal(body.temperature, undefined);
  assert.equal(body.reasoning?.effort, undefined);
}
resetSelectedOpenAIModelId();

const explicitModelConfig = resolveOpenAiResponsesBetaConfig(
  { openAiResponsesBetaAllowed: true },
  fakeRuntime('?gpt5xBeta=1&gpt5xModel=gpt-5.6-terra')
);
assert.equal(explicitModelConfig.enabled, true);
assert.deepEqual(explicitModelConfig.models.slice(0, 2), ['gpt-5.6-terra', 'gpt-6-luna']);

const queryModelPriorityConfig = resolveOpenAiResponsesBetaConfig(
  { openAiResponsesBetaAllowed: true, openAiResponsesModels: ['gpt-5.4-mini'] },
  fakeRuntime('?gpt5xBeta=1&gpt5xModel=gpt-5.5')
);
assert.equal(queryModelPriorityConfig.enabled, true);
assert.deepEqual(queryModelPriorityConfig.models.slice(0, 2), ['gpt-5.5', 'gpt-5.4-mini']);

const blockedConfig = resolveOpenAiResponsesBetaConfig({ openAiResponsesBeta: false }, fakeRuntime('?gpt5xBeta=1'));
assert.equal(blockedConfig.enabled, false);

const jsonBody = buildOpenAiResponsesRequestBody(
  'gpt-5.5',
  'prompt',
  { responseMimeType: 'application/json', maxTokens: 123, temperature: 1 },
  false
);
assert.equal(jsonBody.model, 'gpt-5.5');
assert.deepEqual(jsonBody.input, [{ role: 'user', content: 'prompt' }]);
assert.equal(jsonBody.max_output_tokens, 123);
assert.equal(jsonBody.text.format.type, 'json_object');
assert.equal(jsonBody.stream, undefined);
assert.equal(jsonBody.temperature, undefined);

assert.equal(extractOpenAiResponsesText({ output_text: 'beta body' }), 'beta body');
assert.equal(
  extractOpenAiResponsesText({
    output: [
      {
        content: [{ type: 'output_text', text: 'nested body' }],
      },
    ],
  }),
  'nested body'
);

const originalFetch = globalThis.fetch;

let capturedRequest = null;
globalThis.fetch = async (url, init) => {
  capturedRequest = { url: String(url), init };
  return {
    ok: true,
    json: async () => ({ output_text: 'beta text' }),
  };
};

try {
  const result = await Gt('sk-unit-test-key-000000000000', 'gpt-4.1', 'prompt', null, {
    openAiResponsesBeta: true,
    openAiResponsesModels: ['gpt-5.5'],
    maxTokens: 77,
  });
  assert.equal(result.text, 'beta text');
  assert.equal(result.usedModel, 'gpt-5.5 (Responses beta)');
  assert.match(capturedRequest.url, /\/v1\/responses$/);
  const body = JSON.parse(capturedRequest.init.body);
  assert.equal(body.model, 'gpt-5.5');
  assert.equal(body.max_output_tokens, 77);
} finally {
  globalThis.fetch = originalFetch;
}

const requestedUrls = [];
globalThis.fetch = async (url) => {
  requestedUrls.push(String(url));
  if (requestedUrls.length === 1) {
    return {
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ error: { message: 'model not available' } }),
    };
  }
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: 'stable fallback' }, finish_reason: 'stop' }],
    }),
  };
};

try {
  const result = await Gt('sk-unit-test-key-000000000000', 'gpt-4.1', 'prompt', null, {
    openAiResponsesBeta: true,
    openAiResponsesModels: ['gpt-5.5'],
    maxTokens: 77,
  });
  assert.equal(result.text, 'stable fallback');
  assert.equal(result.usedModel, 'gpt-6-luna');
  assert.match(requestedUrls[0], /\/v1\/responses$/);
  assert.match(requestedUrls.at(-1), /\/v1\/chat\/completions$/);
} finally {
  globalThis.fetch = originalFetch;
}

globalThis.fetch = async (url, init) => {
  capturedRequest = { url: String(url), init };
  return {
    ok: true,
    json: async () => ({ output_text: 'nonstream body' }),
  };
};

try {
  const chunks = [];
  const result = await yt(
    'sk-unit-test-key-000000000000',
    'gpt-4.1',
    'prompt',
    chunk => chunks.push(chunk),
    null,
    {
      openAiResponsesBeta: true,
      openAiResponsesModels: ['gpt-5.5'],
      maxTokens: 64,
    }
  );
  assert.equal(result.usedModel, 'gpt-5.5 (Responses beta)');
  assert.deepEqual(chunks, [{ text: 'nonstream body', isThought: false }]);
  const body = JSON.parse(capturedRequest.init.body);
  assert.equal(body.stream, undefined);
} finally {
  globalThis.fetch = originalFetch;
}

globalThis.fetch = async (url, init) => {
  capturedRequest = { url: String(url), init };
  return {
    ok: true,
    body: streamFromText([
      'data: {"type":"response.output_text.delta","delta":"hel"}\n\n',
      'data: {"type":"response.output_text.delta","delta":"lo"}\n\n',
      'data: {"type":"response.completed"}\n\n',
    ]),
  };
};

try {
  const chunks = [];
  const result = await yt(
    'sk-unit-test-key-000000000000',
    'gpt-4.1',
    'prompt',
    chunk => chunks.push(chunk),
    null,
    {
      openAiResponsesBeta: true,
      openAiResponsesModels: ['gpt-5.5'],
      openAiResponsesStream: true,
      maxTokens: 64,
    }
  );
  assert.equal(result.usedModel, 'gpt-5.5 (Responses beta)');
  assert.deepEqual(chunks, [
    { text: 'hel', isThought: false },
    { text: 'lo', isThought: false },
  ]);
  assert.match(capturedRequest.url, /\/v1\/responses$/);
  const body = JSON.parse(capturedRequest.init.body);
  assert.equal(body.stream, true);
} finally {
  globalThis.fetch = originalFetch;
}

globalThis.fetch = async () => ({
  ok: true,
  body: streamFromText([
    'data: {"type":"response.completed","response":{"output_text":"completed body"}}\n\n',
  ]),
});

try {
  const chunks = [];
  const result = await yt(
    'sk-unit-test-key-000000000000',
    'gpt-4.1',
    'prompt',
    chunk => chunks.push(chunk),
    null,
    {
      openAiResponsesBeta: true,
      openAiResponsesModels: ['gpt-5.5'],
      openAiResponsesStream: true,
      maxTokens: 64,
    }
  );
  assert.equal(result.usedModel, 'gpt-5.5 (Responses beta)');
  assert.deepEqual(chunks, [{ text: 'completed body', isThought: false }]);
} finally {
  globalThis.fetch = originalFetch;
}

globalThis.fetch = async () => ({
  ok: true,
  body: streamFromText([
    'event: response.output_text.delta\n',
    'data: {"delta":"event "}\n\n',
    'event: response.output_text.delta\n',
    'data: {"delta":"stream"}\n\n',
    'event: response.completed\n',
    'data: {"response":{"output_text":"event stream"}}\n\n',
  ]),
});

try {
  const chunks = [];
  const result = await yt(
    'sk-unit-test-key-000000000000',
    'gpt-4.1',
    'prompt',
    chunk => chunks.push(chunk),
    null,
    {
      openAiResponsesBeta: true,
      openAiResponsesModels: ['gpt-5.5'],
      openAiResponsesStream: true,
      maxTokens: 64,
    }
  );
  assert.equal(result.usedModel, 'gpt-5.5 (Responses beta)');
  assert.deepEqual(chunks, [
    { text: 'event ', isThought: false },
    { text: 'stream', isThought: false },
  ]);
} finally {
  globalThis.fetch = originalFetch;
}

const ledgerSeed = [
  '灯台の手紙',
  '夜明け前、郵便局員の澪は港の古いポストから差出人の書いていない封筒を見つけた。宛先は今日で閉じる灯台だった。',
  '町の人に灯台の鍵を返すように頼まれた澪は、海沿いの坂を登った。門の前で待っていた父の友人は、封筒を台所で開けてほしいと頼んだ。',
  '中には港で働いていた人々の名前と、手紙を受け取った場所の地図が入っていた。一番古い印の横に、父の筆跡で澪の名前が書いてあった。',
  '澪は手紙を窓際に置いて、同じ場所に便箋を添えた。次に来た人が続きを書けるよう、昼に展示室へ地図を届けることを約束した。',
  '翌朝になると、灯台の下に新しい郵便受けが設けられた。父の友人が最初の手紙を投函し、澪はその音を聞いてから仕事へ向かった。',
].join('\n\n');

for (const status of ['incomplete', 'completed']) {
  const controller = new AbortController();
  let enteredChapter = false;
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push(JSON.parse(init.body));
    assert.match(String(url), /\/v1\/responses$/);
    if (requests.length === 2) controller.abort();
    return Response.json({
      status,
      incomplete_details: status === 'incomplete' ? { reason: 'max_output_tokens' } : null,
      output_text: '人物と結末の条件を含む台帳。',
    });
  };
  try {
    const run = runLongifyBeta({
      storyText: ledgerSeed,
      apiKey: 'sk-unit-test-key-000000000000',
      signal: controller.signal,
      onStage(event) {
        if (event.phase === 'chapter') {
          enteredChapter = true;
        }
      },
    });
    if (status === 'incomplete') {
      await assert.rejects(run, /OpenAI Responses: incomplete \(max_output_tokens\)/);
      assert.equal(enteredChapter, false, 'an incomplete ledger must not start the next chapter');
      assert.equal(requests.length, 1);
    } else {
      await assert.rejects(run);
      assert.equal(enteredChapter, true, 'a completed ledger reaches the chapter generator');
      assert.equal(requests.length, 2);
      assert.equal(requests[1].max_output_tokens, 7855);
    }
    assert.equal(requests[0].model, 'gpt-6-luna');
    assert.equal(requests[0].max_output_tokens, 16384);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

console.log('openAiResponsesBeta tests passed');
