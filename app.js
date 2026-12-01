/*
 * 記録画面（LIFF）。場所を複数ボタンで選び、手段ボタンを1つ選んで送信する。
 * 場所・手段の一覧は毎回 GAS から受け取る（このファイルに農園の情報を書かない）。
 * 表示はすべて createElement と textContent で作る。キーボードを出す要素は倍率の入力欄と、「詳しく」の場所ごとのメモの欄と、依頼の確認の画面の依頼した人・依頼先の欄だけ。
 */

/** グループへ送る文の先頭（Handler.js の無視の条件と同じ文字列）。 */
var NOTICE_PREFIX = '【記録】';

/** 取り消したときグループへ送る文の先頭（Handler.js の無視の条件と同じ文字列）。 */
var CANCEL_NOTICE_PREFIX = '【取消】';

/** 範囲の方角（この順に並べる。RecordForm.js・Alert.js の定数と同じ）。 */
var RANGE_DIRECTIONS = ['東', '西', '南', '北'];

/** GAS への要求の待ち時間（ミリ秒）。 */
var RECORD_APP_TIMEOUT_MS = 30000;

var RECORD_APP_TEXT = {
  notConfigured: '記録画面の設定がまだです（管理者に連絡してください）',
  loading: '読み込み中…',
  liffFailed: 'LINE の準備ができませんでした。画面を閉じて開き直してください',
  naelogLogin: 'なえログにログインしてから、もう一度開いてください',
  loadFailed: '読み込めませんでした。電波のよい所で開き直してください',
  emptyMasters: '場所マスタ・手段マスタが空です（管理者に連絡してください）',
  sending: '送信中…',
  sendUnknown: '送信できたか分かりません。もう一度「送信」を押してください（10分以内の同じ記録は二重になりません）',
  noticeInfo: 'グループのトークから開いたときだけ、グループに【記録】を送ります',
  noticeFailed: 'グループへの【記録】の送信に失敗しました（記録はできています）',
  nameSuffix: 'さんとして記録します',
  selectedPrefix: '選択中：',
  noLocation: '（場所を選んでください）',
  noMethod: '（手段を選んでください）',
  title: '除草の記録',
  locationsHeading: '場所',
  rangeHeading: '範囲',
  rangeWhole: '全体',
  rangeNote: '方角は複数選べます。東・西・南・北の4つがそろうと全体を除草したことになります',
  rangeNotRecorded: '範囲を記録できていない可能性があります（管理者に連絡してください）',
  methodsHeading: '手段',
  send: '送信',
  reset: '選び直す',
  again: '続けて記録する',
  close: '閉じる'
};

/** 記録の取り消しの画面の文。 */
var RECORD_APP_CANCEL_TEXT = {
  open: '記録を取り消す',
  listHeading: '取り消せる記録',
  listNote: '自分が24時間以内に記録したものだけ取り消せます',
  noticeInfo: 'グループのトークから開いたときだけ、グループに【取消】を送ります',
  empty: '取り消せる記録はありません',
  pick: '取り消す',
  back: '記録に戻る',
  confirm: 'この記録を取り消しますか？',
  no: 'やめる',
  yes: '取り消す',
  cancelling: '取り消し中…',
  unknown: '取り消せたか分かりません。「続けて取り消す」で一覧を開き直して確かめてください',
  noticeFailed: 'グループへの【取消】の送信に失敗しました（取り消しはできています）',
  more: '続けて取り消す'
};

/** 除草前の状態をつなぐ区切り（RecordForm.js の RECORD_FORM_STATE_JOINER_ と同じ値）。 */
var STATE_JOINER = ' / ';

/** 除草前の状態の行の先頭（RecordForm.js の RECORD_FORM_STATE_LINE_PREFIX_ と同じ値）。 */
var STATE_LINE_PREFIX = '除草前の状態：';

/** 除草前の状態の画面の文。 */
var RECORD_APP_STATE_TEXT = {
  heading: '除草前の状態（必須）',
  note: 'あてはまるものを1つ以上選んでください（いくつでも選べます）',
  missing: '（除草前の状態を選んでください）',
  notRecorded: '除草前の状態を記録できていない可能性があります（管理者に連絡してください）'
};

/** 倍率の範囲（RecordForm.js の RECORD_FORM_RATIO_MIN_・RECORD_FORM_RATIO_MAX_ と同じ値）。 */
var RATIO_MIN = 1;
var RATIO_MAX = 10000;

/** 結果・【記録】の行の先頭と接尾辞（RecordForm.js の同名の定数と同じ値）。 */
var PART_LINE_PREFIX = '部位：';
var DRUG_LINE_PREFIX = '薬剤：';
var RATIO_SUFFIX = '倍';

/** 前回の記録を出す最大の行数（これを超えた分は「ほか n か所」）。 */
var PREVIOUS_MAX_LINES = 3;

/** 薬剤・倍率・部位・詳しく・前回の記録の画面の文。 */
var RECORD_APP_DETAIL_TEXT = {
  drugHeading: '薬剤',
  ratioHeading: '倍率',
  ratioNoteHead: '何倍にうすめたかを数字で入れてください（1〜10000）。',
  ratioNoteTail: 'のときは薬剤と倍率を入れると送信できます',
  ratioError: '倍率は 1〜10000 の数字で入れてください',
  partHeading: '部位（任意）',
  partNote: '同じ場所でも部位ごとに分けて記録できます（「続けて記録する」で場所は残ります）',
  partItem: '部位',
  detailsOpenHead: '詳しく（',
  detailsOpenTail: '）',
  detailsClose: '詳しくを閉じる',
  summaryPrefix: '詳しく：',
  summaryJoiner: '／',
  itemJoiner: '・',
  moreHead: 'ほか ',
  moreTail: ' か所',
  notRecorded: '部位・薬剤を記録できていない可能性があります（管理者に連絡してください）'
};

/** 除草の依頼をしたときグループへ送る文の先頭（Handler.js の HANDLER_REQUEST_NOTICE_PREFIX_ と同じ値）。 */
var REQUEST_NOTICE_PREFIX = '【依頼】';

/** 除草の依頼・依頼の取り消しの画面の文（T27 と同じ文は RECORD_APP_TEXT・RECORD_APP_CANCEL_TEXT を使う）。 */
var RECORD_APP_REQUEST_TEXT = {
  heading: '除草の依頼',
  note: '依頼する場所を選んで「除草して！」を押してください。選んだ場所は地図で赤（今すぐ！）になり、毎日の自動通知にも出ます。誰かがその場所を記録すると自動で解除されます',
  open: '除草して！',
  pageOpen: '除草を依頼する',
  cancelOpen: '依頼を取り消す',
  noticeInfo: 'グループのトークから開いたときだけ、グループに【依頼】を送ります',
  confirm: 'この場所の除草を依頼しますか？',
  yes: '依頼する',
  noticeTail: ' 除草して！',
  noticeFailed: 'グループへの【依頼】の送信に失敗しました（依頼はできています）',
  unknown: '依頼できたか分かりません。「依頼を取り消す」で一覧を開いて確かめてください',
  listHeading: '取り消せる依頼',
  listNote: '自分の依頼のうち、まだ解除されていないものだけ取り消せます',
  empty: '取り消せる依頼はありません',
  cancelConfirm: 'この依頼を取り消しますか？',
  fromHeading: '依頼した人',
  fromNote: 'ほかの人に頼まれて入れるときは、その人の名前に書き換えてください（空のときは LINE の名前になります）',
  toHeading: '依頼先（任意）',
  toLabel: '依頼先',
  toNote: '名前のボタンを押すか、名前を入れてください（空のときは依頼先なし）',
  arrow: '→',
  fromTail: 'より'
};

/** 選ぶ画面の「地図を見る」の文。 */
var RECORD_APP_MAP_TEXT = {
  open: '地図を見る',
  failed: '地図を開けませんでした。もう一度「地図を見る」を押してください',
  missing: '地図の準備ができていません（管理者に連絡してください）'
};

/** 選ぶ画面の「自分の名前」の枠の文。 */
var RECORD_APP_MEMBER_TEXT = {
  heading: '自分の名前（必須）',
  note: '選ぶと記録できます（除草を頼まれたときの知らせも、この名前に届きます）',
  currentHead: '自分の名前：',
  change: '変える',
  cancel: 'やめる',
  saving: '登録中…',
  unknown: '登録できたか分かりません。画面を開き直して確かめてください',
  missing: '（自分の名前を選んでください）'
};

/** 場所ごとのメモの上限の文字数（RecordForm.js の RECORD_FORM_MEMO_MAX_ と同じ値）。 */
var MEMO_MAX_LENGTH = 30;

/** 結果・【記録】のメモの行の先頭（RecordForm.js の RECORD_FORM_MEMO_LINE_PREFIX_ と同じ値）。 */
var MEMO_LINE_PREFIX = 'メモ：';

/** 「詳しく」の場所ごとのメモの文。 */
var RECORD_APP_MEMO_TEXT = {
  heading: 'メモ（必須）',
  note: '場所ごとに書いてください。全部終わった場所は「全部完了」を押すだけで入ります（30文字まで）',
  noPlace: '場所を選ぶと、場所ごとにメモを書けます',
  placeholder: '例：A1-10ベンチ下完了',
  done: '全部完了',
  labelTail: 'のメモ',
  item: 'メモ',
  summaryTail: 'か所',
  tooLong: '（メモは30文字までです）',
  missing: '（メモを入れてください）',
  notRecorded: 'メモを記録できていない可能性があります（管理者に連絡してください）'
};

// ---- 純粋関数 ----

/** config に LIFF ID と GAS の exec URL が正しい形で入っているとき true。 */
function isValidConfig(c) {
  if (c === null || typeof c !== 'object') return false;
  if (typeof c.liffId !== 'string' || typeof c.apiUrl !== 'string') return false;
  return /^\d{1,20}-[A-Za-z0-9]{1,40}$/.test(c.liffId) &&
    /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,200}\/exec$/.test(c.apiUrl);
}

/** selected に code があれば除き、なければ末尾に加えた新しい配列を返す（引数は変えない）。 */
function toggleLocation(selected, code) {
  var list = Array.isArray(selected) ? selected : [];
  var out = [];
  var found = false;
  for (var i = 0; i < list.length; i++) {
    if (list[i] === code) found = true;
    else out.push(list[i]);
  }
  if (!found) out.push(code);
  return out;
}

