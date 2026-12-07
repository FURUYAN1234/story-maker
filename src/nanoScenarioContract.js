import { assertGeneratedPageComposition, normalizeGeneratedPageComposition, SCENARIO_PAGE_COMPOSITION } from './vendor/nanoMangaPageComposition.js';

// Reviewed snapshots of the adjacent Nano STEP2 rules. Portable at runtime;
// scripts/check-nano-4koma-contract.mjs detects changes to these source exports.
export const NANO_SCENARIO_RULES = [
  {
    "file": "composition-variety.js",
    "name": "SCENARIO_COMPOSITION_VARIETY_RULES",
    "text": "\n             - **【物語に合わせた水平方位・ポーズの設計】**:\n               * カメラの高低差・傾き・強い遠近感と画角の大胆な変化を積極的に使う。会話場面でも机周りの中景や肩越しに固定しない。\n               * 各[Camera:]タグには、ショット種類・高さ・傾きだけでなく、被写体に対する水平方位（左前斜め／右前斜め／背後寄り3/4／肩越し等）を物理的に明記せよ。\n               * カメラ名の変更だけを変化として数えない。肩越し・三分割・ボケは高さを指定しない。アオリ／俯瞰、上下左右の撮影位置、寄り引き、レンズの遠近感を別々に設計し、会話や静かな場面をアイレベルへ一律に揃えない。ズームインは被写体が占める範囲、ズームアウトは人物の小ささと周囲の広がり、望遠効果は遠い撮影位置と長い焦点距離による背景の相対的な大きさ・距離の圧縮で示す。ボケだけを望遠効果としない。\n【カメラのページ設計】\n- 自動設計する各コマはアイレベルを禁止し、顔の高さから明確に離れた俯瞰またはアオリを選ぶ。撮影高度・仰俯角と、顔・身体・小道具・背景に見える上面または下面をCameraへ書く。会話・静かな間・文字の可読性を理由に水平な顔の並びへ戻さない。ユーザーが明示したアイレベルや固定・反復構図だけはその指定を守り、生成AIが書いたCameraをユーザー指定とみなさない。角度の強さは場面と明示指定に合わせ、全コマを極端な歪みに揃えない。\n- 4コマ全体を比較してからCameraを確定する。各コマの役割（発見・疑念・関係の変化・帰結など）に最も効く撮影位置・水平方位・距離・レンズ感・被写体配置・奥行きの作り方を選び、Cameraへ役割と見える投影を書く。名前だけ違う同じ視点を、離れたコマも含めて重複させない。アオリを反復して見せ場の落差を消さず、動作・受け手・小道具・環境から内容に合う奥行き源を選ぶ。明示された同型ショットや意味のある静かな反復は保持する。\n- 上下左右前後の撮影位置、高低と仰俯角、寄り引き／ズーム、広角の前後差・望遠の圧縮、ダッチアングルのロールを別々に選ぶ。肩越しだけでは高さ、ダッチだけではアオリを意味しない。自動設計では魚眼・フィッシュアイを使わない。広角・超広角は使えるが、通常の直線投影を保ち、円形のレンズ枠や樽型の歪みを追加しない。全種類を使う順番表にせず、人物の位置・視線・受け渡しと読順が自然につながる範囲で、各コマの目的に合う見た目の変化を作る。\n- 寄り・中景・引きの役割も比較する。原則少なくとも1コマは、身体演技と周囲の空間・人物間距離が読める引きを内容に合わせて設計する。Cameraに身体が入る範囲（腰・膝・全身など）と前景／奥の人物の大小差を書く。全員を一律に小さくしたり、占有率を固定しない。手前の人物が大きい広角の引きも使える。身体の重心・姿勢・相手への働きかけを見せるコマには高さを割き、全コマ同じ高さへ収めるために顔だけへ寄らない。重要な細部は別の寄りへ配分し、既存の台詞・出来事・明示指定は削らない。コマ番号や全員の足先は必須にしない。明示された画角・占有率・寄りだけの構成・意図のある反復は保持する。\n- 新規のアオリは「低い位置」だけで終えず、立位・着座・デフォルメ後の人物に対する撮影高度と仰角を決め、顔・身体・背景が同じ投影になる見え方を書く。大胆な引きとアオリを組み合わせる見せ場では、腰や膝を含む身体軸、下から見える顎・小道具や環境の下面、上へ収束する縦線と前後の大小差を使う。天井だけ、傾いた背景だけで代用しない。緩い見上げ・水平・俯瞰の明示指定は強いアオリへ変えない。\n- 物の題名・数値などは初めて読むコマで判読できる大きさを確保する。同じ情報を再掲するコマでは、物の同一性と人物の反応が分かればよく、全文を毎回読める大きさへ戻す指示を追加しない。ユーザーが明示した再掲可読指定や、そのコマで必要な新情報は保持する。\n               * 画角を目に見える構図へ翻訳する。俯瞰なら頭頂と机の天面と床の奥行き、床近くの煽りなら物語上の見せ場に合う手・顔・重要な小道具・環境の奥行きから上へ伸びる身体、傾きなら斜めに走る床・机・身体の軸を具体的にCameraへ書く。足だけを手前へ大きく突き出す構図を既定にしない。走る・踏み込む・蹴るなど脚の動き自体が見せ場のときだけ、支持脚と重心が読める足の短縮遠近法を使う。強度語だけで済ませない。\n               * IMPACTやHyper Perspectiveを、正面顔・中央配置・レンズへ突き出す手へ固定変換しない。手のひらをレンズへ向けるのは、人物が物語内のカメラ／観客へ明示的に働きかけるActionだけ。物・人物・支持面への接触では、手指と手のひらを実際の接触対象へ向け、体軸・重心移動・受け手の反応・小道具または環境の前後差で迫力を作る。\n               * 新規構成では文字を読むコマと身体演技を見せるコマの役割を考え、毎コマで画面の全文・全員の顔・全身を同時に見せる必要を作らない。アオリは対象の顔より低い撮影位置と見える下面、望遠は異なる距離の既存の人物・環境の比較を確保する。ちびキャラや低い姿勢でも投影をアイレベルへ戻さない。既存台本では台詞・出来事・明示された可読文字や動作を削除せず、その条件で成立する見せ方を選ぶ。\n               * 物に印字された文字と吹き出し・字幕を区別する。印字は物の面と同じ透視投影に従い、吹き出し・字幕の可読性はカメラの高さや向きを拘束しない。文字を読むコマでも正面・アイレベルを既定にせず、指定文言と物の使用方向を保てる斜め・俯瞰などの位置を選ぶ。\n               * 水平方位やショットの種類数にノルマを設けず、見せ場と静かな間に合う位置を選ぶ。未指定部分には左右・前後・高低・寄り引きの変化を使い、ユーザーが明示した正面・アイレベル・反復構図は保持する。正面という水平方位だけではアイレベルを許可しない。\n               * 主役の肩・腰・顔の向きは視線と動作に合わせる。動きの見せ場には自然なひねりと前後差を使い、静止や左右対称が指定された場面へ角度やひねりを追加しない。\n               * アクション以外の通常の結末でも、ニュースへの反応や作業の転機など、話に合う見せ場には大胆な全身の動きを使ってよい。踏み込み、重心移動、胴体の反り・ひねり、手足の伸縮、反動を、その場面の動作として読める一瞬にまとめる。毎回・毎コマの義務や確率・枚数のノルマにはせず、静かな間と対比し、合わない題材では無理に挿入しない。記事の事実・人物像・指定台詞を変えず、無関係な戦闘や事故を足さない。アクション選択時はこの任意演出に留めず、専用の身体演技と動作連続性の条件を満たす。\n               * 両手を使う動作では、Actionの内容と手の本数を保ったまま、左右の手に前後差・高さ差・役割差をつける。両手を同じ高さでレンズ側へ広げる左右対称ポーズを既定値にするな。\n               * 明示されたユーザー構図や物語上必須の視線・Actionは上書きしない。構図多様化は同じ出来事を別の物理カメラ位置と身体軸で見せるために使う。"
  },
  {
    "file": "composition-variety.js",
    "name": "SCENARIO_GESTURE_VARIETY_RULES",
    "text": "\n             - **【物語に合わせた身体演技・ジェスチャー】**:\n               * キャラクター参照画像に写るポーズは顔・髪・衣装・体格の同一性資料であり、性格を示す定番動作ではない。参照ポーズを各コマのActionや決めポーズとして反復するな。\n               * **ACTING IDENTITY**: キャラクター情報に明示された前傾・姿勢の保ち方・身振りの振幅や頻度・視線の使い方・物を確認する癖などの演技傾向は、各人物を見分ける一貫した偏りとして反映する。ただし同じポーズを全コマで反復しない。物語のAction、動作段階、相手、接触対象に応じて同じ傾向を別の動きとして表す。参照画像のポーズだけから演技傾向を推測しない。\n               * 身体演技の種類数にノルマを設けない。物を扱う、移動・重心移動、相手との受け渡し、環境へ働きかける、抑制した反応、動作後の余韻などを、物語の因果に合わせて選ぶ。\n               * 指し示し、突き出し、支持面への打撃を一つの系統として回数制限しない。ただし見せ場の既定ポーズにもしない。対象・目的・身体の軸・動作の大きさを変え、全身の誇張や強い短縮遠近法は、実際の接触対象・受け手・小道具・環境の奥行きに沿って使う。\n               * 手のひらをレンズへ向けるのは、物語内のカメラや観客がActionの明示的な相手である場合だけ。人物・小道具・支持面へ働きかける手は実際の接触対象へ向け、正面顔とレンズ向きの手を感情表現の定型として追加しない。\n               * 静かな間と大きなリアクション、寄りと引き、通常絵と指定された劇画・ちびキャラ・集中線の落差でコマの緩急を作る。明示された無反応や静けさは保ち、全コマを大騒ぎにも静止画にも揃えない。\n               * 各Actionでは動作の直前・最中・直後のどの瞬間か、支持脚または着座面、重心、左右の手の役割、接触対象を具体化する。顔、重要な手、小道具が重ならない読みやすいシルエットを作る。\n               * 1人に同時表示する手の役割は、左手1つ・右手1つの最大2つに限定する。各役割の左右を明記し、両手が埋まっている人物へ眼鏡調整・指差し・拭く・持つ等の第三の手動作を追加しない。前の動作から次へ移る場合は、最終瞬間に見える左右2役だけを書き、完了済みの手動作を同時に残さない。\n               * 全コマの寄りが明示されていない限り、動きの頂点では少なくとも1コマ、主役の頭から足先までが入る画角を確保し、腰のひねり・膝・支持脚・踏み出しやのけぞりで演じる。机や吹き出しで毎回下半身を隠さない。別のコマの寄りや静かな間と画面内の人物の大きさ・重心の動きをはっきり変える。\n               * ユーザーが明示した動作は必ず保持する。人物の同一性、台詞、小道具の所有・向きと手足の接続・本数を保ち、同じ出来事を大胆に演じる。"
  },
  {
    "file": "composition-variety.js",
    "name": "SCENARIO_PROP_CAUSALITY_RULES",
    "text": "【題材と小道具の因果】\n- 小道具は登場人物がその場で何をするために必要なのかで選び、形・機能・材質・所有者を保つ。元資料の事実とユーザーが明示した小道具・形状・反復演出を最優先で保持する。\n- 数値や増減を説明するだけの紙・図表を既定の主役にしない。出来事固有の設備、実物、操作と、それを受ける人物の行動を視覚証拠にする。必要な数値や文言は改変せず、原文にない出来事を事実として描かない。\n- 「増える・足りない・広がる」を、同じ物の長さや枚数を増やすだけの展開へ機械的に変換しない。巻物・蛇腹・連続用紙を汎用の解決装置にせず、題材・実際の素材・明示指定が必要とする場合に使う。紙を一律に禁止したり、同じ代用品へ一律に置換したりしない。\n- 既存シナリオの強化では既存の事件・展開を置き換えない。新たな小道具や伸長・継ぎ足しの仕掛けを、演技・背景・効果の強化だけを理由に追加しない。明示された操作や形状は保持し、選択カテゴリ内の見せ方を改善する。\n- 小道具の単調さを避けるために絵をおとなしくしない。指定された大胆なカメラ、強い遠近感、全身演技、人物同士の働きかけと反応、見せ場と静かな間の落差を保つ。"
  },
  {
    "file": "composition-variety.js",
    "name": "SCENARIO_READING_RHYTHM_RULES",
    "text": "【視線誘導と密度の緩急】\n【吹き出し配置の共通形式・座標】\n各コマに1行の BalloonLayout: JSON配列を置く。台詞順に {\"speaker\":\"台詞と同じ話者名\",\"x\":0.7,\"anchor\":\"話者の位置と見える頭の輪郭\",\"route\":\"尾を通す余白\"} を1発話1件、無言なら[]。speaker・x・anchor・routeは必須で、台詞本文は重複させない。yだけは任意で指定でき、その他のキーを追加しない。\nxと任意のyは必ずそのコマ内の正規化した吹き出し中心座標（xは左0・右1、yは上0・下1、0<x<1、指定時は0<y<1）。PageCompositionのページ全体座標とは別であり、コマのページ上のx/y/w/h範囲へ直接比較しない。コマ幅がページの半分でもコマ内x=0.8はそのコマの内側である。値は各コマのCamera・演技・文字量に合わせ、例の数値を固定使用しない。\n吹き出しは台詞順に右→左（xは厳密に減少）。単独なら話者側の余白に置く。複数なら身体の左右と発話順を別々に決めてから矛盾を埋めるのではなく、Camera・状況の話者位置、吹き出し中心x、anchor、routeを同時に設計する。反対側の話者へ同じ上部通路を使う交差した尾を作らない。人物の画面左右だけで直ちに矛盾と決めず、実際に非交差の余白経路が成立するかを確認する。明示された人物配置・カメラ・台詞順は保存し、未指定の余白・高さ・前後配置から解決する。\n- 【最優先：プロの視線誘導】各コマを「入口→主な注視対象→相手の反応または重要な小道具→次の吹き出し／次コマへの出口」の順で読めるよう、Cameraと状況へ具体化する。人物の視線、顔・胴体の向き、手の動き、斜線、光、明暗差、余白を同じ流れへ揃える。話の面白さ、オチの間、表情と身体演技を弱めて整えるのは禁止。台詞順、明示Camera/Action、人物同一性、解剖、小道具の物理を守った範囲で、読者の目が迷う同格の主張や行き止まりを避ける。\n- 4コマ全体を読んで、物語上の見せ場と、それを引き立てる静かな間を選ぶ。何コマ目を最大にするか固定せず、全コマを最大音量にも同じ密度にも揃えない。明示された静けさ・反復構図・演出は優先する。\n- 各コマの注視対象を、既存の表情・手の動き・重要な小道具などから1つ定め、「状況」に具体化する。在場と画面内の主張を分け、必要な脇役は小さく／低コントラスト／背面など、指定動作・視線・人物の同一性を保てる見せ方にする。全員を同じ大きさの顔で並べない。見せ場は小さな発見や沈黙でもよい。\n- 描き込むコマ・選択的に省くコマ・背景を大胆に省略する抽象コマを、物語に合わせてCamera／状況へ明記する。抽象コマでは既に伝えた場所の描き直しより感情と動作を優先し、白地や平坦な面を使ってよい。物語に必要な小道具・接触・位置関係は残す。デフォルメは許可された画風とコマだけで顔・身体のシルエットを大胆に変え、参照画風固定や明示された通常頭身を守る。\n- 注視対象には人物同士の働きかけと受け止めも含む。相手の視線・顔・手の反応が必要なら、脇役という理由で小さくぼかさない。人物ごとに視線の対象、重心、左右の手、反応の段階を描き分け、明示された一斉動作は保つ。カメラの高低差だけでなく引きと寄り、身体軸と前後差を大胆に使う。\n- 台詞・話者・尾を一組として、人物配置と吹き出しを同時に設計する。状況に話者・受け手の画面上の左右／前後、働きかけと反応を書く。各コマに1行の BalloonLayout: JSON配列を出力する。台詞順に {\"speaker\":\"台詞と同じ話者名\",\"x\":0.7,\"anchor\":\"話者の画面位置・奥行き・見える頭の輪郭\",\"route\":\"どの余白からその話者へ尾を通すか\"} を1発話1件、無言なら[]。xはコマ内の吹き出し中心（左0・右1）、0<x<1で発話順に厳密に減少。値はそのコマのCamera・演技・文字量から設計し、例の数値を固定使用しない。尾は同じ話者の見える口元か頭の輪郭へ結び、背面の口を見せるために振り向かせない。人物や非話者を尾が横切る案を避け、手・表情・小道具を隠さない余白を状況と一致させる。台詞・話者・順とカメラを保ち、全員を横一列や同じ距離へ固定せず、奥行きと高さの差で演技を保つ。\n- 隣接コマの人物の大きさ、余白、背景の描き込み、光と効果の密度に意味のある落差を作る。静かなコマでも場所と奥行き、環境の形・明暗のまとまりを保つ。被写界深度に応じて焦点から離れた背景はぼかしてよい。主役・手元・重要な小道具は明瞭にし、同じ距離の物には整合するピントを与える。背景の白抜きを既定にせず、残す空間と省く細部、ピントの位置をCamera・状況へ具体化する。妄想や小物で全ての隙間を埋めず、密度調整のために台詞を削らない。\n- 強弱の理由は既存のCameraや状況へ反映し、画像に設計ラベルや説明文を追加しない。内容に応じた高さの4コマ枠、人物、出来事、指定Camera/Action、画風の指定を守る。"
  },
  {
    "file": "facial-acting.js",
    "name": "SCENARIO_FACIAL_ACTING_CONTRACT",
    "text": "【顔の演技設計（顔が読める人物だけ）】\n- 各コマで指定Cameraから顔が見える主な話者・リアクション役だけに、眉、まぶたと目の開き、視線の相手、口の形、頭と胴体の傾きから場面に効く3項目以上を自然な一文で「状況」または「リアクション」に書く。タグの羅列にしない。背面・顔の遮蔽・顔を含まない接写にはこの顔項目数を適用せず、見える身体の緊張や重心で演技を書く。発話しても顔を見せる必要はなく、BalloonLayoutのtailは話者の頭側へ向け、見える口元を要求しない。\n- 誰の働きかけをどう受け止めた瞬間かを決め、人物ごとの反応の段階を描く。動作の途中の頭・肩・胴体・重心と、眉・まぶた・口の形を連動させる。無言の人物へ一律に開口した驚き顔を配らず、閉じた口の緊張や笑み、目を細める判断も場面に応じて使う。発話・絶叫・一斉反応の明示は保持し、全員の口を閉じる逆の定型にもするな。静かな間と大胆な全身演技の振幅を保つ。\n- 顔の演技は指定Cameraから見える部分だけ。背面は後頭部の傾き・肩の緊張・重心で伝え、見えない目や口を見せるための横顔化・振り向きを追加しない。明示された振り向き・横顔は保持する。表情のための寄りやカメラ移動も禁止し、Action・対人視線・小道具を保つ。"
  },
  {
    "file": "final-panel-staging.js",
    "name": "SCENARIO_EXPRESSIVE_STAGING_CONTRACT",
    "text": "【漫画の表現優先】\n- 美しく、見やすく、楽しく、人物が生きて見える漫画を最優先する。説明を並べるだけにせず、感情・関係・帰結を読める視覚的な見せ場にする。\n- 通常の演技は漫画としてオーバー目に設計する。重心の移動、全身の動勢、明瞭なシルエット、表情の強弱、主役と反応役の対比を具体的に描く。台本で指定された静止・真顔・沈黙は対比として生かす。\n- 目の高さの平凡な対面図を既定にしない。カメラの高低、傾き、距離、奥行きと画面内の大小差で視線誘導を設計する。明示されたカメラ・反復構図は守る。\n- どの画風でも、カメラ・動作の支点・表情を保ち、描線・顔の面構成・陰影・材質や頭身で違いを読ませる。ユーザーの明示的な頭身・画風指定は保持する。\n- 各コマは動作の意味が伝わる一瞬を選び、カメラから見える身体の向き、支持、接触、小道具の面を整理する。背面は後頭部の傾き・肩・重心で演じ、顔を見せるための横顔化・振り向きを追加しない。明示された振り向き・横顔は保持する。頭や身体に固定された付属品も同じ回転・投影に従い、見える表・裏・側面を揃える。動線だけで動作を代用せず、手順を同時に詰め込まない。画面・紙の表は実際の使用者へ向け、読者への見せやすさのために反転しない。\n- 撮影位置・レンズ・傾きが決める画面上の投影を先に考える。高速動作を一枚で読ませるのに役立つときだけ、状況に素早く動く部位と画面上の軌道、読み取れるよう残す接点や支点を書く。高速の山場では、動く輪郭に沿う局所モーションブラーを一つ以上の速い動作に割り振る。誰のどの部位や物が画面上でどちらへ動くかを書き、「その部位だけにモーションブラーを入れる」と指定する。流線や擬音は補助にする。ブラーなしや静止の明示指定は保持する。顔・接点・文字のうち読ませる箇所は鮮明に残す。動く形の後縁から同じ色面を細く伸ばす場合は「形の尾を添える」と状況に記す。形を流すために視点や画角を変えない。意図した静止や動きの止まる瞬間は形を流さない。\n- 人物は同じ時間と空間を生きている。前コマからの位置・動作・小道具の状態を引き継ぎ、働きかけ→受け手の反応→次の行動が読めるようにする。共通の注視や意図的な静止は保ち、反応を全員に複製しない。\n- 物語の手掛かりを順に見せたいコマでは、主役を片側に寄せ、次に読ませる既存の反応や小道具を離れた側に小さく置き、その間に視線を通す余白を取る。大きさと明暗差で主役から次の手掛かりへ導く配置を状況に書く。動作に必要な距離や位置関係、指定カメラ・対称構図・吹き出しの読順を保つ。\n- 顔・手・台詞へ読者の視線を導く余白を取り、人物と背後の明暗・色温度・輪郭の差で演技を浮かび上がらせる。背景の奥行き・材質・光源は残し、白く消して分離を代用しない。\n- 強化では選択された編集カテゴリ内に限って適用し、事実・台詞・人物・結末・指定画風は変えない。これは生成時の演出目標であり、動作数・派手さのノルマや軽微な差による再生成条件ではない。"
  },
  {
    "file": "final-panel-staging.js",
    "name": "FINAL_PANEL_ACTIVE_STAGING_SCENARIO_CONTRACT",
    "text": "【4コマ目の演出】\n- 4コマ目は、人物の行動・反応・間・構図のいずれかで、話の帰結を絵として読めるようにする。\n- 群像を描く場合は、各人物の役割が話に合うように配置する。無意味な横一列の集合写真や、同じポーズの反復を既定にしない。\n- 静止や沈黙がオチ、余韻、緊張に効く場合は保つ。脇役全員に手の動作を追加したり、画面を過密にしたりしない。\n- 前景・中景・後景、表情、手、小道具は、必要なものを読み取れるように整理する。"
  },
  {
    "file": "seasonal-outfit.js",
    "name": "SCENARIO_WARDROBE_CONTRACT",
    "text": "CHARACTER IDENTITY, NOT STORY SETTING:\nキャラ情報から名前・顔・髪・体格・性格・口調・人物間の関係性を保つ。参考衣装は今回の衣装・舞台・職業・出来事を決める根拠にしない。性格欄の学校・職業上の役割も、今回の場面をその活動へ変える理由にしない。\n今回の題材・原文・ユーザー指定から出来事と役割を先に決め、その行為、場所、季節に合う衣装を選ぶ。衣装を使う口実として学校行事や学生ボランティア等を後付けしない。明示衣装指定を最優先し、学校制服は題材・原文・ユーザー指定に学校活動または制服指定の根拠がある場合だけ選ぶ。\n勤務中で職務上の服装が必要な人物には、職業制服・作業服・安全装備を必須とし、私服や一般的なフォーマル服へ一律に置き換えない。来訪者・客・通行人と勤務者を区別し、場所だけを理由に全員を同じ職業服にしない。役割が異なる場合は人物名または役割ごとに衣装をOutfitへ記載する。職務・行事上の指定がない場合は場面に合う私服等を選ぶ。\n「全員コスプレ」等の広い衣装指定は、人物別の具体的な衣装・主な構成・色をOutfitに記載し、状況/Actionの衣装と一致させる。同じ連続場面では再登場時も維持し、衣装の省略を着替えと解釈しない。明示の着替えやコマ限定指定はその範囲を保つ。\n演出強化では確定済みOutfitを維持し、ト書きの衣装もそれに合わせる。参考衣装へ戻さない。衣装の継続のためにCamera・演技・動き・表情・コマ指定の画風を固定/簡略化しない。この内部ルールは漫画のセリフや画面文字にしない。"
  }
];

