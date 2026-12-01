// T72 自動で作ったファイル（tools/build-weed-core.js）。手で直さない。
// 窓口の除草の記録画面の計算（src/RecordForm.js）とシートの読み方（src/SheetRepo.js）を、なえログの中の除草の画面でも同じに動かすための写し。
// 秘密の値・現場の情報（場所・人の名前など）は入っていない。
(function () {
/**
 * Parser.js — 入力テキストの正規化・トークン分割・「記録の試み」判定（純粋関数）
 * GAS（V8）と Node の両方で動く。GAS では全ファイルがグローバルを共有する。
 */

// 「場所コード様」：英字先・数字先の完全形、または直後に英数字以外（補足）が続く形。
var PARSER_LOCATION_CODE_PATTERN_ = /^(?:[A-Z]+[0-9]+|[0-9]+[A-Z]+)(?![A-Z0-9])/;

/**
 * NFKC 正規化 → 全角スペースを半角に → 大文字化 → 前後空白除去。
 * 文字列以外は '' を返す。
 */
function normalizeText_(text) {
  if (typeof text !== 'string') return '';
  return text.normalize('NFKC').replace(/　/g, ' ').toUpperCase().trim();
}

/**
 * 正規化後の文字列を空白類で分割し、空要素を除いた配列を返す。
 */
function tokenize_(text) {
  var normalized = normalizeText_(text);
  if (normalized === '') return [];
  return normalized.split(/\s+/).filter(function (t) { return t !== ''; });
}

/**
 * 記録の試みか（次のどれかに当てはまれば true）：
 * R1 2トークン以上で最後のトークンが既知の手段
 * R2 2トークン以上で第2トークンが既知の手段
 * R3 第1トークンが「場所コード様」
 * tokens は正規化済み、methods は未正規化で可。
 */
function isRecordAttempt_(tokens, methods) {
  if (!tokens || tokens.length === 0) return false;
  if (PARSER_LOCATION_CODE_PATTERN_.test(tokens[0])) return true;
  if (tokens.length < 2) return false;
  var last = tokens[tokens.length - 1];
  var list = methods || [];
  for (var i = 0; i < list.length; i++) {
    var m = normalizeText_(list[i]);
    if (m !== '' && (m === tokens[1] || m === last)) return true;
  }
  return false;
}

/**
 * ハイフンをそろえる：正規化済みの文字列の中で、直前と直後の文字がどちらも英数字（[A-Z0-9]）である
 * ハイフン類（- ‐ ‑ ‒ – — ― − ー）の1文字を、それぞれ '-' に置き換える。それ以外の文字は変えない。
 * 戻り値の長さは常に s と同じ。文字列以外は '' を返す。場所の照合のときだけ使う。
 */
function foldLocationHyphens_(s) {
  if (typeof s !== 'string') return '';
  return s.replace(/([A-Z0-9])[\-‐-―−ー](?=[A-Z0-9])/g, '$1-');
}

/**
 * 最後のトークンの末尾にくっついた手段を切り離す（例：['8H除草剤'] → ['8H', '除草剤']）。
 * 次をすべて満たすときだけ、最後のトークンを「残り P」と「手段 M」に分ける（1回だけ）：
 * 1 最後のトークンが手段と完全一致しない
 * 2 最後のトークンの末尾に一致し、それより短い手段がある（最も長いものを M とする）
 * 3' 分けたあとの第1トークンが「場所コード様」か、ハイフンをそろえた値が、
 *    ハイフンをそろえた場所マスタ（locations）のどれかと完全一致する（前方一致では切り離さない）
 * 最長の M で 3' を満たさなければ、短い手段で試し直さずに切り離さない。
 * tokens は正規化済み、methods・locations は未正規化で可（空要素は無視）。
 * locations が配列でない（省略・null・undefined）か空なら、場所マスタとの一致は見ない。戻り値は常に新しい配列。
 */
function splitAttachedMethod_(tokens, methods, locations) {
  if (!tokens || tokens.length === 0) return [];
  var result = Array.prototype.slice.call(tokens);
  var src = methods || [];
  var list = [];
  for (var i = 0; i < src.length; i++) {
    var v = normalizeText_(src[i]);
    if (v !== '') list.push(v);
  }
  if (list.length === 0) return result;
  var last = result[result.length - 1];
  if (typeof last !== 'string' || list.indexOf(last) !== -1) return result;
  var best = null;
  for (var j = 0; j < list.length; j++) {
    var m = list[j];
    if (m.length >= last.length || last.slice(last.length - m.length) !== m) continue;
    if (best === null || m.length > best.length) best = m;
  }
  if (best === null) return result;
  var rest = last.slice(0, last.length - best.length);
  var first = result.length === 1 ? rest : result[0];
  if (!PARSER_LOCATION_CODE_PATTERN_.test(first) && !parserIsMasterLocation_(first, locations)) return result;
  result.splice(result.length - 1, 1, rest, best);
  return result;
}

/** ハイフンをそろえた token が、ハイフンをそろえた場所マスタのどれかと完全一致するか。 */
function parserIsMasterLocation_(token, locations) {
  if (typeof token !== 'string' || token === '' || !Array.isArray(locations)) return false;
  var folded = foldLocationHyphens_(token);
  for (var i = 0; i < locations.length; i++) {
    var v = normalizeText_(locations[i]);
    if (v !== '' && foldLocationHyphens_(v) === folded) return true;
  }
  return false;
}

if (typeof module !== 'undefined') {
  module.exports = {
    normalizeText: normalizeText_, tokenize: tokenize_, isRecordAttempt: isRecordAttempt_,
    splitAttachedMethod: splitAttachedMethod_, foldLocationHyphens: foldLocationHyphens_
  };
}

function formatJst_(ms) {
  var d = new Date(Math.floor(ms / 1000) * 1000 + 9 * 60 * 60 * 1000);
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
    ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
}
/**
 * Query.js — 最終除草日の照会（「一覧」「<場所コード>？」）の判定と返信文の組み立て（純粋関数）。
 * GAS（V8）と Node の両方で動く。GAS では全ファイルがグローバルを共有するので、
 * 補助関数・定数は query で始めて _ で終える名前にする。
 * 日時はすべて getUTC* 系で +9 時間して JST として扱う（実行環境の TZ に依存しない）。
 */

var QUERY_LOCATION_CODE_FULL_PATTERN_ = /^(?:[A-Z]+[0-9]+|[0-9]+[A-Z]+)(?:-[A-Z0-9]+)*$/;
var QUERY_RECEIVED_AT_PATTERN_ = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
var QUERY_JST_OFFSET_MS_ = 9 * 60 * 60 * 1000;
var QUERY_DAY_MS_ = 24 * 60 * 60 * 1000;
var QUERY_MAX_TEXT_LENGTH_ = 5000;
var QUERY_MAX_NOTE_CHARS_ = 20;
var QUERY_HISTORY_COUNT_ = 3;
var QUERY_LIST_HEADER_ = '最終除草日（古い順）';
// T32 §0.13 一覧・照会の「〇〇より依頼中」の印（HEAD ＋ 表示名 ＋ TAIL。例 【やまだより依頼中】）
var QUERY_REQUEST_MARK_HEAD_ = '【';
var QUERY_REQUEST_MARK_TAIL_ = 'より依頼中】';
// T33 §0.6 依頼先があるときの印（HEAD ＋ 表示名 ＋ FROM ＋ 依頼先 ＋ TO_TAIL。例 【社長よりやまだへ依頼中】）
var QUERY_REQUEST_MARK_FROM_ = 'より';
var QUERY_REQUEST_MARK_TO_TAIL_ = 'へ依頼中】';

/** Node では require、GAS では共有グローバルから normalizeText・foldLocationHyphens を得る。 */
function queryLib_() {
  if (typeof module !== 'undefined' && typeof require === 'function') {
    var parser = require('./Parser');
    return { normalizeText: parser.normalizeText, foldLocationHyphens: parser.foldLocationHyphens };
  }
  return { normalizeText: normalizeText_, foldLocationHyphens: foldLocationHyphens_ };
}

/** マスタ場所一覧：正規化し、空文字を除き、重複を除く（最初の位置を残す）。 */
function queryLocations_(locations) {
  var lib = queryLib_();
  var result = [];
  if (!Array.isArray(locations)) return result;
  for (var i = 0; i < locations.length; i++) {
    var v = lib.normalizeText(locations[i]);
    if (v !== '' && result.indexOf(v) === -1) result.push(v);
  }
  return result;
}

/**
 * §0.2 照会の判定。'?' の前の部分のハイフンをそろえ（foldLocationHyphens）、ハイフンをそろえた
 * 場所マスタと完全一致すれば、マスタの並びで最初のものの「場所マスタの表記」で history を返す。
 * 一致せず、そろえた値が場所コードの完全形（'-' ＋英数字の続きを含む）なら unknown_location。
 */
function parseQueryText_(text, locations) {
  if (typeof text !== 'string') return { kind: 'none' };
  var lib = queryLib_();
  var s = lib.normalizeText(text);
  if (s === '一覧') return { kind: 'list' };
  if (s.length > 0 && s.charAt(s.length - 1) === '?') {
    var c = lib.foldLocationHyphens(s.slice(0, s.length - 1).trim());
    var locs = queryLocations_(locations);
    for (var i = 0; c !== '' && i < locs.length; i++) {
      if (lib.foldLocationHyphens(locs[i]) === c) return { kind: 'history', locationCode: locs[i] };
    }
    if (QUERY_LOCATION_CODE_FULL_PATTERN_.test(c)) return { kind: 'unknown_location', code: c };
  }
  return { kind: 'none' };
}

/** セルの前処理：文字列化 → 先頭の ' を1文字だけ除く → 前後空白除去。null・undefined は ''。 */
function queryCell_(v) {
  if (v === null || v === undefined) return '';
  var s = typeof v === 'string' ? v : String(v);
  if (s.charAt(0) === "'") s = s.slice(1);
  return s.trim();
}

function queryPad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

/** 年月日時分秒（JST）を 'yyyy-MM-dd HH:mm:ss' にする。 */
function queryFormatParts_(y, mo, d, h, mi, s) {
  var ys = String(y);
  while (ys.length < 4) ys = '0' + ys;
  return ys + '-' + queryPad2_(mo) + '-' + queryPad2_(d) + ' ' +
    queryPad2_(h) + ':' + queryPad2_(mi) + ':' + queryPad2_(s);
}

/** エポックミリ秒を JST の { y, mo, d, h, mi, s } にする。 */
function queryJstParts_(ms) {
  var t = new Date(Math.floor(ms / 1000) * 1000 + QUERY_JST_OFFSET_MS_);
  return {
    y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(),
    h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds()
  };
}

/** 暦日（年月日）の通し日数。 */
function queryDayNumber_(y, mo, d) {
  var t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  return Math.floor(t.getTime() / QUERY_DAY_MS_);
}

/** その月の日数。 */
function queryDaysInMonth_(y, mo) {
  return queryDayNumber_(y, mo + 1, 1) - queryDayNumber_(y, mo, 1);
}

/** 受信日時セルを JST の 'yyyy-MM-dd HH:mm:ss' にする。無効なら null。 */
function queryReceivedAt_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var ms = v.getTime();
    if (typeof ms !== 'number' || !isFinite(ms)) return null;
    var p = queryJstParts_(ms);
    return queryFormatParts_(p.y, p.mo, p.d, p.h, p.mi, p.s);
  }
  var s = queryCell_(v);
  var m = QUERY_RECEIVED_AT_PATTERN_.exec(s);
  if (!m) return null;
  var y = Number(m[1]);
  var mo = Number(m[2]);
  var d = Number(m[3]);
  var h = Number(m[4]);
  var mi = Number(m[5]);
  var sec = Number(m[6]);
  if (mo < 1 || mo > 12) return null;
  if (d < 1 || d > queryDaysInMonth_(y, mo)) return null;
  if (h > 23 || mi > 59 || sec > 59) return null;
  return s;
}

/**
 * T27 §0.3 取消の列のセルが「印あり」か。true は印あり、false・null・undefined は印なし。
 * それ以外は文字列化し、先頭の ' を1文字除いて前後の空白を除いた値が空でなければ印あり。
 */
function queryIsCancelled_(v) {
  if (v === true) return true;
  if (v === false || v === null || v === undefined) return false;
  var s = String(v);
  if (s.charAt(0) === "'") s = s.slice(1);
  return s.trim() !== '';
}

/** §0.3 記録シートの値から有効な行だけを読む。 */
function extractRecords_(values) {
  var result = [];
  if (!Array.isArray(values)) return result;
  var lib = queryLib_();
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row)) continue;
    if (queryIsCancelled_(row[7])) continue;
    var receivedAt = queryReceivedAt_(row[0]);
    if (receivedAt === null) continue;
    var locationCode = lib.normalizeText(queryCell_(row[2]));
    if (locationCode === '') continue;
    var method = queryCell_(row[3]);
    if (method === '') continue;
    var sender = queryCell_(row[1]);
    result.push({
      receivedAt: receivedAt,
      sender: sender === '' ? '不明' : sender,
      locationCode: locationCode,
      method: method,
      note: queryCell_(row[5]),
      rowIndex: i
    });
  }
  return result;
}

/** a が b より新しければ正、古ければ負（受信日時、同じならシートで下の行ほど新しい）。 */
function queryCompareNewness_(a, b) {
  if (a.receivedAt !== b.receivedAt) return a.receivedAt > b.receivedAt ? 1 : -1;
  return a.rowIndex - b.rowIndex;
}

/** 記録の日付表示（M/DD、現在と年が違えば YYYY/M/DD）。 */
function queryDateLabel_(receivedAt, nowParts) {
  var y = Number(receivedAt.slice(0, 4));
  var mo = Number(receivedAt.slice(5, 7));
  var label = mo + '/' + receivedAt.slice(8, 10);
  return y === nowParts.y ? label : receivedAt.slice(0, 4) + '/' + label;
}

/** 経過日数の表示（暦日の差）。未来なら ''。 */
function queryElapsedLabel_(receivedAt, nowParts) {
  var diff = queryDayNumber_(nowParts.y, nowParts.mo, nowParts.d) -
    queryDayNumber_(Number(receivedAt.slice(0, 4)), Number(receivedAt.slice(5, 7)), Number(receivedAt.slice(8, 10)));
  if (diff === 0) return '（今日）';
  if (diff > 0) return '（' + diff + '日前）';
  return '';
}

/** 手段と補足（補足は20文字を超えたら省略）。 */
function queryMethodLabel_(record) {
  if (record.note === '') return record.method;
  var chars = Array.from(record.note);
  var note = chars.length > QUERY_MAX_NOTE_CHARS_ ? chars.slice(0, QUERY_MAX_NOTE_CHARS_).join('') + '…' : record.note;
  return record.method + ' ' + note;
}

/** 上限の文字数：maxLength が 1 以上の整数ならその値、それ以外は 5000。 */
function queryMaxLength_(maxLength) {
  if (typeof maxLength === 'number' && isFinite(maxLength) && Math.floor(maxLength) === maxLength && maxLength >= 1) {
    return maxLength;
  }
  return QUERY_MAX_TEXT_LENGTH_;
}

/** 見出し＋行を上限（既定 5000）文字以下にまとめる（超えるときは末尾の行を省略し、省略行を付ける）。 */
function queryLimitText_(header, lines, maxLength) {
  var limit = queryMaxLength_(maxLength);
  var full = [header].concat(lines).join('\n');
  if (full.length <= limit) return full;
  var best = 0;
  var used = header.length;
  for (var k = 0; k <= lines.length - 1; k++) {
    if (k > 0) used += 1 + lines[k - 1].length;
    var total = used + 1 + queryOmitText_(lines.length - k).length;
    if (total <= limit) best = k;
  }
  return [header].concat(lines.slice(0, best), [queryOmitText_(lines.length - best)]).join('\n');
}

function queryOmitText_(n) {
  return 'ほか ' + n + ' 件は文字数の上限のため省略しました';
}

/**
 * T32 §0.13 その場所の依頼中の印（なければ ''）。requests は [{ locationCode, requester }]
 * （requester は表示名の決まりを当てた後の文字列）。配列でなければ ''。locationCode は正規化して照合し、最初の1件を使う。
 */
function queryRequestMark_(locationCode, requests) {
  if (!Array.isArray(requests)) return '';
  var lib = queryLib_();
  var code = lib.normalizeText(locationCode);
  if (code === '') return '';
  for (var i = 0; i < requests.length; i++) {
    var q = requests[i];
    if (!q || typeof q !== 'object' || typeof q.locationCode !== 'string' || typeof q.requester !== 'string') continue;
    if (lib.normalizeText(q.locationCode) !== code) continue;
    // T33 §0.6 依頼先が空でない文字列のときだけ「〇〇より〇〇へ依頼中」
    if (typeof q.requestee === 'string' && q.requestee !== '') {
      return QUERY_REQUEST_MARK_HEAD_ + q.requester + QUERY_REQUEST_MARK_FROM_ + q.requestee + QUERY_REQUEST_MARK_TO_TAIL_;
    }
    return QUERY_REQUEST_MARK_HEAD_ + q.requester + QUERY_REQUEST_MARK_TAIL_;
  }
  return '';
}

/**
 * 一覧照会の返信文。maxLength（省略可）は文字数の上限（1 以上の整数でなければ 5000）。
 * requests（省略可。T32 §0.13）があれば、依頼中の場所の行の末尾に印を付ける。
 */
function buildListText_(locations, values, nowMs, maxLength, requests) {
  var entries = queryListEntries_(locations, values, nowMs, requests);
  if (entries.length === 0) return '場所マスタに場所が登録されていません';
  var nowParts = queryJstParts_(nowMs);
  var width = 0;
  for (var i = 0; i < entries.length; i++) {
    var len = Array.from(entries[i].code).length;
    if (len > width) width = len;
  }
  var lines = [];
  for (var k = 0; k < entries.length; k++) {
    var e = entries[k];
    var head = e.code + new Array(width - Array.from(e.code).length + 2).join(' ');
    if (e.record === null) {
      lines.push(head + '記録なし' + e.mark);
    } else {
      lines.push(head + e.dateLabel + ' ' +
        queryMethodLabel_(e.record) + queryElapsedLabel_(e.record.receivedAt, nowParts) + e.mark);
    }
  }
  return queryLimitText_(QUERY_LIST_HEADER_, lines, maxLength);
}

/**
 * T40 §0.3 一覧の並び（古い順。記録なしが先。同じならマスタの順）と各行の値（純粋関数）。
 * → [{ code, record: { receivedAt, method, note } | null, dateLabel, elapsedDays, mark }]。場所がなければ []。
 */
function queryListEntries_(locations, values, nowMs, requests) {
  var locs = queryLocations_(locations);
  if (locs.length === 0) return [];
  var records = extractRecords_(values);
  var nowParts = queryJstParts_(nowMs);
  var list = [];
  for (var i = 0; i < locs.length; i++) {
    var latest = null;
    for (var j = 0; j < records.length; j++) {
      if (records[j].locationCode !== locs[i]) continue;
      if (latest === null || queryCompareNewness_(records[j], latest) > 0) latest = records[j];
    }
    list.push({ code: locs[i], index: i, latest: latest });
  }
  list.sort(function (a, b) {
    if (a.latest === null || b.latest === null) {
      if (a.latest === null && b.latest === null) return a.index - b.index;
      return a.latest === null ? -1 : 1;
    }
    if (a.latest.receivedAt !== b.latest.receivedAt) return a.latest.receivedAt < b.latest.receivedAt ? -1 : 1;
    return a.index - b.index;
  });
  var result = [];
  for (var k = 0; k < list.length; k++) {
    var r = list[k].latest;
    var elapsedDays = null;
    if (r !== null) {
      var diff = queryDayNumber_(nowParts.y, nowParts.mo, nowParts.d) -
        queryDayNumber_(Number(r.receivedAt.slice(0, 4)), Number(r.receivedAt.slice(5, 7)), Number(r.receivedAt.slice(8, 10)));
      if (diff >= 0) elapsedDays = diff;
    }
    result.push({
      code: list[k].code,
      record: r === null ? null : { receivedAt: r.receivedAt, method: r.method, note: r.note },
      dateLabel: r === null ? '' : queryDateLabel_(r.receivedAt, nowParts),
      elapsedDays: elapsedDays,
      mark: queryRequestMark_(list[k].code, requests)
    });
  }
  return result;
}

var QUERY_FLEX_RED_ = '#C62828';
var QUERY_FLEX_ORANGE_ = '#B26A00';
var QUERY_FLEX_BLACK_ = '#111111';
var QUERY_FLEX_GRAY_ = '#666666';
var QUERY_FLEX_LIGHT_ = '#777777';
var QUERY_FLEX_NO_RECORD_ = '記録なし';
var QUERY_FLEX_NO_DATE_ = '—';
var QUERY_FLEX_TAGS_ = {
  due: { text: '今すぐ！', bg: '#C62828', color: '#FFFFFF' },
  soon: { text: 'もうすぐ', bg: '#F9A825', color: '#222222' }
};
var QUERY_FLEX_INTERVAL_NG_ = '今すぐ・もうすぐ：間隔マスタが正しくないため出せません';

/** T40 §0.5 エポックミリ秒 → JST の `M/D H:mm`（月・日・時は先頭の0なし、分は2桁）。 */
function queryFlexTimeLabel_(nowMs) {
  var p = queryJstParts_(nowMs);
  return p.mo + '/' + p.d + ' ' + p.h + ':' + queryPad2_(p.mi);
}

/** T40 §0.5 除草の一覧の1行（ROW）。item は mapPageWeedStatuses_ の items の1件か null。 */
function queryFlexRow_(entry, item) {
  var status = item && typeof item === 'object' ? item.status : null;
  var color = status === 'due' ? QUERY_FLEX_RED_ : status === 'soon' ? QUERY_FLEX_ORANGE_ : QUERY_FLEX_BLACK_;
  var weight = status === 'due' || status === 'soon' ? 'bold' : 'regular';
  var rec = entry.record;
  var line1 = [{ type: 'text', text: rec === null ? QUERY_FLEX_NO_RECORD_ : rec.method, size: 'sm', color: color, weight: weight, flex: 0 }];
  if (status === 'due' || status === 'soon') {
    var tag = QUERY_FLEX_TAGS_[status];
    line1.push({
      type: 'box', layout: 'vertical', flex: 0, backgroundColor: tag.bg, cornerRadius: '8px',
      paddingStart: '6px', paddingEnd: '6px', paddingTop: '1px', paddingBottom: '1px', justifyContent: 'center',
      contents: [{ type: 'text', text: tag.text, size: 'xxs', weight: 'bold', color: tag.color }]
    });
  }
  var mid = [{ type: 'box', layout: 'horizontal', spacing: 'sm', contents: line1 }];
  if (entry.mark !== '') mid.push({ type: 'text', text: entry.mark, size: 'xxs', weight: 'bold', color: QUERY_FLEX_RED_, wrap: true });
  if (rec !== null && typeof rec.note === 'string' && rec.note !== '') {
    var chars = Array.from(rec.note);
    var note = chars.length > QUERY_MAX_NOTE_CHARS_ ? chars.slice(0, QUERY_MAX_NOTE_CHARS_).join('') + '…' : rec.note;
    mid.push({ type: 'text', text: note, size: 'xxs', color: QUERY_FLEX_LIGHT_, wrap: true });
  }
  var right = [{ type: 'text', text: rec === null ? QUERY_FLEX_NO_DATE_ : entry.dateLabel, size: 'sm', color: color, weight: weight, align: 'end' }];
  if (typeof entry.elapsedDays === 'number' && entry.elapsedDays >= 0) {
    right.push({ type: 'text', text: entry.elapsedDays === 0 ? '今日' : entry.elapsedDays + '日前', size: 'xxs', color: QUERY_FLEX_LIGHT_, align: 'end' });
  }
  return {
    type: 'box', layout: 'horizontal', spacing: 'sm', paddingTop: '6px', paddingBottom: '6px',
    contents: [
      { type: 'text', text: entry.code, size: 'sm', weight: 'bold', color: color, wrap: true, flex: 2, gravity: 'center' },
      { type: 'box', layout: 'vertical', flex: 5, justifyContent: 'center', contents: mid },
      { type: 'box', layout: 'vertical', flex: 2, justifyContent: 'center', contents: right }
    ]
  };
}

/**
 * T40 §0.5・§0.6 除草の一覧の Flex の spec（純粋関数）。entries は queryListEntries_ の戻り値、
 * statuses は mapPageWeedStatuses_ の戻り値。場所がない・nowMs が数でなければ null。
 */
function buildListFlex_(entries, statuses, nowMs) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  if (typeof nowMs !== 'number' || !isFinite(nowMs)) return null;
  var st = statuses && typeof statuses === 'object' ? statuses : {};
  var intervalOk = st.intervalOk === true;
  var items = Array.isArray(st.items) ? st.items : [];
  var byCode = {};
  var due = 0;
  var soon = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (!it || typeof it !== 'object' || typeof it.code !== 'string') continue;
    if (!Object.prototype.hasOwnProperty.call(byCode, it.code)) byCode[it.code] = it;
    if (it.status === 'due') due++;
    else if (it.status === 'soon') soon++;
  }
  var title = QUERY_LIST_HEADER_ + '・' + queryFlexTimeLabel_(nowMs) + ' 時点';
  var summary = intervalOk ? '今すぐ：' + due + 'か所　もうすぐ：' + soon + 'か所' : QUERY_FLEX_INTERVAL_NG_;
  var marked = intervalOk && due + soon >= 1;
  var head = [
    { type: 'text', text: title, size: 'xs', color: QUERY_FLEX_GRAY_, wrap: true },
    { type: 'text', text: summary, size: 'sm', weight: 'bold', color: marked ? QUERY_FLEX_RED_ : QUERY_FLEX_GRAY_, wrap: true, margin: 'xs' }
  ];
  if (marked && typeof MAP_PAGE_SOON_MAX_DAYS_ === 'number') {
    head.push({ type: 'text', text: '赤＝今すぐ（時期を過ぎた・依頼中）　オレンジ＝もうすぐ（あと' + MAP_PAGE_SOON_MAX_DAYS_ + '日以内）',
      size: 'xs', color: QUERY_FLEX_GRAY_, wrap: true, margin: 'xs' });
  }
  var rows = [];
  for (var k = 0; k < entries.length; k++) {
    var e = entries[k];
    if (!e || typeof e !== 'object' || typeof e.code !== 'string' || typeof e.mark !== 'string' || typeof e.dateLabel !== 'string') return null;
    if (e.record !== null && (!e.record || typeof e.record !== 'object')) return null;
    var item = intervalOk && Object.prototype.hasOwnProperty.call(byCode, e.code) ? byCode[e.code] : null;
    rows.push({ contents: [queryFlexRow_(e, item), { type: 'separator', color: '#EEEEEE' }], carry: [] });
  }
  return {
    altText: title + '\n' + summary,
    contAltText: title + '（つづき）',
    head: head,
    contHead: [{ type: 'text', text: title + '（つづき）', size: 'xs', color: QUERY_FLEX_GRAY_, wrap: true }],
    rows: rows
  };
}

