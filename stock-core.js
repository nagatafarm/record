// T71 自動で作ったファイル（tools/build-stock-core.js）。手で直さない。
// 窓口の在庫の計算（src/Stock.js）を、なえログの中の在庫の画面でも同じに動かすための写し。
// 秘密の値・現場の情報（品目名など）は入っていない。
(function () {
function normalizeText_(text) {
  if (typeof text !== 'string') return '';
  return text.normalize('NFKC').replace(/　/g, ' ').toUpperCase().trim();
}
function formatJst_(ms) {
  var d = new Date(Math.floor(ms / 1000) * 1000 + 9 * 60 * 60 * 1000);
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
    ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
}
// 画面では使わない（Stock.js が名前だけ参照する）
function parseSettingValues_() { return { notifyGroupId: null }; }
/**
 * Stock.js — 在庫（T35・T36・T37 のまとめての記録）。在庫のスプレッドシート（Script Properties の ID で開く）の「在庫の種類」の表と、
 * 種類ごとの品目のシート・記録のシートの読み書き・在庫の計算・記録画面（LIFF）からの要求（doPost の route=stock の
 * 分岐から呼ばれる）・LINE の「在庫」「在庫 <種類の名前>」への返信の文。
 * 種類の名前・区分・単位・品目はすべて表から読む（このファイルに書かない）。
 * 外部作用はすべて deps 経由（stockProcess_・stockReplyText_）。GAS グローバルは関数本体の中でだけ参照する。
 * ログ・応答に ID トークン・userId・トークン・チャネルID・グループID・スプレッドシートID・受信本文・種類の名前を出さない。
 * 在庫の記録・取り消しはグループに何も送らない。
 */

var STOCK_KIND_SHEET_ = '在庫の種類';
var STOCK_KIND_HEADERS_ = ['種類', '単位', '品目のシート', '記録のシート'];
var STOCK_ITEM_HEADERS_ = ['品目', '区分', '要発注の目安'];
// T66 品目のシートの任意の見出し `在庫上限数`（`在庫上限` も同じ列として読む。両方あれば `在庫上限数`）
var STOCK_CAP_HEADERS_ = ['在庫上限数', '在庫上限'];
var STOCK_RECORD_HEADERS_ = ['記録日時', '記録した人', '品目', '動き', '数', 'ユーザーID', '取消'];
var STOCK_OTHER_LABEL_ = 'その他';
var STOCK_MAX_KINDS_ = 20;
var STOCK_MAX_KIND_LENGTH_ = 20;
var STOCK_MAX_UNIT_LENGTH_ = 5;
var STOCK_MAX_SHEET_NAME_LENGTH_ = 100;
var STOCK_ID_PATTERN_ = /^[A-Za-z0-9_-]{20,100}$/;
var STOCK_MAX_ITEMS_ = 200;
var STOCK_MAX_ITEM_LENGTH_ = 100;
var STOCK_SMALL_INT_MAX_ = 99999;
var STOCK_SMALL_INT_PATTERN_ = /^[0-9]{1,5}$/;
var STOCK_AT_PATTERN_ = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
var STOCK_MOVE_WORDS_ = { in: '入庫', out: '出庫', count: '棚卸' };
var STOCK_MOVE_KEYS_ = ['in', 'out', 'count'];
// T76 在庫の数に入れない動き（発注・棚卸完了）。記録・履歴・取り消しは今の動きと同じ。
var STOCK_MARK_MOVE_WORDS_ = { order: '発注', done: '棚卸完了' };
// T76 棚卸完了の記録の品目の欄（決まった印。品目のシートの品目ではない）と数（いつも 0）
var STOCK_DONE_ITEM_ = '全品目';
var STOCK_COUNT_MAX_ = 999;
var STOCK_DUPLICATE_WINDOW_MS_ = 120000;
var STOCK_CANCEL_WINDOW_MS_ = 86400000;
var STOCK_MAX_MINE_ = 50;
var STOCK_MAX_CONTENTS_LENGTH_ = 20000;
// T37 まとめての記録（stockBatch）の受信本文の上限と、一度に送れる品目の上限
var STOCK_MAX_BATCH_CONTENTS_LENGTH_ = 60000;
var STOCK_MAX_BATCH_ENTRIES_ = 200;
var STOCK_MAX_ID_TOKEN_LENGTH_ = 8192;
var STOCK_CHANNEL_ID_PATTERN_ = /^\d{1,20}$/;
var STOCK_ACTIONS_ = ['stockList', 'stockRecord', 'stockMine', 'stockCancel', 'stockBatch', 'stockJan', 'stockJanTable', 'stockHistory'];
var STOCK_NONE_ = '記録なし';
var STOCK_MARK_ORDER_ = '要発注';
var STOCK_MARK_RECOUNT_ = '棚卸してください';
var STOCK_MARK_JOINER_ = '・';
var STOCK_LINE_MAX_LENGTH_ = 5000;

// 応答の文言（確認の手順の4つは RecordForm.js の RECORD_FORM_MSG_INVALID_REQUEST_・_NOT_CONFIGURED_・_DENIED_・
// _FORBIDDEN_・_ERROR_ と同じ値。取り消しの stale の3つは RECORD_FORM_MSG_STALE_*_ と同じ値）
var STOCK_MSG_INVALID_REQUEST_ = '画面を開き直してください';
var STOCK_MSG_NOT_CONFIGURED_ = '記録画面の設定がまだです（管理者に連絡してください）';
var STOCK_MSG_DENIED_ = 'LINE の確認ができませんでした。画面を閉じて開き直してください';
var STOCK_MSG_FORBIDDEN_ = 'この画面は通知グループのメンバーだけが使えます';
var STOCK_MSG_ERROR_ = 'うまくいきませんでした。時間をおいてもう一度お試しください';
var STOCK_MSG_NOT_READY_ = '在庫の設定がまだです（管理者に連絡してください）';
var STOCK_MSG_INVALID_KIND_ = '種類が見つかりません。画面を開き直してください';
var STOCK_MSG_INVALID_ITEM_ = '品目が見つかりません。画面を開き直してください';
var STOCK_MSG_RECORDED_PREFIX_ = '記録しました：';
var STOCK_MSG_DUPLICATED_PREFIX_ = '2分以内に同じ記録があるため記録しませんでした：';
var STOCK_MSG_CANCELLED_PREFIX_ = '取り消しました：';
var STOCK_MSG_STALE_NOT_FOUND_ = '記録が見つかりませんでした。画面を開き直してください';
var STOCK_MSG_STALE_ALREADY_ = 'この記録はすでに取り消されています';
var STOCK_MSG_STALE_EXPIRED_ = '24時間を過ぎたため取り消せません（管理者に連絡してください）';
// まとめての記録（T37）
var STOCK_MSG_BATCH_PREFIX_ = 'まとめて記録しました：';
var STOCK_MSG_BATCH_TAIL_ = '品目';
var STOCK_MSG_BATCH_DUPLICATED_PREFIX_ = '2分以内に同じ記録があるため、どれも記録しませんでした：';
var STOCK_BATCH_DUPLICATED_SHOWN_ = 3;
var STOCK_MSG_BATCH_DUPLICATED_OTHER_HEAD_ = '、ほか ';
var STOCK_MSG_BATCH_DUPLICATED_OTHER_TAIL_ = '件';

// LINE の返信の文言
var STOCK_LINE_MEMBER_ERROR_ = '在庫を読めませんでした。時間をおいてもう一度お試しください';
var STOCK_LINE_NOT_MEMBER_ = '在庫は通知グループのメンバーだけが見られます';
var STOCK_LINE_PLACE_ = '在庫は通知グループか、ボットとの1対1のトークで見られます';
var STOCK_LINE_NONE_HEAD_ = 'その名前の在庫の種類はありません';
var STOCK_LINE_NONE_KINDS_ = '種類：';
var STOCK_LINE_NONE_TAIL_ = '「在庫」だけを送ると、すべての種類を返します';
var STOCK_LINE_MANY_HEAD_ = '当てはまる在庫の種類が2つ以上あります：';
var STOCK_LINE_MANY_TAIL_ = '種類の名前をもう少し詳しく送ってください';
var STOCK_LINE_NOT_READY_KINDS_ = '設定がまだの種類：';
var STOCK_LINE_EMPTY_KINDS_ = '品目がまだない種類：';
var STOCK_LINE_JOINER_ = '、';
// 種類の行の括弧（1文字目が開き、2文字目が閉じ）
var STOCK_LINE_KIND_BRACKETS_ = '【】';

// ログの文言（RecordForm.js のログの文の「記録画面」を「在庫の画面」にしたもの）
var STOCK_LOG_NO_CHANNEL_ID_ = '在庫の画面：LIFF_CHANNEL_ID が未設定です';
var STOCK_LOG_DENIED_ = '在庫の画面：ID トークンを確認できませんでした';
var STOCK_LOG_NO_GROUP_ID_ = '在庫の画面：通知グループID が未設定です';
var STOCK_LOG_FORBIDDEN_ = '在庫の画面：通知グループのメンバーではありません';
var STOCK_LOG_ERROR_PREFIX_ = '在庫の画面の処理に失敗しました: ';
var STOCK_LOG_VERIFY_ERROR_ = 'ID トークンの確認の通信に失敗しました';
var STOCK_LOG_MEMBER_ERROR_ = 'グループのメンバーの確認の通信に失敗しました';
var STOCK_LOG_NO_ID_ = '在庫の画面：STOCK_SPREADSHEET_ID が未設定です';
var STOCK_LOG_OPEN_FAILED_ = '在庫の画面：在庫のスプレッドシートを開けませんでした';
var STOCK_LOG_KINDS_NOT_READY_ = '在庫の画面：「在庫の種類」の準備ができていません';
var STOCK_LOG_NO_KINDS_ = '在庫の画面：「在庫の種類」に種類がありません';
var STOCK_LOG_KIND_ROWS_HEAD_ = '在庫の画面：準備ができていない種類があります（「在庫の種類」の行：';
var STOCK_LOG_KIND_ROWS_TAIL_ = '）';
var STOCK_LOG_RESULT_ = '在庫の記録の結果が不正です';

/** Node では require、GAS では共有グローバルから各ファイルの関数を得る。 */
function stockLib_() {
  if (typeof module !== 'undefined' && typeof require === 'function') {
    return {
      normalizeText: require('./Parser').normalizeText,
      formatJst: require('./Handler').formatJst,
      parseSettingValues: require('./Alert').parseSettingValues
    };
  }
  return {
    normalizeText: normalizeText_,
    formatJst: formatJst_,
    parseSettingValues: parseSettingValues_
  };
}

/** セルの前処理：文字列化 → 先頭の ' を1文字だけ除く → 前後空白除去。null・undefined は ''。 */
function stockCell_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  if (s.charAt(0) === "'") s = s.slice(1);
  return s.trim();
}

/** 見出しセルの照合用のキー（SheetRepo.js の見出しの照合と同じ規則：先頭の ' を1文字除き、NFKC・前後の空白除き）。 */
function stockHeaderKey_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  if (s.charAt(0) === "'") s = s.substring(1);
  return s.normalize('NFKC').trim();
}

/** 見出し行から names の列（0 始まり）を探す。どれも「ちょうど1つ」あるときだけ列の配列、ほかは null。 */
function stockColumns_(headerRow, names) {
  if (!Array.isArray(headerRow)) return null;
  var found = [];
  var counts = [];
  var i;
  for (i = 0; i < names.length; i++) {
    found.push(-1);
    counts.push(0);
  }
  for (var j = 0; j < headerRow.length; j++) {
    var k = names.indexOf(stockHeaderKey_(headerRow[j]));
    if (k === -1) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  for (i = 0; i < names.length; i++) {
    if (counts[i] !== 1) return null;
  }
  return found;
}

/** 0〜99999 の整数（数か、NFKC・前後の空白除きで ^[0-9]{1,5}$ の文字）→ その数。ほか → null。 */
function stockSmallInt_(v) {
  if (typeof v === 'number') {
    if (!Number.isInteger(v) || v < 0 || v > STOCK_SMALL_INT_MAX_) return null;
    return v === 0 ? 0 : v;
  }
  if (typeof v !== 'string') return null;
  var s = v.normalize('NFKC').trim();
  return STOCK_SMALL_INT_PATTERN_.test(s) ? Number(s) : null;
}

/** 記録日時のセル → 'yyyy-MM-dd HH:mm:ss'（文字は前処理の後、Date は formatJst）。合わない → null。 */
function stockAtOf_(v, lib) {
  var s;
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var ms = v.getTime();
    if (typeof ms !== 'number' || !isFinite(ms)) return null;
    s = lib.formatJst(ms);
  } else if (typeof v === 'string') {
    s = stockCell_(v);
  } else {
    return null;
  }
  return STOCK_AT_PATTERN_.test(s) ? s : null;
}

/** 動きのセル → 'in' | 'out' | 'count'（T46 の前に書いた 入れた・使った・数えなおし の行も同じ動きとして読む）。合わない → null。 */
function stockMoveOf_(v) {
  var s = stockCell_(v);
  for (var i = 0; i < STOCK_MOVE_KEYS_.length; i++) {
    if (STOCK_MOVE_WORDS_[STOCK_MOVE_KEYS_[i]] === s || { in: '入れた', out: '使った', count: '数えなおし' }[STOCK_MOVE_KEYS_[i]] === s) return STOCK_MOVE_KEYS_[i];
  }
  // T76 発注・棚卸完了
  if (s === STOCK_MARK_MOVE_WORDS_.order) return 'order';
  if (s === STOCK_MARK_MOVE_WORDS_.done) return 'done';
  return null;
}

/** T76 在庫の数に入れない動き（発注・棚卸完了）か。 */
function stockIsMarkMove_(move) {
  return move === 'order' || move === 'done';
}

/** T76 動きの語（入庫・出庫・棚卸・発注・棚卸完了）。知らない動き → ''。 */
function stockMoveWord_(move) {
  if (Object.prototype.hasOwnProperty.call(STOCK_MOVE_WORDS_, move)) return STOCK_MOVE_WORDS_[move];
  if (Object.prototype.hasOwnProperty.call(STOCK_MARK_MOVE_WORDS_, move)) return STOCK_MARK_MOVE_WORDS_[move];
  return '';
}

/**
 * 並べた記録のシートの1行の形（取消以外。品目のシートとの照合はしない）。
 * 合えば { at, item, key, move, count, cancelled, userId }、合わなければ null。
 */
function stockRowShape_(row, lib) {
  if (!Array.isArray(row)) return null;
  var at = stockAtOf_(row[0], lib);
  if (at === null) return null;
  var item = stockCell_(row[2]);
  if (item === '') return null;
  var move = stockMoveOf_(row[3]);
  if (move === null) return null;
  var count = stockSmallInt_(row[4]);
  if (count === null) return null;
  return {
    at: at, item: item, key: lib.normalizeText(item), move: move, count: count,
    cancelled: stockCell_(row[6]) !== '', userId: stockCell_(row[5])
  };
}

/** 記録の表示名 `<品目名> <動きの語> <数><単位>`。 */
function stockLabel_(item, move, count, unit) {
  // T76 棚卸完了は数を出さない（`全品目 棚卸完了`）
  if (move === 'done') return item + ' ' + STOCK_MARK_MOVE_WORDS_.done;
  return item + ' ' + stockMoveWord_(move) + ' ' + count + (typeof unit === 'string' ? unit : '');
}

/** §0.2 Script Properties の在庫のスプレッドシートの ID の読み方（純粋）。形が違えば null。 */
function stockSpreadsheetId_(value) {
  if (typeof value !== 'string') return null;
  var s = value.trim();
  return STOCK_ID_PATTERN_.test(s) ? s : null;
}

/** 種類のキー：normalizeText の後、空白類をすべて除いたもの。文字列でなければ ''。 */
function stockKindKey_(v, lib) {
  if (typeof v !== 'string') return '';
  return lib.normalizeText(v).replace(/\s+/g, '');
}

/** 長さが min 以上 max 以下の文字列か。 */
function stockIsText_(v, min, max) {
  return typeof v === 'string' && v.length >= min && v.length <= max;
}

/**
 * §0.3 「在庫の種類」の値（純粋）→ { ready, kinds: [{ kind, key, unit, itemSheet, recordSheet, row, valid }] }。
 * 配列でない・空・見出し不備 → { ready: false, kinds: [] }。シートの有無は見ない。
 */
function stockParseKinds_(values) {
  if (!Array.isArray(values) || values.length === 0) return { ready: false, kinds: [] };
  var cols = stockColumns_(values[0], STOCK_KIND_HEADERS_);
  if (cols === null) return { ready: false, kinds: [] };
  var lib = stockLib_();
  var kinds = [];
  var keys = [];
  var used = [];
  for (var r = 1; r < values.length && kinds.length < STOCK_MAX_KINDS_; r++) {
    var row = values[r];
    if (!Array.isArray(row)) continue;
    var kind = stockCell_(row[cols[0]]);
    if (kind === '' || kind.length > STOCK_MAX_KIND_LENGTH_) continue;
    var key = stockKindKey_(kind, lib);
    if (key === '' || keys.indexOf(key) !== -1) continue;
    keys.push(key);
    var unit = stockCell_(row[cols[1]]);
    var itemSheet = stockCell_(row[cols[2]]);
    var recordSheet = stockCell_(row[cols[3]]);
    var valid = stockIsText_(unit, 1, STOCK_MAX_UNIT_LENGTH_) &&
      stockIsText_(itemSheet, 1, STOCK_MAX_SHEET_NAME_LENGTH_) &&
      stockIsText_(recordSheet, 1, STOCK_MAX_SHEET_NAME_LENGTH_) &&
      itemSheet !== recordSheet &&
      itemSheet !== STOCK_KIND_SHEET_ && recordSheet !== STOCK_KIND_SHEET_ &&
      used.indexOf(itemSheet) === -1 && used.indexOf(recordSheet) === -1;
    used.push(itemSheet, recordSheet);
    kinds.push({ kind: kind, key: key, unit: unit, itemSheet: itemSheet, recordSheet: recordSheet, row: r + 1, valid: valid });
  }
  return { ready: true, kinds: kinds };
}

/**
 * §0.7 種類の名前の一致（純粋）。query の種類のキーが '' → all、完全一致 → one、部分一致がちょうど1つ → one、
 * 2つ以上 → many（表の順）、0 → none。使えない種類も一致の対象にする。
 */
function stockMatchKind_(kinds, query) {
  var list = Array.isArray(kinds) ? kinds.slice() : [];
  var lib = stockLib_();
  var q = stockKindKey_(query, lib);
  if (q === '') return { status: 'all', kinds: list };
  var keyOf = function (k) { return k && typeof k === 'object' && typeof k.key === 'string' ? k.key : ''; };
  for (var i = 0; i < list.length; i++) {
    if (keyOf(list[i]) === q) return { status: 'one', kinds: [list[i]] };
  }
  var hits = [];
  for (var j = 0; j < list.length; j++) {
    if (keyOf(list[j]) !== '' && keyOf(list[j]).indexOf(q) !== -1) hits.push(list[j]);
  }
  if (hits.length === 1) return { status: 'one', kinds: hits };
  if (hits.length >= 2) return { status: 'many', kinds: hits };
  return { status: 'none', kinds: [] };
}

/** T69 品目のシートの任意の見出し（注文コード）。 */
var STOCK_ORDER_CODE_HEADER_ = '注文コード';

