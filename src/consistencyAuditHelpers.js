function qf(e,t){const n=rs(t),o=tp(t);return`あなたはプロの校閲者・整合性チェッカーです。以下の物語テキストを精査し、**明確な事実矛盾**のみを検出してください。

## 最重要ルール
- **面白さ・創造性を損なう指摘は絶対に禁止**。物語のエンタメ性を優先すること。
- 検出対象は「客観的に矛盾している事実」のみ。主観的な品質判断（「伏線が弱い」「展開が急」等）は対象外。
- 意図的なフィクション設定（魔法、超能力、異世界ルール等）は矛盾ではない。
- 矛盾が無ければ、空の配列 \`[]\` を返すこと。無理に矛盾を見つけようとしないこと。

## 検出対象（これらのみ）
1. **キャラクター不整合**: 名前・性別・外見・性格が途中で変わる（意図的な変身・変装を除く）
2. **時系列エラー**: 朝→夜→朝のような不自然な時間遷移、「3日前に起きた」事件が次の段落で「昨日」に変わる等
3. **時代考証違反**: 設定された時代に存在しない物・概念の使用（例：江戸時代にスマートフォン）
4. **設定矛盾**: 「一人っ子」と述べたキャラに兄弟が登場する等の論理的不整合
5. **空間矛盾**: キャラの所在地が説明なく変わる
6. **退場キャラの不整合**: 明確に死亡・退場したキャラが説明なく再登場

## 入力情報

### ユーザー指定のキャラクター設定:
${n}

### 時代・世界観設定:
${o}

### 検査対象テキスト:
${e}

## 出力フォーマット（JSON配列で出力。矛盾がなければ空配列 \`[]\`）
\`\`\`json
[
  {
    "type": "矛盾の種類（キャラクター不整合/時系列エラー/時代考証違反/設定矛盾/空間矛盾/退場キャラの不整合）",
    "severity": "重大 or 軽微",
    "location": "矛盾が発生している箇所の引用（20字程度）",
    "description": "何がどう矛盾しているかの簡潔な説明"
  }
]
\`\`\`
矛盾がない場合は必ず \`[]\` のみを出力すること。`}function Ko(e,t,n,o,r,a=!1){const i=rs(n),c=tp(n);return`あなたはプロの校閲者・整合性チェッカーです。長編小説の**第${t}章**を精査し、過去の章との間で**明確な事実矛盾**のみを検出してください。

## 最重要ルール
- **面白さ・創造性を損なう指摘は絶対に禁止**。物語のエンタメ性を優先すること。
- 検出対象は「客観的に矛盾している事実」のみ。主観的な品質判断は対象外。
- 意図的なフィクション設定（魔法、超能力、異世界ルール等）は矛盾ではない。
- 矛盾が無ければ、空の配列 \`[]\` を返すこと。無理に矛盾を見つけようとしないこと。

## 検出対象（事実関係の矛盾のみ）
1. **キャラクター不整合**: 名前・性別・外見・性格が前章と矛盾する（意図的な変身・変装を除く）
2. **時系列エラー**: 前章との時間的な繋がりが不自然
3. **時代考証違反**: 設定された時代に存在しない物・概念の使用（例：江戸時代にスマートフォン）
4. **設定矛盾**: 前章で確立された設定との論理的不整合（「一人っ子」と述べたキャラに兄弟が登場するなど）
5. **空間矛盾**: 前章終了時の所在地と本章冒頭の所在地が説明なく変わる
6. **退場キャラの不整合**: 前章で退場・死亡したキャラが説明なく再登場する
7. **伏線の矛盾**: 文脈メモに記録された回収待ち伏線・設定・モチーフの扱いが矛盾する
8. **別ルート混入**: 過去章・Story Bible・ユーザー設定に存在しない主人公名、能力名、組織名、初期候補設定の混入

## 入力情報

### ユーザー指定のキャラクター設定:
${i}

### 時代・世界観設定:
${c}

### 終了記号ルール:
この章は${a?"最終章です。本文の最後の独立行に一度だけ「【完】」が必要です。":"最終章ではありません。「【完】」が本文に含まれている場合は設定矛盾として検出してください。"}

### 過去の章の文脈維持メモ:
${o||"（第1章のため過去メモなし）"}

### 直近の章の全文（参照用）:
${r||"（第1章のため参照なし）"}

### 検査対象（第${t}章の本文）:
${e}

## 出力フォーマット（JSON配列で出力。矛盾がなければ空配列 \`[]\`）
\`\`\`json
[
  {
    "type": "矛盾の種類（キャラクター不整合/時系列エラー/時代考証違反/設定矛盾/空間矛盾/退場キャラの不整合/伏線の矛盾/別ルート混入）",
    "severity": "重大 or 軽微",
    "location": "矛盾が発生している箇所の引用（20字程度）",
    "description": "何がどう矛盾しているかの簡潔な説明"
  }
]
\`\`\`
矛盾がない場合は必ず \`[]\` のみを出力すること。`}function E(e,t,n,o){const r=t.map((c,p)=>`${p+1}. 【${c.type}】${c.description}（箇所：『${c.location}』）`).join(`
`),a=rs(n);let i="";return o&&(i=`
### 過去の章の文脈（整合性を保つために参照すること）:
${o.recentChaptersFull||""}

### 文脈メモ（伏線・モチーフ・設定の記録）:
${o.allContextMemos||""}
`),`あなたはプロの小説家兼校閲者です。以下のテキストに含まれる設定・事実関係の矛盾箇所を修正してください。

## 最重要ルール
1. **物語の面白さ・テンポ・文体を絶対に損なわないこと**。矛盾の修正は最小限の変更で行う。
2. **修正対象は指摘された矛盾箇所のみ**。矛盾と無関係な文章を書き換えてはならない。
3. **文字数を大きく変えないこと**。元テキストの90%〜110%の範囲に収めること。
4. **プロット・展開・オチは一切変更しない**。矛盾する事実の記述のみを正しい設定に合わせて修正する。
5. 修正結果の本文のみを出力する。メタ解説、注釈、「以下は修正結果です」等の前置きは一切付けない。
6. **修正によって新しい矛盾を生まないこと**。矛盾箇所を直す際は、前後の章で確立された設定・数値・事実関係を必ず参照し、存在しないキャラクターや出来事を勝手に追加しないこと。
7. **名前・固有名詞の正確性**: 修正時に既存キャラクターの名前を誤記したり、存在しない人物名を挿入したりしないこと。
8. **自己校正メタの絶対禁止**: 「修正する」「修正後のテキスト」「OK」「おっと、見出しに」「No, there is no other」「Let's double check」など、あなたの判断過程・検査過程・修正ログを本文へ出力しないこと。修正済み本文だけを返すこと。

### ユーザー指定のキャラクター設定（正とする）:
${a}
${i}

## 検出された矛盾:
${r}

## 修正対象テキスト:
${e}

## 修正後のテキスト（本文のみ出力）:`}// JSON mode cannot return a bare array on every provider, so one wrapped list is accepted too.
// null means the answer could not be read; it must not be reported as "no contradictions".
function readAuditItems(text) {
  const source = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  if (!source) return null;
  let data;
  try {
    data = JSON.parse(source);
  } catch {
    const list = source.match(/\[[\s\S]*\]/);
    try {
      data = list ? JSON.parse(list[0]) : null;
    } catch (error) {
      console.warn('矛盾検査結果のパースに失敗しました:', error.message);
      return null;
    }
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const lists = Object.values(data).filter(Array.isArray);
    data = data.type && data.description ? [data] : lists.length === 1 ? lists[0] : null;
  }
  if (!Array.isArray(data)) return null;
  const items = data.filter(item => item && typeof item === 'object' && item.type && item.description);
  return data.length && !items.length ? null : items;
}