/** 場所照会の返信文（新しい順に最大3件）。requests（省略可。T32 §0.13）で依頼中なら1行目に印だけの行を置く。 */
function buildHistoryText_(locationCode, values, nowMs, requests) {
  var nowParts = queryJstParts_(nowMs);
  var records = extractRecords_(values).filter(function (r) { return r.locationCode === locationCode; });
  records.sort(function (a, b) { return queryCompareNewness_(b, a); });
  var lines = [];
  for (var i = 0; i < records.length && i < QUERY_HISTORY_COUNT_; i++) {
    var r = records[i];
    lines.push(queryDateLabel_(r.receivedAt, nowParts) + ' ' + queryMethodLabel_(r) + '（' + r.sender + '）');
  }
  if (lines.length === 0) lines.push('記録なし');
  var text = queryLimitText_(locationCode + ' の直近の記録', lines);
  var mark = queryRequestMark_(locationCode, requests);
  return mark === '' ? text : mark + '\n' + text;
}

/** 未登録の場所の照会の返信文。 */
function buildUnknownLocationText_(code) {
  return '場所コード ' + code + ' は場所マスタにありません';
}

if (typeof module !== 'undefined') {
  module.exports = {
    parseQueryText: parseQueryText_,
    extractRecords: extractRecords_,
    buildListText: buildListText_,
    buildHistoryText: buildHistoryText_,
    buildUnknownLocationText: buildUnknownLocationText_
  };
}

/**
 * Alert.js — 除草時期の計算と天気（雨）の判定（純粋関数）。
 * GAS（V8）と Node の両方で動く。GAS では全ファイルがグローバルを共有するので、
 * 補助関数・定数は alert で始めて _ で終える名前にする。
 * 日付はすべて getUTC* 系で +9 時間して JST の暦日として扱う（実行環境の TZ に依存しない）。
 * 例外を投げず、引数を変更しない。
 */

var ALERT_JST_OFFSET_MS_ = 9 * 60 * 60 * 1000;
var ALERT_DAY_MS_ = 24 * 60 * 60 * 1000;
var ALERT_DIGITS_PATTERN_ = /^\d+$/;
var ALERT_DECIMAL_PATTERN_ = /^-?\d+(\.\d+)?$/;
var ALERT_GROUP_ID_PATTERN_ = /^C[0-9a-f]{32}$/;
var ALERT_USER_ID_PATTERN_ = /^U[0-9a-f]{32}$/;
var ALERT_WEATHER_BASE_URL_ = 'https://api.open-meteo.com/v1/forecast';

/** Node では require、GAS では共有グローバルから normalizeText・extractRecords を得る。 */
function alertLib_() {
  if (typeof module !== 'undefined' && typeof require === 'function') {
    return {
      normalizeText: require('./Parser').normalizeText,
      extractRecords: require('./Query').extractRecords
    };
  }
  return { normalizeText: normalizeText_, extractRecords: extractRecords_ };
}

/** セルの前処理：文字列化 → 先頭の ' を1文字だけ除く → 前後空白除去。null・undefined は ''。 */
function alertCell_(v) {
  if (v === null || v === undefined) return '';
  var s = typeof v === 'string' ? v : String(v);
  if (s.charAt(0) === "'") s = s.slice(1);
  return s.trim();
}

function alertPad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

/** UTC として扱う Date の年月日を 'yyyy-MM-dd' にする。 */
function alertFormatUtcDate_(t) {
  var ys = String(t.getUTCFullYear());
  while (ys.length < 4) ys = '0' + ys;
  return ys + '-' + alertPad2_(t.getUTCMonth() + 1) + '-' + alertPad2_(t.getUTCDate());
}

/** 暦日（年月日）の Date（UTC の 0 時）。日は範囲外でも暦どおり繰り上がる。 */
function alertUtcDay_(y, mo, d) {
  var t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  return t;
}

/** 暦日の通し日数。 */
function alertDayNumber_(t) {
  return Math.floor(t.getTime() / ALERT_DAY_MS_);
}

/** nowMs の JST の暦日を 'yyyy-MM-dd' で返す。数でなければ ''。 */
function jstDateString_(nowMs) {
  if (typeof nowMs !== 'number' || !isFinite(nowMs)) return '';
  return alertFormatUtcDate_(new Date(nowMs + ALERT_JST_OFFSET_MS_));
}

/** 整数セル（数値セルは整数、文字列は正規化後が数字だけ）を min〜max で読む。不正なら null。 */
function alertIntCell_(v, min, max, lib) {
  var n;
  if (typeof v === 'number') {
    n = v;
  } else if (typeof v === 'string') {
    var s = lib.normalizeText(alertCell_(v));
    if (!ALERT_DIGITS_PATTERN_.test(s)) return null;
    n = Number(s);
  } else {
    return null;
  }
  if (!isFinite(n) || Math.floor(n) !== n || n < min || n > max) return null;
  return n;
}

var ALERT_KIND_HOUSE_HEADER_ = 'ハウス（日）';
var ALERT_KIND_FIELD_HEADER_ = 'ほ場（日）';
var ALERT_KIND_FALLBACK_HEADER_ = '除草剤（日）';
var ALERT_KIND_COLUMN_HEADER_ = '区分';
var ALERT_KIND_HOUSE_ = 'ハウス';
var ALERT_KIND_FIELD_ = 'ほ場';
var ALERT_KIND_FIELD_ALT_ = '圃場';

/** T49 §0.2 見出し・区分のセルのキー（前処理 → NFKC → 空白をすべて除く）。 */
function alertKindHeaderKey_(v) {
  return alertCell_(v).normalize('NFKC').replace(/\s/g, '');
}

/** T49 §0.3 場所マスタの値から区分の表 { 正規化した場所コード: 'house' | 'field' } を作る。 */
function alertKindValues_(locationValues, lib) {
  var table = {};
  if (!Array.isArray(locationValues) || locationValues.length === 0) return table;
  var head = locationValues[0];
  if (!Array.isArray(head)) return table;
  var key = alertKindHeaderKey_(ALERT_KIND_COLUMN_HEADER_);
  var col = -1;
  var count = 0;
  for (var c = 2; c < head.length; c++) {
    if (alertKindHeaderKey_(head[c]) === key) {
      col = c;
      count++;
    }
  }
  if (count !== 1) return table;
  var houseKey = alertKindHeaderKey_(ALERT_KIND_HOUSE_);
  var fieldKey = alertKindHeaderKey_(ALERT_KIND_FIELD_);
  var fieldAltKey = alertKindHeaderKey_(ALERT_KIND_FIELD_ALT_);
  for (var i = 1; i < locationValues.length; i++) {
    var row = locationValues[i];
    if (!Array.isArray(row)) continue;
    var v = row[0];
    var code = v === null || v === undefined ? '' : lib.normalizeText(String(v).trim());
    if (code === '') continue;
    if (Object.prototype.hasOwnProperty.call(table, code)) continue;
    var k = alertKindHeaderKey_(row[col]);
    if (k === houseKey) table[code] = 'house';
    else if (k === fieldKey || k === fieldAltKey) table[code] = 'field';
  }
  return table;
}

// T64 場所マスタの任意の見出し「間隔の調整（日）」（その場所だけ、間隔マスタの日数に足す・引く日数）
var ALERT_ADJUST_COLUMN_HEADER_ = '間隔の調整（日）';
var ALERT_ADJUST_MAX_DAYS_ = 365;
var ALERT_ADJUST_PATTERN_ = /^[+-]?\d+$/;

/** T64 調整のセルを読む（整数。-365〜365。全角・前後の空白・先頭の + と全角のマイナスを吸収）。空欄・正しくない値は 0。 */
function alertAdjustCell_(v, lib) {
  var n;
  if (typeof v === 'number') {
    n = v;
  } else if (typeof v === 'string') {
    var s = lib.normalizeText(alertCell_(v)).replace(/^−/, '-');
    if (!ALERT_ADJUST_PATTERN_.test(s)) return 0;
    n = Number(s);
  } else {
    return 0;
  }
  if (!isFinite(n) || Math.floor(n) !== n || n < -ALERT_ADJUST_MAX_DAYS_ || n > ALERT_ADJUST_MAX_DAYS_) return 0;
  return n === 0 ? 0 : n;
}

/**
 * T64 場所マスタの値から調整の表 { 正規化した場所コード: 日数（0 でない整数） } を作る。
 * 見出し「間隔の調整（日）」の列（C 列より右）がちょうど1つのときだけ読む。同じ場所コードは上の行を使う。調整が 0 の場所は表に入れない。
 */
function alertAdjustValues_(locationValues, lib) {
  var table = {};
  if (!Array.isArray(locationValues) || locationValues.length === 0) return table;
  var head = locationValues[0];
  if (!Array.isArray(head)) return table;
  var key = alertKindHeaderKey_(ALERT_ADJUST_COLUMN_HEADER_);
  var col = -1;
  var count = 0;
  for (var c = 2; c < head.length; c++) {
    if (alertKindHeaderKey_(head[c]) === key) {
      col = c;
      count++;
    }
  }
  if (count !== 1) return table;
  var seen = {};
  for (var i = 1; i < locationValues.length; i++) {
    var row = locationValues[i];
    if (!Array.isArray(row)) continue;
    var v = row[0];
    var code = v === null || v === undefined ? '' : lib.normalizeText(String(v).trim());
    if (code === '') continue;
    if (Object.prototype.hasOwnProperty.call(seen, code)) continue;
    seen[code] = true;
    var n = alertAdjustCell_(row[col], lib);
    if (n !== 0) table[code] = n;
  }
  return table;
}

/** T64 調整の表に1つでも場所があるか。 */
function alertAdjustHasAny_(table) {
  for (var k in table) {
    if (Object.prototype.hasOwnProperty.call(table, k)) return true;
  }
  return false;
}

/** T64 intervals（parseIntervalValues_ の戻り値の intervals）から、code の調整の日数を得る。なければ 0。 */
function alertAdjustOf_(intervals, code) {
  if (!intervals || typeof intervals !== 'object' || Array.isArray(intervals)) return 0;
  var t = intervals.adjustOf;
  if (!t || typeof t !== 'object' || !Object.prototype.hasOwnProperty.call(t, code)) return 0;
  var n = t[code];
  if (typeof n !== 'number' || !isFinite(n) || Math.floor(n) !== n) return 0;
  if (n < -ALERT_ADJUST_MAX_DAYS_ || n > ALERT_ADJUST_MAX_DAYS_) return 0;
  return n;
}

/** T49 §0.3 名前の決まり：正規化した場所コードに H を含めばハウス、含まなければほ場。 */
function alertKindOfCode_(code) {
  return String(code).indexOf('H') !== -1 ? 'house' : 'field';
}

/** T49 §0.2 新しい形の間隔マスタを読む（cols は月以外の列の添字。fallback は -1 のときなし）。 */
function alertKindIntervals_(values, cols, lib) {
  var rows = [];
  var invalid = false;
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row)) continue;
    var fbCell = cols.fallback >= 0 ? row[cols.fallback] : '';
    if (alertCell_(row[0]) === '' && alertCell_(row[cols.house]) === '' &&
        alertCell_(row[cols.field]) === '' && alertCell_(fbCell) === '') continue;
    var month = alertIntCell_(row[0], 1, 12, lib);
    if (month === null) {
      invalid = true;
      continue;
    }
    var pair = [row[cols.house], row[cols.field]];
    var got = [null, null];
    var bad = false;
    for (var p = 0; p < 2; p++) {
      if (alertCell_(pair[p]) !== '') {
        got[p] = alertIntCell_(pair[p], 1, 365, lib);
        if (got[p] === null) bad = true;
      } else if (cols.fallback >= 0 && alertCell_(fbCell) !== '') {
        got[p] = alertIntCell_(fbCell, 1, 365, lib);
        if (got[p] === null) bad = true;
      }
    }
    if (bad) {
      invalid = true;
      continue;
    }
    rows.push({ month: month, house: got[0], field: got[1] });
  }
  if (invalid) return { ok: false, reason: 'invalid_row' };
  var house = [];
  var field = [];
  var seen = [];
  for (var m = 0; m < 12; m++) {
    house.push(null);
    field.push(null);
    seen.push(false);
  }
  for (var j = 0; j < rows.length; j++) {
    if (seen[rows[j].month - 1]) return { ok: false, reason: 'duplicate_month' };
    seen[rows[j].month - 1] = true;
    house[rows[j].month - 1] = rows[j].house;
    field[rows[j].month - 1] = rows[j].field;
  }
  if (rows.length === 0) return { ok: false, reason: 'empty' };
  for (var k = 0; k < 12; k++) {
    if (house[k] === null || field[k] === null) return { ok: false, reason: 'missing_month' };
  }
  return { ok: true, house: house, field: field };
}

/**
 * §0.2 間隔マスタの値を読む。T49：ハウス（日）・ほ場（日）の列がちょうど1つずつなら新しい形で読み、
 * そのときだけ locationSource（場所マスタの値か、それを返す関数）から区分の表を作る。
 * T64：場所マスタに「間隔の調整（日）」の列があり、0 でない場所が1つでもあれば、intervals に adjustOf（調整の表）を足す。
 * 古い形（月と日数だけ）の間隔マスタでも locationSource を読み、調整があるときだけ intervals を
 * { house, field, kindOf: {}, adjustOf }（house と field は同じ12個）にする。調整がなければ今までどおり配列。
 */
function parseIntervalValues_(values, locationSource) {
  if (!Array.isArray(values)) return { ok: false, reason: 'missing' };
  var lib = alertLib_();
  var head = Array.isArray(values[0]) ? values[0] : [];
  var houseKey = alertKindHeaderKey_(ALERT_KIND_HOUSE_HEADER_);
  var fieldKey = alertKindHeaderKey_(ALERT_KIND_FIELD_HEADER_);
  var fbKey = alertKindHeaderKey_(ALERT_KIND_FALLBACK_HEADER_);
  var houseCols = [];
  var fieldCols = [];
  var fbCols = [];
  for (var c = 1; c < head.length; c++) {
    var hk = alertKindHeaderKey_(head[c]);
    if (hk === houseKey) houseCols.push(c);
    else if (hk === fieldKey) fieldCols.push(c);
    else if (hk === fbKey) fbCols.push(c);
  }
  if (houseCols.length > 1 || fieldCols.length > 1) return { ok: false, reason: 'duplicate_header' };
  if (houseCols.length === 1 && fieldCols.length === 1) {
    var res = alertKindIntervals_(values, {
      house: houseCols[0],
      field: fieldCols[0],
      fallback: fbCols.length === 1 ? fbCols[0] : -1
    }, lib);
    if (!res.ok) return res;
    var locValues = typeof locationSource === 'function' ? locationSource() : locationSource;
    var kindIntervals = { house: res.house, field: res.field, kindOf: alertKindValues_(locValues, lib) };
    var kindAdjust = alertAdjustValues_(locValues, lib);
    if (alertAdjustHasAny_(kindAdjust)) kindIntervals.adjustOf = kindAdjust;
    return { ok: true, intervals: kindIntervals };
  }
  var rows = [];
  var invalid = false;
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row)) continue;
    if (alertCell_(row[0]) === '' && alertCell_(row[1]) === '') continue;
    var month = alertIntCell_(row[0], 1, 12, lib);
    var days = alertIntCell_(row[1], 1, 365, lib);
    if (month === null || days === null) {
      invalid = true;
      continue;
    }
    rows.push({ month: month, days: days });
  }
  if (invalid) return { ok: false, reason: 'invalid_row' };
  var intervals = [];
  for (var m = 0; m < 12; m++) intervals.push(null);
  for (var j = 0; j < rows.length; j++) {
    if (intervals[rows[j].month - 1] !== null) return { ok: false, reason: 'duplicate_month' };
    intervals[rows[j].month - 1] = rows[j].days;
  }
  if (rows.length === 0) return { ok: false, reason: 'empty' };
  for (var k = 0; k < 12; k++) {
    if (intervals[k] === null) return { ok: false, reason: 'missing_month' };
  }
  // T64 古い形でも、場所ごとの調整があれば効かせる
  var oldAdjust = alertAdjustValues_(typeof locationSource === 'function' ? locationSource() : locationSource, lib);
  if (alertAdjustHasAny_(oldAdjust)) {
    return { ok: true, intervals: { house: intervals, field: intervals.slice(), kindOf: {}, adjustOf: oldAdjust } };
  }
  return { ok: true, intervals: intervals };
}

/** 数のセル（数値セルは有限の数、文字列は正規化後が10進表記）を min〜max で読む。不正なら null。 */
function alertNumberCell_(v, lib) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var s = lib.normalizeText(alertCell_(v));
  if (!ALERT_DECIMAL_PATTERN_.test(s)) return null;
  var n = Number(s);
  return isFinite(n) ? n : null;
}

/** ID のセル（前処理のみ、正規化しない）が形に合えばその値、合わなければ null。 */
function alertIdCell_(v, pattern) {
  var s = alertCell_(v);
  return pattern.test(s) ? s : null;
}

/** 設定の各項目の定義。 */
function alertSettingItems_() {
  return [
    { name: '緯度', key: 'latitude', read: function (v, lib) {
      var n = alertNumberCell_(v, lib);
      return n !== null && n >= -90 && n <= 90 ? n : null;
    } },
    { name: '経度', key: 'longitude', read: function (v, lib) {
      var n = alertNumberCell_(v, lib);
      return n !== null && n >= -180 && n <= 180 ? n : null;
    } },
    { name: '雨の基準mm', key: 'rainThresholdMm', read: function (v, lib) {
      var n = alertNumberCell_(v, lib);
      return n !== null && n > 0 ? n : null;
    } },
    { name: '通知グループID', key: 'notifyGroupId', read: function (v) {
      return alertIdCell_(v, ALERT_GROUP_ID_PATTERN_);
    } },
    { name: '管理者ユーザーID', key: 'adminUserId', read: function (v) {
      return alertIdCell_(v, ALERT_USER_ID_PATTERN_);
    } }
  ];
}

/** §0.3 設定シートの値を読む。 */
function parseSettingValues_(values) {
  var items = alertSettingItems_();
  var result = {};
  for (var i = 0; i < items.length; i++) result[items[i].key] = null;
  if (!Array.isArray(values)) return result;
  var lib = alertLib_();
  for (var j = 0; j < items.length; j++) {
    var target = lib.normalizeText(items[j].name);
    var found = [];
    for (var r = 0; r < values.length; r++) {
      var row = values[r];
      if (!Array.isArray(row)) continue;
      if (lib.normalizeText(alertCell_(row[0])) === target) found.push(row[1]);
    }
    if (found.length === 1) result[items[j].key] = items[j].read(found[0], lib);
  }
  return result;
}

/** マスタ場所一覧：正規化し、空文字を除き、重複を除く（最初の位置を残す）。 */
function alertLocations_(locations, lib) {
  var result = [];
  if (!Array.isArray(locations)) return result;
  for (var i = 0; i < locations.length; i++) {
    var v = lib.normalizeText(locations[i]);
    if (v !== '' && result.indexOf(v) === -1) result.push(v);
  }
  return result;
}

/** a が b より新しければ真（受信日時、同じならシートで下の行ほど新しい）。 */
function alertIsNewer_(a, b) {
  if (a.receivedAt !== b.receivedAt) return a.receivedAt > b.receivedAt;
  return a.rowIndex > b.rowIndex;
}

/**
 * 間隔の配列から m 月の日数を得る。正の整数でなければ null。
 * T49：house・field の配列を持つオブジェクトなら、code の区分（kindOf → 名前の決まり）の配列を使う。
 * T64：adjustOf に code があれば、その日数を足す（1 日より小さくなるときは 1 日）。
 */
function alertIntervalOf_(intervals, month, code) {
  var arr = null;
  if (Array.isArray(intervals)) {
    arr = intervals;
  } else if (intervals && typeof intervals === 'object' &&
      Array.isArray(intervals.house) && Array.isArray(intervals.field)) {
    var kindOf = intervals.kindOf && typeof intervals.kindOf === 'object' ? intervals.kindOf : {};
    var kind = Object.prototype.hasOwnProperty.call(kindOf, code) ? kindOf[code] : alertKindOfCode_(code);
    arr = kind === 'house' ? intervals.house : intervals.field;
  }
  if (arr === null) return null;
  var n = arr[month - 1];
  if (typeof n !== 'number' || !isFinite(n) || Math.floor(n) !== n || n < 1) return null;
  var adjusted = n + alertAdjustOf_(intervals, code);
  return adjusted < 1 ? 1 : adjusted;
}

// T25 §0.2 範囲（エリアの一部）の方角と、補足の列に書く目印
var ALERT_RANGE_DIRECTIONS_ = ['東', '西', '南', '北'];
var ALERT_RANGE_PREFIX_ = '範囲:';
var ALERT_RANGE_JOINER_ = '・';
// 目印の「:」の前後の空白を許す形（ALERT_RANGE_PREFIX_ から作る）
var ALERT_RANGE_HEAD_PATTERN_ = new RegExp('^' + ALERT_RANGE_PREFIX_.replace(':', '\\s*:\\s*'));
var ALERT_RANGE_SEPARATOR_ = /[\s・、,]+/;

/** 方角の配列として正しいか（配列・1〜4個・各要素が方角の文字列・重複なし）。 */
function alertIsRangeList_(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > ALERT_RANGE_DIRECTIONS_.length) return false;
  for (var i = 0; i < list.length; i++) {
    if (ALERT_RANGE_DIRECTIONS_.indexOf(list[i]) === -1) return false;
    if (list.indexOf(list[i]) !== i) return false;
  }
  return true;
}

/** 方角を東・西・南・北の順に並べた新しい配列。 */
function alertSortRange_(list) {
  return ALERT_RANGE_DIRECTIONS_.filter(function (d) { return list.indexOf(d) !== -1; });
}

/** T25 §0.2 補足の値から範囲を読む。方角の配列（東西南北の順）か null（＝全体の記録）。 */
function parseRangeNote_(note) {
  if (typeof note !== 'string') return null;
  var s = alertLib_().normalizeText(note);
  var head = ALERT_RANGE_HEAD_PATTERN_.exec(s);
  if (!head) return null;
  var parts = s.slice(head[0].length).split(ALERT_RANGE_SEPARATOR_).filter(function (x) { return x !== ''; });
  return alertIsRangeList_(parts) ? alertSortRange_(parts) : null;
}

/** T25 §0.2 方角の配列から補足の値を作る（'範囲:東・南'）。正しくなければ ''。 */
function formatRangeNote_(directions) {
  if (!alertIsRangeList_(directions)) return '';
  return ALERT_RANGE_PREFIX_ + alertSortRange_(directions).join(ALERT_RANGE_JOINER_);
}

/**
 * T25 §0.3 場所の記録を古い順に見て、最後に全体を終えた受信日時（wholeAt）と、
 * その後に終えた方角（partial）を返す。方角は期限なしで積み上げ、4つそろった記録の日に全体とみなす。
 */
function summarizeCoverage_(records, locationCode) {
  var wholeAt = null;
  var done = [];
  if (!Array.isArray(records)) return { wholeAt: wholeAt, partial: done };
  var list = records.filter(function (r) { return r && typeof r === 'object' && r.locationCode === locationCode; });
  list.sort(function (a, b) {
    if (alertIsNewer_(a, b)) return 1;
    if (alertIsNewer_(b, a)) return -1;
    return 0;
  });
  for (var i = 0; i < list.length; i++) {
    var d = parseRangeNote_(list[i].note);
    if (d === null) {
      wholeAt = list[i].receivedAt;
      done = [];
      continue;
    }
    for (var j = 0; j < d.length; j++) {
      if (done.indexOf(d[j]) === -1) done.push(d[j]);
    }
    if (done.length === ALERT_RANGE_DIRECTIONS_.length) {
      wholeAt = list[i].receivedAt;
      done = [];
    }
  }
  return { wholeAt: wholeAt, partial: alertSortRange_(done) };
}

/** §0.4 除草時期の場所と記録なしの場所の数（T25 §0.3 各場所の最後に全体を終えた日から計算する）。 */
function computeDue_(locations, recordValues, intervals, nowMs) {
  var lib = alertLib_();
  var locs = alertLocations_(locations, lib);
  var records = lib.extractRecords(recordValues);
  var hasNow = typeof nowMs === 'number' && isFinite(nowMs);
  var todayNumber = hasNow ? Math.floor((nowMs + ALERT_JST_OFFSET_MS_) / ALERT_DAY_MS_) : null;
  var due = [];
  var noRecordCount = 0;
  for (var i = 0; i < locs.length; i++) {
    var wholeAt = summarizeCoverage_(records, locs[i]).wholeAt;
    if (wholeAt === null) {
      noRecordCount++;
      continue;
    }
    if (!hasNow) continue;
    var y = Number(wholeAt.slice(0, 4));
    var mo = Number(wholeAt.slice(5, 7));
    var d = Number(wholeAt.slice(8, 10));
    var interval = alertIntervalOf_(intervals, mo, locs[i]);
    if (interval === null) continue;
    var next = alertUtcDay_(y, mo, d + interval);
    var overdue = todayNumber - alertDayNumber_(next);
    if (overdue < 0) continue;
    due.push({
      locationCode: locs[i],
      lastDate: wholeAt.slice(0, 10),
      nextDate: alertFormatUtcDate_(next),
      overdueDays: overdue,
      index: i
    });
  }
  due.sort(function (a, b) {
    if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
    return a.index - b.index;
  });
  var list = [];
  for (var k = 0; k < due.length; k++) {
    list.push({
      locationCode: due[k].locationCode,
      lastDate: due[k].lastDate,
      nextDate: due[k].nextDate,
      overdueDays: due[k].overdueDays
    });
  }
  return { due: list, noRecordCount: noRecordCount };
}

/** §0.5 Open-Meteo の URL（パラメータの順序は固定）。 */
function buildWeatherUrl_(latitude, longitude, dateStr) {
  return ALERT_WEATHER_BASE_URL_ +
    '?latitude=' + String(latitude) +
    '&longitude=' + String(longitude) +
    '&daily=precipitation_sum&timezone=Asia%2FTokyo' +
    '&start_date=' + String(dateStr) +
    '&end_date=' + String(dateStr);
}

/** §0.5 応答の解釈。成功なら { ok: true, precipitationMm }、それ以外は { ok: false }。 */
function parseWeatherResponse_(code, bodyText, dateStr) {
  var fail = { ok: false };
  if (typeof code !== 'number' || !(code >= 200 && code <= 299)) return fail;
  if (typeof bodyText !== 'string') return fail;
  var body;
  try {
    body = JSON.parse(bodyText);
  } catch (e) {
    return fail;
  }
  if (!body || typeof body !== 'object') return fail;
  var daily = body.daily;
  if (!daily || typeof daily !== 'object') return fail;
  if (!Array.isArray(daily.time) || !Array.isArray(daily.precipitation_sum)) return fail;
  var idx = daily.time.indexOf(dateStr);
  if (idx === -1 || idx >= daily.precipitation_sum.length) return fail;
  var v = daily.precipitation_sum[idx];
  if (typeof v !== 'number' || !isFinite(v) || v < 0) return fail;
  return { ok: true, precipitationMm: v };
}

/** §0.5 雨の判定：'rain'／'no_rain'／'unknown'。 */
function judgeRain_(weather, rainThresholdMm) {
  if (!weather || typeof weather !== 'object' || weather.ok !== true) return 'unknown';
  var p = weather.precipitationMm;
  if (typeof p !== 'number' || !isFinite(p) || p < 0) return 'unknown';
  if (typeof rainThresholdMm !== 'number' || !isFinite(rainThresholdMm) || rainThresholdMm <= 0) return 'unknown';
  return p >= rainThresholdMm ? 'rain' : 'no_rain';
}

