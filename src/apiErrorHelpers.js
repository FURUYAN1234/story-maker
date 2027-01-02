// Shared API error classification helpers used by the legacy runtime.
// The exported short aliases preserve the current legacyMain call sites.

export function toText(value) {
  return String(value || '');
}

export function toLowerText(value) {
  return toText(value).toLowerCase();
}

export function isSafetyError(value) {
  const text = toLowerText(value);
  return text.includes('safety') || text.includes('prohibited') || text.includes('block');
}

export function isQuotaError(value) {
  const text = toLowerText(value);
  return text.includes('quota') ||
    text.includes('429') ||
    text.includes('resource exhausted') ||
    text.includes('rate limit') ||
    text.includes('billing') ||
    text.includes('limit exceeded');
}

export function isAuthError(value) {
  const text = toLowerText(value);
  return text.includes('api key not valid') ||
    text.includes('api_key_invalid') ||
    text.includes('invalid api key') ||
    text.includes('invalid_api_key') ||
    text.includes('unauthenticated') ||
    text.includes('authentication') ||
    text.includes('401') ||
    text.includes('invalid authentication') ||
    (text.includes('permission denied') && (text.includes('api key') || text.includes('credential') || text.includes('auth')));
}

export function hasAvailableModels(value) {
  return toText(value).includes('Available Models:');
}

export function isModelOrRequestError(value) {
  const text = toLowerText(value);
  return text.includes('404') ||
    text.includes('not found') ||
    text.includes('not supported') ||
    text.includes('model') ||
    text.includes('bad request') ||
    text.includes('invalid argument') ||
    text.includes('invalid_argument') ||
    text.includes('thinkingconfig') ||
    text.includes('thinking_config') ||
    text.includes('generatecontent') ||
    text.includes('streamgeneratecontent');
}

export function buildApiFailureMessage(label, diagnosis, details, options = {}) {
  const diagnosisText = toText(diagnosis);
  const detailText = Array.isArray(details) ? details.join('\n') : toText(details);
  const diagnosisLooksAvailable = hasAvailableModels(diagnosisText);
  const detailBlock = detailText ? `\n\n[各モデルのエラー詳細]\n${detailText}` : '';

  if (options.safety || isSafetyError(diagnosisText) || isSafetyError(detailText)) {
    return options.vision ?
      '【コンテンツ制限】画像が安全フィルターによりブロックされました。別の画像をお試しください。' :
      '【コンテンツ制限】安全フィルターによりブロックされました。言い回しを変更してください。';
  }

  if (options.quota || isQuotaError(diagnosisText) || isQuotaError(detailText)) {
    return '【API制限】使用回数の上限に達しました。しばらく時間を置いてから再試行してください。';
  }

  if (isAuthError(diagnosisText) || (options.auth && !diagnosisLooksAvailable && !isModelOrRequestError(detailText))) {
    return '【認証エラー】APIキーが無効です。正しいキーを設定してください。';
  }

  if (diagnosisLooksAvailable || isModelOrRequestError(diagnosisText) || isModelOrRequestError(detailText)) {
    return `【モデル/リクエストエラー】APIキーは保存されていますが、利用可能モデルまたは送信形式で失敗しました。\n診断: ${diagnosisText}${detailBlock}`;
  }

  return `${label}: ${diagnosisText}${detailBlock}`;
}

export const VERIFICATION_REQUEST_NOT_ALLOWED_CODE = 'VERIFICATION_REQUEST_NOT_ALLOWED';
export const VERIFICATION_REQUEST_NOT_ALLOWED_MESSAGE =
  '【送信制限】現在の検証環境ではAI生成リクエストの送信が許可されていないか、生成許可が失効しています（HTTP 403）。生成許可を有効にした検証環境で開き直してから再実行してください。';

export function isVerificationRequestNotAllowed(status, payload) {
  if (Number(status) !== 403 || !payload) return false;
  if (typeof payload === 'string') {
    return payload.trim().toLowerCase() === 'request-not-allowed';
  }
  if (typeof payload !== 'object') return false;
  const candidates = [
    payload?.error?.message,
    payload?.error?.code,
    typeof payload?.error === 'string' ? payload.error : '',
    payload?.message,
    payload?.code,
  ];
  return candidates.some(value => String(value || '').trim().toLowerCase() === 'request-not-allowed');
}

export function createVerificationRequestNotAllowedError() {
  return Object.assign(new Error(VERIFICATION_REQUEST_NOT_ALLOWED_MESSAGE), {
    terminal: true,
    status: 403,
    code: VERIFICATION_REQUEST_NOT_ALLOWED_CODE,
    category: 'verification-blocked',
  });
}

// The verification relay answers 409 only after a generation request was sent and
// its outcome was lost. Resending could bill twice, so no automatic path may retry.
export const PROVIDER_RESULT_UNKNOWN_CODE = 'PROVIDER_RESULT_UNKNOWN';
export const PROVIDER_RESULT_UNKNOWN_MESSAGE =
  '【結果不明】AI生成リクエストの送信後に応答を確認できませんでした（HTTP 409）。提供元では処理済みの可能性があります。二重課金を避けるため自動の再送を停止しました。再送前に、検証環境のジョブと保存履歴、提供元の利用状況を確認してください。';

