# Manga compatibility / 漫画アプリ互換性

Story Maker v5.7.1 checks the 4–8-panel script handoff against Super FURU AI 4-koma System v9.0.7, including foreground placement, local cast and camera continuity. / Story Maker v5.7.1では、前景配置・コマごとの登場人物・カメラの連続性を含む4〜8コマ台本を、Super FURU AI 4-koma System v9.0.7の仕様と照合します。

The reference snapshot is v9.0.2. The v9.0.7 parser passed all 64 compatibility cases. / 検査基準に使うソースはv9.0.2です。v9.0.7の台本読み込み処理で64件の互換性検査に合格しました。

Manga scripts for Super FURU AI 4-koma System v8.2.7 can assign a curved or open border to a panel edge and order foreground figures from distinct panels. The brush-up compares the revised layout with the saved reading order before accepting it. Transfer the page script to STEP2 and the character material to STEP1. / 漫画アプリv8.2.7向けの台本では枠の辺に曲線・開放を指定し、別のコマから出る前景の重なり順を決められます。改稿後は保存済みのコマ順と配置を照合します。台本はSTEP2へ、人物資料はSTEP1へ渡してください。

`4koma_scenario` keeps its saved mode ID, but generates **4–8 panels** for the manga app's default free-layout mode. The separate `4koma` story mode remains four panels. / 保存済みモードID `4koma_scenario` を維持し、漫画アプリの既定の自由配置に合わせて**4〜8コマ**を生成します。別の `4koma` モードは4コマのままです。

- Choose the count from the story and record `PanelCountReason`; preserve an accepted count during revision. / 内容から必要なコマ数を選んで `PanelCountReason` に理由を書き、改稿時も採用済みコマ数を保持します。
- Put one `PageComposition` JSON line after `Scenario:` and before panel 1. Preserve it through cleanup. / `Scenario:` と1コマ目の間に `PageComposition` の1行JSONを置き、最終整形でも保持します。
- Use the manga app's unchanged page-composition validator and guidance, copied to `src/vendor/nanoMangaPageComposition.js` from its MIT-licensed `src/lib/manga-page-composition.js`. / 漫画アプリのMITライセンスの同ファイルから、ページ構成の検証と指示を変更せず取り込んでいます。


### Foreground figures in STEP2 / STEP2の前景人物

List the panels covered by a foreground figure in `foregrounds[].over`, for example `[2]` or `[3, 2]`. Story Maker converts a single integer in generated output to a one-element array before copying the script to STEP2. Manually edited scripts are checked as written. Both v8.3.8 and v8.3.9 accept the resulting array and preserve the order of panels, speakers and dialogue.

前景人物が重なる先のコマを `foregrounds[].over` に `[2]` や `[3, 2]` のような配列で指定します。生成結果が整数の `2` なら、Story Makerが台本の確定時に `[2]` に整えます。手入力・編集した台本は記載どおりに検査します。元コマ自身、範囲外の番号、重複は修正が必要です。漫画アプリv8.3.9では、コマ数の自動選択中も該当欄を示して原案の修正を試みます。整形後の台本はv8.3.8にも渡せます。

### Character handoff / 人物設定の受け渡し

When Story Maker has actually imported character-sheet images into its character settings, it outputs the scenario only. Supply the same sheets to the manga app and include references for all characters used. Images are not automatically compared between apps. Without an imported character sheet, Story Maker adds separate STEP1 character text after the final scenario and provides full, scenario-only and character-only copy. Names, appearance and clothing follow the scenario; different ages of one person stay within one entry. / Story Makerでキャラクターシート画像を実際に取り込み人物登録した場合は、台本だけを出力します。漫画アプリにも同じシートを読み込み、登場人物全員の資料を用意してください。両アプリの画像の同一性は自動照合しません。シート未取り込み時は、最終台本の完成後にSTEP1用人物設定を別途追加し、全文・台本のみ・人物設定のみの3種類をコピーできます。名前・外見・服装を台本に合わせ、同一人物の年齢違いは一つの項目内にまとめます。

1. Copy the character text to the manga app’s STEP1 “人物情報” (`#reference-recognition-editor`). / 人物設定だけをコピーし、漫画アプリのSTEP1「人物情報」（`#reference-recognition-editor`）へ貼ります。
2. Copy the scenario to STEP2 “生成されたシナリオ”, then run STEP3 to build the image prompt. The scenario copy route is **STEP2 → STEP3**. / 台本だけをSTEP2「生成されたシナリオ」へ貼り、STEP3で画像指示文を作ります。台本コピーの経路は **STEP2 → STEP3** です。
3. Use STEP4 for image generation. Full copy retains clearly separated STEP1 and scenario sections; separate copy buttons avoid mixing their contents. / STEP4で画像を生成します。全体コピーではSTEP1用と台本用を区切り、それぞれの個別コピーボタンで混在を避けられます。