/**
 * T66 在庫上限数の列（0 始まり）。見出し `在庫上限数` が1つでもあれば `在庫上限数` だけを見る（ちょうど1つのときだけその列）。
 * `在庫上限数` がなければ `在庫上限` を同じ列として見る（ちょうど1つのときだけ）。どちらもない・2つ以上 → null。
 */
function stockCapColumn_(headerRow) {
  if (!Array.isArray(headerRow)) return null;
  for (var n = 0; n < STOCK_CAP_HEADERS_.length; n++) {
    var at = -1;
    var count = 0;
    for (var j = 0; j < headerRow.length; j++) {
      if (stockHeaderKey_(headerRow[j]) !== STOCK_CAP_HEADERS_[n]) continue;
      if (at === -1) at = j;
      count++;
    }
    if (count >= 1) return count === 1 ? at : null;
  }
  return null;
}

/**
 * T66 要発注か（純粋）。目安以下（同じ数も含む）で要発注。ただし目安が 0 で在庫上限数が 1 以上でない品目は、
 * 置かないと決めた品目なので要発注にしない（「00 は載ってなくてもいい」）。
 */
function stockIsOrder_(stock, threshold, cap) {
  if (threshold === null || stock === null || !(stock <= threshold)) return false;
  return !(threshold === 0 && !(typeof cap === 'number' && cap >= 1));
}

/** T66 発注の数（純粋）。要発注で、在庫上限数が整数のときだけ 在庫上限数 − max(0, 今の数)。1 より小さい・当てはまらない → null。 */
function stockOrderQty_(order, stock, cap) {
  if (order !== true || typeof stock !== 'number' || !isFinite(stock) || typeof cap !== 'number' || !Number.isInteger(cap)) return null;
  var qty = cap - Math.max(0, stock);
  return qty >= 1 ? qty : null;
}

/**
 * T69 注文コード（モノタロウのクイックオーダー（品番注文）の8けたの番号）を読む（純粋）。セルの字（先頭の ' を1つ除く）を NFKC
 * （全角の数字を半角に）・前後の空白除きにして、ちょうど8けたの数字（0〜9）のときだけその字。ほか（空・7けた・9けた・字が混じる）→ null。
 */
function stockOrderCode_(v) {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  var s = stockCell_(v).normalize('NFKC').trim();
  return /^[0-9]{8}$/.test(s) ? s : null;
}

/**
 * 品目のシートの値（純粋）→ { ready, groups: [{ label, items: [{ item, key, threshold, url（URL の決まりに当たるときだけ） }] }] }。
 * 配列でない・空・見出し不備 → { ready: false, groups: [] }。
 * T66 在庫上限数の列があり、値が 0〜99999 の整数の品目だけ、最後に cap を足す。
 * T69 見出し `注文コード` の列（任意。ちょうど1つのときだけ）があり、値が正しい（stockOrderCode_）品目だけ、最後に code を足す。
 */
function stockParseItems_(values) {
  var notReady = { ready: false, groups: [] };
  if (!Array.isArray(values) || values.length === 0) return notReady;
  var cols = stockColumns_(values[0], STOCK_ITEM_HEADERS_), link = stockColumns_(values[0], ['リンク']), capCol = stockCapColumn_(values[0]);
  var codeCol = stockColumns_(values[0], [STOCK_ORDER_CODE_HEADER_]);
  if (cols === null) return notReady;
  var lib = stockLib_();
  var groups = [];
  var keys = [];
  for (var r = 1; r < values.length && keys.length < STOCK_MAX_ITEMS_; r++) {
    var row = values[r];
    if (!Array.isArray(row)) continue;
    var item = stockCell_(row[cols[0]]);
    if (item === '' || item.length > STOCK_MAX_ITEM_LENGTH_) continue;
    var key = lib.normalizeText(item);
    if (key === '' || keys.indexOf(key) !== -1) continue;
    keys.push(key);
    var label = stockCell_(row[cols[1]]);
    if (label === '') label = STOCK_OTHER_LABEL_;
    var group = null;
    for (var g = 0; g < groups.length; g++) {
      if (groups[g].label === label) group = groups[g];
    }
    if (group === null) {
      group = { label: label, items: [] };
      groups.push(group);
    }
    group.items.push(Object.assign({ item: item, key: key, threshold: stockSmallInt_(row[cols[2]]) }, link !== null && stockCell_(row[link[0]]).length <= 500 && /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[A-Za-z0-9\-._~%!$&*+,;=:@\/?#]*)?$/.test(stockCell_(row[link[0]])) ? { url: stockCell_(row[link[0]]) } : {}));
    var cap = capCol === null ? null : stockSmallInt_(row[capCol]);
    if (cap !== null) group.items[group.items.length - 1].cap = cap;
    var code = codeCol === null ? null : stockOrderCode_(row[codeCol[0]]);
    if (code !== null) group.items[group.items.length - 1].code = code;
  }
  return { ready: true, groups: groups };
}

/**
 * 記録のシートの値（純粋）→ 見出し行を7つの見出しにし、各行をその7列の順に並べた新しい配列（値は変えない。
 * 足りないセルは ''）。配列でない・空・見出し不備 → null。
 */
function stockArrangeRecordValues_(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  var cols = stockColumns_(values[0], STOCK_RECORD_HEADERS_);
  if (cols === null) return null;
  var result = [STOCK_RECORD_HEADERS_.slice()];
  for (var r = 1; r < values.length; r++) {
    var src = values[r];
    var out = [];
    for (var i = 0; i < cols.length; i++) {
      out.push(Array.isArray(src) && src[cols[i]] !== undefined ? src[cols[i]] : '');
    }
    result.push(out);
  }
  return result;
}

/** groups（stockParseItems_ の groups）の品目を順に並べた配列（形の違う要素は除く）。 */
function stockItemsOf_(groups) {
  var list = [];
  if (!Array.isArray(groups)) return list;
  for (var g = 0; g < groups.length; g++) {
    var items = groups[g] && typeof groups[g] === 'object' ? groups[g].items : null;
    if (!Array.isArray(items)) continue;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it && typeof it === 'object' && typeof it.key === 'string') list.push(it);
    }
  }
  return list;
}

/**
 * 在庫の計算（純粋）。{ <key>: { stock: number|null, order: bool } }。
 * arranged が null（配列でない）→ 全品目 { stock: null, order: false }。
 */
function stockCompute_(groups, arranged) {
  var result = {};
  var has = function (k) { return Object.prototype.hasOwnProperty.call(result, k); };
  var items = stockItemsOf_(groups);
  var thresholds = {};
  var caps = {};
  for (var i = 0; i < items.length; i++) {
    if (items[i].key === '__proto__' || has(items[i].key)) continue;
    result[items[i].key] = { stock: null, order: false };
    var t = items[i].threshold;
    thresholds[items[i].key] = typeof t === 'number' && Number.isInteger(t) ? t : null;
    caps[items[i].key] = typeof items[i].cap === 'number' && Number.isInteger(items[i].cap) ? items[i].cap : null;
  }
  if (!Array.isArray(arranged)) return result;
  var lib = stockLib_();
  var rows = [];
  for (var r = 1; r < arranged.length; r++) {
    var s = stockRowShape_(arranged[r], lib);
    // T76 発注・棚卸完了は在庫の数に入れない
    if (s === null || s.cancelled || !has(s.key) || stockIsMarkMove_(s.move)) continue;
    s.index = r;
    rows.push(s);
  }
  rows.sort(function (a, b) {
    if (a.at !== b.at) return a.at < b.at ? -1 : 1;
    return a.index - b.index;
  });
  for (var n = 0; n < rows.length; n++) {
    var e = result[rows[n].key];
    var cur = e.stock === null ? 0 : e.stock;
    if (rows[n].move === 'count') e.stock = rows[n].count;
    else if (rows[n].move === 'in') e.stock = cur + rows[n].count;
    else e.stock = cur - rows[n].count;
  }
  for (var k in result) {
    if (!has(k)) continue;
    // T66 目安以下で要発注（目安が 0 で在庫上限数が 1 以上でない品目は要発注にしない）
    result[k].order = stockIsOrder_(result[k].stock, thresholds[k], caps[k]);
  }
  return result;
}

/**
 * 一覧・返信の1品目の文（純粋）。`<item> <stock><unit>` か `<item> 記録なし` に（要発注・棚卸してください）を続ける。
 * unit が文字列でなければ ''。
 */
function stockItemLine_(entry, unit) {
  var e = entry && typeof entry === 'object' ? entry : {};
  var u = typeof unit === 'string' ? unit : '';
  var item = typeof e.item === 'string' ? e.item : '';
  var hasStock = typeof e.stock === 'number' && isFinite(e.stock);
  var text = item + ' ' + (hasStock ? e.stock + u : STOCK_NONE_);
  var marks = [];
  if (e.order === true) marks.push(STOCK_MARK_ORDER_);
  if (hasStock && e.stock < 0) marks.push(STOCK_MARK_RECOUNT_);
  if (marks.length > 0) text += '（' + marks.join(STOCK_MARK_JOINER_) + '）';
  return text;
}

/** エポックミリ秒 → JST の `M/D H:mm`（月・日・時は先頭の0なし、分は2桁）。数でない → ''。 */
function stockTimeLabel_(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return '';
  return stockAtLabel_(stockLib_().formatJst(ms));
}

/** 'yyyy-MM-dd HH:mm:ss' → `M/D H:mm`。 */
function stockAtLabel_(at) {
  var s = String(at);
  return Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10)) + ' ' + Number(s.slice(11, 13)) + ':' + s.slice(14, 16);
}

/** 要求の数として正しいか（安全な整数・in/out は 1〜999・count は 0〜999）。 */
function stockIsCount_(v, move) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v)) return false;
  // T76 棚卸完了の数はいつも 0（発注は in・out と同じ 1〜999）
  if (move === 'done') return v === 0;
  var min = move === 'count' ? 0 : 1;
  return v >= min && v <= STOCK_COUNT_MAX_;
}

/** 要求の形を確かめる。正しければ要求のオブジェクト、そうでなければ null。 */
function stockParseRequest_(e) {
  if (!e || typeof e !== 'object' || !e.postData || typeof e.postData !== 'object') return null;
  var contents = e.postData.contents;
  if (!stockIsText_(contents, 1, STOCK_MAX_BATCH_CONTENTS_LENGTH_)) return null;
  var req;
  try {
    req = JSON.parse(contents);
  } catch (parseError) {
    return null;
  }
  if (!req || typeof req !== 'object' || Array.isArray(req)) return null;
  if (STOCK_ACTIONS_.indexOf(req.action) === -1) return null;
  if (req.action !== 'stockBatch' && contents.length > STOCK_MAX_CONTENTS_LENGTH_) return null;
  if (!stockIsText_(req.idToken, 1, STOCK_MAX_ID_TOKEN_LENGTH_)) return null;
  if (req.action === 'stockRecord') {
    if (!stockIsText_(req.kind, 1, STOCK_MAX_KIND_LENGTH_)) return null;
    if (!stockIsText_(req.item, 1, STOCK_MAX_ITEM_LENGTH_)) return null;
    // T76 1件の記録は 棚卸完了（done）も受ける
    if (STOCK_MOVE_KEYS_.indexOf(req.move) === -1 && req.move !== 'done') return null;
    if (!stockIsCount_(req.count, req.move)) return null;
  }
  if (req.action === 'stockCancel') {
    if (!stockIsText_(req.kind, 1, STOCK_MAX_KIND_LENGTH_)) return null;
    if (typeof req.row !== 'number' || !Number.isSafeInteger(req.row) || req.row < 2) return null;
    if (typeof req.recordedAt !== 'string' || !STOCK_AT_PATTERN_.test(req.recordedAt)) return null;
    if (!stockIsText_(req.item, 1, STOCK_MAX_ITEM_LENGTH_)) return null;
  }
  if (req.action === 'stockBatch' && !stockIsBatchRequest_(req)) return null;
  if (req.action === 'stockJan' && !stockJanIsCode_(req.jan)) return null;
  return req;
}

/** stockBatch の要求の形（kind・move・entries）。entries の品目は正規化して '' でなく、要素のあいだで重ならない。 */
function stockIsBatchRequest_(req) {
  if (!stockIsText_(req.kind, 1, STOCK_MAX_KIND_LENGTH_)) return false;
  // T76 まとめての記録は 発注（order）も受ける
  if (STOCK_MOVE_KEYS_.indexOf(req.move) === -1 && req.move !== 'order') return false;
  var entries = req.entries;
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > STOCK_MAX_BATCH_ENTRIES_) return false;
  var lib = stockLib_();
  var keys = [];
  for (var i = 0; i < entries.length; i++) {
    var en = entries[i];
    if (!en || typeof en !== 'object' || Array.isArray(en)) return false;
    if (!stockIsText_(en.item, 1, STOCK_MAX_ITEM_LENGTH_)) return false;
    if (!stockIsCount_(en.count, req.move)) return false;
    var key = lib.normalizeText(en.item);
    if (key === '' || keys.indexOf(key) !== -1) return false;
    keys.push(key);
  }
  return true;
}

/** 例外をログ用の文字列にする（メッセージだけ）。 */
function stockErrorMessage_(err) {
  if (err && typeof err.message === 'string') return err.message;
  return String(err);
}

function stockError_() {
  return { result: 'error', message: STOCK_MSG_ERROR_ };
}

function stockNotReadyResponse_() {
  return { result: 'not_configured', message: STOCK_MSG_NOT_READY_ };
}

/** 準備ができていない種類の行番号のログ（1回の要求で1回だけ呼ぶ。rows が空なら何もしない）。 */
function stockWarnKindRows_(rows) {
  if (rows.length === 0) return;
  console.warn(STOCK_LOG_KIND_ROWS_HEAD_ + rows.join(STOCK_LINE_JOINER_) + STOCK_LOG_KIND_ROWS_TAIL_);
}

/** 1つの種類が準備できていない：行のログと NOT_READY。 */
function stockKindNotReady_(kind) {
  stockWarnKindRows_([kind.row]);
  return stockNotReadyResponse_();
}

/**
 * 全体の準備（記録画面の要求）。getKindValues → 使えれば { kinds }（種類1件以上）、
 * 使えなければ §0.2・§0.6 のログを出して { response: NOT_READY }。
 */
function stockPrepare_(deps) {
  var kv = deps.getKindValues();
  var status = kv && typeof kv === 'object' ? kv.status : null;
  if (status === 'no_id') {
    console.warn(STOCK_LOG_NO_ID_);
    return { response: stockNotReadyResponse_() };
  }
  if (status === 'open_failed') {
    console.error(STOCK_LOG_OPEN_FAILED_);
    return { response: stockNotReadyResponse_() };
  }
  if (status !== 'ok' && status !== 'no_sheet') throw new Error(STOCK_LOG_RESULT_);
  var parsed = status === 'ok' ? stockParseKinds_(kv.values) : { ready: false, kinds: [] };
  if (!parsed.ready) {
    console.warn(STOCK_LOG_KINDS_NOT_READY_);
    return { response: stockNotReadyResponse_() };
  }
  if (parsed.kinds.length === 0) {
    console.warn(STOCK_LOG_NO_KINDS_);
    return { response: stockNotReadyResponse_() };
  }
  return { kinds: parsed.kinds };
}

/** 種類の表の中から、キーが kind のキーと同じもの。なければ null。 */
function stockFindKind_(kinds, kind, lib) {
  var key = stockKindKey_(kind, lib);
  if (key === '') return null;
  for (var i = 0; i < kinds.length; i++) {
    if (kinds[i].key === key) return kinds[i];
  }
  return null;
}

/** 使える種類の品目のシートを読む。準備ができていれば groups、できていなければ null（使えない行は読まない）。 */
function stockReadKindItems_(kind, deps) {
  if (!kind.valid) return null;
  var parsed = stockParseItems_(deps.getSheetValues(kind.itemSheet));
  return parsed.ready ? parsed.groups : null;
}

/**
 * 一覧・返信の1つの種類（stockList と同じ読み方）。使えない行 → 読まない。品目のシートの準備ができていない →
 * 記録のシートを読まない。記録のシートの見出し不備 → 準備ができていない。
 * → { kind, unit, ready, groups: [{ label, items: [{ item, stock, order, url（あるときだけ）, lastIn（あるときだけ） }] }] }
 * T60 §0.3 nowMs が数のときだけ（stockList_ から）、取り消していない最後の入庫の日時 lastIn を足す（LINE の返信は2引数で呼ぶので付かない）。
 * T61 §0.3 品目の要発注の目安（stockParseItems_ の threshold）が整数のときだけ、最後に threshold を足す（どちらの道でも付く）。
 * T66 要発注で、在庫上限数があり、発注の数（stockOrderQty_）が 1 以上のときだけ、最後に orderQty を足す（どちらの道でも付く）。
 * T69 品目のシートに正しい注文コードのある品目だけ、最後に code を足す（どちらの道でも付く）。
 */
function stockKindEntry_(kind, deps, nowMs) {
  var notReady = { kind: kind.kind, unit: '', ready: false, groups: [] };
  var groups = stockReadKindItems_(kind, deps);
  if (groups === null) return notReady;
  var arranged = stockArrangeRecordValues_(deps.getSheetValues(kind.recordSheet));
  if (arranged === null) return notReady;
  var computed = stockCompute_(groups, arranged);
  var lastIns = typeof nowMs === 'number' ? stockLastIns_(arranged, stockLib_()) : null;
  // T76 発注済み（発注のあと入庫がまだの品目）と、前回の棚卸完了（どちらも nowMs が数のときだけ＝stockList_ から）
  var marks = typeof nowMs === 'number' ? stockMarks_(arranged, stockLib_()) : null;
  var out = [];
  for (var g = 0; g < groups.length; g++) {
    var items = [];
    for (var i = 0; i < groups[g].items.length; i++) {
      var it = groups[g].items[i];
      var one = Object.assign({ item: it.item, stock: computed[it.key].stock, order: computed[it.key].order }, typeof it.url === 'string' ? { url: it.url } : {});
      if (lastIns !== null && typeof lastIns[it.key] === 'string') one.lastIn = stockYearLabel_(lastIns[it.key], nowMs);
      if (typeof it.threshold === 'number' && Number.isInteger(it.threshold)) one.threshold = it.threshold;
      var qty = stockOrderQty_(one.order, one.stock, it.cap);
      if (qty !== null) one.orderQty = qty;
      // T69 注文コードのある品目だけ、最後に code（8けたの数字の字）
      if (typeof it.code === 'string') one.code = it.code;
      // T76 発注済みの品目だけ、最後に ordered（発注した日 `M/D`。違う年は `yyyy/M/D`）
      if (marks !== null && typeof marks.ordered[it.key] === 'string') one.ordered = stockDateLabel_(marks.ordered[it.key], nowMs);
      items.push(one);
    }
    out.push({ label: groups[g].label, items: items });
  }
  var entry = { kind: kind.kind, unit: kind.unit, ready: true, groups: out };
  // T76 棚卸完了の記録がある種類だけ、最後に lastDone（{ date, who, thisMonth }）
  if (marks !== null && marks.done !== null) {
    entry.lastDone = {
      date: stockDateLabel_(marks.done.at, nowMs), who: marks.done.who,
      thisMonth: marks.done.at.slice(0, 7) === stockLib_().formatJst(nowMs).slice(0, 7)
    };
  }
  return entry;
}

