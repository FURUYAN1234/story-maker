import { providerRequest } from './providerRequest.js'
// ============================================================
// api.js — Gemini API呼び出し（フォールバック対応）
// ============================================================
import { GEMINI_MODELS } from './data.js';
import {
  buildOpenAiFailureMessage,
  createOpenAiHttpError,
  createGeminiHttpError,
  createProviderTimeoutError,
  describeGeminiDiagnosisError,
  isAuthError as isGeminiAuthError,
  publicGeminiDiagnosis,
  readProviderErrorPayload,
  summarizeOpenAiErrorRecord,
} from './apiErrorHelpers.js';
import { getOpenAIChatRoute, openAIChatOptions, completedOpenAIChatText } from './openAiModelCatalog.js';
import { throwIfExternalAbort } from './openAiResponsesBeta.js';

export const diagnoseConnection = async (apiKey) => {
    if (!apiKey) return "API Key not set.";
    try {
        const response = await providerRequest(`https://generativelanguage.googleapis.com/v1beta/models`, { headers: { 'x-goog-api-key': apiKey }, redirect: 'error', credentials: 'omit', cache: 'no-store' });
        const data = await response.json();

        if (data.error) {
            return describeGeminiDiagnosisError(response.status, data);
        }
        if (!data.models) {
            return "No models returned by API.";
        }
        const relevantModels = data.models
            .map(m => m.name.replace("models/", ""))
            .filter(name => name.includes("gemini"));

        return `Available Models: ${relevantModels.join(", ")}`;
    } catch (e) {
        return `Diagnostic Failed: ${e.message}`;
    }
};

/**
 * Gemini API呼び出し（単一モデル）
 */
async function _callGemini(apiKey, model, prompt, options = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const generationConfig = {};
  if (options.maxOutputTokens || options.maxTokens) {
    generationConfig.maxOutputTokens = options.maxOutputTokens || options.maxTokens;
  }
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  // タイムアウトの設定 (長編・OpenAI対応のため180秒)
  const timeoutMs = options.timeoutMs || 180000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(createProviderTimeoutError(timeoutMs)), timeoutMs);

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig,
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ]
  };

  // JSON出力モード時はGoogle検索グラウンディングを無効化（API制限・バッドリクエスト防止）
  if (generationConfig.responseMimeType !== 'application/json' && !options.disableGoogleSearch) {
    requestBody.tools = [{ googleSearch: {} }];
  }

  try {
    const resp = await providerRequest(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      redirect: 'error', credentials: 'omit', cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify(requestBody),
    });
    
    clearTimeout(timeoutId);

    if (!resp.ok) {
      throw createGeminiHttpError(resp.status, await readProviderErrorPayload(resp));
    }
    const data = await resp.json();

    if (data.promptFeedback?.blockReason) {
      throw new Error(`Blocked by Safety Filter: ${data.promptFeedback.blockReason}`);
    }

    if (data.candidates?.[0]?.content?.parts) {
      const text = data.candidates[0].content.parts.map(p => p.text || '').join('');
      if (!text) {
          const reason = data.candidates[0].finishReason || "UNKNOWN";
          throw new Error(`Empty response (FinishReason: ${reason}).`);
      }
      return text;
    }
    if (data.error) throw createGeminiHttpError(data.error.code, data, { label: 'Gemini API Error' });
    throw new Error("No response candidates (Unknown Model Refusal)");
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createProviderTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Gemini API呼び出し（フォールバック付き）
 */
/**
 * Gemini Vision API呼び出し（画像付き・単一モデル）
 */
