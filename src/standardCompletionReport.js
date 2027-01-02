// Final status of a standard generation. Only measured scores and finished checks count as a pass.
import { STANDARD_SCORE_ITEMS } from './standardThoughtScores.js';

const AUDIT_REASONS = {
  incomplete: '矛盾検査未完了',
  critical: '重大な矛盾が残存',
};

export function getAuditState(result) {
  if (!result || result.providerStop || result.auditIncomplete || result.operationalAuditSkipped) return 'incomplete';
  return result.remainingCriticalCount > 0 ? 'critical' : 'passed';
}

export function isEvaluationComplete(evaluation) {
  const scores = Object.values(evaluation?.scores || {});
  return scores.length > 0 && scores.every(Number.isFinite);
}

// auditState: passed / critical / incomplete / not-applicable (the mode has no consistency audit).
export function buildStandardCompletionReport({ auditState = 'incomplete', evaluationComplete = false, scores = {} } = {}) {
  const reasons = [];
  if (AUDIT_REASONS[auditState]) reasons.push(AUDIT_REASONS[auditState]);
  if (!evaluationComplete) reasons.push('AI評価未完了');
  const values = STANDARD_SCORE_ITEMS.map(item => ({ ...item, value: scores[item.key] ?? null }));
  if (values.some(item => item.value !== null && item.value < item.target)) reasons.push('自己採点が基準未達');
  if (values.some(item => item.value === null)) {
    reasons.push(values.every(item => item.value === null) ? '自己採点は未取得' : '自己採点は一部未取得');
  }
  const passed = reasons.length === 0;
  const scoreText = `\n【最終自己採点結果】\n${values.map(item => (
    item.value === null
      ? `・${item.label}: 未取得 (基準: ${item.target}点)\n`
      : `・${item.label}: ${item.value} 点 (基準: ${item.target}点 — ${item.value >= item.target ? '合格' : '不合格'})\n`
  )).join('')}`;
  return { passed, reasons, scoreText, status: passed ? '完了 (合格)' : `本文生成完了 (${reasons.join('・')})` };
}