/** 品目の表の品目のうち、正規化した値が key のもの。なければ null。 */
function stockFindItem_(groups, key) {
  var items = stockItemsOf_(groups);
  for (var i = 0; i < items.length; i++) {
    if (items[i].key === key) return items[i];
  }
  return null;
}

/** §0.4 二重の記録の判定（純粋）。同じ userId・品目・動き・数の、取り消していない2分以内の記録があれば duplicated。 */
function stockDuplicateCheck_(values, key, move, count, userId, nowMs, lib) {
  if (!Array.isArray(values)) return { status: 'ok' };
  var since = lib.formatJst(nowMs - STOCK_DUPLICATE_WINDOW_MS_);
  for (var r = 1; r < values.length; r++) {
    var s = stockRowShape_(values[r], lib);
    if (s === null || s.cancelled) continue;
    if (s.userId === userId && s.key === key && s.move === move && s.count === count && s.at >= since) {
      return { status: 'duplicated' };
    }
  }
  return { status: 'ok' };
}

/** 取り消しの一覧の項目。 */
function stockMineItem_(kind, row, s) {
  return {
    kind: kind.kind, row: row, recordedAt: s.at, item: s.item, time: stockAtLabel_(s.at),
    label: stockLabel_(s.item, s.move, s.count, kind.unit)
  };
}

/** 1つの記録のシートの、自分の取り消せる記録（純粋）。{ s, index } の配列。 */
function stockMyRows_(values, userId, nowMs, lib) {
  if (!Array.isArray(values) || typeof userId !== 'string' || userId === '') return [];
  var since = lib.formatJst(nowMs - STOCK_CANCEL_WINDOW_MS_);
  var list = [];
  for (var r = 1; r < values.length; r++) {
    var s = stockRowShape_(values[r], lib);
    if (s === null || s.cancelled || s.userId !== userId || s.at < since) continue;
    list.push({ s: s, index: r });
  }
  return list;
}

/** 取り消してよいかの判定（純粋）。{ status: 'not_found' | 'already' | 'expired' } か { status: 'ok', item }。 */
function stockCancelCheck_(values, req, kind, userId, nowMs, lib) {
  var notFound = { status: 'not_found' };
  if (!Array.isArray(values)) return notFound;
  var index = req.row - 1;
  if (!(index >= 1 && index < values.length)) return notFound;
  var s = stockRowShape_(values[index], lib);
  if (s === null || typeof userId !== 'string' || userId === '' || s.userId !== userId) return notFound;
  if (s.at !== req.recordedAt || s.key !== lib.normalizeText(req.item)) return notFound;
  if (s.cancelled) return { status: 'already' };
  if (s.at < lib.formatJst(nowMs - STOCK_CANCEL_WINDOW_MS_)) return { status: 'expired' };
  return { status: 'ok', item: stockMineItem_(kind, req.row, s) };
}

/** stockList：種類ごとの残り。 */
function stockList_(kinds, name, nowMs, deps) {
  var out = [];
  var bad = [];
  for (var i = 0; i < kinds.length; i++) {
    var entry = stockKindEntry_(kinds[i], deps, nowMs);
    if (!entry.ready) bad.push(kinds[i].row);
    out.push(entry);
  }
  stockWarnKindRows_(bad);
  return { result: 'ok', name: name, asOf: stockTimeLabel_(nowMs), kinds: out };
}

/** stockRecord：その種類の記録のシートに1行書く。 */
function stockRecord_(kinds, req, name, userId, nowMs, deps, lib) {
  var kind = stockFindKind_(kinds, req.kind, lib);
  if (kind === null) return { result: 'invalid', message: STOCK_MSG_INVALID_KIND_ };
  var groups = stockReadKindItems_(kind, deps);
  if (groups === null) return stockKindNotReady_(kind);
  // T76 棚卸完了：品目は決まった印（全品目）・数 0。在庫の数は変わらない
  if (req.move === 'done') return stockRecordDone_(kind, name, userId, nowMs, deps, lib);
  var key = lib.normalizeText(req.item);
  var entry = stockFindItem_(groups, key);
  if (entry === null) return { result: 'invalid', message: STOCK_MSG_INVALID_ITEM_ };
  var row = [lib.formatJst(nowMs), name, entry.item, STOCK_MOVE_WORDS_[req.move], req.count, userId];
  var label = stockLabel_(entry.item, req.move, req.count, kind.unit);
  var r = deps.appendRecordRow(kind.recordSheet, row, function (values) {
    return stockDuplicateCheck_(values, key, req.move, req.count, userId, nowMs, lib);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'not_ready') return stockKindNotReady_(kind);
  if (status === 'duplicated') return { result: 'duplicated', message: STOCK_MSG_DUPLICATED_PREFIX_ + label };
  if (status !== 'ok' || !Array.isArray(r.values)) throw new Error(STOCK_LOG_RESULT_);
  var computed = stockCompute_(groups, r.values)[key];
  return {
    result: 'ok',
    message: STOCK_MSG_RECORDED_PREFIX_ + label,
    kind: kind.kind,
    unit: kind.unit,
    item: entry.item,
    stock: computed.stock,
    order: req.move === 'out' && computed.order,
    threshold: entry.threshold
  };
}

/**
 * T76 棚卸完了の記録（stockRecord の move が done）。その種類の記録のシートに `全品目 棚卸完了 0` の1行を書く（二重の決まりは今と同じ）。
 * → { result: 'ok', message: `記録しました：<種類> 棚卸完了`, kind, unit, item: '全品目', move: 'done', stock: null }
 */
function stockRecordDone_(kind, name, userId, nowMs, deps, lib) {
  var item = STOCK_DONE_ITEM_;
  var key = lib.normalizeText(item);
  var row = [lib.formatJst(nowMs), name, item, STOCK_MARK_MOVE_WORDS_.done, 0, userId];
  var label = kind.kind + ' ' + STOCK_MARK_MOVE_WORDS_.done;
  var r = deps.appendRecordRow(kind.recordSheet, row, function (values) {
    return stockDuplicateCheck_(values, key, 'done', 0, userId, nowMs, lib);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'not_ready') return stockKindNotReady_(kind);
  if (status === 'duplicated') return { result: 'duplicated', message: STOCK_MSG_DUPLICATED_PREFIX_ + label };
  if (status !== 'ok' || !Array.isArray(r.values)) throw new Error(STOCK_LOG_RESULT_);
  return { result: 'ok', message: STOCK_MSG_RECORDED_PREFIX_ + label, kind: kind.kind, unit: kind.unit, item: item, move: 'done', stock: null };
}

/** stockMine：使える種類すべての記録のシートから、自分の取り消せる記録（新しい順・最大50件）。 */
function stockMine_(kinds, userId, nowMs, deps, lib) {
  var all = [];
  var bad = [];
  for (var i = 0; i < kinds.length; i++) {
    if (!kinds[i].valid) {
      bad.push(kinds[i].row);
      continue;
    }
    var values = stockArrangeRecordValues_(deps.getSheetValues(kinds[i].recordSheet));
    if (values === null) {
      bad.push(kinds[i].row);
      continue;
    }
    var rows = stockMyRows_(values, userId, nowMs, lib);
    for (var j = 0; j < rows.length; j++) {
      all.push({ kind: kinds[i], kindIndex: i, s: rows[j].s, index: rows[j].index });
    }
  }
  stockWarnKindRows_(bad);
  all.sort(function (a, b) {
    if (a.s.at !== b.s.at) return a.s.at > b.s.at ? -1 : 1;
    if (a.kindIndex !== b.kindIndex) return a.kindIndex - b.kindIndex;
    return a.index - b.index;
  });
  var records = all.slice(0, STOCK_MAX_MINE_).map(function (x) { return stockMineItem_(x.kind, x.index + 1, x.s); });
  return { result: 'ok', records: records };
}

// T60 §0.2 履歴の日数（応答の days）
var STOCK_HISTORY_DAYS_ = 30;
// T60 §0.2 履歴の期間（30日のミリ秒。記録日時がこの分だけ前の時刻以上の行）
var STOCK_HISTORY_WINDOW_MS_ = 2592000000;
// T60 §0.2 履歴の件数の上限（新しい方から）
var STOCK_HISTORY_MAX_ = 2000;

/** T60 §0.3 'yyyy-MM-dd HH:mm:ss' → nowMs と同じ年なら `M/D H:mm`、違う年なら `yyyy/M/D H:mm`。 */
function stockYearLabel_(at, nowMs) {
  var s = String(at);
  var year = s.slice(0, 4);
  return (year === stockLib_().formatJst(nowMs).slice(0, 4) ? '' : year + '/') + stockAtLabel_(s);
}

/**
 * T60 §0.3 並べた記録のシートの値（純粋）→ 品目のキーごとの、取り消していない最後の入庫の記録日時（Object.create(null) の表）。
 * 棚卸・出庫は数えない。同じ日時はシートの下の行（字は同じ）。
 */
function stockLastIns_(arranged, lib) {
  var last = Object.create(null);
  if (!Array.isArray(arranged)) return last;
  for (var r = 1; r < arranged.length; r++) {
    var s = stockRowShape_(arranged[r], lib);
    if (s === null || s.cancelled || s.move !== 'in') continue;
    if (typeof last[s.key] !== 'string' || s.at >= last[s.key]) last[s.key] = s.at;
  }
  return last;
}

/** T76 'yyyy-MM-dd HH:mm:ss' → nowMs と同じ年なら `M/D`、違う年なら `yyyy/M/D`。 */
function stockDateLabel_(at, nowMs) {
  var s = String(at);
  var year = s.slice(0, 4);
  return (year === stockLib_().formatJst(nowMs).slice(0, 4) ? '' : year + '/') + Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10));
}

/**
 * T76 並べた記録のシートの値（純粋）→ { ordered, done }。取り消した行・形の違う行は見ない。日時の順（同じ日時はシートの下の行が後）に読む。
 * - ordered：品目のキーごとの、最後の発注の記録日時（Object.create(null) の表）。その発注のあとに入庫の記録があれば入れない。
 * - done：最後の棚卸完了の記録 { at, who }（who は「記録した人」の列。ユーザーIDの形なら ''）。なければ null。
 */
function stockMarks_(arranged, lib) {
  var ordered = Object.create(null);
  var done = null;
  if (!Array.isArray(arranged)) return { ordered: ordered, done: done };
  var rows = [];
  for (var r = 1; r < arranged.length; r++) {
    var s = stockRowShape_(arranged[r], lib);
    if (s === null || s.cancelled) continue;
    if (s.move !== 'in' && !stockIsMarkMove_(s.move)) continue;
    rows.push({ s: s, index: r });
  }
  rows.sort(function (a, b) {
    if (a.s.at !== b.s.at) return a.s.at < b.s.at ? -1 : 1;
    return a.index - b.index;
  });
  for (var n = 0; n < rows.length; n++) {
    var x = rows[n].s;
    if (x.move === 'order') ordered[x.key] = x.at;
    else if (x.move === 'in') delete ordered[x.key];
    else {
      var who = stockCell_(arranged[rows[n].index][1]);
      done = { at: x.at, who: STOCK_WHO_USER_ID_PATTERN_.test(who) ? '' : who };
    }
  }
  return { ordered: ordered, done: done };
}

/**
 * T60 §0.2 1つの記録のシートの並べた値（純粋）→ 記録日時が since 以上の行（取り消した行も含む。形の違う行は除く）。
 * { s, index, who } の配列（シートの上の行から）。who は「記録した人」の列で、ユーザーIDの形なら ''。
 */
function stockHistoryRows_(arranged, since, lib) {
  var list = [];
  if (!Array.isArray(arranged)) return list;
  for (var r = 1; r < arranged.length; r++) {
    var s = stockRowShape_(arranged[r], lib);
    if (s === null || s.at < since) continue;
    var who = stockCell_(arranged[r][1]);
    if (STOCK_WHO_USER_ID_PATTERN_.test(who)) who = '';
    list.push({ s: s, index: r, who: who });
  }
  return list;
}

/**
 * T60 §0.2 stockHistory：使える種類すべての記録のシートから、全員の30日以内の記録（新しい順 → 種類の表の順 → 下の行が先。
 * 最大2000件）。読むだけ（書き込み・ロック・品目のシート・「メンバー」シートは使わない）。
 */
function stockHistory_(kinds, nowMs, deps, lib) {
  var since = lib.formatJst(nowMs - STOCK_HISTORY_WINDOW_MS_);
  var heads = [];
  var all = [];
  var bad = [];
  for (var i = 0; i < kinds.length; i++) {
    var values = kinds[i].valid ? stockArrangeRecordValues_(deps.getSheetValues(kinds[i].recordSheet)) : null;
    heads.push({ kind: kinds[i].kind, unit: kinds[i].unit, ready: values !== null });
    if (values === null) {
      bad.push(kinds[i].row);
      continue;
    }
    var rows = stockHistoryRows_(values, since, lib);
    for (var j = 0; j < rows.length; j++) {
      all.push({ kind: kinds[i], kindIndex: i, s: rows[j].s, index: rows[j].index, who: rows[j].who });
    }
  }
  stockWarnKindRows_(bad);
  all.sort(function (a, b) {
    if (a.s.at !== b.s.at) return a.s.at > b.s.at ? -1 : 1;
    if (a.kindIndex !== b.kindIndex) return a.kindIndex - b.kindIndex;
    return b.index - a.index;
  });
  var records = all.slice(0, STOCK_HISTORY_MAX_).map(function (x) {
    return {
      kind: x.kind.kind, at: x.s.at, time: stockYearLabel_(x.s.at, nowMs), item: x.s.item, move: x.s.move,
      count: x.s.count, who: x.who, cancelled: x.s.cancelled
    };
  });
  return {
    result: 'ok', asOf: stockTimeLabel_(nowMs), days: STOCK_HISTORY_DAYS_, kinds: heads, records: records,
    truncated: all.length > STOCK_HISTORY_MAX_
  };
}

/** stockCancel：その種類の記録のシートの取消の列に「日時 名前」を書く。 */
function stockCancel_(kinds, req, name, userId, nowMs, deps, lib) {
  var kind = stockFindKind_(kinds, req.kind, lib);
  if (kind === null) return { result: 'stale', message: STOCK_MSG_STALE_NOT_FOUND_ };
  var groups = stockReadKindItems_(kind, deps);
  if (groups === null) return stockKindNotReady_(kind);
  var mark = lib.formatJst(nowMs) + ' ' + name;
  var r = deps.cancelRecordRow(kind.recordSheet, req.row, mark, function (values) {
    return stockCancelCheck_(values, req, kind, userId, nowMs, lib);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'ok' && r.item && typeof r.item === 'object' && Array.isArray(r.values)) {
    var computed = stockCompute_(groups, r.values);
    var key = lib.normalizeText(r.item.item);
    var stock = Object.prototype.hasOwnProperty.call(computed, key) ? computed[key].stock : null;
    return {
      result: 'ok',
      message: STOCK_MSG_CANCELLED_PREFIX_ + r.item.label + '（' + r.item.time + ' の記録）',
      kind: kind.kind,
      unit: kind.unit,
      item: r.item.item,
      stock: stock
    };
  }
  if (status === 'not_found') return { result: 'stale', message: STOCK_MSG_STALE_NOT_FOUND_ };
  if (status === 'already') return { result: 'stale', message: STOCK_MSG_STALE_ALREADY_ };
  if (status === 'expired') return { result: 'stale', message: STOCK_MSG_STALE_EXPIRED_ };
  if (status === 'not_ready') return stockKindNotReady_(kind);
  throw new Error(STOCK_LOG_RESULT_);
}

/** 二重の判定の戻り値の indexes が、0 以上 n 未満の整数の、狭義の昇順の1個以上の配列か。 */
function stockIsBatchIndexes_(indexes, n) {
  if (!Array.isArray(indexes) || indexes.length === 0) return false;
  for (var i = 0; i < indexes.length; i++) {
    var x = indexes[i];
    if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x >= n) return false;
    if (i > 0 && x <= indexes[i - 1]) return false;
  }
  return true;
}

/**
 * stockBatch（T37）：その種類の記録のシートに、entries の順の行を1回でまとめて書く。全部書くか全部書かない。
 * 1件でも二重（stockDuplicateCheck_ と同じ判定）に当たれば、どれも書かない。
 */
