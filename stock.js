/*
 * 記録画面（LIFF）の在庫の画面。?go=stock（入庫出庫）・?go=stocklist（在庫を見る）・?go=stockhistory（入出庫の履歴）で app.js から呼ばれる。
 * 種類・単位・品目・区分・残りの数は毎回 GAS（?route=stock）から受け取る（このファイルに品目名・種類名・単位などの現場の情報を書かない）。
 * 表示はすべて createElement と textContent で作る（T73 帯のセレクトボックスの option も）。キーボードを出す要素は、数の入力欄（T67 の注文書の数量の欄を含む）・品目名で探す欄・JAN コードの番号の欄だけ。
 * T67 注文書の画面のチェック（checkbox）はキーボードを出さない。文をコピーの予備の textarea は readonly で、コピーの間だけ画面の外に置いてすぐ消す。
 * T69 注文書の画面のチェックは丸い印の button（role=checkbox）、数量は stepper（− ＋ の button）で変えるのが主で、どちらもキーボードを出さない。
 * 数量の欄（数の入力欄）は残し、押したときだけ数字のキーボードで直接入れられる。
 * T75 注文書の画面の「品目を足す」の欄は、品目名で探す欄の1つ（押したときだけ文字のキーボード）。
 * 入庫出庫の画面には、品目名で探す欄と、カメラで JAN コード（13けたのバーコード）を読む機能（JAN の切り替えの定数が真のときだけ）を置く。
 * バーコードを読むライブラリ（ZXing）は、JAN の切り替えの定数が真のときだけ、初めて読むときに1回だけ、版を固定し SRI を付けて読む（このフォルダーに置かない）。
 * グループには何も送らない。読み込んだだけでは何もしない（app.js が stockAppStart を呼ぶ）。
 */

/** GAS への要求の待ち時間（ミリ秒）。 */
var STOCK_TIMEOUT_MS = 30000;

/** 画面の文言（1か所ずつ）。 */
var STOCK_APP_TEXT = {
  titleRecord: '入庫出庫',
  titleList: '在庫を見る',
  loading: '読み込み中…',
  loadFailed: '読み込めませんでした。電波のよい所で開き直してください',
  noRecordable: '記録できる品目がありません（管理者に連絡してください）',
  nameSuffix: 'さんとして記録します',
  kindHeading: '種類',
  kindPrefix: '種類：',
  groupHeading: '区分',
  itemHeading: '品目',
  moveHeading: '動き',
  countHeading: '数',
  unitOpen: '（',
  unitClose: '）',
  nowPrefix: '残：',
  none: '記録なし',
  moveIn: '入庫',
  moveOut: '出庫',
  moveCount: '棚卸',
  noteIn: '入庫する数（1〜999）',
  noteOut: '出庫する数（1〜999）',
  noteCount: 'いま数えた数（0〜999）。この数が残りになります',
  errorInOut: '数は 1〜999 の整数で入れてください',
  errorCount: '数は 0〜999 の整数で入れてください',
  toConfirm: '確認へ',
  reset: '選び直す',
  confirm: 'この内容で記録しますか？',
  expectedPrefix: '記録後の残り（見込み）：',
  send: '記録する',
  back: '戻る',
  sending: '送信中…',
  remainPrefix: '残り ',
  orderHead: '要発注：残りが目安（',
  orderTail: '）以下です',
  negative: '記録の数が合いません。棚卸してください',
  sendUnknown: '送信できたか分かりません。「記録を取り消す」の一覧で確かめてから、もう一度記録してください',
  again: '続けて記録する',
  openList: '在庫を見る',
  openRecord: '入庫出庫へ',
  asOfTail: ' 時点',
  orderCountHead: '要発注：',
  orderCountTail: '品目',
  orderCountNone: 'なし',
  kindNotReady: '設定がまだです（管理者に連絡してください）',
  kindEmpty: '品目がまだありません',
  groupMark: '■',
  markOrder: '（要発注）',
  markRecount: '（棚卸してください）',
  markBoth: '（要発注・棚卸してください）',
  cancelOpen: '記録を取り消す',
  cancelHeading: '取り消せる在庫の記録',
  cancelNote: '自分が24時間以内に記録したものだけ取り消せます',
  cancelEmpty: '取り消せる記録はありません',
  cancelConfirm: 'この記録を取り消しますか？',
  cancelYes: '取り消す',
  cancelNo: 'やめる',
  cancelUnknown: '取り消せたか分かりません。「続けて取り消す」で一覧を開き直して確かめてください',
  cancelMore: '続けて取り消す',
  backToRecord: '入庫出庫に戻る',
  close: '閉じる',
  batchOpen: 'まとめて記録に戻る',
  batchOne: '1つずつ記録',
  batchNoteIn: '入庫する数を書いてください（1〜999）。空欄の品目は記録しません',
  batchNoteOut: '出庫する数を書いてください（1〜999）。空欄の品目は記録しません',
  batchNoteCount: 'いま数えた数を書いてください（0〜999）。この数が残りになります。空欄の品目は記録しません',
  batchCountHead: '記録する品目：',
  batchInvalidHead: '数が正しくない品目があります：',
  batchConfirm: 'この内容でまとめて記録しますか？',
  batchBullet: '・',
  batchExpectedOpen: '（記録後の残り ',
  batchSend: 'まとめて記録する',
  batchAfter: '記録後の残り',
  batchBackToInput: '入力に戻る',
  batchLabelTail: 'の数',
  searchHeading: '品目を探す',
  searchLabel: '品目名の一部',
  searchNote: '名前の一部で探せます（ひらがな・カタカナ、英数字の全角・半角のどちらでも）',
  searchNone: '当てはまる品目がありません',
  searchMoreHead: 'ほか ',
  searchMoreTail: '件。もう少し詳しく入れてください',
  scanOpen: 'バーコードを読む',
  scanNote: 'JAN コード（13けたのバーコード）をカメラに写してください。読めると自動で次へ進みます',
  scanPreparing: 'カメラを準備しています…',
  scanManual: '番号を入れる',
  scanAgain: 'もう一度読む',
  scanNoCamera: 'この画面ではカメラを使えません。「番号を入れる」で JAN の数字を入れてください',
  scanDenied: 'カメラの使用が許可されていません。LINE アプリにカメラの使用を許可するか、「番号を入れる」で JAN の数字を入れてください',
  scanLibFailed: '読み取りの準備ができませんでした。電波のよい所でもう一度お試しいただくか、「番号を入れる」で JAN の数字を入れてください',
  scanFailed: 'カメラを起動できませんでした。「番号を入れる」で JAN の数字を入れてください',
  scanTimeout: '読み取れませんでした。明るい所でバーコードを大きく写すか、「番号を入れる」で JAN の数字を入れてください',
  janNote: 'JAN コード（バーコードの下の13けたの数字）を入れてください',
  janLabel: 'JAN コード',
  janErrorDigits: '13けたの数字で入れてください',
  janErrorCheck: 'JAN コードが正しくありません。数字を確かめてください',
  janSend: '照会する',
  janSending: '照会中…',
  janFailed: '照会できませんでした。電波のよい所でもう一度お試しください',
  janNotListed: 'この品目は画面の一覧にありません。画面を開き直してください',
  janPickHeading: '当てはまる品目を選んでください',
  janOtherKind: 'いまの種類にない品目：',
  listSep: '、',
  janTablePreparing: '照合の準備中…',
  janTableFailed: '照合表を読めませんでした。1件ずつ照会します（少し時間がかかります）',
  regNote: 'バーコードを続けて読めます。読むたびに下の一覧に足されます',
  regPlus: ' ＋1（',
  regHeading: '読んだ品目',
  regEmpty: 'まだありません',
  regRemove: '消す',
  regCheckHeading: '確かめてください',
  regToRecord: '記録へ',
  regKindOpen: '「',
  regKindMid: '」の品目です。一覧は「',
  regKindTail: '」の品目だけまとめて記録できます：',
  regQuitAsk: '読んだ一覧を消してやめますか？',
  regQuitYes: '消してやめる',
  regQuitNo: '続ける',
  regAgain: '続けて読む',
  regBackToList: '一覧に戻る',
  filterAll: 'すべて',
  filterOrder: '要発注だけ',
  // T73 在庫を見るの帯のセレクトボックスの見出し（種類は kindHeading）
  listShowLabel: '表示',
  openAll: '全部開く',
  closeAll: '全部閉じる',
  toggleClosed: '▶ ',
  toggleOpened: '▼ ',
  orderSomeHead: '要発注あり（',
  orderSomeTail: '品目）',
  orderOnlyNone: '要発注の品目はありません',
  pendingHead: '入力中 ',
  pendingNone: '入力中の品目：なし',
  pendingSep: '：',
  pendingFix: '数を直してください',
  moveCountButton: '棚卸（再カウント）',
  linkMark: ' ↗',
  cancelCheckOff: '☐ ',
  cancelCheckOn: '☑ ',
  cancelPickHead: '選んだ記録を取り消す（',
  cancelPickTail: '件）',
  cancelManyHead: '次の ',
  cancelManyTail: '件の記録を取り消しますか？',
  cancelProgressHead: '取り消し中…（',
  cancelProgressMid: '件中 ',
  cancelProgressTail: '件目）',
  cancelCountTail: '件',
  cancelDoneHead: '取り消した記録：',
  cancelFailHead: '取り消せなかった記録：',
  cancelUnknownOne: '取り消せたか分かりません',
  cancelNotSent: '送っていません（途中で止めました）',
  cancelStopped: '途中で止めたため、残りの記録は取り消していません。「続けて取り消す」で一覧を開き直して確かめてください',
  cancelEach: '記録ごとの結果',
  cancelRemain: '取り消した品目の残り',
  titleHistory: '入出庫の履歴',
  openHistory: '入出庫の履歴',
  historyAsOfMid: ' 時点・',
  historyDaysTail: '日分',
  historyManyHead: '記録が多いため、新しい ',
  historyManyTail: ' 件だけを出しています',
  historyUnavailable: '入出庫の履歴はまだ使えません（管理者に連絡してください）',
  historyEmpty: 'この期間の記録はありません',
  historyNone: '当てはまる記録がありません',
  historyCountTail: '件',
  historyCancelledHead: '（ほかに取消 ',
  historyCancelledTail: '件）',
  historyCancelledMark: '（取消）',
  historyNoName: '（名前なし）',
  historyNotReadyHead: '設定がまだの種類：',
  colAt: '日時',
  colKind: '種類',
  colItem: '品目',
  colMove: '動き',
  colCount: '数',
  colWho: '人',
  sortDesc: ' ▼',
  sortAsc: ' ▲',
  lastInHead: '最終入庫 ',
  thresholdHead: '目安 ',
  // T66 要発注で在庫上限数のある品目の、数の下の小さな字（発注 7）
  // T75 在庫を見るの上の説明の一言（「目安」「発注」「在庫上限数のない品目の発注」の3つ）はなくした
  qtyHead: '発注 ',
  // T79 在庫を見るの数の下の2行を、文として読める形に（「5本以下で発注」「7本たのむ」。単位は品目の種類の単位）
  thresholdTail: '以下で発注',
  qtyTail: 'たのむ',
  // T70 在庫を見るで、選んでいる種類に当てはまる品目がなく、ほかの種類にはあるときの一言（後ろに種類の名前を「・」でつなぐ）
  listOtherKinds: 'ほかの種類にあります：',
  // T67 注文書（種類の枠のボタン・注文書の画面）。T69 画面の上の名前は「注文書」（iOS の形のナビゲーションバーの真ん中）
  orderFormOpen: '注文書を作る',
  titleOrderForm: '注文書',
  // T69 種類の枠の「注文書を作る」の行の右（要発注 n品目 ›）
  orderFormOpenCountHead: '要発注 ',
  // T69 ナビゲーションバー（戻るの字は前の画面の名前。なえログの中はタブの名前「在庫を確認」、LINE の中は「在庫を見る」）と、その下の道しるべ
  orderFormBackInFrame: '在庫を確認',
  orderFormCrumbInFrame: ['在庫管理', '在庫を確認'],
  orderFormCrumbSep: ' › ',
  orderFormChevronBack: '‹',
  orderFormChevron: '›',
  // T69 品目のかたまり（見出し・行の小さな字・下の一言）と、見本のかたまりの見出し
  orderFormItemsSection: '注文する品目（',
  orderFormSectionClose: '）',
  orderFormFallbackRow: '上限なし：目安を1つ上回る数',
  orderFormFooterCap: 'はじめの数は「在庫上限数 − 今の数」です。チェックした品目が注文書に載ります',
  orderFormFooterFallback: 'はじめの数は「在庫上限数 − 今の数」、上限のない品目は目安を1つ上回る数です。品目のシートに在庫上限数を入れると、上限までの数になります',
  orderFormPreviewSection: '注文書のプレビュー',
  orderFormMinus: '−',
  orderFormPlus: '＋',
  orderFormMinusLabelTail: 'を1つ減らす',
  orderFormPlusLabelTail: 'を1つ増やす',
  orderFormCheckLabelTail: 'を注文書に載せる',
  // T69 注文コード（モノタロウのクイックオーダー（品番注文）の8けたの番号）のある品目があるときの、品目のかたまりの下の一言と、行の小さな字
  orderFormCodeNote: 'モノタロウでは、上の『クイックオーダー（品番注文）』に注文コードと数量を入れる',
  orderFormCodeHead: '注文コード ',
  orderFormPrintHint: '印刷は、パソコンのなえログから開くと確実です',
  orderFormItemsHead: '品目と数量（',
  orderFormNote: 'チェックした品目が注文書に載ります。数量は 1〜9999 の整数で直せます（はじめの数は「発注」の数）',
  orderFormQtyLabelTail: 'の数量',
  orderFormQtyError: '数量は 1〜9999 の整数で入れてください',
  orderFormPickedHead: '注文書に載る品目：',
  orderFormPreview: '注文書（印刷される形）',
  orderFormPrint: '印刷する',
  orderFormCopy: '文をコピー',
  orderFormCopied: 'コピーしました',
  orderFormCopyFailed: 'コピーできませんでした。下の文を長押しして選び、コピーしてください',
  orderFormNone: '注文書に載る品目がありません',
  // T75 注文書の画面で、要発注でない品目も探して足す（見出し・探す欄・下の一言・結果・足した行の小さな字）
  orderFormAddSection: '品目を足す',
  orderFormAddPlaceholder: '品目名の一部で探す',
  orderFormAddLabel: '注文書に足す品目を探す',
  orderFormAddNote: '要発注でない品目も、名前の一部（ひらがな・カタカナどちらでも）で探して注文書に足せます。足した品目の数は 1 から',
  orderFormAddNone: 'この種類で、注文書にまだない品目は見つかりません',
  orderFormAddStockHead: '残 ',
  orderFormAddHitLabelTail: 'を注文書に足す',
  orderFormAddedRow: '足した品目',
  orderFormAddedSep: '・',
  orderFormPrintFailed: 'この画面からは印刷できません。パソコンのなえログから開いてください',
  // T76 発注した・棚卸を完了にする
  moveOrder: '発注',
  moveDone: '棚卸完了',
  orderedHead: '発注済み（',
  orderedTail: '）',
  orderedCountHead: '発注済み：',
  orderFormOrderedOpenHead: '発注済み ',
  orderFormOrdered: '発注した',
  orderFormOrderedNote: '注文書を送ったら「発注した」を押してください。チェックした品目に「発注済み」の札が付きます（入庫を記録すると消えます）',
  orderFormOrderedNone: 'チェックした品目がありません',
  orderedConfirmNote: '在庫の数は変わりません。入庫を記録すると「発注済み」の札は消えます',
  orderedSend: '発注を記録する',
  orderedTooMany: '発注の記録の数は 1〜999 です。999 を超える品目の数を直してください',
  orderedBackToForm: '注文書に戻る',
  doneLastHead: '前回の棚卸：',
  doneNotYet: '今月の棚卸：まだ',
  doneHeading: '棚卸の完了',
  doneButton: '今月の棚卸を完了にする',
  doneConfirmNote: '在庫の数は変わりません。「棚卸完了」の記録だけを残します',
  doneNote: 'この種類の品目を全部数え終えたら押してください。在庫の数は変わりません',
  donePending: '入力中の数はまだ記録されていません。先に「確認へ」で記録してください',
  doneSend: '棚卸完了を記録する'
};

/** まとめての記録で一度に送れる品目の上限。 */
var STOCK_BATCH_MAX = 200;

/** 動きの値（GAS の move と同じ）。この順にボタンを並べる。 */
var STOCK_MOVES = ['in', 'out', 'count'];

/** 入庫出庫の画面（まとめて・1つずつ）の動きのボタンの並び（左から）。 */
var STOCK_MOVE_BUTTONS = ['out', 'in', 'count'];

/** 閉じた区分の見出しの下に出す入力中の品目の行の上限。 */
var STOCK_FOLD_SUMMARY_MAX = 3;

/** 品目のリンクの URL の長さの上限。 */
var STOCK_LINK_MAX = 500;

/** 品目名で探すときに出す品目の上限。 */
var STOCK_SEARCH_MAX = 20;

/** JAN コードの照会の応答の status と、候補の上限（GAS と同じ）。 */
var STOCK_JAN_STATUSES = ['one', 'pick', 'unknown', 'not_in_sheet'];
var STOCK_JAN_MAX_CANDIDATES = 20;

/** バーコードを読むライブラリ（ZXing 0.21.3。jsDelivr から版を固定し、SRI を付けて読む）。 */
var STOCK_SCAN_LIB_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
var STOCK_SCAN_LIB_SRI = 'sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB';

/** ライブラリの読み込みの待ち時間と、カメラで読み続ける時間（ミリ秒）。 */
var STOCK_SCAN_LIB_TIMEOUT_MS = 15000;
var STOCK_SCAN_TIMEOUT_MS = 60000;

/** 読めた後に次の読み取りを始めるまでの待ち時間（ZXing の BrowserMultiFormatReader の2つ目の引数。ミリ秒）。 */
var STOCK_SCAN_BETWEEN_MS = 100;

/** 続けて読む画面で、同じ JAN をもう1回数えるまでに空ける時間（ミリ秒）。 */
var STOCK_SCAN_SAME_MS = 1500;

/** 対応表を受け取る前に読んだ JAN を溜める数と、確かめてくださいの項目の上限。 */
var STOCK_SCAN_QUEUE_MAX = 20;
var STOCK_SCAN_CHECK_MAX = 20;

/** JAN の対応表の要素の上限（GAS と同じ）。 */
var STOCK_JAN_TABLE_MAX = 1000;

/** JAN（バーコード）の読み取りを画面に出すか。真にすると T44 の画面に戻る（README の手順） */
var STOCK_JAN_ENABLED = false;

/** 読めたときの音（方形波の周波数 Hz・長さ ms・音量）と振動。 */
var STOCK_BEEP_GOOD = { freq: 1000, ms: 80, gain: 0.1, vibrate: 40 };
var STOCK_BEEP_WARN = { freq: 400, ms: 200, gain: 0.1, vibrate: [40, 60, 40] };

/**
 * URL のクエリから在庫の画面の種類を読む（app.js の readGoMap と同じ読み方）。
 * go がなければ、LIFF が付ける state の印がちょうど1つのとき、その中の最初の ? の後ろ（# の前まで）の go を読む。
 * 値がちょうど1つで stock → 'stock'、stocklist → 'stocklist'、ほか → ''。例外を投げない。
 */
function stockAppMode(search) {
  try {
    if (typeof search !== 'string' || typeof URLSearchParams !== 'function') return '';
    var p = new URLSearchParams(search);
    var list = p.getAll('go');
    if (list.length === 0) {
      var states = p.getAll('liff.state');
      if (states.length !== 1) return '';
      var q = states[0].indexOf('?');
      if (q < 0) return '';
      var rest = states[0].slice(q + 1);
      var h = rest.indexOf('#');
      if (h >= 0) rest = rest.slice(0, h);
      list = new URLSearchParams(rest).getAll('go');
    }
    if (list.length !== 1) return '';
    if (list[0] === 'stock') return 'stock';
    if (list[0] === 'stocklist') return 'stocklist';
    return '';
  } catch (e) {
    return '';
  }
}

/**
 * T78 掲示の QR から開いたとき、最初に選んでおく種類と動きを URL のクエリから読む（{ kind, move }）。
 * kind＝種類の名前（1〜40字。ほかは ''）、move＝out・in・count（ほかは ''）。どちらも値がちょうど1つのときだけ読む。
 * go と同じく、go がなく LIFF の state の印がちょうど1つなら、その中の ? の後ろ（# の前まで）を読む。例外を投げない。
 */
function stockAppPreset(search) {
  var none = { kind: '', move: '' };
  try {
    if (typeof search !== 'string' || typeof URLSearchParams !== 'function') return none;
    var p = new URLSearchParams(search);
    if (p.getAll('go').length === 0) {
      var states = p.getAll('liff.state');
      if (states.length !== 1) return none;
      var q = states[0].indexOf('?');
      if (q < 0) return none;
      var rest = states[0].slice(q + 1);
      var h = rest.indexOf('#');
      if (h >= 0) rest = rest.slice(0, h);
      p = new URLSearchParams(rest);
    }
    var ks = p.getAll('kind');
    var ms = p.getAll('move');
    var kind = ks.length === 1 ? ks[0].trim() : '';
    if (kind.length > 40) kind = '';
    var move = ms.length === 1 && STOCK_MOVE_BUTTONS.indexOf(ms[0]) >= 0 ? ms[0] : '';
    return { kind: kind, move: move };
  } catch (e) {
    return none;
  }
}

/** 数の入力を読む。NFKC・前後の空白除きで 1〜3 桁の数字。in・out は 1〜999、count は 0〜999。ほかは null。 */
function stockParseCount(text, move) {
  if (typeof text !== 'string') return null;
  var min;
  if (move === 'in' || move === 'out') min = 1;
  else if (move === 'count') min = 0;
  else return null;
  var s = text.normalize('NFKC').trim();
  if (!/^[0-9]{1,3}$/.test(s)) return null;
  var n = Number(s);
  return n >= min && n <= 999 ? n : null;
}

/** 動きの語。 */
function stockMoveLabel(move) {
  if (move === 'in') return STOCK_APP_TEXT.moveIn;
  if (move === 'out') return STOCK_APP_TEXT.moveOut;
  if (move === 'count') return STOCK_APP_TEXT.moveCount;
  return '';
}

/** T76 履歴で使う動きの語（stockMoveLabel に、在庫の数に入れない 発注・棚卸完了 を足したもの）。 */
function stockMoveName(move) {
  if (move === 'order') return STOCK_APP_TEXT.moveOrder;
  if (move === 'done') return STOCK_APP_TEXT.moveDone;
  return stockMoveLabel(move);
}

/** 記録後の残りの見込み（stock が null なら 0 として計算する）。 */
function stockExpected(stock, move, count) {
  var base = stock === null ? 0 : stock;
  if (move === 'in') return base + count;
  if (move === 'out') return base - count;
  if (move === 'count') return count;
  return base;
}

/** 一覧の1行（GAS の stockItemLine_(entry, unit) と同じ結果）。unit が文字列でなければ単位なし。 */
function stockItemLine(entry, unit) {
  var T = STOCK_APP_TEXT;
  if (entry === null || typeof entry !== 'object') return '';
  var u = typeof unit === 'string' ? unit : '';
  var stock = entry.stock;
  var line = entry.item + ' ' + (typeof stock === 'number' ? stock + u : T.none);
  var order = entry.order === true;
  var recount = typeof stock === 'number' && stock < 0;
  if (order && recount) return line + T.markBoth;
  if (order) return line + T.markOrder;
  if (recount) return line + T.markRecount;
  return line;
}

/**
 * 在庫の行の左と右の文字（{ name, amount }）。name は品目名と印、amount は残りの数と単位（null なら記録なし）。
 * stockItemLine(entry, unit) === entry.item + ' ' + amount + 印 になる。entry を変えない。例外を投げない。
 */
function stockItemParts(entry, unit) {
  var T = STOCK_APP_TEXT;
  if (entry === null || typeof entry !== 'object') return { name: '', amount: '' };
  var u = typeof unit === 'string' ? unit : '';
  var stock = entry.stock;
  var amount = typeof stock === 'number' ? stock + u : T.none;
  var order = entry.order === true;
  var recount = typeof stock === 'number' && stock < 0;
  var mark = '';
  if (order && recount) mark = T.markBoth;
  else if (order) mark = T.markOrder;
  else if (recount) mark = T.markRecount;
  return { name: entry.item + mark, amount: amount };
}

/** 品目名を末尾のかっこ（容量）の前で分ける（{ main, cap }。main + cap === item）。分けないときは cap が ''。例外を投げない。 */
function stockNameParts(item) {
  if (typeof item !== 'string') return { main: '', cap: '' };
  var last = item.charAt(item.length - 1);
  var open;
  if (last === ')') open = '(';
  else if (last === '）') open = '（';
  else return { main: item, cap: '' };
  var i = item.lastIndexOf(open);
  if (i < 0) return { main: item, cap: '' };
  var inner = item.slice(i + 1, item.length - 1);
  if (inner.length < 1 || /[()（）]/.test(inner)) return { main: item, cap: '' };
  var main = item.slice(0, i);
  if (!/[^\s　]/.test(main)) return { main: item, cap: '' };
  return { main: main, cap: item.slice(i) };
}

function stockListBody(idToken) {
  return { action: 'stockList', idToken: idToken };
}

function stockRecordBody(idToken, kind, item, move, count) {
  return { action: 'stockRecord', idToken: idToken, kind: kind, item: item, move: move, count: count };
}

function stockMineBody(idToken) {
  return { action: 'stockMine', idToken: idToken };
}

function stockCancelBody(idToken, rec) {
  return { action: 'stockCancel', idToken: idToken, kind: rec.kind, row: rec.row, recordedAt: rec.recordedAt, item: rec.item };
}