var ALERT_MAX_PLACES_ = 30;
var ALERT_HEAD_PREFIX_ = '⚠ 今日の除草時期：';
var ALERT_WEATHER_UNKNOWN_LINE_ = '（天気を確認できなかったため、雨かどうかは判定していません）';

/** T9 §0.3 今日の案内の状態を決める。 */
function buildAlertDecision_(intervalResult, dueResult, rainState) {
  if (!intervalResult || intervalResult.ok !== true) return { status: 'interval_error' };
  if (!dueResult || !Array.isArray(dueResult.due) || dueResult.due.length === 0) return { status: 'none' };
  if (rainState === 'rain') return { status: 'rain' };
  return {
    status: 'alert',
    due: dueResult.due.slice(),
    noRecordCount: dueResult.noRecordCount,
    weatherUnknown: rainState !== 'no_rain'
  };
}

/** T9 §0.4 場所の並び（先頭 30 か所まで。残りは「ほか M か所」）。 */
function buildDuePlacesText_(due) {
  if (!Array.isArray(due) || due.length === 0) return '';
  var parts = [];
  for (var i = 0; i < due.length && i < ALERT_MAX_PLACES_; i++) {
    var d = due[i] || {};
    var label = d.overdueDays >= 1 ? '（' + d.overdueDays + '日超過）' : '（今日）';
    parts.push(d.locationCode + label);
  }
  var text = parts.join('、');
  if (due.length > ALERT_MAX_PLACES_) text += '、ほか ' + (due.length - ALERT_MAX_PLACES_) + ' か所';
  return text;
}

/** T9 §0.4 案内の本文。status が alert でなければ ''。 */
function buildAlertText_(decision) {
  if (!decision || decision.status !== 'alert') return '';
  var lines = [ALERT_HEAD_PREFIX_ + buildDuePlacesText_(decision.due)];
  if (typeof decision.noRecordCount === 'number' && decision.noRecordCount >= 1) {
    lines.push('記録なし ' + decision.noRecordCount + ' か所');
  }
  if (decision.weatherUnknown === true) lines.push(ALERT_WEATHER_UNKNOWN_LINE_);
  return lines.join('\n');
}

/** T9 §0.4 「一覧」の先頭。 */
function buildListHeadText_(decision) {
  var status = decision ? decision.status : null;
  if (status === 'alert') return buildAlertText_(decision);
  if (status === 'none') return '今日の除草時期：なし';
  if (status === 'rain') return '今日の除草時期：雨の予報のため案内しません';
  if (status === 'interval_error') return '今日の除草時期：間隔マスタが正しくないため表示できません';
  return '';
}

// T32 §0.3 除草の依頼（依頼中の計算と、地図・通知で共通の表示名の決まり）
var ALERT_REQUESTER_UNKNOWN_ = '不明';

/** T32 §0.3 依頼した人の表示名（改行を半角スペースにして前後の空白を除く。空・userId の形 → 不明）。 */
function alertRequesterName_(requester) {
  var s = requester === null || requester === undefined ? '' : String(requester);
  s = s.replace(/[\r\n]/g, ' ').trim();
  if (s === '' || ALERT_USER_ID_PATTERN_.test(s)) return ALERT_REQUESTER_UNKNOWN_;
  return s;
}

/** T32 §0.3 a が b より先に並ぶなら負（依頼日時の古い順、同じなら行の上から）。 */
function alertCompareRequest_(a, b) {
  if (a.receivedAt !== b.receivedAt) return a.receivedAt < b.receivedAt ? -1 : 1;
  return a.rowIndex - b.rowIndex;
}

/**
 * T32 §0.3 依頼中の依頼（純粋）。requestValues・recordValues は「記録」シートの従来の並び（9列）にそろえた値。
 * 取り消し済みでなく読める依頼のうち、同じ場所の記録（取り消し済みを除く）で受信日時が依頼日時と同じかそれより後のものが
 * ないものを返す。locations が配列なら、その一覧（正規化）にある場所だけを一覧の順に、配列でなければ場所で絞らない。
 * 同じ場所の中（絞らないときは全体）は依頼日時の古い順、同じなら行の上から。
 */
function computeRequests_(locations, requestValues, recordValues) {
  var lib = alertLib_();
  var reqs = lib.extractRecords(Array.isArray(requestValues) ? requestValues : []);
  var recs = lib.extractRecords(Array.isArray(recordValues) ? recordValues : []);
  var active = reqs.filter(function (q) {
    for (var i = 0; i < recs.length; i++) {
      if (recs[i].locationCode === q.locationCode && recs[i].receivedAt >= q.receivedAt) return false;
    }
    return true;
  });
  active.sort(alertCompareRequest_);
  if (Array.isArray(locations)) {
    var locs = alertLocations_(locations, lib);
    var ordered = [];
    for (var j = 0; j < locs.length; j++) {
      for (var k = 0; k < active.length; k++) {
        if (active[k].locationCode === locs[j]) ordered.push(active[k]);
      }
    }
    active = ordered;
  }
  return active.map(function (q) {
    var item = { locationCode: q.locationCode, requestedAt: q.receivedAt, requester: q.sender, rowIndex: q.rowIndex };
    var row = Array.isArray(requestValues) ? requestValues[q.rowIndex] : undefined;
    if (Array.isArray(row) && row.length >= 10) item.requestee = alertRequesteeValue_(row[9]);
    return item;
  });
}

/** T33 §0.4 依頼先のセルの前処理（null・undefined → ''、先頭の ' を1文字除く、改行を半角スペース、前後の空白を除く）。 */
function alertRequesteeValue_(v) {
  var s = v === null || v === undefined ? '' : String(v);
  if (s.charAt(0) === "'") s = s.substring(1);
  return s.replace(/[\r\n]/g, ' ').trim();
}

// Node の require の経路で Notify.js・MapPage.js が表示名の決まりを使うため（module.exports のキーは増やさない）
computeRequests_.requesterName = alertRequesterName_;

if (typeof module !== 'undefined') {
  module.exports = {
    buildAlertDecision: buildAlertDecision_,
    buildDuePlacesText: buildDuePlacesText_,
    buildAlertText: buildAlertText_,
    buildListHeadText: buildListHeadText_,
    jstDateString: jstDateString_,
    parseIntervalValues: parseIntervalValues_,
    parseSettingValues: parseSettingValues_,
    computeDue: computeDue_,
    buildWeatherUrl: buildWeatherUrl_,
    parseWeatherResponse: parseWeatherResponse_,
    judgeRain: judgeRain_,
    parseRangeNote: parseRangeNote_,
    formatRangeNote: formatRangeNote_,
    summarizeCoverage: summarizeCoverage_,
    computeRequests: computeRequests_
  };
}

/**
 * SheetRepo.js — コンテナバインドのスプレッドシートからマスタを読み、記録を書く（T45：新しい行は2行目に入れる）。
 * T48：「メンバー」シート（名前・ユーザーID・登録日時）を読み、名前の登録の行を書く（新しい人は一番下に足す）。
 * T57：記録画面の場所ごとのメモを「記録」シートの見出し「メモ」の列に書く（見出しがなければ書かない）。
 * GAS グローバル（SpreadsheetApp, LockService）は関数本体の中でだけ参照する。
 */

var SHEET_REPO_LOCATION_SHEET_ = '場所マスタ';
var SHEET_REPO_METHOD_SHEET_ = '手段マスタ';
var SHEET_REPO_RECORD_SHEET_ = '記録';
var SHEET_REPO_INTERVAL_SHEET_ = '間隔マスタ';
var SHEET_REPO_SETTING_SHEET_ = '設定';
var SHEET_REPO_POSITION_SHEET_ = '位置マスタ';
var SHEET_REPO_RECORD_HEADERS_ = ['受信日時', '送信者名', '場所コード', '手段', '元メッセージ', '補足'];
var SHEET_REPO_RATING_COLUMN_ = 7;
var SHEET_REPO_RATING_HEADER_ = '評価';
var SHEET_REPO_RECORD_FIELDS_ = SHEET_REPO_RECORD_HEADERS_.concat([SHEET_REPO_RATING_HEADER_]);
// T27 §0.7 記録の取り消し（見出しは管理者が手で足す。プログラムは作らない）
var SHEET_REPO_CANCEL_HEADER_ = '取消';
var SHEET_REPO_USER_ID_HEADER_ = 'ユーザーID';
// T28 §0.6 除草前の状態（シート・見出しは管理者が手で作る。プログラムは作らない）
var SHEET_REPO_STATE_SHEET_ = '状態マスタ';
var SHEET_REPO_STATE_HEADER_ = '状態';
// T29 §0.3 薬剤・倍率・部位・進み具合（シート・見出しは管理者が手で作る。プログラムは作らない）
var SHEET_REPO_DRUG_SHEET_ = '薬剤マスタ';
var SHEET_REPO_PART_SHEET_ = '部位マスタ';
var SHEET_REPO_DRUG_HEADER_ = '薬剤';
var SHEET_REPO_RATIO_HEADER_ = '倍率';
var SHEET_REPO_PART_HEADER_ = '部位';
var SHEET_REPO_PROGRESS_HEADER_ = '進み具合';
// T32 §0.2・§0.4 除草の依頼（シート・見出しは管理者が手で作る。プログラムは作らない）
var SHEET_REPO_REQUEST_SHEET_ = '依頼';
var SHEET_REPO_REQUEST_AT_HEADER_ = '依頼日時';
var SHEET_REPO_REQUESTER_HEADER_ = '依頼した人';
var SHEET_REPO_REQUEST_LOCATION_HEADER_ = '場所コード';
var SHEET_REPO_REQUEST_METHOD_ = '除草の依頼';
// T33 §0.2 「依頼」シートの任意の見出し（管理者が手で足す。プログラムは作らない）
var SHEET_REPO_REQUESTEE_HEADER_ = '依頼先';
var SHEET_REPO_REQUEST_OPERATOR_HEADER_ = '操作した人';
/** T48 §0.2 「メンバー」シート（シート・見出しは管理者が手で作る。プログラムは作らない） */
var SHEET_REPO_MEMBER_SHEET_ = 'メンバー';
var SHEET_REPO_MEMBER_NAME_HEADER_ = '名前';
var SHEET_REPO_MEMBER_AT_HEADER_ = '登録日時';
/** T57 §0.6 「記録」シートの場所ごとのメモの見出し（管理者が手で足す。プログラムは作らない。2つ以上なら一番左） */
var SHEET_REPO_MEMO_HEADER_ = 'メモ';

/**
 * getValues() 形式の2次元配列の A 列から、1行目（見出し）を除き、
 * 文字列化・前後空白除去して空文字を除いた配列を返す。
 */
function extractMasterValues_(values) {
  var result = [];
  if (!values) return result;
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var cell = row ? row[0] : undefined;
    if (cell === null || cell === undefined) continue;
    var v = String(cell).trim();
    if (v !== '') result.push(v);
  }
  return result;
}

/**
 * 各要素を "'" + String(v) にした新しい配列を返す（文字列のまま保存するため）。
 * 空文字 '' は '' のまま（空欄セルにする）。
 */
function toTextCells_(row) {
  var result = [];
  var src = row || [];
  for (var i = 0; i < src.length; i++) {
    result.push(src[i] === '' ? '' : "'" + String(src[i]));
  }
  return result;
}

/** 指定シートの A 列をマスタ値として読む。シートがなければ例外。 */
function sheetRepoReadMasterSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('シート「' + name + '」がありません');
  return extractMasterValues_(sheet.getDataRange().getValues());
}

/** 場所・手段マスタを毎回シートから読む（キャッシュしない）。 */
function readMasters_() {
  var ss = sheetRepoSs_();
  return {
    locations: sheetRepoReadMasterSheet_(ss, SHEET_REPO_LOCATION_SHEET_),
    methods: sheetRepoReadMasterSheet_(ss, SHEET_REPO_METHOD_SHEET_)
  };
}

/** 見出しセルを照合用のキーにする（null・undefined は ''、先頭の ' を1文字除き、NFKC で正規化して前後の空白を除く）。 */
function sheetRepoHeaderKey_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  if (s.charAt(0) === "'") s = s.substring(1);
  return s.normalize('NFKC').trim();
}

/**
 * 「記録」シートの見出し行から、記録の7項目の列（0 始まり）を探す。
 * named：名前で見つかった列（なければ -1）。columns：named、なければ従来の位置の見出しセルが空ならその位置、空でなければ -1。
 * duplicates：同じ項目名の見出しが2つ以上ある項目の名前（項目の順）。
 */
function sheetRepoRecordColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var fields = SHEET_REPO_RECORD_FIELDS_;
  var named = [];
  var counts = [];
  var i;
  for (i = 0; i < fields.length; i++) {
    named.push(-1);
    counts.push(0);
  }
  for (var j = 0; j < head.length; j++) {
    var f = fields.indexOf(sheetRepoHeaderKey_(head[j]));
    if (f === -1) continue;
    if (named[f] === -1) named[f] = j;
    counts[f]++;
  }
  var columns = [];
  var duplicates = [];
  for (i = 0; i < fields.length; i++) {
    if (named[i] !== -1) columns.push(named[i]);
    else columns.push(sheetRepoHeaderKey_(head[i]) === '' ? i : -1);
    if (counts[i] >= 2) duplicates.push(fields[i]);
  }
  return { named: named, columns: columns, duplicates: duplicates };
}

/**
 * T27 §0.7 見出し行から、取消の列とユーザーIDの列（0 始まり。名前が一致する最も左。なければ -1）を探す。
 * 従来の位置への代用はしない。duplicates：2つ以上ある名前（取消・ユーザーID の順）。
 */
function sheetRepoExtraColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var names = [SHEET_REPO_CANCEL_HEADER_, SHEET_REPO_USER_ID_HEADER_];
  var found = [-1, -1];
  var counts = [0, 0];
  for (var j = 0; j < head.length; j++) {
    var k = names.indexOf(sheetRepoHeaderKey_(head[j]));
    if (k === -1) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  var duplicates = [];
  for (var i = 0; i < names.length; i++) {
    if (counts[i] >= 2) duplicates.push(names[i]);
  }
  return { cancel: found[0], userId: found[1], duplicates: duplicates };
}

/**
 * T28 §0.6 見出し行から、状態の列（0 始まり。名前が一致する最も左。なければ -1）を探す。
 * 従来の位置への代用はしない。duplicates：2つ以上あれば見出しの名前1つの配列、なければ []。
 */
function sheetRepoStateColumn_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var column = -1;
  var count = 0;
  for (var j = 0; j < head.length; j++) {
    if (sheetRepoHeaderKey_(head[j]) !== SHEET_REPO_STATE_HEADER_) continue;
    if (column === -1) column = j;
    count++;
  }
  return { column: column, duplicates: count >= 2 ? [SHEET_REPO_STATE_HEADER_] : [] };
}

/**
 * T29 §0.3 見出し行から、薬剤・倍率・部位・進み具合の列（0 始まり。名前が一致する最も左。なければ -1）を探す。
 * 従来の位置への代用はしない。duplicates：2つ以上ある見出しの名前（薬剤・倍率・部位・進み具合の順）。
 */
function sheetRepoDetailColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var names = [SHEET_REPO_DRUG_HEADER_, SHEET_REPO_RATIO_HEADER_, SHEET_REPO_PART_HEADER_, SHEET_REPO_PROGRESS_HEADER_];
  var found = [-1, -1, -1, -1];
  var counts = [0, 0, 0, 0];
  for (var j = 0; j < head.length; j++) {
    var k = names.indexOf(sheetRepoHeaderKey_(head[j]));
    if (k === -1) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  var duplicates = [];
  for (var i = 0; i < names.length; i++) {
    if (counts[i] >= 2) duplicates.push(names[i]);
  }
  return { drug: found[0], ratio: found[1], part: found[2], progress: found[3], duplicates: duplicates };
}

/** 同じ見出しが2つ以上あれば例外を投げる（記録の7項目の重複に、取消・ユーザーIDの重複、状態の重複、薬剤・倍率・部位・進み具合の重複を続ける）。 */
function sheetRepoAssertNoDuplicates_(c, x, s, d) {
  var duplicates = (c ? c.duplicates : []).concat(x ? x.duplicates : []).concat(s ? s.duplicates : [])
    .concat(d ? d.duplicates : []);
  if (duplicates.length > 0) {
    throw new Error('「記録」シートに同じ見出しが2つ以上あります：' + duplicates.join('、'));
  }
}

/**
 * 「記録」シートの値を見出しに従って従来の並び（受信日時・送信者名・場所コード・手段・元メッセージ・補足・評価）に並べ替える。
 * 見出しのないシート・従来の並びのシートでは values 自身を返す（長さが 7 を超える行があれば、その行だけ7列に切った新しい配列）。
 * 見出し「取消」「ユーザーID」のどちらかがあれば、各行を9列（添字 7 が取消、添字 8 がユーザーID）にした新しい配列を返す。
 * 同じ見出しが2つ以上あれば例外。
 */
function sheetRepoArrangeRecordValues_(values) {
  if (!Array.isArray(values)) return [];
  if (values.length === 0) return values;
  var c = sheetRepoRecordColumns_(values[0]);
  var x = sheetRepoExtraColumns_(values[0]);
  sheetRepoAssertNoDuplicates_(c, x, sheetRepoStateColumn_(values[0]), sheetRepoDetailColumns_(values[0]));
  var hasExtra = x.cancel !== -1 || x.userId !== -1;
  var noneNamed = true;
  var sameOrder = true;
  var i;
  var r;
  for (i = 0; i < c.named.length; i++) {
    if (c.named[i] !== -1) noneNamed = false;
    if (c.columns[i] !== i) sameOrder = false;
  }
  if (!hasExtra && (noneNamed || sameOrder)) return sheetRepoCutRows_(values);
  var columns = c.columns.slice();
  if (hasExtra) columns.push(x.cancel, x.userId);
  var result = [];
  for (r = 0; r < values.length; r++) {
    var src = values[r];
    var out = [];
    for (i = 0; i < columns.length; i++) {
      var col = columns[i];
      if (!Array.isArray(src) || col === -1 || src[col] === undefined) out.push('');
      else out.push(src[col]);
    }
    result.push(out);
  }
  if (hasExtra) {
    result[0][7] = x.cancel !== -1 ? SHEET_REPO_CANCEL_HEADER_ : '';
    result[0][8] = x.userId !== -1 ? SHEET_REPO_USER_ID_HEADER_ : '';
  }
  return result;
}

/** 長さが 7 を超える行があれば、その行だけ7列に切った新しい配列を返す（ほかの行は同じ参照）。なければ values 自身。 */
function sheetRepoCutRows_(values) {
  var width = SHEET_REPO_RECORD_FIELDS_.length;
  var result = null;
  for (var r = 0; r < values.length; r++) {
    if (Array.isArray(values[r]) && values[r].length > width) {
      if (result === null) result = values.slice();
      result[r] = values[r].slice(0, width);
    }
  }
  return result === null ? values : result;
}

/**
 * 見出し行に従って、追記する行（[受信日時, 送信者名, 場所コード, 手段, 元メッセージ, 補足]）を appendRow 用の配列にする。
 * 必須の見出し（受信日時・送信者名・場所コード・手段）は名前で見つかった列だけに書く。評価の列には書かない。
 * 書く列が決まらない・同じ見出しが2つ以上ある → 例外。
 */
function sheetRepoBuildRecordRow_(headerRow, row) {
  var c = sheetRepoRecordColumns_(headerRow);
  var x = sheetRepoExtraColumns_(headerRow);
  var s = sheetRepoStateColumn_(headerRow);
  var d = sheetRepoDetailColumns_(headerRow);
  sheetRepoAssertNoDuplicates_(c, x, s, d);
  var fields = SHEET_REPO_RECORD_FIELDS_;
  var targets = [];
  var i;
  for (i = 0; i < 6; i++) targets.push(i < 4 ? c.named[i] : c.columns[i]);
  for (i = 0; i < 6; i++) {
    if (targets[i] === -1) throw new Error('「記録」シートに見出し「' + fields[i] + '」がありません');
  }
  var cells = toTextCells_(Array.isArray(row) ? row : []);
  var max = -1;
  for (i = 0; i < 6; i++) {
    if (targets[i] > max) max = targets[i];
  }
  var result = [];
  for (i = 0; i <= max; i++) result.push('');
  for (i = 0; i < 6; i++) result[targets[i]] = cells[i] === undefined ? '' : cells[i];
  // T27 §0.7 行の添字 6 の userId は、見出し「ユーザーID」の列があるときだけ書く（取消の列には書かない）
  if (Array.isArray(row) && typeof row[6] === 'string' && row[6] !== '' && x.userId !== -1) {
    while (result.length <= x.userId) result.push('');
    result[x.userId] = cells[6];
  }
  // T28 §0.6 行の添字 7 の状態の文は、見出し「状態」の列があるときだけ書く
  if (Array.isArray(row) && typeof row[7] === 'string' && row[7] !== '' && s.column !== -1) {
    while (result.length <= s.column) result.push('');
    result[s.column] = cells[7];
  }
  // T29 §0.3 添字 8 薬剤・10 部位は文字、添字 9 倍率・11 進み具合は数値のまま、見出しの列があるときだけ書く
  if (Array.isArray(row)) {
    sheetRepoPutCell_(result, d.drug, typeof row[8] === 'string' && row[8] !== '' ? cells[8] : undefined);
    sheetRepoPutCell_(result, d.ratio, typeof row[9] === 'number' ? row[9] : undefined);
    sheetRepoPutCell_(result, d.part, typeof row[10] === 'string' && row[10] !== '' ? cells[10] : undefined);
    sheetRepoPutCell_(result, d.progress, typeof row[11] === 'number' ? row[11] : undefined);
  }
  // T57 §0.6 添字 12 のメモは文字、見出し「メモ」の列（2つ以上なら一番左）があるときだけ書く
  if (Array.isArray(row) && typeof row[12] === 'string' && row[12] !== '') {
    sheetRepoPutCell_(result, sheetRepoMemoColumn_(headerRow), cells[12]);
  }
  return result;
}

/** T57 §0.6 見出し「メモ」の一番左の列（0 始まり。純粋）。なければ・headerRow が配列でなければ -1。2つ以上でも例外にしない。 */
function sheetRepoMemoColumn_(headerRow) {
  if (!Array.isArray(headerRow)) return -1;
  for (var j = 0; j < headerRow.length; j++) {
    if (sheetRepoHeaderKey_(headerRow[j]) === SHEET_REPO_MEMO_HEADER_) return j;
  }
  return -1;
}

/** T29 §0.3 列 column（-1 なら何もしない）に value（undefined なら何もしない）を書く。配列が短ければ '' で延ばす。 */
function sheetRepoPutCell_(result, column, value) {
  if (column === -1 || value === undefined) return;
  while (result.length <= column) result.push('');
  result[column] = value;
}

/** T29 §0.3 values の各行の「部位」の列の値（列がない・セルが undefined → ''）。values と同じ長さ。 */
function sheetRepoPartValues_(values) {
  var column = sheetRepoDetailColumns_(values.length > 0 ? values[0] : []).part;
  var parts = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    parts.push(column === -1 || !Array.isArray(row) || row[column] === undefined ? '' : row[column]);
  }
  return parts;
}

/**
 * T45 §0.2 「記録」「依頼」シートに rows（上から書く順）を書く。values はロックの中で読んだそのシートの値。
 * rows が空 → 何もしない。values が見出しだけ（1行以下）→ rows の順に appendRow（2行目から入る）。
 * データの行がある → 2行目の前に rows.length 行を入れ、2行目から setValues で1回に書く（各行は最大の長さまで '' で延ばす）。
 * 例外はそのまま投げる。
 */
function sheetRepoWriteRows_(sheet, values, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return;
  if (!Array.isArray(values) || values.length <= 1) {
    for (var i = 0; i < rows.length; i++) sheet.appendRow(rows[i]);
    return;
  }
  var width = 1;
  for (var j = 0; j < rows.length; j++) {
    if (rows[j].length > width) width = rows[j].length;
  }
  var out = [];
  for (var k = 0; k < rows.length; k++) {
    var line = rows[k].slice();
    while (line.length < width) line.push('');
    out.push(line);
  }
  sheet.insertRowsBefore(2, rows.length);
  sheet.getRange(2, 1, rows.length, width).setValues(out);
}

/**
 * 「記録」シートに1行書く（T45 §0.2：データの行があれば2行目に入れる）。1行目の見出しの名前で各項目の列を探して書く（なければ従来の6つの見出し付きで作成）。
 * userId は見出し「ユーザーID」の列があるときだけ書く。
 * 必須の見出しがない・同じ見出しが2つ以上ある等で列が決まらなければ書かずに例外。スクリプトロックで排他。
 */
function appendRecordRow_(row, userId) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return appendRecordRow_(row, userId); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = sheetRepoSs_(true);
    var sheet = ss.getSheetByName(SHEET_REPO_RECORD_SHEET_);
    var headerRow;
    var values;
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_REPO_RECORD_SHEET_);
      sheet.appendRow(SHEET_REPO_RECORD_HEADERS_.slice());
      headerRow = SHEET_REPO_RECORD_HEADERS_.slice();
      values = [SHEET_REPO_RECORD_HEADERS_.slice()];
    } else {
      values = sheet.getDataRange().getValues();
      headerRow = values.length > 0 ? values[0] : [];
    }
    var src = Array.isArray(row) ? row : [];
    var full = [];
    for (var i = 0; i < 6; i++) full.push(i < src.length ? src[i] : '');
    full.push(typeof userId === 'string' ? userId : '');
    sheetRepoWriteRows_(sheet, values, [sheetRepoBuildRecordRow_(headerRow, full)]);
  } finally {
    lock.releaseLock();
  }
}

/**
 * 「記録」シートの値（見出し行を含む）を、1行目の見出しに従って従来の並びに並べ替えて返す。
 * シートがなければ []（作らない）。同じ見出しが2つ以上あれば例外。読み取りのみでロックしない。
 */
function readRecordValues_() {
  var sheet = sheetRepoSs_().getSheetByName(SHEET_REPO_RECORD_SHEET_);
  if (!sheet) return [];
  return sheetRepoArrangeRecordValues_(sheet.getDataRange().getValues());
}

/** 指定シートの値を返す。シートがなければ null（作らない）。読み取りのみでロックしない。 */
function sheetRepoReadValuesOrNull_(name) {
  var sheet = sheetRepoSs_().getSheetByName(name);
  if (!sheet) return null;
  return sheet.getDataRange().getValues();
}

/** 「間隔マスタ」シートの値（見出し行を含む）を返す。シートがなければ null（作らない）。 */
function readIntervalValues_() {
  return sheetRepoReadValuesOrNull_(SHEET_REPO_INTERVAL_SHEET_);
}

/** 「設定」シートの値を返す。シートがなければ null（作らない）。 */
function readSettingValues_() {
  return sheetRepoReadValuesOrNull_(SHEET_REPO_SETTING_SHEET_);
}