With no character-reference images, usable STEP1 character text defines the cast in both API prompts and Web copy. Backgrounds and style examples are not character references. With character images, their identity priority is retained. Empty or insufficient character text does not bypass input validation. / 人物参照画像がなくても、十分なSTEP1の人物設定があればAPI指示文とWebコピーの両方で人物を定義します。背景や描法見本は人物参照画像として扱いません。人物画像がある場合は、その同一性を優先する既存の動作を保ちます。空欄や不十分な設定で入力検査を迂回することはできません。

## Automatic checks / 自動検査

For the distributed Windows ZIP, use the launch batch file or run npm run start:local. It checks the bundled contract against the reviewed hashes. Development and release checks below read the upstream source. / Windows配布ZIPは起動バッチまたは npm run start:local で起動します。配布ZIP内の契約ファイルを確認済みハッシュと照合します。開発・リリース時は下記のとおり取り込み元ソースを照合します。

`npm run dev`, `npm test`, and `npm run build` run `npm run check:nano-4koma-contract`. The historical command name is retained. The Antigravity official manga release's validation stage runs the same Story Maker command before publication. / 開発起動・テスト・ビルド時に既存名の互換性検査を実行します。Antigravityの漫画アプリ正式公開でも、公開前の検証段階で同じ検査を実行します。

The default source is the adjacent `../nano-banana-pro`. `NANO_BANANA_PRO_ROOT` may explicitly select another checkout. Missing source is an error. Story Maker CI checks out the public manga `main` branch alongside Story Maker. / 既定の参照先は同じAntigravity内の `../nano-banana-pro` です。別配置は環境変数で明示できます。ソース欠落はエラーにします。Story MakerのCIでは公開中の漫画アプリのmainを隣へ取得します。

The gate compares the specification, parsing/validation boundaries, story-structure policy, emitted legacy format, shared rendering rules and styles, and the exact vendored composition module. It also executes the actual manga parser on 4, 5, 6, 7 and 8 panels, speech, silence, multiple speakers and nested quotes, and verifies malformed inputs are rejected. / 仕様書、解析・検証境界、物語設計、従来形式、共通描画ルール・画風、取り込んだページ構成コードを照合します。実際の漫画パーサーへ4〜8コマ、台詞・無言・複数話者・入れ子引用を渡し、不正入力の拒否も確認します。

Source drift means **review required**, not proven incompatibility. Line-ending differences are ignored; unrelated files do not invalidate the baseline. / ソース変更は**追従確認が必要**という意味で、非互換と断定するものではありません。改行コードの差や対象外ファイルの変更では停止しません。

## When the manga contract changes / 漫画アプリの仕様変更時

1. Read the reported diff and current `docs/scenario_spec.md`. / 指摘された差分と現行仕様書を読みます。
2. Update Story generation, output validation, cleanup and revision handling where necessary. Synchronize the vendored module unchanged if its source changed. / 生成・検証・整形・改稿の影響箇所を修正し、必要なら取り込み元のページ構成モジュールをそのまま同期します。
3. Add meaningful valid/invalid compatibility cases and verify normal API generation when runtime behavior changes. / 正常例・異常例の互換性検査を追加し、実行時の挙動を変えた場合は通常経路のAPI生成も検証します。
4. Only after review, update `scripts/nano-contract-baseline.json` and any reviewed prompt hash. Do not refresh hashes merely to silence a failure. / 差分確認後にのみ基準ハッシュを更新します。検査を通すだけの無条件更新は禁止です。

These are checks at explicit development/release events. No resident watcher, periodic job, automatic code rewrite, deployment or paid generation is installed. / 開発・公開操作時の検査です。常駐監視、定期実行、ソースの自動書換え、デプロイ、有料生成は追加していません。

## Reviewed manga versions / 確認済み漫画アプリ版

- **v8.7.4** is the current reviewed contract. The actual manga parser verifies 4–8-panel stories, dialogue and speakers, insets, top bleed and authored breakouts. An authored inset stays inside the parent. The separate artwork observation mode can accept a touching inset. / **v8.7.4** が現行の互換性基準です。4〜8コマ、話者と台詞、差し込み、上辺のタチキリと指定した枠越えを漫画アプリの実パーサーで確認します。台本上の差し込み小コマは親コマの内側に置きます。作画後の観測モードでは親枠に接していても扱えます。

- **v8.5.6** is a reviewed contract snapshot. The manga app’s Gemini fixed-count generation and its visual inspection of rendered inset panels changed. Authored Story Maker scripts still keep insets within the parent panel and preserve reading order, speaker and dialogue. / **v8.5.6** は互換性を確認済みです。漫画アプリ側で Gemini のコマ数固定生成と作画後の差し込み小コマの検査が変わりました。Story Maker の台本では引き続き、小コマを親コマの内側に収め、読順・話者・台詞を維持します。