function stockIsObject_(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function stockIsIntOrNull_(v) {
  return v === null || (typeof v === 'number' && Number.isInteger(v));
}

function stockIsGroups_(groups) {
  return Array.isArray(groups) && groups.every(function (g) {
    return stockIsObject_(g) && typeof g.label === 'string' && Array.isArray(g.items) && g.items.every(function (e) {
      return stockIsObject_(e) && typeof e.item === 'string' && e.item.length >= 1 && stockIsIntOrNull_(e.stock) && typeof e.order === 'boolean';
    });
  });
}

/** STOCK_LIST_OK の形なら true。 */
function stockIsList(data) {
  if (!stockIsObject_(data) || data.result !== 'ok') return false;
  if (typeof data.name !== 'string' || typeof data.asOf !== 'string' || !Array.isArray(data.kinds)) return false;
  return data.kinds.every(function (k) {
    if (!stockIsObject_(k) || typeof k.kind !== 'string' || k.kind.length < 1 || typeof k.unit !== 'string' ||
      typeof k.ready !== 'boolean' || !stockIsGroups_(k.groups)) return false;
    if (k.ready) return k.unit.length >= 1;
    return k.groups.length === 0;
  });
}

/** STOCK_RECORD_OK の形なら true。 */
function stockIsRecordOk(data) {
  return stockIsObject_(data) && data.result === 'ok' && typeof data.message === 'string' && typeof data.kind === 'string' &&
    typeof data.unit === 'string' && typeof data.item === 'string' && typeof data.stock === 'number' && Number.isInteger(data.stock) &&
    typeof data.order === 'boolean' && stockIsIntOrNull_(data.threshold);
}

/** STOCK_MINE_OK の形なら true。 */
function stockIsMine(data) {
  if (!stockIsObject_(data) || data.result !== 'ok' || !Array.isArray(data.records)) return false;
  return data.records.every(function (r) {
    return stockIsObject_(r) && typeof r.kind === 'string' && typeof r.row === 'number' && Number.isSafeInteger(r.row) && r.row >= 2 &&
      typeof r.recordedAt === 'string' && typeof r.item === 'string' && typeof r.time === 'string' && typeof r.label === 'string';
  });
}

/** STOCK_CANCEL_OK の形なら true。 */
function stockIsCancelOk(data) {
  return stockIsObject_(data) && data.result === 'ok' && typeof data.message === 'string' && typeof data.kind === 'string' &&
    typeof data.unit === 'string' && typeof data.item === 'string' && stockIsIntOrNull_(data.stock);
}

/** 記録に使える種類（ready が真で品目が1個以上）を順を保って返す。data を変えない。形が違えば []。 */
function stockRecordKinds(data) {
  if (!stockIsList(data)) return [];
  return data.kinds.filter(function (k) {
    return k.ready && k.groups.some(function (g) { return g.items.length >= 1; });
  });
}

/**
 * まとめての表の行（[{ item, text }]。表の順）を読む。{ entries: [{ item, count }], invalid: [item, …] } を返す。
 * 空欄（文字列でない、または NFKC・前後の空白除きで ''）は飛ばす。形の違う要素も飛ばす。rows を変えない。例外を投げない。
 */
function stockBatchEntries(rows, move) {
  var out = { entries: [], invalid: [] };
  if (!Array.isArray(rows)) return out;
  rows.forEach(function (r) {
    if (r === null || typeof r !== 'object' || typeof r.item !== 'string' || r.item.length < 1) return;
    if (typeof r.text !== 'string' || r.text.normalize('NFKC').trim() === '') return;
    var n = stockParseCount(r.text, move);
    if (n === null) out.invalid.push(r.item);
    else out.entries.push({ item: r.item, count: n });
  });
  return out;
}

function stockBatchBody(idToken, kind, move, entries) {
  return {
    action: 'stockBatch', idToken: idToken, kind: kind, move: move,
    entries: entries.map(function (e) { return { item: e.item, count: e.count }; })
  };
}

/** STOCK_BATCH_OK の形なら true。 */
function stockIsBatchOk(data) {
  if (!stockIsObject_(data) || data.result !== 'ok') return false;
  if (typeof data.message !== 'string' || typeof data.kind !== 'string' || typeof data.unit !== 'string') return false;
  if (STOCK_MOVES.indexOf(data.move) < 0) return false;
  if (!Array.isArray(data.results) || data.results.length < 1) return false;
  return data.results.every(function (r) {
    return stockIsObject_(r) && typeof r.item === 'string' && r.item.length >= 1 &&
      typeof r.count === 'number' && Number.isInteger(r.count) && typeof r.stock === 'number' && Number.isInteger(r.stock) &&
      typeof r.order === 'boolean';
  });
}

/**
 * 品目名で探すときのキー。NFKC にし、ひらがな（U+3041〜U+3096）をカタカナにし、大文字にし、空白類をすべて除く。
 * 入力と品目名の両方に同じキーを使う。文字列でなければ ''。
 */
function stockSearchKey(text) {
  if (typeof text !== 'string') return '';
  var s = text.normalize('NFKC');
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    out += c >= 0x3041 && c <= 0x3096 ? String.fromCharCode(c + 0x60) : s.charAt(i);
  }
  return out.toUpperCase().replace(/\s+/g, '');
}

/**
 * 品目名のキーが入力のキーを含む品目を、種類の順・区分の順・品目の順に返す（{ hits: [{ kind, group, item }], more }）。
 * kinds は stockRecordKinds の形。more は limit を超えた数。キーが空なら何も返さない。形の違う要素は飛ばす。入力を変えない。例外を投げない。
 */
function stockSearchItems(kinds, text, limit) {
  var out = { hits: [], more: 0 };
  try {
    var key = stockSearchKey(text);
    if (key === '' || !Array.isArray(kinds)) return out;
    var max = typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 ? limit : STOCK_SEARCH_MAX;
    kinds.forEach(function (k) {
      if (!stockIsObject_(k) || typeof k.kind !== 'string' || k.kind.length < 1 || !Array.isArray(k.groups)) return;
      k.groups.forEach(function (g) {
        if (!stockIsObject_(g) || typeof g.label !== 'string' || !Array.isArray(g.items)) return;
        g.items.forEach(function (e) {
          if (!stockIsObject_(e) || typeof e.item !== 'string' || e.item.length < 1) return;
          if (stockSearchKey(e.item).indexOf(key) < 0) return;
          if (out.hits.length < max) out.hits.push({ kind: k.kind, group: g.label, item: e.item });
          else out.more++;
        });
      });
    });
    return out;
  } catch (err) {
    return { hits: [], more: 0 };
  }
}

/**
 * 品目のリンクの URL を検める。文字列で、長さが 1〜STOCK_LINK_MAX で、https で始まる決まりの形に全体が当たるときだけ、その文字列（変えない）。
 * ほかは ''。ホストは英数字・点・ハイフンだけ。パス以降は URL に使える記号だけ（空白・引用符・山かっこ・日本語などを含まない）。例外を投げない。
 */
function stockLinkUrl(url) {
  try {
    if (typeof url !== 'string' || url.length < 1 || url.length > STOCK_LINK_MAX) return '';
    return /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[A-Za-z0-9\-._~%!$&*+,;=:@\/?#]*)?$/.test(url) ? url : '';
  } catch (err) {
    return '';
  }
}

/**
 * 入力中のまとめの1行。row は { item, text }。text が空（文字列でない、または NFKC・前後の空白除きで空）なら ''。
 * 正しい数なら 品目・区切り・数・単位・動きの語、正しくない数なら 品目・区切り・直してくださいの文。形の違う row は ''。例外を投げない。
 */
function stockPendingLine(row, unit, move) {
  var T = STOCK_APP_TEXT;
  try {
    if (!stockIsObject_(row) || typeof row.item !== 'string' || row.item.length < 1) return '';
    if (typeof row.text !== 'string' || row.text.normalize('NFKC').trim() === '') return '';
    var n = stockParseCount(row.text, move);
    if (n === null) return row.item + T.pendingSep + T.pendingFix;
    return row.item + T.pendingSep + n + (typeof unit === 'string' ? unit : '') + stockMoveLabel(move);
  } catch (err) {
    return '';
  }
}

/** T66 発注の数（stockList の品目の orderQty）を出すか。要発注で、orderQty が 1〜99999 の整数のときだけ true。 */
function stockHasQty(entry) {
  return stockIsObject_(entry) && entry.order === true && typeof entry.orderQty === 'number' && Number.isInteger(entry.orderQty) &&
    entry.orderQty >= 1 && entry.orderQty <= 99999;
}

/**
 * T69 発注の数と、その出どころ。{ qty, by: 'cap' | 'threshold' } か null（GAS の stockQtyOf_ と同じ決まり）。
 * - 'cap'：在庫上限数からの数（stockHasQty の orderQty。在庫上限数 − 今の数）。
 * - 'threshold'：在庫上限数から数が出ない要発注の品目（上限がない・上限が今の数以下）。目安＋1 − max(0, 今の数)（今の数を
 *   目安より上にする、いちばん少ない数）。1 より小さければ 1。数と目安（0〜99999 の整数）があるときだけ。99999 より大きい → null。
 * 要発注でない品目 → null。入力を変えない。例外を投げない。
 */
function stockQtyOf(entry) {
  if (stockHasQty(entry)) return { qty: entry.orderQty, by: 'cap' };
  if (!stockIsObject_(entry) || entry.order !== true) return null;
  var t = entry.threshold;
  if (typeof entry.stock !== 'number' || !isFinite(entry.stock) || typeof t !== 'number' || !Number.isInteger(t) || t < 0 || t > 99999) return null;
  var qty = Math.max(1, t + 1 - Math.max(0, entry.stock));
  return qty <= 99999 ? { qty: qty, by: 'threshold' } : null;
}

// ---- T67 注文書（FAX で頼む品目と数を、注文書の形にする） ----

/**
 * T67 注文書の仮のひな形（文言・表の列・行の数・印刷の形）。農園の本物のひな形が届いたら、この塊と
 * stockOrderFormSpec（中身の組み立て）・stockAppStart の中の renderOrderForm（形）の3つを入れ替える。
 * 実在の人の名前・電話・FAX の番号は書かない（担当・電話・FAX は空欄の線）。宛先も空欄（御中の前に全角の空白）。
 */
var STOCK_ORDER_FORM = {
  title: '注文書',
  issuedHead: '発行日：',
  to: '　　　　　　　　御中',
  fromHead: '発注元：',
  from: '永田農園',
  blanks: ['担当', '電話', 'FAX'],
  blankSep: '：',
  lead: '下記のとおり注文いたします。',
  columns: ['No', '品名', '数量', '単位', '備考'],
  /** 表の列の幅（columns と同じ順）。 */
  colWidths: ['8%', '48%', '12%', '10%', '22%'],
  /** T69 注文コードの列（注文書の画面の品目のどれかに注文コードがあるときだけ、No と品名の間に足す）と、そのときの列の幅。 */
  codeColumn: '注文コード',
  codeColWidths: ['7%', '15%', '40%', '10%', '9%', '19%'],
  /** 表の行の数の下限（品目が少なくても空の行で埋める）。 */
  minRows: 10,
  /** 行がこの数より多いと字と行を小さくする（A4 縦1枚に収めるため）。[dense, denser] */
  denseRows: [20, 30],
  end: '以上'
};

/** T67 注文書の見本と印刷の形（style 要素の中身。データは入れない）。印刷では注文書のほかを隠し、A4 縦1枚に収める。 */
var STOCK_ORDER_FORM_CSS = [
  '.stock-order-sheet{background:#fff;color:#000;border:1px solid #7a847a;padding:20px 16px;margin:8px 0 16px;font-size:14px;line-height:1.5}',
  '.stock-order-sheet .of-title{text-align:center;font-size:26px;letter-spacing:0.5em;margin:0 0 8px;padding-left:0.5em}',
  '.stock-order-sheet .of-issued{text-align:right;margin:0}',
  '.stock-order-sheet .of-to{font-size:18px;border-bottom:1px solid #000;display:inline-block;margin:12px 0 8px;white-space:pre}',
  '.stock-order-sheet .of-from{margin:0 0 0 auto;width:60%;min-width:220px}',
  '.stock-order-sheet .of-from p{margin:4px 0;border-bottom:1px solid #000;min-height:1.6em}',
  '.stock-order-sheet .of-lead{margin:16px 0 8px}',
  '.stock-order-sheet table{width:100%;border-collapse:collapse;table-layout:fixed}',
  '.stock-order-sheet th,.stock-order-sheet td{border:1px solid #000;padding:2px 6px;height:30px;overflow-wrap:anywhere}',
  '.stock-order-sheet th{background:#f0f0f0;font-weight:bold;text-align:center}',
  '.stock-order-sheet td.of-c{text-align:center}',
  '.stock-order-sheet td.of-r{text-align:right;font-variant-numeric:tabular-nums}',
  '.stock-order-sheet .of-end{text-align:right;margin:8px 0 0}',
  '@media print{',
  '@page{size:A4 portrait;margin:15mm}',
  'html,body{background:#fff !important}',
  'body>*:not(#app){display:none !important}',
  '#app{max-width:none !important;margin:0 !important;padding:0 !important}',
  '#app>*:not(.stock-order-sheet){display:none !important}',
  '.stock-order-sheet{border:none;margin:0;padding:0;width:100%;font-size:11pt}',
  '.stock-order-sheet .of-title{font-size:22pt}',
  '.stock-order-sheet .of-to{font-size:14pt}',
  '.stock-order-sheet th,.stock-order-sheet td{height:9mm;font-size:11pt}',
  '.stock-order-sheet.dense th,.stock-order-sheet.dense td{height:6mm;font-size:9pt;padding:0 4px}',
  '.stock-order-sheet.denser th,.stock-order-sheet.denser td{height:4.5mm;font-size:8pt;padding:0 4px}',
  '.stock-order-sheet tr{break-inside:avoid;page-break-inside:avoid}',
  // T69 画面の見本は幅に合わせて縮める（style の zoom）。印刷では縮めない
  '.stock-order-sheet{zoom:1 !important}',
  '}'
].join('\n');

/**
 * T69 注文書の画面の形（iOS の Human Interface Guidelines にならう。画面だけ：@media screen の中。印刷の形は STOCK_ORDER_FORM_CSS）。
 * ナビゲーションバー（戻る・真ん中の名前・道しるべ）、まとめた角丸の白いかたまり（薄い灰色 #f2f2f7 の地）、かたまりの見出しと下の一言、
 * 左を空けた細い区切りの線、丸いチェック、数量の stepper（− ＋）、見本（A4 の幅 210mm を画面の幅に縮める）、下のツールバー。
 * 色は なえログ の緑（#2f6b3a・#4f9363）。字は端末の字（-apple-system・Hiragino Sans・Yu Gothic）、本文 17px、押せる所は 44px 以上。データは入れない。
 */
var STOCK_ORDER_SCREEN_CSS = [
  '@media screen{',
  'html,body{background:#f2f2f7 !important}',
  '#app{padding:0 !important;min-height:100vh;display:flex;flex-direction:column}',
  '.of-nav,.of-sec-head,.of-group,.of-sec-foot,.of-toolbar{font-family:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Yu Gothic",sans-serif}',
  '.of-nav{position:sticky;top:0;z-index:3;background:rgba(249,249,249,0.94);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:0.5px solid rgba(60,60,67,0.29);padding-top:env(safe-area-inset-top)}',
  '.of-nav-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px;padding:0 4px}',
  '.of-back{justify-self:start;display:flex;align-items:center;min-height:44px;padding:0 8px 0 4px;background:none;border:none;border-radius:8px;color:#2f6b3a;font-size:17px;max-width:100%}',
  '.of-back:active{opacity:0.4}',
  '.of-chev{flex:0 0 auto;width:12px;height:12px;border-left:3px solid currentColor;border-bottom:3px solid currentColor;border-radius:1px;transform:rotate(45deg);margin:0 2px 0 8px}',
  '.of-nav-title{font-size:17px;font-weight:600;color:#000;text-align:center;white-space:nowrap;margin:0}',
  '.of-crumb{margin:0;padding:0 16px 8px;font-size:13px;color:#6d6d72;text-align:center;overflow-wrap:anywhere}',
  '.of-sec-head{margin:24px 32px 7px;font-size:13px;color:#6d6d72;letter-spacing:0.04em}',
  '.of-sec-foot{margin:7px 32px 0;font-size:13px;line-height:1.45;color:#6d6d72;white-space:normal}',
  '.of-group{margin:0 16px;background:#fff;border-radius:10px;overflow:hidden}',
  '.of-item{position:relative}',
  // T73 チェックした（注文書に載せる）行は、うすい緑の地
  '.of-item:has(.of-check[aria-checked="true"]){background:#e8f5e9}',
  '.of-item+.of-item::before{content:"";position:absolute;top:0;left:52px;right:0;border-top:0.5px solid rgba(60,60,67,0.29)}',
  '.of-item-main{display:flex;flex-wrap:wrap;align-items:center;column-gap:4px;min-height:60px;padding:4px 10px 4px 0}',
  '.of-check{flex:1 1 200px;min-width:0;display:flex;align-items:center;gap:12px;min-height:52px;padding:4px 4px 4px 14px;background:none;border:none;border-radius:0;color:#000;font-size:17px;text-align:left}',
  '.of-check:active{background:#e5e5ea}',
  '.of-circle{flex:0 0 26px;width:26px;height:26px;border-radius:50%;border:1.5px solid #c7c7cc;display:flex;align-items:center;justify-content:center}',
  '.of-check[aria-checked="true"] .of-circle{background:#2f6b3a;border-color:#2f6b3a}',
  '.of-circle::after{content:"";display:none;width:6px;height:12px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:translateY(-1px) rotate(45deg)}',
  '.of-check[aria-checked="true"] .of-circle::after{display:block}',
  '.of-text{min-width:0;flex:1 1 auto}',
  '.of-name{display:block;font-size:17px;line-height:1.3;overflow-wrap:anywhere}',
  '.of-sub{display:block;margin-top:2px;font-size:13px;line-height:1.3;color:#8a8a8e}',
  '.of-qty{flex:0 0 auto;margin-left:auto;display:flex;align-items:center;gap:6px;padding:0 0 4px}',
  '.of-num{width:52px;height:44px;border:none;border-radius:8px;background:transparent;color:#000;font-size:17px;font-family:inherit;text-align:right;font-variant-numeric:tabular-nums;padding:0 4px}',
  '.of-num:focus{outline:none;background:#f2f2f7}',
  '.of-unit{font-size:15px;color:#6d6d72;min-width:1em}',
  '.of-stepper{display:flex;align-items:center;height:34px;border-radius:9px;background:#eeeef0}',
  '.of-step{width:46px;min-height:44px;height:44px;margin:-5px 0;padding:0;background:none;border:none;border-radius:9px;color:#2f6b3a;font-size:22px;line-height:1}',
  '.of-step:active{background:rgba(0,0,0,0.08)}',
  '.of-step:disabled{color:#c7c7cc;opacity:1}',
  '.of-step-sep{width:1px;height:18px;background:#c7c7cc}',
  '.of-item .of-err{margin:0 16px 8px 52px;font-size:13px}',
  // T75 品目を足す（iOS の探す欄の形の欄と、押すと足す結果の行。右に緑の丸い ＋）
  '.of-add-input{display:block;box-sizing:border-box;width:calc(100% - 24px);height:44px;margin:10px 12px;padding:0 12px;border:none;border-radius:10px;background:#eeeef0;color:#000;font-size:17px;font-family:inherit}',
  '.of-add-input:focus{outline:2px solid #4f9363;outline-offset:0}',
  '.of-add-hit{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 14px 6px 16px;background:none;border:none;border-top:0.5px solid rgba(60,60,67,0.29);border-radius:0;color:#000;font-size:17px;text-align:left}',
  '.of-add-hit:active{background:#e5e5ea}',
  '.of-add-plus{flex:0 0 28px;width:28px;height:28px;border-radius:50%;background:#2f6b3a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;line-height:1}',
  '.of-add-none{margin:0;padding:10px 16px 12px;border-top:0.5px solid rgba(60,60,67,0.29);font-size:15px;color:#6d6d72}',
  // T76 発注した（白地に緑の枠の幅いっぱいのボタン。印刷・コピーの下に離して置く）と、その確かめ・結果の画面
  '.of-ordered-sub{color:#1a4f8b !important;font-weight:600}',
  '.of-tb-row2{margin-top:10px}',
  '.of-ordered{background:#fff;color:#2f6b3a;border:1.5px solid #2f6b3a !important}',
  '.of-confirm-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:6px 16px;font-size:17px}',
  '.of-confirm-row+.of-confirm-row{border-top:0.5px solid rgba(60,60,67,0.29)}',
  '.of-confirm-head{font-weight:600}',
  '.of-confirm-qty{flex:0 0 auto;font-variant-numeric:tabular-nums;color:#000}',
  '.of-result{margin:24px 16px 0;padding:14px 16px;background:#fff;border-radius:10px;font-size:17px;line-height:1.5;font-family:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Yu Gothic",sans-serif}',
  '#app>.stock-order-sheet{width:210mm;min-height:297mm;margin:0 auto;padding:15mm;border:none;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,0.18);font-size:11pt}',
  '#app>.stock-order-sheet .of-title{font-size:22pt}',
  '#app>.stock-order-sheet .of-to{font-size:14pt}',
  '#app>.stock-order-sheet th,#app>.stock-order-sheet td{height:9mm;font-size:11pt}',
  '#app>.stock-order-sheet.dense th,#app>.stock-order-sheet.dense td{height:6mm;font-size:9pt;padding:0 4px}',
  '#app>.stock-order-sheet.denser th,#app>.stock-order-sheet.denser td{height:4.5mm;font-size:8pt;padding:0 4px}',
  '.of-toolbar{position:sticky;bottom:0;z-index:3;margin-top:auto;padding:8px 16px calc(8px + env(safe-area-inset-bottom));background:rgba(249,249,249,0.94);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-top:0.5px solid rgba(60,60,67,0.29)}',
  '.of-spacer{height:24px;flex:0 0 auto}',
  '.of-msg{margin:0 0 8px;font-size:15px;text-align:center}',
  '.of-pre{margin:0 0 8px;white-space:pre-wrap;max-height:30vh;overflow:auto;background:#fff;border-radius:10px;padding:8px 12px;font-size:15px;user-select:text;-webkit-user-select:text}',
  '.of-tb-row{display:flex;gap:10px}',
  '.of-btn{flex:1 1 0;min-height:50px;border:none;border-radius:12px;font-size:17px;font-weight:600;padding:0 12px}',
  '.of-btn:active{opacity:0.7}',
  '.of-primary{background:#2f6b3a;color:#fff}',
  '.of-secondary{background:#e2ede4;color:#2f6b3a}',
  '}'
].join('\n');

/** T67 注文書の数量の欄を読む。NFKC・前後の空白除きで 1〜4 桁の数字、1〜9999 の整数。ほかは null。 */
function stockOrderQty(text) {
  if (typeof text !== 'string') return null;
  var s = text.normalize('NFKC').trim();
  if (!/^[0-9]{1,4}$/.test(s)) return null;
  var n = Number(s);
  return n >= 1 && n <= 9999 ? n : null;
}

/** T67 注文書の発行日（日本時間の yyyy年m月d日）。ms は Date.now() の形。 */
function stockOrderDate(ms) {
  var d = new Date(ms + 9 * 3600000);
  return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
}

/**
 * T67 種類（stockList の kinds の1つ）の要発注の品目（order が true）を、表とシートの順に [{ item, text }] で返す。
 * text は数量の欄の始めの文字：発注の数（stockHasQty）があればその数、なければ空。入力を変えない。例外を投げない。
 * T69 発注の数は stockQtyOf（在庫上限数がなければ目安を1つ上回る数）。by はその出どころ（'cap'・'threshold'。数がなければ ''）。
 * T69 code は注文コード（8けたの数字の字。stockOrderCode）。なければ ''。
 * → [{ item, text, by, code }]
 */
function stockOrderRows(kind) {
  var out = [];
  if (!stockIsObject_(kind) || !Array.isArray(kind.groups)) return out;
  kind.groups.forEach(function (g) {
    if (!stockIsObject_(g) || !Array.isArray(g.items)) return;
    g.items.forEach(function (e) {
      if (!stockIsObject_(e) || e.order !== true || typeof e.item !== 'string') return;
      var q = stockQtyOf(e);
      var row = { item: e.item, text: q !== null ? String(q.qty) : '', by: q !== null ? q.by : '', code: stockOrderCode(e.code) };
      // T76 発注済みの品目だけ ordered（発注した日。stockOrderedLabel）
      var od = stockOrderedLabel(e);
      if (od !== '') row.ordered = od;
      out.push(row);
    });
  });
  return out;
}

/** T69 注文コード（stockList の品目の code）。ちょうど8けたの半角の数字の字のときだけその字、ほかは ''（GAS の stockOrderCode_ が読んだもの）。 */
function stockOrderCode(v) {
  return typeof v === 'string' && /^[0-9]{8}$/.test(v) ? v : '';
}

/** T69 数量の stepper（− ＋）を押したあとの数量の欄の文字。今の文字が 1〜9999 でなければ 1。1〜9999 に収める。 */
function stockOrderStep(text, delta) {
  var n = stockOrderQty(text);
  if (n === null) return '1';
  return String(Math.min(9999, Math.max(1, n + delta)));
}

/** T75 注文書の画面の「品目を足す」で出す品目の上限。 */
var STOCK_ORDER_ADD_MAX = 10;

/**
 * T75 注文書に足せる品目を探す。kind（stockList の kinds の1つ）の品目のうち、名前のキー（stockSearchKey。在庫を見るの探すと同じ決まり）が
 * text のキーを含み、have（注文書にもうある品目名の配列）にない品目を、表とシートの順に返す。要発注かどうかは問わない。
 * → { hits: [{ item, stock, code }], more }（stock は数。数でなければ null。code は stockOrderCode）。more は limit を超えた数。
 * キーが空なら何も返さない。形の違う要素は飛ばす。入力を変えない。例外を投げない。
 */
function stockOrderAddHits(kind, text, have, limit) {
  var out = { hits: [], more: 0 };
  try {
    var key = stockSearchKey(text);
    if (key === '' || !stockIsObject_(kind) || !Array.isArray(kind.groups)) return out;
    var max = typeof limit === 'number' && Number.isInteger(limit) && limit >= 1 ? limit : STOCK_ORDER_ADD_MAX;
    var skip = Object.create(null);
    if (Array.isArray(have)) have.forEach(function (x) { if (typeof x === 'string') skip[x] = true; });
    kind.groups.forEach(function (g) {
      if (!stockIsObject_(g) || !Array.isArray(g.items)) return;
      g.items.forEach(function (e) {
        if (!stockIsObject_(e) || typeof e.item !== 'string' || e.item.length < 1 || skip[e.item] === true) return;
        if (stockSearchKey(e.item).indexOf(key) < 0) return;
        skip[e.item] = true;
        if (out.hits.length < max) out.hits.push({ item: e.item, stock: typeof e.stock === 'number' && isFinite(e.stock) ? e.stock : null, code: stockOrderCode(e.code) });
        else out.more++;
      });
    });
    return out;
  } catch (err) {
    return { hits: [], more: 0 };
  }
}

/**
 * T75 注文書に足した品目の行の始め（stockOrderRows の行と同じ形）。数は 1（要発注でない品目には発注の数がないため）、by は 'added'。
 * hit は stockOrderAddHits の hits の1つ。→ { item, text, by, code, stock }
 */
function stockOrderAddRow(hit) {
  return { item: hit.item, text: '1', by: 'added', code: stockOrderCode(hit.code), stock: typeof hit.stock === 'number' ? hit.stock : null };
}

// ---- T76 発注した・棚卸を完了にする ----

/** T76 履歴に出る動き（並べ替えはこの順）。在庫の数に入れない 発注・棚卸完了 も。 */
var STOCK_HISTORY_MOVES = ['in', 'out', 'count', 'order', 'done'];

/** T76 棚卸完了の記録の品目の欄（決まった印。GAS の STOCK_DONE_ITEM_ と同じ）。 */
var STOCK_DONE_ITEM = '全品目';

/**
 * T76 発注済みの日（stockList の品目の ordered）。`M/D` か `yyyy/M/D` の形の字のときだけその字、ほかは ''。
 * 発注の記録のあとに入庫の記録がない品目にだけ、GAS（stock-core）が付ける。
 */
function stockOrderedLabel(entry) {
  return stockIsObject_(entry) && typeof entry.ordered === 'string' && /^(\d{4}\/)?\d{1,2}\/\d{1,2}$/.test(entry.ordered) ? entry.ordered : '';
}

/** T76 発注済みの札の字（`発注済み（12/12）`）。発注済みでなければ ''。 */
function stockOrderedText(entry) {
  var d = stockOrderedLabel(entry);
  return d === '' ? '' : STOCK_APP_TEXT.orderedHead + d + STOCK_APP_TEXT.orderedTail;
}

/** T76 要発注の札を出すか（要発注で、発注済みでない）。 */
function stockNeedsOrder(entry) {
  return stockIsObject_(entry) && entry.order === true && stockOrderedLabel(entry) === '';
}

/**
 * T76 種類（stockList の kinds の1つ）の棚卸の行。[{ text, todo }]。
 * - 前回の棚卸完了の記録（lastDone）があれば `前回の棚卸：12/12 名前`（名前がなければ日だけ）。
 * - 今月の記録がなければ `今月の棚卸：まだ`（todo が真）。
 * 形の違う lastDone は、ないものとして読む。入力を変えない。例外を投げない。
 */
function stockDoneLines(kind) {
  var T = STOCK_APP_TEXT;
  var out = [];
  try {
    var d = stockIsObject_(kind) ? kind.lastDone : null;
    var ok = stockIsObject_(d) && typeof d.date === 'string' && /^(\d{4}\/)?\d{1,2}\/\d{1,2}$/.test(d.date) && typeof d.who === 'string' &&
      typeof d.thisMonth === 'boolean';
    if (ok) out.push({ text: T.doneLastHead + d.date + (d.who !== '' ? ' ' + d.who : ''), todo: false });
    if (!ok || d.thisMonth !== true) out.push({ text: T.doneNotYet, todo: true });
    return out;
  } catch (err) {
    return [{ text: T.doneNotYet, todo: true }];
  }
}

/** T76 棚卸完了の記録の応答（STOCK_RECORD_OK の move が done の形）なら true。 */
function stockIsDoneOk(data) {
  return stockIsObject_(data) && data.result === 'ok' && data.move === 'done' && typeof data.message === 'string' &&
    typeof data.kind === 'string' && typeof data.item === 'string';
}

/** T76 発注のまとめての記録の応答（STOCK_BATCH_OK の move が order の形）なら true。 */
function stockIsOrderedOk(data) {
  return stockIsObject_(data) && data.result === 'ok' && data.move === 'order' && typeof data.message === 'string' &&
    typeof data.kind === 'string' && Array.isArray(data.results) && data.results.length >= 1 &&
    data.results.every(function (r) { return stockIsObject_(r) && typeof r.item === 'string' && typeof r.count === 'number'; });
}

/** T76 棚卸完了の記録の要求（品目は決まった印 `全品目`・数 0）。 */
function stockDoneBody(idToken, kind) {
  return stockRecordBody(idToken, kind, STOCK_DONE_ITEM, 'done', 0);
}

/**
 * T67 注文書に載せる中身（仮のひな形。本物のひな形が届いたら STOCK_ORDER_FORM・renderOrderForm と一緒に入れ替える）。
 * picked は載せる品目 [{ item, qty }]（チェックして数量の正しい行だけ）、unit は種類の単位、ms は発行日の時刻。
 * 表の行は品目のあとに空の行を足して minRows 以上にする。行が多いと density（'' / 'dense' / 'denser'）で小さくする。
 * T69 withCode が真なら、列に注文コード（No と品名の間）を足し、行に code（picked の code。なければ ''）を足す。偽なら前と同じ形。
 */
function stockOrderFormSpec(picked, unit, ms, withCode) {
  var F = STOCK_ORDER_FORM;
  var rows = picked.map(function (p, i) {
    var r = { no: String(i + 1), name: p.item, qty: String(p.qty), unit: unit, note: '' };
    if (withCode) r.code = stockOrderCode(p.code);
    return r;
  });
  while (rows.length < F.minRows) rows.push(withCode ? { no: '', name: '', qty: '', unit: '', note: '', code: '' } : { no: '', name: '', qty: '', unit: '', note: '' });
  var density = rows.length > F.denseRows[1] ? 'denser' : rows.length > F.denseRows[0] ? 'dense' : '';
  return {
    title: F.title,
    issued: F.issuedHead + stockOrderDate(ms),
    to: F.to,
    from: F.fromHead + F.from,
    blanks: F.blanks.map(function (b) { return b + F.blankSep; }),
    lead: F.lead,
    columns: withCode ? [F.columns[0], F.codeColumn].concat(F.columns.slice(1)) : F.columns.slice(),
    rows: rows,
    density: density,
    end: F.end
  };
}

/**
 * T67 文をコピーの文（1行に「品名 数量単位」。picked は stockOrderFormSpec と同じ）。
 * T69 注文コードのある品目は「注文コード 数量」（モノタロウのクイックオーダー（品番注文）に入れる形）。
 */
function stockOrderText(picked, unit) {
  return picked.map(function (p) {
    var code = stockOrderCode(p.code);
    return code !== '' ? code + ' ' + p.qty : p.item + ' ' + p.qty + unit;
  }).join('\n');
}

/**
 * 種類の一覧（stockList の kinds の形）の深い写しを、要発注だけ（orderOnly が真）・品目名で探す（text のキーが空でない）で絞る。
 * 品目が残らない区分・種類は除く。どちらの絞りもなければ全部（設定がまだ・品目なしの種類も）の写し。どちらかの絞りがあれば、
 * 設定がまだ・品目なしの種類は除く。順は変えない。入力を変えない。形の違う要素は除く。例外を投げない。
 */
function stockFilterKinds(kinds, text, orderOnly) {
  var out = [];
  try {
    if (!Array.isArray(kinds)) return out;
    var key = stockSearchKey(text);
    var only = orderOnly === true;
    var narrow = only || key !== '';
    kinds.forEach(function (k) {
      if (!stockIsObject_(k) || typeof k.kind !== 'string' || k.kind.length < 1 || !Array.isArray(k.groups)) return;
      if (narrow && k.ready !== true) return;
      var groups = [];
      k.groups.forEach(function (g) {
        if (!stockIsObject_(g) || typeof g.label !== 'string' || !Array.isArray(g.items)) return;
        var items = [];
        g.items.forEach(function (e) {
          if (!stockIsObject_(e) || typeof e.item !== 'string' || e.item.length < 1) return;
          if (only && e.order !== true) return;
          if (key !== '' && stockSearchKey(e.item).indexOf(key) < 0) return;
          items.push(JSON.parse(JSON.stringify(e)));
        });
        if (narrow && items.length === 0) return;
        var gc = JSON.parse(JSON.stringify(Object.assign({}, g, { items: [] })));
        gc.items = items;
        groups.push(gc);
      });
      if (narrow && groups.length === 0) return;
      var kc = JSON.parse(JSON.stringify(Object.assign({}, k, { groups: [] })));
      kc.groups = groups;
      out.push(kc);
    });
    return out;
  } catch (err) {
    return [];
  }
}

/** カメラの起動の失敗の種類。許可されないときは denied、ほか（形の違うものも）は failed。 */
function stockScanErrorKind(err) {
  try {
    if (err !== null && typeof err === 'object') {
      var n = err.name;
      if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'denied';
    }
  } catch (e) {
    return 'failed';
  }
  return 'failed';
}

/**
 * JAN コードの入力を読む（{ jan, error }）。NFKC・前後の空白除きで、空か12けた以下の数字は打っている途中（error は空）。
 * 13けたの数字でチェックデジットが正しければ jan、違えば error は check。ほか（数字でない字・14けた以上）は digits。
 */
function stockJanCheck(text) {
  if (typeof text !== 'string') return { jan: null, error: '' };
  var s = text.normalize('NFKC').trim();
  if (s === '' || /^[0-9]{1,12}$/.test(s)) return { jan: null, error: '' };
  if (!/^[0-9]{13}$/.test(s)) return { jan: null, error: 'digits' };
  var sum = 0;
  for (var i = 0; i < 12; i++) sum += Number(s.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  if (Number(s.charAt(12)) !== (10 - (sum % 10)) % 10) return { jan: null, error: 'check' };
  return { jan: s, error: '' };
}

function stockJanBody(idToken, jan) {
  return { action: 'stockJan', idToken: idToken, jan: jan };
}

/** STOCK_JAN_OK の形なら true（候補の数は status ごとの決まりに合うこと）。 */
function stockIsJanOk(data) {
  if (!stockIsObject_(data) || data.result !== 'ok') return false;
  if (typeof data.jan !== 'string' || !/^[0-9]{13}$/.test(data.jan)) return false;
  if (STOCK_JAN_STATUSES.indexOf(data.status) < 0 || typeof data.message !== 'string') return false;
  var c = data.candidates;
  if (!Array.isArray(c) || c.length > STOCK_JAN_MAX_CANDIDATES) return false;
  var shaped = c.every(function (x) {
    return stockIsObject_(x) && typeof x.kind === 'string' && x.kind.length >= 1 && typeof x.item === 'string' && x.item.length >= 1;
  });
  if (!shaped) return false;
  if (data.status === 'one') return c.length === 1;
  if (data.status === 'pick') return c.length >= 1;
  return c.length === 0;
}

function stockJanTableBody(idToken) {
  return { action: 'stockJanTable', idToken: idToken };
}

/**
 * STOCK_JAN_TABLE_OK の形なら true。entries は長さ 0〜1000 の配列で、各要素に result: 'ok' を足すと stockIsJanOk が真、
 * status が unknown でなく、jan が重ならないこと。例外を投げない。
 */
function stockIsJanTableOk(data) {
  try {
    if (!stockIsObject_(data) || data.result !== 'ok') return false;
    var list = data.entries;
    if (!Array.isArray(list) || list.length > STOCK_JAN_TABLE_MAX) return false;
    var seen = Object.create(null);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!stockIsObject_(e) || !stockIsJanOk(Object.assign({}, e, { result: 'ok' })) || e.status === 'unknown') return false;
      if (seen[e.jan] === true) return false;
      seen[e.jan] = true;
    }
    return true;
  } catch (err) {
    return false;
  }
}