// Shown where the cause (lost response or timeout) is no longer known.
export const PROVIDER_RESULT_UNKNOWN_SUMMARY =
  '【結果不明】AI生成リクエストの送信後に応答を確認できませんでした。提供元では処理済みの可能性があります。二重課金を避けるため自動の再送を停止しました。再送前に、ジョブと保存履歴、提供元の利用状況を確認してください。';

export function isProviderResultUnknown(status, payload) {
  if (Number(status) !== 409) return false;
  const message = toText(payload?.error?.message);
  return message.includes('処理結果は不明です') && message.includes('再送前にジョブと保存履歴を確認');
}

export function createProviderResultUnknownError() {
  return Object.assign(new Error(PROVIDER_RESULT_UNKNOWN_MESSAGE), {
    terminal: true,
    status: 409,
    code: PROVIDER_RESULT_UNKNOWN_CODE,
    category: 'result-unknown',
  });
}

// A timeout is not a user cancellation: the provider may still finish and bill the request.
export function createProviderTimeoutError(timeoutMs) {
  const seconds = Number(timeoutMs) > 0 ? `${Number(timeoutMs) / 1000}秒以内に` : '時間内に';
  return Object.assign(new Error(
    `【結果不明】時間切れ：AI生成リクエストの送信後、${seconds}応答を受け取れませんでした。提供元では処理済みの可能性があります。二重課金を避けるため、別モデルへの自動の再送を停止しました。再送前に、ジョブと保存履歴、提供元の利用状況を確認してください。`,
  ), {
    terminal: true,
    status: 0,
    code: PROVIDER_RESULT_UNKNOWN_CODE,
    category: 'timeout',
  });
}

export function isProviderStop(error) {
  return error?.code === PROVIDER_RESULT_UNKNOWN_CODE || error?.code === VERIFICATION_REQUEST_NOT_ALLOWED_CODE;
}

// Errors that no fallback model can resolve: stop after the first request.
export function createProviderStopError(status, payload) {
  if (isVerificationRequestNotAllowed(status, payload)) return createVerificationRequestNotAllowedError();
  if (isProviderResultUnknown(status, payload)) return createProviderResultUnknownError();
  return null;
}

// Keep only the provider status and known reasons; the response text may quote input or secrets.
export function createGeminiHttpError(status, payload, { label = `Gemini HTTP ${Number(status) || 'unknown'}` } = {}) {
  const stop = createProviderStopError(status, payload);
  if (stop) return stop;
  const message = toLowerText(payload?.error?.message);
  const reasons = new Set();
  const providerStatus = toText(payload?.error?.status);
  if (/^[A-Z_]{3,40}$/.test(providerStatus)) reasons.add(providerStatus);
  const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
  if (
    details.some(detail => detail?.reason === 'API_KEY_INVALID')
    || /api key (?:not valid|expired|was reported as leaked)|invalid api key|api_key_invalid/.test(message)
  ) reasons.add('API_KEY_INVALID');
  if (/quota|resource exhausted|rate limit/.test(message)) reasons.add('RESOURCE_EXHAUSTED (quota)');
  if (/safety|prohibited/.test(message)) reasons.add('SAFETY');
  return Object.assign(new Error([label, [...reasons].join(', ')].filter(Boolean).join(' — ')), {
    status: Number(status) || 0,
  });
}

export function describeGeminiDiagnosisError(status, payload) {
  return createProviderStopError(status, payload)?.message || `API Error: ${payload?.error?.message}`;
}

// Diagnosis text shown with a failed generation must not repeat the raw response.
export function publicGeminiDiagnosis(diagnosis) {
  const text = toText(diagnosis);
  if (!/^(?:API Error|Diagnostic Failed):/.test(text)) return text;
  if (isAuthError(text)) return 'API Error: API key not valid';
  if (isQuotaError(text)) return 'API Error: 429 Quota exceeded';
  return 'API Error: モデル一覧を確認できませんでした。';
}