async function _callGeminiVision(apiKey, model, prompt, imageBase64, mimeType, options = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const generationConfig = {};
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  // 60秒タイムアウト（画像解析対応）
  const timeoutMs = options.timeoutMs || 180000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(createProviderTimeoutError(timeoutMs)), timeoutMs);

  try {
    const resp = await providerRequest(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      redirect: 'error', credentials: 'omit', cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: imageBase64 } }
          ]
        }],
        generationConfig,
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        ]
      }),
    });
    
    clearTimeout(timeoutId);

    if (!resp.ok) {
      throw createGeminiHttpError(resp.status, await readProviderErrorPayload(resp));
    }
    const data = await resp.json();

    if (data.promptFeedback?.blockReason) {
      throw new Error(`Blocked by Safety Filter: ${data.promptFeedback.blockReason}`);
    }

    if (data.candidates?.[0]?.content?.parts) {
      const text = data.candidates[0].content.parts.map(p => p.text || '').join('');
      if (!text) {
          const reason = data.candidates[0].finishReason || "UNKNOWN";
          throw new Error(`Empty response (FinishReason: ${reason}).`);
      }
      return text;
    }
    if (data.error) throw createGeminiHttpError(data.error.code, data, { label: 'Gemini API Error' });
    throw new Error("No response candidates (Unknown Model Refusal)");
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createProviderTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Gemini Vision API呼び出し（フォールバック付き）
 * 画像認識用：キャラクターシート解析等に使用
 * 
 * モデル優先順位は画像認識に最適化された優先順位に準拠
 * テキストと画像解析は表示カタログと同じ現行GAモデル順を使用
 */
export async function callGenerativeAIVision(apiKey, prompt, imageBase64, mimeType, onFallback, options = {}) {
  if (apiKey.trim().startsWith("sk-")) {
    return _callOpenAIVision(apiKey.trim(), prompt, imageBase64, mimeType, onFallback, options);
  }

  // 最新の安定かつ画像認識に適したモデル（非推奨化対策）
  const IMAGE_MODEL_IDS = GEMINI_MODELS.map(model => model.value);

  const errors = [];
  let isSafetyBlocked = false;
  let isQuotaExceeded = false;
  let isAuthError = false;

  for (const modelId of IMAGE_MODEL_IDS) {
    try {
      if (onFallback && modelId !== IMAGE_MODEL_IDS[0]) onFallback(modelId);
      const text = await _callGeminiVision(apiKey, modelId, prompt, imageBase64, mimeType, options);
      return { text, usedModel: modelId };
    } catch (err) {
      if (err?.terminal) throw err;
      const msg = err.message || '';
      console.warn(`Vision model ${modelId} failed:`, msg);
      errors.push(`${modelId}: ${msg}`);
      
      const lowerMsg = msg.toLowerCase();
      if (lowerMsg.includes("safety") || lowerMsg.includes("prohibited") || lowerMsg.includes("block")) {
        isSafetyBlocked = true;
      }
      if (lowerMsg.includes("quota") || lowerMsg.includes("429") || lowerMsg.includes("limit")) {
        isQuotaExceeded = true;
      }
      if (isGeminiAuthError(msg)) {
        isAuthError = true;
      }
      continue;
    }
  }

  // --- 全モデル失敗時：アカウント診断 ---
  const diagnosis = publicGeminiDiagnosis(await diagnoseConnection(apiKey));
  console.error("VISION DIAGNOSIS:", diagnosis);

  let errorMsg = `全モデルでの画像認識に失敗: ${diagnosis}\n`;
  if (isSafetyBlocked || diagnosis.includes("SAFETY") || diagnosis.includes("PROHIBITED")) {
    errorMsg = "【コンテンツ制限】画像が安全フィルターによりブロックされました。別の画像をお試しください。";
  } else if (isQuotaExceeded || diagnosis.includes("Quota exceeded") || diagnosis.includes("429")) {
    errorMsg = "【API制限】使用回数の上限に達しました。しばらく時間を置いてから再試行してください。";
  } else if (isAuthError || isGeminiAuthError(diagnosis)) {
    errorMsg = "【認証エラー】APIキーが無効です。正しいキーを設定してください。";
  } else {
    errorMsg += `\n[各モデルのエラー詳細]\n${errors.join('\n')}`;
  }

  throw new Error(errorMsg);
}