export const NANO_AUTOMATIC_STYLES = [
  {
    "tag": "NORMAL"
  },
  {
    "tag": "CHIBI_GAG",
    "recipe": "大頭・短い胴・関節ある手足の表情豊かなちびへ再構成。通常アニメのまま不可。Camera/Action・演技/視線/髪/眼鏡と透視を保持、可愛さ目的のズーム禁止。適用Outfit優先、未指定は継続/参照服。服種/色/重ね着をちび化で変えず明示着替えは反映。服の描法/しわは画風/動作に従う。 色は不透明な塗りで鮮明に置き、淡い水彩下地を継承しない。明示された淡色指定は優先。"
  },
  {
    "tag": "GEKIGA",
    "recipe": "Realistic gekiga: Rebuild faces as sculptural GEKIGA: narrow eye openings, small irises partly covered by thick anatomical lids; projecting nose bridge, sidewalls and nostril wings; distinct cheekbone and jaw angles. 全人物を劇画化。顔にも写実的な陰影と斜線。背景・服だけ劇画にしない。 Brush ink; fine hatching is primary, solid black secondary. Keep identity/age/color, gaze and Camera/Action. 色は不透明な塗りで鮮明に置き、淡い水彩下地を継承しない。明示された淡色指定は優先。"
  },
  {
    "tag": "WATERCOLOR",
    "recipe": "前景・人物・小物・背景すべて透明水彩の淡い薄塗り、にじみ、色溜まり、重なる淡い洗い。Dilute luminous color, paper white through light areas, pale soft shadows; no heavy black contours or opaque base. No cel-fill or watercolor filter over anime; pigment shapes build faces and folds. Keep dark hair/wardrobe, legible eyes/hands/text, Camera/Action/identity."
  },
  {
    "tag": "POP_ART",
    "recipe": "顔/髪/服/小物/背景を極太の黒い輪郭、鮮烈で不透明なflat色面、大粒で明瞭な規則的Ben-Day網点で印刷絵へ再構築。網点は顔の陰影にも。グラデやアニメ塗り＋速度線だけは不可。Camera/Action・演技/表情・同一性/固有色・台詞/吹出配置を保持。"
  },
  {
    "tag": "SKETCH",
    "recipe": "Visible pencil strokes and deliberate hatching construct actor faces/hair/clothing; paper grain, readable features, Camera/Action/identity fixed."
  }
];