/** 「位置マスタ」シートの値（見出し行を含む）を返す。シートがなければ null（作らない）。 */
function readPositionValues_() {
  return sheetRepoReadValuesOrNull_(SHEET_REPO_POSITION_SHEET_);
}

/** 「場所マスタ」シートの値（見出し行を含む全列）を返す。シートがなければ null（作らない）。地図の担当者表示で使う。 */
function readLocationValues_() {
  return sheetRepoReadValuesOrNull_(SHEET_REPO_LOCATION_SHEET_);
}

/**
 * T28 §0.6 「状態マスタ」の A 列の値（絞り込み前）を返す。読み取りのみでロックしない。シート・見出しは作らない。
 * 状態マスタがない・空、「記録」シートがない、「記録」シートの1行目に見出し「状態」がない → []。
 * 見出し「状態」が2つ以上 → 例外。
 */
function readStateOptions_() {
  var ss = sheetRepoSs_();
  var master = ss.getSheetByName(SHEET_REPO_STATE_SHEET_);
  if (!master) return [];
  var list = extractMasterValues_(master.getDataRange().getValues());
  if (list.length === 0) return [];
  var sheet = ss.getSheetByName(SHEET_REPO_RECORD_SHEET_);
  if (!sheet) return [];
  var n = sheet.getLastColumn();
  var headerRow = n >= 1 ? sheet.getRange(1, 1, 1, n).getValues()[0] : [];
  var s = sheetRepoStateColumn_(headerRow);
  sheetRepoAssertNoDuplicates_(null, null, s, sheetRepoDetailColumns_(headerRow));
  if (s.column === -1) return [];
  return list;
}

/**
 * T29 §0.3 記録画面の詳しい項目（薬剤・部位の選択肢と、薬剤・倍率・部位・進み具合の列）を読む。読み取りのみでロックしない。
 * 「薬剤マスタ」「部位マスタ」が両方ない → null（「記録」シートを見ない）。「記録」シートがない → null（作らない）。
 * withRecords === true のときは「記録」シート全体も読み、並べ替えた values と、行ごとの [状態, 薬剤, 倍率, 部位] の details を付ける。
 * 同じ見出しが2つ以上あれば例外（T57：見出し「メモ」は除く。columns.memo は一番左の列、なければ -1）。
 */
function readFormExtras_(withRecords) {
  var ss = sheetRepoSs_();
  var drugSheet = ss.getSheetByName(SHEET_REPO_DRUG_SHEET_);
  var partSheet = ss.getSheetByName(SHEET_REPO_PART_SHEET_);
  if (!drugSheet && !partSheet) return null;
  var sheet = ss.getSheetByName(SHEET_REPO_RECORD_SHEET_);
  if (!sheet) return null;
  var drugs = drugSheet ? extractMasterValues_(drugSheet.getDataRange().getValues()) : [];
  var parts = partSheet ? extractMasterValues_(partSheet.getDataRange().getValues()) : [];
  var values = null;
  var headerRow;
  if (withRecords === true) {
    values = sheet.getDataRange().getValues();
    headerRow = values.length > 0 ? values[0] : [];
  } else {
    var n = sheet.getLastColumn();
    headerRow = n >= 1 ? sheet.getRange(1, 1, 1, n).getValues()[0] : [];
  }
  var s = sheetRepoStateColumn_(headerRow);
  var d = sheetRepoDetailColumns_(headerRow);
  sheetRepoAssertNoDuplicates_(sheetRepoRecordColumns_(headerRow), sheetRepoExtraColumns_(headerRow), s, d);
  var result = {
    drugs: drugs,
    parts: parts,
    columns: { drug: d.drug, ratio: d.ratio, part: d.part, progress: d.progress, memo: sheetRepoMemoColumn_(headerRow) }
  };
  if (withRecords === true) {
    var columns = [s.column, d.drug, d.ratio, d.part];
    var details = [];
    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var detail = [];
      for (var j = 0; j < columns.length; j++) {
        var col = columns[j];
        detail.push(col === -1 || !Array.isArray(row) || row[col] === undefined ? '' : row[col]);
      }
      details.push(detail);
    }
    result.values = sheetRepoArrangeRecordValues_(values);
    result.details = details;
  }
  return result;
}

/**
 * 「記録」シートの row 行目の評価の列（見出し「評価」の列）に rating を書く。スクリプトロックで排他。
 * 見出し「評価」がなく G1 が空なら G 列に書き、G1 に見出し「評価」も書く。G1 にほかの文字があれば例外（書かない）。
 * 同じ見出しが2つ以上あれば例外。ロックの中で読み直して従来の並びに並べ替えた値を verify に渡し、true のときだけ書く。
 * シートがない・verify が true でない → false（作らない・書かない）。書いたら true。
 */
function writeRecordRating_(row, rating, verify) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return writeRecordRating_(row, rating, verify); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = sheetRepoSs_(true).getSheetByName(SHEET_REPO_RECORD_SHEET_);
    if (!sheet) return false;
    var values = sheet.getDataRange().getValues();
    var c = sheetRepoRecordColumns_(values[0]);
    sheetRepoAssertNoDuplicates_(c, sheetRepoExtraColumns_(values[0]), sheetRepoStateColumn_(values[0]),
      sheetRepoDetailColumns_(values[0]));
    var column;
    var writeHeader = false;
    if (c.named[6] !== -1) {
      column = c.named[6] + 1;
    } else if (c.columns[6] !== -1) {
      column = SHEET_REPO_RATING_COLUMN_;
      writeHeader = true;
    } else {
      throw new Error('「記録」シートに見出し「' + SHEET_REPO_RATING_HEADER_ + '」がありません');
    }
    if (verify(sheetRepoArrangeRecordValues_(values)) !== true) return false;
    if (writeHeader) {
      sheet.getRange(1, SHEET_REPO_RATING_COLUMN_).setValue(SHEET_REPO_RATING_HEADER_);
    }
    sheet.getRange(row, column).setValue(rating);
    return true;
  } finally {
    lock.releaseLock();
  }
}

/**
 * T27 §0.7 記録画面からの取り消し。「記録」シートの row 行目の取消の列に "'" + mark を書く。スクリプトロックで排他。
 * シートがない → { status: 'not_found' }（作らない）。見出し「取消」「ユーザーID」のどちらかがない → { status: 'not_ready' }。
 * 同じ見出しが2つ以上あれば例外。ロックの中で読んで並べ替えた値を check に渡し、その戻り値の status が 'ok' のときだけ書く。
 * check の戻り値をそのまま返す。書くのは取消の列の1セルだけ。
 * T45 §0.3 書く行は check の戻り値の item.row（なければ引数の row）。2 以上・行数以下の整数でなければ例外（書かない）。
 */
function cancelRecordRow_(row, mark, check) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return cancelRecordRow_(row, mark, check); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = sheetRepoSs_(true).getSheetByName(SHEET_REPO_RECORD_SHEET_);
    if (!sheet) return { status: 'not_found' };
    var values = sheet.getDataRange().getValues();
    var x = sheetRepoExtraColumns_(values[0]);
    sheetRepoAssertNoDuplicates_(sheetRepoRecordColumns_(values[0]), x, sheetRepoStateColumn_(values[0]),
      sheetRepoDetailColumns_(values[0]));
    if (x.cancel === -1 || x.userId === -1) return { status: 'not_ready' };
    var r = check(sheetRepoArrangeRecordValues_(values));
    if (r && typeof r === 'object' && r.status === 'ok') {
      var target = row;
      if (r.item && typeof r.item === 'object' && r.item.row !== undefined) target = r.item.row;
      if (!Number.isSafeInteger(target) || target < 2 || target > values.length) {
        throw new Error('取り消す行の指定が不正です');
      }
      sheet.getRange(target, x.cancel + 1).setValue("'" + mark);
    }
    return r;
  } finally {
    lock.releaseLock();
  }
}

/** select の戻り値が rows の添字の昇順の配列（重複・範囲外なし）でなければ例外。 */
function sheetRepoAssertIndexes_(indexes, count) {
  if (!Array.isArray(indexes)) throw new Error('記録する行の指定が不正です');
  for (var i = 0; i < indexes.length; i++) {
    var n = indexes[i];
    if (typeof n !== 'number' || Math.floor(n) !== n || n < 0 || n >= count || (i > 0 && n <= indexes[i - 1])) {
      throw new Error('記録する行の指定が不正です');
    }
  }
}

/**
 * 「記録」シートに複数行を追記する（記録画面）。スクリプトロックの中でシートを読み（なければ見出し付きで作成）、
 * 従来の並びにした値を select に渡し、select が返した添字（昇順）の行だけを見出しの列に合わせて書く。
 * 書く前にすべての行を組み立てる（見出しの不備なら1行も書かずに例外）。書いた行の添字を返す。
 * T45 §0.2 書く行は sheetRepoWriteRows_ で、データの行があれば2行目から画面の並び順に入れる。
 */
function appendRecordRows_(rows, select) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return appendRecordRows_(rows, select); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = sheetRepoSs_(true);
    var sheet = ss.getSheetByName(SHEET_REPO_RECORD_SHEET_);
    var values;
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_REPO_RECORD_SHEET_);
      sheet.appendRow(SHEET_REPO_RECORD_HEADERS_.slice());
      values = [SHEET_REPO_RECORD_HEADERS_.slice()];
    } else {
      values = sheet.getDataRange().getValues();
    }
    var headerRow = values.length > 0 ? values[0] : [];
    var indexes = select(sheetRepoArrangeRecordValues_(values), sheetRepoPartValues_(values));
    sheetRepoAssertIndexes_(indexes, rows.length);
    var built = [];
    for (var i = 0; i < rows.length; i++) built.push(sheetRepoBuildRecordRow_(headerRow, rows[i]));
    var picked = [];
    for (var j = 0; j < indexes.length; j++) picked.push(built[indexes[j]]);
    sheetRepoWriteRows_(sheet, values, picked);
    return indexes;
  } finally {
    lock.releaseLock();
  }
}

/**
 * T32 §0.2 「依頼」シートの見出し行から、依頼日時・依頼した人・場所コード・ユーザーID・取消の列（0 始まり）を探す。
 * ready：5つがそれぞれちょうど1つあるときだけ true。
 * T33 §0.3 任意の見出し 依頼先（requestee）・操作した人（operator）の列も探す（なければ -1）。
 * 任意の見出しがそれぞれ2つ以上ある → ready は false。
 */
function sheetRepoRequestColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var names = [SHEET_REPO_REQUEST_AT_HEADER_, SHEET_REPO_REQUESTER_HEADER_, SHEET_REPO_REQUEST_LOCATION_HEADER_,
    SHEET_REPO_USER_ID_HEADER_, SHEET_REPO_CANCEL_HEADER_,
    SHEET_REPO_REQUESTEE_HEADER_, SHEET_REPO_REQUEST_OPERATOR_HEADER_];
  var found = [-1, -1, -1, -1, -1, -1, -1];
  var counts = [0, 0, 0, 0, 0, 0, 0];
  for (var j = 0; j < head.length; j++) {
    var k = names.indexOf(sheetRepoHeaderKey_(head[j]));
    if (k === -1) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  var ready = true;
  for (var i = 0; i < names.length; i++) {
    if (i < 5 ? counts[i] !== 1 : counts[i] > 1) ready = false;
  }
  return { requestedAt: found[0], requester: found[1], location: found[2], userId: found[3], cancel: found[4],
    requestee: found[5], operator: found[6], ready: ready };
}

/**
 * T32 §0.3・§0.4 「依頼」シートの値を「記録」シートの従来の並び（9列）にそろえた新しい配列を返す（純粋）。
 * 添字 0 依頼日時・1 依頼した人・2 場所コード・3 '除草の依頼'・4〜6 ''・7 取消・8 ユーザーID。見出し行は固定の値。
 * 配列でない・長さ 0・見出しの準備ができていない → null。値は変換しない。引数を変更しない。
 * T33 §0.3 依頼先の列があるときだけ、各行の末尾（添字 9）に依頼先のセルの値を足す（見出し行は '依頼先'）。
 */
function sheetRepoArrangeRequestValues_(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  var c = sheetRepoRequestColumns_(values[0]);
  if (!c.ready) return null;
  var columns = [c.requestedAt, c.requester, c.location, -1, -1, -1, -1, c.cancel, c.userId];
  var result = [[SHEET_REPO_REQUEST_AT_HEADER_, SHEET_REPO_REQUESTER_HEADER_, SHEET_REPO_REQUEST_LOCATION_HEADER_,
    SHEET_REPO_REQUEST_METHOD_, '', '', '', SHEET_REPO_CANCEL_HEADER_, SHEET_REPO_USER_ID_HEADER_]];
  if (c.requestee !== -1) {
    columns.push(c.requestee);
    result[0].push(SHEET_REPO_REQUESTEE_HEADER_);
  }
  for (var r = 1; r < values.length; r++) {
    var src = values[r];
    var out = [];
    for (var i = 0; i < columns.length; i++) {
      var col = columns[i];
      if (i === 3) out.push(SHEET_REPO_REQUEST_METHOD_);
      else if (col === -1 || !Array.isArray(src) || src[col] === undefined) out.push('');
      else out.push(src[col]);
    }
    result.push(out);
  }
  return result;
}

/** T33 §0.3 依頼先・操作した人のセルに書く値。空（null・undefined・''）→ ''、それ以外 → "'" + 値。 */
function sheetRepoRequestOptionalCell_(v) {
  if (v === null || v === undefined || v === '') return '';
  return "'" + String(v);
}

/** T32 §0.4 「依頼」シートの値を並べ替えて返す。シートがない・見出しの準備ができていない → null（作らない）。ロックしない。 */
function readRequestValues_() {
  var sheet = sheetRepoSs_().getSheetByName(SHEET_REPO_REQUEST_SHEET_);
  if (!sheet) return null;
  return sheetRepoArrangeRequestValues_(sheet.getDataRange().getValues());
}

/**
 * T32 §0.4 「依頼」シートに依頼の行（[依頼日時, 依頼した人, 場所コード, ユーザーID]）を追記する。スクリプトロックで排他。
 * シートがない・見出しの準備ができていない → { status: 'not_ready' }（作らない・select を呼ばない・書かない）。
 * ロックの中で並べ替えた依頼の値と「記録」シートの値（なければ []）を select に渡し、返った添字（昇順）の行だけを書く。
 * 書く前にすべての行を組み立てる。{ status: 'ok', indexes } を返す。
 * T33 §0.3 行は4要素か6要素（[..., 依頼先, 操作した人]）。依頼先が空でない行があり、依頼先の列がない
 * → { status: 'no_requestee' }（select を呼ばない・書かない）。依頼先・操作した人の列は列があるときだけ書く。
 * T45 §0.2 書く行は sheetRepoWriteRows_ で、データの行があれば2行目から画面の並び順に入れる。
 */
function appendRequestRows_(rows, select) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return appendRequestRows_(rows, select); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = sheetRepoSs_(true);
    var sheet = ss.getSheetByName(SHEET_REPO_REQUEST_SHEET_);
    if (!sheet) return { status: 'not_ready' };
    var values = sheet.getDataRange().getValues();
    var c = sheetRepoRequestColumns_(values.length > 0 ? values[0] : []);
    if (!c.ready) return { status: 'not_ready' };
    if (c.requestee === -1) {
      for (var q = 0; q < rows.length; q++) {
        if (Array.isArray(rows[q]) && typeof rows[q][4] === 'string' && rows[q][4] !== '') return { status: 'no_requestee' };
      }
    }
    var recordSheet = ss.getSheetByName(SHEET_REPO_RECORD_SHEET_);
    var recordValues = recordSheet ? sheetRepoArrangeRecordValues_(recordSheet.getDataRange().getValues()) : [];
    var indexes = select(sheetRepoArrangeRequestValues_(values), recordValues);
    sheetRepoAssertIndexes_(indexes, rows.length);
    var targets = [c.requestedAt, c.requester, c.location, c.userId];
    var width = Math.max(c.requestedAt, c.requester, c.location, c.userId, c.cancel, c.requestee, c.operator) + 1;
    var built = [];
    for (var i = 0; i < rows.length; i++) {
      var src = Array.isArray(rows[i]) ? rows[i] : [];
      var out = [];
      for (var w = 0; w < width; w++) out.push('');
      for (var k = 0; k < targets.length; k++) {
        out[targets[k]] = "'" + (src[k] === null || src[k] === undefined ? '' : String(src[k]));
      }
      if (c.requestee !== -1) out[c.requestee] = sheetRepoRequestOptionalCell_(src[4]);
      if (c.operator !== -1) out[c.operator] = sheetRepoRequestOptionalCell_(src[5]);
      built.push(out);
    }
    var picked = [];
    for (var j = 0; j < indexes.length; j++) picked.push(built[indexes[j]]);
    sheetRepoWriteRows_(sheet, values, picked);
    return { status: 'ok', indexes: indexes };
  } finally {
    lock.releaseLock();
  }
}

/**
 * T32 §0.4 記録画面からの依頼の取り消し。「依頼」シートの row 行目の取消の列に "'" + mark を書く。スクリプトロックで排他。
 * シートがない → { status: 'not_found' }（作らない）。見出しの準備ができていない → { status: 'not_ready' }（check を呼ばない）。
 * ロックの中で並べ替えた値を check に渡し、その戻り値の status が 'ok' のときだけ書く。check の戻り値をそのまま返す。
 * T45 §0.3 書く行は check の戻り値の item.row（なければ引数の row）。2 以上・行数以下の整数でなければ例外（書かない）。
 */
function cancelRequestRow_(row, mark, check) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return cancelRequestRow_(row, mark, check); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = sheetRepoSs_(true).getSheetByName(SHEET_REPO_REQUEST_SHEET_);
    if (!sheet) return { status: 'not_found' };
    var values = sheet.getDataRange().getValues();
    var c = sheetRepoRequestColumns_(values.length > 0 ? values[0] : []);
    if (!c.ready) return { status: 'not_ready' };
    var r = check(sheetRepoArrangeRequestValues_(values));
    if (r && typeof r === 'object' && r.status === 'ok') {
      var target = row;
      if (r.item && typeof r.item === 'object' && r.item.row !== undefined) target = r.item.row;
      if (!Number.isSafeInteger(target) || target < 2 || target > values.length) {
        throw new Error('取り消す行の指定が不正です');
      }
      sheet.getRange(target, c.cancel + 1).setValue("'" + mark);
    }
    return r;
  } finally {
    lock.releaseLock();
  }
}

/**
 * T48 §0.2 「メンバー」シートの見出し行から 名前・ユーザーID・登録日時 の列（0 始まり。なければ -1）を探す。
 * ready：3つがそれぞれちょうど1つあるときだけ true。
 */
function sheetRepoMemberColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var names = [SHEET_REPO_MEMBER_NAME_HEADER_, SHEET_REPO_USER_ID_HEADER_, SHEET_REPO_MEMBER_AT_HEADER_];
  var found = [-1, -1, -1];
  var counts = [0, 0, 0];
  for (var j = 0; j < head.length; j++) {
    var k = names.indexOf(sheetRepoHeaderKey_(head[j]));
    if (k === -1) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  var ready = counts[0] === 1 && counts[1] === 1 && counts[2] === 1;
  return { name: found[0], userId: found[1], at: found[2], ready: ready };
}

/**
 * T48 §0.4 「メンバー」シートの値を [名前, ユーザーID, 登録日時] の並びにそろえた新しい配列を返す（純粋）。
 * 見出し行は固定の値。配列でない・長さ 0・見出しの準備ができていない → null。値は変換しない。引数を変更しない。
 */
function sheetRepoArrangeMemberValues_(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  var c = sheetRepoMemberColumns_(values[0]);
  if (!c.ready) return null;
  var columns = [c.name, c.userId, c.at];
  var result = [[SHEET_REPO_MEMBER_NAME_HEADER_, SHEET_REPO_USER_ID_HEADER_, SHEET_REPO_MEMBER_AT_HEADER_]];
  for (var r = 1; r < values.length; r++) {
    var src = values[r];
    var out = [];
    for (var i = 0; i < columns.length; i++) {
      out.push(!Array.isArray(src) || src[columns[i]] === undefined ? '' : src[columns[i]]);
    }
    result.push(out);
  }
  return result;
}

/** T48 §0.4 「メンバー」シートの値を並べ替えて返す。シートがない・見出しの準備ができていない → null（作らない）。ロックしない。 */
function readMemberValues_() {
  var sheet = sheetRepoSs_().getSheetByName(SHEET_REPO_MEMBER_SHEET_);
  if (!sheet) return null;
  return sheetRepoArrangeMemberValues_(sheet.getDataRange().getValues());
}

/**
 * T48 §0.4 名前の登録。スクリプトロックの中で並べ替えた「メンバー」シートの値を decide に渡し、
 * 戻り値の status が 'ok' のときだけ書く（index が行の添字 → その行の 名前・登録日時 の2セル、-1 → 一番下に1行）。
 * シートがない・見出しの準備ができていない → { status: 'not_ready' }（decide を呼ばない・書かない・作らない）。
 * index が不正 → 例外（書かない）。decide の戻り値をそのまま返す。
 */
function saveMemberRow_(name, userId, at, decide) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return saveMemberRow_(name, userId, at, decide); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = sheetRepoSs_(true).getSheetByName(SHEET_REPO_MEMBER_SHEET_);
    if (!sheet) return { status: 'not_ready' };
    var values = sheet.getDataRange().getValues();
    var arranged = sheetRepoArrangeMemberValues_(values);
    if (arranged === null) return { status: 'not_ready' };
    var c = sheetRepoMemberColumns_(values[0]);
    var r = decide(arranged);
    if (!r || typeof r !== 'object' || r.status !== 'ok') return r;
    var index = r.index;
    if (Number.isSafeInteger(index) && index >= 1 && index < values.length) {
      sheet.getRange(index + 1, c.name + 1).setValue("'" + String(name));
      sheet.getRange(index + 1, c.at + 1).setValue("'" + String(at));
    } else if (index === -1) {
      var width = Math.max(c.name, c.userId, c.at) + 1;
      var out = [];
      for (var w = 0; w < width; w++) out.push('');
      out[c.name] = "'" + String(name);
      out[c.userId] = "'" + String(userId);
      out[c.at] = "'" + String(at);
      sheet.appendRow(out);
    } else {
      throw new Error('名前の登録の行の指定が不正です');
    }
    return r;
  } finally {
    lock.releaseLock();
  }
}

// T64 「現場の声」シート（地図の吹き出しのボタンから届く、除草の時期についての現場の意見）
var SHEET_REPO_VOICE_SHEET_ = '現場の声';
var SHEET_REPO_VOICE_HEADERS_ = ['日時', '場所コード', '声', '地図の状態', '最終除草日', '次の除草日', '名前', '対応'];
// プログラムが書く見出しの数（先頭から。最後の「対応」は管理者が手で書く欄で、プログラムは書かない）
var SHEET_REPO_VOICE_WRITE_COUNT_ = 7;

/**
 * T64 「現場の声」シートの見出し行から、プログラムが書く7つの見出しの列（0 始まり。なければ -1）を名前で探す（純粋）。
 * ready：7つがそれぞれちょうど1つあるときだけ true（「対応」の列はなくてもよい）。
 */
function sheetRepoVoiceColumns_(headerRow) {
  var head = Array.isArray(headerRow) ? headerRow : [];
  var found = [];
  var counts = [];
  for (var i = 0; i < SHEET_REPO_VOICE_WRITE_COUNT_; i++) {
    found.push(-1);
    counts.push(0);
  }
  for (var j = 0; j < head.length; j++) {
    var k = SHEET_REPO_VOICE_HEADERS_.indexOf(sheetRepoHeaderKey_(head[j]));
    if (k === -1 || k >= SHEET_REPO_VOICE_WRITE_COUNT_) continue;
    if (found[k] === -1) found[k] = j;
    counts[k]++;
  }
  var ready = true;
  for (var n = 0; n < counts.length; n++) {
    if (counts[n] !== 1) ready = false;
  }
  return { columns: found, ready: ready };
}

/**
 * T64 「現場の声」シートに書く1行を組み立てる（純粋）。row は [日時, 場所コード, 声, 地図の状態, 最終除草日, 次の除草日, 名前]。
 * 各セルは "'" + 値（文字列のまま保存する。= + - @ で始まっても数式にならない）。空（null・undefined・''）は ''。
 * ほかの列（「対応」など）は ''。見出しの準備ができていなければ null。
 */
function sheetRepoVoiceBuildRow_(headerRow, row) {
  var c = sheetRepoVoiceColumns_(headerRow);
  if (!c.ready) return null;
  var src = Array.isArray(row) ? row : [];
  var width = Array.isArray(headerRow) ? headerRow.length : 0;
  var out = [];
  for (var w = 0; w < width; w++) out.push('');
  for (var i = 0; i < c.columns.length; i++) {
    var v = src[i];
    out[c.columns[i]] = v === null || v === undefined || v === '' ? '' : "'" + String(v);
  }
  return out;
}

/** T64 シートの値が空（行がない、またはすべてのセルが ''）か。 */
function sheetRepoVoiceIsBlank_(values) {
  if (!Array.isArray(values)) return true;
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row)) continue;
    for (var j = 0; j < row.length; j++) {
      if (row[j] !== '' && row[j] !== null && row[j] !== undefined) return false;
    }
  }
  return true;
}

/**
 * T64 「現場の声」シートに1行書く（データの行があれば2行目に入れる。「記録」「依頼」と同じ向き）。スクリプトロックで排他。
 * シートがない → 8つの見出し付きで作る。シートはあるが空 → 見出しを書く。
 * 見出しの準備ができていない（7つのどれかがない・2つ以上ある）→ { status: 'not_ready' }（書かない）。書いたら { status: 'ok' }。
 */