export async function callGenerativeAI(apiKey, initialModel, prompt, onFallback, options = {}) {
  if (apiKey.trim().startsWith("sk-")) {
    return _callOpenAI(apiKey.trim(), prompt, onFallback, options);
  }

  // 自動フォールバックロジックを最新の最適化リストに更新
  const fallbackTargets = Array.isArray(options.fallbackModels) ? options.fallbackModels : GEMINI_MODELS.map(model => model.value);
  const uniqueModels = new Set([
    initialModel,
    ...fallbackTargets
  ]);
  let allModels = Array.from(uniqueModels);
  if (options.disableFallback) {
    allModels = [initialModel];
  } else if (Number.isFinite(options.maxModelAttempts) && options.maxModelAttempts > 0) {
    allModels = allModels.slice(0, Math.max(1, Math.floor(options.maxModelAttempts)));
  }

  const errors = [];
  let isSafetyBlocked = false;
  let isQuotaExceeded = false;
  let isAuthError = false;

  for (const modelId of allModels) {
      try {
          if (modelId !== initialModel && onFallback) onFallback(modelId);
          const text = await _callGemini(apiKey, modelId, prompt, options);
          return { text, usedModel: modelId };
      } catch (err) {
          if (err?.terminal) throw err;
          const msg = err.message || '';
          console.warn(`Model ${modelId} failed:`, msg);
          errors.push(`${modelId}: ${msg}`);
          
          const lowerMsg = msg.toLowerCase();
          if (lowerMsg.includes("safety") || lowerMsg.includes("prohibited") || lowerMsg.includes("block")) {
            isSafetyBlocked = true;
          }
          if (lowerMsg.includes("quota") || lowerMsg.includes("429") || lowerMsg.includes("limit")) {
            isQuotaExceeded = true;
          }
          if (isGeminiAuthError(msg)) {
            isAuthError = true;
          }
          continue;
      }
  }

  // --- ALL MODELS FAILED: RUN DIAGNOSIS ---
  console.log("All models failed. Running diagnosis...");
  const diagnosis = publicGeminiDiagnosis(await diagnoseConnection(apiKey));
  console.error("DIAGNOSIS RESULT:", diagnosis);

  let errorMsg = `全モデル接続失敗: ${diagnosis}\n`;
  if (isSafetyBlocked || diagnosis.includes("SAFETY") || diagnosis.includes("PROHIBITED")) {
      errorMsg = "【コンテンツ制限】安全フィルターによりブロックされました。言い回しを変更してください。";
  } else if (isQuotaExceeded || diagnosis.includes("Quota exceeded") || diagnosis.includes("429")) {
      errorMsg = "【API制限】割り当てられた使用回数の上限に達しました。(429 Quota Exceeded)\nしばらく時間を置いてから再試行するか、課金プランを確認してください。";
  } else if (isAuthError || isGeminiAuthError(diagnosis)) {
      errorMsg = "【認証エラー】APIキーが無効です。正しいキーを設定してください。";
  } else if (diagnosis.includes("404")) {
      errorMsg = "【モデル未検出】使用可能なモデルが見つかりませんでした。APIキーが古いか、モデルが廃止されています。";
  } else {
      errorMsg += `\n[各モデルのエラー詳細]\n${errors.join('\n')}`;
  }

  throw new Error(errorMsg);
}

// ============================================================
// OpenAI API呼び出しロジック
// ============================================================

async function _callOpenAI(apiKey, prompt, onFallback, options = {}) {
  throwIfExternalAbort(options);
  const OPENAI_TEXT_MODELS = getOpenAIChatRoute();
  const failures = [];
  for (const modelId of OPENAI_TEXT_MODELS) {
    try {
      throwIfExternalAbort(options);
      if (modelId !== OPENAI_TEXT_MODELS[0] && onFallback) onFallback(modelId);
      const resp = await providerRequest("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        signal: options.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: prompt }],
          ...openAIChatOptions(modelId, options.maxTokens),
          response_format: options.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        })
      });

      if (!resp.ok) {
        const errData = await readProviderErrorPayload(resp);
        throw createOpenAiHttpError(resp, errData, { label: 'OpenAI' });
      }

      const data = await resp.json();
      throwIfExternalAbort(options);
      const text = completedOpenAIChatText(data);

      return { text, usedModel: modelId };
    } catch (err) {
      throwIfExternalAbort(options);
      if (err?.terminal) throw err;
      failures.push(summarizeOpenAiErrorRecord(err));
      console.warn(`Model ${modelId} failed:`, err.message);
      continue;
    }
  }

  throw new Error(buildOpenAiFailureMessage(failures, { vision: false }));
}