export const NANO_SCENARIO_MARKER = '[SMK_NANO_STEP2_CONTRACT]';

export const NANO_SCENARIO_OUTPUT_CHECK = `最新の漫画アプリSTEP2・自由配置4〜8コマ互換。
物語の準備・行動・反応・帰結に必要なコマ数Nを4〜8から内容に応じて選び、PanelCountReason: に具体的な理由を書く。乱数や4コマ固定、数合わせで決めない。範囲内の明示コマ数は守る。改稿では確定済みコマ数・順序・ページ設計を保持する。
Scenario:直後にPageComposition:の1行JSONを置く。layout、frames、reason、heroPanels、foregrounds、breakouts、bleedを現行仕様どおり記述する。斜め枠のcorners、差し込み小コマのinsetOfを採用した場合は改稿でも保持し、小コマは親コマ直後に置く。
Topic: / Logline: / Location: / VisualEvidence: / Outfit: / Punchline: / Scenario: を具体的に書く。
単独行の[1コマ目]〜[Nコマ目]（Nは選択した4〜8の整数）に「[EMOTION:]」「[Camera:]」「BalloonLayout:」「状況:」と独立した発話行（無言ならセリフなし）をこの順で置く。
BalloonLayout: は1発話1件のJSON配列。{"speaker":"台詞と同じ話者名","x":0.7,"anchor":"画面位置と見える頭","route":"非交差の余白経路"}。0<x<1で台詞順に厳密に減少、数・話者・順番を台詞に一致させる。
発話は独立行のキャラ名「短いセリフ。」。無言なら[]と独立行の「セリフなし」。「無言」「台詞なし」も意図した無言として保つ。看板・書類等の引用文字は吹き出しにしない。
自動Cameraは俯瞰・アオリの撮影位置と投影を指定し、魚眼は使わない。明示されたアイレベル・固定・反復構図は保持する。
人物の左右・前後、視線、左右2つの手の最終役割、小道具の持ち主・接触・状態を整合させる。自動EMOTIONはNORMAL、CHIBI_GAG、GEKIGA、WATERCOLOR、POP_ART、SKETCHから場面に合わせ、明示画風とシリアスな意図を保持する。
選んだ最終コマも状況と発話（無言指定可）まで書き切る。状況は表情・身体・手・背景・選択後の変化を具体化する。「絵:」「狙い:」等の旧制作メモ欄を加えない。モード名を題材にしない。`;