function stockBatch_(kinds, req, name, userId, nowMs, deps, lib) {
  var kind = stockFindKind_(kinds, req.kind, lib);
  if (kind === null) return { result: 'invalid', message: STOCK_MSG_INVALID_KIND_ };
  var groups = stockReadKindItems_(kind, deps);
  if (groups === null) return stockKindNotReady_(kind);
  var at = lib.formatJst(nowMs);
  // T76 発注（order）もまとめて書く（在庫の数は変わらない）
  var word = stockMoveWord_(req.move);
  var list = [];
  for (var i = 0; i < req.entries.length; i++) {
    var key = lib.normalizeText(req.entries[i].item);
    var entry = stockFindItem_(groups, key);
    if (entry === null) return { result: 'invalid', message: STOCK_MSG_INVALID_ITEM_ };
    list.push({ key: key, item: entry.item, count: req.entries[i].count });
  }
  var rows = list.map(function (x) { return [at, name, x.item, word, x.count, userId]; });
  var r = deps.appendRecordRows(kind.recordSheet, rows, function (values) {
    var hits = [];
    for (var j = 0; j < list.length; j++) {
      if (stockDuplicateCheck_(values, list[j].key, req.move, list[j].count, userId, nowMs, lib).status === 'duplicated') hits.push(j);
    }
    return hits.length > 0 ? { status: 'duplicated', indexes: hits } : { status: 'ok' };
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'not_ready') return stockKindNotReady_(kind);
  if (status === 'duplicated') {
    if (!stockIsBatchIndexes_(r.indexes, list.length)) throw new Error(STOCK_LOG_RESULT_);
    var labels = r.indexes.slice(0, STOCK_BATCH_DUPLICATED_SHOWN_).map(function (x) {
      return stockLabel_(list[x].item, req.move, list[x].count, kind.unit);
    });
    var message = STOCK_MSG_BATCH_DUPLICATED_PREFIX_ + labels.join(STOCK_LINE_JOINER_);
    if (r.indexes.length > STOCK_BATCH_DUPLICATED_SHOWN_) {
      message += STOCK_MSG_BATCH_DUPLICATED_OTHER_HEAD_ + (r.indexes.length - STOCK_BATCH_DUPLICATED_SHOWN_) +
        STOCK_MSG_BATCH_DUPLICATED_OTHER_TAIL_;
    }
    return { result: 'duplicated', message: message };
  }
  if (status !== 'ok' || !Array.isArray(r.values)) throw new Error(STOCK_LOG_RESULT_);
  var computed = stockCompute_(groups, r.values);
  return {
    result: 'ok',
    message: STOCK_MSG_BATCH_PREFIX_ + kind.kind + ' ' + word + ' ' + list.length + STOCK_MSG_BATCH_TAIL_,
    kind: kind.kind,
    unit: kind.unit,
    move: req.move,
    results: list.map(function (x) {
      return { item: x.item, count: x.count, stock: computed[x.key].stock, order: req.move === 'out' && computed[x.key].order };
    })
  };
}

/** 確認の手順（RecordForm.js の recordFormSteps_ と同じ順・同じ応答）→ 全体の準備 → 各アクションへ。 */
function stockSteps_(req, deps, lib) {
  var channelId = deps.getChannelId();
  if (typeof channelId !== 'string' || !STOCK_CHANNEL_ID_PATTERN_.test(channelId)) {
    console.warn(STOCK_LOG_NO_CHANNEL_ID_);
    return { result: 'not_configured', message: STOCK_MSG_NOT_CONFIGURED_ };
  }
  var nowMs = deps.now();
  var v = deps.verifyIdToken(req.idToken, channelId, nowMs);
  if (!v || v.ok !== true) {
    if (v && v.reason === 'invalid') {
      console.warn(STOCK_LOG_DENIED_);
      return { result: 'denied', message: STOCK_MSG_DENIED_ };
    }
    console.error(STOCK_LOG_ERROR_PREFIX_ + STOCK_LOG_VERIFY_ERROR_);
    return stockError_();
  }
  var settings = lib.parseSettingValues(deps.getSettingValues());
  if (settings.notifyGroupId === null) {
    console.warn(STOCK_LOG_NO_GROUP_ID_);
    return { result: 'not_configured', message: STOCK_MSG_NOT_CONFIGURED_ };
  }
  var m = deps.getGroupMember(settings.notifyGroupId, v.userId);
  if (!m || m.ok !== true) {
    console.error(STOCK_LOG_ERROR_PREFIX_ + STOCK_LOG_MEMBER_ERROR_);
    return stockError_();
  }
  if (m.member !== true) {
    console.warn(STOCK_LOG_FORBIDDEN_);
    return { result: 'forbidden', message: STOCK_MSG_FORBIDDEN_ };
  }
  var name;
  if (typeof m.displayName === 'string' && m.displayName.trim() !== '') name = m.displayName;
  else if (typeof v.name === 'string' && v.name.trim() !== '') name = v.name;
  else name = v.userId;
  var prepared = stockPrepare_(deps);
  if (prepared.response) return prepared.response;
  // T56 §0.5 記録・まとめて記録・取り消しの名前は「メンバー」シートの登録名（なければ今までどおり）
  if (req.action !== 'stockList' && req.action !== 'stockMine' && req.action !== 'stockJan' && req.action !== 'stockJanTable' && req.action !== 'stockHistory') {
    name = stockWhoName_(deps, v.userId, name);
  }
  var kinds = prepared.kinds;
  if (req.action === 'stockList') return stockList_(kinds, name, nowMs, deps);
  if (req.action === 'stockRecord') return stockRecord_(kinds, req, name, v.userId, nowMs, deps, lib);
  if (req.action === 'stockMine') return stockMine_(kinds, v.userId, nowMs, deps, lib);
  if (req.action === 'stockHistory') return stockHistory_(kinds, nowMs, deps, lib);
  if (req.action === 'stockBatch') return stockBatch_(kinds, req, name, v.userId, nowMs, deps, lib);
  if (req.action === 'stockJan' || req.action === 'stockJanTable') return (req.action === 'stockJan' ? stockJan_ : stockJanTable_)(kinds, req, deps, lib);
  return stockCancel_(kinds, req, name, v.userId, nowMs, deps, lib);
}

/** T56 §0.2 ユーザーIDの形（RecordForm.js・Handler.js と同じ）。 */
var STOCK_WHO_USER_ID_PATTERN_ = /^U[0-9a-f]{32}$/;

/** T56 §0.2 登録名の長さの上限（記録画面の人の名前の 30 文字にそろえる）。 */
var STOCK_WHO_MAX_NAME_ = 30;

/** T56 §0.2 登録名に入っていてはいけない制御文字。 */
var STOCK_WHO_CONTROL_PATTERN_ = /[\u0000-\u001F\u007F]/;

/**
 * T56 §0.2 使える登録名（純粋。RecordForm.js の recordFormWhoNameOf_ と同じ決まり）。values は「メンバー」シートの
 * 並べ替えた値（[名前, ユーザーID, 登録日時]）。2行目から、ユーザーIDのセルが userId と同じ一番上の行の名前
 * （先頭の ' を1文字除き前後の空白を除く）が 1〜30 文字で制御文字を含まないときだけその名前、ほかは ''。例外を投げない。
 */
function stockWhoNameOf_(values, userId) {
  function cell(v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    if (s.charAt(0) === "'") s = s.slice(1);
    return s.trim();
  }
  try {
    if (!Array.isArray(values) || typeof userId !== 'string' || !STOCK_WHO_USER_ID_PATTERN_.test(userId)) return '';
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (!Array.isArray(row) || cell(row[1]) !== userId) continue;
      var name = cell(row[0]);
      if (name.length < 1 || name.length > STOCK_WHO_MAX_NAME_ || STOCK_WHO_CONTROL_PATTERN_.test(name)) return '';
      return name;
    }
  } catch (err) {
    return '';
  }
  return '';
}

/**
 * T56 §0.5 在庫の記録に書く名前。deps.getMemberValues が関数で userId の形が合うときだけ1回呼び、使える登録名があればそれ、
 * なければ fallback（今までの名前）。呼び出しの例外も fallback（ログは出さない）。
 */
function stockWhoName_(deps, userId, fallback) {
  if (!deps || typeof deps.getMemberValues !== 'function') return fallback;
  if (typeof userId !== 'string' || !STOCK_WHO_USER_ID_PATTERN_.test(userId)) return fallback;
  var values;
  try {
    values = deps.getMemberValues();
  } catch (err) {
    return fallback;
  }
  var name = stockWhoNameOf_(values, userId);
  return name !== '' ? name : fallback;
}

/** 在庫の画面の要求1件を処理し、応答のオブジェクトを返す。外部作用はすべて deps 経由。例外を投げない。 */
function stockProcess_(e, deps) {
  var req = stockParseRequest_(e);
  if (req === null) return { result: 'invalid', message: STOCK_MSG_INVALID_REQUEST_ };
  try {
    return stockSteps_(req, deps, stockLib_());
  } catch (err) {
    console.error(STOCK_LOG_ERROR_PREFIX_ + stockErrorMessage_(err));
    return stockError_();
  }
}

/**
 * §0.2 在庫のスプレッドシートの開き方。返す関数は、最初に呼ばれたときに1回だけ ID を読んで開き、
 * 以後は同じ結果 { status: 'ok' | 'no_id' | 'open_failed', spreadsheet } を返す（ログは出さない）。
 */
function stockOpener_() {
  var state = null;
  return function () {
    if (state !== null) return state;
    var id = stockSpreadsheetId_(PropertiesService.getScriptProperties().getProperty('STOCK_SPREADSHEET_ID'));
    if (id === null) {
      state = { status: 'no_id', spreadsheet: null };
      return state;
    }
    var ss = null;
    try {
      ss = SpreadsheetApp.openById(id);
    } catch (openError) {
      ss = null;
    }
    state = ss ? { status: 'ok', spreadsheet: ss } : { status: 'open_failed', spreadsheet: null };
    return state;
  };
}

/**
 * 在庫の置き場の5つの deps。T71：スクリプト プロパティ STOCK_STORE が supabase なら Supabase（このファイルの T71 の部分）、
 * そうでなければ今までどおり在庫のスプレッドシート。
 */
function stockSheetDeps_() {
  var store = typeof stockStoreDepsOrNull_ === 'function' ? stockStoreDepsOrNull_() : null;
  return store !== null ? store : stockSheetOnlyDeps_();
}

/** 在庫のスプレッドシートの5つの deps（§0.6・T37。1回の要求の間、同じスプレッドシートを使い回す）。 */
function stockSheetOnlyDeps_() {
  var open = stockOpener_();
  return {
    getKindValues: function () {
      var s = open();
      if (s.status !== 'ok') return { status: s.status };
      var sheet = s.spreadsheet.getSheetByName(STOCK_KIND_SHEET_);
      if (!sheet) return { status: 'no_sheet' };
      return { status: 'ok', values: sheet.getDataRange().getValues() };
    },
    getSheetValues: function (name) {
      var s = open();
      if (s.status !== 'ok') return null;
      var sheet = s.spreadsheet.getSheetByName(name);
      if (!sheet) return null;
      return sheet.getDataRange().getValues();
    },
    appendRecordRow: function (sheetName, row, check) { return stockAppendRecordRow_(open, sheetName, row, check); },
    cancelRecordRow: function (sheetName, row, mark, check) { return stockCancelRecordRow_(open, sheetName, row, mark, check); },
    appendRecordRows: function (sheetName, rows, check) { return stockAppendRecordRows_(open, sheetName, rows, check); }
  };
}

/**
 * T62 なえログのログインで、記録画面（除草・在庫）を使えるようにする。
 *
 * なえログ（苗づくりの記録のアプリ）の画面にはめ込んで開いたとき、記録画面は LINE のログインをせず、
 * なえログの合言葉を idToken の欄に `naelog.<合言葉>` の形で送ってくる。
 * この合言葉を、なえログの窓口（スクリプト プロパティ NAELOG_API_URL。GET ?api=whoami&token=…）に問い合わせて、
 * ログインした社員の名前を受け取る。受け取れたら、その人を「通知グループの一員」と同じに扱う。
 *
 * - userId は、名前から作った決まった値（U＋32桁の16進）。同じ人はいつも同じ値になるので、自分の記録の取り消しができる。
 *   LINE の本物の userId とは別の値なので、LINE で入れた記録とは別の人として数える。
 * - LINE の中から開いたとき（idToken が naelog. で始まらないとき）は、今までどおり LINE に確かめる（deps をそのまま呼ぶ）。
 * - NAELOG_API_URL がない・形がおかしいときは、なえログの合言葉を受け付けない（error）。
 * - 問い合わせの結果は、合言葉ごとに 10 分だけ覚える（毎回なえログへ聞くと遅いので）。
 * - 記録（route=record）にも在庫（route=stock）にも、deps の verifyIdToken・getGroupMember を包む形で入れる（stockNaelogDeps_）。
 *   RecordForm.js・LineClient.js は変えない。記録の方は、Main.js が timer.wrap に重ねて渡す（stockNaelogTimer_）。
 */
var STOCK_NAELOG_PREFIX_ = 'naelog.';
var STOCK_NAELOG_URL_PROP_ = 'NAELOG_API_URL';
var STOCK_NAELOG_URL_PATTERN_ = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;
var STOCK_NAELOG_TOKEN_PATTERN_ = /^[A-Za-z0-9_-]{1,2000}\.[A-Za-z0-9_-]{1,200}$/;
var STOCK_NAELOG_NAME_MAX_ = 100;
var STOCK_NAELOG_CACHE_PREFIX_ = 'naelogWho1_';
var STOCK_NAELOG_CACHE_TTL_S_ = 600;

/** idToken が、なえログの合言葉の形（naelog. で始まる文字列）か（純粋）。 */
function stockNaelogIsToken_(idToken) {
  return typeof idToken === 'string' && idToken.indexOf(STOCK_NAELOG_PREFIX_) === 0;
}

/** 16進にする（純粋）。bytes は -128〜255 の数の配列。 */
function stockNaelogHex_(bytes) {
  var out = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] & 255;
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}

/** 名前から決まった userId（U＋32桁の16進）を作る（純粋）。md5 は、文字列（UTF-8）の MD5 を数の配列で返す関数。 */
function stockNaelogUserId_(name, md5) {
  return 'U' + stockNaelogHex_(md5('naelog\n' + name));
}

/**
 * なえログの窓口（whoami）の応答を解釈する（純粋）。
 * 200 で { ok: true, state: { name } } → { ok: true, userId, name }。
 * 200 で ok でない（合言葉がまちがい・期限切れ・一覧から外れた）→ invalid。それ以外 → error。
 */
function stockNaelogParse_(code, bodyText, md5) {
  if (code !== 200) return { ok: false, reason: 'error' };
  var body;
  try {
    body = JSON.parse(bodyText);
  } catch (e) {
    return { ok: false, reason: 'error' };
  }
  if (body === null || typeof body !== 'object') return { ok: false, reason: 'error' };
  if (body.ok !== true) return { ok: false, reason: 'invalid' };
  var st = body.state;
  if (st === null || typeof st !== 'object' || typeof st.name !== 'string') return { ok: false, reason: 'error' };
  var name = st.name.trim();
  if (name === '' || name.length > STOCK_NAELOG_NAME_MAX_) return { ok: false, reason: 'error' };
  return { ok: true, userId: stockNaelogUserId_(name, md5), name: name };
}

/**
 * なえログの合言葉（naelog.<合言葉>）を確かめる（GAS の呼び出しは io で受け取る。例外を投げない）。
 * io：getUrl()・cacheGet(key)・cachePut(key, text)・fetch(url) → { code, text }・md5(text)・sha256(text)。
 * 成功 → { ok: true, userId, name }、合言葉がだめ → invalid、設定なし・通信の失敗 → error。
 */
function stockNaelogCheck_(idToken, io) {
  try {
    var token = String(idToken).slice(STOCK_NAELOG_PREFIX_.length);
    if (!STOCK_NAELOG_TOKEN_PATTERN_.test(token)) return { ok: false, reason: 'invalid' };
    var url = io.getUrl();
    if (typeof url !== 'string' || !STOCK_NAELOG_URL_PATTERN_.test(url)) return { ok: false, reason: 'error' };
    var key = STOCK_NAELOG_CACHE_PREFIX_ + stockNaelogHex_(io.sha256(url + '\n' + token));
    var hit = null;
    try {
      hit = io.cacheGet(key);
    } catch (e1) {
      hit = null;
    }
    if (typeof hit === 'string' && hit !== '') {
      try {
        var kept = JSON.parse(hit);
        if (kept && typeof kept.userId === 'string' && /^U[0-9a-f]{32}$/.test(kept.userId) && typeof kept.name === 'string' && kept.name !== '') {
          return { ok: true, userId: kept.userId, name: kept.name };
        }
      } catch (e2) {
        // 読めない覚えは使わない
      }
    }
    var res = io.fetch(url + '?api=whoami&token=' + encodeURIComponent(token));
    var v = stockNaelogParse_(res.code, res.text, io.md5);
    if (v.ok === true) {
      try {
        io.cachePut(key, JSON.stringify({ userId: v.userId, name: v.name }));
      } catch (e3) {
        // 覚えられなくても続ける
      }
    }
    return v;
  } catch (e) {
    return { ok: false, reason: 'error' };
  }
}

/** GAS：なえログの合言葉を、なえログの窓口に確かめる。 */
function stockNaelogVerify_(idToken) {
  return stockNaelogCheck_(idToken, {
    getUrl: function () { return PropertiesService.getScriptProperties().getProperty(STOCK_NAELOG_URL_PROP_); },
    cacheGet: function (key) { return CacheService.getScriptCache().get(key); },
    cachePut: function (key, text) { CacheService.getScriptCache().put(key, text, STOCK_NAELOG_CACHE_TTL_S_); },
    fetch: function (url) {
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      return { code: res.getResponseCode(), text: res.getContentText() };
    },
    md5: function (text) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text, Utilities.Charset.UTF_8); },
    sha256: function (text) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8); }
  });
}

/**
 * deps の verifyIdToken・getGroupMember を包む（ほかの deps はそのまま。同じ deps を返す）。
 * idToken がなえログの合言葉なら check(idToken) に確かめ、確かめた人は、この受付の間「通知グループの一員」として扱う。
 * それ以外は、元の deps をそのまま呼ぶ。check がなければ GAS の stockNaelogVerify_。
 */
function stockNaelogDeps_(deps, check) {
  if (deps === null || typeof deps !== 'object') return deps;
  var verify = deps.verifyIdToken;
  var member = deps.getGroupMember;
  var ask = typeof check === 'function' ? check : stockNaelogVerify_;
  var seen = {};
  deps.verifyIdToken = function (idToken, channelId, nowMs) {
    if (!stockNaelogIsToken_(idToken)) return verify(idToken, channelId, nowMs);
    var v = ask(idToken);
    if (v && v.ok === true && typeof v.userId === 'string' && typeof v.name === 'string') seen[v.userId] = v.name;
    return v;
  };
  deps.getGroupMember = function (groupId, userId) {
    if (typeof userId === 'string' && Object.prototype.hasOwnProperty.call(seen, userId)) {
      return { ok: true, member: true, displayName: seen[userId] };
    }
    return member(groupId, userId);
  };
  return deps;
}

/** 記録（route=record）用：timer（なくてもよい）の wrap に、stockNaelogDeps_ を重ねた timer を返す。done などは元の timer のものを使う。 */
function stockNaelogTimer_(timer, check) {
  var inner = timer && typeof timer.wrap === 'function' ? function (deps) { return timer.wrap(deps); } : function (deps) { return deps; };
  return { wrap: function (deps) { return inner(stockNaelogDeps_(deps, check)); } };
}

/** doPost の route=stock の入口。GAS の deps を組み立て、応答を JSON で返す。例外を投げない。 */
function stockDoPost_(e, timer) {
  var result, wrap = timer && typeof timer.wrap === 'function' ? timer.wrap : function (deps) { return deps; };
  try {
    var sheetDeps = stockSheetDeps_();
    // T62 なえログの合言葉も受け付ける（verifyIdToken・getGroupMember を包む）
    result = stockProcess_(e, wrap(stockNaelogDeps_({
      getChannelId: function () { return PropertiesService.getScriptProperties().getProperty('LIFF_CHANNEL_ID'); },
      verifyIdToken: function (idToken, channelId, nowMs) { return verifyIdToken_(idToken, channelId, nowMs); },
      getSettingValues: function () { return readSettingValues_(); },
      getGroupMember: function (groupId, userId) { return fetchGroupMemberCached_(groupId, userId); },
      now: function () { return Date.now(); },
      getKindValues: sheetDeps.getKindValues,
      getSheetValues: sheetDeps.getSheetValues,
      appendRecordRow: sheetDeps.appendRecordRow,
      cancelRecordRow: sheetDeps.cancelRecordRow,
      appendRecordRows: sheetDeps.appendRecordRows,
      getJanConfig: function () { return stockJanReadConfig_(); },
      fetchJan: function (request) { return stockJanFetch_(request); },
      getMemberValues: function () { return readMemberValues_(); }
    })));
  } catch (err) {
    console.error(STOCK_LOG_ERROR_PREFIX_ + stockErrorMessage_(err));
    result = stockError_();
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

/** 書く値の文字（"'" + 値。null・undefined は ''）。 */
function stockText_(v) {
  return "'" + (v === null || v === undefined ? '' : String(v));
}

/** ロックの中で、在庫のスプレッドシートの記録のシートを見出しまで確かめる。使えなければ null。 */
function stockLockedRecordSheet_(open, sheetName) {
  var s = open();
  if (s.status !== 'ok') return null;
  var sheet = s.spreadsheet.getSheetByName(sheetName);
  if (!sheet) return null;
  var values = sheet.getDataRange().getValues();
  var cols = values.length > 0 ? stockColumns_(values[0], STOCK_RECORD_HEADERS_) : null;
  if (cols === null) return null;
  return { sheet: sheet, values: values, cols: cols };
}

/**
 * 記録のシート sheetName に1行（row：[記録日時, 記録した人, 品目, 動き, 数, userId]）を書く。スクリプトロックで排他。
 * スプレッドシートが開けていない・シートがない・見出し不備 → { status: 'not_ready' }（check を呼ばない・書かない）。
 * ロックの中で並べた値を check に渡し、戻り値の status が 'ok' なら書いて { status: 'ok', values: 並べた値＋書いた行 }。
 * それ以外は check の戻り値をそのまま返す。
 */
function stockAppendRecordRow_(open, sheetName, row, check) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var t = stockLockedRecordSheet_(open, sheetName);
    if (t === null) return { status: 'not_ready' };
    var cols = t.cols;
    var arranged = stockArrangeRecordValues_(t.values);
    var r = check(arranged);
    if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
    var src = Array.isArray(row) ? row : [];
    var out = [];
    var width = Math.max.apply(null, cols) + 1;
    for (var w = 0; w < width; w++) out.push('');
    out[cols[0]] = stockText_(src[0]);
    out[cols[1]] = stockText_(src[1]);
    out[cols[2]] = stockText_(src[2]);
    out[cols[3]] = stockText_(src[3]);
    out[cols[4]] = src[4];
    out[cols[5]] = stockText_(src[5]);
    out[cols[6]] = '';
    t.sheet.appendRow(out);
    return { status: 'ok', values: arranged.concat([[src[0], src[1], src[2], src[3], src[4], src[5], '']]) };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 記録のシート sheetName の row 行目の取消の列に "'" + mark を書く。スクリプトロックで排他。
 * スプレッドシートが開けていない・シートがない・見出し不備 → { status: 'not_ready' }（check を呼ばない）。
 * check(並べた値) の status が 'ok' なら1セルだけ書き { status: 'ok', item, values: その行の取消を mark にした値 }。
 * それ以外は check の戻り値をそのまま返す。
 */
function stockCancelRecordRow_(open, sheetName, row, mark, check) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var t = stockLockedRecordSheet_(open, sheetName);
    if (t === null) return { status: 'not_ready' };
    var arranged = stockArrangeRecordValues_(t.values);
    var r = check(arranged);
    if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
    t.sheet.getRange(row, t.cols[6] + 1).setValue("'" + mark);
    var after = arranged.map(function (x) { return x.slice(); });
    if (after[row - 1]) after[row - 1][6] = mark;
    return { status: 'ok', item: r.item, values: after };
  } finally {
    lock.releaseLock();
  }
}