function appendVoiceRow_(row) {
  if (weedStoreWants_()) return weedStoreRetry_(function () { return appendVoiceRow_(row); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = sheetRepoSs_(true);
    var sheet = ss.getSheetByName(SHEET_REPO_VOICE_SHEET_);
    var values;
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_REPO_VOICE_SHEET_);
      sheet.appendRow(SHEET_REPO_VOICE_HEADERS_.slice());
      values = [SHEET_REPO_VOICE_HEADERS_.slice()];
    } else {
      values = sheet.getDataRange().getValues();
      if (sheetRepoVoiceIsBlank_(values)) {
        sheet.appendRow(SHEET_REPO_VOICE_HEADERS_.slice());
        values = [SHEET_REPO_VOICE_HEADERS_.slice()];
      }
    }
    var built = sheetRepoVoiceBuildRow_(values[0], row);
    if (built === null) return { status: 'not_ready' };
    sheetRepoWriteRows_(sheet, values, [built]);
    return { status: 'ok' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * T72 除草の置き場を Supabase にする（窓口の側）。
 *
 * 除草のシートの読み書きは、上の関数（readMasters_・readRecordValues_・sheetRepoReadValuesOrNull_・readStateOptions_・
 * readFormExtras_・readRequestValues_・readMemberValues_・appendRecordRow_・appendRecordRows_・cancelRecordRow_・
 * writeRecordRating_・appendRequestRows_・cancelRequestRow_・saveMemberRow_・appendVoiceRow_）に集まっている。
 * それぞれの先頭の1行（sheetRepoSs_・weedStoreRetry_）で、スプレッドシートの代わりに「Supabase の値で作ったシートのまね」
 * （weedStoreMakeBook_）を使う。まねは、シートと同じ2次元の値（日時は Date）を返し、書くと Supabase に書くので、
 * 見出しの探し方・計算・決まり（二重・取り消し・依頼・メンバー）は今のまま。LINE の返信・毎日の通知・地図も同じ関数を通る。
 *
 * 切り替え：スクリプト プロパティ WEED_STORE が supabase のときだけ（消せば今までどおりスプレッドシート）。
 *   住所とキーは在庫と同じ SUPABASE_URL・SUPABASE_SECRET_KEY（Stock.js の stockStoreKeys_・stockStoreCall_ を使う）。
 *   WEED_STORE が supabase なのに住所かキーの形が違う → 読み書きは例外（シートへは黙って戻らない）。
 * 1回の要求（実行）の間は、Supabase の値（weed_values）を1回だけ読んで使い回す。書くときは、ロックの中で読み直してから確かめる。
 *   社員の画面（段3）が同時に「記録」に書くことがあるので、書くときは読んだときの「記録」の版を送り、
 *   変わっていれば（stale）その関数をもう一度最初から（読み直して判定し直して）行う（weedStoreRetry_。3回まで）。
 *
 * どちらが本体か：
 *   マスタ（場所・手段・間隔・位置・状態・薬剤・部位・設定）… スプレッドシートが本体。直したとき・10分ごとに Supabase へ
 *   データ（記録・依頼・メンバー・現場の声）… Supabase が本体。10分ごとにスプレッドシートへ写す（右端に見出し id の列で行の id）
 *   写しのシートを人が手で直したら（案A）、その行の id で Supabase の同じセルを直す（id のない行・見出しの行は見ない）
 *
 * 手で実行する公開名：
 *   weedCopySheetsToSupabase()  … 今のスプレッドシートを Supabase に全部写す（切り替える前に1回。WEED_STORE がある間は写さない）
 *   weedInstallStoreTriggers()  … 引き金（このスプレッドシートを直したとき・10分ごと）を作る（1回だけ）
 *   weedStoreSync(e)            … 引き金から呼ぶ（直したとき：マスタなら Supabase へ、データなら案A。10分ごと：印・マスタ・写し）
 *   storeFlagsSync()            … スイッチの印（在庫 STOCK_STORE・除草 WEED_STORE）を Supabase に書く（切り替えたら手で1回）
 */
var WEED_STORE_PROP_ = 'WEED_STORE';
var WEED_STORE_ON_ = 'supabase';
var WEED_STORE_MASTER_SHEETS_ = [SHEET_REPO_LOCATION_SHEET_, SHEET_REPO_METHOD_SHEET_, SHEET_REPO_INTERVAL_SHEET_, SHEET_REPO_POSITION_SHEET_,
  SHEET_REPO_STATE_SHEET_, SHEET_REPO_DRUG_SHEET_, SHEET_REPO_PART_SHEET_, SHEET_REPO_SETTING_SHEET_];
var WEED_STORE_DATA_SHEETS_ = [SHEET_REPO_RECORD_SHEET_, SHEET_REPO_REQUEST_SHEET_, SHEET_REPO_MEMBER_SHEET_, SHEET_REPO_VOICE_SHEET_];
var WEED_STORE_ID_HEADER_ = 'id';
var WEED_STORE_RETRY_MAX_ = 3;
var WEED_STORE_MINUTES_ = 10;
var WEED_STORE_CELLS_PER_CALL_ = 1000;
var WEED_STORE_LOG_CONFIG_ = '除草の置き場：SUPABASE_URL か SUPABASE_SECRET_KEY が正しくありません';
var WEED_STORE_MSG_STALE_ = '除草の置き場：ほかの書き込みと重なりました';
var WEED_STORE_MSG_UNSUPPORTED_ = '除草の置き場：この書き方には対応していません';
var WEED_STORE_LOG_FLAGS_ = 'スイッチの印を Supabase に書けませんでした: ';
/** 1回の実行（要求）の間だけ使う。{ on: false } か { on: true, cfg, io, book, retrying } */
var weedStoreState_ = null;

/** 上の関数が使うスプレッドシート。WEED_STORE が supabase なら Supabase の値で作ったまね（fresh なら読み直す）。 */
function sheetRepoSs_(fresh) {
  var st = weedStoreStateOrNull_();
  if (st === null) return SpreadsheetApp.getActiveSpreadsheet();
  return weedStoreBook_(st, fresh === true);
}

/** 切り替えの設定（純粋）。WEED_STORE が supabase でない → null。supabase → stockStoreKeys_ の戻り値（{ ok: false } か { ok: true, url, key }）。 */
function weedStoreConfig_(get) {
  var on = get(WEED_STORE_PROP_);
  if (typeof on !== 'string' || on.trim().toLowerCase() !== WEED_STORE_ON_) return null;
  if (typeof stockStoreKeys_ !== 'function') return { ok: false };
  return stockStoreKeys_(get);
}

/** 今の実行の切り替えの状態（スクリプト プロパティは1回だけ読む）。スプレッドシートを使うなら null。 */
function weedStoreStateOrNull_() {
  if (weedStoreState_ === null) {
    var cfg = null;
    if (typeof PropertiesService !== 'undefined') {
      var props = PropertiesService.getScriptProperties();
      cfg = weedStoreConfig_(function (n) { return props.getProperty(n); });
    }
    weedStoreState_ = cfg === null ? { on: false } : { on: true, cfg: cfg, io: null, book: null, retrying: false };
  }
  return weedStoreState_.on ? weedStoreState_ : null;
}

/** 書く関数の先頭：Supabase を使っていて、まだ weedStoreRetry_ の中でなければ true。 */
function weedStoreWants_() {
  var st = weedStoreStateOrNull_();
  return st !== null && st.retrying !== true;
}

/** fn を行う。「記録」の版が変わっていた（stale）ら、最初からやり直す（WEED_STORE_RETRY_MAX_ 回まで）。 */
function weedStoreRetry_(fn) {
  var st = weedStoreStateOrNull_();
  st.retrying = true;
  try {
    for (var i = 1; ; i++) {
      try {
        return fn();
      } catch (err) {
        if (!(err && err.weedStale === true) || i >= WEED_STORE_RETRY_MAX_) throw err;
      }
    }
  } finally {
    st.retrying = false;
  }
}

/** Supabase の関数を呼ぶ（住所・キーの形が違えば例外。メッセージに住所・キーを入れない）。 */
function weedStoreCall_(st, name, args) {
  if (!st.cfg || st.cfg.ok !== true) {
    console.error(WEED_STORE_LOG_CONFIG_);
    throw new Error(WEED_STORE_LOG_CONFIG_);
  }
  if (!st.io) st.io = stockStoreIo_();
  return stockStoreCall_(st.cfg, st.io, name, args);
}

/** 今の実行のまね（なければ・fresh なら weed_values を読んで作る）。 */
function weedStoreBook_(st, fresh) {
  if (fresh || st.book === null) {
    var call = function (name, args) { return weedStoreCall_(st, name, args); };
    st.book = weedStoreMakeBook_(call('weed_values', {}), call);
  }
  return st.book;
}

/** シートのセル → Supabase のセル（日時は { d: ミリ秒 }・字は先頭の ' を1文字除く・空は ''）。純粋。 */
function weedStoreEncode_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var ms = v.getTime();
    return typeof ms === 'number' && isFinite(ms) ? { d: ms } : '';
  }
  if (typeof v === 'number') return isFinite(v) ? v : '';
  if (typeof v === 'boolean') return v;
  if (v === null || v === undefined) return '';
  var s = String(v);
  return s.charAt(0) === "'" ? s.slice(1) : s;
}

/** Supabase のセル → シートのセル（{ d: ミリ秒 } は Date）。純粋。 */
function weedStoreDecode_(c) {
  if (c === null || c === undefined) return '';
  if (typeof c === 'object' && !Array.isArray(c)) return typeof c.d === 'number' ? new Date(c.d) : '';
  return c;
}

function weedStoreBlank_(v) {
  return v === '' || v === null || v === undefined;
}

/** 行の右の空のセルを除いた長さ。 */
function weedStoreRowWidth_(row) {
  if (!Array.isArray(row)) return 0;
  for (var j = row.length - 1; j >= 0; j--) {
    if (!weedStoreBlank_(row[j])) return j + 1;
  }
  return 0;
}

/** シートのセルの行 → Supabase に入れる行（右の空を除く）。 */
function weedStoreEncodeRow_(row) {
  var src = Array.isArray(row) ? row : [];
  return src.slice(0, weedStoreRowWidth_(src)).map(weedStoreEncode_);
}

/**
 * Supabase の値（weed_values の戻り値）から、スプレッドシートのまねを作る。call(name, args)：Supabase の関数を呼ぶ。
 * getSheetByName・insertSheet と、シートの getDataRange・getLastColumn・getRange（getValues・setValue・setValues）・
 * insertRowsBefore・appendRow（上の関数が使うものだけ）。
 */
function weedStoreMakeBook_(snap, call) {
  var book = { sheets: {}, vers: {}, call: call };
  var sheets = snap && snap.sheets && typeof snap.sheets === 'object' ? snap.sheets : {};
  var ids = snap && snap.ids && typeof snap.ids === 'object' ? snap.ids : {};
  if (snap && snap.vers && typeof snap.vers === 'object') book.vers = snap.vers;
  Object.keys(sheets).forEach(function (name) {
    var rows = Array.isArray(sheets[name]) ? sheets[name] : [];
    book.sheets[name] = weedStoreMakeSheet_(book, name,
      rows.map(function (r) { return Array.isArray(r) ? r.map(weedStoreDecode_) : []; }),
      Array.isArray(ids[name]) ? ids[name].slice() : []);
  });
  return {
    getSheetByName: function (name) {
      return Object.prototype.hasOwnProperty.call(book.sheets, name) ? book.sheets[name] : null;
    },
    insertSheet: function (name) {
      book.sheets[name] = weedStoreMakeSheet_(book, name, [], []);
      return book.sheets[name];
    }
  };
}

/** まねのシート1枚。values：見出し＋行（シートのセル）。ids：行（2行目から）の id。 */
function weedStoreMakeSheet_(book, name, values, ids) {
  var s = { values: values, ids: ids, pending: 0 };
  var stored = function (v) { return weedStoreDecode_(weedStoreEncode_(v)); };
  function width() {
    var w = 0;
    for (var i = 0; i < s.values.length; i++) w = Math.max(w, weedStoreRowWidth_(s.values[i]));
    return w;
  }
  function pad(row, w) {
    var out = [];
    for (var j = 0; j < w; j++) out.push(Array.isArray(row) && row[j] !== undefined ? row[j] : '');
    return out;
  }
  function view() {
    var w = Math.max(1, width());
    var rows = s.values.length > 0 ? s.values : [[]];
    return rows.map(function (r) { return pad(r, w); });
  }
  // 社員の画面が書くのは「記録」だけなので、窓口が書くときは読んだときの「記録」の版を送って確かめる
  function check() {
    var c = {};
    if (Object.prototype.hasOwnProperty.call(book.vers, SHEET_REPO_RECORD_SHEET_)) c[SHEET_REPO_RECORD_SHEET_] = book.vers[SHEET_REPO_RECORD_SHEET_];
    return c;
  }
  function done(r) {
    if (r && r.status === 'stale') {
      var err = new Error(WEED_STORE_MSG_STALE_);
      err.weedStale = true;
      throw err;
    }
    if (!r || r.status !== 'ok') throw new Error('除草の置き場：「' + name + '」に書けませんでした（' + (r && r.status) + '）');
    if (r.vers && typeof r.vers === 'object') book.vers = r.vers;
    return r;
  }
  function putHeader(header) {
    done(book.call('weed_put_header', { p_sheet: name, p_header: weedStoreEncodeRow_(header), p_check: check() }));
  }
  function insert(where, rows) {
    var r = done(book.call('weed_insert_rows', { p_sheet: name, p_where: where, p_rows: rows.map(weedStoreEncodeRow_), p_check: check() }));
    if (!Array.isArray(r.ids) || r.ids.length !== rows.length) throw new Error('除草の置き場：「' + name + '」の行の id が返りませんでした');
    return r.ids;
  }
  function blankSheet() {
    for (var i = 0; i < s.values.length; i++) {
      if (weedStoreRowWidth_(s.values[i]) > 0) return false;
    }
    return true;
  }
  var sheet = {
    getName: function () { return name; },
    getDataRange: function () {
      var vals = view();
      return { getValues: function () { return vals; } };
    },
    getLastColumn: function () { return width(); },
    insertRowsBefore: function (r, n) {
      if (r !== 2 || !(n >= 1)) throw new Error(WEED_STORE_MSG_UNSUPPORTED_);
      s.pending = n;
    },
    appendRow: function (row) {
      var src = Array.isArray(row) ? row.slice() : [];
      if (blankSheet()) {
        putHeader(src);
        s.values = [src.map(stored)];
        s.ids = [];
        return;
      }
      var got = insert('bottom', [src]);
      s.values.push(src.map(stored));
      s.ids.push(got[0]);
    },
    getRange: function (r, c, nr, nc) {
      var rows = nr === undefined ? 1 : nr;
      var cols = nc === undefined ? 1 : nc;
      return {
        getValues: function () {
          var vals = view();
          var out = [];
          for (var i = 0; i < rows; i++) {
            var line = [];
            for (var j = 0; j < cols; j++) {
              var v = vals[r - 1 + i] ? vals[r - 1 + i][c - 1 + j] : undefined;
              line.push(v === undefined ? '' : v);
            }
            out.push(line);
          }
          return out;
        },
        setValue: function (v) {
          if (r === 1) {
            var header = pad(s.values[0], Math.max(c, weedStoreRowWidth_(s.values[0])));
            header[c - 1] = v;
            putHeader(header);
            if (s.values.length === 0) s.values.push([]);
            s.values[0] = header.map(stored);
            return;
          }
          var id = s.ids[r - 2];
          if (typeof id !== 'number') throw new Error('除草の置き場：「' + name + '」の ' + r + ' 行目がありません');
          var res = done(book.call('weed_set_cells', { p_cells: [{ id: id, col: c - 1, value: weedStoreEncode_(v) }], p_check: check() }));
          if (Array.isArray(res.missing) && res.missing.length > 0) throw new Error('除草の置き場：「' + name + '」の ' + r + ' 行目がありません');
          var line = s.values[r - 1];
          while (line.length < c) line.push('');
          line[c - 1] = stored(v);
        },
        setValues: function (vals) {
          if (!(s.pending > 0 && r === 2 && c === 1 && rows === s.pending && Array.isArray(vals) && vals.length === rows)) {
            throw new Error(WEED_STORE_MSG_UNSUPPORTED_);
          }
          s.pending = 0;
          var got = insert('top', vals);
          var add = vals.map(function (x) { return (Array.isArray(x) ? x : []).map(stored); });
          Array.prototype.splice.apply(s.values, [1, 0].concat(add));
          Array.prototype.splice.apply(s.ids, [0, 0].concat(got));
        }
      };
    }
  };
  return sheet;
}

// ---------- 写す（スプレッドシート ⇔ Supabase）----------

/** スプレッドシートの値（getDataRange）→ Supabase に入れる値。右端の見出し id の列（写しの id）は除く。純粋。 */
function weedStoreSheetBody_(values) {
  if (!Array.isArray(values)) return [];
  var head = Array.isArray(values[0]) ? values[0] : [];
  var last = weedStoreRowWidth_(head) - 1;
  var cut = last >= 0 && sheetRepoHeaderKey_(head[last]) === WEED_STORE_ID_HEADER_ ? last : -1;
  return values.map(function (row) {
    var r = Array.isArray(row) ? row : [];
    return weedStoreEncodeRow_(cut === -1 ? r : r.slice(0, cut));
  });
}

/** names のシートのうち、あるものを { sheets: [{ name, values }] } にする。read(name)：シートの値（なければ null）。 */
function weedStoreCopyBody_(read, names) {
  var body = { sheets: [] };
  for (var i = 0; i < names.length; i++) {
    var v = read(names[i]);
    if (v === null || v === undefined) continue;
    body.sheets.push({ name: names[i], values: weedStoreSheetBody_(v) });
  }
  return body;
}

/** GAS：このスプレッドシートのシートの値を読む関数（なければ null）。 */
function weedStoreSheetReader_(ss) {
  return function (name) {
    var sheet = ss.getSheetByName(name);
    return sheet ? sheet.getDataRange().getValues() : null;
  };
}

/** マスタを Supabase へ（snap があり、中身が同じなら書かない）。 */
function weedStorePushMasters_(ss, call, snap) {
  var body = weedStoreCopyBody_(weedStoreSheetReader_(ss), WEED_STORE_MASTER_SHEETS_);
  if (snap && snap.sheets) {
    var now = {};
    WEED_STORE_MASTER_SHEETS_.forEach(function (n) {
      if (Object.prototype.hasOwnProperty.call(snap.sheets, n)) now[n] = JSON.stringify(snap.sheets[n]);
    });
    var want = {};
    body.sheets.forEach(function (x) { want[x.name] = JSON.stringify(x.values); });
    if (JSON.stringify(Object.keys(now).sort()) === JSON.stringify(Object.keys(want).sort()) &&
        Object.keys(want).every(function (n) { return want[n] === now[n]; })) return { status: 'same' };
  }
  return call('weed_replace_masters', { p: body });
}

/** 写しのシートに書く値（見出し＋行＋右端の id の列。幅をそろえる。セルはシートのセル）。純粋。 */
function weedStoreMirrorValues_(src, ids) {
  var rows = (Array.isArray(src) ? src : []).map(function (r) { return Array.isArray(r) ? r.map(weedStoreDecode_) : []; });
  if (rows.length === 0) return [];
  var w = 0;
  rows.forEach(function (r) { w = Math.max(w, weedStoreRowWidth_(r)); });
  return rows.map(function (r, i) {
    var out = [];
    for (var j = 0; j < w; j++) out.push(r[j] === undefined ? '' : r[j]);
    out.push(i === 0 ? WEED_STORE_ID_HEADER_ : (Array.isArray(ids) && typeof ids[i - 1] === 'number' ? ids[i - 1] : ''));
    return out;
  });
}

/** 比べるための字（日時・数・真偽・字を区別。右の空・下の空の行は除く）。純粋。 */
function weedStoreValuesKey_(values) {
  var rows = (Array.isArray(values) ? values : []).map(function (r) {
    var src = Array.isArray(r) ? r : [];
    return src.slice(0, weedStoreRowWidth_(src)).map(function (v) {
      if (Object.prototype.toString.call(v) === '[object Date]') return 'D' + v.getTime();
      if (typeof v === 'number') return 'N' + v;
      if (typeof v === 'boolean') return 'B' + v;
      return 'S' + String(v);
    });
  });
  while (rows.length > 0 && rows[rows.length - 1].length === 0) rows.pop();
  return JSON.stringify(rows);
}

/** シートに書くセル（字は先頭に ' を付けて、日付や数に変わらないようにする）。 */
function weedStoreSheetCell_(v) {
  return typeof v === 'string' && v !== '' ? "'" + v : v;
}

/** データ（記録・依頼・メンバー・現場の声）を Supabase から写しのシートへ（中身が同じシートは書かない）。書いたシートの名前を返す。 */
function weedStoreMirror_(ss, snap) {
  var written = [];
  var sheets = snap && snap.sheets ? snap.sheets : {};
  for (var i = 0; i < WEED_STORE_DATA_SHEETS_.length; i++) {
    var name = WEED_STORE_DATA_SHEETS_[i];
    if (!Object.prototype.hasOwnProperty.call(sheets, name)) continue;
    var target = weedStoreMirrorValues_(sheets[name], snap.ids ? snap.ids[name] : []);
    if (target.length === 0) continue;
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    var now = sheet.getDataRange().getValues();
    if (weedStoreValuesKey_(now) === weedStoreValuesKey_(target)) continue;
    var w = target[0].length;
    if (now.length > 0 && Array.isArray(now[0]) && now[0].length > 0) sheet.getRange(1, 1, now.length, now[0].length).clearContent();
    var maxRows = sheet.getMaxRows();
    if (target.length > maxRows) sheet.insertRowsAfter(maxRows, target.length - maxRows);
    var maxCols = sheet.getMaxColumns();
    if (w > maxCols) sheet.insertColumnsAfter(maxCols, w - maxCols);
    sheet.getRange(1, 1, target.length, w).setValues(target.map(function (r) { return r.map(weedStoreSheetCell_); }));
    written.push(name);
  }
  return written;
}

/** 行の id のセル → id（正の整数でなければ null）。 */
function weedStoreIdOf_(v) {
  if (typeof v === 'number' && Number.isSafeInteger(v) && v > 0) return v;
  if (typeof v === 'string' && /^[0-9]{1,15}$/.test(v.trim()) && Number(v) > 0) return Number(v);
  return null;
}

/**
 * 案A：写しのシートを人が手で直したとき（range：直したところ）、その行の id（右端の見出し id の列）で Supabase の同じセルを直す。
 * 見出しの行・id のない行・id の列とその右は見ない。
 */
function weedStoreApplyEdit_(range, call) {
  var sheet = range.getSheet();
  var r0 = range.getRow();
  var c0 = range.getColumn();
  var nr = range.getNumRows();
  var nc = range.getNumColumns();
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) return { status: 'no_id' };
  var head = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var idCol = -1;
  for (var j = head.length - 1; j >= 0; j--) {
    if (sheetRepoHeaderKey_(head[j]) === WEED_STORE_ID_HEADER_) { idCol = j; break; }
  }
  if (idCol === -1) return { status: 'no_id' };
  var vals = range.getValues();
  var idVals = sheet.getRange(r0, idCol + 1, nr, 1).getValues();
  var cells = [];
  for (var i = 0; i < nr; i++) {
    if (r0 + i < 2) continue;
    var id = weedStoreIdOf_(idVals[i][0]);
    if (id === null) continue;
    for (var k = 0; k < nc; k++) {
      var col = c0 - 1 + k;
      if (col >= idCol) continue;
      cells.push({ id: id, col: col, value: weedStoreEncode_(vals[i][k]) });
    }
  }
  if (cells.length === 0) return { status: 'nothing' };
  var missing = [];
  for (var at = 0; at < cells.length; at += WEED_STORE_CELLS_PER_CALL_) {
    var r = call('weed_set_cells', { p_cells: cells.slice(at, at + WEED_STORE_CELLS_PER_CALL_), p_check: null });
    if (r && Array.isArray(r.missing)) missing = missing.concat(r.missing);
  }
  if (missing.length > 0) console.warn('除草の置き場：手で直した行が Supabase にありません（id ' + missing.join(',') + '）');
  return { status: 'ok', cells: cells.length, missing: missing };
}

/** GAS：住所とキー（WEED_STORE がなくても）で Supabase を呼ぶ関数。形が違えば null。 */
function weedStoreCaller_(get) {
  var keys = stockStoreKeys_(get);
  if (!keys.ok) return null;
  var io = stockStoreIo_();
  return function (name, args) { return stockStoreCall_(keys, io, name, args); };
}

/** スイッチの印の中身（純粋）：在庫は STOCK_STORE、除草は WEED_STORE が supabase で住所とキーが正しいとき on。 */
function storeFlagsBody_(get) {
  var stock = typeof stockStoreConfig_ === 'function' ? stockStoreConfig_(get) : null;
  var weed = weedStoreConfig_(get);
  return { stock: !!(stock && stock.ok === true), weed: !!(weed && weed.ok === true) };
}

/** 手で実行：スイッチの印（在庫・除草）を、スクリプト プロパティに合わせて Supabase に書く（10分ごとの weedStoreSync でも合わせる）。 */
function storeFlagsSync() {
  var get = stockStoreProps_();
  var call = weedStoreCaller_(get);
  if (call === null) throw new Error(WEED_STORE_LOG_CONFIG_);
  var body = storeFlagsBody_(get);
  var r = call('store_flags_set', { p: body });
  console.log('スイッチの印：在庫 ' + (body.stock ? 'on' : 'off') + '・除草 ' + (body.weed ? 'on' : 'off'));
  return r;
}

/** 手で1回実行：今のスプレッドシートのシート（マスタとデータ）を、Supabase に全部写す（Supabase の除草は入れ替わる）。 */
function weedCopySheetsToSupabase() {
  var get = stockStoreProps_();
  if (weedStoreConfig_(get) !== null) {
    throw new Error('WEED_STORE が supabase の間は写しません（Supabase の記録が消えるため）。写すときは先に WEED_STORE を消してください');
  }
  var call = weedStoreCaller_(get);
  if (call === null) throw new Error(WEED_STORE_LOG_CONFIG_);
  var body = weedStoreCopyBody_(weedStoreSheetReader_(SpreadsheetApp.getActiveSpreadsheet()),
    WEED_STORE_MASTER_SHEETS_.concat(WEED_STORE_DATA_SHEETS_));
  var r = call('weed_replace_all', { p: body });
  console.log('除草を Supabase に写しました：シート ' + r.sheets + '・行 ' + r.rows);
  return r;
}

/**
 * 引き金から呼ぶ（公開名）。
 * このスプレッドシートを直したとき（e.range）：マスタなら Supabase へ写す。データ（写しのシート）なら案A。ほかは何もしない。
 * 10分ごと：スイッチの印を合わせる → WEED_STORE が supabase なら、マスタを Supabase へ（同じなら書かない）・データを写しのシートへ。
 */
function weedStoreSync(e) {
  var get = stockStoreProps_();
  var range = e && e.range && typeof e.range.getSheet === 'function' ? e.range : null;
  if (range === null) {
    try {
      var flagCall = weedStoreCaller_(get);
      if (flagCall !== null) flagCall('store_flags_set', { p: storeFlagsBody_(get) });
    } catch (err) {
      console.error(WEED_STORE_LOG_FLAGS_ + (err && err.message ? err.message : String(err)));
    }
  }
  var cfg = weedStoreConfig_(get);
  if (cfg === null) return null;
  if (cfg.ok !== true) {
    console.error(WEED_STORE_LOG_CONFIG_);
    return null;
  }
  var call = weedStoreCaller_(get);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (range !== null) {
    var name = range.getSheet().getName();
    if (WEED_STORE_MASTER_SHEETS_.indexOf(name) !== -1) return weedStorePushMasters_(ss, call, null);
    if (WEED_STORE_DATA_SHEETS_.indexOf(name) !== -1) return weedStoreApplyEdit_(range, call);
    return null;
  }
  var snap = call('weed_values', {});
  return { masters: weedStorePushMasters_(ss, call, snap), mirrored: weedStoreMirror_(ss, snap) };
}

/**
 * 手で1回実行：引き金を作る（すでにある関数の引き金は作らない）。
 * - このスプレッドシートを直したとき → weedStoreSync（マスタを Supabase へ・案A）
 * - 10分ごと → weedStoreSync（スイッチの印・マスタ・データの写し）
 */
function weedInstallStoreTriggers() {
  var have = {};
  var list = ScriptApp.getProjectTriggers();
  for (var i = 0; i < list.length; i++) have[list[i].getHandlerFunction() + ':' + list[i].getEventType()] = true;
  var edit = ScriptApp.EventType.ON_EDIT, clock = ScriptApp.EventType.CLOCK;
  if (!have['weedStoreSync:' + edit]) ScriptApp.newTrigger('weedStoreSync').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onEdit().create();
  if (!have['weedStoreSync:' + clock]) ScriptApp.newTrigger('weedStoreSync').timeBased().everyMinutes(WEED_STORE_MINUTES_).create();
}