export const NANO_SCENARIO_FORMAT = `Topic: [題材を表す自然な見出し・15文字以内]
Logline: [誰が何を求め、何を選び、どうなるか]
Location: [題材と行動が成立する具体的な場所]
VisualEvidence: [出来事を絵で伝える具体的な手掛かりを「、」区切り]
Outfit: [人物名または役割ごとに場面に合う具体的な服装]
Punchline: [選択された結末の方向性]
PanelCountReason: [今回の展開・見せ場・間に必要な4〜8コマの選択理由]
Scenario:
PageComposition: [現行ページ構成仕様に従った1行JSON]
[1コマ目]
[EMOTION: 場面に合うタグ]
[Camera: 撮影高度・仰俯角・水平方位・画角・レンズと見える投影]
BalloonLayout: [{"speaker":"台詞と同じ話者名","x":0.7,"anchor":"話者の画面位置・奥行き・見える頭の輪郭","route":"余白から話者へ非交差の尾"}]
状況: [視覚的な状況、人物の左右・前後、表情・身体・左右の手・小道具・背景、働きかけと反応、選択後の変化を具体的な一段落で記述]
キャラ名「短いセリフ。」
（同じコマ形式を2から選択した最終番号Nまで繰り返す。Nや省略記号、説明文は出力せず、全コマを実数の連番で書き切る。）`;