async function _callOpenAIVision(apiKey, prompt, imageBase64, mimeType, onFallback, options = {}) {
  throwIfExternalAbort(options);
  const OPENAI_VISION_MODELS = getOpenAIChatRoute();
  const imageUrl = `data:${mimeType};base64,${imageBase64}`;
  const failures = [];
  
  for (const modelId of OPENAI_VISION_MODELS) {
    try {
      throwIfExternalAbort(options);
      if (modelId !== OPENAI_VISION_MODELS[0] && onFallback) onFallback(modelId);
      const resp = await providerRequest("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        signal: options.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageUrl, detail: "high" } }
              ]
            }
          ],
          ...openAIChatOptions(modelId, options.maxTokens),
          response_format: options.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        })
      });

      if (!resp.ok) {
        const errData = await readProviderErrorPayload(resp);
        throw createOpenAiHttpError(resp, errData, { label: 'OpenAI' });
      }

      const data = await resp.json();
      throwIfExternalAbort(options);
      const text = completedOpenAIChatText(data);

      return { text, usedModel: modelId };
    } catch (err) {
      throwIfExternalAbort(options);
      if (err?.terminal) throw err;
      failures.push(summarizeOpenAiErrorRecord(err));
      console.warn(`Vision Model ${modelId} failed:`, err.message);
      continue;
    }
  }

  throw new Error(buildOpenAiFailureMessage(failures, { vision: true }));
}

/**
 * Gemini マルチモーダルAPI呼び出し（複数画像対応・単一モデル）
 */
async function _callGeminiMultimodal(apiKey, model, prompt, images, options = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const parts = [{ text: prompt }];
  images.forEach(img => {
    parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
  });

  const generationConfig = {};
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  // 60秒タイムアウト（複数画像解析対応）
  const timeoutMs = options.timeoutMs || 180000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(createProviderTimeoutError(timeoutMs)), timeoutMs);

  try {
    const resp = await providerRequest(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      redirect: 'error', credentials: 'omit', cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig,
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        ]
      }),
    });
    
    clearTimeout(timeoutId);

    if (!resp.ok) {
      throw createGeminiHttpError(resp.status, await readProviderErrorPayload(resp));
    }
    const data = await resp.json();

    if (data.promptFeedback?.blockReason) {
      throw new Error(`Blocked by Safety Filter: ${data.promptFeedback.blockReason}`);
    }

    if (data.candidates?.[0]?.content?.parts) {
      const text = data.candidates[0].content.parts.map(p => p.text || '').join('');
      if (!text) {
          const reason = data.candidates[0].finishReason || "UNKNOWN";
          throw new Error(`Empty response (FinishReason: ${reason}).`);
      }
      return text;
    }
    if (data.error) throw createGeminiHttpError(data.error.code, data, { label: 'Gemini API Error' });
    throw new Error("No response candidates (Unknown Model Refusal)");
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createProviderTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * OpenAI マルチモーダルAPI呼び出し（複数画像対応・単一モデル）
 */