export const isConsistencyAuditReadable = text => readAuditItems(text) !== null;

function Hf(e) {
  return (readAuditItems(e) || []).map(item => ({
    type: String(item.type || ''),
    severity: String(item.severity || '軽微'),
    location: String(item.location || ''),
    description: String(item.description || ''),
  }));
}
function ep(e,t){if(!e||e.length===0)return"";const n=[`【矛盾検査記録（第${t}章）— 修正済み】`];return e.forEach((o,r)=>{n.push(`  ${r+1}. [${o.severity}] ${o.type}: ${o.description}`)}),n.join(`
`)}function rs(e){return!e||!e.characters||e.characters.length===0?"（キャラクター設定なし — AIが自由に設定）":e.characters.map((t,n)=>{const o=[`${n+1}. ${t.name||"（名前未設定）"}`];return t.sex&&o.push(`性別: ${t.sex}`),t.role&&o.push(`役割: ${t.role}`),t.personality&&o.push(`性格: ${t.personality}`),t.note&&o.push(`詳細: ${t.note}`),o.join(" / ")}).join(`
`)}function tp(e){if(!e)return"（設定なし）";const t=[],n=e.eraCustom||e.era,o=e.worldviewCustom||e.worldview,r=e.genreCustom||e.genre;return n&&t.push(`時代: ${n}`),o&&t.push(`世界観: ${o}`),r&&t.push(`ジャンル: ${r}`),t.length>0?t.join(`
`):"（特定の時代・世界観設定なし）"}

export {
  E,
  Hf,
  Ko,
  ep,
  qf,
  rs,
  tp,
};