/** groups の表示順に並べた、selected に含まれる表記の配列。 */
function orderedSelection(groups, selected) {
  var out = [];
  if (!Array.isArray(groups) || !Array.isArray(selected)) return out;
  for (var g = 0; g < groups.length; g++) {
    var locs = groups[g] && Array.isArray(groups[g].locations) ? groups[g].locations : [];
    for (var i = 0; i < locs.length; i++) {
      if (selected.indexOf(locs[i]) >= 0 && out.indexOf(locs[i]) < 0) out.push(locs[i]);
    }
  }
  return out;
}

/** 場所が1つ以上、手段が空でない文字列のとき true。 */
function canSend(selected, method) {
  return Array.isArray(selected) && selected.length >= 1 && typeof method === 'string' && method !== '';
}

/**
 * GAS への要求オブジェクト。record で range が長さ1以上の配列のときだけ method の後に range（コピー）を付ける。
 * record で states が長さ1以上の配列のときだけ、その後に states（コピー）を付ける。
 * record で details があれば、その後に part → drug と ratio（両方そろうときだけ）→ previous の順に付ける。
 */
function buildRequest(action, idToken, locations, method, range, states, details) {
  if (action === 'form') return { action: action, idToken: idToken };
  var req = { action: action, idToken: idToken, locations: locations, method: method };
  if (action === 'record' && Array.isArray(range) && range.length >= 1) req.range = range.slice();
  if (action === 'record' && Array.isArray(states) && states.length >= 1) req.states = states.slice();
  if (action === 'record' && details !== null && typeof details === 'object') {
    if (typeof details.part === 'string' && details.part !== '') req.part = details.part;
    if (typeof details.drug === 'string' && details.drug !== '' && Number.isInteger(details.ratio) &&
      details.ratio >= RATIO_MIN && details.ratio <= RATIO_MAX) {
      req.drug = details.drug;
      req.ratio = details.ratio;
    }
    if (details.previous === true) req.previous = true;
  }
  return req;
}

/** 倍率の入力を整数 1〜10000 に読む（全角数字も可）。読めなければ null。 */
function parseRatio(text) {
  if (typeof text !== 'string') return null;
  var s = text.normalize('NFKC').trim();
  if (!/^[0-9]{1,5}$/.test(s)) return null;
  var n = Number(s);
  return n >= RATIO_MIN && n <= RATIO_MAX ? n : null;
}

/**
 * locations（表示順）について previous の text を拾った新しい配列。見つからない場所は飛ばす。
 * 行が PREVIOUS_MAX_LINES を超えたら先頭の行＋「ほか n か所」。どちらかが配列でなければ []。引数は変えない。
 */
function previousLines(previous, locations) {
  if (!Array.isArray(previous) || !Array.isArray(locations)) return [];
  var lines = [];
  for (var i = 0; i < locations.length; i++) {
    for (var j = 0; j < previous.length; j++) {
      var p = previous[j];
      if (p !== null && typeof p === 'object' && p.location === locations[i] && typeof p.text === 'string') {
        lines.push(p.text);
        break;
      }
    }
  }
  if (lines.length <= PREVIOUS_MAX_LINES) return lines;
  var rest = lines.length - PREVIOUS_MAX_LINES;
  return lines.slice(0, PREVIOUS_MAX_LINES).concat([RECORD_APP_DETAIL_TEXT.moreHead + rest + RECORD_APP_DETAIL_TEXT.moreTail]);
}

/** options の順で selected に含まれるものの新しい配列（重複なし）。どちらかが配列でなければ []。引数は変えない。 */
function orderedStates(options, selected) {
  var out = [];
  if (!Array.isArray(options) || !Array.isArray(selected)) return out;
  for (var i = 0; i < options.length; i++) {
    if (selected.indexOf(options[i]) >= 0 && out.indexOf(options[i]) < 0) out.push(options[i]);
  }
  return out;
}

/** 記録できた場所があるときグループへ送る文、それ以外は null。範囲があれば各場所を「コード（東・南）」にする。 */
function buildNoticeText(response) {
  if (response === null || typeof response !== 'object') return null;
  if (response.result !== 'ok' || !Array.isArray(response.recorded) || response.recorded.length === 0) return null;
  if (typeof response.method !== 'string') return null;
  var places = response.recorded;
  if (recordAppIsStringArray_(response.range) && response.range.length >= 1) {
    var suffix = '（' + response.range.join('・') + '）';
    places = places.map(function (code) { return code + suffix; });
  }
  var text = NOTICE_PREFIX + places.join('・') + ' ' + response.method;
  if (typeof response.part === 'string' && response.part !== '') text += '\n' + PART_LINE_PREFIX + response.part;
  if (typeof response.drug === 'string' && response.drug !== '' && Number.isInteger(response.ratio)) {
    text += '\n' + DRUG_LINE_PREFIX + response.drug + ' ' + response.ratio + RATIO_SUFFIX;
  }
  if (recordAppIsStringArray_(response.states) && response.states.length >= 1) {
    text += '\n' + STATE_LINE_PREFIX + response.states.join(STATE_JOINER);
  }
  return text;
}

/**
 * 範囲の選択を切り替えた新しい配列（引数は変えない）。
 * 全体 → []。方角 → あれば除き、なければ加える。それ以外 → 方角だけのコピー。どれも東西南北の順。
 */
function toggleRange(range, dir) {
  if (dir === RECORD_APP_TEXT.rangeWhole) return [];
  var list = Array.isArray(range) ? range : [];
  var out = [];
  for (var i = 0; i < RANGE_DIRECTIONS.length; i++) {
    var d = RANGE_DIRECTIONS[i];
    var has = list.indexOf(d) >= 0;
    if (d === dir) has = !has;
    if (has) out.push(d);
  }
  return out;
}

/** グループのトークから開いたときだけ true。 */
function shouldSendNotice(contextType) {
  return contextType === 'group';
}

/**
 * URL のクエリ（例 ?loc=<場所>）から、地図が渡した場所コードを1つ取り出す。なければ null。
 * loc がなければ liff.state の中の loc を読む。候補がちょうど1個で長さ 1〜100 のときだけ返す。例外を投げない。
 */
function readPresetLocation(search) {
  try {
    if (typeof search !== 'string' || typeof URLSearchParams !== 'function') return null;
    var p = new URLSearchParams(search);
    var list = p.getAll('loc');
    if (list.length === 0) {
      var states = p.getAll('liff.state');
      if (states.length !== 1) return null;
      var q = states[0].indexOf('?');
      if (q < 0) return null;
      var rest = states[0].slice(q + 1);
      var h = rest.indexOf('#');
      if (h >= 0) rest = rest.slice(0, h);
      list = new URLSearchParams(rest).getAll('loc');
    }
    if (list.length !== 1) return null;
    var v = list[0];
    return typeof v === 'string' && v.length >= 1 && v.length <= 100 ? v : null;
  } catch (e) {
    return null;
  }
}

/** FORM の要求。地図の URL もほしい印 map: true を付ける。 */
function buildFormBody(idToken) {
  return { action: 'form', idToken: idToken, map: true };
}

/**
 * URL のクエリ（例 ?go=map）に地図を開く印があるとき true。readPresetLocation と同じ読み方で go を読む。
 * go がなければ liff.state の中の go を読む。値がちょうど1個で map と完全一致のときだけ true。例外を投げない。
 */
function readGoMap(search) {
  try {
    if (typeof search !== 'string' || typeof URLSearchParams !== 'function') return false;
    var p = new URLSearchParams(search);
    var list = p.getAll('go');
    if (list.length === 0) {
      var states = p.getAll('liff.state');
      if (states.length !== 1) return false;
      var q = states[0].indexOf('?');
      if (q < 0) return false;
      var rest = states[0].slice(q + 1);
      var h = rest.indexOf('#');
      if (h >= 0) rest = rest.slice(0, h);
      list = new URLSearchParams(rest).getAll('go');
    }
    return list.length === 1 && list[0] === 'map';
  } catch (e) {
    return false;
  }
}

/** GAS が返す地図の URL（合言葉付き）の形なら true。 */
function isMapUrl(v) {
  return typeof v === 'string' && /^https:\/\/[^\s?#]+\?key=[^\s?#&]+$/.test(v);
}

/** T74 地図の URL だけの要求（なえログの「マップ」を開くとき。form の代わりに送る）。 */
function recordAppMapUrlBody_(idToken) {
  return { action: 'mapUrl', idToken: idToken };
}

/** T74 mapUrl の答え（result ok・name が文字列・mapUrl はないか地図の URL の形）か。 */
function recordAppIsMapOnly_(data) {
  if (data === null || typeof data !== 'object' || data.result !== 'ok' || typeof data.name !== 'string') return false;
  return data.mapUrl === undefined || isMapUrl(data.mapUrl);
}

/**
 * T74 なえログの「マップ」で受け取った地図の URL を、そのタブを開いている間だけ覚える（sessionStorage。端末の外へ出ない）。
 * 誰の分かは、なえログの合言葉の指紋（SHA-256）で見分ける（合言葉そのものは覚えない）。ログアウト・別の人のログインで合言葉が
 * 変わると使わずに消す。覚えるのは 10 分まで（窓口の合言葉の確かめの覚えと同じ長さ）。
 */
var RECORD_APP_MAP_KEEP_KEY = 'record.mapKeep1';
var RECORD_APP_MAP_KEEP_MS = 600000;

/** T74 合言葉の指紋（SHA-256 の16進）を Promise で返す。作れない（subtle がない・失敗）ときは ''。例外を投げない。 */
function recordAppTokenPrint_(token, subtle) {
  try {
    if (typeof token !== 'string' || token === '' || !subtle || typeof subtle.digest !== 'function' || typeof TextEncoder !== 'function') {
      return Promise.resolve('');
    }
    return Promise.resolve(subtle.digest('SHA-256', new TextEncoder().encode('record-map\n' + token))).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var out = '';
      for (var i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
      return out;
    }, function () {
      return '';
    });
  } catch (e) {
    return Promise.resolve('');
  }
}

/** T74 覚えた地図の URL を読む。指紋が同じで 10 分以内なら { mapUrl, name }、ほかは null（合わない・古い・壊れた覚えは消す）。例外を投げない。 */
function recordAppMapKeepRead_(storage, print, nowMs) {
  try {
    if (!storage || typeof print !== 'string' || print === '') return null;
    var text = storage.getItem(RECORD_APP_MAP_KEEP_KEY);
    if (typeof text !== 'string' || text === '') return null;
    var k = null;
    try {
      k = JSON.parse(text);
    } catch (e1) {
      k = null;
    }
    var ok = k !== null && typeof k === 'object' && k.p === print && isMapUrl(k.u) && typeof k.n === 'string' &&
      typeof k.t === 'number' && typeof nowMs === 'number' && k.t <= nowMs && nowMs - k.t < RECORD_APP_MAP_KEEP_MS;
    if (!ok) {
      storage.removeItem(RECORD_APP_MAP_KEEP_KEY);
      return null;
    }
    return { mapUrl: k.u, name: k.n };
  } catch (e) {
    return null;
  }
}