async function _callOpenAIMultimodal(apiKey, prompt, images, onFallback, options = {}) {
  throwIfExternalAbort(options);
  const OPENAI_VISION_MODELS = getOpenAIChatRoute();
  const failures = [];
  for (const modelId of OPENAI_VISION_MODELS) {
    try {
      throwIfExternalAbort(options);
      if (modelId !== OPENAI_VISION_MODELS[0] && onFallback) onFallback(modelId);
      
      const content = [{ type: "text", text: prompt }];
      images.forEach(img => {
        content.push({
          type: "image_url",
          image_url: { url: `data:${img.mimeType};base64,${img.base64}`, detail: "high" }
        });
      });

      const resp = await providerRequest("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        signal: options.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content }],
          ...openAIChatOptions(modelId, options.maxTokens),
          response_format: options.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        })
      });

      if (!resp.ok) {
        const errData = await readProviderErrorPayload(resp);
        throw createOpenAiHttpError(resp, errData, { label: 'OpenAI' });
      }

      const data = await resp.json();
      throwIfExternalAbort(options);
      const text = completedOpenAIChatText(data);

      return { text, usedModel: modelId };
    } catch (err) {
      throwIfExternalAbort(options);
      if (err?.terminal) throw err;
      failures.push(summarizeOpenAiErrorRecord(err));
      console.warn(`Vision Model ${modelId} failed:`, err.message);
      continue;
    }
  }

  throw new Error(buildOpenAiFailureMessage(failures, { vision: true }));
}

/**
 * 複合マルチモーダル解析API呼び出し（複数画像＋テキスト）
 */
export async function callGenerativeAIMultimodal(apiKey, prompt, images, onFallback, options = {}) {
  if (apiKey.trim().startsWith("sk-")) {
    return _callOpenAIMultimodal(apiKey.trim(), prompt, images, onFallback, options);
  }

  const IMAGE_MODEL_IDS = GEMINI_MODELS.map(model => model.value);

  const errors = [];
  let isSafetyBlocked = false;
  let isQuotaExceeded = false;
  let isAuthError = false;

  for (const modelId of IMAGE_MODEL_IDS) {
    try {
      if (onFallback && modelId !== IMAGE_MODEL_IDS[0]) onFallback(modelId);
      const text = await _callGeminiMultimodal(apiKey, modelId, prompt, images, options);
      return { text, usedModel: modelId };
    } catch (err) {
      if (err?.terminal) throw err;
      const msg = err.message || '';
      console.warn(`Vision model ${modelId} failed:`, msg);
      errors.push(`${modelId}: ${msg}`);
      
      const lowerMsg = msg.toLowerCase();
      if (lowerMsg.includes("safety") || lowerMsg.includes("prohibited") || lowerMsg.includes("block")) {
        isSafetyBlocked = true;
      }
      if (lowerMsg.includes("quota") || lowerMsg.includes("429") || lowerMsg.includes("limit")) {
        isQuotaExceeded = true;
      }
      if (isGeminiAuthError(msg)) {
        isAuthError = true;
      }
      continue;
    }
  }

  // --- 全モデル失敗時：アカウント診断 ---
  const diagnosis = publicGeminiDiagnosis(await diagnoseConnection(apiKey));
  console.error("VISION DIAGNOSIS:", diagnosis);

  let errorMsg = `全モデルでの画像認識に失敗: ${diagnosis}\n`;
  if (isSafetyBlocked || diagnosis.includes("SAFETY") || diagnosis.includes("PROHIBITED")) {
    errorMsg = "【コンテンツ制限】画像が安全フィルターによりブロックされました。別の画像をお試しください。";
  } else if (isQuotaExceeded || diagnosis.includes("Quota exceeded") || diagnosis.includes("429")) {
    errorMsg = "【API制限】使用回数の上限に達しました。しばらく時間を置いてから再試行してください。";
  } else if (isAuthError || isGeminiAuthError(diagnosis)) {
    errorMsg = "【認証エラー】APIキーが無効です。正しいキーを設定してください。";
  } else {
    errorMsg += `\n[各モデルのエラー詳細]\n${errors.join('\n')}`;
  }

  throw new Error(errorMsg);
}

/**
 * OpenAI APIストリーミング呼び出し
 */
