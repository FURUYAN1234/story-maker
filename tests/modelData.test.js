import assert from 'node:assert/strict';
import {
  GEMINI_MODEL_VALUES,
  GEMINI_MODELS,
  OPENAI_TEXT_MODELS,
  OPENAI_VISION_MODELS,
} from '../src/data.js';

assert.deepEqual(
  GEMINI_MODELS.map(model => model.value),
  ['gemini-helium', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
);
assert.deepEqual(GEMINI_MODEL_VALUES, ['gemini-helium', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
assert.deepEqual(OPENAI_TEXT_MODELS, ['gpt-6-luna','gpt-5.6-luna']);
assert.deepEqual(OPENAI_VISION_MODELS, OPENAI_TEXT_MODELS);

console.log('modelData tests passed');