/** T74 地図の URL を覚える（覚えられなくても続ける）。 */
function recordAppMapKeepWrite_(storage, print, mapUrl, name, nowMs) {
  try {
    if (!storage || typeof print !== 'string' || print === '' || !isMapUrl(mapUrl) || typeof name !== 'string') return;
    storage.setItem(RECORD_APP_MAP_KEEP_KEY, JSON.stringify({ p: print, u: mapUrl, n: name, t: nowMs }));
  } catch (e) {
    // 覚えられなくても続ける
  }
}

/** T74 覚えた地図の URL を消す（なえログにログインしていないときなど）。 */
function recordAppMapKeepClear_(storage) {
  try {
    if (storage) storage.removeItem(RECORD_APP_MAP_KEEP_KEY);
  } catch (e) {
    // 消せなくても続ける
  }
}

/** T74 このタブの sessionStorage（使えなければ null）。 */
function recordAppSessionStore_() {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage ? sessionStorage : null;
  } catch (e) {
    return null;
  }
}

/**
 * T64 地図の URL に足す「&by=<名前>」（地図の「現場の声」のボタンに付ける名前）。
 * 名前が文字列でない・前後の空白を除いて空・50 字を超える・userId の形（名前が取れなかったとき）・符号化できないときは ''（何も足さない）。
 */
function recordAppMapBy_(name) {
  if (typeof name !== 'string') return '';
  var s = name.replace(/[\r\n\t]/g, ' ').trim();
  if (s === '' || s.length > 50 || /^U[0-9a-f]{32}$/.test(s)) return '';
  try {
    return '&by=' + encodeURIComponent(s);
  } catch (e) {
    return '';
  }
}

/** Parser.js の normalizeText_ と同じ規則の正規化。 */
function recordAppPresetKey_(s) {
  return s.normalize('NFKC').replace(/　/g, ' ').toUpperCase().trim();
}

/** groups の表示順で、正規化して code と一致する最初の表記1つだけの新しい配列。なければ []。引数は変えない。 */
function presetSelection(groups, code) {
  if (typeof code !== 'string') return [];
  var want = recordAppPresetKey_(code);
  if (want === '' || !Array.isArray(groups)) return [];
  for (var g = 0; g < groups.length; g++) {
    var group = groups[g];
    if (group === null || typeof group !== 'object' || !Array.isArray(group.locations)) continue;
    for (var i = 0; i < group.locations.length; i++) {
      var loc = group.locations[i];
      if (typeof loc === 'string' && recordAppPresetKey_(loc) === want) return [loc];
    }
  }
  return [];
}

/** 自分の取り消せる記録の一覧の要求。 */
function buildMineRequest(idToken) {
  return { action: 'mine', idToken: idToken };
}

/** 取り消しの要求。値は一覧の項目のまま（item は変えない。time・label は含めない）。 */
function buildCancelRequest(idToken, item) {
  return { action: 'cancel', idToken: idToken, row: item.row, receivedAt: item.receivedAt, locationCode: item.locationCode };
}

/** 取り消せたときグループへ送る文、それ以外は null。 */
function buildCancelNoticeText(response) {
  if (!recordAppIsCancelOk_(response)) return null;
  var c = response.cancelled;
  if (c.label === '' || c.time === '') return null;
  return CANCEL_NOTICE_PREFIX + c.label + '（' + c.time + ' の記録）';
}

/** 自分の取り消せる記録の一覧の応答（MINE_OK）の形なら true。 */
function isMineResponse(data) {
  if (data === null || typeof data !== 'object' || data.result !== 'ok' || !Array.isArray(data.records)) return false;
  for (var i = 0; i < data.records.length; i++) {
    var r = data.records[i];
    if (r === null || typeof r !== 'object') return false;
    if (typeof r.row !== 'number' || !Number.isInteger(r.row) || r.row < 2) return false;
    if (typeof r.receivedAt !== 'string' || typeof r.locationCode !== 'string' ||
      typeof r.time !== 'string' || typeof r.label !== 'string') return false;
  }
  return true;
}

/** CANCEL_OK の形か。 */
function recordAppIsCancelOk_(data) {
  if (data === null || typeof data !== 'object' || data.result !== 'ok' || typeof data.message !== 'string') return false;
  var c = data.cancelled;
  return c !== null && typeof c === 'object' && typeof c.time === 'string' && typeof c.label === 'string';
}

/** 依頼した人・依頼先の欄の値を送る形にする（文字列でなければ空。制御文字は半角スペースにし、前後の空白を除く）。 */
function requestPersonValue(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

/**
 * 除草の依頼の要求（locations はコピー。引数は変えない）。
 * requester・requestee は空でない文字列のときだけ、この順に付ける（2引数なら付けない）。
 */
function buildRequestBody(idToken, locations, requester, requestee) {
  var body = { action: 'request', idToken: idToken, locations: Array.isArray(locations) ? locations.slice() : [] };
  if (typeof requester === 'string' && requester !== '') body.requester = requester;
  if (typeof requestee === 'string' && requestee !== '') body.requestee = requestee;
  return body;
}

/**
 * REQUEST_OK の形か（result が ok、message が文字列、requested・already・rejected が文字列の配列）。
 * requester・requestee は両方ないか、requester が空でない文字列で requestee が文字列のときだけ通す。
 */
function recordAppIsRequestOk_(data) {
  if (data === null || typeof data !== 'object' || data.result !== 'ok' || typeof data.message !== 'string') return false;
  if (!recordAppIsStringArray_(data.requested) || !recordAppIsStringArray_(data.already) || !recordAppIsStringArray_(data.rejected)) return false;
  if (data.requester === undefined && data.requestee === undefined) return true;
  return typeof data.requester === 'string' && data.requester !== '' && typeof data.requestee === 'string';
}

/** 依頼できた場所があるときグループへ送る文、それ以外は null。依頼した人があれば（依頼した人→依頼先）か（依頼した人より）を付ける。 */
function buildRequestNoticeText(response) {
  if (!recordAppIsRequestOk_(response) || response.requested.length === 0) return null;
  var TR = RECORD_APP_REQUEST_TEXT;
  var text = REQUEST_NOTICE_PREFIX + response.requested.join('・') + TR.noticeTail;
  if (response.requester === undefined) return text;
  return text + '（' + response.requester + (response.requestee !== '' ? TR.arrow + response.requestee : TR.fromTail) + '）';
}

/** 自分の取り消せる依頼の一覧の要求。 */
function buildRequestMineBody(idToken) {
  return { action: 'requestMine', idToken: idToken };
}

/** 依頼の取り消しの要求。値は一覧の項目のまま（item は変えない。time・label は含めない）。 */
function buildRequestCancelBody(idToken, item) {
  return { action: 'requestCancel', idToken: idToken, row: item.row, receivedAt: item.receivedAt, locationCode: item.locationCode };
}

/** 依頼を取り消せたときグループへ送る文、それ以外は null。 */
function buildRequestCancelNoticeText(response) {
  if (!recordAppIsCancelOk_(response)) return null;
  var c = response.cancelled;
  if (c.label === '' || c.time === '') return null;
  return CANCEL_NOTICE_PREFIX + c.label + '（' + c.time + '）';
}

/** 自分の取り消せる依頼の一覧の応答（REQUEST_MINE_OK）の形なら true（項目の形は MINE_OK と同じ）。 */
function isRequestMineResponse(data) {
  if (data === null || typeof data !== 'object') return false;
  return isMineResponse({ result: data.result, records: data.requests });
}

// ---- 画面（ブラウザのときだけ動く） ----

function recordAppIsStringArray_(a) {
  if (!Array.isArray(a)) return false;
  for (var i = 0; i < a.length; i++) if (typeof a[i] !== 'string') return false;
  return true;
}

/** FORM_OK の形か。 */
function recordAppIsForm_(data) {
  if (data.result !== 'ok' || typeof data.name !== 'string') return false;
  if (!Array.isArray(data.groups) || !recordAppIsStringArray_(data.methods)) return false;
  for (var i = 0; i < data.groups.length; i++) {
    var g = data.groups[i];
    if (g === null || typeof g !== 'object' || typeof g.label !== 'string' || !recordAppIsStringArray_(g.locations)) return false;
  }
  if (data.states !== undefined && !recordAppIsStringArray_(data.states)) return false;
  if (data.drugMethod !== undefined && typeof data.drugMethod !== 'string') return false;
  if (data.drugs !== undefined && !recordAppIsStringArray_(data.drugs)) return false;
  if (data.parts !== undefined && !recordAppIsStringArray_(data.parts)) return false;
  if (data.previous !== undefined && !recordAppIsPreviousList_(data.previous)) return false;
  if (data.request !== undefined && data.request !== true) return false;
  if (data.requestees !== undefined && (!recordAppIsStringArray_(data.requestees) || data.request !== true)) return false;
  if (data.mapUrl !== undefined && !isMapUrl(data.mapUrl)) return false;
  if (data.memberName !== undefined && (typeof data.memberName !== 'string' || data.requestees === undefined)) return false;
  return true;
}

/** 前回の記録の一覧（{ location, text } の配列）の形か。 */
function recordAppIsPreviousList_(a) {
  if (!Array.isArray(a)) return false;
  for (var i = 0; i < a.length; i++) {
    var p = a[i];
    if (p === null || typeof p !== 'object' || typeof p.location !== 'string' || typeof p.text !== 'string') return false;
  }
  return true;
}

/** RECORD_OK の形か。 */
function recordAppIsRecordOk_(data) {
  return data.result === 'ok' && typeof data.message === 'string' && Array.isArray(data.recorded);
}

/** ホームの画面（LINE の外のブラウザで開いたとき・?go=home）の文言。 */
var RECORD_APP_HOME_TEXT = {
  title: 'ホーム',
  stockHeading: '在庫',
  stockList: '在庫を見る',
  stock: '入庫出庫',
  history: '入出庫の履歴',
  weedHeading: '除草',
  record: '除草を記録',
  map: '除草マップ',
  back: 'ホームへ'
};

/**
 * URL のクエリの go の値を読む（readGoMap と同じ読み方）。go がなければ liff.state の中の go を読む。
 * 値がちょうど1個ならその字、ほかは ''。例外を投げない。
 */
function recordAppGo_(search) {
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
    return list.length === 1 && typeof list[0] === 'string' ? list[0] : '';
  } catch (e) {
    return '';
  }
}