/** 形が正しければ JAN → { jan, status, message, candidates } の表（Object.create(null)。写しを入れる）。正しくなければ null。入力を変えない。 */
function stockJanTableMap(data) {
  if (!stockIsJanTableOk(data)) return null;
  var map = Object.create(null);
  data.entries.forEach(function (e) {
    map[e.jan] = {
      jan: e.jan, status: e.status, message: e.message,
      candidates: e.candidates.map(function (c) { return { kind: c.kind, item: c.item }; })
    };
  });
  return map;
}

/** 入出庫の履歴の応答の記録の上限（GAS と同じ）。 */
var STOCK_HISTORY_MAX = 2000;

/** 入出庫の履歴の並べ替えのキー（この順にボタンを並べる。日時・品目・動き・人）。 */
var STOCK_SORT_KEYS = ['at', 'item', 'move', 'who'];

/** 広い画面（PC）とみなす幅。 */
var STOCK_WIDE_QUERY = '(min-width: 900px)';

function stockHistoryBody(idToken) {
  return { action: 'stockHistory', idToken: idToken };
}

/** STOCK_HISTORY_OK の形なら true。例外を投げない。 */
function stockIsHistory(data) {
  try {
    if (!stockIsObject_(data) || data.result !== 'ok') return false;
    if (typeof data.asOf !== 'string' || typeof data.days !== 'number' || !Number.isInteger(data.days) || data.days < 1) return false;
    if (typeof data.truncated !== 'boolean' || !Array.isArray(data.kinds) || !Array.isArray(data.records)) return false;
    if (data.records.length > STOCK_HISTORY_MAX) return false;
    var kindsOk = data.kinds.every(function (k) {
      return stockIsObject_(k) && typeof k.kind === 'string' && k.kind.length >= 1 && typeof k.unit === 'string' && typeof k.ready === 'boolean';
    });
    if (!kindsOk) return false;
    return data.records.every(function (r) {
      return stockIsObject_(r) && typeof r.kind === 'string' && typeof r.at === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(r.at) &&
        typeof r.time === 'string' && typeof r.item === 'string' && r.item.length >= 1 && STOCK_HISTORY_MOVES.indexOf(r.move) >= 0 &&
        typeof r.count === 'number' && Number.isInteger(r.count) && r.count >= 0 && r.count <= 99999 &&
        typeof r.who === 'string' && typeof r.cancelled === 'boolean';
    });
  } catch (err) {
    return false;
  }
}

/**
 * 履歴の記録を key（STOCK_SORT_KEYS のどれか）と dir（'asc'・'desc'）で並べた新しい配列を返す（入力を変えない）。
 * 日時は at の字、品目・人は localeCompare（ja）、動きは STOCK_MOVES の順で比べる。同じ値どうしはいつも入力の並びのまま。
 * ただし日時の昇順は、日時の降順のちょうど逆（同じ日時は入力の逆）。知らない key は入力の並びの写し。例外を投げない。
 */
function stockHistorySort(records, key, dir) {
  try {
    if (!Array.isArray(records)) return [];
    var list = records.map(function (r, i) { return { r: r, i: i }; });
    if (STOCK_SORT_KEYS.indexOf(key) < 0) return list.map(function (x) { return x.r; });
    var sign = dir === 'asc' ? 1 : -1;
    var cmp = function (a, b) {
      if (key === 'at') return a.at < b.at ? -1 : a.at > b.at ? 1 : 0;
      // T76 発注・棚卸完了は 入庫・出庫・棚卸 のあと（STOCK_HISTORY_MOVES の順）
      if (key === 'move') return STOCK_HISTORY_MOVES.indexOf(a.move) - STOCK_HISTORY_MOVES.indexOf(b.move);
      return String(a[key]).localeCompare(String(b[key]), 'ja');
    };
    list.sort(function (x, y) {
      var c = cmp(x.r, y.r);
      if (c !== 0) return sign * c;
      if (key === 'at' && sign === 1) return y.i - x.i;
      return x.i - y.i;
    });
    return list.map(function (x) { return x.r; });
  } catch (err) {
    return Array.isArray(records) ? records.slice() : [];
  }
}

/** 広い画面（STOCK_WIDE_QUERY に当たる）なら true。window・matchMedia がない・例外は false。 */
function stockIsWide() {
  try {
    return typeof window !== 'undefined' && window !== null && typeof window.matchMedia === 'function' &&
      window.matchMedia(STOCK_WIDE_QUERY).matches === true;
  } catch (err) {
    return false;
  }
}

/**
 * 在庫の画面を root の中に作る（ブラウザだけで使う）。mode は 'stock'（入庫出庫。まとめて記録の画面から始める）か 'stocklist'（在庫を見る）か 'stockhistory'（入出庫の履歴）。
 * app.js の関数・状態は使わない。
 */