/**
 * T37 記録のシート sheetName に rows（各要素は [記録日時, 記録した人, 品目, 動き, 数, userId]）をまとめて書く。
 * スクリプトロックで排他。見出しまでの確かめ方・行の形は stockAppendRecordRow_ と同じ。
 * check(並べた値) の status が 'ok' でなければ書かずにその戻り値を返す。'ok' なら、足りない行を1回だけ足し、
 * 範囲への1回の書き込みで全行を書いて { status: 'ok', values: 並べた値＋書いた行 } を返す。
 */
function stockAppendRecordRows_(open, sheetName, rows, check) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var t = stockLockedRecordSheet_(open, sheetName);
    if (t === null) return { status: 'not_ready' };
    var cols = t.cols;
    var arranged = stockArrangeRecordValues_(t.values);
    var r = check(arranged);
    if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
    var list = Array.isArray(rows) ? rows : [];
    var width = Math.max.apply(null, cols) + 1;
    var out = [];
    var written = [];
    for (var i = 0; i < list.length; i++) {
      var src = Array.isArray(list[i]) ? list[i] : [];
      var line = [];
      for (var w = 0; w < width; w++) line.push('');
      line[cols[0]] = stockText_(src[0]);
      line[cols[1]] = stockText_(src[1]);
      line[cols[2]] = stockText_(src[2]);
      line[cols[3]] = stockText_(src[3]);
      line[cols[4]] = src[4];
      line[cols[5]] = stockText_(src[5]);
      line[cols[6]] = '';
      out.push(line);
      written.push([src[0], src[1], src[2], src[3], src[4], src[5], '']);
    }
    var last = t.values.length;
    var n = out.length;
    var max = t.sheet.getMaxRows();
    if (last + n > max) t.sheet.insertRowsAfter(max, last + n - max);
    t.sheet.getRange(last + 1, 1, n, width).setValues(out);
    return { status: 'ok', values: arranged.concat(written) };
  } finally {
    lock.releaseLock();
  }
}

/**
 * §0.7 LINE の「在庫」「在庫 <種類の名前>」への返信の文。deps：getSettingValues・getGroupMember・getKindValues・
 * getSheetValues（この順で必要なものだけ呼ぶ）。見てよい人：通知グループの中か、通知グループのメンバーの1対1だけ。
 * 可でないときは在庫のスプレッドシートを読まない。deps の例外は伝播する。console に何も出さない。
 * T61 §0.5 mode が 'order' のときだけ「発注」の文（要発注の品目だけ）。ほかの値は今の「在庫」と同じ。
 */
function stockReplyText_(source, nowMs, query, deps, mode) {
  var lib = stockLib_();
  var groupId = lib.parseSettingValues(deps.getSettingValues()).notifyGroupId;
  if (groupId === null) return STOCK_MSG_NOT_READY_;
  var src = source && typeof source === 'object' ? source : {};
  if (src.type === 'group' && typeof src.groupId === 'string' && src.groupId === groupId) {
    // 通知グループの中：グループにいる時点でメンバー（メンバー確認の通信をしない）
  } else if (src.type === 'user' && typeof src.userId === 'string' && /^U[0-9a-f]{32}$/.test(src.userId)) {
    var m = deps.getGroupMember(groupId, src.userId);
    if (!m || m.ok !== true) return STOCK_LINE_MEMBER_ERROR_;
    if (m.member !== true) return STOCK_LINE_NOT_MEMBER_;
  } else {
    return STOCK_LINE_PLACE_;
  }
  var kv = deps.getKindValues();
  if (!kv || typeof kv !== 'object' || kv.status !== 'ok') return STOCK_MSG_NOT_READY_;
  var parsed = stockParseKinds_(kv.values);
  if (!parsed.ready || parsed.kinds.length === 0) return STOCK_MSG_NOT_READY_;
  var match = stockMatchKind_(parsed.kinds, query);
  var names = function (list) { return list.map(function (k) { return k.kind; }).join(STOCK_LINE_JOINER_); };
  if (match.status === 'none') {
    return [STOCK_LINE_NONE_HEAD_, STOCK_LINE_NONE_KINDS_ + names(parsed.kinds), mode === 'order' ? STOCK_ORDER_NONE_TAIL_ : STOCK_LINE_NONE_TAIL_].join('\n');
  }
  if (match.status === 'many') {
    return [STOCK_LINE_MANY_HEAD_ + names(match.kinds), STOCK_LINE_MANY_TAIL_].join('\n');
  }
  var data = [];
  for (var i = 0; i < match.kinds.length; i++) data.push(stockKindEntry_(match.kinds[i], deps));
  var shown = typeof deps.onKinds === 'function' ? deps.onKinds(data) : data;
  return mode === 'order' ? stockOrderLineText_(shown, nowMs) : stockBuildLineText_(shown, nowMs);
}

/**
 * §0.7 返信の文（純粋）。kinds は STOCK_LIST_OK の kinds と同じ形。
 * 5000文字（.length）を超えるときは末尾の品目の行から除き、除いた数を末尾の1行で知らせる。
 * T61 §0.4 品目の行は stockReplyItemLine_（目安があれば `今/目安`）。`/` の付いた品目があれば、頭に一言の行を足す。
 */
function stockBuildLineText_(kinds, nowMs) {
  var src = Array.isArray(kinds) ? kinds : [];
  var notReady = [];
  var empty = [];
  var blocks = [];
  var total = 0;
  var orders = 0;
  var marked = 0;
  var qtys = 0;
  var fallbacks = 0;
  for (var k = 0; k < src.length; k++) {
    var kd = src[k] && typeof src[k] === 'object' ? src[k] : {};
    var name = typeof kd.kind === 'string' ? kd.kind : '';
    if (kd.ready !== true) {
      notReady.push(name);
      continue;
    }
    var unit = typeof kd.unit === 'string' ? kd.unit : '';
    var groups = Array.isArray(kd.groups) ? kd.groups : [];
    var list = [];
    var count = 0;
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g] && typeof groups[g] === 'object' ? groups[g] : {};
      var items = Array.isArray(grp.items) ? grp.items : [];
      var lines = [];
      for (var i = 0; i < items.length; i++) {
        lines.push('・' + stockReplyItemLine_(items[i], unit));
        if (items[i] && typeof items[i] === 'object' && items[i].order === true) orders++;
        if (stockHasThreshold_(items[i])) marked++;
        if (stockHasQty_(items[i])) qtys++;
        if (stockFallbackQty_(items[i]) !== null) fallbacks++;
      }
      if (lines.length === 0) continue;
      list.push({ label: typeof grp.label === 'string' ? grp.label : '', lines: lines });
      count += lines.length;
    }
    if (count === 0) {
      empty.push(name);
      continue;
    }
    blocks.push({ kind: name, groups: list });
    total += count;
  }
  var head = ['在庫（' + stockTimeLabel_(nowMs) + ' 時点）', '要発注：' + (orders > 0 ? orders + '品目' : 'なし')];
  if (marked > 0) head.push(STOCK_THRESHOLD_NOTE_);
  if (qtys > 0) head.push(STOCK_QTY_NOTE_);
  if (fallbacks > 0) head.push(STOCK_QTY_FALLBACK_NOTE_);
  if (notReady.length > 0) head.push(STOCK_LINE_NOT_READY_KINDS_ + notReady.join(STOCK_LINE_JOINER_));
  if (empty.length > 0) head.push(STOCK_LINE_EMPTY_KINDS_ + empty.join(STOCK_LINE_JOINER_));
  var build = function (keep) {
    var out = head.slice();
    var seen = 0;
    for (var b = 0; b < blocks.length; b++) {
      var kindLines = [];
      for (var x = 0; x < blocks[b].groups.length; x++) {
        var n = blocks[b].groups[x].lines.length;
        var kept = Math.max(0, Math.min(n, keep - seen));
        seen += n;
        if (kept === 0) continue;
        kindLines.push('■' + blocks[b].groups[x].label);
        for (var j = 0; j < kept; j++) kindLines.push(blocks[b].groups[x].lines[j]);
      }
      if (kindLines.length === 0) continue;
      out.push('');
      out.push(STOCK_LINE_KIND_BRACKETS_.charAt(0) + blocks[b].kind + STOCK_LINE_KIND_BRACKETS_.charAt(1));
      for (var y = 0; y < kindLines.length; y++) out.push(kindLines[y]);
    }
    if (keep < total) out.push('…ほか ' + (total - keep) + '品目は記録画面の「在庫を見る」で見られます');
    return out.join('\n');
  };
  var text = build(total);
  for (var mm = 1; text.length > STOCK_LINE_MAX_LENGTH_ && mm <= total; mm++) {
    text = build(total - mm);
  }
  return text;
}

/** §0.7 GAS の deps で stockReplyText_ を呼ぶ（Main.js の deps.getStockText から）。module.exports に入れない。T61 mode をそのまま渡す。 */
function stockLineReply_(source, nowMs, query, mode) {
  var sheetDeps = stockSheetDeps_();
  return stockReplyText_(source, nowMs, query, {
    getSettingValues: function () { return readSettingValues_(); },
    getGroupMember: function (groupId, userId) { return fetchGroupMember_(groupId, userId); },
    getKindValues: sheetDeps.getKindValues,
    getSheetValues: sheetDeps.getSheetValues
  }, mode);
}

var STOCK_FLEX_RED_ = '#C62828';
var STOCK_FLEX_BLACK_ = '#111111';
var STOCK_FLEX_GRAY_ = '#666666';
var STOCK_FLEX_LEGEND_ = '赤い太字は要発注（数がマイナスの品目も）';

/**
 * T40 §0.7 deps に onKinds（受け取った data を覚えてそのまま返す）を足した写しで stockReplyText_ を1回呼ぶ。
 * → { text: 返信の文, kinds: 一覧のときの data か null }。見てよい人の判定・読む順と回数は stockReplyText_ そのもの。
 * T61 mode をそのまま stockReplyText_ に渡す。
 */
function stockReplyFlex_(source, nowMs, query, deps, mode) {
  var kept = null;
  var copy = {};
  for (var k in deps) {
    if (Object.prototype.hasOwnProperty.call(deps, k)) copy[k] = deps[k];
  }
  copy.onKinds = function (data) {
    kept = data;
    return data;
  };
  var text = stockReplyText_(source, nowMs, query, copy, mode);
  return { text: text, kinds: kept };
}

/** T40 §0.7 stockLineReply_ と同じ deps で stockReplyFlex_ を呼ぶ（Main.js の deps.getStockReply から）。module.exports に入れない。T61 mode をそのまま渡す。 */
function stockLineReplyFlex_(source, nowMs, query, mode) {
  var sheetDeps = stockSheetDeps_();
  return stockReplyFlex_(source, nowMs, query, {
    getSettingValues: function () { return readSettingValues_(); },
    getGroupMember: function (groupId, userId) { return fetchGroupMember_(groupId, userId); },
    getKindValues: sheetDeps.getKindValues,
    getSheetValues: sheetDeps.getSheetValues
  }, mode);
}

/** T40 §0.5 帯（種類の名前）。 */
function stockFlexBand_(kind) {
  return {
    type: 'box', layout: 'vertical', margin: 'md', backgroundColor: '#2E7D32', cornerRadius: '6px',
    paddingTop: '3px', paddingBottom: '3px', paddingStart: '8px', paddingEnd: '8px',
    contents: [{ type: 'text', text: kind, size: 'sm', weight: 'bold', color: '#FFFFFF', wrap: true }]
  };
}

/** T40 §0.5 区分の見出し。 */
function stockFlexGroupHead_(label) {
  return { type: 'text', text: '■' + label, size: 'xs', color: '#555555', margin: 'sm', wrap: true };
}

/**
 * T40 §0.5・§0.6 在庫の Flex の spec（純粋）。kinds は stockBuildLineText_ に渡す data と同じ形。
 * 並び・数え方は stockBuildLineText_ と同じ。品目の行がなければ null。
 * T61 §0.4 右の文字は stockAmountText_（目安があれば `今/目安`）。`/` の付いた品目があれば、頭に一言を足す。
 * T61 §0.5 mode が 'order' のときだけ「発注」のカード（stockOrderLineFlex_）。ほかの値は今の「在庫」と同じ。
 */