- **v8.5.2** is a reviewed contract snapshot. Story Maker hands off the existing panel geometry, speaker and dialogue fields. For cross-panel overlap, keep the silhouette connected to its source pose and leave clear space in the receiving panel. / **v8.5.2** は互換性を確認済みです。Story Makerは従来のコマの配置・話者・台詞を引き継ぎます。人物がコマをまたぐ場合は、元のコマのポーズから輪郭をつなげ、重なり先のコマに空間を確保します。

- **v8.4.4** accepts Story Maker’s existing scenario format, including optional asymmetric staging and motion blur on a specific moving contour in the situation field. The compatibility check also verifies that it preserves the panel count, speaker and dialogue. / **v8.4.4** はStory Makerの既存台本を受け入れます。「状況」欄で片側に主役を置く構図や動く輪郭に限ったブラーを指定できます。互換性検査ではコマ数・話者・台詞も照合します。
- **v8.4.2** is the baseline for fixed-count automation. Story Maker hands off 4–8-panel scenarios, including diagonal and inset layouts, and checks panel order, speaker and dialogue with the manga parser. The fixed-count options in the manga app do not change Story Maker's scenario format. / **v8.4.2** で固定コマ数の全自動生成を確認しました。Story Makerは斜め枠や差し込み小コマを含む4〜8コマ台本を渡し、漫画側のパーサーでコマ順・話者・台詞を照合します。漫画アプリ側の固定コマ数指定を追加しても、Story Makerの台本形式は従来どおりです。
- **v8.2.5** supports diagonal frames (`corners`) and inset panels (`insetOf`). Keep insets immediately after their parent in the reading order. Use v8.2.5 or later when handing off a scenario that uses these fields. / **v8.2.5** は斜め枠（`corners`）と差し込み小コマ（`insetOf`）に対応します。読順では差し込みを親コマの直後に置きます。これらの指定を使う台本はv8.2.5以降へ渡してください。
- **v8.2.4** accepts the existing rectangular scenarios with their original dialogue and order. Use the original file when continuing an older work. / **v8.2.4** の矩形台本は台詞・読順を保ったまま使えます。旧作品を続ける場合は元のファイルを使ってください。
- The main check compares the vendored composition module and its dependencies with the current reviewed source. To verify v8.2.4, set `NANO_BANANA_PRO_ROOT` to a separate checkout of that release and run `npm run check:nano-4koma-contract -- --legacy-8.2.4`. Both checks exercise the actual parser for each version. / 通常の検査は、取り込んだページ構成モジュールとその依存ファイルを現行の確認済みソースと照合します。v8.2.4を確認するときは、その版のソースを `NANO_BANANA_PRO_ROOT` に指定し、`npm run check:nano-4koma-contract -- --legacy-8.2.4` を実行します。各版の実パーサーで動作を確認します。

## Reviewed manga 8.0.0 boundary / 漫画8.0.0の確認範囲

The shared validator and its pure `page-production-contract.js` dependency include an explicit internal book-page mode for 1–3 panels. Story Maker continues to author and accept 4–8 panels; it does not enable that book workflow. The ordinary four-panel and free-layout prompt/style contracts remain unchanged. Compatibility checks exercise 29 valid/invalid cases, including book-only 1–3 acceptance by the manga parser, rejection by ordinary modes, and exact dialogue/character handoff. / 共通の検証モジュールと純粋な依存ファイルを同期しました。漫画側の明示的な本ページモードは1〜3コマにも対応しますが、Story Makerの生成・受入範囲は4〜8コマのままです。通常の4コマ・自由配置の指示と画風は維持し、29件の正常・異常例でモードの区別、台詞と人物設定の受け渡しを確認します。

The reviewed hashes match published manga [v8.0.2](https://github.com/FURUYAN1234/nano-banana-pro/releases/tag/v8.0.2), commit `901f2baae6fb8ba3d0b099a00147ca69024bc39e`; the annotated tag resolves to the same commit. Only the `scenario-validation.js` hash changed from the prior review, after checking its draft-validation fix. `reviewedWorkingTree` is false. / 基準ハッシュは公開済み漫画アプリv8.0.2のコミット `901f2baae6fb8ba3d0b099a00147ca69024bc39e` と一致し、注釈付きタグも同コミットを指します。編集中の検証修正を確認したうえで、前回の基準から`scenario-validation.js`のハッシュだけを更新しました。`reviewedWorkingTree`はfalseです。

Five additional checks cover a valid free four-panel source, malformed/empty JSON, semantic composition failure and restoration. Manga draft validation must return invalid with `compositionError` rather than throw; Story Maker still rejects incomplete output, and input text remains unchanged. The original 24 cases remain. No runtime/vendor, provider/model, Story Maker version or paid API behavior changes are included. / 追加5件では、自由配置4コマの正常台本、不完全・空のJSON、構成上の不正、元の台本への復元を確認します。漫画側は例外ではなく`compositionError`付きの不正状態を返し、Story Maker側は未完成の出力を引き続き拒否します。入力は書き換えず、元の24件も保持します。実行時コード・取り込みモジュール・モデル・Story Makerの版・有料APIの動作は変更していません。