export const NANO_SCENARIO_CONTRACT = [
  NANO_SCENARIO_MARKER,
  '最新の漫画アプリSTEP2・自由配置4〜8コマ互換。以下は生成・改稿・最終出力の共通契約。',
  NANO_SCENARIO_OUTPUT_CHECK,
  SCENARIO_PAGE_COMPOSITION,
  NANO_SCENARIO_FORMAT,
  '見出しは単独行の[1コマ目]〜[Nコマ目]（4〜8）とする。各コマは「[EMOTION:]」「[Camera:]」「BalloonLayout:」「状況:」と独立した発話行（無言ならセリフなし）をこの順で置く。Scenario: の直後は必ず PageComposition: の1行JSON、その次に[1コマ目]を置く。最終コマの状況と発話（無言指定可）まで完走し、その後に別の小説や説明を続けない。',
  '発話は発話部分で独立したキャラ名「短いセリフ。」の行にする。話者数や台詞数の数合わせはしない。無言なら[]をBalloonLayoutに置き、発話部分の独立行に「セリフなし」と明記する。「無言」「台詞なし」も無言の意図であり、発話を補わない。発話の末尾は「。」「！」「？」等で閉じ、引用括弧を対応させる。',
  '台詞の引用内引用は保つ。看板・画面・書類・小道具の引用文字は状況または絵に置き、話者や吹き出しとして数えない。明示文字は必要なコマで物の面に従わせる。VisualEvidenceの再登場だけで全文再読を強制しない。',
  '各コマの左右の手はそれぞれ一役とし、最終瞬間の持ち主・接触対象・向きを保持する。完了済みの動作を同時に残さず、物の同一性・状態・位置と人物の知識・口調をコマ間で矛盾させない。',
  '人物の限定・除外、舞台、衣装、台詞、静けさ、固定・反復構図などのユーザー指定が最優先。指定された人物は選択した全コマのどこかで役割を持つが、全コマへの詰め込みや均等な発話を強制しない。',
  '題材と結末を保つ。シリアスな題材を勝手にギャグ化せず、原文忠実の指定では事実・順序・因果を変えない。モード名・UI名をTopicや原因にしない。抽象的なまとめや題材と無関係な仕掛けへ逃げない。',
  '各コマの状況は具体的な日本語で書く。表情・手元・背景・小物・選択後の変化を、Cameraから見える一枚の瞬間へまとめる。「絵:」「セリフ:」「狙い:」等の旧制作メモ欄を加えず、発話は独立行にする。既存の意味ある描写を削って尺を合わせない。',
  '自動選択するEMOTIONは '+NANO_AUTOMATIC_STYLES.map(style => style.tag).join('、')+'。画風の種類数・頻度のノルマを設けず、場面に合う反復を許容する。シリアスでは笑わせるための頭身変形を使わない。ユーザーの明示画風を優先する。',
  ...NANO_AUTOMATIC_STYLES.map(style => '- '+style.tag+': '+(style.recipe || '基本のアニメ作画。演技と照明に合わせて表情・陰影を描く。')),
  ...NANO_SCENARIO_RULES.map(rule => rule.text),
  '出力前に選択した4〜8コマの連番、PageComposition、各必須欄、台詞・話者・順番とBalloonLayoutを照合する。無言は[]。JSONはPageCompositionとBalloonLayoutの配置情報だけに使い、本文全体をJSONにしない。検査結果や内部ルールは出力しない。',
].join('\n\n');