export async function readProviderErrorPayload(response) {
  if (!response) return null;
  if (typeof response.json === 'function') {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  if (typeof response.text === 'function') {
    try {
      return JSON.parse(await response.text());
    } catch {
      return null;
    }
  }
  return null;
}

export function classifyOpenAiHttpStatus(status, payload) {
  const numericStatus = Number(status) || 0;
  if (isVerificationRequestNotAllowed(numericStatus, payload)) return 'verification-blocked';
  if (isProviderResultUnknown(numericStatus, payload)) return 'result-unknown';
  const errorCode = toLowerText(payload?.error?.code || payload?.error?.type || payload?.code);
  if (numericStatus === 401 || errorCode === 'invalid_api_key' || errorCode === 'authentication_error') {
    return 'auth';
  }
  if (
    numericStatus === 429
    || errorCode === 'insufficient_quota'
    || errorCode === 'rate_limit_exceeded'
    || errorCode === 'rate_limit_error'
  ) {
    return 'quota';
  }
  if (numericStatus === 403) return 'forbidden';
  if (numericStatus === 404 || errorCode === 'model_not_found') return 'not_found';
  if (numericStatus === 400 || numericStatus === 422) return 'bad_request';
  if (numericStatus >= 500 && numericStatus < 600) return 'server';
  return 'connection';
}

export function createOpenAiHttpError(response, payload, { label = 'OpenAI' } = {}) {
  const status = Number(response?.status) || 0;
  const stop = createProviderStopError(status, payload);
  if (stop) return stop;
  const category = classifyOpenAiHttpStatus(status, payload);
  return Object.assign(new Error(`${label} HTTP ${status || 'unknown'}`), {
    status,
    category,
  });
}

export function summarizeOpenAiErrorRecord(error) {
  if (error && (error.category || Number(error.status) > 0)) {
    const status = Number(error.status) || 0;
    return {
      status,
      category: error.category || classifyOpenAiHttpStatus(status, null),
    };
  }
  const message = toText(error?.message);
  if (error?.name === 'AbortError' || /^(?:Aborted|Timeout):/i.test(message)) {
    return { status: 0, category: 'timeout' };
  }
  return { status: 0, category: 'connection' };
}

export function buildOpenAiFailureMessage(failures = [], { vision = false } = {}) {
  const records = (Array.isArray(failures) ? failures : []).map(summarizeOpenAiErrorRecord);
  const findByCategory = category => records.find(record => record.category === category);

  if (findByCategory('auth')) {
    return vision
      ? '【認証エラー】画像認識のOpenAI APIキー認証に失敗しました（HTTP 401）。APIキーと対象プロバイダーを確認してください。'
      : '【認証エラー】OpenAI APIキーの認証に失敗しました（HTTP 401）。APIキーと対象プロバイダーを確認してください。';
  }
  if (findByCategory('quota')) {
    return vision
      ? '【API制限】画像認識でOpenAI APIの利用上限またはレート制限に達しました（HTTP 429）。利用枠・残高を確認し、しばらく時間を置いてから再試行してください。'
      : '【API制限】OpenAI APIの利用上限またはレート制限に達しました（HTTP 429）。利用枠・残高を確認し、しばらく時間を置いてから再試行してください。';
  }
  if (findByCategory('forbidden')) {
    return vision
      ? '【権限エラー】画像認識でOpenAI APIへのリクエストが拒否されました（HTTP 403）。対象モデルの利用権限、Project設定、組織条件を確認してください。'
      : '【権限エラー】OpenAI APIでリクエストが拒否されました（HTTP 403）。対象モデルの利用権限、Project設定、組織条件を確認してください。';
  }
  const serverRecord = findByCategory('server');
  if (serverRecord) {
    const statusLabel = serverRecord.status ? `（HTTP ${serverRecord.status}）` : '';
    return vision
      ? `【サーバーエラー】画像認識中にOpenAI API側で一時的なエラーが発生しました${statusLabel}。しばらく時間を置いてから再試行してください。`
      : `【サーバーエラー】OpenAI API側で一時的なエラーが発生しました${statusLabel}。しばらく時間を置いてから再試行してください。`;
  }
  const badRequestRecord = findByCategory('bad_request');
  if (badRequestRecord) {
    const statusLabel = badRequestRecord.status ? `（HTTP ${badRequestRecord.status}）` : '';
    return vision
      ? `【リクエストエラー】画像認識の送信形式または画像データでエラーが発生しました${statusLabel}。画像形式や設定を確認してください。`
      : `【リクエストエラー】OpenAI APIへの送信形式または入力内容でエラーが発生しました${statusLabel}。入力内容や設定を確認してください。`;
  }
  if (findByCategory('not_found')) {
    return vision
      ? '【モデルエラー】画像認識に利用できるOpenAIモデルが見つかりませんでした（HTTP 404）。モデル選択とアカウントの利用権限を確認してください。'
      : '【モデルエラー】利用可能なOpenAIモデルが見つかりませんでした（HTTP 404）。モデル選択とアカウントの利用権限を確認してください。';
  }
  if (findByCategory('timeout')) {
    return vision
      ? '【タイムアウト】画像認識の応答が時間内に完了しませんでした。しばらく時間を置いてから再試行してください。'
      : '【タイムアウト】OpenAI APIからの応答が時間内に完了しませんでした。しばらく時間を置いてから再試行してください。';
  }
  const withStatus = records.find(record => record.status > 0);
  const statusLabel = withStatus ? `（HTTP ${withStatus.status}）` : '';
  return vision
    ? `【接続エラー】OpenAI画像認識の接続または応答の取得に失敗しました${statusLabel}。通信状態やAPIの稼働状況を確認してから再試行してください。`
    : `【接続エラー】OpenAI APIへの接続または応答の取得に失敗しました${statusLabel}。通信状態やAPIの稼働状況を確認してから再試行してください。`;
}

export {
  toText as Ho,
  toLowerText as kr,
  isSafetyError as Hs,
  isQuotaError as Js,
  isAuthError as fo,
  hasAvailableModels as Vd,
  isModelOrRequestError as ia,
  buildApiFailureMessage as xr,
};