function stockLineFlex_(kinds, nowMs, mode) {
  if (mode === 'order') return stockOrderLineFlex_(kinds, nowMs);
  var src = Array.isArray(kinds) ? kinds : [];
  var notReady = [];
  var empty = [];
  var rows = [];
  var orders = 0;
  var red = 0;
  var marked = 0;
  var qtys = 0;
  var fallbacks = 0;
  for (var k = 0; k < src.length; k++) {
    var kd = src[k] && typeof src[k] === 'object' ? src[k] : {};
    var name = typeof kd.kind === 'string' ? kd.kind : '';
    if (kd.ready !== true) {
      notReady.push(name);
      continue;
    }
    var unit = typeof kd.unit === 'string' ? kd.unit : '';
    var groups = Array.isArray(kd.groups) ? kd.groups : [];
    var list = [];
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g] && typeof groups[g] === 'object' ? groups[g] : {};
      var items = Array.isArray(grp.items) ? grp.items : [];
      if (items.length === 0) continue;
      list.push({ label: typeof grp.label === 'string' ? grp.label : '', items: items });
    }
    if (list.length === 0) {
      empty.push(name);
      continue;
    }
    var showHead = !(list.length === 1 && list[0].label === STOCK_OTHER_LABEL_);
    var band = stockFlexBand_(name);
    for (var x = 0; x < list.length; x++) {
      var groupHead = showHead ? stockFlexGroupHead_(list[x].label) : null;
      for (var i = 0; i < list[x].items.length; i++) {
        var e = list[x].items[i] && typeof list[x].items[i] === 'object' ? list[x].items[i] : {};
        if (e.order === true) orders++;
        var hasStock = typeof e.stock === 'number' && isFinite(e.stock);
        var low = e.order === true || (hasStock && e.stock < 0);
        if (low) red++;
        if (stockHasThreshold_(e)) marked++;
        if (stockHasQty_(e)) qtys++;
        if (stockFallbackQty_(e) !== null) fallbacks++;
        var color = low ? STOCK_FLEX_RED_ : STOCK_FLEX_BLACK_;
        var weight = low ? 'bold' : 'regular';
        var line = {
          type: 'box', layout: 'horizontal', spacing: 'md', paddingTop: '4px', paddingBottom: '4px',
          contents: [
            { type: 'text', text: typeof e.item === 'string' ? e.item : '', size: 'sm', color: color, weight: weight, wrap: true, flex: 1 },
            { type: 'text', text: stockAmountText_(e, unit) + stockQtyText_(e, unit), size: 'sm', color: color, weight: weight, align: 'end', flex: 0 }
          ]
        };
        var sep = { type: 'separator', color: '#EEEEEE' };
        var contents;
        var carry;
        if (x === 0 && i === 0) {
          contents = groupHead === null ? [band, line, sep] : [band, groupHead, line, sep];
          carry = [];
        } else if (i === 0) {
          contents = [groupHead, line, sep];
          carry = [band];
        } else {
          contents = [line, sep];
          carry = groupHead === null ? [band] : [band, groupHead];
        }
        rows.push({ contents: contents, carry: carry });
      }
    }
  }
  if (rows.length === 0) return null;
  var title = '在庫（' + stockTimeLabel_(nowMs) + ' 時点）';
  var summary = '要発注：' + (orders > 0 ? orders + '品目' : 'なし');
  var head = [
    { type: 'text', text: title, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true },
    { type: 'text', text: summary, size: 'sm', weight: 'bold', color: orders > 0 ? STOCK_FLEX_RED_ : STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' }
  ];
  if (red > 0) head.push({ type: 'text', text: STOCK_FLEX_LEGEND_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (marked > 0) head.push({ type: 'text', text: STOCK_THRESHOLD_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (qtys > 0) head.push({ type: 'text', text: STOCK_QTY_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (fallbacks > 0) head.push({ type: 'text', text: STOCK_QTY_FALLBACK_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  var notes = [];
  if (notReady.length > 0) notes.push(STOCK_LINE_NOT_READY_KINDS_ + notReady.join(STOCK_LINE_JOINER_));
  if (empty.length > 0) notes.push(STOCK_LINE_EMPTY_KINDS_ + empty.join(STOCK_LINE_JOINER_));
  for (var n = 0; n < notes.length; n++) {
    head.push({ type: 'text', text: notes[n], size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  }
  return {
    altText: title + '\n' + summary,
    contAltText: title + '（つづき）',
    head: head,
    contHead: [{ type: 'text', text: title + '（つづき）', size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true }],
    rows: rows
  };
}

/** T61 §0.2 一言の説明（`/` の付いた品目が1つ以上あるときだけ出す）。 */
var STOCK_THRESHOLD_NOTE_ = '「2/5」は 今の数/要発注の目安（目安以下で要発注）';

/** T61 §0.2 今の数と目安の区切り。 */
var STOCK_THRESHOLD_SEP_ = '/';

/** T61 §0.5 「発注」で種類の名前に当たらないときの3行目。 */
var STOCK_ORDER_NONE_TAIL_ = '「発注」だけを送ると、すべての種類の要発注の品目を返します';

/** T61 §0.5 「発注」で要発注の品目が0のときの2行目。 */
var STOCK_ORDER_EMPTY_ = '要発注の品目はありません';

/** T61 §0.2 `今/目安` を出すか（純粋）。stock が数で、threshold が 0〜99999 の整数のときだけ真。 */
function stockHasThreshold_(entry) {
  var e = entry && typeof entry === 'object' ? entry : {};
  var t = e.threshold;
  return typeof e.stock === 'number' && isFinite(e.stock) && typeof t === 'number' && Number.isInteger(t) && t >= 0 && t <= STOCK_SMALL_INT_MAX_;
}

/** T61 §0.2 数の所の字（純粋）。`<今の数>/<目安><単位>` か `<今の数><単位>` か 記録なし。unit が文字列でなければ ''。 */
function stockAmountText_(entry, unit) {
  var e = entry && typeof entry === 'object' ? entry : {};
  var u = typeof unit === 'string' ? unit : '';
  if (!(typeof e.stock === 'number' && isFinite(e.stock))) return STOCK_NONE_;
  return e.stock + (stockHasThreshold_(e) ? STOCK_THRESHOLD_SEP_ + e.threshold : '') + u;
}

/** T61 §0.4 「在庫」の返信の1品目の文（純粋）。`/` が付かない品目では stockItemLine_ と同じ字。T66 発注の数があれば最後に ` → 7本発注`。 */
function stockReplyItemLine_(entry, unit) {
  if (!stockHasThreshold_(entry)) return stockItemLine_(entry, unit);
  var text = (typeof entry.item === 'string' ? entry.item : '') + ' ' + stockAmountText_(entry, unit);
  var marks = [];
  if (entry.order === true) marks.push(STOCK_MARK_ORDER_);
  if (entry.stock < 0) marks.push(STOCK_MARK_RECOUNT_);
  if (marks.length > 0) text += '（' + marks.join(STOCK_MARK_JOINER_) + '）';
  return text + stockQtyText_(entry, unit);
}

/** T66 発注の数の字の前と後ろ（` → 7本発注`）と、発注の数が1つ以上出るときの一言。 */
var STOCK_QTY_HEAD_ = ' → ';
var STOCK_QTY_TAIL_ = '発注';
var STOCK_QTY_NOTE_ = '発注の数は 在庫上限数 − 今の数';

/** T66 発注の数を出すか（純粋）。要発注で、orderQty が 1〜99999 の整数のときだけ真。 */
function stockHasQty_(entry) {
  var e = entry && typeof entry === 'object' ? entry : {};
  var q = e.orderQty;
  return e.order === true && typeof q === 'number' && Number.isInteger(q) && q >= 1 && q <= STOCK_SMALL_INT_MAX_;
}

/** T69 上限のない品目の発注の数の一言（発注の数を目安から出した品目が1つ以上出るとき）。 */
var STOCK_QTY_FALLBACK_NOTE_ = '上限のない品目の発注の数は、目安を1つ上回る数（目安＋1 − 今の数）';

/**
 * T69 在庫上限数から発注の数が出ない要発注の品目（上限がない・上限が今の数以下）の発注の数（純粋）。
 * 目安＋1 − max(0, 今の数)（今の数を目安より上にする、いちばん少ない数）。1 より小さければ 1。99999 より大きい・当てはまらない → null。
 * 要発注（order が true）で、数と目安がある（stockHasThreshold_）ときだけ。在庫上限数からの数（stockHasQty_）があるときは null。
 */
function stockFallbackQty_(entry) {
  if (!stockHasThreshold_(entry) || entry.order !== true || stockHasQty_(entry)) return null;
  var qty = Math.max(1, entry.threshold + 1 - Math.max(0, entry.stock));
  return qty <= STOCK_SMALL_INT_MAX_ ? qty : null;
}

/** T69 発注の数（純粋）。在庫上限数からの数（orderQty）があればそれ、なければ目安からの数（stockFallbackQty_）。どちらもない → null。 */
function stockQtyOf_(entry) {
  return stockHasQty_(entry) ? entry.orderQty : stockFallbackQty_(entry);
}

/** T66 発注の数の字（純粋）。` → <数><単位>発注` か ''。unit が文字列でなければ ''。T69 上限のない品目は目安からの数（stockQtyOf_）。 */
function stockQtyText_(entry, unit) {
  var q = stockQtyOf_(entry);
  return q !== null ? STOCK_QTY_HEAD_ + q + (typeof unit === 'string' ? unit : '') + STOCK_QTY_TAIL_ : '';
}

/**
 * T61 §0.5 「発注」の種類ごとの要発注の品目（純粋）。kinds は stockBuildLineText_ に渡す data と同じ形。
 * → { notReady: [設定がまだの種類], blocks: [{ kind, unit, items }], orders: 要発注の品目の数, marked: `/` の付く品目の数 }
 */
function stockOrderBlocks_(kinds) {
  var src = Array.isArray(kinds) ? kinds : [];
  var out = { notReady: [], blocks: [], orders: 0, marked: 0 };
  for (var k = 0; k < src.length; k++) {
    var kd = src[k] && typeof src[k] === 'object' ? src[k] : {};
    var name = typeof kd.kind === 'string' ? kd.kind : '';
    if (kd.ready !== true) {
      out.notReady.push(name);
      continue;
    }
    var groups = Array.isArray(kd.groups) ? kd.groups : [];
    var list = [];
    for (var g = 0; g < groups.length; g++) {
      var items = groups[g] && typeof groups[g] === 'object' && Array.isArray(groups[g].items) ? groups[g].items : [];
      for (var i = 0; i < items.length; i++) {
        var e = items[i];
        if (!e || typeof e !== 'object' || e.order !== true) continue;
        list.push(e);
        if (stockHasThreshold_(e)) out.marked++;
      }
    }
    if (list.length === 0) continue;
    out.blocks.push({ kind: name, unit: typeof kd.unit === 'string' ? kd.unit : '', items: list });
    out.orders += list.length;
  }
  return out;
}

/** T66 stockOrderBlocks_ の結果のうち、発注の数が出る品目の数（純粋）。 */
function stockQtyCount_(o) {
  var n = 0;
  for (var b = 0; b < o.blocks.length; b++) {
    for (var i = 0; i < o.blocks[b].items.length; i++) {
      if (stockHasQty_(o.blocks[b].items[i])) n++;
    }
  }
  return n;
}

/** T69 stockOrderBlocks_ の結果のうち、発注の数を目安から出した品目の数（純粋）。 */
function stockFallbackCount_(o) {
  var n = 0;
  for (var b = 0; b < o.blocks.length; b++) {
    for (var i = 0; i < o.blocks[b].items.length; i++) {
      if (stockFallbackQty_(o.blocks[b].items[i]) !== null) n++;
    }
  }
  return n;
}

/** T61 §0.5 「発注」の1品目の行（純粋）。（要発注）は付けず、数がマイナスのときだけ（棚卸してください）。T66 発注の数があれば最後に ` → 7本発注`。 */
function stockOrderItemLine_(entry, unit) {
  var text = '・' + (typeof entry.item === 'string' ? entry.item : '') + ' ' + stockAmountText_(entry, unit);
  if (typeof entry.stock === 'number' && isFinite(entry.stock) && entry.stock < 0) text += '（' + STOCK_MARK_RECOUNT_ + '）';
  return text + stockQtyText_(entry, unit);
}

/**
 * T61 §0.5 「発注」の返信の文（純粋）。要発注の品目だけを種類ごとに（区分の行は出さない）。
 * 5000文字（.length）を超えるときは「在庫」と同じく末尾の品目の行から除き、除いた数を末尾の1行で知らせる。
 */
function stockOrderLineText_(kinds, nowMs) {
  var o = stockOrderBlocks_(kinds);
  var head = ['発注（' + stockTimeLabel_(nowMs) + ' 時点）'];
  var notReadyLine = o.notReady.length > 0 ? STOCK_LINE_NOT_READY_KINDS_ + o.notReady.join(STOCK_LINE_JOINER_) : null;
  if (o.orders === 0) {
    head.push(STOCK_ORDER_EMPTY_);
    if (notReadyLine !== null) head.push(notReadyLine);
    return head.join('\n');
  }
  head.push('要発注：' + o.orders + '品目');
  if (o.marked > 0) head.push(STOCK_THRESHOLD_NOTE_);
  if (stockQtyCount_(o) > 0) head.push(STOCK_QTY_NOTE_);
  if (stockFallbackCount_(o) > 0) head.push(STOCK_QTY_FALLBACK_NOTE_);
  if (notReadyLine !== null) head.push(notReadyLine);
  var build = function (keep) {
    var out = head.slice();
    var seen = 0;
    for (var b = 0; b < o.blocks.length; b++) {
      var n = o.blocks[b].items.length;
      var kept = Math.max(0, Math.min(n, keep - seen));
      seen += n;
      if (kept === 0) continue;
      out.push('');
      out.push(STOCK_LINE_KIND_BRACKETS_.charAt(0) + o.blocks[b].kind + STOCK_LINE_KIND_BRACKETS_.charAt(1));
      for (var j = 0; j < kept; j++) out.push(stockOrderItemLine_(o.blocks[b].items[j], o.blocks[b].unit));
    }
    if (keep < o.orders) out.push('…ほか ' + (o.orders - keep) + '品目は記録画面の「在庫を見る」で見られます');
    return out.join('\n');
  };
  var text = build(o.orders);
  for (var mm = 1; text.length > STOCK_LINE_MAX_LENGTH_ && mm <= o.orders; mm++) {
    text = build(o.orders - mm);
  }
  return text;
}

/**
 * T61 §0.5 「発注」の Flex の spec（純粋）。種類ごとに帯と要発注の品目の行（赤い太字・区分の見出しなし）。
 * 要発注の品目がなければ null。
 */
function stockOrderLineFlex_(kinds, nowMs) {
  var o = stockOrderBlocks_(kinds);
  var rows = [];
  for (var b = 0; b < o.blocks.length; b++) {
    var band = stockFlexBand_(o.blocks[b].kind);
    for (var i = 0; i < o.blocks[b].items.length; i++) {
      var e = o.blocks[b].items[i];
      var line = {
        type: 'box', layout: 'horizontal', spacing: 'md', paddingTop: '4px', paddingBottom: '4px',
        contents: [
          { type: 'text', text: typeof e.item === 'string' ? e.item : '', size: 'sm', color: STOCK_FLEX_RED_, weight: 'bold', wrap: true, flex: 1 },
          { type: 'text', text: stockAmountText_(e, o.blocks[b].unit) + stockQtyText_(e, o.blocks[b].unit), size: 'sm', color: STOCK_FLEX_RED_, weight: 'bold', align: 'end', flex: 0 }
        ]
      };
      var sep = { type: 'separator', color: '#EEEEEE' };
      if (i === 0) rows.push({ contents: [band, line, sep], carry: [] });
      else rows.push({ contents: [line, sep], carry: [band] });
    }
  }
  if (rows.length === 0) return null;
  var title = '発注（' + stockTimeLabel_(nowMs) + ' 時点）';
  var summary = '要発注：' + o.orders + '品目';
  var head = [
    { type: 'text', text: title, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true },
    { type: 'text', text: summary, size: 'sm', weight: 'bold', color: STOCK_FLEX_RED_, wrap: true, margin: 'xs' }
  ];
  if (o.marked > 0) head.push({ type: 'text', text: STOCK_THRESHOLD_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (stockQtyCount_(o) > 0) head.push({ type: 'text', text: STOCK_QTY_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (stockFallbackCount_(o) > 0) head.push({ type: 'text', text: STOCK_QTY_FALLBACK_NOTE_, size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  if (o.notReady.length > 0) {
    head.push({ type: 'text', text: STOCK_LINE_NOT_READY_KINDS_ + o.notReady.join(STOCK_LINE_JOINER_), size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true, margin: 'xs' });
  }
  return {
    altText: title + '\n' + summary,
    contAltText: title + '（つづき）',
    head: head,
    contHead: [{ type: 'text', text: title + '（つづき）', size: 'xs', color: STOCK_FLEX_GRAY_, wrap: true }],
    rows: rows
  };
}

// T43 JAN の照会（stockJan）。Notion のデータベースを読むだけ（書かない・覚えない）。
// ログ・応答にトークン・データベースの ID・URL・Notion の応答の本文を出さない。
var STOCK_JAN_PATTERN_ = /^\d{13}$/;
var STOCK_JAN_TOKEN_PATTERN_ = /^[A-Za-z0-9_-]{20,300}$/;
var STOCK_JAN_DB_ID_PATTERN_ = /^[0-9A-Fa-f]{32}$/;
var STOCK_JAN_CODE_PATTERN_ = /^(\d{13})(?:\s*\(([^()]*)\))?$/;
var STOCK_JAN_ITEM_PATTERN_ = /^(.*\S)\s*\(([^()]*)\)$/;
var STOCK_JAN_SPLIT_PATTERN_ = /[,、\r\n]/;
var STOCK_JAN_PROPERTY_ = 'JAN';
var STOCK_JAN_URL_HEAD_ = 'https://api.notion.com/v1/databases/';
var STOCK_JAN_URL_TAIL_ = '/query';
var STOCK_JAN_API_VERSION_ = '2022-06-28';
var STOCK_JAN_PAGE_SIZE_ = 10;
var STOCK_JAN_DENIED_CODES_ = [400, 401, 403, 404];
var STOCK_JAN_MAX_NAME_LENGTH_ = 100;
var STOCK_JAN_MAX_CANDIDATES_ = 20;
var STOCK_JAN_LABELS_SHOWN_ = 3;
var STOCK_MSG_JAN_NOT_CONFIGURED_ = 'JAN の照会の設定がまだです（管理者に連絡してください）';
var STOCK_MSG_JAN_ERROR_ = 'JAN を照会できませんでした。時間をおいてもう一度お試しください';
var STOCK_MSG_JAN_ONE_HEAD_ = ' を選びました（JAN ';
var STOCK_MSG_JAN_ONE_TAIL_ = '）';
var STOCK_MSG_JAN_PICK_HEAD_ = 'この JAN（';
var STOCK_MSG_JAN_PICK_ITEMS_TAIL_ = '）に当てはまる品目が2つ以上あります。選んでください';
var STOCK_MSG_JAN_PICK_ROWS_TAIL_ = '）は Notion の2つ以上の行に書かれています。当てはまる品目を選んでください';
var STOCK_MSG_JAN_PICK_QTY_HEAD_ = 'JAN ';
var STOCK_MSG_JAN_PICK_QTY_MID_ = ' は ';
var STOCK_MSG_JAN_PICK_QTY_TAIL_ = ' です。品目のシートに同じ量の品目がないため、当てはまる品目を選んでください';
var STOCK_MSG_JAN_UNKNOWN_HEAD_ = '登録されていない JAN です（';
var STOCK_MSG_JAN_UNKNOWN_TAIL_ = '）。管理者に連絡してください';
var STOCK_MSG_JAN_NOT_IN_SHEET_HEAD_ = ' は品目のシートにありません（JAN ';
var STOCK_MSG_JAN_NOT_IN_SHEET_TAIL_ = '）。管理者に連絡してください';
var STOCK_LOG_JAN_NO_CONFIG_ = '在庫の画面：JAN の照会の設定（NOTION_TOKEN・NOTION_JAN_DB_ID）がありません';
var STOCK_LOG_JAN_DENIED_HEAD_ = '在庫の画面：Notion に断られました（HTTP ';
var STOCK_LOG_JAN_FAILED_HEAD_ = '在庫の画面：Notion の照会に失敗しました（HTTP ';
var STOCK_LOG_JAN_CODE_TAIL_ = '）';
var STOCK_LOG_JAN_UNREADABLE_ = '在庫の画面：Notion の応答を読めませんでした';

/** 13けたの数字の文字列で、JAN（EAN-13）のチェックデジットが正しいか（純粋）。 */
function stockJanIsCode_(v) {
  if (typeof v !== 'string' || !STOCK_JAN_PATTERN_.test(v)) return false;
  var s = 0;
  for (var i = 0; i < 12; i++) s += Number(v.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  return Number(v.charAt(12)) === (10 - s % 10) % 10;
}

/** Script Properties の2つの値の読み方（純粋）。どちらも合えば { token, dbId }（dbId はハイフンを除いた32文字）、ほかは null。 */
function stockJanConfig_(token, db) {
  if (typeof token !== 'string' || typeof db !== 'string') return null;
  var t = token.trim();
  var d = db.trim().replace(/-/g, '');
  if (!STOCK_JAN_TOKEN_PATTERN_.test(t) || !STOCK_JAN_DB_ID_PATTERN_.test(d)) return null;
  return { token: t, dbId: d };
}

/** Notion のデータベースの照会の要求（純粋）→ { url, params }。 */
function stockJanRequest_(config, jan) {
  var filter = { property: STOCK_JAN_PROPERTY_, rich_text: { contains: jan } };
  return {
    url: STOCK_JAN_URL_HEAD_ + config.dbId + STOCK_JAN_URL_TAIL_,
    params: {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + config.token, 'Notion-Version': STOCK_JAN_API_VERSION_ },
      payload: JSON.stringify({ filter: filter, page_size: STOCK_JAN_PAGE_SIZE_ }),
      muteHttpExceptions: true
    }
  };
}

/** Notion の文字の配列（title・rich_text）の plain_text をつないだもの。配列でなければ ''。 */
function stockJanPlain_(list) {
  if (!Array.isArray(list)) return '';
  var s = '';
  for (var i = 0; i < list.length; i++) {
    if (list[i] && typeof list[i] === 'object' && typeof list[i].plain_text === 'string') s += list[i].plain_text;
  }
  return s;
}

/** 1行の properties から、type が title の列の文字（前後の空白を除き、100文字まで）。なければ ''。 */
function stockJanTitle_(props) {
  for (var k in props) {
    if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
    var p = props[k];
    if (p && typeof p === 'object' && p.type === 'title') {
      return stockJanPlain_(p.title).trim().slice(0, STOCK_JAN_MAX_NAME_LENGTH_);
    }
  }
  return '';
}

/**
 * Notion の応答の読み方（純粋）。400・401・403・404 → { status: 'denied', code }、ほかの 200 以外 → { status: 'error', code }、
 * 200 で読めない → { status: 'error', code: 200, unreadable: true }、読めた → { status: 'ok', rows: [{ name, janText }] }。
 */
function stockJanRows_(code, text) {
  if (STOCK_JAN_DENIED_CODES_.indexOf(code) !== -1) return { status: 'denied', code: code };
  if (code !== 200) return { status: 'error', code: code };
  var unreadable = { status: 'error', code: 200, unreadable: true };
  var data;
  try {
    data = JSON.parse(text);
  } catch (parseError) {
    return unreadable;
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.results)) return unreadable;
  var rows = [];
  for (var i = 0; i < data.results.length; i++) {
    var res = data.results[i];
    if (!res || typeof res !== 'object' || !res.properties || typeof res.properties !== 'object') continue;
    var name = stockJanTitle_(res.properties);
    if (name === '') continue;
    var col = res.properties[STOCK_JAN_PROPERTY_];
    var janText = col && typeof col === 'object' && col.type === 'rich_text' ? stockJanPlain_(col.rich_text) : '';
    rows.push({ name: name, janText: janText });
  }
  return { status: 'ok', rows: rows };
}

/** JAN の列の文字（純粋）→ [{ jan, qty }]。NFKC にしてから区切り、形の合う部分だけを読む。 */
function stockJanCodes_(janText) {
  if (typeof janText !== 'string') return [];
  var parts = janText.normalize('NFKC').split(STOCK_JAN_SPLIT_PATTERN_);
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var m = STOCK_JAN_CODE_PATTERN_.exec(parts[i].trim());
    if (m) out.push({ jan: m[1], qty: m[2] === undefined ? '' : m[2].trim() });
  }
  return out;
}

/** 品目名の分け方（純粋）→ { base, qty }。末尾の括弧があれば、その前と中。 */
function stockJanSplitItem_(item) {
  var s = typeof item === 'string' ? item.normalize('NFKC') : '';
  var m = STOCK_JAN_ITEM_PATTERN_.exec(s);
  if (m) return { base: m[1], qty: m[2].trim() };
  return { base: s, qty: '' };
}

/**
 * 当てはめ（純粋）。rows は stockJanRows_ の rows、items は使える種類の品目を表の順・行の順に並べた [{ kind, item }]。
 * → { status: 'one' | 'pick' | 'unknown' | 'not_in_sheet', message, candidates: [{ kind, item }] }。
 */
function stockJanMatch_(jan, rows, items) {
  var lib = stockLib_();
  var pairs = [];
  var names = [];
  var labels = [];
  var list = Array.isArray(rows) ? rows : [];
  for (var r = 0; r < list.length; r++) {
    var row = list[r];
    if (!row || typeof row !== 'object' || typeof row.name !== 'string' || row.name === '') continue;
    var codes = stockJanCodes_(row.janText);
    for (var c = 0; c < codes.length; c++) {
      if (codes[c].jan !== jan) continue;
      var nameKey = stockKindKey_(row.name, lib);
      pairs.push({ nameKey: nameKey, qtyKey: stockKindKey_(codes[c].qty, lib) });
      if (names.indexOf(nameKey) === -1) names.push(nameKey);
      var label = row.name + (codes[c].qty !== '' ? '(' + codes[c].qty + ')' : '');
      if (labels.indexOf(label) === -1) labels.push(label);
    }
  }
  if (pairs.length === 0) {
    return { status: 'unknown', message: STOCK_MSG_JAN_UNKNOWN_HEAD_ + jan + STOCK_MSG_JAN_UNKNOWN_TAIL_, candidates: [] };
  }
  var exact = [];
  var byName = [];
  var src = Array.isArray(items) ? items : [];
  for (var i = 0; i < src.length; i++) {
    var it = src[i];
    if (!it || typeof it !== 'object' || typeof it.kind !== 'string' || typeof it.item !== 'string') continue;
    var sp = stockJanSplitItem_(it.item);
    var baseKey = stockKindKey_(sp.base, lib);
    var qtyKey = stockKindKey_(sp.qty, lib);
    var sameName = false;
    var same = false;
    for (var p = 0; p < pairs.length; p++) {
      if (pairs[p].nameKey !== baseKey) continue;
      sameName = true;
      if (pairs[p].qtyKey === qtyKey) same = true;
    }
    var cand = { kind: it.kind, item: it.item };
    if (same) exact.push(cand);
    if (sameName) byName.push(cand);
  }
  var shown = labels.slice(0, STOCK_JAN_LABELS_SHOWN_).join(STOCK_LINE_JOINER_);
  if (exact.length === 1 && names.length === 1) {
    return { status: 'one', message: exact[0].item + STOCK_MSG_JAN_ONE_HEAD_ + jan + STOCK_MSG_JAN_ONE_TAIL_, candidates: exact };
  }
  if (exact.length >= 1) {
    var tail = names.length >= 2 ? STOCK_MSG_JAN_PICK_ROWS_TAIL_ : STOCK_MSG_JAN_PICK_ITEMS_TAIL_;
    return { status: 'pick', message: STOCK_MSG_JAN_PICK_HEAD_ + jan + tail, candidates: exact.slice(0, STOCK_JAN_MAX_CANDIDATES_) };
  }
  if (byName.length >= 1) {
    return {
      status: 'pick',
      message: STOCK_MSG_JAN_PICK_QTY_HEAD_ + jan + STOCK_MSG_JAN_PICK_QTY_MID_ + shown + STOCK_MSG_JAN_PICK_QTY_TAIL_,
      candidates: byName.slice(0, STOCK_JAN_MAX_CANDIDATES_)
    };
  }
  return { status: 'not_in_sheet', message: shown + STOCK_MSG_JAN_NOT_IN_SHEET_HEAD_ + jan + STOCK_MSG_JAN_NOT_IN_SHEET_TAIL_, candidates: [] };
}

function stockJanNotConfigured_() {
  return { result: 'not_configured', message: STOCK_MSG_JAN_NOT_CONFIGURED_ };
}

/**
 * stockJan（T43）：設定 → Notion の照会（1回）→ 応答の読み方 → 同じ番号の組がなければ unknown（品目のシートを読まない）
 * → 使える種類の品目のシートを表の順に読む → 当てはめ。書き込み・ロック・記録のシートの読み取りはしない。
 */
function stockJan_(kinds, req, deps, lib) {
  var raw = deps.getJanConfig();
  var config = raw && typeof raw === 'object' ? stockJanConfig_(raw.token, raw.db) : null;
  if (config === null) {
    console.warn(STOCK_LOG_JAN_NO_CONFIG_);
    return stockJanNotConfigured_();
  }
  var fetched = deps.fetchJan(stockJanRequest_(config, req.jan));
  var ok = fetched && typeof fetched === 'object';
  var code = ok && typeof fetched.code === 'number' && Number.isInteger(fetched.code) ? fetched.code : 0;
  var parsed = stockJanRows_(code, ok && typeof fetched.text === 'string' ? fetched.text : '');
  if (parsed.status === 'denied') {
    console.error(STOCK_LOG_JAN_DENIED_HEAD_ + parsed.code + STOCK_LOG_JAN_CODE_TAIL_);
    return stockJanNotConfigured_();
  }
  if (parsed.status !== 'ok') {
    console.error(parsed.unreadable ? STOCK_LOG_JAN_UNREADABLE_ : STOCK_LOG_JAN_FAILED_HEAD_ + parsed.code + STOCK_LOG_JAN_CODE_TAIL_);
    return { result: 'error', message: STOCK_MSG_JAN_ERROR_ };
  }
  var match = stockJanMatch_(req.jan, parsed.rows, []);
  if (match.status !== 'unknown') {
    var items = [];
    var bad = [];
    for (var i = 0; i < kinds.length; i++) {
      var groups = stockReadKindItems_(kinds[i], deps);
      if (groups === null) {
        bad.push(kinds[i].row);
        continue;
      }
      var list = stockItemsOf_(groups);
      for (var j = 0; j < list.length; j++) items.push({ kind: kinds[i].kind, item: list[j].item });
    }
    stockWarnKindRows_(bad);
    match = stockJanMatch_(req.jan, parsed.rows, items);
  }
  return { result: 'ok', jan: req.jan, status: match.status, message: match.message, candidates: match.candidates };
}

/** GAS：Script Properties の2つの生の値 { token, db }（読み方は stockJanConfig_）。 */
function stockJanReadConfig_() {
  var props = PropertiesService.getScriptProperties();
  return { token: props.getProperty('NOTION_TOKEN'), db: props.getProperty('NOTION_JAN_DB_ID') };
}

/** GAS：Notion への要求を1回送る → { code, text }。例外は受け止めて { code: 0, text: '' }（ログは出さない）。 */
function stockJanFetch_(request) {
  try {
    var res = UrlFetchApp.fetch(request.url, request.params);
    return { code: res.getResponseCode(), text: res.getContentText() };
  } catch (fetchError) {
    return { code: 0, text: '' };
  }
}

// T44 JAN の対応表（stockJanTable）。Notion のデータベースの JAN の列が空でない行をページの数だけ読み（最大10ページ）、
// JAN ごとに stockJanMatch_ で当てる。読むだけ（書かない・覚えない）。ログ・応答にトークン・ID・URL・本文を出さない。
var STOCK_JAN_TABLE_PAGE_SIZE_ = 100;
var STOCK_JAN_TABLE_MAX_PAGES_ = 10;
var STOCK_JAN_TABLE_MAX_ENTRIES_ = 1000;

/** 対応表の1ページの要求（純粋）→ { url, params }。url・headers・muteHttpExceptions は stockJanRequest_ と同じ。cursor が文字列なら start_cursor を足す。 */
function stockJanTableRequest_(config, cursor) {
  var request = stockJanRequest_(config, '');
  var body = { filter: { property: STOCK_JAN_PROPERTY_, rich_text: { is_not_empty: true } }, page_size: STOCK_JAN_TABLE_PAGE_SIZE_ };
  if (typeof cursor === 'string') body.start_cursor = cursor;
  request.params.payload = JSON.stringify(body);
  return request;
}

/** Notion の応答の次のページの印（純粋）。has_more が true で next_cursor が文字列ならその文字列、ほかは null。 */
function stockJanTableNext_(text) {
  var data;
  try {
    data = JSON.parse(text);
  } catch (parseError) {
    return null;
  }
  if (!data || typeof data !== 'object' || data.has_more !== true || typeof data.next_cursor !== 'string') return null;
  return data.next_cursor;
}

/**
 * stockJanTable（T44）：設定 → Notion のページを順に読む（断られた・失敗 → そこで止めて stockJan と同じ応答とログ）
 * → 使える種類の品目のシートを表の順に1回ずつ読む → 行の順・列の中の順に正しい JAN を重ならないように集め（1000まで）、
 * JAN ごとに当てる。書き込み・ロック・記録のシートの読み取りはしない。
 */
function stockJanTable_(kinds, req, deps, lib) {
  var raw = deps.getJanConfig();
  var config = raw && typeof raw === 'object' ? stockJanConfig_(raw.token, raw.db) : null;
  if (config === null) {
    console.warn(STOCK_LOG_JAN_NO_CONFIG_);
    return stockJanNotConfigured_();
  }
  var rows = [];
  var cursor = null;
  for (var p = 0; p < STOCK_JAN_TABLE_MAX_PAGES_; p++) {
    var fetched = deps.fetchJan(stockJanTableRequest_(config, cursor));
    var ok = fetched && typeof fetched === 'object';
    var code = ok && typeof fetched.code === 'number' && Number.isInteger(fetched.code) ? fetched.code : 0;
    var text = ok && typeof fetched.text === 'string' ? fetched.text : '';
    var parsed = stockJanRows_(code, text);
    if (parsed.status === 'denied') {
      console.error(STOCK_LOG_JAN_DENIED_HEAD_ + parsed.code + STOCK_LOG_JAN_CODE_TAIL_);
      return stockJanNotConfigured_();
    }
    if (parsed.status !== 'ok') {
      console.error(parsed.unreadable ? STOCK_LOG_JAN_UNREADABLE_ : STOCK_LOG_JAN_FAILED_HEAD_ + parsed.code + STOCK_LOG_JAN_CODE_TAIL_);
      return { result: 'error', message: STOCK_MSG_JAN_ERROR_ };
    }
    for (var r = 0; r < parsed.rows.length; r++) rows.push(parsed.rows[r]);
    cursor = stockJanTableNext_(text);
    if (cursor === null) break;
  }
  var items = [];
  var bad = [];
  for (var i = 0; i < kinds.length; i++) {
    var groups = stockReadKindItems_(kinds[i], deps);
    if (groups === null) {
      bad.push(kinds[i].row);
      continue;
    }
    var list = stockItemsOf_(groups);
    for (var j = 0; j < list.length; j++) items.push({ kind: kinds[i].kind, item: list[j].item });
  }
  stockWarnKindRows_(bad);
  var jans = [];
  var seen = Object.create(null);
  for (var k = 0; k < rows.length && jans.length < STOCK_JAN_TABLE_MAX_ENTRIES_; k++) {
    var codes = stockJanCodes_(rows[k].janText);
    for (var c = 0; c < codes.length && jans.length < STOCK_JAN_TABLE_MAX_ENTRIES_; c++) {
      var jan = codes[c].jan;
      if (seen[jan] || !stockJanIsCode_(jan)) continue;
      seen[jan] = true;
      jans.push(jan);
    }
  }
  var entries = [];
  for (var e = 0; e < jans.length; e++) {
    var match = stockJanMatch_(jans[e], rows, items);
    entries.push({ jan: jans[e], status: match.status, message: match.message, candidates: match.candidates });
  }
  return { result: 'ok', entries: entries };
}

/**
 * T63 毎週月曜 8:30 の要発注のお知らせ（通知グループへ）。
 *
 * - runDailyAlert（5分ごとのトリガー）の入口から、毎回 stockWeeklyOrderAlert_ を呼ぶ。月曜の 8:30〜8:59（日本時間）のときだけ動く。
 * - その日にまだ送っていなければ、在庫の種類ごとに要発注の品目を数え、1品目以上あれば通知グループに1通送る。0品目なら送らない。
 * - 中身は、要発注の品目の数（全部と種類ごと）と、在庫の一覧（なえログ）へのリンクだけ。品目の名前は並べない。
 * - 1日に1回だけ：スクリプト プロパティ STOCK_WEEKLY_ORDER_DATE にその日の日付を、送る前に書く（送れなかったときも、その日は送り直さない）。
 * - 例外を投げない。送れなかったときだけ、ログに1行（品目の名前・送り先は出さない）。
 */
var STOCK_WEEKLY_ORDER_URL_ = 'https://nagatafarm.github.io/qr/index.html?go=stock&openExternalBrowser=1';
var STOCK_WEEKLY_ORDER_PROP_ = 'STOCK_WEEKLY_ORDER_DATE';
var STOCK_WEEKLY_ORDER_FROM_MIN_ = 510;
var STOCK_WEEKLY_ORDER_TO_MIN_ = 540;
var STOCK_WEEKLY_ORDER_JST_MS_ = 32400000;

/** nowMs が日本時間の月曜 8:30〜8:59 か（純粋）。 */
function stockWeeklyOrderIsTime_(nowMs) {
  if (typeof nowMs !== 'number' || !isFinite(nowMs)) return false;
  var d = new Date(nowMs + STOCK_WEEKLY_ORDER_JST_MS_);
  var min = d.getUTCHours() * 60 + d.getUTCMinutes();
  return d.getUTCDay() === 1 && min >= STOCK_WEEKLY_ORDER_FROM_MIN_ && min < STOCK_WEEKLY_ORDER_TO_MIN_;
}

/** nowMs の日本時間の日付 'yyyy-MM-dd'（純粋）。数でなければ ''。 */
function stockWeeklyOrderDate_(nowMs) {
  if (typeof nowMs !== 'number' || !isFinite(nowMs)) return '';
  return new Date(nowMs + STOCK_WEEKLY_ORDER_JST_MS_).toISOString().slice(0, 10);
}

/** お知らせの文（純粋）。kinds は stockKindEntry_ の形の配列。要発注が0品目なら null。 */
function stockWeeklyOrderText_(kinds, nowMs) {
  var o = stockOrderBlocks_(kinds);
  if (o.orders === 0) return null;
  var lines = ['【要発注のお知らせ】' + stockTimeLabel_(nowMs) + ' 時点', '要発注：' + o.orders + '品目'];
  for (var b = 0; b < o.blocks.length; b++) lines.push('・' + o.blocks[b].kind + ' ' + o.blocks[b].items.length + '品目');
  lines.push('');
  lines.push('一覧はこちら（なえログ「在庫を見る」）');
  lines.push(STOCK_WEEKLY_ORDER_URL_);
  return lines.join('\n');
}

/**
 * 判定と送信（GAS の呼び出しは deps で受け取る）。結果の文字を返し、例外を投げない。
 * deps：getLastDate()・setLastDate(date)・getGroupId()・getKindValues()・getSheetValues(name)・push(to, text)。
 * → not_time・already_done・no_group・not_ready・no_orders・sent・push_failed・error
 */
function stockWeeklyOrderCore_(nowMs, deps) {
  if (!stockWeeklyOrderIsTime_(nowMs)) return 'not_time';
  var text;
  var groupId;
  try {
    var date = stockWeeklyOrderDate_(nowMs);
    if (deps.getLastDate() === date) return 'already_done';
    groupId = deps.getGroupId();
    if (typeof groupId !== 'string' || groupId === '') return 'no_group';
    var kv = deps.getKindValues();
    if (!kv || typeof kv !== 'object' || kv.status !== 'ok') return 'not_ready';
    var parsed = stockParseKinds_(kv.values);
    if (!parsed.ready || parsed.kinds.length === 0) return 'not_ready';
    var data = [];
    for (var i = 0; i < parsed.kinds.length; i++) data.push(stockKindEntry_(parsed.kinds[i], deps));
    deps.setLastDate(date);
    text = stockWeeklyOrderText_(data, nowMs);
    if (text === null) return 'no_orders';
  } catch (e) {
    return 'error';
  }
  try {
    deps.push(groupId, text);
  } catch (e2) {
    return 'push_failed';
  }
  return 'sent';
}

/** GAS：runDailyAlert から呼ぶ入口。月曜 8:30〜8:59 のときだけ動く。例外を投げない。 */
function stockWeeklyOrderAlert_(nowMs) {
  try {
    if (!stockWeeklyOrderIsTime_(nowMs)) return;
    var props = PropertiesService.getScriptProperties();
    var sheetDeps = stockSheetDeps_();
    var result = stockWeeklyOrderCore_(nowMs, {
      getLastDate: function () { return props.getProperty(STOCK_WEEKLY_ORDER_PROP_); },
      setLastDate: function (date) { props.setProperty(STOCK_WEEKLY_ORDER_PROP_, date); },
      getGroupId: function () { return stockLib_().parseSettingValues(readSettingValues_()).notifyGroupId; },
      getKindValues: sheetDeps.getKindValues,
      getSheetValues: sheetDeps.getSheetValues,
      push: function (to, text) { pushMessage_(to, text); }
    });
    // ログは、送れなかったときだけ（送った・送らなくてよかったときは出さない）
    if (result === 'push_failed' || result === 'error') console.error('要発注のお知らせ（月曜 8:30）: ' + result);
  } catch (e) {
    // お知らせが出せなくても、除草アラートは続ける
  }
}

/**
 * T71 在庫の置き場を Supabase にする（窓口の側）。
 *
 * Stock.js は、在庫のスプレッドシートの値（シートの見出し＋行の2次元の配列）を deps から受け取って計算している。
 * ここでは、その deps（getKindValues・getSheetValues・appendRecordRow・appendRecordRows・cancelRecordRow）を、
 * スプレッドシートの代わりに Supabase から同じ形で返すものを作る。計算・決まり（二重の記録・取り消し・要発注）は Stock.js のまま。
 *
 * 切り替え：スクリプト プロパティ STOCK_STORE が supabase のときだけ Supabase を使う（stockSheetDeps_ が見る）。
 * 消せば、今までどおりスプレッドシートを使う（元に戻す道）。
 * Supabase の住所とキー：スクリプト プロパティ SUPABASE_URL（https://<ref>.supabase.co）・SUPABASE_SECRET_KEY（秘密のキー。
 * コード・ログ・応答に出さない）。
 *
 * どちらが本体か：
 *   種類・品目（在庫の種類・A農薬マスタ など）… スプレッドシートが本体。シートを直すと Supabase に写る（stockSyncMastersToSupabase）
 *   記録（A農薬在庫記録 など）… Supabase が本体。スプレッドシートは見るための写し（stockMirrorToSheets）
 *
 * 写し：
 *   stockCopySheetsToSupabase()  … 今のスプレッドシートの種類・品目・記録を、Supabase に全部写す（切り替える前に1回。手で実行）
 *   stockSyncMastersToSupabase() … スプレッドシートの種類・品目を Supabase に写す（シートを直したとき・10分ごとの引き金）
 *   stockMirrorToSheets()        … Supabase の記録を、スプレッドシートの記録のシートに写す（10分ごとの引き金）
 *   stockInstallStoreTriggers()  … 上の2つの引き金（シートを直したとき・10分ごと）を作る（1回だけ手で実行）
 */

var STOCK_STORE_PROP_ = 'STOCK_STORE';
var STOCK_STORE_ON_ = 'supabase';
var STOCK_STORE_URL_PROP_ = 'SUPABASE_URL';
var STOCK_STORE_KEY_PROP_ = 'SUPABASE_SECRET_KEY';
var STOCK_STORE_URL_PATTERN_ = /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/;
var STOCK_STORE_KEY_PATTERN_ = /^[A-Za-z0-9._-]{20,4000}$/;
var STOCK_STORE_LOG_CONFIG_ = '在庫の置き場：SUPABASE_URL か SUPABASE_SECRET_KEY が正しくありません';
var STOCK_STORE_LOG_CALL_ = '在庫の置き場：Supabase を読めませんでした: ';
var STOCK_STORE_MIRROR_MINUTES_ = 10;
var STOCK_STORE_ITEM_HEADERS_ = ['品目', '区分', '要発注の目安', '在庫上限数', 'リンク', '注文コード'];

/**
 * 切り替えの設定（純粋）。get(name) でスクリプト プロパティを読む。
 * STOCK_STORE が supabase でない → null（スプレッドシートを使う）。supabase なのに住所かキーの形が違う → { ok: false }。
 * 正しい → { ok: true, url, key }。
 */
function stockStoreConfig_(get) {
  var on = get(STOCK_STORE_PROP_);
  if (typeof on !== 'string' || on.trim().toLowerCase() !== STOCK_STORE_ON_) return null;
  return stockStoreKeys_(get);
}

/** 住所とキーだけを読む（純粋。写すときは STOCK_STORE がなくても使う）。 */
function stockStoreKeys_(get) {
  var url = get(STOCK_STORE_URL_PROP_);
  var key = get(STOCK_STORE_KEY_PROP_);
  url = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
  key = typeof key === 'string' ? key.trim() : '';
  if (!STOCK_STORE_URL_PATTERN_.test(url) || !STOCK_STORE_KEY_PATTERN_.test(key)) return { ok: false };
  return { ok: true, url: url, key: key };
}

/**
 * Supabase の関数を呼ぶ（io.fetch で）。200 で JSON なら中身、ほかは例外（メッセージに住所・キーを入れない）。
 */
function stockStoreCall_(cfg, io, name, args) {
  var res = io.fetch(cfg.url + '/rest/v1/rpc/' + name, {
    method: 'post',
    contentType: 'application/json',
    headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key },
    payload: JSON.stringify(args || {})
  });
  var code = res && typeof res.code === 'number' ? res.code : 0;
  if (code !== 200) {
    var why = '';
    try { var d = JSON.parse(res.text); why = [d.code, d.message, d.hint].filter(function (x) { return typeof x === 'string' && x !== ''; }).join(' ').slice(0, 300); } catch (e) { why = ''; }
    throw new Error('Supabase ' + name + ' ' + code + (why ? ' ' + why : ''));
  }
  return JSON.parse(res.text);
}

/** スナップショットの中のシートの値。なければ null。 */
function stockStoreSheet_(snap, name) {
  if (!snap || typeof snap !== 'object' || !snap.sheets || typeof snap.sheets !== 'object') return null;
  if (!Object.prototype.hasOwnProperty.call(snap.sheets, name)) return null;
  return Array.isArray(snap.sheets[name]) ? snap.sheets[name] : null;
}

/**
 * Supabase の deps（スプレッドシートの deps と同じ5つ）。cfg：stockStoreConfig_ の戻り値。io：{ fetch, lock }。
 * 1回の要求の間、読んだ値を使い回す。書く・取り消すときは、ロックの中で読み直してから確かめる（check は Stock.js のまま）。
 */
function stockStoreDeps_(cfg, io) {
  var snap = null;
  var broken = !cfg || cfg.ok !== true;
  if (broken) console.error(STOCK_STORE_LOG_CONFIG_);
  function load(fresh) {
    if (fresh || snap === null) snap = stockStoreCall_(cfg, io, 'stock_values', {});
    return snap;
  }
  function appendRows(sheetName, rows, check) {
    if (broken) return { status: 'not_ready' };
    return io.lock(function () {
      var arranged = stockArrangeRecordValues_(stockStoreSheet_(load(true), sheetName));
      if (arranged === null) return { status: 'not_ready' };
      var r = check(arranged);
      if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
      var list = (Array.isArray(rows) ? rows : []).map(function (src) {
        var s = Array.isArray(src) ? src : [];
        return [s[0], s[1], s[2], s[3], s[4], s[5]];
      });
      stockStoreCall_(cfg, io, 'stock_insert_rows', { p_sheet: sheetName, p_rows: list });
      snap = null;
      return { status: 'ok', values: arranged.concat(list.map(function (x) { return x.concat(['']); })) };
    });
  }
  return {
    getKindValues: function () {
      if (broken) return { status: 'open_failed' };
      var s;
      try {
        s = load(false);
      } catch (err) {
        console.error(STOCK_STORE_LOG_CALL_ + stockErrorMessage_(err));
        return { status: 'open_failed' };
      }
      return s && Array.isArray(s.kinds) ? { status: 'ok', values: s.kinds } : { status: 'no_sheet' };
    },
    getSheetValues: function (name) {
      if (broken) return null;
      try {
        return stockStoreSheet_(load(false), name);
      } catch (err) {
        console.error(STOCK_STORE_LOG_CALL_ + stockErrorMessage_(err));
        return null;
      }
    },
    appendRecordRow: function (sheetName, row, check) { return appendRows(sheetName, [row], check); },
    appendRecordRows: function (sheetName, rows, check) { return appendRows(sheetName, rows, check); },
    cancelRecordRow: function (sheetName, row, mark, check) {
      if (broken) return { status: 'not_ready' };
      return io.lock(function () {
        var s = load(true);
        var arranged = stockArrangeRecordValues_(stockStoreSheet_(s, sheetName));
        if (arranged === null) return { status: 'not_ready' };
        var r = check(arranged);
        if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
        var ids = s.ids && Array.isArray(s.ids[sheetName]) ? s.ids[sheetName] : [];
        var id = ids[row - 2];
        if (typeof id !== 'number') return { status: 'not_found' };
        var done = stockStoreCall_(cfg, io, 'stock_set_cancel', { p_id: id, p_mark: mark });
        snap = null;
        if (!done || done.status !== 'ok') return { status: 'already' };
        var after = arranged.map(function (x) { return x.slice(); });
        if (after[row - 1]) after[row - 1][6] = mark;
        return { status: 'ok', item: r.item, values: after };
      });
    }
  };
}

/** GAS：スクリプト プロパティを読む関数。 */
function stockStoreProps_() {
  var props = PropertiesService.getScriptProperties();
  return function (name) { return props.getProperty(name); };
}

/** GAS：Supabase を呼ぶ道具（UrlFetchApp とスクリプトロック）。 */
function stockStoreIo_() {
  return {
    fetch: function (url, opt) {
      var res = UrlFetchApp.fetch(url, {
        method: opt.method, contentType: opt.contentType, headers: opt.headers, payload: opt.payload, muteHttpExceptions: true
      });
      return { code: res.getResponseCode(), text: res.getContentText() };
    },
    lock: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        return fn();
      } finally {
        lock.releaseLock();
      }
    }
  };
}

/** stockSheetDeps_ から呼ぶ：STOCK_STORE が supabase なら Supabase の deps、そうでなければ null（スプレッドシートを使う）。 */
function stockStoreDepsOrNull_() {
  var cfg = stockStoreConfig_(stockStoreProps_());
  if (cfg === null) return null;
  return stockStoreDeps_(cfg, stockStoreIo_());
}

// ---------- 写す ----------

/** セルの値を、Supabase に入れる字にする（日時は formatJst、数はそのまま字に、ほかは先頭の ' を除いた字）。 */
function stockStoreText_(v, lib) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var ms = v.getTime();
    return typeof ms === 'number' && isFinite(ms) ? lib.formatJst(ms) : '';
  }
  if (typeof v === 'number') return isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return stockCell_(v);
}

/**
 * スプレッドシートの値から、stock_replace_all に渡す中身を作る（純粋）。
 * kindValues：「在庫の種類」の値。sheetValues(name)：そのシートの値（なければ null）。
 * 見出しが読めないシートの行は入れない。行の順はシートのまま。
 */
function stockStoreCopyBody_(kindValues, sheetValues, lib, mastersOnly) {
  var body = { kinds: [], items: [], records: [] };
  var kcols = Array.isArray(kindValues) && kindValues.length > 0 ? stockColumns_(kindValues[0], STOCK_KIND_HEADERS_) : null;
  if (kcols === null) return body;
  var seenItems = {};
  var seenRecords = {};
  for (var r = 1; r < kindValues.length; r++) {
    var row = kindValues[r];
    if (!Array.isArray(row)) continue;
    var k = {
      name: stockStoreText_(row[kcols[0]], lib), unit: stockStoreText_(row[kcols[1]], lib),
      item_sheet: stockStoreText_(row[kcols[2]], lib), record_sheet: stockStoreText_(row[kcols[3]], lib)
    };
    if (k.name === '' && k.unit === '' && k.item_sheet === '' && k.record_sheet === '') continue;
    body.kinds.push(k);
    if (k.item_sheet !== '' && !seenItems[k.item_sheet]) {
      seenItems[k.item_sheet] = true;
      var iv = sheetValues(k.item_sheet);
      var icols = Array.isArray(iv) && iv.length > 0 ? stockColumns_(iv[0], STOCK_ITEM_HEADERS_) : null;
      if (icols !== null) {
        var link = stockColumns_(iv[0], ['リンク']);
        var capCol = stockCapColumn_(iv[0]);
        var codeCol = stockColumns_(iv[0], [STOCK_ORDER_CODE_HEADER_]);
        for (var i = 1; i < iv.length; i++) {
          var ir = iv[i];
          if (!Array.isArray(ir)) continue;
          var it = {
            item_sheet: k.item_sheet, name: stockStoreText_(ir[icols[0]], lib), grp: stockStoreText_(ir[icols[1]], lib),
            threshold: stockStoreText_(ir[icols[2]], lib), cap: capCol === null ? '' : stockStoreText_(ir[capCol], lib),
            link: link === null ? '' : stockStoreText_(ir[link[0]], lib), code: codeCol === null ? '' : stockStoreText_(ir[codeCol[0]], lib)
          };
          if (it.name === '' && it.grp === '' && it.threshold === '' && it.cap === '' && it.link === '' && it.code === '') continue;
          body.items.push(it);
        }
      }
    }
    if (!mastersOnly && k.record_sheet !== '' && !seenRecords[k.record_sheet]) {
      seenRecords[k.record_sheet] = true;
      var arranged = stockArrangeRecordValues_(sheetValues(k.record_sheet));
      if (arranged !== null) {
        for (var j = 1; j < arranged.length; j++) {
          var a = arranged[j].map(function (v) { return stockStoreText_(v, lib); });
          if (a.join('') === '') continue;
          body.records.push({
            record_sheet: k.record_sheet, at: a[0], person: a[1], item: a[2], move: a[3], qty: a[4], user_id: a[5], cancel: a[6]
          });
        }
      }
    }
  }
  return body;
}

/** 手で実行：今のスプレッドシートの種類・品目・記録を、Supabase に全部写す（Supabase の在庫は入れ替わる）。 */
function stockCopySheetsToSupabase() {
  var cfg = stockStoreKeys_(stockStoreProps_());
  if (!cfg.ok) throw new Error(STOCK_STORE_LOG_CONFIG_);
  var sheetDeps = stockSheetOnlyDeps_();
  var kv = sheetDeps.getKindValues();
  if (!kv || kv.status !== 'ok') throw new Error('在庫のスプレッドシートを開けませんでした');
  var body = stockStoreCopyBody_(kv.values, sheetDeps.getSheetValues, stockLib_());
  var r = stockStoreCall_(cfg, stockStoreIo_(), 'stock_replace_all', { p: body });
  console.log('在庫を Supabase に写しました：種類 ' + r.kinds + '・品目 ' + r.items + '・記録 ' + r.records);
  return r;
}

/**
 * シートに書く行を作る（純粋）。header：そのシートの見出し行。names：Supabase の値の見出し。rows：Supabase の値の行。
 * 見出しが同じ名前の列にだけ書き、ほかの列は ''。数の字は数に、ほかの字は "'" を付ける（スプレッドシートが日付などに変えないように）。
 * 在庫上限数は、シートの見出しが `在庫上限` でもその列に書く。
 */
function stockStoreSheetRows_(header, names, rows) {
  var width = Array.isArray(header) ? header.length : 0;
  var at = [];
  for (var n = 0; n < names.length; n++) {
    var col = -1;
    for (var j = 0; j < width; j++) {
      var h = stockHeaderKey_(header[j]);
      if (h === names[n] || (names[n] === '在庫上限数' && h === '在庫上限' && col === -1)) {
        if (h === names[n]) { col = j; break; }
        col = j;
      }
    }
    at.push(col);
  }
  return rows.map(function (row) {
    var out = [];
    for (var w = 0; w < width; w++) out.push('');
    for (var i = 0; i < names.length; i++) {
      if (at[i] === -1) continue;
      var v = row[i];
      if (typeof v === 'number') out[at[i]] = v;
      else if (typeof v === 'string' && /^[0-9]{1,5}$/.test(v)) out[at[i]] = Number(v);
      else out[at[i]] = v === null || v === undefined || v === '' ? '' : "'" + String(v);
    }
    return out;
  });
}

/**
 * 手で実行・引き金（シートを直したとき・10分ごと）：スプレッドシートの種類・品目を Supabase に写す（記録には触らない）。
 * STOCK_STORE が supabase のときだけ。e（引き金の情報）があり、直したのが記録のシートなら写さない。
 */
function stockSyncMastersToSupabase(e) {
  var cfg = stockStoreConfig_(stockStoreProps_());
  if (cfg === null || cfg.ok !== true) return null;
  var sheetDeps = stockSheetOnlyDeps_();
  var kv = sheetDeps.getKindValues();
  if (!kv || kv.status !== 'ok') return null;
  if (e && e.range && typeof e.range.getSheet === 'function') {
    var edited = e.range.getSheet().getName();
    var body0 = stockStoreCopyBody_(kv.values, function () { return null; }, stockLib_(), true);
    for (var i = 0; i < body0.kinds.length; i++) {
      if (body0.kinds[i].record_sheet === edited) return null;
    }
  }
  var body = stockStoreCopyBody_(kv.values, sheetDeps.getSheetValues, stockLib_(), true);
  return stockStoreCall_(cfg, stockStoreIo_(), 'stock_replace_masters', { p: { kinds: body.kinds, items: body.items } });
}

/** 手で実行・時間の引き金：Supabase の記録を、スプレッドシートの記録のシートに写す（中身が同じシートは書かない。品目のシートには書かない）。 */
function stockMirrorToSheets() {
  var cfg = stockStoreConfig_(stockStoreProps_());
  if (cfg === null || cfg.ok !== true) return;
  var snap = stockStoreCall_(cfg, stockStoreIo_(), 'stock_values', {});
  var s = stockOpener_()();
  if (s.status !== 'ok') return;
  var names = Object.keys(snap.ids || {});
  for (var i = 0; i < names.length; i++) {
    var src = snap.sheets[names[i]];
    var sheet = s.spreadsheet.getSheetByName(names[i]);
    if (!sheet || !Array.isArray(src) || src.length === 0) continue;
    var now = sheet.getDataRange().getValues();
    if (now.length === 0) continue;
    var rows = stockStoreSheetRows_(now[0], src[0], src.slice(1));
    var width = now[0].length;
    var before = now.slice(1).map(function (r) { return r.map(function (v) { return stockStoreText_(v, stockLib_()); }).join('\t'); }).join('\n');
    var after = rows.map(function (r) { return r.map(function (v) { return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : String(v); }).join('\t'); }).join('\n');
    if (before === after) continue;
    if (now.length > 1) sheet.getRange(2, 1, now.length - 1, width).clearContent();
    if (rows.length > 0) {
      var max = sheet.getMaxRows();
      if (rows.length + 1 > max) sheet.insertRowsAfter(max, rows.length + 1 - max);
      sheet.getRange(2, 1, rows.length, width).setValues(rows);
    }
  }
}

/**
 * 手で1回実行：引き金を作る（すでにある関数の引き金は作らない）。
 * - 在庫のスプレッドシートを直したとき → stockSyncMastersToSupabase（種類・品目を Supabase へ）
 * - 10分ごと → stockSyncMastersToSupabase（取りこぼしの念のため）と stockMirrorToSheets（記録をシートへ）
 */
function stockInstallStoreTriggers() {
  var have = {};
  var list = ScriptApp.getProjectTriggers();
  for (var i = 0; i < list.length; i++) have[list[i].getHandlerFunction() + ':' + list[i].getEventType()] = true;
  var id = stockSpreadsheetId_(PropertiesService.getScriptProperties().getProperty('STOCK_SPREADSHEET_ID'));
  if (id === null) throw new Error('STOCK_SPREADSHEET_ID がありません');
  var edit = ScriptApp.EventType.ON_EDIT, clock = ScriptApp.EventType.CLOCK;
  if (!have['stockSyncMastersToSupabase:' + edit]) ScriptApp.newTrigger('stockSyncMastersToSupabase').forSpreadsheet(id).onEdit().create();
  if (!have['stockSyncMastersToSupabase:' + clock]) ScriptApp.newTrigger('stockSyncMastersToSupabase').timeBased().everyMinutes(STOCK_STORE_MIRROR_MINUTES_).create();
  if (!have['stockMirrorToSheets:' + clock]) ScriptApp.newTrigger('stockMirrorToSheets').timeBased().everyMinutes(STOCK_STORE_MIRROR_MINUTES_).create();
}

if (typeof module !== 'undefined') {
  module.exports = {
    stockProcess: stockProcess_,
    stockDoPost: stockDoPost_,
    stockParseItems: stockParseItems_,
    stockArrangeRecordValues: stockArrangeRecordValues_,
    stockCompute: stockCompute_,
    stockItemLine: stockItemLine_,
    stockTimeLabel: stockTimeLabel_,
    stockReplyText: stockReplyText_,
    stockBuildLineText: stockBuildLineText_,
    stockParseKinds: stockParseKinds_,
    stockMatchKind: stockMatchKind_,
    stockSpreadsheetId: stockSpreadsheetId_
  };
}

window.STOCK_CORE = {
  lib: stockLib_, parseRequest: stockParseRequest_, prepare: stockPrepare_, list: stockList_, record: stockRecord_,
  mine: stockMine_, history: stockHistory_, batch: stockBatch_, cancel: stockCancel_, error: stockError_, arrange: stockArrangeRecordValues_,
  forbidden: function () { return { result: 'forbidden', message: STOCK_MSG_FORBIDDEN_ }; }
};
})();