async function _callOpenAIStream(apiKey, prompt, onChunk, onFallback, options = {}) {
  throwIfExternalAbort(options);
  const OPENAI_TEXT_MODELS = getOpenAIChatRoute();
  const failures = [];
  for (const modelId of OPENAI_TEXT_MODELS) {
    const controller = new AbortController();
    let onAbort = null;
    if (options.signal) {
      onAbort = () => controller.abort();
      options.signal.addEventListener('abort', onAbort);
    }
    try {
      throwIfExternalAbort(options);
      if (modelId !== OPENAI_TEXT_MODELS[0] && onFallback) onFallback(modelId);
      
      const resp = await providerRequest("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: prompt }],
          ...openAIChatOptions(modelId, options.maxTokens),
          stream: true,
          response_format: options.responseMimeType === "application/json" ? { type: "json_object" } : undefined,
        })
      });

      if (!resp.ok) {
        const errData = await readProviderErrorPayload(resp);
        throw createOpenAiHttpError(resp, errData, { label: 'OpenAI' });
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      
      try {
        while (true) {
          const { done, value } = await reader.read();
          throwIfExternalAbort(options);
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          
          let lines = buffer.split("\n");
          buffer = lines.pop();
          
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            
            const dataStr = trimmed.slice(6);
            if (dataStr === "[DONE]") break;
            
            try {
              const json = JSON.parse(dataStr);
              const content = json.choices?.[0]?.delta?.content || "";
              if (content) {
                onChunk({ text: content, isThought: false });
              }
            } catch (e) {
              // パーシャルなJSONのパースエラーは無視
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      return { usedModel: modelId };
    } catch (err) {
      throwIfExternalAbort(options);
      if (err?.terminal) throw err;
      if (err.name === 'AbortError') {
        throw new Error(`Aborted: ${modelId} stream`);
      }
      failures.push(summarizeOpenAiErrorRecord(err));
      console.warn(`Model ${modelId} stream failed:`, err.message);
      continue;
    } finally {
      if (options.signal && onAbort) {
        options.signal.removeEventListener('abort', onAbort);
      }
    }
  }
  throw new Error(buildOpenAiFailureMessage(failures, { vision: false }));
}

/**
 * Gemini APIストリーミング呼び出し
 */
async function _callGeminiStream(apiKey, model, prompt, onChunk, options = {}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
  const generationConfig = {};
  if (options.maxOutputTokens || options.maxTokens) {
    generationConfig.maxOutputTokens = options.maxOutputTokens || options.maxTokens;
  }
  
  
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }
  
  // 25秒タイムアウト設定（データ無受信でタイムアウト）
  const timeoutMs = options.timeoutMs || 180000;
  const controller = new AbortController();
  let timeoutId = setTimeout(() => controller.abort(createProviderTimeoutError(timeoutMs)), timeoutMs);
  
  let onAbort = null;
  if (options.signal) {
    onAbort = () => controller.abort();
    options.signal.addEventListener('abort', onAbort);
  }

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig,
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ]
  };

  // JSON出力モード時はGoogle検索グラウンディングを無効化（API制限・バッドリクエスト防止）
  if (generationConfig.responseMimeType !== 'application/json' && !options.disableGoogleSearch) {
    requestBody.tools = [{ googleSearch: {} }];
  }

  try {
    const resp = await providerRequest(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      redirect: 'error', credentials: 'omit', cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify(requestBody),
    });

    if (!resp.ok) {
      clearTimeout(timeoutId);
      throw createGeminiHttpError(resp.status, await readProviderErrorPayload(resp));
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    try {
      while (true) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => controller.abort(createProviderTimeoutError(timeoutMs)), timeoutMs);

        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        
        let lines = buffer.split("\n");
        buffer = lines.pop();
        
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          
          const dataStr = trimmed.slice(6);
          try {
            const json = JSON.parse(dataStr);
            const parts = json.candidates?.[0]?.content?.parts;
            if (parts) {
              for (const part of parts) {
                const text = part.text || part.thought || "";
                const isThought = !!part.thought;
                if (text) {
                  onChunk({ text, isThought });
                }
              }
            }
          } catch (e) {
            // パーシャルなJSONのパースエラーは無視
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  } catch (err) {
    throwIfExternalAbort(options);
    if (err.name === 'AbortError') {
      throw createProviderTimeoutError(timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (options.signal && onAbort) {
      options.signal.removeEventListener('abort', onAbort);
    }
  }
}

/**
 * Gemini / OpenAI ストリーミング呼び出し（フォールバック付き）
 */
export async function callGenerativeAIStream(apiKey, initialModel, prompt, onChunk, onFallback, options = {}) {
  if (apiKey.trim().startsWith("sk-")) {
    return _callOpenAIStream(apiKey.trim(), prompt, onChunk, onFallback, options);
  }

  // 自動フォールバックロジックを最新の最適化リストに更新
  const fallbackTargets = GEMINI_MODELS.map(model => model.value);
  const uniqueModels = new Set([
    initialModel,
    ...fallbackTargets
  ]);
  const allModels = Array.from(uniqueModels);

  const errors = [];
  let isSafetyBlocked = false;
  let isQuotaExceeded = false;
  let isAuthError = false;

  for (const modelId of allModels) {
      try {
          if (modelId !== initialModel && onFallback) onFallback(modelId);
          await _callGeminiStream(apiKey, modelId, prompt, onChunk, options);
          return { usedModel: modelId };
      } catch (err) {
          if (err?.terminal) throw err;
          const msg = err.message || '';
          console.warn(`Model ${modelId} stream failed:`, msg);
          errors.push(`${modelId}: ${msg}`);
          
          const lowerMsg = msg.toLowerCase();
          if (lowerMsg.includes("safety") || lowerMsg.includes("prohibited") || lowerMsg.includes("block")) {
            isSafetyBlocked = true;
          }
          if (lowerMsg.includes("quota") || lowerMsg.includes("429") || lowerMsg.includes("limit")) {
            isQuotaExceeded = true;
          }
          if (isGeminiAuthError(msg)) {
            isAuthError = true;
          }
          
          if (msg.includes("400") || lowerMsg.includes("bad request") || lowerMsg.includes("thinking_config")) {
            try {
              console.log(`Retrying model ${modelId} without thinkingConfig...`);
              await _callGeminiStream(apiKey, modelId, prompt, onChunk, { ...options, disableThinkingConfig: true });
              return { usedModel: modelId };
            } catch (retryErr) {
              if (retryErr?.terminal) throw retryErr;
              console.warn(`Model ${modelId} stream retry failed:`, retryErr.message);
              errors.push(`${modelId} (retry): ${retryErr.message}`);
            }
          }
          continue;
      }
  }

  // --- ALL MODELS FAILED: RUN DIAGNOSIS ---
  console.log("All models failed. Running diagnosis...");
  const diagnosis = publicGeminiDiagnosis(await diagnoseConnection(apiKey));
  console.error("DIAGNOSIS RESULT:", diagnosis);

  let errorMsg = `全モデル接続失敗: ${diagnosis}\n`;
  if (isSafetyBlocked || diagnosis.includes("SAFETY") || diagnosis.includes("PROHIBITED")) {
      errorMsg = "【コンテンツ制限】安全フィルターによりブロックされました。言い回しを変更してください。";
  } else if (isQuotaExceeded || diagnosis.includes("Quota exceeded") || diagnosis.includes("429")) {
      errorMsg = "【API制限】割り当てられた使用回数の上限に達しました。(429 Quota Exceeded)\nしばらく時間を置いてから再試行するか、課金プランを確認してください。";
  } else if (isAuthError || isGeminiAuthError(diagnosis)) {
      errorMsg = "【認証エラー】APIキーが無効です。正しいキーを設定してください。";
  } else if (diagnosis.includes("404")) {
      errorMsg = "【モデル未検出】使用可能なモデルが見つかりませんでした。APIキーが古いか、モデルが廃止されています。";
  } else {
      errorMsg += `\n[各モデルのエラー詳細]\n${errors.join('\n')}`;
  }

  throw new Error(errorMsg);
}