/** T62 URL のクエリに from=naelog がちょうど1個あるか（なえログの画面にはめ込んで開いた）。例外を投げない。 */
function recordAppFromNaelog_(search) {
  try {
    if (typeof search !== 'string' || typeof URLSearchParams !== 'function') return false;
    var list = new URLSearchParams(search).getAll('from');
    return list.length === 1 && list[0] === 'naelog';
  } catch (e) {
    return false;
  }
}

/**
 * T62 なえログの合言葉を、はめ込んだ親の画面（なえログ。同じサイト）から受け取る。Promise で文字列を返す（受け取れなければ ''）。
 * 親に { type: 'naelog-ready' } を送り、親が { type: 'naelog-token', token } を返す。同じサイトの親からの返事だけを受け取る。
 * はめ込まれていない・5秒たっても返事がない・形がおかしい → ''。例外を投げない。
 */
function recordAppAskNaelog_(win) {
  return new Promise(function (resolve) {
    var done = false;
    function finish(t) {
      if (done) return;
      done = true;
      try {
        win.removeEventListener('message', onMessage);
      } catch (e) {
        // 外せなくても続ける
      }
      resolve(t);
    }
    function onMessage(ev) {
      try {
        if (!ev || ev.origin !== win.location.origin || ev.source !== win.parent) return;
        var d = ev.data;
        if (!d || d.type !== 'naelog-token' || typeof d.token !== 'string') return;
        finish(/^[A-Za-z0-9_-]{1,2000}\.[A-Za-z0-9_-]{1,200}$/.test(d.token) ? d.token : '');
      } catch (e) {
        // 読めない返事は無視する
      }
    }
    try {
      if (!win.parent || win.parent === win) {
        finish('');
        return;
      }
      win.addEventListener('message', onMessage);
      win.parent.postMessage({ type: 'naelog-ready' }, win.location.origin);
      win.setTimeout(function () { finish(''); }, 5000);
    } catch (e) {
      finish('');
    }
  });
}

