// Records that automatic work stopped because a provider request must not be resent.
// 'draft': the displayed text is incomplete. 'followup': the text is complete, later checks stopped.
let heldDraft = null;
const normalize = text => String(text || '').replace(/\r\n?/g, '\n').trim();

export function markProviderStop(kind, error, doc = globalThis.document, draftText = '') {
  const dataset = doc?.documentElement?.dataset;
  if (!dataset) return;
  dataset.providerStop = kind;
  dataset.providerStopCode = error?.code || '';
  if (kind === 'draft' && normalize(draftText)) heldDraft = { text: normalize(draftText), code: error?.code || '' };
}

export function clearProviderStop(doc = globalThis.document) {
  const dataset = doc?.documentElement?.dataset;
  if (!dataset) return;
  delete dataset.providerStop;
  delete dataset.providerStopCode;
}

// The mark follows the interrupted text: cancelling a new generation can put it back on screen.
export function getProviderStop(doc = globalThis.document) {
  const dataset = doc?.documentElement?.dataset;
  if (dataset?.providerStop) return { kind: dataset.providerStop, code: dataset.providerStopCode || '' };
  const output = heldDraft && doc?.getElementById?.('output');
  if (output && output.dataset?.manualOutput !== 'true' && normalize(output.textContent) === heldDraft.text) {
    return { kind: 'draft', code: heldDraft.code };
  }
  return null;
}