function stockAppStart(root, config, idToken, mode) {
  var T = STOCK_APP_TEXT;
  var state = { name: '', kinds: [], kind: null, group: null, item: null, move: '', countText: '', count: null, sending: false, mine: [], picked: [] };
  /** まとめての画面の状態（動き・表に入れた文字（品目名ごと）・その種類・確認へ進んだときの entries）。 */
  var batch = { kind: null, move: '', texts: Object.create(null), entries: [] };
  /** T78 掲示の QR から開いたときに最初の1回だけ選ぶ種類と動き（使ったら消す）。 */
  var preset = typeof location !== 'undefined' && location ? stockAppPreset(location.search) : { kind: '', move: '' };
  /** いま出ている「確認へ」のボタン（数の入力のたびに disabled だけを更新する）。 */
  var toConfirmButton = null;
  /** 品目名で探す文字（1つずつ・まとめて）と、JAN コードで選んだ直後に1回だけ出す文。 */
  var search = { one: '', batch: '', flash: '' };
  /** まとめての画面の品目ごとの数の欄（探して選んだときにフォーカスを移す）。 */
  var batchInputs = Object.create(null);
  /** バーコードの読み取り（ライブラリの読み込みの状態・読み込みを待つ関数・いまのカメラ・開いた元の画面）。 */
  var scan = { lib: '', waiters: [], cur: null, origin: 'one', audio: null, audioTried: false };
  /** JAN の対応表（state は ''・loading・ok・failed）と、受け取る前に読んだ JAN・照会中の JAN。この画面の間だけ持つ。 */
  var jt = { state: '', map: null, queue: [], inflight: Object.create(null) };
  /** 続けて読む画面（一覧の種類・行・確かめてください・JAN ごとの最後に読めた時刻・動き・送る entries・いまの画面の部品）。 */
  var reg = { kind: null, rows: [], checks: [], last: Object.create(null), gen: 0, move: '', entries: [], view: null, beeped: null };
  /** 在庫を見るの画面（データ・探す文字・要発注だけ・開いた種類と区分・帯の部品・本文の要素・絞り方と絞った中で閉じた種類と区分）。renderList のたびに作り直す。 */
  var lv = null;
  /** T70 在庫を見るで選んでいる種類（種類が2つ以上のとき）。読み直し（renderList）のあとも残す。 */
  var listKindPick = null;
  /** まとめての画面の開いた区分（区分名ごと）と、入力中のまとめを広げているか。resetBatch で閉じる。 */
  var batchFold = Object.create(null);
  var pendingOpen = false;
  /** まとめての画面で探している間の開け閉め（絞り方＝探す文字のキーと、絞った中で閉じた区分）。キーが変わると全部開く。resetBatch で捨てる。 */
  var batchFilterFold = { key: '', closed: Object.create(null) };
  /** まとめての画面の帯の部品と本文の要素（表が出ている間だけ。renderBatch のたびに作り直す）。 */
  var bv = null;
  /** 入出庫の履歴の画面（データ・探す文字・種類・並べ替え・広い画面か・帯の部品・本文の要素）。renderHistory のたびに作り直す。 */
  var hv = null;

  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function button(text, className, onClick) {
    var b = el('button', className, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function choiceButton(text, isSelected, onClick) {
    var b = button(text, 'choice' + (isSelected ? ' selected' : ''), onClick);
    b.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    return b;
  }

  /** T68 ほかの画面の枠（iframe）の中で開いているか。調べられないときは偽。 */
  function stockInFrame() {
    try {
      return typeof window !== 'undefined' && window.top !== window.self;
    } catch (e) {
      return true;
    }
  }

  /** bare が真なら見出し（h1）を出さない（T69 注文書の画面。ナビゲーションバーを自分で出す）。 */
  function clear(title, bare) {
    reg.view = null;
    while (root.firstChild) root.removeChild(root.firstChild);
    document.title = title;
    if (stockIsWide()) root.style.maxWidth = title === T.titleList || title === T.titleHistory ? '1200px' : '';
    // T68 なえログの画面にはめ込んで開いたとき（枠の中）は、見出しを出さない（なえログの上の帯のタブで、どの画面かわかる）
    if (!bare && !stockInFrame()) root.appendChild(el('h1', 'title', title));
  }

  function showMessage(title, text) {
    clear(title);
    root.appendChild(el('p', 'message', text));
  }

  /**
   * 品目名の要素（大きい太字）。品目に検めて正しい url があれば、品目名の文字だけをリンクにする。
   * 品目名の末尾のかっこ（容量）は改行して2行目に小さく出す（stockNameParts。リンクは2行とも）。
   * リンクを押すと既定の動きを止め、LIFF で端末のブラウザに開く（LIFF の画面は残る）。開けなくても画面はそのまま。
   */
  function itemNameEl(entry) {
    var url = stockLinkUrl(entry.url);
    var np = stockNameParts(entry.item);
    var name;
    if (url === '') {
      name = np.cap === '' ? el('span', '', entry.item) : el('span');
    } else {
      name = document.createElement('a');
      if (np.cap === '') name.textContent = entry.item + T.linkMark;
      name.setAttribute('href', url);
      name.setAttribute('rel', 'noopener noreferrer');
      name.setAttribute('target', '_blank');
      name.style.color = '#0b57d0';
      name.style.textDecoration = 'underline';
      name.addEventListener('click', function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        try {
          var p = liff.openWindow({ url: url, external: true });
          if (p && typeof p.then === 'function') p.then(null, function () {});
        } catch (err) {
          // 開けなくても画面はそのまま
        }
      });
    }
    if (np.cap !== '') {
      name.appendChild(el('span', '', np.main));
      name.appendChild(el('br'));
      var cap = el('span', '', np.cap);
      cap.style.fontSize = '16px';
      cap.style.fontWeight = 'normal';
      name.appendChild(cap);
      if (url !== '') name.appendChild(el('span', '', T.linkMark));
    }
    name.style.fontSize = '20px';
    name.style.fontWeight = 'bold';
    name.style.lineHeight = '1.35';
    name.style.overflowWrap = 'anywhere';
    return name;
  }

  /** 残りのかたまり（残：・数（大きい太字）・単位、記録がなければ 残：記録なし）。T73 small なら数を一回り小さく（在庫を見るの札）。 */
  function amountEl(stock, unit, small) {
    var box = el('div');
    var head = el('span', '', T.nowPrefix);
    head.style.fontSize = '14px';
    box.appendChild(head);
    if (typeof stock === 'number') {
      var n = el('span', '', String(stock));
      n.style.fontSize = small ? '20px' : '24px';
      n.style.fontWeight = 'bold';
      n.style.fontVariantNumeric = 'tabular-nums';
      var u = el('span', '', unit);
      u.style.fontSize = '14px';
      box.appendChild(n);
      box.appendChild(u);
    } else {
      var none = el('span', '', T.none);
      none.style.fontSize = '16px';
      none.style.fontWeight = 'normal';
      box.appendChild(none);
    }
    return box;
  }

  /**
   * 在庫の行（左に品目名と印、右に残り）。warn なら赤い太字（既存の status error）。印の決まりは stockItemParts と同じ。
   * T73 list（在庫を見るの区分の中）なら、行の間を細い線で区切り、残りを角丸のうすい灰の小さな札にする（stock-row・stock-tag）。
   */
  function itemRow(entry0, unit, warn, list) {
    // T76 発注済みの品目は、要発注の印・「発注 n」の代わりに「発注済み（12/12）」の札
    var orderedText = stockOrderedText(entry0);
    var entry = orderedText !== '' ? Object.assign({}, entry0, { order: false }) : entry0;
    var parts = stockItemParts(entry, unit);
    var row = el('div', (warn ? 'status error' : 'name') + (list ? ' stock-row' : ''));
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'baseline';
    row.style.gap = '8px';
    var left = el('div');
    left.style.flex = '1 1 auto';
    left.style.minWidth = '0';
    left.style.overflowWrap = 'anywhere';
    left.style.lineHeight = '1.35';
    left.appendChild(itemNameEl(entry));
    var mark = parts.name.slice(String(entry.item).length);
    if (mark !== '') {
      var m = el('span', '', mark);
      m.style.fontSize = '16px';
      m.style.fontWeight = 'bold';
      left.appendChild(m);
    }
    if (orderedText !== '') {
      var od = el('div');
      var badge = el('span', 'stock-ordered', orderedText);
      badge.style.display = 'inline-block';
      badge.style.marginTop = '2px';
      badge.style.padding = '1px 8px';
      badge.style.borderRadius = '10px';
      badge.style.background = '#e3eefb';
      badge.style.color = '#1a4f8b';
      badge.style.fontSize = '14px';
      badge.style.fontWeight = 'bold';
      badge.style.lineHeight = '1.5';
      od.appendChild(badge);
      left.appendChild(od);
    }
    if (typeof entry.lastIn === 'string' && /^(\d{4}\/)?\d{1,2}\/\d{1,2} \d{1,2}:\d{2}$/.test(entry.lastIn)) {
      var last = el('div', 'last-in', T.lastInHead + entry.lastIn);
      last.style.fontSize = '14px';
      last.style.fontWeight = 'normal';
      last.style.color = '#4a524a';
      last.style.lineHeight = '1.35';
      left.appendChild(last);
    }
    var right = amountEl(entry.stock, unit, list === true);
    if (list) {
      row.style.alignItems = 'center';
      // T73 残りのかたまりを札にし、目安・発注はその下に右寄せで（札の外）
      var tag = right;
      tag.className = 'stock-tag';
      right = el('div');
      right.appendChild(tag);
    }
    // T61 §0.7 数が記録されていて目安が 0〜99999 の整数のときだけ、数の下に小さく「目安 5」（単位なし・灰色の普通の字）
    var th = entry.threshold;
    if (typeof entry.stock === 'number' && typeof th === 'number' && Number.isInteger(th) && th >= 0 && th <= 99999) {
      var guide = el('div', 'threshold', th + (typeof unit === 'string' ? unit : '') + T.thresholdTail);
      guide.style.fontSize = '13px';
      guide.style.fontWeight = 'normal';
      guide.style.color = '#4a524a';
      guide.style.lineHeight = '1.3';
      guide.style.fontVariantNumeric = 'tabular-nums';
      right.appendChild(guide);
    }
    // T66 要発注で発注の数（orderQty）が 1〜99999 の整数のときだけ、目安の下に同じ形で「発注 7」
    // T69 在庫上限数から数が出ない要発注の品目も、目安を1つ上回る数を同じ形で（stockQtyOf）
    var oq = stockQtyOf(entry);
    if (oq !== null) {
      var qty = el('div', 'order-qty', oq.qty + (typeof unit === 'string' ? unit : '') + T.qtyTail);
      qty.style.fontSize = '13px';
      qty.style.fontWeight = 'normal';
      qty.style.color = '#4a524a';
      qty.style.lineHeight = '1.3';
      qty.style.fontVariantNumeric = 'tabular-nums';
      right.appendChild(qty);
    }
    right.style.flex = '0 0 auto';
    right.style.textAlign = 'right';
    right.style.whiteSpace = 'nowrap';
    row.appendChild(left);
    row.appendChild(right);
    return row;
  }

  /** 開け閉めの見出しの文字と aria-expanded。 */
  function setFold(b, name, open) {
    b.textContent = (open ? T.toggleOpened : T.toggleClosed) + name;
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /** 開け閉めの見出しのボタン（幅いっぱい・左寄せ）。探している間・要発注だけの間も押せる。big は種類・区分の枠の h2 の中。 */
  function foldButton(name, open, big, onClick) {
    var b = button('', 'again', onClick);
    b.style.display = 'block';
    b.style.width = '100%';
    b.style.minHeight = '44px';
    b.style.textAlign = 'left';
    b.style.opacity = '1';
    b.style.fontWeight = 'bold';
    b.style.padding = '6px 10px';
    if (big) {
      b.style.fontSize = '20px';
    } else {
      b.style.margin = '8px 0 4px';
      b.style.fontSize = '18px';
    }
    setFold(b, name, open);
    return b;
  }

  /** 閉じた見出しが上の帯の下に隠れたままなら、見出しが帯のすぐ下に来るまで戻す。 */
  function keepBelowBand(target, bandEl) {
    try {
      if (!target || !bandEl || typeof target.getBoundingClientRect !== 'function' || typeof bandEl.getBoundingClientRect !== 'function') return;
      var bottom = bandEl.getBoundingClientRect().bottom;
      var top = target.getBoundingClientRect().top;
      var se = document.scrollingElement;
      if (top < bottom && se) se.scrollTop = Math.max(0, se.scrollTop - (bottom - top));
    } catch (err) {
      // 戻せなくても続ける
    }
  }

  /** 帯がまだ上に貼り付いていなければ、貼り付く位置（すぐ前の要素の下）までページをスクロールする（ページが短ければ一番下まで）。 */
  function stickBand(bandEl) {
    try {
      var se = document.scrollingElement;
      var prev = bandEl.previousElementSibling;
      if (!se || !prev || typeof getComputedStyle !== 'function') return;
      var top = prev.offsetTop + prev.offsetHeight + (parseFloat(getComputedStyle(prev).marginBottom) || 0);
      if (se.scrollTop < top) se.scrollTop = top;
    } catch (err) {
      // スクロールできなくても続ける
    }
  }

  /** 上の固定の帯（mark は list か batch）。地の色は下の帯と同じクラス（actions）から受け、上に固定するように書き替える。 */
  function stickyBand(mark) {
    var b = el('div', 'actions');
    b.setAttribute('data-stock-band', mark);
    b.style.position = 'sticky';
    b.style.top = '0';
    b.style.bottom = 'auto';
    b.style.zIndex = '2';
    b.style.borderTop = 'none';
    b.style.borderBottom = '1px solid #c9cfc4';
    b.style.margin = '0 -12px';
    b.style.padding = '8px 12px';
    b.style.display = 'flex';
    b.style.flexDirection = 'column';
    b.style.gap = '6px';
    return b;
  }

  /** 帯の探す欄（入れるたびに onChange(文字)。欄そのものは作り直さない）。 */
  function bandSearch(value, onChange) {
    var input = el('input', 'stock-search');
    input.type = 'text';
    input.autocomplete = 'off';
    input.maxLength = 30;
    input.setAttribute('aria-label', T.searchLabel);
    input.setAttribute('placeholder', T.searchHeading);
    input.style.width = '100%';
    input.style.height = '44px';
    input.style.fontSize = '18px';
    input.style.flexShrink = '0';
    input.value = value;
    input.addEventListener('input', function () {
      onChange(String(input.value));
    });
    return input;
  }

  /** 帯の中のボタンの大きさ（1段に並べる）。 */
  function bandButton(b) {
    b.style.flex = '1 1 auto';
    b.style.minWidth = '0';
    b.style.minHeight = '44px';
    b.style.padding = '4px 6px';
    b.style.fontSize = '16px';
    return b;
  }

  /** 動きのボタンの文字（棚卸だけボタン用の文字）。 */
  function moveButtonText(m) {
    return m === 'count' ? T.moveCountButton : stockMoveLabel(m);
  }

  function closeButton() {
    return button(T.close, 'close', function () {
      liff.closeWindow();
    });
  }

  /**
   * 在庫の要求を送り、{ ok: true, data } か { ok: false } を返す。
   * T71 なえログの中で開いて Supabase のログインがあるときは、Supabase で受ける（stock-sb.js）。受けない・読めないときは GAS へ。
   */
  function post(body) {
    var sb = typeof stockSbProcess === 'function' ? stockSbProcess(body) : null;
    if (sb) return sb.then(function (r) { return r || postGas(body); }, function () { return { ok: false }; });
    return postGas(body);
  }

  /** GAS へ POST し、{ ok: true, data } か { ok: false } を返す（失敗・2xx 以外・JSON でない・時間切れは同じ扱い）。 */
  function postGas(body) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, STOCK_TIMEOUT_MS);
    return fetch(config.apiUrl + '?route=stock', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      signal: controller.signal
    }).then(function (res) {
      if (!res.ok) throw new Error('http');
      return res.text();
    }).then(function (text) {
      clearTimeout(timer);
      var data = JSON.parse(text);
      if (data === null || typeof data !== 'object' || Array.isArray(data)) return { ok: false };
      return { ok: true, data: data };
    }).catch(function () {
      clearTimeout(timer);
      return { ok: false };
    });
  }

  /** stockList を読み、正しければ onOk(data)。読めないときは title の画面に文を出す。 */
  function loadList(title, onOk) {
    showMessage(title, T.loading);
    post(stockListBody(idToken)).then(function (r) {
      if (!r.ok) {
        showMessage(title, T.loadFailed);
        return;
      }
      var data = r.data;
      if (data.result !== 'ok' && typeof data.message === 'string') {
        showMessage(title, data.message);
        return;
      }
      if (!stockIsList(data)) {
        showMessage(title, T.loadFailed);
        return;
      }
      onOk(data);
    }).catch(function () {
      showMessage(title, T.loadFailed);
    });
  }

  function findKind(name) {
    for (var i = 0; i < state.kinds.length; i++) if (state.kinds[i].kind === name) return state.kinds[i];
    return null;
  }

  function currentKind() {
    return state.kind !== null ? findKind(state.kind) : null;
  }

  function currentGroups() {
    var k = currentKind();
    return k !== null ? k.groups : [];
  }

  function currentUnit() {
    var k = currentKind();
    return k !== null ? k.unit : '';
  }

  function findGroup(label) {
    var groups = currentGroups();
    for (var i = 0; i < groups.length; i++) if (groups[i].label === label) return groups[i];
    return null;
  }

  function findEntry(item) {
    var groups = currentGroups();
    for (var i = 0; i < groups.length; i++) {
      var items = groups[i].items;
      for (var j = 0; j < items.length; j++) if (items[j].item === item) return items[j];
    }
    return null;
  }

  /** いまの種類の区分が1つなら選ぶ。選んでいる区分がもう無ければ消す。 */
  function settleGroup() {
    if (state.group !== null && findGroup(state.group) === null) state.group = null;
    var groups = currentGroups();
    if (groups.length === 1) state.group = groups[0].label;
  }

  /** 一覧のデータで選ぶ画面を始める（種類・区分の選択は残す。品目・動き・数は消す）。 */
  function useList(data) {
    var kinds = stockRecordKinds(data);
    if (kinds.length === 0) {
      showMessage(T.titleRecord, T.noRecordable);
      return;
    }
    state.name = data.name;
    state.kinds = kinds;
    if (state.kind !== null && findKind(state.kind) === null) {
      state.kind = null;
      state.group = null;
    }
    if (state.kinds.length === 1) state.kind = state.kinds[0].kind;
    if (state.kind === null) state.group = null;
    settleGroup();
    state.item = null;
    state.move = '';
    state.countText = '';
    state.count = null;
    renderSelect();
  }

  function openRecord() {
    loadList(T.titleRecord, useList);
  }

  /** 一覧を読み、まとめての画面を開く（入庫出庫の最初の画面・取り消しの画面から戻るとき）。 */
  function openBatch() {
    loadList(T.titleRecord, useListBatch);
  }

  // ---- 在庫を記録（選ぶ画面） ----

  function ready() {
    return state.kind !== null && state.item !== null && state.move !== '' && stockParseCount(state.countText, state.move) !== null;
  }

  function updateCountError(area) {
    while (area.firstChild) area.removeChild(area.firstChild);
    if (state.countText !== '' && stockParseCount(state.countText, state.move) === null) {
      area.appendChild(el('p', 'status error', state.move === 'count' ? T.errorCount : T.errorInOut));
    }
  }

  function moveNote(move) {
    if (move === 'in') return T.noteIn;
    if (move === 'out') return T.noteOut;
    return T.noteCount;
  }

  function renderSelect() {
    toConfirmButton = null;
    clear(T.titleRecord);
    root.appendChild(searchCard('one', function (hit) {
      selectItem(hit.kind, hit.group, hit.item);
    }));

    if (state.kinds.length >= 1) {
      var kindCard = el('div', 'card');
      kindCard.appendChild(el('h2', 'heading', T.kindHeading));
      var kindChoices = el('div', 'choices');
      state.kinds.forEach(function (k) {
        kindChoices.appendChild(choiceButton(k.kind, state.kind === k.kind, function () {
          if (state.kind === k.kind) return;
          state.kind = k.kind;
          state.group = null;
          settleGroup();
          state.item = null;
          state.move = '';
          state.countText = '';
          resetBatch();
          renderSelect();
        }));
      });
      kindCard.appendChild(kindChoices);
      root.appendChild(kindCard);
    } else if (state.kind !== null) {
      root.appendChild(el('p', 'note', T.kindPrefix + state.kind));
    }

    var unit = currentUnit();
    if (currentKind() !== null) {
      var groupCard = el('div', 'card');
      groupCard.appendChild(el('h2', 'heading', T.groupHeading));
      var groupChoices = el('div', 'choices');
      currentGroups().forEach(function (g) {
        groupChoices.appendChild(choiceButton(g.label, state.group === g.label, function () {
          if (state.group === g.label) return;
          state.group = g.label;
          state.item = null;
          state.move = '';
          state.countText = '';
          renderSelect();
        }));
      });
      groupCard.appendChild(groupChoices);
      root.appendChild(groupCard);
    }

    var group = state.group !== null ? findGroup(state.group) : null;
    if (group !== null) {
      var itemCard = el('div', 'card');
      itemCard.appendChild(el('h2', 'heading', T.itemHeading));
      var itemChoices = el('div', 'choices');
      group.items.forEach(function (e) {
        itemChoices.appendChild(choiceButton(e.item, state.item === e.item, function () {
          if (state.item === e.item) return;
          state.item = e.item;
          state.move = '';
          state.countText = '';
          renderSelect();
        }));
      });
      itemCard.appendChild(itemChoices);
      root.appendChild(itemCard);
    }

    var entry = state.item !== null ? findEntry(state.item) : null;
    if (entry !== null) {
      var moveCard = el('div', 'card');
      moveCard.appendChild(el('h2', 'heading', T.moveHeading));
      moveCard.appendChild(el('p', 'note', T.nowPrefix + (entry.stock === null ? T.none : entry.stock + unit)));
      var moveChoices = el('div', 'choices');
      STOCK_MOVE_BUTTONS.forEach(function (m) {
        moveChoices.appendChild(choiceButton(moveButtonText(m), state.move === m, function () {
          if (state.move === m) return;
          state.move = m;
          renderSelect();
        }));
      });
      moveCard.appendChild(moveChoices);
      root.appendChild(moveCard);

      if (state.move !== '') {
        var countCard = el('div', 'card');
        countCard.appendChild(el('h2', 'heading', T.countHeading + T.unitOpen + unit + T.unitClose));
        var input = el('input', 'stock-count');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.setAttribute('inputmode', 'numeric');
        input.pattern = '[0-9]*';
        input.autocomplete = 'off';
        input.maxLength = 3;
        input.setAttribute('aria-label', T.countHeading);
        input.style.width = '100%';
        input.style.height = '48px';
        input.style.fontSize = '18px';
        input.value = state.countText;
        var errorArea = el('div');
        input.addEventListener('input', function () {
          state.countText = String(input.value);
          updateCountError(errorArea);
          if (toConfirmButton !== null) toConfirmButton.disabled = !ready();
        });
        countCard.appendChild(input);
        countCard.appendChild(el('p', 'note', moveNote(state.move)));
        countCard.appendChild(errorArea);
        updateCountError(errorArea);
        root.appendChild(countCard);
      }
    }

    var bar = el('div', 'actions');
    var row = el('div', 'action-row');
    var toConfirm = button(T.toConfirm, 'send', function () {
      if (!ready()) return;
      state.count = stockParseCount(state.countText, state.move);
      renderConfirm();
    });
    toConfirm.disabled = !ready();
    toConfirmButton = toConfirm;
    row.appendChild(toConfirm);
    row.appendChild(button(T.reset, 'reset', function () {
      state.item = null;
      state.move = '';
      state.countText = '';
      renderSelect();
    }));
    bar.appendChild(row);
    var navRow = el('div', 'action-row');
    navRow.appendChild(button(T.openList, 'again', openList));
    navRow.appendChild(button(T.cancelOpen, 'again', openCancelList));
    bar.appendChild(navRow);
    var batchRow = el('div', 'action-row');
    batchRow.appendChild(button(T.batchOpen, 'again', renderBatch));
    bar.appendChild(batchRow);
    root.appendChild(bar);
  }

  // ---- 確認・送信・結果 ----

  function renderConfirm() {
    toConfirmButton = null;
    clear(T.titleRecord);
    var entry = findEntry(state.item);
    var stock = entry !== null ? entry.stock : null;
    var unit = currentUnit();
    var card = el('div', 'card');
    card.appendChild(el('h2', 'heading', T.confirm));
    card.appendChild(el('p', 'result', state.kind + '\n' + state.item + '\n' + stockMoveLabel(state.move) + ' ' + state.count + unit + '\n' +
      T.expectedPrefix + stockExpected(stock, state.move, state.count) + unit));
    root.appendChild(card);
    var row = el('div', 'action-row');
    var send = button(T.send, 'send', function () {
      if (state.sending) return;
      state.sending = true;
      send.disabled = true;
      back.disabled = true;
      root.appendChild(el('p', 'status', T.sending));
      post(stockRecordBody(idToken, state.kind, state.item, state.move, state.count)).then(function (r) {
        state.sending = false;
        renderRecordResult(r);
      }).catch(function () {
        state.sending = false;
        renderRecordResult({ ok: false });
      });
    });
    var back = button(T.back, 'reset', function () {
      if (state.sending) return;
      renderSelect();
    });
    row.appendChild(send);
    row.appendChild(back);
    root.appendChild(row);
  }

  function renderRecordResult(r) {
    clear(T.titleRecord);
    if (r.ok && stockIsRecordOk(r.data)) {
      var d = r.data;
      root.appendChild(el('p', 'result', d.message));
      root.appendChild(el('p', 'result', T.remainPrefix + d.stock + d.unit));
      if (d.order && d.threshold !== null) root.appendChild(el('p', 'status error', T.orderHead + d.threshold + d.unit + T.orderTail));
      if (d.stock < 0) root.appendChild(el('p', 'status error', T.negative));
    } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', T.sendUnknown));
    }
    var row1 = el('div', 'action-row result-actions');
    row1.appendChild(button(T.again, 'again', openRecord));
    row1.appendChild(button(T.openList, 'again', openList));
    root.appendChild(row1);
    var row2 = el('div', 'action-row result-actions');
    row2.appendChild(button(T.cancelOpen, 'reset', openCancelList));
    row2.appendChild(closeButton());
    root.appendChild(row2);
  }

  // ---- まとめて記録（棚卸・納品） ----

  /** まとめての動きと表の数を消す（種類を変えたとき・まとめての記録ができたとき・続けて記録するとき）。 */
  function resetBatch() {
    batch.kind = state.kind;
    batch.move = '';
    batch.texts = Object.create(null);
    batch.entries = [];
    batchFold = Object.create(null);
    batchFilterFold = { key: '', closed: Object.create(null) };
    pendingOpen = false;
    search.batch = '';
  }

  /** いまの種類の品目を表の順に並べた行（[{ item, text }]）。 */
  function batchRows() {
    var rows = [];
    currentGroups().forEach(function (g) {
      g.items.forEach(function (e) {
        rows.push({ item: e.item, text: Object.prototype.hasOwnProperty.call(batch.texts, e.item) ? batch.texts[e.item] : '' });
      });
    });
    return rows;
  }

  function batchState() {
    return stockBatchEntries(batchRows(), batch.move);
  }

  function batchReady(s) {
    return state.kind !== null && batch.move !== '' && s.entries.length >= 1 && s.entries.length <= STOCK_BATCH_MAX && s.invalid.length === 0;
  }

  function batchNote(move) {
    if (move === 'in') return T.batchNoteIn;
    if (move === 'out') return T.batchNoteOut;
    return T.batchNoteCount;
  }

  function updateBatchRowError(area, item) {
    while (area.firstChild) area.removeChild(area.firstChild);
    var text = Object.prototype.hasOwnProperty.call(batch.texts, item) ? batch.texts[item] : '';
    if (stockBatchEntries([{ item: item, text: text }], batch.move).invalid.length === 1) {
      area.appendChild(el('p', 'status error', batch.move === 'count' ? T.errorCount : T.errorInOut));
    }
  }

  /** 帯の文と「確認へ」の disabled を作り直す（帯の中の段のボタンはそのまま使う）。 */
  function updateBatchBar(bar, row, toConfirm) {
    while (bar.firstChild) bar.removeChild(bar.firstChild);
    var s = batchState();
    if (batch.move !== '') {
      bar.appendChild(el('p', 'note', T.batchCountHead + s.entries.length + T.orderCountTail));
      if (s.invalid.length >= 1) bar.appendChild(el('p', 'status error', T.batchInvalidHead + s.invalid.length + T.orderCountTail));
    }
    toConfirm.disabled = !batchReady(s);
    bar.appendChild(row);
  }

  /** 一覧のデータでまとめての画面を始め直す（種類は残す。動きと数は消す）。 */
  function useListBatch(data) {
    var kinds = stockRecordKinds(data);
    if (kinds.length === 0) {
      showMessage(T.titleRecord, T.noRecordable);
      return;
    }
    state.name = data.name;
    state.kinds = kinds;
    if (state.kind !== null && findKind(state.kind) === null) {
      state.kind = null;
      state.group = null;
    }
    if (state.kinds.length === 1) state.kind = state.kinds[0].kind;
    if (state.kind === null) state.group = null;
    settleGroup();
    state.item = null;
    state.move = '';
    state.countText = '';
    state.count = null;
    // T78 掲示の QR の種類（あれば）を選び、その種類が選べたときだけ動きも選ぶ。1回だけ
    var pk = preset.kind !== '' && findKind(preset.kind) !== null ? preset.kind : null;
    var pm = preset.move;
    preset = { kind: '', move: '' };
    if (pk !== null && state.kind !== pk) {
      state.kind = pk;
      state.group = null;
      settleGroup();
    }
    resetBatch();
    if (currentKind() !== null && pm !== '' && (pk !== null || state.kinds.length === 1)) batch.move = pm;
    renderBatch();
  }

  /** まとめての画面（読んである一覧のデータを使う。読み直さない）。 */
  function renderBatch() {
    toConfirmButton = null;
    batchInputs = Object.create(null);
    if (batch.kind !== state.kind) resetBatch();
    clear(T.titleRecord);

    if (state.kinds.length >= 1) {
      var kindCard = el('div', 'card');
      kindCard.appendChild(el('h2', 'heading', T.kindHeading));
      var kindChoices = el('div', 'choices');
      state.kinds.forEach(function (k) {
        kindChoices.appendChild(choiceButton(k.kind, state.kind === k.kind, function () {
          if (state.kind === k.kind) return;
          state.kind = k.kind;
          state.group = null;
          settleGroup();
          state.item = null;
          state.move = '';
          state.countText = '';
          resetBatch();
          renderBatch();
        }));
      });
      kindCard.appendChild(kindChoices);
      root.appendChild(kindCard);
    } else if (state.kind !== null) {
      root.appendChild(el('p', 'note', T.kindPrefix + state.kind));
    }

    var bar = el('div', 'actions');
    var row = el('div', 'action-row');
    var toConfirm = button(T.toConfirm, 'send', function () {
      var s = batchState();
      if (!batchReady(s)) return;
      batch.entries = s.entries;
      renderBatchConfirm();
    });
    row.appendChild(toConfirm);
    row.appendChild(button(T.batchOne, 'reset', function () {
      settleGroup();
      state.item = null;
      state.move = '';
      state.countText = '';
      state.count = null;
      renderSelect();
    }));

    var navRow = el('div', 'action-row');
    navRow.appendChild(button(T.openList, 'again', openList));
    navRow.appendChild(button(T.cancelOpen, 'again', openCancelList));
    bv = null;

    if (currentKind() !== null) {
      var moveCard = el('div', 'card');
      moveCard.appendChild(el('h2', 'heading', T.moveHeading));
      var moveChoices = el('div', 'choices');
      STOCK_MOVE_BUTTONS.forEach(function (m) {
        moveChoices.appendChild(choiceButton(moveButtonText(m), batch.move === m, function () {
          if (batch.move === m) return;
          batch.move = m;
          renderBatch();
        }));
      });
      moveCard.appendChild(moveChoices);
      root.appendChild(moveCard);

      if (batch.move !== '') {
        bv = { band: null, input: null, allOpen: null, allClose: null, pending: null, box: null, body: [], anchor: navRow, bar: bar, row: row, toConfirm: toConfirm };
        root.appendChild(batchBand());
        if (STOCK_JAN_ENABLED) {
          var scanRow = el('div', 'action-row');
          var opened = false;
          scanRow.appendChild(button(T.scanOpen, 'again', function () {
            if (opened) return;
            opened = true;
            prepareAudio();
            loadJanTable();
            scan.origin = 'batch';
            renderScan();
          }));
          root.appendChild(scanRow);
        }
        root.appendChild(el('p', 'note', batchNote(batch.move)));
        // T76 棚卸のときは、その種類の「今月の棚卸を完了にする」（品目の下・下のボタンの上。品目の枠はこの前に入る）
        if (batch.move === 'count') {
          var dc = doneCard(currentKind());
          root.appendChild(dc);
          bv.anchor = dc;
        }
        renderBatchBody();
      }
    }

    root.appendChild(navRow);
    updateBatchBar(bar, row, toConfirm);
    root.appendChild(bar);
  }

  /** まとめての画面の上の帯（探す欄・入力中のまとめ）。 */
  function batchBand() {
    var b = stickyBand('batch');
    bv.band = b;
    bv.input = bandSearch(search.batch, function (v) {
      search.batch = v;
      renderBatchBody();
    });
    b.appendChild(bv.input);
    var p = button('', 'again', function () {
      if (pendingLines().length === 0) return;
      pendingOpen = !pendingOpen;
      renderPending();
      if (pendingOpen) stickBand(bv.band);
    });
    p.style.display = 'block';
    p.style.width = '100%';
    p.style.minHeight = '44px';
    p.style.padding = '4px 10px';
    p.style.fontSize = '16px';
    p.style.textAlign = 'left';
    p.style.whiteSpace = 'nowrap';
    p.style.overflow = 'hidden';
    p.style.textOverflow = 'ellipsis';
    p.style.flexShrink = '0';
    bv.pending = p;
    b.appendChild(p);
    var box = el('div');
    box.style.maxHeight = 'calc(50vh - 180px)';
    box.style.overflowY = 'auto';
    box.style.minHeight = '0';
    bv.box = box;
    renderPending();
    return b;
  }

  /** 入力中の品目の行（表の順。{ text, bad }）。 */
  function pendingLines() {
    var unit = currentUnit();
    var out = [];
    batchRows().forEach(function (r) {
      var t = stockPendingLine(r, unit, batch.move);
      if (t !== '') out.push({ text: t, bad: stockParseCount(r.text, batch.move) === null });
    });
    return out;
  }

  function pendingEl(x) {
    return el('p', x.bad ? 'status error' : 'note', x.text);
  }

  /** 入力中のまとめだけを書き直す（帯のほかの要素・表の欄はそのまま）。 */
  function renderPending() {
    if (bv === null) return;
    var p = bv.pending;
    var box = bv.box;
    var lines = pendingLines();
    while (box.firstChild) box.removeChild(box.firstChild);
    if (box.parentNode === bv.band) bv.band.removeChild(box);
    if (lines.length === 0) {
      pendingOpen = false;
      p.textContent = T.pendingNone;
      p.setAttribute('aria-expanded', 'false');
      p.disabled = true;
      return;
    }
    p.disabled = false;
    p.setAttribute('aria-expanded', pendingOpen ? 'true' : 'false');
    if (!pendingOpen) {
      p.textContent = T.pendingHead + lines.length + T.orderCountTail + T.pendingSep + lines[0].text;
      return;
    }
    p.textContent = T.pendingHead + lines.length + T.orderCountTail;
    lines.forEach(function (x) { box.appendChild(pendingEl(x)); });
    bv.band.appendChild(box);
  }

  /**
   * まとめての帯の下の本文（区分の枠）だけを作り直す。探している間は当たった品目の行だけを出し、区分は絞った中の開け閉めで出す
   * （探す文字のキーが前と違えば全部開いた形に戻す）。
   */
  function renderBatchBody() {
    if (bv === null) return;
    bv.body.forEach(function (x) { if (x.parentNode === root) root.removeChild(x); });
    bv.body = [];
    batchInputs = Object.create(null);
    var fkey = stockSearchKey(search.batch);
    if (fkey !== batchFilterFold.key) batchFilterFold = { key: fkey, closed: Object.create(null) };
    var locked = fkey !== '';
    var k = currentKind();
    var kinds = stockFilterKinds(k !== null ? [k] : [], search.batch, false);
    var groups = kinds.length === 1 ? kinds[0].groups : [];
    var add = function (x) {
      if (bv.anchor.parentNode === root) root.insertBefore(x, bv.anchor);
      else root.appendChild(x);
      bv.body.push(x);
    };
    if (locked && groups.length === 0) add(el('p', 'note', T.searchNone));
    groups.forEach(function (g) {
      if (g.items.length === 0) return;
      add(batchGroupCard(g, locked));
    });
  }

  /**
   * まとめての区分の枠（見出しは開け閉め。閉じているときは入力中の品目を3つまで）。
   * locked（探している間）は絞った中の開け閉め（batchFilterFold）を使い、batchFold は変えない。g は絞った写し。
   */
  function batchGroupCard(g, locked) {
    var unit = currentUnit();
    var card = el('div', 'card');
    var h = el('h2', 'heading');
    var name = g.label + T.unitOpen + unit + T.unitClose;
    var fill = function (open) {
      while (h.nextSibling) card.removeChild(h.nextSibling);
      g.items.forEach(function (e) { delete batchInputs[e.item]; });
      if (open) {
        g.items.forEach(function (e) { card.appendChild(batchItemLine(e, unit)); });
        return;
      }
      var lines = [];
      g.items.forEach(function (e) {
        var text = Object.prototype.hasOwnProperty.call(batch.texts, e.item) ? batch.texts[e.item] : '';
        var t = stockPendingLine({ item: e.item, text: text }, unit, batch.move);
        if (t !== '') lines.push({ text: t, bad: stockParseCount(text, batch.move) === null });
      });
      lines.slice(0, STOCK_FOLD_SUMMARY_MAX).forEach(function (x) { card.appendChild(pendingEl(x)); });
      if (lines.length > STOCK_FOLD_SUMMARY_MAX) {
        card.appendChild(el('p', 'note', T.searchMoreHead + (lines.length - STOCK_FOLD_SUMMARY_MAX) + T.orderCountTail));
      }
    };
    var first = locked ? batchFilterFold.closed[g.label] !== true : batchFold[g.label] === true;
    var b = foldButton(name, first, true, function () {
      var open;
      if (locked) {
        open = batchFilterFold.closed[g.label] === true;
        if (open) delete batchFilterFold.closed[g.label];
        else batchFilterFold.closed[g.label] = true;
      } else {
        open = batchFold[g.label] !== true;
        if (open) batchFold[g.label] = true;
        else delete batchFold[g.label];
      }
      setFold(b, name, open);
      fill(open);
      if (!open) keepBelowBand(b, bv.band);
    });
    h.appendChild(b);
    card.appendChild(h);
    fill(first);
    return card;
  }

  /** まとめての品目の行（左に品目名とその下の残り、右に数の欄）とエラーの場所。 */
  function batchItemLine(e, unit) {
    var line = el('div');
    var r = el('div', 'action-row');
    r.style.alignItems = 'center';
    r.style.gap = '16px';
    var left = el('div', 'name');
    left.style.flex = '1 1 0';
    left.style.minWidth = '0';
    left.style.lineHeight = '1.35';
    var nameLine = el('div');
    nameLine.appendChild(itemNameEl(e));
    left.appendChild(nameLine);
    left.appendChild(amountEl(e.stock, unit));
    var input = el('input', 'stock-batch-count');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('inputmode', 'numeric');
    input.pattern = '[0-9]*';
    input.autocomplete = 'off';
    input.maxLength = 3;
    input.setAttribute('aria-label', e.item + T.batchLabelTail);
    input.style.width = '96px';
    input.style.height = '48px';
    input.style.fontSize = '18px';
    input.style.flex = '0 0 96px';
    input.style.scrollMarginTop = '200px';
    input.style.scrollMarginBottom = '200px';
    input.value = Object.prototype.hasOwnProperty.call(batch.texts, e.item) ? batch.texts[e.item] : '';
    batchInputs[e.item] = input;
    var errorArea = el('div');
    input.addEventListener('input', function () {
      batch.texts[e.item] = String(input.value);
      updateBatchRowError(errorArea, e.item);
      if (bv !== null) updateBatchBar(bv.bar, bv.row, bv.toConfirm);
      renderPending();
    });
    r.appendChild(left);
    r.appendChild(input);
    line.appendChild(r);
    line.appendChild(errorArea);
    updateBatchRowError(errorArea, e.item);
    return line;
  }

  /** T76 棚卸の画面の、種類の「今月の棚卸を完了にする」のかたまり（前回の棚卸の行・一言・ボタン）。 */
  function doneCard(kind) {
    var card = el('div', 'card stock-done-card');
    card.appendChild(el('h2', 'heading', T.doneHeading));
    var lines = doneLinesEl(kind);
    lines.style.padding = '0 0 8px';
    card.appendChild(lines);
    card.appendChild(el('p', 'note', T.doneNote));
    var b = button(T.doneButton, 'again stock-done-open', function () { renderDoneConfirm(kind.kind); });
    b.style.display = 'block';
    b.style.width = '100%';
    b.style.minHeight = '52px';
    b.style.fontSize = '18px';
    b.style.fontWeight = 'bold';
    card.appendChild(b);
    return card;
  }

  /** T76 棚卸完了の確かめの画面（まとめての確認と同じ形）。入力中の数があれば、まだ記録されていない一言。 */
  function renderDoneConfirm(kindName) {
    clear(T.titleRecord);
    var card = el('div', 'card');
    card.appendChild(el('h2', 'heading', T.confirm));
    card.appendChild(el('p', 'result', [kindName, T.moveDone].join('\n')));
    root.appendChild(card);
    root.appendChild(el('p', 'note', T.doneConfirmNote));
    if (pendingLines().length >= 1) root.appendChild(el('p', 'status error', T.donePending));
    var bar = el('div', 'actions');
    var row = el('div', 'action-row');
    var send = button(T.doneSend, 'send stock-done-send', function () {
      if (state.sending) return;
      state.sending = true;
      send.disabled = true;
      back.disabled = true;
      bar.appendChild(el('p', 'status', T.sending));
      post(stockDoneBody(idToken, kindName)).then(function (r) {
        state.sending = false;
        renderDoneResult(r);
      }).catch(function () {
        state.sending = false;
        renderDoneResult({ ok: false });
      });
    });
    var back = button(T.back, 'reset', function () {
      if (state.sending) return;
      renderBatch();
    });
    row.appendChild(send);
    row.appendChild(back);
    bar.appendChild(row);
    root.appendChild(bar);
  }

  /** T76 棚卸完了の結果の画面。 */
  function renderDoneResult(r) {
    clear(T.titleRecord);
    var ok = r.ok && stockIsDoneOk(r.data);
    if (ok) root.appendChild(el('p', 'result', r.data.message));
    else if (r.ok && stockIsObject_(r.data) && r.data.result !== 'ok' && typeof r.data.message === 'string') root.appendChild(el('p', 'result', r.data.message));
    else root.appendChild(el('p', 'status error', T.sendUnknown));
    var row1 = el('div', 'action-row result-actions');
    if (ok) row1.appendChild(button(T.again, 'again', function () { loadList(T.titleRecord, useListBatch); }));
    else row1.appendChild(button(T.batchBackToInput, 'again', renderBatch));
    resultRows(row1);
  }

  function renderBatchConfirm() {
    renderEntriesConfirm(state.kind, batch.move, batch.entries, renderBatch, renderBatchResult);
  }

  /** その種類の品目の行（読んである一覧）。なければ null。 */
  function kindEntry(kind, item) {
    var k = findKind(kind);
    if (k === null) return null;
    for (var i = 0; i < k.groups.length; i++) {
      var items = k.groups[i].items;
      for (var j = 0; j < items.length; j++) if (items[j].item === item) return items[j];
    }
    return null;
  }

  /** まとめての確認の画面（まとめて・続けて読むの両方で使う）。送った結果は onResult(r)。 */
  function renderEntriesConfirm(kind, move, entries, onBack, onResult) {
    clear(T.titleRecord);
    var k = findKind(kind);
    var unit = k !== null ? k.unit : '';
    var lines = [kind, stockMoveLabel(move) + ' ' + entries.length + T.orderCountTail];
    entries.forEach(function (x) {
      var entry = kindEntry(kind, x.item);
      var stock = entry !== null ? entry.stock : null;
      lines.push(T.batchBullet + x.item + ' ' + x.count + unit + T.batchExpectedOpen + stockExpected(stock, move, x.count) + unit + T.unitClose);
    });
    var card = el('div', 'card');
    card.appendChild(el('h2', 'heading', T.batchConfirm));
    card.appendChild(el('p', 'result', lines.join('\n')));
    root.appendChild(card);
    var bar = el('div', 'actions');
    var row = el('div', 'action-row');
    var send = button(T.batchSend, 'send', function () {
      if (state.sending) return;
      state.sending = true;
      send.disabled = true;
      back.disabled = true;
      bar.appendChild(el('p', 'status', T.sending));
      post(stockBatchBody(idToken, kind, move, entries)).then(function (r) {
        state.sending = false;
        onResult(r);
      }).catch(function () {
        state.sending = false;
        onResult({ ok: false });
      });
    });
    var back = button(T.back, 'reset', function () {
      if (state.sending) return;
      onBack();
    });
    row.appendChild(send);
    row.appendChild(back);
    bar.appendChild(row);
    root.appendChild(bar);
  }

  function renderBatchResult(r) {
    var ok = renderEntriesResult(r);
    if (ok) resetBatch();
    var row1 = el('div', 'action-row result-actions');
    if (ok) {
      row1.appendChild(button(T.again, 'again', function () {
        loadList(T.titleRecord, useListBatch);
      }));
    } else {
      row1.appendChild(button(T.batchBackToInput, 'again', renderBatch));
    }
    resultRows(row1);
  }

  /** 結果の画面の1段目（row1 に在庫を見るを足す）と2段目（記録を取り消す・閉じる）。 */
  function resultRows(row1) {
    row1.appendChild(button(T.openList, 'again', openList));
    root.appendChild(row1);
    var row2 = el('div', 'action-row result-actions');
    row2.appendChild(button(T.cancelOpen, 'reset', openCancelList));
    row2.appendChild(closeButton());
    root.appendChild(row2);
  }

  /** まとめての結果の画面のボタンより上（まとめて・続けて読むの両方で使う）。記録できたら true。 */
  function renderEntriesResult(r) {
    clear(T.titleRecord);
    var ok = r.ok && stockIsBatchOk(r.data);
    if (ok) {
      var d = r.data;
      root.appendChild(el('p', 'result', d.message));
      var orders = d.results.filter(function (x) { return x.order; }).length;
      if (orders >= 1) root.appendChild(el('p', 'status error', T.orderCountHead + orders + T.orderCountTail));
      if (d.results.some(function (x) { return x.stock < 0; })) root.appendChild(el('p', 'status error', T.negative));
      var card = el('div', 'card');
      card.appendChild(el('h2', 'heading', T.batchAfter));
      d.results.forEach(function (x) {
        card.appendChild(itemRow({ item: x.item, stock: x.stock, order: x.order }, d.unit, x.order || x.stock < 0));
      });
      root.appendChild(card);
    } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', T.sendUnknown));
    }
    return ok;
  }

  // ---- 品目名で探す ----

  /** 探した品目・JAN コードの候補のボタンの文字。1つずつで使える種類が2つ以上なら種類を添える。 */
  function hitText(hit, mode) {
    return mode === 'one' && state.kinds.length >= 2 ? hit.item + T.unitOpen + hit.kind + T.unitClose : hit.item;
  }

  /** 結果の場所だけを作り直す（mode は one か batch。まとめてでは、いまの種類の品目だけを探す）。 */
  function renderSearchResults(area, mode, onPick) {
    while (area.firstChild) area.removeChild(area.firstChild);
    if (stockSearchKey(search[mode]) === '') return;
    var k = currentKind();
    var kinds = mode === 'one' ? state.kinds : (k !== null ? [k] : []);
    var r = stockSearchItems(kinds, search[mode], STOCK_SEARCH_MAX);
    if (r.hits.length === 0) {
      area.appendChild(el('p', 'note', T.searchNone));
      return;
    }
    var choices = el('div', 'choices');
    r.hits.forEach(function (hit) {
      choices.appendChild(choiceButton(hitText(hit, mode), false, function () {
        onPick(hit);
      }));
    });
    area.appendChild(choices);
    if (r.more >= 1) area.appendChild(el('p', 'note', T.searchMoreHead + r.more + T.searchMoreTail));
  }

  /** 探すカード（見出し・探す欄・注記・結果の場所・バーコードを読むボタン、JAN コードで選んだ直後だけ応答の文）。 */
  function searchCard(mode, onPick) {
    var card = el('div', 'card');
    card.appendChild(el('h2', 'heading', T.searchHeading));
    var input = el('input', 'stock-search');
    input.type = 'text';
    input.autocomplete = 'off';
    input.maxLength = 30;
    input.setAttribute('aria-label', T.searchLabel);
    input.style.width = '100%';
    input.style.height = '48px';
    input.style.fontSize = '18px';
    input.value = search[mode];
    var area = el('div');
    input.addEventListener('input', function () {
      search[mode] = String(input.value);
      renderSearchResults(area, mode, onPick);
    });
    card.appendChild(input);
    card.appendChild(el('p', 'note', T.searchNote));
    card.appendChild(area);
    renderSearchResults(area, mode, onPick);
    if (STOCK_JAN_ENABLED) {
      var row = el('div', 'action-row');
      var opened = false;
      row.appendChild(button(T.scanOpen, 'again', function () {
        if (opened) return;
        opened = true;
        prepareAudio();
        loadJanTable();
        if (mode === 'batch') {
          scan.origin = 'batch';
          renderScan();
        } else {
          renderRegister();
        }
      }));
      card.appendChild(row);
    }
    if (search.flash !== '') {
      card.appendChild(el('p', 'status', search.flash));
      search.flash = '';
    }
    return card;
  }

  /** 1つずつの画面で品目を選ぶ（種類が変わったときは、種類のボタンと同じく、まとめての状態を消す）。 */
  function selectItem(kind, group, item) {
    if (state.kind !== kind) {
      state.kind = kind;
      resetBatch();
    }
    state.group = group;
    state.item = item;
    state.move = '';
    state.countText = '';
    search.one = '';
    renderSelect();
  }

  /**
   * まとめての画面で、その品目の数の欄に移る。区分が閉じていれば開き（覚える状態も開く）、探す文字で隠れていれば探す欄を空にする。
   * 探す文字に当たる品目で、その区分が絞った中で閉じていれば、絞った中でも開く（探す欄はそのまま）。
   */
  function focusBatchItem(item) {
    if (bv !== null) {
      var label = null;
      currentGroups().forEach(function (g) {
        g.items.forEach(function (e) { if (e.item === item && label === null) label = g.label; });
      });
      if (label !== null) {
        var key = stockSearchKey(search.batch);
        var redo = batchFold[label] !== true;
        batchFold[label] = true;
        if (key !== '' && stockSearchKey(item).indexOf(key) < 0) {
          search.batch = '';
          bv.input.value = '';
          redo = true;
        } else if (key !== '' && batchFilterFold.closed[label] === true) {
          delete batchFilterFold.closed[label];
          redo = true;
        }
        if (redo) renderBatchBody();
      }
    }
    var input = batchInputs[item];
    if (input === undefined) return;
    input.focus();
    input.scrollIntoView({ block: 'center' });
  }

  /** 読んである一覧にある品目なら { kind, group, item }、なければ null。 */
  function findListed(kind, item) {
    var k = findKind(kind);
    if (k === null) return null;
    for (var i = 0; i < k.groups.length; i++) {
      var items = k.groups[i].items;
      for (var j = 0; j < items.length; j++) if (items[j].item === item) return { kind: kind, group: k.groups[i].label, item: item };
    }
    return null;
  }

  /** 読み取り・番号・結果の画面から、開いた元の画面（1つずつ／まとめて）に戻る。選択・探す文字・表の数はそのまま。 */
  function backToOrigin() {
    if (scan.origin === 'batch') renderBatch();
    else if (scan.origin === 'reg') renderRegister();
    else renderSelect();
  }

  // ---- バーコードを読む ----

  function scanLibReady() {
    return typeof ZXing !== 'undefined' && ZXing !== null && typeof ZXing.BrowserMultiFormatReader === 'function' &&
      ZXing.BarcodeFormat !== undefined && ZXing.DecodeHintType !== undefined;
  }

  /** ライブラリを読み、done(読めたか) を呼ぶ。読めた後は読み直さない。失敗したら次に呼ばれたときに読み直す。 */
  function loadScanLib(done) {
    if (scan.lib === 'ok') {
      done(true);
      return;
    }
    scan.waiters.push(done);
    if (scan.lib === 'loading') return;
    scan.lib = 'loading';
    var settled = false;
    var timer = null;
    var finish = function (ok) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      scan.lib = ok ? 'ok' : '';
      var list = scan.waiters;
      scan.waiters = [];
      list.forEach(function (f) { f(ok); });
    };
    var tag = document.createElement('script');
    tag.onload = function () { finish(scanLibReady()); };
    tag.onerror = function () { finish(false); };
    tag.src = STOCK_SCAN_LIB_URL;
    tag.integrity = STOCK_SCAN_LIB_SRI;
    tag.crossOrigin = 'anonymous';
    tag.async = true;
    timer = setTimeout(function () { finish(false); }, STOCK_SCAN_LIB_TIMEOUT_MS);
    document.head.appendChild(tag);
  }

  /** カメラを止める（読み取りのクラスの reset、すべてのトラックの stop、映像を外す、60秒のタイマーを消す）。止めた後の読み取りは捨てる。 */
  function stopScan(s) {
    if (s.stopped) return;
    s.stopped = true;
    if (scan.cur === s) scan.cur = null;
    if (s.reader !== null) {
      try {
        s.reader.reset();
      } catch (e) {
        // 止めるときの例外は無視する（トラックは下で止める）
      }
    }
    stopTracks(s.stream);
    s.video.srcObject = null;
    if (s.timer !== null) clearTimeout(s.timer);
  }

  function stopTracks(stream) {
    if (stream && typeof stream.getTracks === 'function') stream.getTracks().forEach(function (t) { t.stop(); });
  }

  /** カメラを止めて、状態の場所に文を出す（ボタンはそのまま）。 */
  function scanError(s, text) {
    if (s.stopped) return;
    stopScan(s);
    s.status.className = 'status error';
    s.status.textContent = text;
  }

  function scanCameraError(s, err) {
    scanError(s, stockScanErrorKind(err) === 'denied' ? T.scanDenied : T.scanFailed);
  }

  /**
   * 60秒読めないとき：カメラを止め、文を出し、ボタンの段に「もう一度読む」を足す。
   * 続けて読む画面では、段の「記録へ」を残し、「番号を入れる」の前に足す（一覧・確かめてくださいは残す）。
   */
  function scanTimeout(s) {
    if (s.stopped) return;
    scanError(s, T.scanTimeout);
    var again = false;
    var b = button(T.scanAgain, 'again', function () {
      if (again) return;
      again = true;
      if (s.reg) renderRegister();
      else renderScan();
    });
    if (s.reg) {
      s.row.insertBefore(b, s.manual);
      return;
    }
    while (s.row.firstChild) s.row.removeChild(s.row.firstChild);
    s.row.appendChild(b);
    s.row.appendChild(s.manual);
    s.row.appendChild(s.cancel);
  }

  /**
   * 読み取りの結果。正しい JAN コードのときだけ受け付ける。続けて読む画面では読み続ける。
   * まとめての画面では、すぐカメラを止めて引く（1回だけ）。
   */
  function onScanResult(s, result) {
    if (s.stopped || result === null || typeof result !== 'object') return;
    var text = typeof result.getText === 'function' ? result.getText() : result.text;
    var c = stockJanCheck(text);
    if (c.jan === null) return;
    if (s.reg) {
      regRead(s, c.jan);
      return;
    }
    stopScan(s);
    s.status.className = 'status';
    s.status.textContent = T.janSending;
    s.manual.disabled = true;
    s.cancel.disabled = true;
    if (sendJan(c.jan, true) === 'wait') s.status.textContent = T.janTablePreparing;
  }

  /** カメラが映ったときの状態の文（対応表を受け取れなかったときは、その文を p.note で出す）。 */
  function scanIdle(s) {
    if (jt.state === 'failed') {
      s.status.className = 'note';
      s.status.textContent = T.janTableFailed;
    } else {
      s.status.className = 'status';
      s.status.textContent = '';
    }
  }

  /** カメラの映像の要素。 */
  function scanVideo(maxHeight) {
    var video = document.createElement('video');
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.autoplay = true;
    video.style.width = '100%';
    video.style.maxHeight = maxHeight;
    return video;
  }

  // ---- 音・振動 ----

  /** 音を鳴らすための AudioContext を1つだけ作る（バーコードを読むを押した操作の中で呼ぶ）。作れなければ音なしで続ける。 */
  function prepareAudio() {
    if (scan.audioTried) return;
    scan.audioTried = true;
    try {
      var Ctor = typeof AudioContext === 'function' ? AudioContext : (typeof webkitAudioContext === 'function' ? webkitAudioContext : null);
      if (Ctor === null) return;
      scan.audio = new Ctor();
      if (typeof scan.audio.resume === 'function') {
        var p = scan.audio.resume();
        if (p && typeof p.then === 'function') p.then(null, function () {});
      }
    } catch (e) {
      scan.audio = null;
    }
  }

  /** よい音（good が真）か注意の音を鳴らし、振動させる。どちらも失敗は無視する。 */
  function beep(good) {
    var b = good ? STOCK_BEEP_GOOD : STOCK_BEEP_WARN;
    var a = scan.audio;
    if (a !== null) {
      try {
        var osc = a.createOscillator();
        var gain = a.createGain();
        osc.type = 'square';
        osc.frequency.value = b.freq;
        gain.gain.value = b.gain;
        osc.connect(gain);
        gain.connect(a.destination);
        var t = a.currentTime;
        osc.start(t);
        osc.stop(t + b.ms / 1000);
      } catch (e) {
        // 鳴らせなくても続ける
      }
    }
    try {
      if (typeof navigator !== 'undefined' && navigator && typeof navigator.vibrate === 'function') navigator.vibrate(b.vibrate);
    } catch (e) {
      // 振動できなくても続ける
    }
  }

  // ---- JAN の対応表で引く ----

  /** 対応表を受け取る（受け取り中・受け取った後は送らない。受け取れなかったときは、次に押したときに送り直す）。 */
  function loadJanTable() {
    if (jt.state === 'loading' || jt.state === 'ok') return;
    jt.state = 'loading';
    post(stockJanTableBody(idToken)).then(janTableDone).catch(function () {
      janTableDone({ ok: false });
    });
  }

  /** 対応表の応答。溜めた JAN を読んだ順に引く。 */
  function janTableDone(r) {
    if (jt.state !== 'loading') return;
    var map = r.ok ? stockJanTableMap(r.data) : null;
    jt.map = map;
    jt.state = map !== null ? 'ok' : 'failed';
    var s = scan.cur;
    if (s !== null && !s.stopped && (jt.state === 'failed' || s.status.textContent === T.janTablePreparing)) scanIdle(s);
    var list = jt.queue;
    jt.queue = [];
    list.forEach(function (q) { lookupJan(q.jan, q.done, q.onQuery, q.owner); });
  }

  /**
   * JAN を引く。表を受け取る前は溜める（'wait'）。表にあれば通信せずに done を呼ぶ（'hit'）。
   * 表にない・表を受け取れなかったときは stockJan で照会する（'query'。照会の前に onQuery を呼ぶ）。
   * done には stockJan の応答と同じ形（{ ok, data }）を渡す。
   */
  function lookupJan(jan, done, onQuery, owner) {
    if (jt.state === 'loading') {
      jt.queue.push({ jan: jan, done: done, onQuery: onQuery, owner: owner });
      if (jt.queue.length > STOCK_SCAN_QUEUE_MAX) jt.queue.shift();
      return 'wait';
    }
    var e = jt.map !== null ? jt.map[jan] : undefined;
    if (e !== undefined) {
      done({ ok: true, data: { result: 'ok', jan: e.jan, status: e.status, message: e.message, candidates: e.candidates } });
      return 'hit';
    }
    if (typeof onQuery === 'function') onQuery();
    queryJan(jan, done);
    return 'query';
  }

  /** stockJan で照会する。同じ JAN の照会は同時に1つだけ（応答をそれぞれの done に渡す）。 */
  function queryJan(jan, done) {
    var waiting = jt.inflight[jan];
    if (waiting !== undefined) {
      waiting.push(done);
      return;
    }
    jt.inflight[jan] = [done];
    var finish = function (r) {
      var list = jt.inflight[jan];
      if (list === undefined) return;
      delete jt.inflight[jan];
      list.forEach(function (f) { f(r); });
    };
    post(stockJanBody(idToken, jan)).then(finish).catch(function () {
      finish({ ok: false });
    });
  }

  // ---- 続けて読む（レジ） ----

  function regRowOf(item) {
    for (var i = 0; i < reg.rows.length; i++) if (reg.rows[i].item === item) return reg.rows[i];
    return null;
  }

  function regInvalid(x) {
    return stockParseCount(x.text, 'in') === null;
  }

  function regReady() {
    return reg.rows.length >= 1 && reg.rows.length <= STOCK_BATCH_MAX && !reg.rows.some(regInvalid);
  }

  /**
   * 一覧・確かめてください・動き・JAN ごとの最後に読めた時刻・表を待っている読み取りの溜めを消す。
   * 番号（gen）を進めるので、この後に届いた照会の応答や、表の到着による溜めの処理は一覧に足さない。対応表はそのまま持つ。
   */
  function regReset() {
    jt.queue = jt.queue.filter(function (q) { return q.owner !== 'reg'; });
    reg.kind = null;
    reg.rows = [];
    reg.checks = [];
    reg.last = Object.create(null);
    reg.gen++;
    reg.move = '';
    reg.entries = [];
  }

  /** 続けて読む画面（説明・カメラ・状態の文・読んだ品目・確かめてください・帯）。一覧はそのまま使い、カメラを起動する。 */
  function renderRegister() {
    if (scan.cur !== null) stopScan(scan.cur);
    scan.origin = 'reg';
    toConfirmButton = null;
    clear(T.titleRecord);
    root.appendChild(el('p', 'note', T.regNote));
    var area = el('div');
    var video = scanVideo('35vh');
    area.appendChild(video);
    root.appendChild(area);
    var status = el('p', 'status', T.scanPreparing);
    root.appendChild(status);
    var listCard = el('div', 'card');
    root.appendChild(listCard);
    var bar = el('div', 'actions');
    var countNote = el('p', 'note', '');
    var row = el('div', 'action-row');
    var s = { video: video, status: status, row: row, manual: null, cancel: null, stream: null, reader: null, timer: null, stopped: false, reg: true };
    var v = { s: s, listCard: listCard, heading: null, empty: null, rows: Object.create(null), checkCard: el('div', 'card'), bar: bar,
      countNote: countNote, send: null, quit: false };
    v.send = button(T.regToRecord, 'send', function () {
      if (!regReady()) return;
      stopScan(s);
      reg.entries = reg.rows.map(function (x) { return { item: x.item, count: stockParseCount(x.text, 'in') }; });
      reg.move = '';
      renderRegMove();
    });
    s.manual = button(T.scanManual, 'again', function () {
      stopScan(s);
      renderJanInput();
    });
    s.cancel = button(T.cancelNo, 'reset', function () {
      if (reg.rows.length === 0 && reg.checks.length === 0) {
        regReset();
        stopScan(s);
        renderSelect();
        return;
      }
      regAskQuit(v);
    });
    row.appendChild(v.send);
    row.appendChild(s.manual);
    row.appendChild(s.cancel);
    bar.appendChild(countNote);
    bar.appendChild(row);
    root.appendChild(bar);
    reg.view = v;
    regBuildList(v);
    regShowChecks();
    regUpdateBar();
    scan.cur = s;
    startScan(s);
  }

  /** やめるで一覧か確かめてくださいがあるとき：帯の中で確かめる（カメラはそのまま）。 */
  function regAskQuit(v) {
    if (v.quit) return;
    v.quit = true;
    var msg = el('p', 'message', T.regQuitAsk);
    var row = el('div', 'action-row');
    row.appendChild(button(T.regQuitYes, 'reset', function () {
      regReset();
      stopScan(v.s);
      renderSelect();
    }));
    row.appendChild(button(T.regQuitNo, 'again', function () {
      v.bar.removeChild(msg);
      v.bar.removeChild(row);
      v.quit = false;
    }));
    v.bar.appendChild(msg);
    v.bar.appendChild(row);
  }

  /** 読んだ品目のカードを作る。 */
  function regBuildList(v) {
    var card = v.listCard;
    while (card.firstChild) card.removeChild(card.firstChild);
    v.heading = el('h2', 'heading', '');
    card.appendChild(v.heading);
    v.empty = el('p', 'note', T.regEmpty);
    v.rows = Object.create(null);
    if (reg.rows.length === 0) card.appendChild(v.empty);
    reg.rows.forEach(function (x) { regAppendRow(v, x); });
    regUpdateHeading(v);
  }

  /** 読んだ品目の1行（品目・数の欄・消す）。数の入力・消すでは画面を作り直さない。 */
  function regAppendRow(v, x) {
    var line = el('div', 'action-row');
    line.style.alignItems = 'center';
    var name = el('p', 'name', x.item);
    name.style.flex = '1 1 0';
    var input = el('input', 'stock-scan-count');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('inputmode', 'numeric');
    input.pattern = '[0-9]*';
    input.autocomplete = 'off';
    input.maxLength = 3;
    input.setAttribute('aria-label', x.item + T.batchLabelTail);
    input.style.width = '96px';
    input.style.height = '48px';
    input.style.fontSize = '18px';
    input.style.flex = '0 0 96px';
    input.style.scrollMarginBottom = '200px';
    input.value = x.text;
    input.addEventListener('input', function () {
      x.text = String(input.value);
      regRowError(v, x);
      regUpdateBar();
    });
    var remove = button(T.regRemove, 'reset', function () {
      regRemoveRow(x);
    });
    remove.style.flex = '0 0 auto';
    line.appendChild(name);
    line.appendChild(input);
    line.appendChild(remove);
    v.listCard.appendChild(line);
    v.rows[x.item] = { line: line, input: input, error: null };
    regRowError(v, x);
  }

  /** 行の下のエラーの文を出す・消す。 */
  function regRowError(v, x) {
    var ui = v.rows[x.item];
    if (ui === undefined) return;
    var bad = regInvalid(x);
    if (bad && ui.error === null) {
      ui.error = el('p', 'status error', T.errorInOut);
      v.listCard.insertBefore(ui.error, ui.line.nextSibling);
    } else if (!bad && ui.error !== null) {
      v.listCard.removeChild(ui.error);
      ui.error = null;
    }
  }

  function regRemoveRow(x) {
    var i = reg.rows.indexOf(x);
    if (i < 0) return;
    reg.rows.splice(i, 1);
    if (reg.rows.length === 0) reg.kind = null;
    var v = reg.view;
    if (v === null) return;
    var ui = v.rows[x.item];
    if (ui !== undefined) {
      v.listCard.removeChild(ui.line);
      if (ui.error !== null) v.listCard.removeChild(ui.error);
      delete v.rows[x.item];
    }
    if (reg.rows.length === 0) v.listCard.appendChild(v.empty);
    regUpdateHeading(v);
    regUpdateBar();
  }

  function regUpdateHeading(v) {
    v.heading.textContent = reg.rows.length === 0 ? T.regHeading : T.regHeading + T.unitOpen + reg.kind + T.unitClose;
  }

  /** 帯の品目の数と「記録へ」の disabled。 */
  function regUpdateBar() {
    var v = reg.view;
    if (v === null) return;
    v.countNote.textContent = reg.rows.length + T.orderCountTail;
    v.send.disabled = !regReady();
  }

  /** 状態の文（カメラが止まった後は変えない）。 */
  function regStatus(text) {
    var v = reg.view;
    if (v === null || v.s.stopped) return;
    v.s.status.className = 'status';
    v.s.status.textContent = text;
  }

  /** 一覧に足す（あれば数 +1。999 で止める）。 */
  function regAdd(hit) {
    if (reg.rows.length === 0) reg.kind = hit.kind;
    var v = reg.view;
    var x = regRowOf(hit.item);
    var n;
    if (x === null) {
      x = { item: hit.item, text: '1' };
      n = 1;
      reg.rows.push(x);
      if (v !== null) {
        if (v.empty.parentNode === v.listCard) v.listCard.removeChild(v.empty);
        regAppendRow(v, x);
      }
    } else {
      var c = stockParseCount(x.text, 'in');
      n = Math.min((c === null ? 0 : c) + 1, 999);
      x.text = String(n);
      if (v !== null && v.rows[x.item] !== undefined) {
        v.rows[x.item].input.value = x.text;
        regRowError(v, x);
      }
    }
    if (v !== null) {
      regUpdateHeading(v);
      regUpdateBar();
    }
    regStatus(x.item + T.regPlus + n + T.unitClose);
  }

  /** 確かめてくださいの項目を置く（同じ JAN は置き換える。最大20で古いものを消す）。 */
  function regSetCheck(jan, c) {
    c.jan = jan;
    for (var i = 0; i < reg.checks.length; i++) {
      if (reg.checks[i].jan === jan) {
        reg.checks[i] = c;
        return;
      }
    }
    reg.checks.push(c);
    if (reg.checks.length > STOCK_SCAN_CHECK_MAX) reg.checks.shift();
  }

  function regDropCheck(jan) {
    reg.checks = reg.checks.filter(function (c) { return c.jan !== jan; });
  }

  /** 確かめてくださいのカードを作り直す（項目がなければ外す）。 */
  function regShowChecks() {
    var v = reg.view;
    if (v === null) return;
    var card = v.checkCard;
    while (card.firstChild) card.removeChild(card.firstChild);
    if (reg.checks.length === 0) {
      if (card.parentNode === root) root.removeChild(card);
      return;
    }
    card.appendChild(el('h2', 'heading', T.regCheckHeading));
    reg.checks.forEach(function (c) { card.appendChild(regCheckEl(c)); });
    if (card.parentNode !== root) root.insertBefore(card, v.bar);
  }

  function regCheckEl(c) {
    var d = el('div');
    if (c.type === 'pending') {
      d.appendChild(el('p', 'note', T.janSending));
      return d;
    }
    if (c.type === 'pick') {
      d.appendChild(el('p', 'result', c.message));
      if (c.hits.length >= 1) {
        var choices = el('div', 'choices');
        c.hits.forEach(function (hit) {
          choices.appendChild(choiceButton(hitText(hit, 'one'), false, function () {
            regUseHit(c.jan, hit);
          }));
        });
        d.appendChild(choices);
      }
    } else {
      d.appendChild(el('p', 'status error', c.text));
    }
    d.appendChild(button(T.regRemove, 'reset', function () {
      regDropCheck(c.jan);
      regShowChecks();
    }));
    return d;
  }

  /** 品目を一覧に足す（一覧と違う種類なら確かめてくださいに出す）。足せたら true。 */
  function regUseHit(jan, hit) {
    if (reg.rows.length >= 1 && hit.kind !== reg.kind) {
      regSetCheck(jan, { type: 'error', text: T.regKindOpen + hit.kind + T.regKindMid + reg.kind + T.regKindTail + hit.item });
      regShowChecks();
      return false;
    }
    regDropCheck(jan);
    regAdd(hit);
    regShowChecks();
    return true;
  }

  /** 引いた結果（stockJan の応答と同じ形）を一覧か確かめてくださいに入れ、音を鳴らす（続けて読む画面が出ているときだけ）。 */
  function regApply(jan, r) {
    var good = false;
    if (r.ok && stockIsJanOk(r.data)) {
      var d = r.data;
      var listed = [];
      d.candidates.forEach(function (c) {
        var hit = findListed(c.kind, c.item);
        if (hit !== null) listed.push(hit);
      });
      if (d.status !== 'one' && d.status !== 'pick') {
        regSetCheck(jan, { type: 'error', text: d.message });
      } else if (listed.length === 0) {
        regSetCheck(jan, { type: 'error', text: T.janNotListed });
      } else if (d.status === 'one') {
        good = regUseHit(jan, listed[0]);
      } else {
        regSetCheck(jan, { type: 'pick', message: d.message, hits: listed.filter(function (hit) {
          return reg.rows.length === 0 || hit.kind === reg.kind;
        }) });
      }
    } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      regSetCheck(jan, { type: 'error', text: r.data.message });
    } else {
      regSetCheck(jan, { type: 'error', text: T.janFailed });
    }
    regShowChecks();
    // 照会の応答1つにつき1回だけ鳴らす（照会中に同じ JAN を何回数えても、同じ応答のオブジェクトが来る）
    if (reg.view !== null && reg.beeped !== r) {
      reg.beeped = r;
      beep(good);
    }
  }

  /**
   * 続けて読む画面で読めた JAN：60秒を延ばし、同じ JAN は最後に読めてから 1.5秒以上たったときだけ数える。
   * 表で引き、なければ照会する（照会中は確かめてくださいに照会中…）。
   */
  function regRead(s, jan) {
    if (s.timer !== null) clearTimeout(s.timer);
    s.timer = setTimeout(function () { scanTimeout(s); }, STOCK_SCAN_TIMEOUT_MS);
    var now = Date.now();
    var prev = reg.last[jan];
    reg.last[jan] = now;
    if (prev !== undefined && now - prev < STOCK_SCAN_SAME_MS) return;
    var gen = reg.gen;
    var how = lookupJan(jan, function (r) {
      if (gen === reg.gen) regApply(jan, r);
    }, function () {
      if (gen !== reg.gen) return;
      regSetCheck(jan, { type: 'pending' });
      regShowChecks();
    }, 'reg');
    if (how === 'wait') regStatus(T.janTablePreparing);
  }

  /** 記録への後の動きの画面。 */
  function renderRegMove() {
    clear(T.titleRecord);
    root.appendChild(el('p', 'note', T.kindPrefix + reg.kind));
    var card = el('div', 'card');
    card.appendChild(el('h2', 'heading', T.moveHeading));
    var choices = el('div', 'choices');
    STOCK_MOVES.forEach(function (m) {
      choices.appendChild(choiceButton(stockMoveLabel(m), reg.move === m, function () {
        if (reg.move === m) return;
        reg.move = m;
        renderRegMove();
      }));
    });
    card.appendChild(choices);
    if (reg.move !== '') card.appendChild(el('p', 'note', moveNote(reg.move)));
    root.appendChild(card);
    var bar = el('div', 'actions');
    var row = el('div', 'action-row');
    var go = button(T.toConfirm, 'send', function () {
      if (reg.move === '') return;
      renderEntriesConfirm(reg.kind, reg.move, reg.entries, renderRegMove, renderRegResult);
    });
    go.disabled = reg.move === '';
    row.appendChild(go);
    row.appendChild(button(T.back, 'reset', function () {
      renderRegister();
    }));
    bar.appendChild(row);
    root.appendChild(bar);
  }

  /** 続けて読むの結果（記録できたら一覧を消す）。 */
  function renderRegResult(r) {
    var ok = renderEntriesResult(r);
    var row1 = el('div', 'action-row result-actions');
    if (ok) {
      r.data.results.forEach(function (x) {
        var entry = kindEntry(r.data.kind, x.item);
        if (entry === null) return;
        entry.stock = x.stock;
        entry.order = x.order;
      });
      regReset();
      row1.appendChild(button(T.regAgain, 'again', function () {
        renderRegister();
      }));
    } else {
      row1.appendChild(button(T.regBackToList, 'again', function () {
        renderRegister();
      }));
    }
    resultRows(row1);
  }

  function startScan(s) {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      scanError(s, T.scanNoCamera);
      return;
    }
    loadScanLib(function (ok) {
      if (s.stopped) return;
      if (!ok) {
        scanError(s, T.scanLibFailed);
        return;
      }
      var p;
      try {
        p = navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
      } catch (err) {
        scanCameraError(s, err);
        return;
      }
      Promise.resolve(p).then(function (stream) {
        if (s.stopped) {
          stopTracks(stream);
          return;
        }
        s.stream = stream;
        s.video.srcObject = stream;
        scanIdle(s);
        s.timer = setTimeout(function () { scanTimeout(s); }, STOCK_SCAN_TIMEOUT_MS);
        var hints = new Map();
        hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13]);
        s.reader = new ZXing.BrowserMultiFormatReader(hints, STOCK_SCAN_BETWEEN_MS);
        var d = s.reader.decodeFromVideoElementContinuously(s.video, function (result) {
          onScanResult(s, result);
        });
        if (d && typeof d.then === 'function') {
          d.then(null, function (err) { scanCameraError(s, err); });
        }
      }).catch(function (err) {
        scanCameraError(s, err);
      });
    });
  }

  /** 読み取りの画面（説明・カメラの場所・状態の文・番号を入れる／やめる）。 */
  function renderScan() {
    if (scan.cur !== null) stopScan(scan.cur);
    clear(T.titleRecord);
    root.appendChild(el('p', 'note', T.scanNote));
    var area = el('div');
    var video = scanVideo('50vh');
    area.appendChild(video);
    root.appendChild(area);
    var status = el('p', 'status', T.scanPreparing);
    root.appendChild(status);
    var row = el('div', 'action-row');
    var s = { video: video, status: status, row: row, manual: null, cancel: null, stream: null, reader: null, timer: null, stopped: false };
    s.manual = button(T.scanManual, 'again', function () {
      stopScan(s);
      renderJanInput();
    });
    s.cancel = button(T.cancelNo, 'reset', function () {
      stopScan(s);
      backToOrigin();
    });
    row.appendChild(s.manual);
    row.appendChild(s.cancel);
    root.appendChild(row);
    scan.cur = s;
    startScan(s);
  }

  // ---- JAN コードの番号・照会の結果 ----

  /** 番号の画面。 */
  function renderJanInput() {
    clear(T.titleRecord);
    root.appendChild(el('p', 'note', T.janNote));
    var input = el('input', 'stock-jan');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('inputmode', 'numeric');
    input.pattern = '[0-9]*';
    input.autocomplete = 'off';
    input.maxLength = 13;
    input.setAttribute('aria-label', T.janLabel);
    input.style.width = '100%';
    input.style.height = '48px';
    input.style.fontSize = '18px';
    var errorArea = el('div');
    var row = el('div', 'action-row');
    var send = button(T.janSend, 'send', function () {
      var c = stockJanCheck(String(input.value));
      if (c.jan === null || state.sending) return;
      send.disabled = true;
      back.disabled = true;
      root.appendChild(el('p', 'status', T.janSending));
      sendJan(c.jan);
    });
    var back = button(T.back, 'reset', function () {
      if (state.sending) return;
      backToOrigin();
    });
    var update = function () {
      var c = stockJanCheck(String(input.value));
      while (errorArea.firstChild) errorArea.removeChild(errorArea.firstChild);
      if (c.error === 'digits') errorArea.appendChild(el('p', 'status error', T.janErrorDigits));
      else if (c.error === 'check') errorArea.appendChild(el('p', 'status error', T.janErrorCheck));
      send.disabled = c.jan === null;
    };
    input.addEventListener('input', update);
    root.appendChild(input);
    root.appendChild(errorArea);
    row.appendChild(send);
    row.appendChild(back);
    root.appendChild(row);
    update();
  }

  /**
   * JAN コードを引く（表で引き、なければ照会する。本文は1回だけ送る）。戻り値は lookupJan と同じ。
   * 続けて読む画面から来たときは、結果を一覧か確かめてくださいに入れて、続けて読む画面に戻る。
   * sound が真（まとめての画面のカメラで読んだとき）は、その品目の行へ移れるならよい音、ほかは注意の音を鳴らす。
   */
  function sendJan(jan, sound) {
    if (state.sending) return '';
    state.sending = true;
    var origin = scan.origin;
    return lookupJan(jan, function (r) {
      state.sending = false;
      if (origin === 'reg') {
        regApply(jan, r);
        renderRegister();
        return;
      }
      if (sound === true) beep(janGoesToRow(r));
      renderJanResult(r);
    }, null);
  }

  /** まとめての画面で、その結果がいまの種類の品目の行へ移るもの（one で一覧にある）なら true。 */
  function janGoesToRow(r) {
    if (!r.ok || !stockIsJanOk(r.data) || r.data.status !== 'one') return false;
    var hit = findListed(r.data.candidates[0].kind, r.data.candidates[0].item);
    return hit !== null && hit.kind === state.kind;
  }

  /** 結果の画面の「もう一度読む」と「戻る」。 */
  function janRow() {
    var row = el('div', 'action-row');
    var again = false;
    row.appendChild(button(T.scanAgain, 'again', function () {
      if (again) return;
      again = true;
      renderScan();
    }));
    row.appendChild(button(T.back, 'reset', backToOrigin));
    return row;
  }

  function renderJanMessage(className, text) {
    clear(T.titleRecord);
    root.appendChild(el('p', className, text));
    root.appendChild(janRow());
  }

  /** 照会で決まった品目を、開いた元の画面で選ぶ（message があれば探すカードに1回だけ出す）。 */
  function useJanItem(hit, message) {
    search.flash = message;
    if (scan.origin === 'batch') {
      renderBatch();
      focusBatchItem(hit.item);
    } else {
      selectItem(hit.kind, hit.group, hit.item);
    }
    search.flash = '';
  }

  /**
   * 選ぶ画面。読んである一覧にない候補は除く（何も残らなければ一覧にないの結果の画面）。
   * まとめてでは、一覧にあっていまの種類と違う候補は文で知らせ、残りをボタンにする。
   */
  function renderJanPick(d) {
    var shown = [];
    var others = [];
    d.candidates.forEach(function (c) {
      var hit = findListed(c.kind, c.item);
      if (hit === null) return;
      if (scan.origin === 'batch' && hit.kind !== state.kind) others.push(hit);
      else shown.push(hit);
    });
    if (shown.length === 0 && others.length === 0) {
      renderJanMessage('status error', T.janNotListed);
      return;
    }
    clear(T.titleRecord);
    root.appendChild(el('p', 'result', d.message));
    if (shown.length >= 1) {
      var card = el('div', 'card');
      card.appendChild(el('h2', 'heading', T.janPickHeading));
      var choices = el('div', 'choices');
      shown.forEach(function (hit) {
        choices.appendChild(choiceButton(hitText(hit, scan.origin), false, function () {
          useJanItem(hit, '');
        }));
      });
      card.appendChild(choices);
      root.appendChild(card);
    }
    if (others.length >= 1) {
      root.appendChild(el('p', 'note', T.janOtherKind + others.map(function (c) {
        return c.item + T.unitOpen + c.kind + T.unitClose;
      }).join(T.listSep)));
    }
    root.appendChild(janRow());
  }

  function renderJanResult(r) {
    if (r.ok && stockIsJanOk(r.data)) {
      var d = r.data;
      if (d.status === 'one') {
        var hit = findListed(d.candidates[0].kind, d.candidates[0].item);
        if (hit === null) renderJanMessage('status error', T.janNotListed);
        else if (scan.origin === 'batch' && hit.kind !== state.kind) renderJanPick(d);
        else useJanItem(hit, d.message);
      } else if (d.status === 'pick') {
        renderJanPick(d);
      } else {
        renderJanMessage('result', d.message);
      }
    } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      renderJanMessage('result', r.data.message);
    } else {
      renderJanMessage('status error', T.janFailed);
    }
  }

  // ---- 在庫を見る ----

  function openList() {
    loadList(T.titleList, renderList);
  }

  function renderList(data) {
    clear(T.titleList);
    root.appendChild(el('p', 'note', data.asOf + T.asOfTail));
    var orders = 0;
    var ordered = 0;
    data.kinds.forEach(function (k) {
      k.groups.forEach(function (g) {
        // T76 発注済みの品目は要発注の数に入れず、発注済みの数に（要発注でなくても発注済みなら数える）
        g.items.forEach(function (e) {
          if (stockOrderedLabel(e) !== '') ordered++;
          else if (e.order) orders++;
        });
      });
    });
    if (orders >= 1) root.appendChild(el('p', 'status error', T.orderCountHead + orders + T.orderCountTail));
    else root.appendChild(el('p', 'note', T.orderCountHead + T.orderCountNone));
    if (ordered >= 1) root.appendChild(el('p', 'note stock-ordered-count', T.orderedCountHead + ordered + T.orderCountTail));
    // T75 要発注の行の下の説明の一言（T61 目安・T66 発注・T69 上限のない品目の発注）は出さない（品目の行の「目安 n」「発注 n」はそのまま）
    lv = { data: data, text: '', order: false, kinds: Object.create(null), groups: Object.create(null), band: null, kindSelect: null, showSelect: null,
      body: [], anchor: null, fkey: '', fkinds: Object.create(null), fgroups: Object.create(null) };
    lv.wide = stockIsWide();
    // T70 種類が2つ以上なら、種類を1つ選び、選んだ種類だけを出す
    // T73 選ぶのは帯の中の「種類」のセレクトボックス（「種類」の枠のカードはなくした）
    lv.pick = null;
    if (data.kinds.length >= 2) {
      var names = data.kinds.map(function (k) { return k.kind; });
      lv.pick = names.indexOf(listKindPick) >= 0 ? listKindPick
        : names.indexOf(state.kind) >= 0 ? state.kind : names[0];
      listKindPick = lv.pick;
      lv.kinds[lv.pick] = true;
    }
    root.appendChild(listBand());
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.openRecord, 'again', function () {
      useListBatch(data);
    }));
    row.appendChild(button(T.openHistory, 'again', openHistory));
    row.appendChild(closeButton());
    root.appendChild(row);
    lv.anchor = row;
    renderListBody();
  }

  /**
   * T73 帯の中のセレクトボックス（見出しの小さな字と、白い角丸の枠の中の select・右に ∨）。
   * options は [{ value, text }]。選び直すと（change）onChange(value)。返すのは { field, select }。
   */
  function bandSelect(label, options, value, onChange) {
    var field = el('label', 'stock-select-field');
    field.appendChild(el('span', 'stock-select-label', label));
    var box = el('span', 'stock-select-box');
    var select = el('select', 'stock-select');
    options.forEach(function (o) {
      var op = el('option', '', o.text);
      op.value = o.value;
      if (o.value === value) op.selected = true;
      select.appendChild(op);
    });
    select.value = value;
    select.addEventListener('change', function () {
      onChange(String(select.value));
    });
    box.appendChild(select);
    var chev = el('span', 'stock-select-chev');
    chev.setAttribute('aria-hidden', 'true');
    box.appendChild(chev);
    field.appendChild(box);
    return { field: field, select: select };
  }

  /** T70 種類を選び直す（T73 種類のセレクトボックスの change から）。選んだ種類だけを出す。 */
  function setListKind(name) {
    if (lv.pick === name) return;
    var ok = lv.data.kinds.some(function (k) { return k.kind === name; });
    if (!ok) return;
    lv.pick = name;
    listKindPick = name;
    lv.kinds[name] = true;
    if (lv.kindSelect !== null && lv.kindSelect.value !== name) lv.kindSelect.value = name;
    renderListBody();
  }

  /**
   * 在庫を見るの上の帯（探す欄と、その下の1行に 種類・表示 のセレクトボックス）。帯ごと上に貼り付く。
   * T73 種類が2つ以上なら左に「種類」、右に「表示」（すべて／要発注だけ）を半分ずつ。種類が1つなら「表示」だけを幅いっぱいに。
   * 探す欄は帯の最初の子のまま（注文書から戻るときに文字を戻す）。
   */
  function listBand() {
    var b = stickyBand('list');
    lv.band = b;
    b.appendChild(bandSearch('', function (v) {
      lv.text = v;
      renderListBody();
    }));
    var r = el('div', 'stock-selects');
    lv.kindSelect = null;
    if (lv.pick !== null) {
      var ks = bandSelect(T.kindHeading, lv.data.kinds.map(function (k) { return { value: k.kind, text: k.kind }; }), lv.pick, setListKind);
      lv.kindSelect = ks.select;
      r.appendChild(ks.field);
    } else {
      r.className = 'stock-selects single';
    }
    var ss = bandSelect(T.listShowLabel, [{ value: 'all', text: T.filterAll }, { value: 'order', text: T.filterOrder }], 'all', function (v) {
      setListOrder(v === 'order');
    });
    lv.showSelect = ss.select;
    r.appendChild(ss.field);
    b.appendChild(r);
    return b;
  }

  function setListOrder(on) {
    if (lv.order === on) return;
    lv.order = on;
    var v = on ? 'order' : 'all';
    if (lv.showSelect !== null && lv.showSelect.value !== v) lv.showSelect.value = v;
    renderListBody();
  }

  function listGroupKey(kind, label) {
    return JSON.stringify([kind, label]);
  }

  /**
   * 在庫を見るの帯の下の本文（種類の枠）だけを作り直す。探している間・要発注だけの間は、残った枠を絞った中の開け閉めで出す
   * （絞り方（要発注だけか・探す文字のキー）が前と違えば全部開いた形に戻す）。
   */
  function renderListBody() {
    lv.body.forEach(function (x) { if (x.parentNode === root) root.removeChild(x); });
    lv.body = [];
    var hasKey = stockSearchKey(lv.text) !== '';
    var locked = hasKey || lv.order;
    var fkey = locked ? JSON.stringify([lv.order, stockSearchKey(lv.text)]) : '';
    if (fkey !== lv.fkey) {
      lv.fkey = fkey;
      lv.fkinds = Object.create(null);
      lv.fgroups = Object.create(null);
    }
    var kinds = stockFilterKinds(lv.data.kinds, lv.text, lv.order);
    // T70 種類を選んでいるときは、その種類だけ。当てはまる品目がほかの種類にだけあるときは、その種類の名前を一言で
    var others = [];
    if (lv.pick !== null) {
      others = kinds.filter(function (k) { return k.kind !== lv.pick; }).map(function (k) { return k.kind; });
      kinds = kinds.filter(function (k) { return k.kind === lv.pick; });
    }
    var add = function (x) {
      root.insertBefore(x, lv.anchor);
      lv.body.push(x);
    };
    if (locked && kinds.length === 0) add(el('p', 'note', hasKey ? T.searchNone : T.orderOnlyNone));
    if (locked && kinds.length === 0 && others.length >= 1) add(el('p', 'note', T.listOtherKinds + others.join('・')));
    kinds.forEach(function (k) { add(listKindCard(k, locked)); });
  }

  function orderCount(items) {
    // T76 発注済みの品目は数えない
    return items.filter(function (e) { return stockNeedsOrder(e); }).length;
  }

  /** 要発注あり（n品目）の行（n が0なら null）。 */
  function orderSomeEl(n) {
    return n >= 1 ? el('p', 'status error', T.orderSomeHead + n + T.orderSomeTail) : null;
  }

  /**
   * T76 種類の棚卸の行のかたまり（stockDoneLines。前回の棚卸：12/12 名前 ／ 今月の棚卸：まだ）。
   * 在庫を確認の種類の上と、出庫・入庫・棚卸する（棚卸）の完了ボタンの上で使う。「まだ」はだいだい色の太字。
   */
  function doneLinesEl(kind) {
    var box = el('div', 'stock-done-lines');
    box.style.padding = '8px 16px';
    box.style.borderBottom = '1px solid #d9ded6';
    stockDoneLines(kind).forEach(function (x) {
      var p = el('p', x.todo ? 'stock-done-todo' : 'stock-done-last', x.text);
      p.style.margin = '0';
      p.style.fontSize = '15px';
      p.style.lineHeight = '1.5';
      p.style.color = x.todo ? '#b35c00' : '#4a524a';
      if (x.todo) p.style.fontWeight = 'bold';
      box.appendChild(p);
    });
    return box;
  }

  /**
   * 在庫を見るの種類のかたまり。k は絞った写し。
   * T73 種類の開け閉め（▼ 農薬 の見出しのボタン）はなくし、いつも開いた形（注文書を作るの行と区分の見出し）で出す。
   * 種類の名前は、種類の枠（T70。種類が2つ以上）がないときだけ見出しの字（ボタンではない）で出す。
   * かたまりは角丸の枠の箱にせず、画面の幅いっぱいの白い一覧（行の間は細い線）にする（駅を選ぶ画面の形）。
   */
  function listKindCard(k, locked) {
    var count = 0;
    k.groups.forEach(function (g) { count += g.items.length; });
    if (!k.ready || count === 0) {
      var card = el('div', 'card');
      card.appendChild(el('h2', 'heading', k.kind));
      if (!k.ready) card.appendChild(el('p', 'status error', T.kindNotReady));
      else card.appendChild(el('p', 'note', T.kindEmpty));
      return card;
    }
    var box = el('div', 'stock-list');
    if (lv.pick === null) box.appendChild(el('h2', 'stock-list-kind', k.kind));
    // T76 種類の上に、前回の棚卸（棚卸完了の記録）と、今月まだなら「今月の棚卸：まだ」（絞る前のデータで）
    box.appendChild(doneLinesEl(lv.data.kinds.filter(function (x) { return x.kind === k.kind; })[0] || k));
    // T67 要発注の品目がある種類は「注文書を作る」の行
    var ob = orderFormButtonRow(k.kind);
    if (ob !== null) {
      ob.style.margin = '0';
      ob.style.padding = '8px 16px';
      ob.style.borderTop = 'none';
      ob.style.borderBottom = '1px solid #d9ded6';
      box.appendChild(ob);
    }
    k.groups.forEach(function (g) { box.appendChild(listGroupBox(k, g, locked)); });
    return box;
  }

  /** T73 区分の見出しの文字の色（開いているときはなえログの緑）と、右の山形の向き（閉じている ∨・開いている ∧）と aria-expanded。 */
  function setGroupFold(b, open) {
    b.className = 'stock-fold' + (open ? ' open' : '');
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /**
   * 在庫を見るの区分のかたまり（見出しは開け閉め。閉じているときは要発注あり（n品目））。
   * T73 見出しは幅いっぱいの行（左に区分の名前の太字、右に細い山形。角丸の枠の箱にしない）。品目は1行ずつ（左に品目名、右に残りの札）。
   * locked の間は絞った中の開け閉め（lv.fgroups）を使い、lv.groups は変えない。
   */
  function listGroupBox(k, g, locked) {
    var box = el('div', 'stock-group');
    var wide = lv.wide === true;
    if (wide) {
      box.style.display = 'grid';
      box.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      box.style.columnGap = '24px';
    }
    var key = listGroupKey(k.kind, g.label);
    var fill = function (open) {
      while (b.nextSibling) box.removeChild(b.nextSibling);
      if (!open) {
        var s = orderSomeEl(orderCount(g.items));
        if (s !== null) {
          s.className = 'status error stock-group-some';
          if (wide) s.style.gridColumn = '1 / -1';
          box.appendChild(s);
        }
        return;
      }
      g.items.forEach(function (e) {
        // T76 発注済みの品目は、数がマイナスのときだけ赤
        var warn = stockNeedsOrder(e) || (e.stock !== null && e.stock < 0);
        box.appendChild(itemRow(e, k.unit, warn, true));
      });
    };
    var first = locked ? lv.fgroups[key] !== true : lv.groups[key] === true;
    var b = button('', 'stock-fold', function () {
      var open;
      if (locked) {
        open = lv.fgroups[key] === true;
        if (open) delete lv.fgroups[key];
        else lv.fgroups[key] = true;
      } else {
        open = lv.groups[key] !== true;
        if (open) lv.groups[key] = true;
        else delete lv.groups[key];
      }
      setGroupFold(b, open);
      fill(open);
      if (!open) keepBelowBand(b, lv.band);
    });
    b.appendChild(el('span', 'stock-fold-name', g.label));
    var chev = el('span', 'stock-chev');
    chev.setAttribute('aria-hidden', 'true');
    b.appendChild(chev);
    setGroupFold(b, first);
    if (wide) b.style.gridColumn = '1 / -1';
    box.appendChild(b);
    fill(first);
    return box;
  }

  // ---- T67 注文書 ----

  /**
   * 注文書の画面（種類・単位・行（品目・数量の欄の文字・チェック）・載る品目・見本の要素・下の帯・文・戻る先の在庫を見るの状態・style 要素）。
   * openOrderForm のたびに作り直し、戻るで捨てる。サーバーには何も送らない（在庫を見るのデータだけを使う）。
   */
  var ov = null;
  /** T69 見本を幅に合わせる resize の受け口を足したか（1回だけ足す）。 */
  var orderFitBound = false;

  /**
   * 種類の枠の「注文書を作る」の行。在庫を見るのデータ（絞る前）で、その種類に要発注の品目がなければ null。
   * T69 iOS の一覧の行の形（左に「注文書を作る」、右に灰色の「要発注 n品目」と ›。上と下に細い線）。押すと注文書の画面へ。
   * 注文書の画面の style 要素はこの画面にはないので、形は要素の style に書く。
   */
  function orderFormButtonRow(kindName) {
    var kind = null;
    lv.data.kinds.forEach(function (x) { if (x.kind === kindName && kind === null) kind = x; });
    if (kind === null || !kind.ready) return null;
    var rows = stockOrderRows(kind);
    if (rows.length === 0) return null;
    // T76 右の数は発注済みでない要発注の品目の数。全部発注済みなら「発注済み n品目」
    var n = rows.filter(function (r) { return r.ordered === undefined; }).length;
    var b = button('', 'stock-order-open', function () { openOrderForm(kind); });
    b.style.display = 'flex';
    b.style.alignItems = 'center';
    b.style.justifyContent = 'space-between';
    b.style.gap = '8px';
    b.style.width = '100%';
    b.style.minHeight = '48px';
    b.style.margin = '8px 0';
    b.style.padding = '8px 4px';
    b.style.background = 'transparent';
    b.style.border = 'none';
    b.style.borderTop = '0.5px solid rgba(60,60,67,0.29)';
    b.style.borderBottom = '0.5px solid rgba(60,60,67,0.29)';
    b.style.borderRadius = '0';
    b.style.textAlign = 'left';
    var label = el('span', '', T.orderFormOpen);
    label.style.fontSize = '17px';
    label.style.fontWeight = '600';
    label.style.color = '#2f6b3a';
    var right = el('span');
    right.style.display = 'flex';
    right.style.alignItems = 'center';
    right.style.gap = '10px';
    right.style.flex = '0 0 auto';
    right.style.whiteSpace = 'nowrap';
    var count = el('span', '', n >= 1 ? T.orderFormOpenCountHead + n + T.orderCountTail : T.orderFormOrderedOpenHead + rows.length + T.orderCountTail);
    count.style.fontSize = '15px';
    count.style.color = '#8a8a8e';
    right.appendChild(count);
    right.appendChild(chevronEl());
    b.appendChild(label);
    b.appendChild(right);
    if (!lv.orderButtons) lv.orderButtons = Object.create(null);
    lv.orderButtons[kindName] = b;
    return b;
  }

  /** T69 一覧の行の右の ›（線で描く。字の形が端末で変わらないように）。 */
  function chevronEl() {
    var c = el('span');
    c.setAttribute('aria-hidden', 'true');
    c.style.display = 'inline-block';
    c.style.width = '9px';
    c.style.height = '9px';
    c.style.borderTop = '2.5px solid #c4c4c7';
    c.style.borderRight = '2.5px solid #c4c4c7';
    c.style.transform = 'rotate(45deg)';
    c.style.margin = '0 6px 0 0';
    return c;
  }

  /**
   * 注文書の画面を開く。数量の始めは発注の数（T69 在庫上限数がなければ目安を1つ上回る数。stockOrderRows）。数量が 1〜9999 の行だけ、始めからチェックする。
   * T69 画面の形（STOCK_ORDER_SCREEN_CSS）と印刷の形（STOCK_ORDER_FORM_CSS）を、1つの style 要素で head に足す（戻るで外す）。
   */
  function openOrderForm(kind) {
    // T75 src は種類のデータ（品目を足すで探す）。足した品目は ov.rows に足す（戻ると捨てる。数の手直しと同じく覚えない）
    ov = { kind: kind.kind, unit: kind.unit, back: lv, picked: [], sheet: null, count: null, bar: null, msg: null, pre: null, style: null, foot: null,
      src: kind, group: null, codeNote: null, addHead: null, addText: '' };
    // T76 発注済みの品目は、始めからチェックを外す（二重に頼まないため）
    ov.rows = stockOrderRows(kind).map(function (r) {
      return { item: r.item, text: r.text, start: r.text, by: r.by, code: r.code, ordered: r.ordered || '', checked: stockOrderQty(r.text) !== null && r.ordered === undefined };
    });
    try {
      var s = el('style');
      s.textContent = STOCK_ORDER_SCREEN_CSS + '\n' + STOCK_ORDER_FORM_CSS;
      document.head.appendChild(s);
      ov.style = s;
    } catch (err) {
      // 形が付かなくても中身は出す
    }
    renderOrderScreen();
  }

  /**
   * T69 注文書の画面（iOS の形）。上から ナビゲーションバー（‹ 前の画面・注文書・道しるべ）、注文する品目（n）のかたまりと下の一言、
   * 注文書のプレビュー（見本。#app の直下）と印刷の一言、下のツールバー（結果の文・文をコピー・印刷する）。
   * 戻るはナビゲーションバーにだけ置く。なえログの中（枠の中）でもナビゲーションバーは出す（clear の h1 は出さない）。
   */
  function renderOrderScreen() {
    clear(T.titleOrderForm, true);
    var inFrame = stockInFrame();
    var nav = el('div', 'of-nav');
    var bar = el('div', 'of-nav-bar');
    var back = button('', 'of-back', backFromOrderForm);
    var chev = el('span', 'of-chev');
    chev.setAttribute('aria-hidden', 'true');
    back.appendChild(chev);
    back.appendChild(el('span', '', inFrame ? T.orderFormBackInFrame : T.titleList));
    bar.appendChild(back);
    bar.appendChild(el('h1', 'of-nav-title', T.titleOrderForm));
    bar.appendChild(el('span'));
    nav.appendChild(bar);
    nav.appendChild(el('p', 'of-crumb', (inFrame ? T.orderFormCrumbInFrame : [T.titleList]).concat([ov.kind]).join(T.orderFormCrumbSep)));
    root.appendChild(nav);
    // 注文する品目（n）
    ov.count = el('p', 'of-sec-head');
    root.appendChild(ov.count);
    var group = el('div', 'of-group');
    ov.rows.forEach(function (r) { group.appendChild(orderFormLine(r)); });
    root.appendChild(group);
    ov.group = group;
    var fallback = ov.rows.some(function (r) { return r.by === 'threshold'; });
    root.appendChild(el('p', 'of-sec-foot', fallback ? T.orderFormFooterFallback : T.orderFormFooterCap));
    // T69 注文コードのある品目があるときだけ、モノタロウでの入れ方の一言（モノタロウの URL は書かない）
    ov.withCode = ov.rows.some(function (r) { return r.code !== ''; });
    if (ov.withCode) {
      ov.codeNote = el('p', 'of-sec-foot', T.orderFormCodeNote);
      root.appendChild(ov.codeNote);
    }
    // T75 品目を足す（要発注でない品目も、その種類の中から名前の一部で探して足す）
    orderAddSection();
    // 注文書のプレビュー（見本は updateOrderSheet が ov.foot の前に入れる）
    root.appendChild(el('p', 'of-sec-head', T.orderFormPreviewSection));
    ov.foot = el('p', 'of-sec-foot', T.orderFormPrintHint);
    root.appendChild(ov.foot);
    root.appendChild(el('div', 'of-spacer'));
    // 下のツールバー（結果の文・コピーできなかったときの文・文をコピー・印刷する）
    var tb = el('div', 'of-toolbar');
    ov.bar = tb;
    ov.msg = el('p', 'of-msg note');
    ov.msg.style.display = 'none';
    tb.appendChild(ov.msg);
    ov.pre = el('pre', 'of-pre');
    ov.pre.style.display = 'none';
    tb.appendChild(ov.pre);
    var row = el('div', 'of-tb-row');
    row.appendChild(button(T.orderFormCopy, 'of-btn of-secondary', copyOrderForm));
    row.appendChild(button(T.orderFormPrint, 'of-btn of-primary', printOrderForm));
    tb.appendChild(row);
    // T76 発注した（チェックした品目に「発注」の記録を残す。押すと確かめの画面へ）
    var row2 = el('div', 'of-tb-row of-tb-row2');
    row2.appendChild(button(T.orderFormOrdered, 'of-btn of-ordered stock-order-ordered', renderOrderedConfirm));
    tb.appendChild(row2);
    root.appendChild(tb);
    root.insertBefore(el('p', 'of-sec-foot of-ordered-note', T.orderFormOrderedNote), ov.foot.nextSibling);
    updateOrderSheet();
    if (!orderFitBound) {
      orderFitBound = true;
      try {
        if (typeof window.addEventListener === 'function') window.addEventListener('resize', fitOrderSheet);
      } catch (err) {
        // 合わせられなくても続ける
      }
    }
  }

  /**
   * 注文書の画面の品目の行（T69 iOS の形）。左は丸いチェックと品目名（行の左側を押すとチェックが変わる。キーボードを出さない button）、
   * 右は数量（数の欄。押すと直接入れられる）・単位・stepper（− ＋。button なのでキーボードを出さない）。
   * はじめの数を目安から出した行は、品目名の下に小さく「上限なし：目安を1つ上回る数」（数をはじめの数から変えると消す）。
   * 数量が正しくないときは行の下に文。
   */
  function orderFormLine(r) {
    var line = el('div', 'of-item');
    var main = el('div', 'of-item-main');
    // チェック（role=checkbox の button。キーボードを出さない）
    var check = button('', 'of-check stock-order-check', function () {
      r.checked = !r.checked;
      check.setAttribute('aria-checked', r.checked ? 'true' : 'false');
      updateOrderSheet();
    });
    check.setAttribute('role', 'checkbox');
    check.setAttribute('aria-checked', r.checked ? 'true' : 'false');
    check.setAttribute('aria-label', r.item + T.orderFormCheckLabelTail);
    var circle = el('span', 'of-circle');
    circle.setAttribute('aria-hidden', 'true');
    check.appendChild(circle);
    var text = el('span', 'of-text');
    text.appendChild(el('span', 'of-name', r.item));
    // T69 注文コードがあれば品目名の下に小さく
    if (r.code !== '') text.appendChild(el('span', 'of-sub of-code', T.orderFormCodeHead + r.code));
    var sub = null;
    if (r.by === 'threshold') {
      sub = el('span', 'of-sub', T.orderFormFallbackRow);
      text.appendChild(sub);
    }
    // T75 足した品目は、品目名の下に小さく「足した品目・残 9本」（数を変えても消さない）
    if (r.by === 'added') text.appendChild(el('span', 'of-sub of-added', orderAddedSub(r)));
    // T76 発注済みの品目は、品目名の下に小さく「発注済み（12/12）」
    if (typeof r.ordered === 'string' && r.ordered !== '') text.appendChild(el('span', 'of-sub of-ordered-sub', T.orderedHead + r.ordered + T.orderedTail));
    check.appendChild(text);
    // 数量の欄（キーボードを出す要素。数の入力欄と同じ数字のキーボード。数は stepper で変えるのが主で、欄を押すと直接入れられる）
    var qty = el('div', 'of-qty');
    var input = el('input', 'stock-order-qty of-num');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('inputmode', 'numeric');
    input.pattern = '[0-9]*';
    input.autocomplete = 'off';
    input.maxLength = 4;
    input.setAttribute('aria-label', r.item + T.orderFormQtyLabelTail);
    input.value = r.text;
    var unit = el('span', 'of-unit', ov.unit);
    // stepper（− ＋。button なのでキーボードを出さない。1〜9999）
    var stepper = el('div', 'of-stepper');
    var minus = button(T.orderFormMinus, 'of-step stock-order-minus', function () { setText(stockOrderStep(r.text, -1)); });
    minus.setAttribute('aria-label', r.item + T.orderFormMinusLabelTail);
    var plus = button(T.orderFormPlus, 'of-step stock-order-plus', function () { setText(stockOrderStep(r.text, 1)); });
    plus.setAttribute('aria-label', r.item + T.orderFormPlusLabelTail);
    var sep = el('span', 'of-step-sep');
    sep.setAttribute('aria-hidden', 'true');
    stepper.appendChild(minus);
    stepper.appendChild(sep);
    stepper.appendChild(plus);
    qty.appendChild(input);
    qty.appendChild(unit);
    qty.appendChild(stepper);
    main.appendChild(check);
    main.appendChild(qty);
    var errorArea = el('div');
    var refresh = function () {
      var n = stockOrderQty(r.text);
      minus.disabled = n !== null && n <= 1;
      plus.disabled = n !== null && n >= 9999;
      if (sub !== null) sub.style.display = r.text === r.start ? '' : 'none';
      orderLineError(errorArea, r);
    };
    /** 数量の文字を変える（欄・stepper のどちらからも）。空・正しくない数から正しい数にしたときは、チェックを付ける（外したチェックは、正しい数のまま直しても付け直さない）。 */
    var setText = function (v) {
      var was = stockOrderQty(r.text) !== null;
      r.text = String(v);
      if (input.value !== r.text) input.value = r.text;
      if (!was && stockOrderQty(r.text) !== null && !r.checked) {
        r.checked = true;
        check.setAttribute('aria-checked', 'true');
      }
      refresh();
      updateOrderSheet();
    };
    input.addEventListener('input', function () { setText(input.value); });
    line.appendChild(main);
    line.appendChild(errorArea);
    refresh();
    return line;
  }

  /** T75 足した品目の行の小さな字（足した品目・残 n単位。残りの数がなければ「足した品目」だけ）。 */
  function orderAddedSub(r) {
    return typeof r.stock === 'number' ? T.orderFormAddedRow + T.orderFormAddedSep + T.orderFormAddStockHead + r.stock + ov.unit : T.orderFormAddedRow;
  }

  /**
   * T75 注文書の画面の「品目を足す」のかたまり（見出し・探す欄・結果・下の一言）。注文する品目のかたまりの下、プレビューの上に置く。
   * 探すのはこの種類の品目のうち、注文書にまだない品目だけ（stockOrderAddHits）。押すとその品目を注文する品目の最後の行に足す
   * （チェック済み・数 1）。足した行は今の行と同じく − ＋ で直せ、チェックを外せる。
   */
  function orderAddSection() {
    ov.addHead = el('p', 'of-sec-head', T.orderFormAddSection);
    root.appendChild(ov.addHead);
    var box = el('div', 'of-group of-add');
    var input = el('input', 'of-add-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.maxLength = 30;
    input.setAttribute('placeholder', T.orderFormAddPlaceholder);
    input.setAttribute('aria-label', T.orderFormAddLabel);
    input.value = ov.addText;
    var area = el('div', 'of-add-hits');
    input.addEventListener('input', function () {
      ov.addText = String(input.value);
      renderOrderAddHits(area, input);
    });
    box.appendChild(input);
    box.appendChild(area);
    root.appendChild(box);
    root.appendChild(el('p', 'of-sec-foot', T.orderFormAddNote));
    renderOrderAddHits(area, input);
  }

  /** T75 品目を足すの結果の場所だけを作り直す（探す字が空なら何も出さない）。 */
  function renderOrderAddHits(area, input) {
    while (area.firstChild) area.removeChild(area.firstChild);
    if (stockSearchKey(ov.addText) === '') return;
    var r = stockOrderAddHits(ov.src, ov.addText, ov.rows.map(function (x) { return x.item; }), STOCK_ORDER_ADD_MAX);
    if (r.hits.length === 0) {
      area.appendChild(el('p', 'of-add-none', T.orderFormAddNone));
      return;
    }
    r.hits.forEach(function (hit) {
      var b = button('', 'of-add-hit stock-order-add-hit', function () {
        addOrderRow(hit);
        ov.addText = '';
        input.value = '';
        renderOrderAddHits(area, input);
      });
      b.setAttribute('aria-label', hit.item + T.orderFormAddHitLabelTail);
      var text = el('span', 'of-text');
      text.appendChild(el('span', 'of-name', hit.item));
      if (typeof hit.stock === 'number') text.appendChild(el('span', 'of-sub', T.orderFormAddStockHead + hit.stock + ov.unit));
      b.appendChild(text);
      var plus = el('span', 'of-add-plus', T.orderFormPlus);
      plus.setAttribute('aria-hidden', 'true');
      b.appendChild(plus);
      area.appendChild(b);
    });
    if (r.more >= 1) area.appendChild(el('p', 'of-add-none', T.searchMoreHead + r.more + T.searchMoreTail));
  }

  /** T75 品目を注文する品目の最後の行に足す（チェック済み・数 1）。注文コードのある品目を初めて足したら、注文コードの列とモノタロウの一言も出す。 */
  function addOrderRow(hit) {
    var a = stockOrderAddRow(hit);
    var r = { item: a.item, text: a.text, start: a.text, by: a.by, code: a.code, stock: a.stock, checked: true };
    ov.rows.push(r);
    ov.group.appendChild(orderFormLine(r));
    if (r.code !== '' && !ov.withCode) {
      ov.withCode = true;
      ov.codeNote = el('p', 'of-sec-foot', T.orderFormCodeNote);
      root.insertBefore(ov.codeNote, ov.addHead);
    }
    updateOrderSheet();
  }

  /** 数量の欄が空でなく 1〜9999 の整数でないときだけ、行の下に文（その行は注文書に載らない）。 */
  function orderLineError(area, r) {
    while (area.firstChild) area.removeChild(area.firstChild);
    if (String(r.text).trim() !== '' && stockOrderQty(r.text) === null) area.appendChild(el('p', 'status error of-err', T.orderFormQtyError));
  }

  /**
   * 載る品目（チェックして数量の正しい行）を数え直し、注文書の見本を作り直す（見本は #app の直下。印刷はこれだけを出す）。
   * T69 数は「注文する品目（n）」の見出しに出す。見本は画面の幅に合わせて縮める（fitOrderSheet）。
   */
  function updateOrderSheet() {
    ov.picked = [];
    ov.rows.forEach(function (r) {
      var q = stockOrderQty(r.text);
      if (r.checked && q !== null) ov.picked.push(r.code !== '' ? { item: r.item, qty: q, code: r.code } : { item: r.item, qty: q });
    });
    ov.count.textContent = T.orderFormItemsSection + ov.picked.length + T.orderFormSectionClose;
    var sheet = renderOrderForm(stockOrderFormSpec(ov.picked, ov.unit, Date.now(), ov.withCode));
    root.insertBefore(sheet, ov.sheet !== null ? ov.sheet : ov.foot);
    if (ov.sheet !== null) root.removeChild(ov.sheet);
    ov.sheet = sheet;
    fitOrderSheet();
  }

  /** T69 見本（A4 の幅 210mm＝794px）を、画面の幅（左右 16px を空ける）に合わせて縮める（style の zoom。印刷では 1 に戻す）。幅が分からないときは何もしない。 */
  function fitOrderSheet() {
    try {
      if (ov === null || ov.sheet === null) return;
      var w = root.clientWidth;
      if (typeof w !== 'number' || !(w > 0)) return;
      var z = Math.min(1, Math.max(0.2, (w - 32) / 794));
      ov.sheet.style.zoom = String(Math.round(z * 1000) / 1000);
    } catch (err) {
      // 縮められなくても続ける
    }
  }

  /**
   * 注文書の形（仮のひな形）。本物のひな形が届いたら、STOCK_ORDER_FORM・STOCK_ORDER_FORM_CSS・stockOrderFormSpec と一緒にここを入れ替える。
   * spec は stockOrderFormSpec の結果。品目名などのデータはすべて textContent で入れる。
   */
  function renderOrderForm(spec) {
    var sheet = el('div', 'stock-order-sheet' + (spec.density !== '' ? ' ' + spec.density : ''));
    sheet.appendChild(el('h2', 'of-title', spec.title));
    sheet.appendChild(el('p', 'of-issued', spec.issued));
    var to = el('div');
    to.appendChild(el('span', 'of-to', spec.to));
    sheet.appendChild(to);
    var from = el('div', 'of-from');
    from.appendChild(el('p', '', spec.from));
    spec.blanks.forEach(function (b) { from.appendChild(el('p', '', b)); });
    sheet.appendChild(from);
    sheet.appendChild(el('p', 'of-lead', spec.lead));
    var table = el('table');
    var cols = el('colgroup');
    // T69 注文コードの列があるときは、その列の幅
    var widths = spec.columns.length === STOCK_ORDER_FORM.codeColWidths.length ? STOCK_ORDER_FORM.codeColWidths : STOCK_ORDER_FORM.colWidths;
    widths.forEach(function (w) {
      var c = el('col');
      c.style.width = w;
      cols.appendChild(c);
    });
    table.appendChild(cols);
    var thead = el('thead');
    var hr = el('tr');
    spec.columns.forEach(function (c) { hr.appendChild(el('th', '', c)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    spec.rows.forEach(function (x) {
      var tr = el('tr');
      tr.appendChild(el('td', 'of-c', x.no));
      if (typeof x.code === 'string') tr.appendChild(el('td', 'of-c', x.code));
      tr.appendChild(el('td', '', x.name));
      tr.appendChild(el('td', 'of-r', x.qty));
      tr.appendChild(el('td', 'of-c', x.unit));
      tr.appendChild(el('td', '', x.note));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    sheet.appendChild(table);
    sheet.appendChild(el('p', 'of-end', spec.end));
    return sheet;
  }

  /** 帯の上の文（error なら赤い太字）。pre は コピーできなかったときに出す文（空なら隠す）。 */
  function setOrderMessage(text, error, pre) {
    ov.msg.textContent = text;
    ov.msg.className = error ? 'of-msg status error' : 'of-msg note';
    ov.msg.style.display = text === '' ? 'none' : '';
    ov.pre.textContent = pre || '';
    ov.pre.style.display = pre ? '' : 'none';
  }

  /** 印刷する（window.print）。LINE の中の窓などで print がない・失敗したときは文を出す。 */
  function printOrderForm() {
    var ok = false;
    try {
      if (typeof window.print === 'function') {
        window.print();
        ok = true;
      }
    } catch (err) {
      ok = false;
    }
    setOrderMessage(ok ? '' : T.orderFormPrintFailed, !ok);
  }

  /** 文をコピー（navigator.clipboard。なければ・失敗したら readonly の textarea と execCommand。それもだめなら文を出して長押しで選んでもらう）。 */
  function copyOrderForm() {
    if (ov.picked.length === 0) {
      setOrderMessage(T.orderFormNone, true);
      return;
    }
    var cur = ov;
    var text = stockOrderText(ov.picked, ov.unit);
    var done = function (ok) {
      if (ov !== cur) return;
      if (ok) setOrderMessage(T.orderFormCopied, false);
      else setOrderMessage(T.orderFormCopyFailed, true, text);
    };
    var fallback = function () {
      var ok = false;
      try {
        var ta = el('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy') === true;
        document.body.removeChild(ta);
      } catch (err) {
        ok = false;
      }
      done(ok);
    };
    try {
      if (typeof navigator !== 'undefined' && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        return;
      }
    } catch (err) {
      // 下の予備で試す
    }
    fallback();
  }

  /** T76 注文書の画面の形のナビゲーションバー（‹ label・見出し）。押すと onBack。 */
  function orderNavEl(label, title, onBack) {
    var nav = el('div', 'of-nav');
    var bar = el('div', 'of-nav-bar');
    var back = button('', 'of-back', onBack);
    var chev = el('span', 'of-chev');
    chev.setAttribute('aria-hidden', 'true');
    back.appendChild(chev);
    back.appendChild(el('span', '', label));
    bar.appendChild(back);
    bar.appendChild(el('h1', 'of-nav-title', title));
    bar.appendChild(el('span'));
    nav.appendChild(bar);
    nav.appendChild(el('p', 'of-crumb', ov.kind));
    return { nav: nav, back: back };
  }

  /** T76 注文書の画面に戻る（品目・数・チェックは ov.rows のまま）。 */
  function backToOrderScreen() {
    ov.sheet = null;
    renderOrderScreen();
  }

  /** T76 注文書の画面を閉じて、在庫を確認を読み直す（発注済みの札を出すため）。 */
  function leaveOrderToList() {
    if (ov !== null && ov.style !== null && ov.style.parentNode) ov.style.parentNode.removeChild(ov.style);
    ov = null;
    openList();
  }

  /**
   * T76「発注した」の確かめの画面（注文書の画面の形）。チェックした品目と数を出し、「発注を記録する」で発注の記録（stockBatch の move が order）を送る。
   * チェックした品目がない・数が 1〜999 でない品目があるときは、注文書の画面の下に文を出して進まない。
   */
  function renderOrderedConfirm() {
    if (ov.picked.length === 0) {
      setOrderMessage(T.orderFormOrderedNone, true);
      return;
    }
    if (ov.picked.some(function (p) { return p.qty > 999; })) {
      setOrderMessage(T.orderedTooMany, true);
      return;
    }
    var entries = ov.picked.map(function (p) { return { item: p.item, count: p.qty }; });
    clear(T.titleOrderForm, true);
    var n = orderNavEl(T.orderedBackToForm, T.orderFormOrdered, function () { if (!state.sending) backToOrderScreen(); });
    root.appendChild(n.nav);
    root.appendChild(el('p', 'of-sec-head', T.confirm));
    var group = el('div', 'of-group of-confirm');
    var head = el('div', 'of-confirm-row of-confirm-head');
    head.appendChild(el('span', 'of-name', ov.kind));
    head.appendChild(el('span', 'of-confirm-qty', T.moveOrder + ' ' + entries.length + T.orderCountTail));
    group.appendChild(head);
    entries.forEach(function (x) {
      var r = el('div', 'of-confirm-row');
      r.appendChild(el('span', 'of-name', x.item));
      r.appendChild(el('span', 'of-confirm-qty', x.count + ov.unit));
      group.appendChild(r);
    });
    root.appendChild(group);
    root.appendChild(el('p', 'of-sec-foot', T.orderedConfirmNote));
    root.appendChild(el('div', 'of-spacer'));
    var tb = el('div', 'of-toolbar');
    var msg = el('p', 'of-msg note');
    msg.style.display = 'none';
    tb.appendChild(msg);
    var row = el('div', 'of-tb-row');
    var back = button(T.back, 'of-btn of-secondary', function () { if (!state.sending) backToOrderScreen(); });
    var send = button(T.orderedSend, 'of-btn of-primary stock-order-ordered-send', function () {
      if (state.sending) return;
      state.sending = true;
      send.disabled = true;
      back.disabled = true;
      msg.textContent = T.sending;
      msg.style.display = '';
      var cur = ov;
      post(stockBatchBody(idToken, ov.kind, 'order', entries)).then(function (r) {
        state.sending = false;
        if (ov === cur) renderOrderedResult(r);
      }).catch(function () {
        state.sending = false;
        if (ov === cur) renderOrderedResult({ ok: false });
      });
    });
    row.appendChild(back);
    row.appendChild(send);
    tb.appendChild(row);
    root.appendChild(tb);
  }

  /** T76「発注した」の結果（注文書の画面の形）。記録できたら在庫を確認へ（読み直す）。できなければ文と、注文書に戻る。 */
  function renderOrderedResult(r) {
    var ok = r.ok && stockIsOrderedOk(r.data);
    clear(T.titleOrderForm, true);
    var listLabel = stockInFrame() ? T.orderFormBackInFrame : T.titleList;
    var n = orderNavEl(ok ? listLabel : T.orderedBackToForm, T.orderFormOrdered, ok ? leaveOrderToList : backToOrderScreen);
    root.appendChild(n.nav);
    var text = ok ? r.data.message : r.ok && stockIsObject_(r.data) && r.data.result !== 'ok' && typeof r.data.message === 'string' ? r.data.message : T.sendUnknown;
    var p = el('p', ok ? 'of-result' : 'of-result status error', text);
    root.appendChild(p);
    if (ok) root.appendChild(el('p', 'of-sec-foot', T.orderedConfirmNote));
    root.appendChild(el('div', 'of-spacer'));
    var tb = el('div', 'of-toolbar');
    var row = el('div', 'of-tb-row');
    if (!ok) row.appendChild(button(T.orderedBackToForm, 'of-btn of-secondary', backToOrderScreen));
    row.appendChild(button(listLabel, 'of-btn of-primary', leaveOrderToList));
    tb.appendChild(row);
    root.appendChild(tb);
  }

  /** 在庫を見るに戻る（開け閉め・探す文字・要発注だけを、開く前の形に戻し、その種類の「注文書を作る」を画面に入れる）。 */
  function backFromOrderForm() {
    var prev = ov.back;
    var kindName = ov.kind;
    if (ov.style !== null && ov.style.parentNode) ov.style.parentNode.removeChild(ov.style);
    ov = null;
    renderList(prev.data);
    lv.kinds = prev.kinds;
    lv.groups = prev.groups;
    lv.fkey = prev.fkey;
    lv.fkinds = prev.fkinds;
    lv.fgroups = prev.fgroups;
    if (prev.text !== '') {
      lv.text = prev.text;
      if (lv.band.firstChild) lv.band.firstChild.value = prev.text;
    }
    if (prev.order) setListOrder(true);
    else renderListBody();
    var b = lv.orderButtons ? lv.orderButtons[kindName] : null;
    try {
      if (b && typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'center' });
    } catch (err) {
      // 動かせなくても続ける
    }
  }

  // ---- 入出庫の履歴 ----

  /** 履歴の読み込みに失敗したときの画面（文と、在庫を見る・閉じる）。 */
  function renderHistoryFailed(text) {
    showMessage(T.titleHistory, text);
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.openList, 'again', openList));
    row.appendChild(closeButton());
    root.appendChild(row);
  }

  /** stockHistory を読み、正しければ履歴の画面。古い GAS（invalid）は「まだ使えません」。 */
  function openHistory() {
    showMessage(T.titleHistory, T.loading);
    post(stockHistoryBody(idToken)).then(function (r) {
      if (!r.ok) {
        renderHistoryFailed(T.loadFailed);
        return;
      }
      var data = r.data;
      if (data.result === 'invalid') {
        renderHistoryFailed(T.historyUnavailable);
        return;
      }
      if (data.result !== 'ok' && typeof data.message === 'string') {
        renderHistoryFailed(data.message);
        return;
      }
      if (!stockIsHistory(data)) {
        renderHistoryFailed(T.loadFailed);
        return;
      }
      renderHistory(data);
    }).catch(function () {
      renderHistoryFailed(T.loadFailed);
    });
  }

  function renderHistory(data) {
    clear(T.titleHistory);
    root.appendChild(el('p', 'note', data.asOf + T.historyAsOfMid + data.days + T.historyDaysTail));
    if (data.truncated) root.appendChild(el('p', 'note', T.historyManyHead + data.records.length + T.historyManyTail));
    var notReady = data.kinds.filter(function (k) { return !k.ready; }).map(function (k) { return k.kind; });
    if (notReady.length >= 1) root.appendChild(el('p', 'status error', T.historyNotReadyHead + notReady.join(T.listSep)));
    var units = Object.create(null);
    data.kinds.forEach(function (k) { if (!(k.kind in units)) units[k.kind] = k.unit; });
    hv = { data: data, text: '', kind: null, sort: 'at', dir: 'desc', wide: stockIsWide(), showKind: data.kinds.length >= 2, units: units,
      band: null, kindButtons: [], sortButtons: [], body: [], anchor: null };
    root.appendChild(historyBand());
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.openList, 'again', openList));
    row.appendChild(closeButton());
    root.appendChild(row);
    hv.anchor = row;
    renderHistoryBody();
  }

  /** 履歴の上の帯（探す欄・種類・並べ替え）。 */
  function historyBand() {
    var b = stickyBand('history');
    hv.band = b;
    b.appendChild(bandSearch('', function (v) {
      hv.text = v;
      renderHistoryBody();
    }));
    var kr = el('div', 'action-row');
    var names = [null];
    hv.data.kinds.forEach(function (k) { if (k.ready && names.indexOf(k.kind) < 0) names.push(k.kind); });
    names.forEach(function (name) {
      var kb = bandButton(choiceButton(name === null ? T.filterAll : name, name === null, function () { setHistoryKind(name); }));
      hv.kindButtons.push({ name: name, el: kb });
      kr.appendChild(kb);
    });
    b.appendChild(kr);
    var sr = el('div', 'action-row');
    STOCK_SORT_KEYS.forEach(function (key) {
      var sb = bandButton(choiceButton('', false, function () { setHistorySort(key); }));
      hv.sortButtons.push({ key: key, el: sb });
      sr.appendChild(sb);
    });
    b.appendChild(sr);
    updateHistorySort();
    return b;
  }

  function historySortLabel(key) {
    if (key === 'at') return T.colAt;
    if (key === 'item') return T.colItem;
    if (key === 'move') return T.colMove;
    return T.colWho;
  }

  /** 並べ替えのボタンの字・選んだ印を今の並べ方に合わせる。 */
  function updateHistorySort() {
    hv.sortButtons.forEach(function (x) {
      var on = x.key === hv.sort;
      x.el.textContent = historySortLabel(x.key) + (on ? (hv.dir === 'desc' ? T.sortDesc : T.sortAsc) : '');
      x.el.className = 'choice' + (on ? ' selected' : '');
      x.el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /** 選んでいないキー → 既定の向き（日時は降順、ほかは昇順）。選んでいるキー → 逆の向き。 */
  function setHistorySort(key) {
    if (hv.sort === key) {
      hv.dir = hv.dir === 'desc' ? 'asc' : 'desc';
    } else {
      hv.sort = key;
      hv.dir = key === 'at' ? 'desc' : 'asc';
    }
    updateHistorySort();
    renderHistoryBody();
  }

  function setHistoryKind(name) {
    if (hv.kind === name) return;
    hv.kind = name;
    hv.kindButtons.forEach(function (x) {
      var on = x.name === name;
      x.el.className = 'choice' + (on ? ' selected' : '');
      x.el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderHistoryBody();
  }

  /** 履歴の帯の下の本文（件数・見出し（広い画面）・記録の行）だけを作り直す。 */
  function renderHistoryBody() {
    hv.body.forEach(function (x) { if (x.parentNode === root) root.removeChild(x); });
    hv.body = [];
    var add = function (x) {
      root.insertBefore(x, hv.anchor);
      hv.body.push(x);
    };
    var records = hv.data.records;
    if (records.length === 0) {
      add(el('p', 'note', T.historyEmpty));
      return;
    }
    var key = stockSearchKey(hv.text);
    var list = records.filter(function (r) {
      if (hv.kind !== null && r.kind !== hv.kind) return false;
      return key === '' || stockSearchKey(r.item).indexOf(key) >= 0;
    });
    if (list.length === 0) {
      add(el('p', 'note', T.historyNone));
      return;
    }
    var live = list.filter(function (r) { return !r.cancelled; }).length;
    var gone = list.length - live;
    add(el('p', 'note', live + T.historyCountTail + (gone >= 1 ? T.historyCancelledHead + gone + T.historyCancelledTail : '')));
    if (hv.wide) add(historyHead());
    stockHistorySort(list, hv.sort, hv.dir).forEach(function (r) { add(historyRow(r)); });
  }

  /** 広い画面の表の列の幅。 */
  function historyColumns() {
    return hv.showKind ? '9em 8em minmax(0, 1fr) 4em 6em minmax(0, 12em)' : '9em minmax(0, 1fr) 4em 6em minmax(0, 12em)';
  }

  /** 広い画面の行を表の形にする。 */
  function historyGrid(row) {
    row.style.display = 'grid';
    row.style.gridTemplateColumns = historyColumns();
    row.style.columnGap = '12px';
    row.style.alignItems = 'baseline';
    row.style.padding = '8px 0';
    row.style.borderBottom = '1px solid #c9cfc4';
    return row;
  }

  /** 広い画面の列の見出しの行（押せない）。 */
  function historyHead() {
    var head = historyGrid(el('div', 'history-head'));
    head.style.fontWeight = 'bold';
    var cols = [T.colAt].concat(hv.showKind ? [T.colKind] : [], [T.colItem, T.colMove, T.colCount, T.colWho]);
    cols.forEach(function (c) { head.appendChild(el('div', '', c)); });
    return head;
  }

  /** 履歴の1記録の行。狭い画面は3段、広い画面は1行の表の形。取り消された記録は灰色・取り消し線・（取消）。 */
  function historyRow(r) {
    var row = el('div', r.cancelled ? 'history-row history-cancelled' : 'history-row');
    if (r.cancelled) row.style.color = '#6b6b6b';
    var u = hv.units[r.kind];
    var time = el(hv.wide ? 'div' : 'span', '', r.time);
    time.style.fontSize = '16px';
    time.style.fontVariantNumeric = 'tabular-nums';
    var kind = null;
    if (hv.showKind) {
      kind = el(hv.wide ? 'div' : 'span', '', r.kind);
      kind.style.fontSize = '14px';
      kind.style.color = '#4a524a';
    }
    var item = el('div');
    item.style.fontSize = '18px';
    item.style.fontWeight = 'bold';
    item.style.overflowWrap = 'anywhere';
    var name = el('span', '', r.item);
    item.appendChild(name);
    if (r.cancelled) {
      name.style.textDecoration = 'line-through';
      item.appendChild(el('span', '', T.historyCancelledMark));
    }
    var move = el(hv.wide ? 'div' : 'span', '', stockMoveName(r.move));
    move.style.fontWeight = 'bold';
    // T76 棚卸完了は数を出さない
    var count = el(hv.wide ? 'div' : 'span', '', r.move === 'done' ? '' : r.count + (typeof u === 'string' ? u : ''));
    if (r.cancelled) count.style.textDecoration = 'line-through';
    var who = el(hv.wide ? 'div' : 'span', '', r.who === '' ? T.historyNoName : r.who);
    who.style.overflowWrap = 'anywhere';
    if (hv.wide) {
      historyGrid(row);
      row.appendChild(time);
      if (kind !== null) row.appendChild(kind);
      row.appendChild(item);
      row.appendChild(move);
      row.appendChild(count);
      row.appendChild(who);
      return row;
    }
    row.style.padding = '8px 0';
    row.style.borderBottom = '1px solid #c9cfc4';
    var line1 = el('div');
    line1.appendChild(time);
    if (kind !== null) {
      kind.style.marginLeft = '8px';
      line1.appendChild(kind);
    }
    var line3 = el('div');
    count.style.marginLeft = '8px';
    line3.appendChild(move);
    line3.appendChild(count);
    line3.appendChild(el('span', '', T.batchBullet));
    line3.appendChild(who);
    row.appendChild(line1);
    row.appendChild(item);
    row.appendChild(line3);
    return row;
  }

  // ---- 取り消し ----

  function backRow() {
    var row = el('div', 'action-row');
    row.appendChild(button(T.backToRecord, 'reset', openBatch));
    return row;
  }

  function openCancelList() {
    showMessage(T.titleRecord, T.loading);
    post(stockMineBody(idToken)).then(function (r) {
      if (r.ok && stockIsMine(r.data)) {
        state.mine = r.data.records;
        state.picked = [];
        renderCancelList();
        return;
      }
      showMessage(T.titleRecord, r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string' ? r.data.message : T.loadFailed);
      root.appendChild(backRow());
    }).catch(function () {
      showMessage(T.titleRecord, T.loadFailed);
      root.appendChild(backRow());
    });
  }

  function recText(rec) {
    return rec.time + ' ' + rec.label;
  }

  /**
   * 取り消せる記録の一覧。記録ごとのボタンは選ぶ切り替え（押しても画面を移らない。state.picked に添字を持つ）。
   * 下の帯の「選んだ記録を取り消す（n件）」で、選んだ記録を一覧の順に並べて確認へ進む（0件のときは押せない）。
   */
  function renderCancelList() {
    clear(T.titleRecord);
    root.appendChild(el('h2', 'heading', T.cancelHeading));
    root.appendChild(el('p', 'note', T.cancelNote));
    if (state.mine.length === 0) {
      root.appendChild(el('p', 'note', T.cancelEmpty));
      root.appendChild(backRow());
      return;
    }
    var go = null;
    var setGo = function () {
      go.textContent = T.cancelPickHead + state.picked.length + T.cancelPickTail;
      go.disabled = state.picked.length === 0;
    };
    var setPick = function (b, rec, on) {
      b.className = 'choice' + (on ? ' selected' : '');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = (on ? T.cancelCheckOn : T.cancelCheckOff) + recText(rec);
    };
    state.mine.forEach(function (rec, idx) {
      var row = el('div', 'action-row');
      var b = choiceButton('', false, function () {
        var at = state.picked.indexOf(idx);
        if (at >= 0) state.picked.splice(at, 1);
        else state.picked.push(idx);
        setPick(b, rec, at < 0);
        setGo();
      });
      b.style.textAlign = 'left';
      b.style.minHeight = '44px';
      setPick(b, rec, state.picked.indexOf(idx) >= 0);
      row.appendChild(b);
      root.appendChild(row);
    });
    var bar = el('div', 'actions');
    var goRow = el('div', 'action-row');
    go = button('', 'send', function () {
      if (state.picked.length === 0) return;
      var recs = state.mine.filter(function (rec, idx) { return state.picked.indexOf(idx) >= 0; });
      renderCancelConfirm(recs);
    });
    setGo();
    goRow.appendChild(go);
    bar.appendChild(goRow);
    bar.appendChild(backRow());
    root.appendChild(bar);
  }

  /**
   * 取り消しの確認（recs は選んだ記録。一覧の順）。1件のときは今までと同じ画面・送り方・結果。
   * 2件以上のときは1件ずつ順に送り（前の応答を受けてから次）、stale は続け、ほかの失敗と分からないときは止める。
   */
  function renderCancelConfirm(recs) {
    clear(T.titleRecord);
    var many = recs.length > 1;
    var rec = recs[0];
    if (many) {
      var kinds = [];
      recs.forEach(function (x) {
        if (kinds.indexOf(x.kind) < 0) kinds.push(x.kind);
      });
      root.appendChild(el('p', 'note', T.kindPrefix + kinds.join(T.listSep)));
      root.appendChild(el('p', 'message', T.cancelManyHead + recs.length + T.cancelManyTail));
      root.appendChild(el('p', 'result', recs.map(function (x) { return T.batchBullet + recText(x); }).join('\n')));
    } else {
      root.appendChild(el('p', 'note', T.kindPrefix + rec.kind));
      root.appendChild(el('p', 'result', recText(rec)));
      root.appendChild(el('p', 'message', T.cancelConfirm));
    }
    /** 1件の応答の分け方（ok・stale・fail（そのほかの result）・unknown）。 */
    function outcome(x, r) {
      if (r.ok && stockIsCancelOk(r.data)) return { rec: x, kind: 'ok', data: r.data };
      if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
        return { rec: x, kind: r.data.result === 'stale' ? 'stale' : 'fail', message: r.data.message };
      }
      return { rec: x, kind: 'unknown' };
    }
    /** i 件目を送り、応答を受けてから次を送る（同時に送らない）。止めたら残りは送っていないとする。 */
    function sendMany(progress, results, i) {
      if (i >= recs.length) {
        state.sending = false;
        renderCancelManyResult(results);
        return;
      }
      progress.textContent = T.cancelProgressHead + recs.length + T.cancelProgressMid + (i + 1) + T.cancelProgressTail;
      var settled = false;
      var settle = function (res) {
        if (settled) return;
        settled = true;
        results.push(res);
        if (res.kind === 'ok' || res.kind === 'stale') {
          sendMany(progress, results, i + 1);
          return;
        }
        recs.slice(i + 1).forEach(function (x) { results.push({ rec: x, kind: 'notsent' }); });
        state.sending = false;
        renderCancelManyResult(results);
      };
      post(stockCancelBody(idToken, recs[i])).then(function (r) {
        settle(outcome(recs[i], r));
      }).catch(function () {
        settle({ rec: recs[i], kind: 'unknown' });
      });
    }
    var row = el('div', 'action-row');
    var yes = button(T.cancelYes, 'send', function () {
      if (state.sending) return;
      state.sending = true;
      yes.disabled = true;
      no.disabled = true;
      if (many) {
        var progress = el('p', 'status', '');
        root.appendChild(progress);
        sendMany(progress, [], 0);
        return;
      }
      root.appendChild(el('p', 'status', T.sending));
      post(stockCancelBody(idToken, rec)).then(function (r) {
        state.sending = false;
        renderCancelResult(r);
      }).catch(function () {
        state.sending = false;
        renderCancelResult({ ok: false });
      });
    });
    var no = button(T.cancelNo, 'reset', function () {
      if (state.sending) return;
      renderCancelList();
    });
    row.appendChild(yes);
    row.appendChild(no);
    root.appendChild(row);
  }

  function renderCancelResult(r) {
    clear(T.titleRecord);
    if (r.ok && stockIsCancelOk(r.data)) {
      root.appendChild(el('p', 'result', r.data.message));
      if (r.data.stock !== null) {
        root.appendChild(el('p', 'result', T.remainPrefix + r.data.stock + r.data.unit));
        if (r.data.stock < 0) root.appendChild(el('p', 'status error', T.negative));
      }
    } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', T.cancelUnknown));
    }
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.cancelMore, 'again', openCancelList));
    row.appendChild(button(T.backToRecord, 'reset', openBatch));
    row.appendChild(closeButton());
    root.appendChild(row);
  }

  /**
   * 2件以上の取り消しの結果（取り消した数・取り消せなかった数・止めた案内・記録ごとの結果・取り消した品目の残り）。
   * results は一覧の順の { rec, kind（ok・stale・fail・unknown・notsent）, data, message }。
   */
  function renderCancelManyResult(results) {
    clear(T.titleRecord);
    var done = 0;
    var failed = 0;
    var unknown = 0;
    var notSent = 0;
    results.forEach(function (x) {
      if (x.kind === 'ok') done++;
      else if (x.kind === 'stale' || x.kind === 'fail') failed++;
      else if (x.kind === 'unknown') unknown++;
      else notSent++;
    });
    root.appendChild(el('p', 'result', T.cancelDoneHead + done + T.cancelCountTail));
    if (failed > 0) root.appendChild(el('p', 'status error', T.cancelFailHead + failed + T.cancelCountTail));
    if (unknown > 0) root.appendChild(el('p', 'status error', T.cancelUnknown));
    else if (notSent > 0) root.appendChild(el('p', 'status error', T.cancelStopped));
    var each = el('div', 'card');
    each.appendChild(el('h2', 'heading', T.cancelEach));
    results.forEach(function (x) {
      if (x.kind === 'ok') each.appendChild(el('p', 'result', x.data.message));
      else if (x.kind === 'stale' || x.kind === 'fail') each.appendChild(el('p', 'status error', recText(x.rec) + T.pendingSep + x.message));
      else if (x.kind === 'unknown') each.appendChild(el('p', 'status error', recText(x.rec) + T.pendingSep + T.cancelUnknownOne));
      else each.appendChild(el('p', 'note', recText(x.rec) + T.pendingSep + T.cancelNotSent));
    });
    root.appendChild(each);
    var keys = [];
    var last = Object.create(null);
    results.forEach(function (x) {
      if (x.kind !== 'ok') return;
      // T76 棚卸完了の記録（品目は決まった印・残りなし）は、残りの一覧に出さない
      if (x.data.stock === null && x.data.item === STOCK_DONE_ITEM) return;
      var key = JSON.stringify([x.data.kind, x.data.item]);
      if (!(key in last)) keys.push(key);
      last[key] = x.data;
    });
    if (keys.length > 0) {
      var card = el('div', 'card');
      card.appendChild(el('h2', 'heading', T.cancelRemain));
      var negative = false;
      keys.forEach(function (key) {
        var d = last[key];
        var warn = typeof d.stock === 'number' && d.stock < 0;
        if (warn) negative = true;
        card.appendChild(itemRow({ item: d.item, stock: d.stock, order: false }, d.unit, warn));
      });
      root.appendChild(card);
      if (negative) root.appendChild(el('p', 'status error', T.negative));
    }
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.cancelMore, 'again', openCancelList));
    row.appendChild(button(T.backToRecord, 'reset', openBatch));
    row.appendChild(closeButton());
    root.appendChild(row);
  }

  if (mode === 'stocklist') openList();
  else if (mode === 'stockhistory') openHistory();
  else openBatch();
}

if (typeof module !== 'undefined') {
  module.exports = {
    stockAppMode: stockAppMode,
    stockParseCount: stockParseCount,
    stockMoveLabel: stockMoveLabel,
    stockExpected: stockExpected,
    stockItemLine: stockItemLine,
    stockListBody: stockListBody,
    stockRecordBody: stockRecordBody,
    stockMineBody: stockMineBody,
    stockCancelBody: stockCancelBody,
    stockIsList: stockIsList,
    stockIsRecordOk: stockIsRecordOk,
    stockIsMine: stockIsMine,
    stockIsCancelOk: stockIsCancelOk,
    stockRecordKinds: stockRecordKinds
  };
}