if (typeof module !== 'undefined') {
  module.exports = {
    extractMasterValues: extractMasterValues_,
    toTextCells: toTextCells_,
    readMasters: readMasters_,
    appendRecordRow: appendRecordRow_,
    readRecordValues: readRecordValues_,
    readIntervalValues: readIntervalValues_,
    readPositionValues: readPositionValues_,
    readSettingValues: readSettingValues_,
    writeRecordRating: writeRecordRating_,
    readLocationValues: readLocationValues_
  };
}

/**
 * RecordForm.js — 記録画面（LIFF）からの要求を受ける入口。doPost の route=record の分岐から呼ばれる。
 * 外部作用はすべて deps 経由（recordFormProcess_）。GAS グローバルは関数本体の中でだけ参照する。
 * ログ・応答に ID トークン・userId・トークン・チャネルID・受信本文を出さない。
 */

var RECORD_FORM_DUPLICATE_WINDOW_MS_ = 600000;
var RECORD_FORM_MAX_CONTENTS_LENGTH_ = 20000;
var RECORD_FORM_MAX_ID_TOKEN_LENGTH_ = 8192;
var RECORD_FORM_MAX_LOCATIONS_ = 200;
var RECORD_FORM_MAX_ITEM_LENGTH_ = 100;
var RECORD_FORM_CHANNEL_ID_PATTERN_ = /^\d{1,20}$/;
var RECORD_FORM_OTHER_LABEL_ = 'その他';
var RECORD_FORM_ORIGIN_PREFIX_ = '（記録画面）';
// T25 §0.5 範囲（エリアの一部）の方角（Alert.js の ALERT_RANGE_DIRECTIONS_ と同じ）
var RECORD_FORM_RANGE_DIRECTIONS_ = ['東', '西', '南', '北'];
var RECORD_FORM_RANGE_JOINER_ = '・';
// T27 §0.5〜0.6 記録の取り消し
var RECORD_FORM_CANCEL_WINDOW_MS_ = 86400000;
var RECORD_FORM_MAX_MINE_ = 200;
var RECORD_FORM_MAX_LABEL_NOTE_CHARS_ = 20;
var RECORD_FORM_RECEIVED_AT_PATTERN_ = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
// 「記録」シートの見出し（SheetRepo.js の SHEET_REPO_CANCEL_HEADER_・SHEET_REPO_USER_ID_HEADER_ と同じ値）
var RECORD_FORM_CANCEL_HEADER_ = '取消';
var RECORD_FORM_USER_ID_HEADER_ = 'ユーザーID';
// T28 §0.3〜0.5 除草前の状態
var RECORD_FORM_MAX_STATES_ = 20;
var RECORD_FORM_STATE_JOINER_ = ' / ';
var RECORD_FORM_STATE_LINE_PREFIX_ = '除草前の状態：';
// T29 §0.4〜0.5 薬剤・倍率・部位・進み具合・前回の記録
var RECORD_FORM_HERBICIDE_METHOD_ = '除草剤';
var RECORD_FORM_RATIO_MIN_ = 1;
var RECORD_FORM_RATIO_MAX_ = 10000;
var RECORD_FORM_PROGRESS_MIN_ = 10;
var RECORD_FORM_PROGRESS_MAX_ = 90;
var RECORD_FORM_PROGRESS_STEP_ = 10;
var RECORD_FORM_MAX_OPTIONS_ = 20;
var RECORD_FORM_PART_LINE_PREFIX_ = '部位：';
var RECORD_FORM_DRUG_LINE_PREFIX_ = '薬剤：';
var RECORD_FORM_PROGRESS_LINE_PREFIX_ = '進み具合：';
var RECORD_FORM_RATIO_SUFFIX_ = '倍';
var RECORD_FORM_PROGRESS_SUFFIX_ = '%';
var RECORD_FORM_PREVIOUS_PREFIX_ = '前回 ';
var RECORD_FORM_PREVIOUS_NONE_ = '記録なし';
var RECORD_FORM_PREVIOUS_STATE_JOINER_ = ' ／ ';
var RECORD_FORM_PREVIOUS_MAX_STATE_CHARS_ = 30;
var RECORD_FORM_PREVIOUS_UNKNOWN_SENDER_ = '不明';
var RECORD_FORM_USER_ID_PATTERN_ = /^U[0-9a-f]{32}$/;
// T32 §0.6 除草の依頼
var RECORD_FORM_REQUEST_LABEL_SUFFIX_ = ' の除草の依頼';
var RECORD_FORM_REQUEST_JOINER_ = '・';
// T33 §0.5 依頼した人・依頼先
var RECORD_FORM_MAX_PERSON_NAME_ = 30;
var RECORD_FORM_REQUEST_ARROW_ = '→';
var RECORD_FORM_REQUEST_FROM_TAIL_ = 'より';
var RECORD_FORM_REQUESTEE_HEADER_ = '依頼先';
/** T54 §0.3〜0.4 人の名前のボタンの上限・場所マスタの B 列の区切り（MapPage.js の MAP_PAGE_ASSIGNEE_SEPARATOR_ と同じ）。 */
var RECORD_FORM_PERSON_MAX_OPTIONS_ = 40;
var RECORD_FORM_PERSON_SEPARATOR_ = /[\s,，、]+/;
// T34 §0.3 地図の URL（Handler.js の HANDLER_MAP_URL_PATTERN_ と同じ値）
var RECORD_FORM_MAP_URL_PATTERN_ = /^https:\/\/[^\s?#]+$/;
var RECORD_FORM_MAP_KEY_PARAM_ = '?key=';

// 応答の文言
var RECORD_FORM_MSG_INVALID_REQUEST_ = '画面を開き直してください';
var RECORD_FORM_MSG_INVALID_METHOD_ = '手段が手段マスタにありません。画面を開き直してください';
var RECORD_FORM_MSG_INVALID_LOCATIONS_ = '選んだ場所が場所マスタにありません。画面を開き直してください';
var RECORD_FORM_MSG_DENIED_ = 'LINE の確認ができませんでした。画面を閉じて開き直してください';
var RECORD_FORM_MSG_FORBIDDEN_ = 'この画面は通知グループのメンバーだけが使えます';
var RECORD_FORM_MSG_NOT_CONFIGURED_ = '記録画面の設定がまだです（管理者に連絡してください）';
var RECORD_FORM_MSG_ERROR_ = 'うまくいきませんでした。時間をおいてもう一度お試しください';
var RECORD_FORM_MSG_RECORDED_PREFIX_ = '記録しました：';
var RECORD_FORM_MSG_DUPLICATED_PREFIX_ = '10分以内に同じ記録があるため記録しませんでした：';
var RECORD_FORM_MSG_REJECTED_PREFIX_ = '場所マスタにないため記録しませんでした：';
var RECORD_FORM_MSG_CANCELLED_PREFIX_ = '取り消しました：';
var RECORD_FORM_MSG_STALE_NOT_FOUND_ = '記録が見つかりませんでした。画面を開き直してください';
var RECORD_FORM_MSG_STALE_ALREADY_ = 'この記録はすでに取り消されています';
var RECORD_FORM_MSG_STALE_EXPIRED_ = '24時間を過ぎたため取り消せません（管理者に連絡してください）';
var RECORD_FORM_MSG_NOT_READY_ = '取り消しの設定がまだです（管理者に連絡してください）';
var RECORD_FORM_MSG_INVALID_STATES_ = '選んだ除草前の状態が状態マスタにありません。画面を開き直してください';
var RECORD_FORM_MSG_INVALID_DETAILS_ = '記録画面の設定が変わりました。画面を開き直してください';
var RECORD_FORM_MSG_INVALID_DRUG_ = '選んだ薬剤が薬剤マスタにありません。画面を開き直してください';
var RECORD_FORM_MSG_INVALID_PART_ = '選んだ部位が部位マスタにありません。画面を開き直してください';
var RECORD_FORM_MSG_REQUESTED_PREFIX_ = '除草を依頼しました：';
var RECORD_FORM_MSG_REQUEST_ALREADY_PREFIX_ = 'すでに依頼中のため依頼しませんでした：';
var RECORD_FORM_MSG_REQUEST_REJECTED_PREFIX_ = '場所マスタにないため依頼しませんでした：';
var RECORD_FORM_MSG_REQUEST_STALE_NOT_FOUND_ = '依頼が見つかりませんでした。画面を開き直してください';
var RECORD_FORM_MSG_REQUEST_STALE_ALREADY_ = 'この依頼はすでに取り消されています';
var RECORD_FORM_MSG_NOT_READY_REQUEST_ = '依頼の設定がまだです（管理者に連絡してください）';

// ログの文言
var RECORD_FORM_LOG_NO_CHANNEL_ID_ = '記録画面：LIFF_CHANNEL_ID が未設定です';
var RECORD_FORM_LOG_DENIED_ = '記録画面：ID トークンを確認できませんでした';
var RECORD_FORM_LOG_NO_GROUP_ID_ = '記録画面：通知グループID が未設定です';
var RECORD_FORM_LOG_FORBIDDEN_ = '記録画面：通知グループのメンバーではありません';
var RECORD_FORM_LOG_ERROR_PREFIX_ = '記録画面の処理に失敗しました: ';
var RECORD_FORM_LOG_VERIFY_ERROR_ = 'ID トークンの確認の通信に失敗しました';
var RECORD_FORM_LOG_MEMBER_ERROR_ = 'グループのメンバーの確認の通信に失敗しました';
var RECORD_FORM_LOG_NOT_READY_ = '記録画面：「記録」シートに見出し「取消」「ユーザーID」がありません';
var RECORD_FORM_LOG_CANCEL_RESULT_ = '取り消しの結果が不正です';
var RECORD_FORM_LOG_NOT_READY_REQUEST_ =
  '記録画面：「依頼」シートがないか、見出し（依頼日時・依頼した人・場所コード・ユーザーID・取消）がそろっていません';
var RECORD_FORM_LOG_REQUEST_RESULT_ = '依頼の結果が不正です';
/** T48 §0.4・§0.5 名前の登録（「メンバー」シートは管理者が手で作る。プログラムは作らない） */
var RECORD_FORM_MEMBER_SUFFIXES_ = ['さん', '様', 'さま'];
var RECORD_FORM_MEMBER_MSG_INVALID_ = '選んだ名前が場所マスタにありません。画面を開き直してください';
var RECORD_FORM_MEMBER_MSG_SAVED_PREFIX_ = '名前を登録しました：';
var RECORD_FORM_MEMBER_MSG_TAKEN_ = 'その名前はほかの人が登録しています（管理者に連絡してください）';
var RECORD_FORM_MEMBER_MSG_NOT_READY_ = '名前の登録の設定がまだです（管理者に連絡してください）';
var RECORD_FORM_MEMBER_LOG_NOT_READY_ = '記録画面：「メンバー」シートの見出しがそろっていません';
var RECORD_FORM_MEMBER_LOG_RESULT_ = '名前の登録の結果が不正です';
/** T48 §0.6・§0.7 依頼の後の個別の知らせ */
var RECORD_FORM_PUSH_TEXT_PREFIX_ = '【依頼】除草の依頼が届きました：';
var RECORD_FORM_PUSH_MAX_PLACES_ = 30;
var RECORD_FORM_PUSH_LOG_FAILED_ = '記録画面：依頼の知らせを送れませんでした';
var RECORD_FORM_PUSH_LINE_QUOTA_ = '今月の送信枠が少ないため、依頼先への Bot からの知らせは送っていません';
var RECORD_FORM_PUSH_LINE_FAILED_ = '依頼先への Bot からの知らせを送れませんでした（Bot を友だち追加していないなど）';
/** T57 §0.4・§0.7 場所ごとのメモの上限・結果の行の先頭・使えない文字（app.js の MEMO_MAX_LENGTH・MEMO_LINE_PREFIX と同じ値） */
var RECORD_FORM_MEMO_MAX_ = 30;
var RECORD_FORM_MEMO_LINE_PREFIX_ = 'メモ：';
var RECORD_FORM_MEMO_CONTROL_PATTERN_ = /[\u0000-\u001F\u007F]/;

/** Node では require、GAS では共有グローバルから各ファイルの関数を得る。 */
function recordFormLib_() {
  if (typeof module !== 'undefined' && typeof require === 'function') {
    return {
      normalizeText: require('./Parser').normalizeText,
      formatJst: require('./Handler').formatJst,
      extractRecords: require('./Query').extractRecords,
      parseSettingValues: require('./Alert').parseSettingValues,
      parseRangeNote: require('./Alert').parseRangeNote,
      formatRangeNote: require('./Alert').formatRangeNote,
      computeRequests: require('./Alert').computeRequests,
      parseAssigneeValues: require('./MapPage').parseAssigneeValues,
      alertRequesterName: require('./Alert').computeRequests.requesterName
    };
  }
  return {
    normalizeText: normalizeText_,
    formatJst: formatJst_,
    extractRecords: extractRecords_,
    parseSettingValues: parseSettingValues_,
    parseRangeNote: parseRangeNote_,
    formatRangeNote: formatRangeNote_,
    computeRequests: computeRequests_,
    parseAssigneeValues: parseAssigneeValues_,
    alertRequesterName: alertRequesterName_
  };
}

/** T25 §0.5 要求の range として正しいか（配列・0〜4個・各要素が方角と厳密一致・重複なし）。 */
function recordFormIsRange_(range) {
  if (!Array.isArray(range) || range.length > RECORD_FORM_RANGE_DIRECTIONS_.length) return false;
  for (var i = 0; i < range.length; i++) {
    if (RECORD_FORM_RANGE_DIRECTIONS_.indexOf(range[i]) === -1) return false;
    if (range.indexOf(range[i]) !== i) return false;
  }
  return true;
}

/** T25 §0.5 二重送信の比較に使う範囲の値（全体は ''）。 */
function recordFormRangeKey_(note, lib) {
  return (lib.parseRangeNote(note) || []).join(RECORD_FORM_RANGE_JOINER_);
}

/** T28 §0.5 要求の states として正しいか（配列・0〜20個・各要素が長さ 1〜100 の文字列・同じ文字列が2つない）。 */
function recordFormIsStates_(states) {
  if (!Array.isArray(states) || states.length > RECORD_FORM_MAX_STATES_) return false;
  for (var i = 0; i < states.length; i++) {
    if (!recordFormIsText_(states[i], 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return false;
    if (states.indexOf(states[i]) !== i) return false;
  }
  return true;
}

/**
 * T28 §0.3 状態マスタの値から選択肢を作る（純粋）。文字列だけを trim して空を除き、半角の / を含むもの・
 * 長さが 100 を超えるものを除き、正規化した値が同じものは最初の1つだけ残し、先頭から 20 個まで。
 */
function recordFormStateOptions_(list) {
  var result = [];
  if (!Array.isArray(list)) return result;
  var lib = recordFormLib_();
  var keys = [];
  for (var i = 0; i < list.length && result.length < RECORD_FORM_MAX_STATES_; i++) {
    if (typeof list[i] !== 'string') continue;
    var label = list[i].trim();
    if (label === '' || label.indexOf('/') !== -1 || label.length > RECORD_FORM_MAX_ITEM_LENGTH_) continue;
    var key = lib.normalizeText(label);
    if (keys.indexOf(key) !== -1) continue;
    keys.push(key);
    result.push(label);
  }
  return result;
}

/**
 * T29 §0.5 薬剤マスタ・部位マスタの値から選択肢を作る（純粋）。文字列だけを trim して空を除き、
 * 長さが 100 を超えるものを除き、正規化した値が同じものは最初の1つだけ残し、先頭から 20 個まで。
 */
function recordFormMasterOptions_(list) {
  var result = [];
  if (!Array.isArray(list)) return result;
  var lib = recordFormLib_();
  var keys = [];
  for (var i = 0; i < list.length && result.length < RECORD_FORM_MAX_OPTIONS_; i++) {
    if (typeof list[i] !== 'string') continue;
    var label = list[i].trim();
    if (label === '' || label.length > RECORD_FORM_MAX_ITEM_LENGTH_) continue;
    var key = lib.normalizeText(label);
    if (keys.indexOf(key) !== -1) continue;
    keys.push(key);
    result.push(label);
  }
  return result;
}

/** T29 §0.1 手段が除草剤の手段か（正規化した値が「除草剤」と一致）。 */
function recordFormIsHerbicide_(method, lib) {
  return typeof method === 'string' && lib.normalizeText(method) === lib.normalizeText(RECORD_FORM_HERBICIDE_METHOD_);
}

/** T29 §0.1 手段の一覧のうち、除草剤の手段の最初の1つの表記（純粋）。なければ null。 */
function recordFormHerbicideMethod_(methods) {
  if (!Array.isArray(methods)) return null;
  var lib = recordFormLib_();
  for (var i = 0; i < methods.length; i++) {
    if (recordFormIsHerbicide_(methods[i], lib)) return methods[i];
  }
  return null;
}

/** T29 §0.5 進み具合として正しいか（安全な整数・MIN 以上 MAX 以下・刻みに乗る）。 */
function recordFormIsProgress_(v) {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= RECORD_FORM_PROGRESS_MIN_ &&
    v <= RECORD_FORM_PROGRESS_MAX_ && (v - RECORD_FORM_PROGRESS_MIN_) % RECORD_FORM_PROGRESS_STEP_ === 0;
}

/** T29 §0.5 倍率として正しいか（安全な整数・1〜10000）。 */
function recordFormIsRatio_(v) {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= RECORD_FORM_RATIO_MIN_ && v <= RECORD_FORM_RATIO_MAX_;
}

/**
 * T29 §0.4 前回の記録の1行の文（純粋）。label：場所の表記。item：null（記録なし）か
 * { receivedAt: 'yyyy-MM-dd HH:mm:ss', sender, method, drug, ratio, part, state }。nowMs：今（年の判定に使う）。
 */
function recordFormPreviousText_(label, item, nowMs) {
  var head = RECORD_FORM_PREVIOUS_PREFIX_ + label + '：';
  if (!item || typeof item !== 'object') return head + RECORD_FORM_PREVIOUS_NONE_;
  var lib = recordFormLib_();
  var at = String(item.receivedAt);
  var y = at.slice(0, 4);
  var date = Number(at.slice(5, 7)) + '/' + Number(at.slice(8, 10));
  if (y !== lib.formatJst(nowMs).slice(0, 4)) date = y + '/' + date;
  var sender = recordFormCell_(item.sender);
  if (sender === '' || RECORD_FORM_USER_ID_PATTERN_.test(sender)) sender = RECORD_FORM_PREVIOUS_UNKNOWN_SENDER_;
  var methodPart = recordFormCell_(item.method);
  var drug = recordFormCell_(item.drug);
  var ratio = recordFormCell_(item.ratio);
  if (drug !== '') methodPart += '（' + drug + (ratio !== '' ? ' ' + ratio + RECORD_FORM_RATIO_SUFFIX_ : '') + '）';
  var text = head + date + ' ' + sender + ' ' + methodPart;
  var part = recordFormCell_(item.part);
  if (part !== '') text += ' ' + part;
  var state = recordFormCell_(item.state);
  if (state !== '') {
    var chars = Array.from(state);
    if (chars.length > RECORD_FORM_PREVIOUS_MAX_STATE_CHARS_) {
      state = chars.slice(0, RECORD_FORM_PREVIOUS_MAX_STATE_CHARS_).join('') + '…';
    }
    text += RECORD_FORM_PREVIOUS_STATE_JOINER_ + state;
  }
  return text;
}

/**
 * T29 §0.4 FORM の前回の記録の一覧（純粋）。groups の表示順の全部の場所について { location, text }。
 * values：並べ替えた「記録」シートの値、details：行ごとの [状態, 薬剤, 倍率, 部位]。取り消し済みは extractRecords が除く。
 */
function recordFormPreviousList_(groups, values, details, nowMs) {
  var lib = recordFormLib_();
  var records = lib.extractRecords(values);
  var latest = {};
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var cur = Object.prototype.hasOwnProperty.call(latest, r.locationCode) ? latest[r.locationCode] : null;
    if (cur === null || r.receivedAt > cur.receivedAt || (r.receivedAt === cur.receivedAt && r.rowIndex > cur.rowIndex)) {
      latest[r.locationCode] = r;
    }
  }
  var result = [];
  for (var g = 0; g < groups.length; g++) {
    for (var k = 0; k < groups[g].locations.length; k++) {
      var label = groups[g].locations[k];
      var code = lib.normalizeText(label);
      var rec = Object.prototype.hasOwnProperty.call(latest, code) ? latest[code] : null;
      var item = null;
      if (rec !== null) {
        var d = Array.isArray(details) && Array.isArray(details[rec.rowIndex]) ? details[rec.rowIndex] : [];
        item = { receivedAt: rec.receivedAt, sender: rec.sender, method: rec.method, drug: d[1], ratio: d[2], part: d[3], state: d[0] };
      }
      result.push({ location: label, text: recordFormPreviousText_(label, item, nowMs) });
    }
  }
  return result;
}

/** 長さが min 以上 max 以下の文字列か。 */
function recordFormIsText_(v, min, max) {
  return typeof v === 'string' && v.length >= min && v.length <= max;
}

/** 要求の locations として正しいか（配列・1〜200個・各要素が長さ 1〜100 の文字列・同じ文字列が2つない）。 */
function recordFormIsLocations_(locations) {
  if (!Array.isArray(locations) || locations.length < 1 || locations.length > RECORD_FORM_MAX_LOCATIONS_) return false;
  for (var i = 0; i < locations.length; i++) {
    if (!recordFormIsText_(locations[i], 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return false;
    if (locations.indexOf(locations[i]) !== i) return false;
  }
  return true;
}

/**
 * T33 §0.5 要求の requester・requestee として正しいか（文字列・長さ 1〜100・制御文字なし・
 * 前後の空白を除いた長さが 1〜30）。
 */
function recordFormIsPersonName_(v) {
  if (!recordFormIsText_(v, 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return false;
  if (/[\u0000-\u001F\u007F]/.test(v)) return false;
  var t = v.trim();
  return t.length >= 1 && t.length <= RECORD_FORM_MAX_PERSON_NAME_;
}

/**
 * T34 §0.3 地図の URL（純粋）。mapUrl が https:// の形で mapKey が空でない文字列のときだけ
 * mapUrl + '?key=' + encodeURIComponent(mapKey)（Handler.js の buildMapLinkText_ と同じ規則。加工しない）。それ以外は null。
 */
function recordFormMapUrl_(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return null;
  var url = settings.mapUrl;
  var key = settings.mapKey;
  if (typeof url !== 'string' || !RECORD_FORM_MAP_URL_PATTERN_.test(url)) return null;
  if (typeof key !== 'string' || key === '') return null;
  return url + RECORD_FORM_MAP_KEY_PARAM_ + encodeURIComponent(key);
}

/**
 * T74 mapUrl の応答（確かめが済んだ後）。地図の鍵（スクリプト プロパティ）から作った URL がそろっていれば
 * { result: 'ok', name, mapUrl }、そろっていなければ { result: 'ok', name }（form の map: true と同じ規則。画面は「地図の準備ができていません」）。
 * name は地図の「現場の声」のボタンに付ける名前（form の name と同じ決め方。「メンバー」シートは読まない）。
 */
function recordFormMapOnly_(name, deps) {
  var res = { result: 'ok', name: name };
  if (typeof deps.getMapSettings === 'function') {
    var mapUrl = recordFormMapUrl_(deps.getMapSettings());
    if (mapUrl !== null) res.mapUrl = mapUrl;
  }
  return res;
}

/** §0.4 手順 1 要求の形を確かめる。正しければ要求のオブジェクト、そうでなければ null。 */
function recordFormParseRequest_(e) {
  if (!e || !e.postData) return null;
  var contents = e.postData.contents;
  if (!recordFormIsText_(contents, 1, RECORD_FORM_MAX_CONTENTS_LENGTH_)) return null;
  var req;
  try {
    req = JSON.parse(contents);
  } catch (parseError) {
    return null;
  }
  if (!req || typeof req !== 'object' || Array.isArray(req)) return null;
  if (req.action !== 'form' && req.action !== 'record' && req.action !== 'mine' && req.action !== 'cancel' &&
      req.action !== 'request' && req.action !== 'requestMine' && req.action !== 'requestCancel' &&
      req.action !== 'member' && req.action !== 'mapUrl') return null;
  if (!recordFormIsText_(req.idToken, 1, RECORD_FORM_MAX_ID_TOKEN_LENGTH_)) return null;
  // T34 §0.3 form の地図の URL の印（任意のキー。true だけ。ほかのアクションでは見ない）
  if (req.action === 'form' && req.map !== undefined && req.map !== true) return null;
  if (req.action === 'cancel' || req.action === 'requestCancel') {
    if (typeof req.row !== 'number' || !Number.isSafeInteger(req.row) || req.row < 2) return null;
    if (typeof req.receivedAt !== 'string' || !RECORD_FORM_RECEIVED_AT_PATTERN_.test(req.receivedAt)) return null;
    if (!recordFormIsText_(req.locationCode, 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return null;
  }
  // T32 §0.6 request の locations は record と同じ検査（ほかのキーは見ない）
  if ((req.action === 'record' || req.action === 'request') && !recordFormIsLocations_(req.locations)) return null;
  // T33 §0.5 request の依頼した人・依頼先（任意のキー。ほかのアクションでは見ない）
  if (req.action === 'request') {
    if (req.requester !== undefined && !recordFormIsPersonName_(req.requester)) return null;
    if (req.requestee !== undefined && !recordFormIsPersonName_(req.requestee)) return null;
  }
  // T48 §0.4 member の名前（必須。ほかのキーは見ない）
  if (req.action === 'member' && !recordFormIsPersonName_(req.name)) return null;
  if (req.action === 'record') {
    if (!recordFormIsText_(req.method, 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return null;
    if (req.range !== undefined && !recordFormIsRange_(req.range)) return null;
    if (req.states !== undefined && !recordFormIsStates_(req.states)) return null;
    // T29 §0.5 薬剤・倍率（両方あるか両方ないか）・部位・進み具合・前回の記録
    if (req.drug !== undefined && !recordFormIsText_(req.drug, 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return null;
    if (req.ratio !== undefined && !recordFormIsRatio_(req.ratio)) return null;
    if ((req.drug === undefined) !== (req.ratio === undefined)) return null;
    if (req.part !== undefined && !recordFormIsText_(req.part, 1, RECORD_FORM_MAX_ITEM_LENGTH_)) return null;
    if (req.progress !== undefined && !recordFormIsProgress_(req.progress)) return null;
    if (req.previous !== undefined && req.previous !== true) return null;
    // T57 §0.5 場所ごとのメモ（任意のキー。ほかのアクションでは見ない）
    if (req.memos !== undefined && !recordFormIsMemos_(req.memos, req.locations)) return null;
  }
  return req;
}

/**
 * T57 §0.5 要求の memos として正しいか（純粋。引数を変えない・例外を投げない）。
 * 長さ 1〜locations.length の配列で、各要素が { location: locations にある重ならない表記, text: 1〜30 文字・制御文字なし・前後に空白なし }。
 */
function recordFormIsMemos_(memos, locations) {
  if (!Array.isArray(memos) || !Array.isArray(locations)) return false;
  if (memos.length < 1 || memos.length > locations.length) return false;
  var seen = [];
  for (var i = 0; i < memos.length; i++) {
    var m = memos[i];
    if (m === null || typeof m !== 'object' || Array.isArray(m)) return false;
    var loc = m.location;
    if (typeof loc !== 'string' || locations.indexOf(loc) === -1 || seen.indexOf(loc) !== -1) return false;
    seen.push(loc);
    if (!recordFormMemoIsText_(m.text)) return false;
  }
  return true;
}

/** T57 §0.4 1つのメモの字として正しいか（文字列・1〜30 文字・制御文字なし・前後に空白なし）。 */
function recordFormMemoIsText_(text) {
  if (!recordFormIsText_(text, 1, RECORD_FORM_MEMO_MAX_)) return false;
  if (RECORD_FORM_MEMO_CONTROL_PATTERN_.test(text)) return false;
  return text === text.trim();
}

/** T57 §0.7 memos（確かめ済み）から location が label の要素の text。なければ ''。 */
function recordFormMemoOf_(memos, label) {
  if (!Array.isArray(memos)) return '';
  for (var i = 0; i < memos.length; i++) {
    if (memos[i].location === label) return memos[i].text;
  }
  return '';
}

/** 配列の文字列を trim し、空を除き、正規化した値が同じものは最初の1つだけ残す。 */
function recordFormUniqueList_(list, lib) {
  var items = [];
  var keys = [];
  if (!Array.isArray(list)) return items;
  for (var i = 0; i < list.length; i++) {
    if (typeof list[i] !== 'string') continue;
    var label = list[i].trim();
    if (label === '') continue;
    var key = lib.normalizeText(label);
    if (keys.indexOf(key) !== -1) continue;
    keys.push(key);
    items.push({ label: label, key: key });
  }
  return items;
}

/** §0.5 場所の区切り（グループ）と手段の一覧を作る（純粋）。 */
function buildRecordFormData_(masters) {
  var lib = recordFormLib_();
  var m = masters && typeof masters === 'object' ? masters : {};
  var locations = recordFormUniqueList_(m.locations, lib);
  var methods = recordFormUniqueList_(m.methods, lib);
  var groups = [];
  var others = [];
  for (var i = 0; i < locations.length; i++) {
    var letter = /[A-Z]/.exec(locations[i].key);
    if (!letter) {
      others.push(locations[i].label);
      continue;
    }
    var group = null;
    for (var j = 0; j < groups.length; j++) {
      if (groups[j].label === letter[0]) group = groups[j];
    }
    if (group === null) {
      group = { label: letter[0], locations: [] };
      groups.push(group);
    }
    group.locations.push(locations[i].label);
  }
  if (others.length > 0) groups.push({ label: RECORD_FORM_OTHER_LABEL_, locations: others });
  var methodLabels = [];
  for (var k = 0; k < methods.length; k++) methodLabels.push(methods[k].label);
  return { groups: groups, methods: methodLabels };
}

/**
 * §0.6 5 二重送信の防止（純粋）。values（従来の並びの「記録」シートの値）に、10分以内の
 * 同じ送信者・場所・手段・範囲（T25 §0.5）・部位（T29 §0.5。parts は values と同じ長さの部位の列の値）の記録がない
 * rows の添字（昇順）を返す。parts が配列でなければ既存の記録の部位はすべて '' とみなす。
 */
function recordFormSelectNew_(rows, values, nowMs, parts) {
  var lib = recordFormLib_();
  var records = lib.extractRecords(values);
  var since = lib.formatJst(nowMs - RECORD_FORM_DUPLICATE_WINDOW_MS_);
  var result = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var sender = String(row[1]).trim();
    var code = lib.normalizeText(row[2]);
    var method = lib.normalizeText(row[3]);
    var rangeKey = recordFormRangeKey_(row[5], lib);
    var part = row.length >= 11 ? lib.normalizeText(row[10]) : '';
    var duplicated = false;
    for (var j = 0; j < records.length; j++) {
      var r = records[j];
      var oldPart = Array.isArray(parts) ? lib.normalizeText(recordFormCell_(parts[r.rowIndex])) : '';
      if (r.receivedAt >= since && r.sender.trim() === sender && r.locationCode === code &&
          lib.normalizeText(r.method) === method && recordFormRangeKey_(r.note, lib) === rangeKey && oldPart === part) {
        duplicated = true;
        break;
      }
    }
    if (!duplicated) result.push(i);
  }
  return result;
}

/** 例外をログ用の文字列にする（メッセージだけ）。 */
function recordFormErrorMessage_(err) {
  if (err && typeof err.message === 'string') return err.message;
  return String(err);
}

function recordFormInvalidRequest_() {
  return { result: 'invalid', message: RECORD_FORM_MSG_INVALID_REQUEST_ };
}

function recordFormError_() {
  return { result: 'error', message: RECORD_FORM_MSG_ERROR_ };
}

/**
 * T29 §0.5 record の 3. 薬剤 → 部位 → 進み具合の順に、準備（ex：readFormExtras_(false) の戻り値）と選択肢を確かめる。
 * 通れば null、だめなら応答の文言。
 */
function recordFormCheckDetails_(req, ex, lib) {
  if (!ex || typeof ex !== 'object') return RECORD_FORM_MSG_INVALID_DETAILS_;
  var columns = ex.columns || {};
  if (req.drug !== undefined) {
    if (!recordFormIsHerbicide_(req.method, lib) || columns.drug === -1 || columns.ratio === -1) {
      return RECORD_FORM_MSG_INVALID_DETAILS_;
    }
    if (recordFormMasterOptions_(ex.drugs).indexOf(req.drug) === -1) return RECORD_FORM_MSG_INVALID_DRUG_;
  }
  if (req.part !== undefined) {
    if (columns.part === -1) return RECORD_FORM_MSG_INVALID_DETAILS_;
    if (recordFormMasterOptions_(ex.parts).indexOf(req.part) === -1) return RECORD_FORM_MSG_INVALID_PART_;
  }
  if (req.progress !== undefined && columns.progress === -1) return RECORD_FORM_MSG_INVALID_DETAILS_;
  // T57 §0.5 場所ごとのメモは「記録」シートに見出し「メモ」の列があるときだけ受ける
  if (req.memos !== undefined && !(Number.isInteger(columns.memo) && columns.memo >= 0)) return RECORD_FORM_MSG_INVALID_DETAILS_;
  return null;
}

/** T29 §0.5 FORM の応答に詳しい項目（drugMethod・drugs・parts・progress・memo（T57）・previous）を付ける。 */
function recordFormAddExtras_(res, form, ex, nowMs) {
  var columns = ex.columns || {};
  var drugOptions = recordFormMasterOptions_(ex.drugs);
  var drugMethod = recordFormHerbicideMethod_(form.methods);
  if (drugOptions.length > 0 && columns.drug !== -1 && columns.ratio !== -1 && drugMethod !== null) {
    res.drugMethod = drugMethod;
    res.drugs = drugOptions;
  }
  var partOptions = recordFormMasterOptions_(ex.parts);
  if (partOptions.length > 0 && columns.part !== -1) res.parts = partOptions;
  if (columns.progress !== -1) {
    res.progress = { min: RECORD_FORM_PROGRESS_MIN_, max: RECORD_FORM_PROGRESS_MAX_, step: RECORD_FORM_PROGRESS_STEP_ };
  }
  // T57 §0.5 「記録」シートに見出し「メモ」の列があるときだけ memo: true
  if (Number.isInteger(columns.memo) && columns.memo >= 0) res.memo = true;
  res.previous = recordFormPreviousList_(form.groups, ex.values, ex.details, nowMs);
  return res;
}

/** §0.6 記録。 */
function recordFormRecord_(req, form, name, userId, nowMs, deps, lib) {
  if (form.methods.indexOf(req.method) === -1) {
    return { result: 'invalid', message: RECORD_FORM_MSG_INVALID_METHOD_ };
  }
  // T28 §0.5 選んだ状態は状態マスタの選択肢と完全一致で比べ、状態マスタの順に並べ直す
  var selected = [];
  if (Array.isArray(req.states) && req.states.length > 0) {
    var options = recordFormStateOptions_(deps.getStateOptions());
    for (var s = 0; s < req.states.length; s++) {
      if (options.indexOf(req.states[s]) === -1) {
        return { result: 'invalid', message: RECORD_FORM_MSG_INVALID_STATES_ };
      }
    }
    selected = options.filter(function (o) { return req.states.indexOf(o) !== -1; });
  }
  var stateText = selected.join(RECORD_FORM_STATE_JOINER_);
  // T29 §0.5 薬剤・部位・進み具合は、どれかがあるときだけ準備（マスタ・見出し）を読んで確かめる
  var hasDrug = req.drug !== undefined;
  var hasPart = req.part !== undefined;
  var hasProgress = req.progress !== undefined;
  // T57 §0.5 場所ごとのメモも詳しい項目として準備（見出し「メモ」）を確かめる
  var hasMemos = req.memos !== undefined;
  var hasDetails = hasDrug || hasPart || hasProgress || hasMemos;
  if (hasDetails) {
    var detailError = recordFormCheckDetails_(req, deps.getFormExtras(false), lib);
    if (detailError !== null) return { result: 'invalid', message: detailError };
  }
  var all = [];
  for (var g = 0; g < form.groups.length; g++) all = all.concat(form.groups[g].locations);
  var valid = [];
  var rejected = [];
  for (var i = 0; i < req.locations.length; i++) {
    if (all.indexOf(req.locations[i]) !== -1) valid.push(req.locations[i]);
    else rejected.push(req.locations[i]);
  }
  if (valid.length === 0) {
    return { result: 'invalid', rejected: rejected, message: RECORD_FORM_MSG_INVALID_LOCATIONS_ };
  }
  var receivedAt = lib.formatJst(nowMs);
  var methodN = lib.normalizeText(req.method);
  var codes = [];
  for (var c = 0; c < valid.length; c++) codes.push(lib.normalizeText(valid[c]));
  // T25 §0.5 範囲：東・西・南・北の順に並べ、補足の列に「範囲:東・南」の形で書く（全体は空）
  var note = lib.formatRangeNote(req.range);
  var dirs = lib.parseRangeNote(note) || [];
  var origin = RECORD_FORM_ORIGIN_PREFIX_ + codes.join(' ') + (note !== '' ? ' ' + note : '') + ' ' + methodN;
  var rows = [];
  // T27 §0.6 添字 6 に userId（シートに書くかどうかは SheetRepo が見出しで決める）
  // T28 §0.5 状態を選んだときだけ添字 7 に状態の文（シートに書くかどうかは SheetRepo が見出しで決める）
  for (var k = 0; k < codes.length; k++) {
    var row = [receivedAt, name, codes[k], methodN, origin, note, userId];
    if (selected.length > 0 || hasDetails) row.push(stateText);
    // T29 §0.5 新項目があるときは12要素（薬剤・倍率・部位・進み具合。シートに書くかどうかは SheetRepo が見出しで決める）
    if (hasDetails) {
      row.push(hasDrug ? req.drug : '', hasDrug ? req.ratio : '', hasPart ? req.part : '', hasProgress ? req.progress : '');
    }
    // T57 §0.7 メモがあるときは13要素（添字 12 にその場所のメモ。なければ ''）
    if (hasMemos) row.push(recordFormMemoOf_(req.memos, valid[k]));
    rows.push(row);
  }
  var indexes = deps.appendRecordRows(rows, function (values, parts) {
    return recordFormSelectNew_(rows, values, nowMs, parts);
  });
  var recorded = [];
  var duplicated = [];
  for (var n = 0; n < codes.length; n++) {
    if (indexes.indexOf(n) !== -1) recorded.push(codes[n]);
    else duplicated.push(codes[n]);
  }
  var label = function (code) {
    return dirs.length > 0 ? code + '（' + dirs.join(RECORD_FORM_RANGE_JOINER_) + '）' : code;
  };
  var lines = [];
  if (recorded.length > 0) lines.push(RECORD_FORM_MSG_RECORDED_PREFIX_ + recorded.map(label).join('・') + ' ' + methodN);
  if (recorded.length > 0 && hasPart) lines.push(RECORD_FORM_PART_LINE_PREFIX_ + req.part);
  if (recorded.length > 0 && hasDrug) {
    lines.push(RECORD_FORM_DRUG_LINE_PREFIX_ + req.drug + ' ' + req.ratio + RECORD_FORM_RATIO_SUFFIX_);
  }
  if (recorded.length > 0 && hasProgress) {
    lines.push(RECORD_FORM_PROGRESS_LINE_PREFIX_ + req.progress + RECORD_FORM_PROGRESS_SUFFIX_);
  }
  if (recorded.length > 0 && selected.length > 0) lines.push(RECORD_FORM_STATE_LINE_PREFIX_ + stateText);
  // T57 §0.7 記録した場所（recorded の順）のうちメモのある場所ごとに1行（場所コードで出す）
  var memoList = [];
  if (hasMemos) {
    for (var q = 0; q < codes.length; q++) {
      if (indexes.indexOf(q) === -1) continue;
      var memoText = recordFormMemoOf_(req.memos, valid[q]);
      if (memoText === '') continue;
      memoList.push({ location: codes[q], text: memoText });
      lines.push(RECORD_FORM_MEMO_LINE_PREFIX_ + codes[q] + ' ' + memoText);
    }
  }
  if (duplicated.length > 0) lines.push(RECORD_FORM_MSG_DUPLICATED_PREFIX_ + duplicated.map(label).join('・'));
  if (rejected.length > 0) lines.push(RECORD_FORM_MSG_REJECTED_PREFIX_ + rejected.join('・'));
  var res = { result: 'ok', method: methodN };
  if (dirs.length > 0) res.range = dirs.slice();
  if (hasPart) res.part = req.part;
  if (hasDrug) {
    res.drug = req.drug;
    res.ratio = req.ratio;
  }
  if (hasProgress) res.progress = req.progress;
  if (selected.length > 0) res.states = selected.slice();
  // T57 §0.7 メモを受けて記録した場所が1つ以上のときだけ memos（メモのある場所だけ。0件でも空の配列）
  if (hasMemos && recorded.length > 0) res.memos = memoList;
  // T29 §0.4 記録した直後の前回の記録（今書いた行から作る。シートを読み直さない。表記は要求の表記）
  if (req.previous === true) {
    res.previous = [];
    for (var p = 0; p < codes.length; p++) {
      if (indexes.indexOf(p) === -1) continue;
      res.previous.push({
        location: valid[p],
        text: recordFormPreviousText_(valid[p], {
          receivedAt: receivedAt, sender: name, method: methodN, drug: hasDrug ? req.drug : '',
          ratio: hasDrug ? req.ratio : '', part: hasPart ? req.part : '', state: stateText
        }, nowMs)
      });
    }
  }
  res.recorded = recorded;
  res.duplicated = duplicated;
  res.rejected = rejected;
  res.message = lines.join('\n');
  return res;
}

/** §0.4 手順 2〜8。 */
function recordFormSteps_(req, deps, lib) {
  var channelId = deps.getChannelId();
  if (typeof channelId !== 'string' || !RECORD_FORM_CHANNEL_ID_PATTERN_.test(channelId)) {
    console.warn(RECORD_FORM_LOG_NO_CHANNEL_ID_);
    return { result: 'not_configured', message: RECORD_FORM_MSG_NOT_CONFIGURED_ };
  }
  var nowMs = deps.now();
  var v = deps.verifyIdToken(req.idToken, channelId, nowMs);
  if (!v || v.ok !== true) {
    if (v && v.reason === 'invalid') {
      console.warn(RECORD_FORM_LOG_DENIED_);
      return { result: 'denied', message: RECORD_FORM_MSG_DENIED_ };
    }
    console.error(RECORD_FORM_LOG_ERROR_PREFIX_ + RECORD_FORM_LOG_VERIFY_ERROR_);
    return recordFormError_();
  }
  var settings = lib.parseSettingValues(deps.getSettingValues());
  if (settings.notifyGroupId === null) {
    console.warn(RECORD_FORM_LOG_NO_GROUP_ID_);
    return { result: 'not_configured', message: RECORD_FORM_MSG_NOT_CONFIGURED_ };
  }
  var m = deps.getGroupMember(settings.notifyGroupId, v.userId);
  if (!m || m.ok !== true) {
    console.error(RECORD_FORM_LOG_ERROR_PREFIX_ + RECORD_FORM_LOG_MEMBER_ERROR_);
    return recordFormError_();
  }
  if (m.member !== true) {
    console.warn(RECORD_FORM_LOG_FORBIDDEN_);
    return { result: 'forbidden', message: RECORD_FORM_MSG_FORBIDDEN_ };
  }
  var name;
  if (typeof m.displayName === 'string' && m.displayName.trim() !== '') name = m.displayName;
  else if (typeof v.name === 'string' && v.name.trim() !== '') name = v.name;
  else name = v.userId;
  // T74 mapUrl：地図の URL だけを返す（確かめの手順は form と同じ。ここから先のシート・Supabase は読まない）
  if (req.action === 'mapUrl') return recordFormMapOnly_(name, deps);
  // T56 §0.3・§0.4 「メンバー」シートは1回の受付で最大1回だけ読む（写しの getMemberValues が値・例外を覚える）
  deps = recordFormWhoDeps_(deps);
  if (req.action === 'record' || req.action === 'request' || req.action === 'cancel' || req.action === 'requestCancel') {
    name = recordFormWhoName_(deps, v.userId, name);
  }
  if (req.action === 'mine') return recordFormMine_(v.userId, nowMs, deps);
  if (req.action === 'cancel') return recordFormCancel_(req, v.userId, name, nowMs, deps, lib);
  if (req.action === 'requestMine') return recordFormRequestMine_(v.userId, deps, lib);
  if (req.action === 'requestCancel') return recordFormRequestCancel_(req, v.userId, name, nowMs, deps, lib);
  var masters = deps.getMasters();
  if (req.action === 'member') return recordFormMember_(req, masters, v.userId, nowMs, deps, lib);
  var form = buildRecordFormData_(masters);
  if (req.action === 'form') {
    var res = { result: 'ok', name: name, groups: form.groups, methods: form.methods };
    // T28 §0.5 選択肢が1つ以上のときだけ states を付ける（0個なら BASE28 と同じ形）
    var states = recordFormStateOptions_(deps.getStateOptions());
    if (states.length > 0) res.states = states;
    // T29 §0.5 準備（薬剤マスタか部位マスタ）がなければ BASE29 と同じ応答
    var ex = deps.getFormExtras(true);
    if (ex !== null && ex !== undefined) res = recordFormAddExtras_(res, form, ex, nowMs);
    // T32 §0.6 「依頼」シートの準備ができていれば末尾に request: true（なければ BASE32 と同じ応答）
    var requestValues = recordFormGetRequestValues_(deps);
    if (requestValues !== null) {
      res.request = true;
      // T33 §0.5 「依頼」シートに見出し 依頼先 があるときだけ末尾に requestees（なければ BASE33 と同じ応答）
      if (Array.isArray(requestValues[0]) && requestValues[0][9] === RECORD_FORM_REQUESTEE_HEADER_) {
        res.requestees = recordFormRequestees_(deps, masters, lib);
      }
    }
    // T34 §0.3 map: true のときだけ地図の設定を読み、そろっていれば末尾に mapUrl（なければ BASE34 と同じ応答）
    if (req.map === true && typeof deps.getMapSettings === 'function') {
      var mapUrl = recordFormMapUrl_(deps.getMapSettings());
      if (mapUrl !== null) res.mapUrl = mapUrl;
    }
    // T48 §0.3 requestees があり「メンバー」シートの準備ができているときだけ末尾に memberName
    if (res.requestees !== undefined && typeof deps.getMemberValues === 'function') {
      var memberValues = deps.getMemberValues();
      if (memberValues !== null && memberValues !== undefined) {
        res.memberName = recordFormMemberNameOf_(memberValues, v.userId);
        // T56 §0.4 「依頼した人」の初めの値も登録名にする（使える名前がなければ今の name のまま。キーの位置は変えない）
        var whoName = recordFormWhoNameOf_(memberValues, v.userId);
        if (whoName !== '') res.name = whoName;
      }
    }
    return res;
  }
  if (req.action === 'request') return recordFormRequest_(req, form, name, v.userId, nowMs, deps, lib);
  return recordFormRecord_(req, form, name, v.userId, nowMs, deps, lib);
}

/** T27 §0.6 取り消しの設定ができているか（並べ替えた値の見出し行の添字 7・8 が「取消」「ユーザーID」）。 */
function recordFormCancelReady_(values) {
  return Array.isArray(values) && Array.isArray(values[0]) &&
    values[0][7] === RECORD_FORM_CANCEL_HEADER_ && values[0][8] === RECORD_FORM_USER_ID_HEADER_;
}

/** セルの前処理：文字列化 → 先頭の ' を1文字だけ除く → 前後空白除去。null・undefined は ''。 */
function recordFormCell_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  if (s.charAt(0) === "'") s = s.slice(1);
  return s.trim();
}

/** T27 §0.6 受信日時 'yyyy-MM-dd HH:mm:ss' を「月/日 時:分」にする（月・日・時は先頭の 0 なし、分は2桁）。 */
function recordFormTimeLabel_(receivedAt) {
  var s = String(receivedAt);
  return Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10)) + ' ' + Number(s.slice(11, 13)) + ':' + s.slice(14, 16);
}

/** T27 §0.6 記録（extractRecords の1件）の表示名（場所・範囲・手段・補足）。 */
function recordFormRecordLabel_(record) {
  var lib = recordFormLib_();
  var dirs = lib.parseRangeNote(record.note);
  var hasRange = Array.isArray(dirs) && dirs.length > 0;
  var label = (hasRange ? record.locationCode + '（' + dirs.join(RECORD_FORM_RANGE_JOINER_) + '）' : record.locationCode) +
    ' ' + record.method;
  if (!hasRange && typeof record.note === 'string' && record.note !== '') {
    var chars = Array.from(record.note);
    var note = chars.length > RECORD_FORM_MAX_LABEL_NOTE_CHARS_
      ? chars.slice(0, RECORD_FORM_MAX_LABEL_NOTE_CHARS_).join('') + '…'
      : record.note;
    label += '（' + note + '）';
  }
  return label;
}

/** T27 §0.6 一覧・取り消しの項目。 */
function recordFormItem_(row, record) {
  return {
    row: row,
    receivedAt: record.receivedAt,
    locationCode: record.locationCode,
    time: recordFormTimeLabel_(record.receivedAt),
    label: recordFormRecordLabel_(record)
  };
}

/** T27 §0.5 24時間の境界（この受信日時以降なら取り消せる）。 */
function recordFormCancelSince_(nowMs, lib) {
  return lib.formatJst(nowMs - RECORD_FORM_CANCEL_WINDOW_MS_);
}

/**
 * T27 §0.6 自分の取り消せる記録（純粋）。userId の記録で、取り消し済みでなく、受信日時が24時間以内のものを
 * 新しい順（同じなら行の上から）に最大 200 件、項目にして返す。
 */
function recordFormMyRecords_(values, userId, nowMs) {
  if (!Array.isArray(values) || typeof userId !== 'string' || userId === '') return [];
  var lib = recordFormLib_();
  var since = recordFormCancelSince_(nowMs, lib);
  var list = lib.extractRecords(values).filter(function (r) {
    return r.rowIndex >= 1 && recordFormCell_(values[r.rowIndex][8]) === userId && r.receivedAt >= since;
  });
  list.sort(function (a, b) {
    if (a.receivedAt !== b.receivedAt) return a.receivedAt > b.receivedAt ? -1 : 1;
    return a.rowIndex - b.rowIndex;
  });
  return list.slice(0, RECORD_FORM_MAX_MINE_).map(function (r) { return recordFormItem_(r.rowIndex + 1, r); });
}

/**
 * T45 §0.3 取り消す行の添字（0 始まり）を決める（純粋。記録と依頼で共通）。当てはまらなければ -1。
 * 当てはまる行：添字 1 以上の配列の行で、ユーザーID（添字 8）が userId と同じ、取消（添字 7）を '' にした写しの記録が
 * 受信日時 req.receivedAt・場所コード normalizeText(req.locationCode) と同じもの（取り消し済みの行も含む）。
 * req.row - 1 が当てはまればその行。そうでなく当てはまる行がちょうど1つならその行。ほか → -1。
 * 引数の形違い（req.row が 2 以上の整数でない を含む）→ -1。例外を投げない。引数を変えない。
 */
function recordFormCancelIndex_(values, req, userId) {
  if (!Array.isArray(values) || !req || typeof req !== 'object') return -1;
  if (typeof userId !== 'string' || userId === '') return -1;
  if (typeof req.receivedAt !== 'string' || typeof req.locationCode !== 'string') return -1;
  if (!Number.isSafeInteger(req.row) || req.row < 2) return -1;
  var lib = recordFormLib_();
  var code = lib.normalizeText(req.locationCode);
  var matches = function (i) {
    if (!Array.isArray(values[i]) || recordFormCell_(values[i][8]) !== userId) return false;
    var cleared = values[i].slice();
    cleared[7] = '';
    var found = lib.extractRecords([cleared]);
    return found.length === 1 && found[0].receivedAt === req.receivedAt && found[0].locationCode === code;
  };
  var hint = req.row - 1;
  if (hint < values.length && matches(hint)) return hint;
  var only = -1;
  for (var i = 1; i < values.length; i++) {
    if (!matches(i)) continue;
    if (only !== -1) return -1;
    only = i;
  }
  return only;
}

/**
 * T27 §0.6 取り消してよいかの判定（純粋）。{ status: 'not_found' | 'already' | 'expired' } か { status: 'ok', item }。
 * T45 §0.3 行は recordFormCancelIndex_ で決める。item.row は決めた行の番号。
 */
function recordFormCancelCheck_(values, req, userId, nowMs) {
  var index = recordFormCancelIndex_(values, req, userId);
  if (index === -1) return { status: 'not_found' };
  var lib = recordFormLib_();
  var cleared = values[index].slice();
  cleared[7] = '';
  var rec = lib.extractRecords([cleared])[0];
  if (lib.extractRecords([values[index]]).length === 0) return { status: 'already' };
  if (rec.receivedAt < recordFormCancelSince_(nowMs, lib)) return { status: 'expired' };
  return { status: 'ok', item: recordFormItem_(index + 1, rec) };
}

/** T27 §0.6 NOT_READY（warn を1回）。 */
function recordFormNotReady_() {
  console.warn(RECORD_FORM_LOG_NOT_READY_);
  return { result: 'not_configured', message: RECORD_FORM_MSG_NOT_READY_ };
}

/** T27 §0.6 mine：自分の取り消せる記録の一覧。 */
function recordFormMine_(userId, nowMs, deps) {
  var values = deps.getRecordValues();
  if (!recordFormCancelReady_(values)) return recordFormNotReady_();
  return { result: 'ok', records: recordFormMyRecords_(values, userId, nowMs) };
}

/** T27 §0.6 cancel：取消の列に「日時 送信者名」を書く。 */
function recordFormCancel_(req, userId, name, nowMs, deps, lib) {
  var mark = lib.formatJst(nowMs) + ' ' + name;
  var r = deps.cancelRecordRow(req.row, mark, function (values) {
    return recordFormCancelCheck_(values, req, userId, nowMs);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'ok') {
    return {
      result: 'ok',
      cancelled: r.item,
      message: RECORD_FORM_MSG_CANCELLED_PREFIX_ + r.item.label + '（' + r.item.time + ' の記録）'
    };
  }
  if (status === 'not_found') return { result: 'stale', message: RECORD_FORM_MSG_STALE_NOT_FOUND_ };
  if (status === 'already') return { result: 'stale', message: RECORD_FORM_MSG_STALE_ALREADY_ };
  if (status === 'expired') return { result: 'stale', message: RECORD_FORM_MSG_STALE_EXPIRED_ };
  if (status === 'not_ready') return recordFormNotReady_();
  throw new Error(RECORD_FORM_LOG_CANCEL_RESULT_);
}

/** T32 §0.6 NOT_READY_REQUEST（warn を1回）。 */
function recordFormNotReadyRequest_() {
  console.warn(RECORD_FORM_LOG_NOT_READY_REQUEST_);
  return { result: 'not_configured', message: RECORD_FORM_MSG_NOT_READY_REQUEST_ };
}

/** T32 §0.6 deps.getRequestValues の値（関数がない・配列でない → null）。 */
function recordFormGetRequestValues_(deps) {
  if (typeof deps.getRequestValues !== 'function') return null;
  var values = deps.getRequestValues();
  return Array.isArray(values) ? values : null;
}

/**
 * T33 §0.5・T54 §0.2 人の名前のボタンの名前（依頼先・「自分の名前」）。
 * 場所マスタの担当者を T14 の読み方で出てきた順 → A 列が空の行の名前を上から（同じ名前は1つ）。
 * 30 文字を超えるものを除き、先頭 40 個。deps.getLocationValues がない・値が null → []。
 */
function recordFormRequestees_(deps, masters, lib) {
  if (typeof deps.getLocationValues !== 'function') return [];
  var values = deps.getLocationValues();
  var locations = masters && typeof masters === 'object' ? masters.locations : undefined;
  var parsed = lib.parseAssigneeValues(values, locations);
  var candidates = [];
  for (var i = 0; i < parsed.assignees.length; i++) candidates.push(parsed.assignees[i].name);
  var extra = recordFormPersonNames_(values, lib);
  for (var e = 0; e < extra.length; e++) {
    if (candidates.indexOf(extra[e]) === -1) candidates.push(extra[e]);
  }
  var names = [];
  for (var k = 0; k < candidates.length && names.length < RECORD_FORM_PERSON_MAX_OPTIONS_; k++) {
    var name = candidates[k];
    if (name.length <= RECORD_FORM_MAX_PERSON_NAME_) names.push(name);
  }
  return names;
}

/**
 * T54 §0.3 場所マスタの A 列が空の行（2行目から）の B 列の名前（純粋）。出てきた順・同じ名前は1つ。
 * 区切り・空の除き方・先頭の ' の除き方は T14 と同じ。values が配列でない → []。引数を変えない。
 */
function recordFormPersonNames_(values, lib) {
  var names = [];
  if (!Array.isArray(values)) return names;
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row)) continue;
    var v = row[0];
    var code = v === null || v === undefined ? '' : lib.normalizeText(String(v).trim());
    if (code !== '') continue;
    var parts = recordFormCell_(row[1]).split(RECORD_FORM_PERSON_SEPARATOR_);
    for (var j = 0; j < parts.length; j++) {
      var name = parts[j];
      if (name !== '' && names.indexOf(name) === -1) names.push(name);
    }
  }
  return names;
}

/** T32 §0.6 依頼の一覧・取り消しの項目。 */
function recordFormRequestItem_(row, receivedAt, locationCode) {
  return {
    row: row,
    receivedAt: receivedAt,
    locationCode: locationCode,
    time: recordFormTimeLabel_(receivedAt),
    label: locationCode + RECORD_FORM_REQUEST_LABEL_SUFFIX_
  };
}

/** T32 §0.6 request：選んだ場所の依頼を「依頼」シートに書く（だれかの依頼中の場所は書かない）。 */
function recordFormRequest_(req, form, name, userId, nowMs, deps, lib) {
  var all = [];
  for (var g = 0; g < form.groups.length; g++) all = all.concat(form.groups[g].locations);
  var valid = [];
  var rejected = [];
  for (var i = 0; i < req.locations.length; i++) {
    if (all.indexOf(req.locations[i]) !== -1) valid.push(req.locations[i]);
    else rejected.push(req.locations[i]);
  }
  if (valid.length === 0) {
    return { result: 'invalid', rejected: rejected, message: RECORD_FORM_MSG_INVALID_LOCATIONS_ };
  }
  var requestedAt = lib.formatJst(nowMs);
  // T33 §0.5 代わりの入力（requester か requestee があるとき）は6要素の行
  var proxy = req.requester !== undefined || req.requestee !== undefined;
  var requesterName = req.requester !== undefined ? req.requester.trim() : name;
  var requesteeName = req.requestee !== undefined ? req.requestee.trim() : '';
  var codes = [];
  var rows = [];
  for (var c = 0; c < valid.length; c++) {
    codes.push(lib.normalizeText(valid[c]));
    if (proxy) rows.push([requestedAt, requesterName, codes[c], userId, requesteeName, name]);
    else rows.push([requestedAt, name, codes[c], userId]);
  }
  if (typeof deps.appendRequestRows !== 'function') return recordFormNotReadyRequest_();
  var r = deps.appendRequestRows(rows, function (requestValues, recordValues) {
    var active = lib.computeRequests(codes, requestValues, recordValues);
    var indexes = [];
    for (var k = 0; k < codes.length; k++) {
      var busy = false;
      for (var a = 0; a < active.length; a++) {
        if (active[a].locationCode === codes[k]) busy = true;
      }
      if (!busy) indexes.push(k);
    }
    return indexes;
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'not_ready') return recordFormNotReadyRequest_();
  // T33 §0.5 依頼先の列がない（見出しを消した後の古い画面）→ 開き直してもらう
  if (status === 'no_requestee') return { result: 'invalid', message: RECORD_FORM_MSG_INVALID_DETAILS_ };
  if (status !== 'ok' || !Array.isArray(r.indexes)) throw new Error(RECORD_FORM_LOG_REQUEST_RESULT_);
  var requested = [];
  var already = [];
  for (var n = 0; n < codes.length; n++) {
    if (r.indexes.indexOf(n) !== -1) requested.push(codes[n]);
    else already.push(codes[n]);
  }
  var shown = proxy ? lib.alertRequesterName(requesterName) : '';
  var lines = [];
  if (requested.length > 0) {
    var first = RECORD_FORM_MSG_REQUESTED_PREFIX_ + requested.join(RECORD_FORM_REQUEST_JOINER_);
    if (proxy) {
      first += requesteeName !== ''
        ? '（' + shown + RECORD_FORM_REQUEST_ARROW_ + requesteeName + '）'
        : '（' + shown + RECORD_FORM_REQUEST_FROM_TAIL_ + '）';
    }
    lines.push(first);
  }
  if (already.length > 0) lines.push(RECORD_FORM_MSG_REQUEST_ALREADY_PREFIX_ + already.join(RECORD_FORM_REQUEST_JOINER_));
  if (rejected.length > 0) lines.push(RECORD_FORM_MSG_REQUEST_REJECTED_PREFIX_ + rejected.join(RECORD_FORM_REQUEST_JOINER_));
  var res = { result: 'ok', requested: requested, already: already, rejected: rejected, message: lines.join('\n') };
  if (proxy) {
    res.requester = shown;
    res.requestee = requesteeName;
  }
  // T48 §0.6 依頼の書き込みとロックの後に、依頼先の個人への知らせ（条件を満たさなければ何も足さない）
  var notice = recordFormPushRequest_(requested, requesterName, requesteeName, userId, deps);
  if (notice !== null) {
    var noticeLine = recordFormPushLine_(notice, requesteeName);
    if (noticeLine !== '') res.message += '\n' + noticeLine;
    res.notice = notice;
  }
  return res;
}

/**
 * T48 §0.5 名前のキー（純粋）。文字列でない → ''。recordFormCell_ → NFKC → 空白をすべて除く →
 * 末尾の さん・様・さま のどれかを1回だけ除く。
 */
function recordFormMemberKey_(v) {
  if (typeof v !== 'string') return '';
  var s = recordFormCell_(v).normalize('NFKC').replace(/\s/g, '');
  for (var i = 0; i < RECORD_FORM_MEMBER_SUFFIXES_.length; i++) {
    var suffix = RECORD_FORM_MEMBER_SUFFIXES_[i];
    if (s.length >= suffix.length && s.slice(s.length - suffix.length) === suffix) return s.slice(0, s.length - suffix.length);
  }
  return s;
}

/**
 * T48 §0.5 名前の登録の判定（純粋）。values は「メンバー」シートの並べ替えた値（[名前, ユーザーID, 登録日時]）。
 * ほかの人（ユーザーIDが空でなく userId と違う）が同じキーの名前を使っている → { status: 'taken' }。
 * それ以外 → { status: 'ok', index }（index は本人の一番上の行の添字、なければ -1）。形の違う行は飛ばす。
 */
function recordFormMemberDecide_(values, name, userId) {
  var key = recordFormMemberKey_(name);
  var index = -1;
  var taken = false;
  if (Array.isArray(values)) {
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (!Array.isArray(row)) continue;
      var id = recordFormCell_(row[1]);
      if (id === '') continue;
      if (id === userId) {
        if (index === -1) index = i;
      } else if (recordFormMemberKey_(row[0]) === key) {
        taken = true;
      }
    }
  }
  if (taken) return { status: 'taken' };
  return { status: 'ok', index: index };
}

/**
 * T48 §0.5 個別の知らせの送り先（純粋）。依頼先のキーと同じキーの名前の行のユーザーID（形の合うもの）を重ねずに集め、
 * ちょうど1つならそれ、0 か 2つ以上なら null。キーが '' → null。
 */
function recordFormMemberTarget_(values, requestee) {
  var key = recordFormMemberKey_(requestee);
  if (key === '' || !Array.isArray(values)) return null;
  var ids = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!Array.isArray(row) || recordFormMemberKey_(row[0]) !== key) continue;
    var id = recordFormCell_(row[1]);
    if (RECORD_FORM_USER_ID_PATTERN_.test(id) && ids.indexOf(id) === -1) ids.push(id);
  }
  return ids.length === 1 ? ids[0] : null;
}

/** T48 §0.3 本人の登録した名前（純粋）。ユーザーIDが userId の一番上の行の名前、なければ ''。 */
function recordFormMemberNameOf_(values, userId) {
  if (!Array.isArray(values)) return '';
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (Array.isArray(row) && recordFormCell_(row[1]) === userId) return recordFormCell_(row[0]);
  }
  return '';
}

/** T56 §0.2 登録名の長さの上限（recordFormIsPersonName_ の 30 文字にそろえる）。 */
var RECORD_FORM_WHO_MAX_NAME_ = 30;

/** T56 §0.2 登録名に入っていてはいけない制御文字。 */
var RECORD_FORM_WHO_CONTROL_PATTERN_ = /[\u0000-\u001F\u007F]/;

/**
 * T56 §0.2 使える登録名（純粋）。values は「メンバー」シートの並べ替えた値（[名前, ユーザーID, 登録日時]）。
 * 2行目から、ユーザーIDのセル（先頭の ' を1文字除き前後の空白を除く）が userId と同じ一番上の行の名前を、同じ前処理をして返す。
 * 名前が 1〜30 文字で制御文字を含まないときだけ。それ以外・行がない・values が配列でない・userId の形が違う → ''。
 * 引数を変えない。例外を投げない。
 */
function recordFormWhoNameOf_(values, userId) {
  function cell(v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    if (s.charAt(0) === "'") s = s.slice(1);
    return s.trim();
  }
  try {
    if (!Array.isArray(values) || typeof userId !== 'string' || !RECORD_FORM_USER_ID_PATTERN_.test(userId)) return '';
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (!Array.isArray(row) || cell(row[1]) !== userId) continue;
      var name = cell(row[0]);
      if (name.length < 1 || name.length > RECORD_FORM_WHO_MAX_NAME_ || RECORD_FORM_WHO_CONTROL_PATTERN_.test(name)) return '';
      return name;
    }
  } catch (err) {
    return '';
  }
  return '';
}

/**
 * T56 §0.4 記録に書く名前。deps.getMemberValues が関数で userId の形が合うときだけ1回呼び、使える登録名があればそれ、
 * なければ fallback（今までの名前）。呼び出しの例外も fallback（ログは出さない）。
 */
function recordFormWhoName_(deps, userId, fallback) {
  if (!deps || typeof deps.getMemberValues !== 'function') return fallback;
  if (typeof userId !== 'string' || !RECORD_FORM_USER_ID_PATTERN_.test(userId)) return fallback;
  var values;
  try {
    values = deps.getMemberValues();
  } catch (err) {
    return fallback;
  }
  var name = recordFormWhoNameOf_(values, userId);
  return name !== '' ? name : fallback;
}

/**
 * T56 §0.3 deps の写し。getMemberValues が関数なら、最初の呼び出しで元を1回だけ呼び、戻り値（null・undefined を含む）か
 * 例外を覚えて、2回目からは元を呼ばずに同じ値を返す（同じ例外を投げる）。関数でなければ何も足さない。元の deps は変えない。
 */
function recordFormWhoDeps_(deps) {
  var copy = {};
  for (var key in deps) {
    if (Object.prototype.hasOwnProperty.call(deps, key)) copy[key] = deps[key];
  }
  var read = deps ? deps.getMemberValues : undefined;
  if (typeof read !== 'function') return copy;
  var memo = null;
  copy.getMemberValues = function () {
    if (memo === null) {
      try {
        memo = { ok: true, value: read.call(deps) };
      } catch (err) {
        memo = { ok: false, error: err };
      }
    }
    if (!memo.ok) throw memo.error;
    return memo.value;
  };
  return copy;
}

/** T48 §0.4 NOT_READY（warn を1回）。 */
function recordFormMemberNotReady_() {
  console.warn(RECORD_FORM_MEMBER_LOG_NOT_READY_);
  return { result: 'not_configured', message: RECORD_FORM_MEMBER_MSG_NOT_READY_ };
}

/** T48 §0.4 member：名前の候補にある名前を「メンバー」シートに登録する。 */
function recordFormMember_(req, masters, userId, nowMs, deps, lib) {
  if (typeof deps.saveMember !== 'function') return recordFormMemberNotReady_();
  var n = req.name.trim();
  if (recordFormRequestees_(deps, masters, lib).indexOf(n) === -1) {
    return { result: 'invalid', message: RECORD_FORM_MEMBER_MSG_INVALID_ };
  }
  var r = deps.saveMember(n, userId, lib.formatJst(nowMs), function (values) {
    return recordFormMemberDecide_(values, n, userId);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'ok') return { result: 'ok', memberName: n, message: RECORD_FORM_MEMBER_MSG_SAVED_PREFIX_ + n };
  if (status === 'taken') return { result: 'taken', message: RECORD_FORM_MEMBER_MSG_TAKEN_ };
  if (status === 'not_ready') return recordFormMemberNotReady_();
  throw new Error(RECORD_FORM_MEMBER_LOG_RESULT_);
}

/**
 * T48 §0.7 送信枠の残りが1通以上あるか（純粋）。上限なし → 真（consumption を見ない）。
 * 上限ありは 上限 − 今月の使用数 ≥ 1。どちらかが読めない → 偽。
 */
function recordFormPushAllowed_(quota, consumption) {
  if (!quota || typeof quota !== 'object' || quota.ok !== true) return false;
  if (quota.limited === false) return true;
  if (typeof quota.value !== 'number' || !isFinite(quota.value)) return false;
  if (!consumption || typeof consumption !== 'object' || consumption.ok !== true) return false;
  if (typeof consumption.totalUsage !== 'number' || !isFinite(consumption.totalUsage)) return false;
  return quota.value - consumption.totalUsage >= 1;
}

/** T48 §0.6 知らせの文（純粋）。場所は ・ でつなぎ、31か所以上なら先頭30か所＋「 ほか n か所」。 */
function recordFormPushText_(places, requesterName) {
  var list = Array.isArray(places) ? places : [];
  var text = list.slice(0, RECORD_FORM_PUSH_MAX_PLACES_).join(RECORD_FORM_REQUEST_JOINER_);
  if (list.length > RECORD_FORM_PUSH_MAX_PLACES_) text += ' ほか ' + (list.length - RECORD_FORM_PUSH_MAX_PLACES_) + ' か所';
  var who = recordFormLib_().alertRequesterName(requesterName);
  return RECORD_FORM_PUSH_TEXT_PREFIX_ + text + '（' + who + RECORD_FORM_REQUEST_FROM_TAIL_ + '）';
}

/** T48 §0.6 結果の画面の message に足す行（self は ''）。 */
function recordFormPushLine_(notice, requesteeName) {
  if (notice === 'sent') return '依頼先（' + requesteeName + '）に Bot から知らせを送りました';
  if (notice === 'not_member') return '依頼先（' + requesteeName + '）は名前の登録がないため、Bot からの知らせは送っていません';
  if (notice === 'quota') return RECORD_FORM_PUSH_LINE_QUOTA_;
  if (notice === 'failed') return RECORD_FORM_PUSH_LINE_FAILED_;
  return '';
}

/**
 * T48 §0.6 依頼の後の個別の知らせ。考える条件（書けた場所が1つ以上・依頼先が空でない・「メンバー」シートの準備）を
 * 満たさない → null。満たす → 'sent'・'not_member'・'self'・'quota'・'failed'。例外を投げない。
 */
function recordFormPushRequest_(requested, requesterName, requesteeName, userId, deps) {
  if (requested.length < 1 || requesteeName === '' || typeof deps.getMemberValues !== 'function') return null;
  try {
    var values = deps.getMemberValues();
    if (values === null || values === undefined) return null;
    var target = recordFormMemberTarget_(values, requesteeName);
    if (target === null) return 'not_member';
    if (target === userId) return 'self';
    var quota = deps.getQuota();
    var consumption = null;
    if (quota && quota.ok === true && quota.limited !== false) consumption = deps.getQuotaConsumption();
    if (!recordFormPushAllowed_(quota, consumption)) return 'quota';
    deps.pushMessage(target, recordFormPushText_(requested, requesterName));
    return 'sent';
  } catch (err) {
    console.warn(RECORD_FORM_PUSH_LOG_FAILED_);
    return 'failed';
  }
}

/** T32 §0.6 requestMine：自分の依頼中の依頼（新しい順、同じなら行の上から、最大 200 件）。期限はない。 */
function recordFormRequestMine_(userId, deps, lib) {
  var values = recordFormGetRequestValues_(deps);
  if (values === null) return recordFormNotReadyRequest_();
  var records = deps.getRecordValues();
  var list = lib.computeRequests(null, values, records).filter(function (q) {
    return typeof userId === 'string' && userId !== '' && q.rowIndex >= 1 &&
      recordFormCell_(values[q.rowIndex][8]) === userId;
  });
  list.sort(function (a, b) {
    if (a.requestedAt !== b.requestedAt) return a.requestedAt > b.requestedAt ? -1 : 1;
    return a.rowIndex - b.rowIndex;
  });
  return {
    result: 'ok',
    requests: list.slice(0, RECORD_FORM_MAX_MINE_).map(function (q) {
      return recordFormRequestItem_(q.rowIndex + 1, q.requestedAt, q.locationCode);
    })
  };
}

/**
 * T32 §0.6 依頼を取り消してよいかの判定（純粋）。T27 の recordFormCancelCheck_ の 1〜4 と同じ判定（24時間の期限はない）。
 * { status: 'not_found' | 'already' } か { status: 'ok', item }。
 * T45 §0.3 行は recordFormCancelIndex_ で決める（記録と同じ）。item.row は決めた行の番号。
 */
function recordFormRequestCancelCheck_(values, req, userId) {
  var index = recordFormCancelIndex_(values, req, userId);
  if (index === -1) return { status: 'not_found' };
  var lib = recordFormLib_();
  var cleared = values[index].slice();
  cleared[7] = '';
  var rec = lib.extractRecords([cleared])[0];
  if (lib.extractRecords([values[index]]).length === 0) return { status: 'already' };
  return { status: 'ok', item: recordFormRequestItem_(index + 1, rec.receivedAt, rec.locationCode) };
}

/** T32 §0.6 requestCancel：「依頼」シートの取消の列に「日時 表示名」を書く。 */
function recordFormRequestCancel_(req, userId, name, nowMs, deps, lib) {
  if (typeof deps.cancelRequestRow !== 'function') return recordFormNotReadyRequest_();
  var mark = lib.formatJst(nowMs) + ' ' + name;
  var r = deps.cancelRequestRow(req.row, mark, function (values) {
    return recordFormRequestCancelCheck_(values, req, userId);
  });
  var status = r && typeof r === 'object' ? r.status : null;
  if (status === 'ok') {
    return {
      result: 'ok',
      cancelled: r.item,
      message: RECORD_FORM_MSG_CANCELLED_PREFIX_ + r.item.label + '（' + r.item.time + '）'
    };
  }
  if (status === 'not_found') return { result: 'stale', message: RECORD_FORM_MSG_REQUEST_STALE_NOT_FOUND_ };
  if (status === 'already') return { result: 'stale', message: RECORD_FORM_MSG_REQUEST_STALE_ALREADY_ };
  if (status === 'not_ready') return recordFormNotReadyRequest_();
  throw new Error(RECORD_FORM_LOG_REQUEST_RESULT_);
}

/** §0.4 記録画面の要求1件を処理し、応答のオブジェクトを返す。外部作用はすべて deps 経由。 */
function recordFormProcess_(e, deps) {
  var req = recordFormParseRequest_(e);
  if (req === null) return recordFormInvalidRequest_();
  try {
    return recordFormSteps_(req, deps, recordFormLib_());
  } catch (err) {
    console.error(RECORD_FORM_LOG_ERROR_PREFIX_ + recordFormErrorMessage_(err));
    return recordFormError_();
  }
}

/** doPost の route=record の入口。GAS の deps を組み立て、応答を JSON で返す。例外を投げない。 */
function recordFormDoPost_(e, timer) {
  var result, wrap = timer && typeof timer.wrap === 'function' ? timer.wrap : function (deps) { return deps; };
  try {
    result = recordFormProcess_(e, wrap({
      getChannelId: function () { return PropertiesService.getScriptProperties().getProperty('LIFF_CHANNEL_ID'); },
      verifyIdToken: function (idToken, channelId, nowMs) { return verifyIdToken_(idToken, channelId, nowMs); },
      getSettingValues: function () { return readSettingValues_(); },
      getGroupMember: function (groupId, userId) { return fetchGroupMemberCached_(groupId, userId); },
      getMasters: function () { return readMasters_(); },
      appendRecordRows: function (rows, select) { return appendRecordRows_(rows, select); },
      now: function () { return Date.now(); },
      getRecordValues: function () { return readRecordValues_(); },
      cancelRecordRow: function (row, mark, check) { return cancelRecordRow_(row, mark, check); },
      getStateOptions: function () { return readStateOptions_(); },
      getFormExtras: function (withRecords) { return readFormExtras_(withRecords); },
      getRequestValues: function () { return readRequestValues_(); },
      appendRequestRows: function (rows, select) { return appendRequestRows_(rows, select); },
      cancelRequestRow: function (row, mark, check) { return cancelRequestRow_(row, mark, check); },
      getLocationValues: function () { return readLocationValues_(); },
      getMapSettings: function () { return readMapSettings_(); },
      getMemberValues: function () { return readMemberValues_(); },
      saveMember: function (name, userId, at, decide) { return saveMemberRow_(name, userId, at, decide); },
      getQuota: function () { return fetchMessageQuota_(); },
      getQuotaConsumption: function () { return fetchMessageQuotaConsumption_(); },
      pushMessage: function (to, text) { return pushMessage_(to, text); }
    }));
  } catch (err) {
    console.error(RECORD_FORM_LOG_ERROR_PREFIX_ + recordFormErrorMessage_(err));
    result = recordFormError_();
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

if (typeof module !== 'undefined') {
  module.exports = {
    recordFormDoPost: recordFormDoPost_,
    recordFormProcess: recordFormProcess_,
    buildRecordFormData: buildRecordFormData_,
    recordFormSelectNew: recordFormSelectNew_
  };
}


// ---------- ここから画面だけ（tools/build-weed-core.js に書いてある） ----------
// 依頼の名前の候補（MapPage.js）は、なえログの中の画面では使わない（依頼の要求は窓口へ送る）
function parseAssigneeValues_() { return { exists: false, assignees: [] }; }

/** シートの読み書きの関数（readMasters_ など）が使うまねを、book にする（null で外す）。 */
function weedCoreUse_(book) {
  weedStoreState_ = book === null ? null : { on: true, cfg: { ok: true }, io: null, book: book, retrying: true };
}

/** Supabase の社員の値（weed_values）から、シートのまねを作る（画面からは、まねを通して書かない）。 */
function weedCoreMakeBook_(snap) {
  return weedStoreMakeBook_(snap, function () { throw new Error('除草の画面：まねからは書きません'); });
}

/** appendRecordRows_ と同じ読み方で、書く行の添字を選ぶ（書く行の組み立てができるかも確かめる。書かない）。 */
function weedCorePlanAppend_(book, rows, select) {
  var sheet = book.getSheetByName(SHEET_REPO_RECORD_SHEET_);
  if (!sheet) throw new Error('除草の画面：「記録」がありません');
  var values = sheet.getDataRange().getValues();
  var headerRow = values.length > 0 ? values[0] : [];
  var indexes = select(sheetRepoArrangeRecordValues_(values), sheetRepoPartValues_(values));
  sheetRepoAssertIndexes_(indexes, rows.length);
  for (var i = 0; i < rows.length; i++) sheetRepoBuildRecordRow_(headerRow, rows[i]);
  return indexes;
}

/** cancelRecordRow_ と同じ読み方で、取り消してよいかを確かめる（check の戻り値。書かない）。 */
function weedCorePlanCancel_(book, check) {
  var sheet = book.getSheetByName(SHEET_REPO_RECORD_SHEET_);
  if (!sheet) return { status: 'not_found' };
  var values = sheet.getDataRange().getValues();
  var x = sheetRepoExtraColumns_(values[0]);
  sheetRepoAssertNoDuplicates_(sheetRepoRecordColumns_(values[0]), x, sheetRepoStateColumn_(values[0]), sheetRepoDetailColumns_(values[0]));
  if (x.cancel === -1 || x.userId === -1) return { status: 'not_ready' };
  return check(sheetRepoArrangeRecordValues_(values));
}

window.WEED_CORE = {
  lib: recordFormLib_, parseRequest: recordFormParseRequest_, steps: recordFormSteps_, error: recordFormError_,
  invalid: recordFormInvalidRequest_, formatJst: formatJst_, makeBook: weedCoreMakeBook_, use: weedCoreUse_,
  readMasters: readMasters_, readRecordValues: readRecordValues_, readStateOptions: readStateOptions_, readFormExtras: readFormExtras_,
  planAppend: weedCorePlanAppend_, planCancel: weedCorePlanCancel_
};

})();