// Validate the emitted schema, never infer speech from quotes in visual prose.
// Geometric/acting semantics remain subject to Nano's own STEP3 checks and
// generated-artwork review; this gate cannot prove the final drawing.
export function getNanoScenarioPanelCount(text = '') {
  return [...String(text).matchAll(/^\[(\d+)コマ目(?:\s*[:：]\s*[^\]\n]+)?\][^\S\n]*$/gm)].length;
}

// A finished response can still need format repair. Do not request a continuation
// just because its page geometry is invalid; strict validation remains below.
export function hasNanoScenarioEnding(text = '') {
  const source = String(text).replace(/\r\n?/g, '\n').replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim();
  const headers = [...source.matchAll(/^\[(\d+)コマ目(?:\s*[:：]\s*[^\]\n]+)?\][^\S\n]*$/gm)];
  if (headers.length < 4 || headers.length > 8 || headers.some((h, i) => Number(h[1]) !== i + 1)) return false;
  const preface = source.slice(0, headers[0].index);
  let expectedCount;
  try { expectedCount = JSON.parse(preface.match(/^PageComposition:\s*(.+)$/m)?.[1]).frames?.length; } catch { /* Format repair handles malformed metadata. */ }
  const reasonCount = Number(preface.match(/^PanelCountReason:.*?([4-8４-８])\s*コマ/m)?.[1]?.normalize('NFKC'));
  if ((expectedCount && expectedCount !== headers.length) || (reasonCount && reasonCount !== headers.length)) return false;
  const lastPanel = source.slice(headers.at(-1).index);
  if (!/^状況\s*[:：]\s*\S.+$/m.test(lastPanel)) return false;
  const lastLine = lastPanel.split('\n').map(line => line.trim()).filter(line => line && !/^(?:(?:Created|Generated) By AI Story Maker|【完】)/.test(line)).at(-1);
  if (/^(?:無言|セリフなし|台詞なし)[。.!]?$/.test(lastLine || '')) return true;
  const quote = lastLine?.indexOf('「') ?? -1;
  if (quote <= 0 || !/[。！？!?]」$/.test(lastLine)) return false;
  let depth = 0;
  for (const char of lastLine.slice(quote)) {
    if (char === '「') depth++;
    if (char === '」') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export function getNanoScenarioIssue(text = '', options) {
  const source = String(text).replace(/<thought>[\s\S]*?<\/thought>/gi, '').replace(/\r\n/g, '\n');
  const headers = [...source.matchAll(/^\[(\d+)コマ目(?:\s*[:：]\s*[^\]\n]+)?\][^\S\n]*$/gm)];
  if (headers.length < 4 || headers.length > 8 || headers.some((h, i) => Number(h[1]) !== i + 1)) return 'コマ見出しは4〜8コマ、1から最終番号まで順に各1回必要です';
  try { assertGeneratedPageComposition(source, headers.length, options); } catch (error) { return error.message; }
  const preface = source.slice(0, headers[0].index);
  for (const label of ['Topic', 'Logline', 'Location', 'VisualEvidence', 'Outfit', 'Punchline', 'PanelCountReason']) {
    if (!new RegExp('^'+label+':[^\\S\\n]*\\S[^\\n]*$', 'm').test(preface)) return `${label}が未記入です`;
  }
  if (!/^Scenario:\s*$/m.test(preface)) return 'Scenario:が必要です';
  for (let i = 0; i < headers.length; i++) {
    const panel = source.slice(headers[i].index, headers[i+1]?.index ?? source.length);
    const fail = message => `${i+1}コマ目: ${message}`;
    for (const label of ['EMOTION', 'Camera']) {
      if ([...panel.matchAll(new RegExp('^\\['+label+':[^\\S\\n]*[^\\]\\n]+\\]\\s*$', 'gm'))].length !== 1) return fail(`${label}タグは1つ必要です`);
    }
    const layoutLines = [...panel.matchAll(/^BalloonLayout\s*[:：]([^\n]*)$/gm)];
    const situations = [...panel.matchAll(/^状況\s*[:：]([^\n]*)$/gm)];
    if (layoutLines.length !== 1 || situations.length !== 1 || !situations[0][1].trim()) return fail('BalloonLayoutと状況は各1つ必要です');
    let layout;
    try { layout = JSON.parse(layoutLines[0][1]); } catch { return fail('BalloonLayoutのJSONを読み取れません'); }
    if (!Array.isArray(layout)) return fail('BalloonLayoutはJSON配列にしてください');
    const lines = panel.split('\n').map(line => line.trim()).filter(line => line && !/^(?:\[|BalloonLayout\s*[:：]|状況\s*[:：]|(?:表情|身体|演出|背景|リアクション)\s*[:：]|(?:Created|Generated) By AI Story Maker|【完】)/.test(line));
    const silent = lines.length === 1 && /^(?:無言|セリフなし|台詞なし)[。.!]?$/.test(lines[0]);
    if (!lines.length) return fail('無言コマにはセリフなしを明記してください');
    const speakers = [];
    if (!silent) for (const line of lines) {
      const quote = line.indexOf('「');
      if (quote <= 0 || !line.endsWith('」')) return fail('発話は独立したキャラ名「セリフ。」の行にしてください');
      let depth = 0;
      for (const [j, char] of [...line.slice(quote)].entries()) {
        if (char === '「') depth++;
        if (char === '」') depth--;
        if (depth < 0 || (depth === 0 && j < [...line.slice(quote)].length-1)) return fail('台詞の引用括弧が不整合です');
      }
      if (depth !== 0) return fail('台詞の引用括弧が閉じていません');
      if (!/[。！？!?]」$/.test(line)) return fail('台詞の終止記号が必要です');
      speakers.push(line.slice(0, quote).trim());
    }
    if (layout.length !== speakers.length) return fail('BalloonLayoutと台詞数が一致しません');
    for (let j = 0; j < layout.length; j++) {
      const item = layout[j];
      if (!item || item.speaker !== speakers[j]) return fail('BalloonLayoutの話者または台詞順が一致しません');
      if (!Number.isFinite(item.x) || item.x <= 0 || item.x >= 1 || (j > 0 && layout[j-1].x <= item.x)) return fail('BalloonLayoutのxは0〜1の範囲内で右→左へ厳密に減少させてください');
      if (!['anchor', 'route'].every(key => typeof item[key] === 'string' && item[key].trim())) return fail('BalloonLayoutのanchorとrouteが必要です');
    }
  }
  return '';
}

export function assertNanoScenarioOutput(text, options) {
  const issue = getNanoScenarioIssue(text, options);
  if (issue) throw Object.assign(new Error(`STEP2シナリオ形式エラー: ${issue}`), { code: 'NANO_SCENARIO_INVALID', draft: text });
  return text;
}

export function isNanoScenarioComplete(text) {
  return !getNanoScenarioIssue(text);
}

// The stable boundary is the assembled script, after all continuation chunks.
export function finalizeNanoScenarioOutput(mode, text, settings) {
  if (mode !== '4koma_scenario') return text;
  const sourceDirection = settings && [
    settings.supplement, settings.theme, settings.worldview, settings.ending, settings.genre, settings.modeCustom,
    ...(settings.characters || []).map(character => character.note),
    ...(settings.universalAssets || []).filter(asset => asset.type === 'text' && asset.status !== 'error')
      .map(asset => asset.content?.slice(0, 1500)),
  ].filter(Boolean).join('\n');
  return assertNanoScenarioOutput(normalizeGeneratedPageComposition(text), { sourceDirection });
}