function recordAppStart_() {
  var root = document.getElementById('app');
  // T62 なえログの画面にはめ込んで開いたとき（?from=naelog）：なえログの合言葉で使う
  var naelogMode = recordAppFromNaelog_(typeof window !== 'undefined' && window.location ? window.location.search : '');
  var naelogToken = '';
  var T = RECORD_APP_TEXT;
  var TC = RECORD_APP_CANCEL_TEXT;
  var config = typeof RECORD_APP_CONFIG !== 'undefined' ? RECORD_APP_CONFIG : null;
  var TS = RECORD_APP_STATE_TEXT;
  var TD = RECORD_APP_DETAIL_TEXT;
  var state = { idToken: '', name: '', groups: [], methods: [], selected: [], range: [], method: '', sending: false, error: '', mine: [], cancelling: false, stateOptions: [], states: [],
    drugMethod: '', drugs: [], parts: [], previous: null, detailsOpen: false, drug: '', ratioText: '', part: '',
    request: false, requesting: false, requestMine: [], requestCancelling: false, requestees: null, requestFrom: '', requestTo: '',
    mapUrl: null, mapError: '', requestSelected: [],
    memberName: null, memberEditing: false, memberSaving: false, memberStatus: '', memberStatusError: false,
    memo: false, memos: Object.create(null) };
  /** いま出ている送信ボタン（倍率の入力のたびに disabled だけを更新する）。 */
  var sendButton = null;
  /** いま出ている「自分の名前」の枠（登録の応答のときこの枠の中だけを作り直す）。 */
  var memberCard = null;
  /** いま出ている下の帯の選択中の文（名前の登録の応答のときこの文だけを更新する）。 */
  var selectionLine = null;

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

  function clear() {
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(el('h1', 'title', T.title));
  }

  function showMessage(text) {
    clear();
    root.appendChild(el('p', 'message', text));
  }

  /**
   * 記録画面の要求を送り、{ ok: true, data } か { ok: false } を返す。
   * T72 なえログの中で開いて Supabase のログインがあるときは、Supabase で受ける（weed-sb.js）。受けない・読めないときは GAS へ。
   * gasOnly（地図を開くときの FORM）は GAS だけ（地図の URL は GAS が持つ）。
   */
  function post(body, gasOnly) {
    var sb = gasOnly !== true && typeof weedSbProcess === 'function' ? weedSbProcess(body) : null;
    if (sb) return sb.then(function (r) { return r || postGas(body); }, function () { return { ok: false }; });
    return postGas(body);
  }

  /** GAS へ POST し、{ ok: true, data } か { ok: false } を返す（失敗・2xx 以外・JSON でない・時間切れは同じ扱い）。 */
  function postGas(body) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, RECORD_APP_TIMEOUT_MS);
    return fetch(config.apiUrl + '?route=record', {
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

  function selectionText() {
    var locs = orderedSelection(state.groups, state.selected);
    return T.selectedPrefix + (locs.length ? locs.join('・') : T.noLocation) + '／' +
      (state.range.length ? state.range.join('・') : T.rangeWhole) + '／' +
      (state.method !== '' ? state.method : T.noMethod) +
      (state.stateOptions.length >= 1 && state.states.length === 0 ? '／' + TS.missing : '') +
      (memberMissing() ? '／' + RECORD_APP_MEMBER_TEXT.missing : '') +
      (memoMissing() ? '／' + RECORD_APP_MEMO_TEXT.missing : '') +
      (memoTooLong() ? '／' + RECORD_APP_MEMO_TEXT.tooLong : '');
  }

  function choiceButton(text, isSelected, onClick) {
    var b = button(text, 'choice' + (isSelected ? ' selected' : ''), onClick);
    b.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    b.disabled = state.sending;
    return b;
  }

  /** FORM に memo: true があるとき「詳しく」（場所ごとのメモ）を出す。 */
  function hasDetails() {
    return state.memo;
  }

  /** 薬剤・倍率の欄を出すか（薬剤の手段が選ばれていて、薬剤の選択肢があるとき）。 */
  function drugShown() {
    return state.drugMethod !== '' && state.drugs.length >= 1 && state.method === state.drugMethod;
  }

  /** 送信できるか（既存の条件＋状態の選択肢があれば1つ以上＋薬剤・倍率の欄が出ているときは薬剤と正しい倍率＋「自分の名前」の枠が出ていれば登録済み＋メモが30文字まで＋メモの欄が出ていれば選んだ場所すべてにメモ）。 */
  function ready() {
    if (!canSend(state.selected, state.method)) return false;
    if (state.stateOptions.length >= 1 && state.states.length === 0) return false;
    if (memberMissing()) return false;
    if (memoTooLong()) return false;
    if (memoMissing()) return false;
    return !drugShown() || (state.drug !== '' && parseRatio(state.ratioText) !== null);
  }

  /** 場所以外の選択・入力（場所ごとのメモを含む）とエラーを外す。 */
  function clearChoices() {
    state.memos = Object.create(null);
    state.range = [];
    state.method = '';
    state.states = [];
    state.drug = '';
    state.ratioText = '';
    state.part = '';
    state.error = '';
  }

  function renderStates(card) {
    card.appendChild(el('h2', 'heading', TS.heading));
    var states = el('div', 'choices state-choices');
    state.stateOptions.forEach(function (s) {
      states.appendChild(choiceButton(s, state.states.indexOf(s) >= 0, function () {
        if (state.sending) return;
        state.states = toggleLocation(state.states, s);
        state.error = '';
        renderSelect();
      }));
    });
    card.appendChild(states);
    card.appendChild(el('p', 'note', TS.note));
  }

  /** 倍率のエラーの行を、入力が空でなく読めないときだけ出す（その場で更新）。 */
  function updateRatioError(area) {
    while (area.firstChild) area.removeChild(area.firstChild);
    if (state.ratioText !== '' && parseRatio(state.ratioText) === null) area.appendChild(el('p', 'status error', TD.ratioError));
  }

  function renderDrug(card) {
    card.appendChild(el('h2', 'heading', TD.drugHeading));
    var drugs = el('div', 'choices drug-choices');
    state.drugs.forEach(function (d) {
      drugs.appendChild(choiceButton(d, state.drug === d, function () {
        if (state.sending) return;
        state.drug = state.drug === d ? '' : d;
        state.error = '';
        renderSelect();
      }));
    });
    card.appendChild(drugs);
    card.appendChild(el('h2', 'heading', TD.ratioHeading));
    var input = el('input', 'ratio');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('inputmode', 'numeric');
    input.pattern = '[0-9]*';
    input.autocomplete = 'off';
    input.maxLength = 5;
    input.setAttribute('aria-label', TD.ratioHeading);
    input.style.width = '100%';
    input.style.height = '48px';
    input.style.fontSize = '18px';
    input.value = state.ratioText;
    input.disabled = state.sending;
    var errorArea = el('div');
    input.addEventListener('input', function () {
      if (state.sending) return;
      state.ratioText = String(input.value);
      updateRatioError(errorArea);
      if (sendButton !== null) sendButton.disabled = state.sending || !ready();
    });
    card.appendChild(input);
    card.appendChild(el('p', 'note', TD.ratioNoteHead + state.drugMethod + TD.ratioNoteTail));
    card.appendChild(errorArea);
    updateRatioError(errorArea);
  }

  /** 場所ごとのメモの欄を出すか（「詳しく」があり、FORM に memo: true があるとき）。 */
  function memoShown() {
    return hasDetails() && state.memo;
  }

  /** その場所のメモ（文字にし、制御文字を半角の空白に替え、前後の空白を除いたもの）。 */
  function memoText(loc) {
    var v = state.memos[loc];
    return (v === undefined ? '' : String(v)).replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  }

  /** 送る場所（場所の枠の並び）のうちメモが空でないものの { location, text } の配列（欄が出ないときは []）。 */
  function memoList() {
    var out = [];
    if (!memoShown()) return out;
    orderedSelection(state.groups, state.selected).forEach(function (loc) {
      var text = memoText(loc);
      if (text !== '') out.push({ location: loc, text: text });
    });
    return out;
  }

  /** 選んだ場所のメモに30文字を越えるものがあるか。 */
  function memoTooLong() {
    if (!memoShown()) return false;
    var locs = orderedSelection(state.groups, state.selected);
    for (var i = 0; i < locs.length; i++) {
      if (memoText(locs[i]).length > MEMO_MAX_LENGTH) return true;
    }
    return false;
  }

  /** メモの欄が出ていて、選んだ場所にメモが空のものがあるか（空白・制御文字だけも空）。 */
  function memoMissing() {
    if (!memoShown()) return false;
    var locs = orderedSelection(state.groups, state.selected);
    for (var i = 0; i < locs.length; i++) {
      if (memoText(locs[i]) === '') return true;
    }
    return false;
  }

  /** 応答の memos が { location: 文字列, text: 文字列 } の配列か。 */
  function memoIsList(a) {
    if (!Array.isArray(a)) return false;
    for (var i = 0; i < a.length; i++) {
      var m = a[i];
      if (m === null || typeof m !== 'object' || typeof m.location !== 'string' || typeof m.text !== 'string') return false;
    }
    return true;
  }

  /** 「全部完了」のボタンの選択の形を、その場所のメモに合わせる。 */
  function memoMark(b, loc) {
    var isSelected = memoText(loc) === RECORD_APP_MEMO_TEXT.done;
    b.className = 'choice' + (isSelected ? ' selected' : '') + ' memo-done';
    b.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  }

  /** 「詳しく」の場所ごとのメモの欄（入れても「全部完了」を押しても作り直さない）。 */
  function renderMemo(card) {
    var TM = RECORD_APP_MEMO_TEXT;
    card.appendChild(el('h2', 'heading', TM.heading));
    var locs = orderedSelection(state.groups, state.selected);
    if (locs.length === 0) {
      card.appendChild(el('p', 'note', TM.noPlace));
      return;
    }
    locs.forEach(function (loc) {
      var row = el('div', 'memo-row');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      row.style.marginTop = '8px';
      var place = el('span', 'memo-place', loc);
      place.style.flex = '0 0 auto';
      place.style.maxWidth = '35%';
      place.style.overflowWrap = 'anywhere';
      var input = el('input', 'memo');
      input.type = 'text';
      input.placeholder = TM.placeholder;
      input.maxLength = MEMO_MAX_LENGTH;
      input.autocomplete = 'off';
      input.setAttribute('aria-label', loc + TM.labelTail);
      input.value = state.memos[loc] === undefined ? '' : String(state.memos[loc]);
      input.disabled = state.sending;
      input.style.flex = '1 1 auto';
      input.style.minWidth = '0';
      input.style.height = '48px';
      input.style.fontSize = '18px';
      var done = button(TM.done, 'choice memo-done', function () {
        if (state.sending) return;
        state.memos[loc] = memoText(loc) === TM.done ? '' : TM.done;
        input.value = state.memos[loc];
        memoMark(done, loc);
        updateReady();
      });
      memoMark(done, loc);
      done.disabled = state.sending;
      done.style.flex = '0 0 auto';
      input.addEventListener('input', function () {
        state.memos[loc] = String(input.value);
        memoMark(done, loc);
        updateReady();
      });
      row.appendChild(place);
      row.appendChild(input);
      row.appendChild(done);
      card.appendChild(row);
    });
    card.appendChild(el('p', 'note', TM.note));
  }

  /** メモの枠（開け閉めはなく、いつも場所ごとのメモの欄を出す）。 */
  function renderDetails(card) {
    renderMemo(card);
  }

  /** 「自分の名前」の枠を出すか（FORM に memberName と requestees があり、候補も登録もない場合を除く）。 */
  function memberShown() {
    if (state.memberName === null || state.requestees === null) return false;
    return !(state.requestees.length === 0 && state.memberName === '');
  }

  /** 「自分の名前」の枠が出ていて、まだ登録していないか（このときは除草の記録を送れない）。 */
  function memberMissing() {
    return memberShown() && state.memberName === '';
  }

  /** 「自分の名前」の枠の中を作り直す（登録している＝1行・登録していない・変えている途中）。 */
  function renderMember(card) {
    var TM = RECORD_APP_MEMBER_TEXT;
    while (card.firstChild) card.removeChild(card.firstChild);
    if (state.memberName !== '' && !state.memberEditing) {
      card.style.padding = '6px 12px';
      var row = el('div', 'member-row');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      var current = el('span', 'member-current', TM.currentHead + state.memberName);
      current.style.flex = '1 1 auto';
      current.style.minWidth = '0';
      current.style.overflowWrap = 'anywhere';
      row.appendChild(current);
      if (state.requestees.length >= 1) {
        var change = button(TM.change, 'again member-change', function () {
          if (state.memberSaving || state.sending) return;
          state.memberEditing = true;
          state.memberStatus = '';
          renderMember(card);
        });
        change.style.flex = '0 0 auto';
        change.style.minHeight = '44px';
        change.style.padding = '4px 16px';
        change.disabled = state.memberSaving || state.sending;
        row.appendChild(change);
      }
      card.appendChild(row);
    } else {
      card.style.padding = '';
      card.appendChild(el('h2', 'heading', TM.heading));
      card.appendChild(el('p', 'note', TM.note));
      var names = el('div', 'choices member-choices');
      state.requestees.forEach(function (name) {
        var b = choiceButton(name, state.memberName === name, function () {
          saveMember(card, name);
        });
        b.disabled = state.memberSaving || state.sending;
        names.appendChild(b);
      });
      card.appendChild(names);
      if (state.memberName !== '') {
        var cancel = button(TM.cancel, 'reset member-cancel', function () {
          if (state.memberSaving || state.sending) return;
          state.memberEditing = false;
          state.memberStatus = '';
          renderMember(card);
        });
        cancel.disabled = state.memberSaving || state.sending;
        card.appendChild(cancel);
      }
    }
    if (state.memberSaving) card.appendChild(el('p', 'status', TM.saving));
    else if (state.memberStatus !== '') card.appendChild(el('p', state.memberStatusError ? 'status error' : 'status', state.memberStatus));
  }

  /** member を1回だけ送る（記録の選択・エラーの文は変えず、応答の後は送信のボタンと選択中の文だけを更新する。FORM を送り直さない）。 */
  function saveMember(card, name) {
    if (state.memberSaving || state.sending) return;
    state.memberSaving = true;
    state.memberStatus = '';
    renderMember(card);
    post({ action: 'member', idToken: state.idToken, name: name }).then(function (r) {
      state.memberSaving = false;
      if (r.ok && r.data.result === 'ok' && typeof r.data.memberName === 'string' && typeof r.data.message === 'string') {
        state.memberName = r.data.memberName;
        state.memberEditing = false;
        state.memberStatus = r.data.message;
        state.memberStatusError = false;
      } else if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
        state.memberStatus = r.data.message;
        state.memberStatusError = true;
      } else {
        state.memberStatus = RECORD_APP_MEMBER_TEXT.unknown;
        state.memberStatusError = true;
      }
      if (memberCard !== null) renderMember(memberCard);
      updateReady();
    }).catch(function () {
      state.memberSaving = false;
      state.memberStatus = RECORD_APP_MEMBER_TEXT.unknown;
      state.memberStatusError = true;
      if (memberCard !== null) renderMember(memberCard);
      updateReady();
    });
  }

  /** 送信のボタンの disabled と下の帯の選択中の文だけを今の状態に合わせる（ほかの要素は作り直さない）。 */
  function updateReady() {
    if (sendButton !== null) sendButton.disabled = state.sending || !ready();
    if (selectionLine !== null) selectionLine.textContent = selectionText();
  }

  function renderSelect() {
    clear();
    sendButton = null;
    memberCard = null;
    selectionLine = null;
    var details = hasDetails();
    // T65 なえログの画面にはめ込んで開いたときは、「地図を見る」「除草を依頼する」を出さない（地図は なえログの上の帯の「マップ」で開く）
    if (!naelogMode && state.mapUrl !== null) {
      var mapRow = el('div', 'action-row');
      var mapOpen = button(RECORD_APP_MAP_TEXT.open, 'again map-open', function () {
        openMap();
      });
      mapOpen.disabled = state.sending;
      mapRow.appendChild(mapOpen);
      root.appendChild(mapRow);
    }
    if (state.mapError !== '') root.appendChild(el('p', 'status error', state.mapError));
    if (!naelogMode && state.request) {
      var requestRow = el('div', 'action-row');
      var requestPageOpen = button(RECORD_APP_REQUEST_TEXT.pageOpen, 'again request-page-open', function () {
        if (state.sending) return;
        openRequestPage();
      });
      requestPageOpen.disabled = state.sending;
      requestRow.appendChild(requestPageOpen);
      root.appendChild(requestRow);
    }

    if (memberShown()) {
      memberCard = el('div', 'card card-member');
      root.appendChild(memberCard);
      renderMember(memberCard);
    }

    var placeCard = el('div', 'card card-place');
    root.appendChild(placeCard);
    placeCard.appendChild(el('h2', 'heading', T.locationsHeading));
    state.groups.forEach(function (g) {
      if (g.locations.length === 0) return;
      placeCard.appendChild(el('h3', 'group-label', g.label));
      var box = el('div', 'choices');
      g.locations.forEach(function (loc) {
        box.appendChild(choiceButton(loc, state.selected.indexOf(loc) >= 0, function () {
          if (state.sending) return;
          state.selected = toggleLocation(state.selected, loc);
          if (state.selected.indexOf(loc) < 0) delete state.memos[loc];
          state.error = '';
          renderSelect();
        }));
      });
      placeCard.appendChild(box);
    });

    if (state.previous !== null && state.selected.length >= 1) {
      var prev = el('div', 'previous');
      previousLines(state.previous, orderedSelection(state.groups, state.selected)).forEach(function (line) {
        prev.appendChild(el('p', 'note', line));
      });
      placeCard.appendChild(prev);
    }

    var methodCard = el('div', 'card card-method');
    root.appendChild(methodCard);
    methodCard.appendChild(el('h2', 'heading', T.methodsHeading));
    var methods = el('div', 'choices');
    state.methods.forEach(function (m) {
      methods.appendChild(choiceButton(m, state.method === m, function () {
        if (state.sending) return;
        state.method = state.method === m ? '' : m;
        if (state.method !== state.drugMethod) {
          state.drug = '';
          state.ratioText = '';
        }
        state.error = '';
        renderSelect();
      }));
    });
    methodCard.appendChild(methods);

    if (drugShown()) renderDrug(methodCard);

    if (state.stateOptions.length >= 1) {
      var statesCard = el('div', 'card card-states');
      root.appendChild(statesCard);
      renderStates(statesCard);
    }

    if (details) {
      var detailsCard = el('div', 'card card-details');
      root.appendChild(detailsCard);
      renderDetails(detailsCard);
    }

    root.appendChild(el('p', 'note', T.noticeInfo));

    var bar = el('div', 'actions');
    selectionLine = el('p', 'selection', selectionText());
    bar.appendChild(selectionLine);
    if (state.sending) bar.appendChild(el('p', 'status', T.sending));
    else if (state.error !== '') bar.appendChild(el('p', 'status error', state.error));
    var row = el('div', 'action-row');
    var reset = button(T.reset, 'reset', function () {
      if (state.sending) return;
      state.selected = [];
      clearChoices();
      renderSelect();
    });
    reset.disabled = state.sending;
    row.appendChild(reset);
    var send = button(T.send, 'send', onSend);
    send.disabled = state.sending || !ready();
    sendButton = send;
    row.appendChild(send);
    bar.appendChild(row);
    var cancelRow = el('div', 'action-row');
    var cancelOpen = button(TC.open, 'again cancel-open', function () {
      if (state.sending) return;
      openCancelList();
    });
    cancelOpen.disabled = state.sending;
    cancelRow.appendChild(cancelOpen);
    root.appendChild(cancelRow);
    root.appendChild(bar);
  }

  /** 地図を LINE の中のブラウザで開く（mapUrl は openWindow に渡すだけ）。失敗の文が変わったときだけ作り直す。 */
  function openMap() {
    if (state.mapUrl === null || state.sending) return;
    var opened = false;
    // T64 分かっている名前（登録した「自分の名前」があればそれ、なければ表示名）を地図に渡す（地図の「現場の声」のボタンに付く。なければ何も足さない）
    var mapBy = recordAppMapBy_(typeof state.memberName === 'string' && state.memberName !== '' ? state.memberName : state.name);
    // T62 なえログの画面にはめ込んで開いたとき：別の窓を開かず、この枠の中で地図に切り替える（戻るのは なえログの上の帯のタブで）
    if (naelogMode) {
      try {
        window.location.assign(state.mapUrl + '&panel=float' + mapBy);
        opened = true;
      } catch (e) {
        opened = false;
      }
      var nextNaelog = opened ? '' : RECORD_APP_MAP_TEXT.failed;
      if (nextNaelog === state.mapError) return;
      state.mapError = nextNaelog;
      renderSelect();
      return;
    }
    try {
      if (typeof liff.openWindow === 'function') {
        liff.openWindow({ url: state.mapUrl + mapBy, external: false });
        opened = true;
      }
    } catch (e) {
      opened = false;
    }
    var next = opened ? '' : RECORD_APP_MAP_TEXT.failed;
    if (next === state.mapError) return;
    state.mapError = next;
    renderSelect();
  }

  function onSend() {
    if (state.sending || !ready()) return;
    var details = { previous: state.previous !== null };
    if (state.part !== '') details.part = state.part;
    if (drugShown()) {
      details.drug = state.drug;
      details.ratio = parseRatio(state.ratioText);
    }
    state.sending = true;
    state.error = '';
    renderSelect();
    var locations = orderedSelection(state.groups, state.selected);
    var range = state.range.slice();
    var states = orderedStates(state.stateOptions, state.states);
    var body = buildRequest('record', state.idToken, locations, state.method, range, states, details);
    var memos = memoList();
    if (memos.length >= 1) body.memos = memos;
    post(body).then(function (r) {
      state.sending = false;
      if (r.ok && recordAppIsRecordOk_(r.data)) {
        updatePrevious(r.data.previous);
        renderResult(r.data, range, states, details, memos);
        return;
      }
      if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') state.error = r.data.message;
      else state.error = T.sendUnknown;
      renderSelect();
    }).catch(function () {
      state.sending = false;
      state.error = T.sendUnknown;
      renderSelect();
    });
  }

  /** 送った範囲と応答の range が同じ並びか。 */
  function sameRange(sent, got) {
    if (!Array.isArray(got) || got.length !== sent.length) return false;
    for (var i = 0; i < sent.length; i++) if (got[i] !== sent[i]) return false;
    return true;
  }

  /** RECORD_OK の previous で、その場所の前回の記録の行を差し替える（ない場所は加える）。 */
  function updatePrevious(list) {
    if (state.previous === null || !recordAppIsPreviousList_(list)) return;
    var next = state.previous.slice();
    list.forEach(function (p) {
      var item = { location: p.location, text: p.text };
      for (var i = 0; i < next.length; i++) {
        if (next[i].location === p.location) {
          next[i] = item;
          return;
        }
      }
      next.push(item);
    });
    state.previous = next;
  }

  /** 送った部位・薬剤と倍率のどれかが応答と一致しなければ true。 */
  function detailsMissing(sent, data) {
    if (sent.part !== undefined && data.part !== sent.part) return true;
    if (sent.drug !== undefined && (data.drug !== sent.drug || data.ratio !== sent.ratio)) return true;
    return false;
  }

  function renderResult(data, sentRange, sentStates, sentDetails, sentMemos) {
    clear();
    root.appendChild(el('p', 'result', data.message));
    if (sentRange.length >= 1 && !sameRange(sentRange, data.range)) {
      root.appendChild(el('p', 'status error', T.rangeNotRecorded));
    }
    if (sentStates.length >= 1 && !sameRange(sentStates, data.states)) {
      root.appendChild(el('p', 'status error', TS.notRecorded));
    }
    if (detailsMissing(sentDetails, data)) {
      root.appendChild(el('p', 'status error', TD.notRecorded));
    }
    if (sentMemos.length >= 1 && data.recorded.length >= 1 && !memoIsList(data.memos)) {
      root.appendChild(el('p', 'status error', RECORD_APP_MEMO_TEXT.notRecorded));
    }
    root.appendChild(el('p', 'note', T.noticeInfo));
    var noticeArea = el('div', 'notice-area');
    root.appendChild(noticeArea);
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(T.again, 'again', function () {
      clearChoices();
      renderSelect();
    }));
    row.appendChild(button(T.close, 'close', function () {
      liff.closeWindow();
    }));
    root.appendChild(row);
    var cancelRow = el('div', 'action-row');
    cancelRow.appendChild(button(TC.open, 'again cancel-open', openCancelList));
    root.appendChild(cancelRow);
    sendNotice(data, noticeArea);
  }

  function sendNotice(data, noticeArea) {
    var text = buildNoticeText(data);
    if (text === null) return;
    if (memoIsList(data.memos)) {
      data.memos.forEach(function (m) {
        if (data.recorded.indexOf(m.location) >= 0) text += '\n' + MEMO_LINE_PREFIX + m.location + ' ' + m.text;
      });
    }
    var type;
    try {
      var context = liff.getContext();
      type = context ? context.type : undefined;
    } catch (e) {
      type = undefined;
    }
    if (!shouldSendNotice(type)) return;
    Promise.resolve().then(function () {
      return liff.sendMessages([{ type: 'text', text: text }]);
    }).catch(function () {
      noticeArea.appendChild(el('p', 'status error', T.noticeFailed));
    });
  }

  // ---- 記録の取り消し ----

  /** 場所・範囲・手段の選択とエラーを全部解除して選ぶ画面へ（FORM を送り直さない）。 */
  function backToRecord() {
    state.selected = [];
    clearChoices();
    renderSelect();
  }

  function backRow() {
    var row = el('div', 'action-row');
    row.appendChild(button(TC.back, 'reset cancel-back', backToRecord));
    return row;
  }

  /** mine を送って一覧を開く（押したときだけ）。 */
  function openCancelList() {
    showMessage(T.loading);
    post(buildMineRequest(state.idToken)).then(function (r) {
      if (r.ok && isMineResponse(r.data)) {
        state.mine = r.data.records;
        renderCancelList();
        return;
      }
      showMessage(r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string' ? r.data.message : T.loadFailed);
      root.appendChild(backRow());
    }).catch(function () {
      showMessage(T.loadFailed);
      root.appendChild(backRow());
    });
  }

  function itemText(item) {
    return item.time + ' ' + item.label;
  }

  function renderCancelList() {
    clear();
    root.appendChild(el('h2', 'heading', TC.listHeading));
    root.appendChild(el('p', 'note', TC.listNote));
    root.appendChild(el('p', 'note', TC.noticeInfo));
    if (state.mine.length === 0) root.appendChild(el('p', 'message', TC.empty));
    state.mine.forEach(function (item) {
      var box = el('div');
      box.appendChild(el('p', 'result', itemText(item)));
      box.appendChild(button(TC.pick, 'again cancel-pick', function () {
        renderCancelConfirm(item);
      }));
      root.appendChild(box);
    });
    root.appendChild(backRow());
  }

  function renderCancelConfirm(item) {
    clear();
    root.appendChild(el('p', 'message', TC.confirm));
    root.appendChild(el('p', 'result', itemText(item)));
    var row = el('div', 'action-row');
    var no = button(TC.no, 'reset cancel-no', function () {
      if (state.cancelling) return;
      renderCancelList();
    });
    var yes = button(TC.yes, 'send cancel-yes', function () {
      if (state.cancelling) return;
      state.cancelling = true;
      no.disabled = true;
      yes.disabled = true;
      root.appendChild(el('p', 'status', TC.cancelling));
      post(buildCancelRequest(state.idToken, item)).then(function (r) {
        state.cancelling = false;
        renderCancelResult(r);
      }).catch(function () {
        state.cancelling = false;
        renderCancelResult({ ok: false });
      });
    });
    row.appendChild(no);
    row.appendChild(yes);
    root.appendChild(row);
  }

  function cancelResultRow() {
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(TC.more, 'again cancel-more', openCancelList));
    row.appendChild(button(TC.back, 'reset cancel-back', backToRecord));
    row.appendChild(button(T.close, 'close', function () {
      liff.closeWindow();
    }));
    return row;
  }

  function renderCancelResult(r) {
    clear();
    if (r.ok && recordAppIsCancelOk_(r.data)) {
      root.appendChild(el('p', 'result', r.data.message));
      root.appendChild(el('p', 'note', TC.noticeInfo));
      var noticeArea = el('div', 'notice-area');
      root.appendChild(noticeArea);
      root.appendChild(cancelResultRow());
      sendCancelNotice(r.data, noticeArea);
      return;
    }
    if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', TC.unknown));
    }
    root.appendChild(cancelResultRow());
  }

  function sendCancelNotice(data, noticeArea) {
    var text = buildCancelNoticeText(data);
    if (text === null) return;
    var type;
    try {
      var context = liff.getContext();
      type = context ? context.type : undefined;
    } catch (e) {
      type = undefined;
    }
    if (!shouldSendNotice(type)) return;
    Promise.resolve().then(function () {
      return liff.sendMessages([{ type: 'text', text: text }]);
    }).catch(function () {
      noticeArea.appendChild(el('p', 'status error', TC.noticeFailed));
    });
  }

  // ---- 除草の依頼 ----

  /** 記録画面の「除草を依頼する」から依頼の画面を開く（依頼の選択は毎回空から。記録画面の選択は変えない）。 */
  function openRequestPage() {
    state.requestSelected = [];
    renderRequestPage();
  }

  /** 依頼の側から記録画面に戻る（依頼の選択だけを外す。記録画面の選択・入力・エラーの文はそのまま。FORM を送り直さない）。 */
  function backFromRequest() {
    state.requestSelected = [];
    renderSelect();
  }

  /** 依頼の画面（場所を選んで「除草して！」。選択は state.requestSelected に持つ）。 */
  function renderRequestPage() {
    var TR = RECORD_APP_REQUEST_TEXT;
    clear();
    var card = el('div', 'card card-request');
    root.appendChild(card);
    card.appendChild(el('h2', 'heading', TR.heading));
    card.appendChild(el('p', 'note', TR.note));
    state.groups.forEach(function (g) {
      if (g.locations.length === 0) return;
      card.appendChild(el('h3', 'group-label', g.label));
      var box = el('div', 'choices');
      g.locations.forEach(function (loc) {
        box.appendChild(choiceButton(loc, state.requestSelected.indexOf(loc) >= 0, function () {
          if (state.sending) return;
          state.requestSelected = toggleLocation(state.requestSelected, loc);
          renderRequestPage();
        }));
      });
      card.appendChild(box);
    });
    var row = el('div', 'action-row');
    var open = button(TR.open, 'again request-open', function () {
      if (state.sending || state.requestSelected.length === 0) return;
      renderRequestConfirm();
    });
    open.disabled = state.sending || state.requestSelected.length === 0;
    row.appendChild(open);
    var cancelOpen = button(TR.cancelOpen, 'again request-cancel-open', function () {
      if (state.sending) return;
      openRequestList();
    });
    cancelOpen.disabled = state.sending;
    row.appendChild(cancelOpen);
    card.appendChild(row);
    card.appendChild(el('p', 'note', TR.noticeInfo));
    root.appendChild(requestBackRow());
  }

  /**
   * 依頼の確認の画面。「依頼する」で request を1回だけ送る。
   * FORM に requestees があるときだけ、依頼した人・依頼先の欄を出す（なければ欄なし）。
   */
  function renderRequestConfirm() {
    var TR = RECORD_APP_REQUEST_TEXT;
    var locations = orderedSelection(state.groups, state.requestSelected);
    var persons = state.requestees !== null;
    var fromInput = null;
    var toInput = null;
    var toChoices = null;
    clear();
    root.appendChild(el('p', 'message', TR.confirm));
    root.appendChild(el('p', 'result', locations.join('・')));
    if (persons) {
      root.appendChild(el('h2', 'heading', TR.fromHeading));
      fromInput = el('input', 'request-from');
      fromInput.type = 'text';
      fromInput.maxLength = 30;
      fromInput.autocomplete = 'off';
      fromInput.setAttribute('aria-label', TR.fromHeading);
      fromInput.style.width = '100%';
      fromInput.style.height = '48px';
      fromInput.style.fontSize = '18px';
      fromInput.value = state.requestFrom;
      fromInput.addEventListener('input', function () {
        if (state.requesting) return;
        state.requestFrom = String(fromInput.value);
      });
      root.appendChild(fromInput);
      root.appendChild(el('p', 'note', TR.fromNote));
      root.appendChild(el('h2', 'heading', TR.toHeading));
      if (state.requestees.length >= 1) {
        toChoices = el('div', 'choices');
        root.appendChild(toChoices);
      }
      toInput = el('input', 'request-to');
      toInput.type = 'text';
      toInput.maxLength = 30;
      toInput.autocomplete = 'off';
      toInput.setAttribute('aria-label', TR.toLabel);
      toInput.style.width = '100%';
      toInput.style.height = '48px';
      toInput.style.fontSize = '18px';
      toInput.value = state.requestTo;
      toInput.addEventListener('input', function () {
        if (state.requesting) return;
        state.requestTo = String(toInput.value);
        renderToChoices();
      });
      root.appendChild(toInput);
      root.appendChild(el('p', 'note', TR.toNote));
      renderToChoices();
    }
    root.appendChild(el('p', 'note', TR.noticeInfo));

    /** 依頼先のボタンを作り直す（欄の値と完全一致する名前だけ選択中。欄は作り直さない）。 */
    function renderToChoices() {
      if (toChoices === null) return;
      while (toChoices.firstChild) toChoices.removeChild(toChoices.firstChild);
      var current = requestPersonValue(state.requestTo);
      state.requestees.forEach(function (name) {
        var b = choiceButton(name, current === name, function () {
          if (state.requesting) return;
          state.requestTo = requestPersonValue(state.requestTo) === name ? '' : name;
          toInput.value = state.requestTo;
          renderToChoices();
        });
        b.disabled = state.requesting;
        toChoices.appendChild(b);
      });
    }

    var row = el('div', 'action-row');
    var no = button(TC.no, 'reset request-no', function () {
      if (state.requesting) return;
      renderRequestPage();
    });
    var yes = button(TR.yes, 'send request-yes', function () {
      if (state.requesting) return;
      var body;
      if (persons) {
        var from = requestPersonValue(state.requestFrom);
        if (from === requestPersonValue(state.name)) from = '';
        body = buildRequestBody(state.idToken, locations, from, requestPersonValue(state.requestTo));
      } else {
        body = buildRequestBody(state.idToken, locations);
      }
      state.requesting = true;
      no.disabled = true;
      yes.disabled = true;
      if (persons) {
        fromInput.disabled = true;
        toInput.disabled = true;
        renderToChoices();
      }
      root.appendChild(el('p', 'status', T.sending));
      post(body).then(function (r) {
        state.requesting = false;
        renderRequestResult(r);
      }).catch(function () {
        state.requesting = false;
        renderRequestResult({ ok: false });
      });
    });
    row.appendChild(no);
    row.appendChild(yes);
    root.appendChild(row);
  }

  function requestResultRow() {
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(TC.back, 'reset request-back', backFromRequest));
    row.appendChild(button(T.close, 'close', function () {
      liff.closeWindow();
    }));
    return row;
  }

  function renderRequestResult(r) {
    var TR = RECORD_APP_REQUEST_TEXT;
    clear();
    if (r.ok && recordAppIsRequestOk_(r.data)) {
      root.appendChild(el('p', 'result', r.data.message));
      root.appendChild(el('p', 'note', TR.noticeInfo));
      var noticeArea = el('div', 'notice-area');
      root.appendChild(noticeArea);
      root.appendChild(requestResultRow());
      sendGroupText(buildRequestNoticeText(r.data), noticeArea, TR.noticeFailed);
      return;
    }
    if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', TR.unknown));
    }
    root.appendChild(requestResultRow());
  }

  /** text が null でなく、グループのトークから開いたときだけ sendMessages を1回（失敗は noticeArea に failedText）。 */
  function sendGroupText(text, noticeArea, failedText) {
    if (text === null) return;
    var type;
    try {
      var context = liff.getContext();
      type = context ? context.type : undefined;
    } catch (e) {
      type = undefined;
    }
    if (!shouldSendNotice(type)) return;
    Promise.resolve().then(function () {
      return liff.sendMessages([{ type: 'text', text: text }]);
    }).catch(function () {
      noticeArea.appendChild(el('p', 'status error', failedText));
    });
  }

  function requestBackRow() {
    var row = el('div', 'action-row');
    row.appendChild(button(TC.back, 'reset request-back', backFromRequest));
    return row;
  }

  /** requestMine を送って取り消せる依頼の一覧を開く（押したときだけ）。 */
  function openRequestList() {
    showMessage(T.loading);
    post(buildRequestMineBody(state.idToken)).then(function (r) {
      if (r.ok && isRequestMineResponse(r.data)) {
        state.requestMine = r.data.requests;
        renderRequestList();
        return;
      }
      showMessage(r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string' ? r.data.message : T.loadFailed);
      root.appendChild(requestBackRow());
    }).catch(function () {
      showMessage(T.loadFailed);
      root.appendChild(requestBackRow());
    });
  }

  function renderRequestList() {
    var TR = RECORD_APP_REQUEST_TEXT;
    clear();
    root.appendChild(el('h2', 'heading', TR.listHeading));
    root.appendChild(el('p', 'note', TR.listNote));
    root.appendChild(el('p', 'note', TC.noticeInfo));
    if (state.requestMine.length === 0) root.appendChild(el('p', 'message', TR.empty));
    state.requestMine.forEach(function (item) {
      var box = el('div');
      box.appendChild(el('p', 'result', itemText(item)));
      box.appendChild(button(TC.pick, 'again request-cancel-pick', function () {
        renderRequestCancelConfirm(item);
      }));
      root.appendChild(box);
    });
    root.appendChild(requestBackRow());
  }

  function renderRequestCancelConfirm(item) {
    clear();
    root.appendChild(el('p', 'message', RECORD_APP_REQUEST_TEXT.cancelConfirm));
    root.appendChild(el('p', 'result', itemText(item)));
    var row = el('div', 'action-row');
    var no = button(TC.no, 'reset request-cancel-no', function () {
      if (state.requestCancelling) return;
      renderRequestList();
    });
    var yes = button(TC.yes, 'send request-cancel-yes', function () {
      if (state.requestCancelling) return;
      state.requestCancelling = true;
      no.disabled = true;
      yes.disabled = true;
      root.appendChild(el('p', 'status', TC.cancelling));
      post(buildRequestCancelBody(state.idToken, item)).then(function (r) {
        state.requestCancelling = false;
        renderRequestCancelResult(r);
      }).catch(function () {
        state.requestCancelling = false;
        renderRequestCancelResult({ ok: false });
      });
    });
    row.appendChild(no);
    row.appendChild(yes);
    root.appendChild(row);
  }

  function requestCancelResultRow() {
    var row = el('div', 'action-row result-actions');
    row.appendChild(button(TC.more, 'again request-cancel-more', openRequestList));
    row.appendChild(button(TC.back, 'reset request-back', backFromRequest));
    row.appendChild(button(T.close, 'close', function () {
      liff.closeWindow();
    }));
    return row;
  }

  function renderRequestCancelResult(r) {
    clear();
    if (r.ok && recordAppIsCancelOk_(r.data)) {
      root.appendChild(el('p', 'result', r.data.message));
      root.appendChild(el('p', 'note', TC.noticeInfo));
      var noticeArea = el('div', 'notice-area');
      root.appendChild(noticeArea);
      root.appendChild(requestCancelResultRow());
      sendGroupText(buildRequestCancelNoticeText(r.data), noticeArea, TC.noticeFailed);
      return;
    }
    if (r.ok && r.data.result !== 'ok' && typeof r.data.message === 'string') {
      root.appendChild(el('p', 'result', r.data.message));
    } else {
      root.appendChild(el('p', 'status error', TC.unknown));
    }
    root.appendChild(requestCancelResultRow());
  }

  /** FORM を読む。goMap（起動時の go=map）は確認が済んで選ぶ画面を出すときに1回だけ使う。 */
  function loadForm(preset, goMap) {
    post(buildFormBody(state.idToken), goMap === true).then(function (r) {
      if (!r.ok) {
        showMessage(T.loadFailed);
        return;
      }
      var data = r.data;
      if (data.result !== 'ok') {
        showMessage(typeof data.message === 'string' ? data.message : T.loadFailed);
        return;
      }
      if (!recordAppIsForm_(data)) {
        showMessage(T.loadFailed);
        return;
      }
      var count = 0;
      for (var i = 0; i < data.groups.length; i++) count += data.groups[i].locations.length;
      if (count === 0 || data.methods.length === 0) {
        showMessage(T.emptyMasters);
        return;
      }
      state.name = data.name;
      state.groups = data.groups;
      state.methods = data.methods;
      state.stateOptions = Array.isArray(data.states) ? data.states : [];
      state.states = [];
      state.drugMethod = typeof data.drugMethod === 'string' ? data.drugMethod : '';
      state.drugs = Array.isArray(data.drugs) ? data.drugs : [];
      state.parts = Array.isArray(data.parts) ? data.parts : [];
      state.previous = Array.isArray(data.previous) ? data.previous.slice() : null;
      state.request = data.request === true;
      state.requestees = Array.isArray(data.requestees) ? data.requestees.slice() : null;
      state.requestFrom = data.name;
      state.requestTo = '';
      state.detailsOpen = false;
      state.drug = '';
      state.ratioText = '';
      state.part = '';
      state.selected = presetSelection(data.groups, preset);
      state.mapUrl = data.mapUrl !== undefined ? data.mapUrl : null;
      // T62 なえログから開いたときは「自分の名前」の枠を出さない（人は、なえログのログインで決まっている）
      state.memberName = !naelogMode && typeof data.memberName === 'string' ? data.memberName : null;
      state.memberEditing = false;
      state.memberStatus = '';
      state.memo = data.memo === true;
      state.memos = Object.create(null);
      if (goMap === true && state.mapUrl === null) state.mapError = RECORD_APP_MAP_TEXT.missing;
      renderSelect();
      if (goMap === true && state.mapUrl !== null) openMap();
    }).catch(function () {
      showMessage(T.loadFailed);
    });
  }

  /** T74 なえログの枠の中で、地図の URL（&panel=float・名前を足して）に移る。移れたら true。 */
  function assignNaelogMap(mapUrl, name) {
    try {
      window.location.assign(mapUrl + '&panel=float' + recordAppMapBy_(name));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * T74 なえログの「マップ」（?go=map&from=naelog）：form を丸ごと読まず、地図の URL だけの要求（mapUrl）を送ってすぐ地図へ移る。
   * 同じタブで 10 分以内に開き直したときは、覚えた URL ですぐ移る（要求を送らない）。窓口が mapUrl を知らない（古い窓口で invalid）ときは、今までの form で開く。
   */
  function openNaelogMap(preset) {
    var store = recordAppSessionStore_();
    var subtle = typeof crypto !== 'undefined' && crypto ? crypto.subtle : null;
    recordAppTokenPrint_(state.idToken, subtle).then(function (print) {
      var kept = recordAppMapKeepRead_(store, print, Date.now());
      if (kept !== null && assignNaelogMap(kept.mapUrl, kept.name)) return null;
      return postGas(recordAppMapUrlBody_(state.idToken)).then(function (r) {
        if (!r.ok) {
          showMessage(T.loadFailed);
          return;
        }
        var data = r.data;
        if (data.result === 'invalid') {
          loadForm(preset, true);
          return;
        }
        if (data.result !== 'ok') {
          showMessage(typeof data.message === 'string' ? data.message : T.loadFailed);
          return;
        }
        if (!recordAppIsMapOnly_(data)) {
          showMessage(T.loadFailed);
          return;
        }
        if (data.mapUrl === undefined) {
          showMessage(RECORD_APP_MAP_TEXT.missing);
          return;
        }
        recordAppMapKeepWrite_(store, print, data.mapUrl, data.name, Date.now());
        if (!assignNaelogMap(data.mapUrl, data.name)) showMessage(T.loadFailed);
      });
    }).catch(function () {
      showMessage(T.loadFailed);
    });
  }

  /** LINE のアプリの外（PC のブラウザなど）で開いたときだけ true。分からないとき（関数がない・例外）は false。 */
  function isExternal() {
    if (naelogMode) return true;
    try {
      return typeof liff.isInClient === 'function' && liff.isInClient() === false;
    } catch (e) {
      return false;
    }
  }

  /** 同じページの ?go=<value> に移る（移れなくても画面はそのまま）。 */
  function goPage(value) {
    try {
      window.location.assign('?go=' + value + (naelogMode ? '&from=naelog' : ''));
    } catch (e) {
      // 移れなくても画面はそのまま
    }
  }

  /** ホームの画面（通信しない）。在庫と除草の枠に、それぞれの画面へのボタンを並べる。 */
  function renderHome() {
    var TH = RECORD_APP_HOME_TEXT;
    while (root.firstChild) root.removeChild(root.firstChild);
    document.title = TH.title;
    root.appendChild(el('h1', 'title', TH.title));
    var cards = [
      [TH.stockHeading, [[TH.stockList, 'stocklist'], [TH.stock, 'stock'], [TH.history, 'stockhistory']]],
      [TH.weedHeading, [[TH.record, 'record'], [TH.map, 'map']]]
    ];
    cards.forEach(function (c) {
      var card = el('div', 'card');
      card.appendChild(el('h2', 'heading', c[0]));
      c[1].forEach(function (x) {
        var b = button(x[0], 'again', function () { goPage(x[1]); });
        b.style.display = 'block';
        b.style.width = '100%';
        b.style.minHeight = '56px';
        b.style.fontSize = '20px';
        b.style.margin = '8px 0 0';
        card.appendChild(b);
      });
      root.appendChild(card);
    });
  }

  /** root の前に「ホームへ」のバーを1つ入れる（root の外なので、画面を作り直しても残る）。root に親がなければ出さない。 */
  function addHomeBar() {
    try {
      var parent = root.parentNode;
      if (!parent) return;
      var bar = el('div', 'home-bar');
      bar.style.maxWidth = '640px';
      bar.style.margin = '0 auto';
      bar.style.padding = '8px 12px 0';
      var b = button(RECORD_APP_HOME_TEXT.back, 'again', function () { goPage('home'); });
      b.style.minHeight = '44px';
      bar.appendChild(b);
      parent.insertBefore(bar, root);
    } catch (e) {
      // 出せなくても画面は出す
    }
  }

  if (!isValidConfig(config)) {
    showMessage(T.notConfigured);
    return;
  }
  showMessage(T.loading);
  Promise.resolve().then(function () {
    // T62 なえログの画面にはめ込んで開いたとき（?from=naelog）：LINE のログインをせず、なえログの合言葉を親の画面から受け取る
    if (naelogMode) return recordAppAskNaelog_(window).then(function (t) { naelogToken = t; });
    return liff.init({ liffId: config.liffId, withLoginOnExternalBrowser: true });
  }).then(function () {
    var token = naelogMode ? (naelogToken === '' ? '' : 'naelog.' + naelogToken) : liff.getIDToken();
    if (typeof token !== 'string' || token === '') {
      // T74 なえログにログインしていない（ログアウトした後）：覚えた地図の URL を消す
      if (naelogMode) recordAppMapKeepClear_(recordAppSessionStore_());
      showMessage(naelogMode ? T.naelogLogin : T.liffFailed);
      return;
    }
    state.idToken = token;
    var preset;
    var goMap;
    var stockMode;
    var go;
    try {
      var search = window.location.search;
      preset = readPresetLocation(search);
      goMap = readGoMap(search);
      stockMode = typeof stockAppMode === 'function' ? stockAppMode(search) : '';
      go = recordAppGo_(search);
    } catch (e) {
      preset = null;
      goMap = false;
      stockMode = '';
      go = '';
    }
    var external = isExternal();
    if (go === 'home') {
      renderHome();
      return;
    }
    if (go === 'stockhistory' && typeof stockAppStart === 'function') {
      if (external) addHomeBar();
      stockAppStart(root, config, token, 'stockhistory');
      return;
    }
    if (stockMode !== '' && typeof stockAppStart === 'function') {
      if (external) addHomeBar();
      stockAppStart(root, config, token, stockMode);
      return;
    }
    if (go === 'record') {
      if (external) addHomeBar();
      loadForm(preset, false);
      return;
    }
    if (goMap) {
      if (external) addHomeBar();
      // T74 なえログの「マップ」は地図の URL だけを読む。LINE から開いたときは今までどおり form（地図の窓の後ろに記録の画面を残す）
      if (naelogMode) openNaelogMap(preset);
      else loadForm(preset, true);
      return;
    }
    if (external && preset === null) {
      renderHome();
      return;
    }
    if (external) addHomeBar();
    loadForm(preset, goMap);
  }, function () {
    showMessage(T.liffFailed);
  }).catch(function () {
    showMessage(T.liffFailed);
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    isValidConfig: isValidConfig,
    toggleLocation: toggleLocation,
    orderedSelection: orderedSelection,
    canSend: canSend,
    buildRequest: buildRequest,
    buildNoticeText: buildNoticeText,
    shouldSendNotice: shouldSendNotice,
    NOTICE_PREFIX: NOTICE_PREFIX,
    toggleRange: toggleRange,
    RANGE_DIRECTIONS: RANGE_DIRECTIONS,
    readPresetLocation: readPresetLocation,
    presetSelection: presetSelection
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  recordAppStart_();
}
