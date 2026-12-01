/**
 * weed-sb.js — T72 なえログの中で開いた除草の画面は、「記録する」の画面（form）・自分の記録（mine）を Supabase から直接読み、
 * 記録（record）・取り消し（cancel）を Supabase の関数で直接書く（窓口を通さないので速い）。
 *
 * - 使うのは、なえログの合言葉で開いた（idToken が naelog. で始まる）ときで、なえログが Supabase のログイン（localStorage の
 *   naelog.sb）を持っていて、sb-config.js に Supabase の住所と公開用のキー（在庫と同じ STOCK_SB_CONFIG）があるときだけ。
 *   どれかが欠ければ、今までどおり窓口へ送る。依頼・名前の登録・地図（form の mapUrl）は窓口へ送る。
 * - 計算と決まり（場所の区切り・前回の記録・二重・取り消しの判定・応答の文）は、窓口と同じ weed-core.js（src の写し）で作る。
 *   書く・取り消すは、Supabase の関数（weed_append_record・weed_cancel_record）が、日時・名前・ユーザーIDを決めて書く。
 *   記録は、読んだときの「記録」の版を送る。ほかの書き込みと重なった（stale）ら、読み直して二重を判定し直す（3回まで）。
 * - 読むときに Supabase とつながらない・社員の表にいない・スイッチが off（store_off）のときは、窓口へ送る。
 *   書く・取り消すときに失敗したら、窓口へは送り直さない（二重に書かないため）。スイッチが off（書いていない）なら窓口へ。
 * - 場所・人の名前などの現場の情報を、このファイルに書かない。キー・合言葉をログに出さない。
 */

var WEED_SB_SESSION_KEY = 'naelog.sb';
var WEED_SB_READS = ['form', 'mine'];
var WEED_SB_WRITES = ['record', 'cancel'];
var WEED_SB_TIMEOUT_MS = 20000;
var WEED_SB_TRIES = 3;
var WEED_SB_URL_PATTERN = /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/;
var WEED_SB_AT_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
/** recordFormSteps_ の LIFF の確かめの代わり（なえログの合言葉と Supabase の社員の表で確かめ済みの人だけが来る） */
var WEED_SB_CHANNEL = '0';
var WEED_SB_GROUP = 'naelog';

/** sb-config.js の設定（住所と公開用のキー）。形が違えば null。 */
function weedSbConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return null;
  if (typeof cfg.url !== 'string' || !WEED_SB_URL_PATTERN.test(cfg.url)) return null;
  if (typeof cfg.key !== 'string' || !/^[A-Za-z0-9._-]{20,400}$/.test(cfg.key)) return null;
  return { url: cfg.url, key: cfg.key };
}

/** localStorage の Supabase のログイン。形が違えば null。例外を投げない。 */
function weedSbReadSession(storage) {
  try {
    var s = JSON.parse(storage.getItem(WEED_SB_SESSION_KEY) || 'null');
    if (!s || typeof s.access_token !== 'string' || typeof s.refresh_token !== 'string') return null;
    return s;
  } catch (e) {
    return null;
  }
}

/** Supabase の返事のログインを、localStorage に入れる形にする（expires_at がなければ expires_in から）。 */
function weedSbSessionOf(d, nowSec) {
  if (!d || typeof d.access_token !== 'string' || typeof d.refresh_token !== 'string') return null;
  var exp = typeof d.expires_at === 'number' ? d.expires_at : nowSec + (typeof d.expires_in === 'number' ? d.expires_in : 3600);
  return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: exp };
}

/** この要求を Supabase で受けるか（純粋）。 */
function weedSbWants(body, cfg, session, core) {
  if (!body || typeof body !== 'object' || cfg === null || session === null || !core) return false;
  if (typeof body.idToken !== 'string' || body.idToken.indexOf('naelog.') !== 0) return false;
  return WEED_SB_READS.indexOf(body.action) !== -1 || WEED_SB_WRITES.indexOf(body.action) !== -1;
}

/** Supabase の日時の字（日本の時刻 'yyyy-MM-dd HH:mm:ss'）→ エポックミリ秒。形が違えば null（純粋）。 */
function weedSbAtMs(at) {
  var m = typeof at === 'string' ? WEED_SB_AT_PATTERN.exec(at) : null;
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) - 9, Number(m[5]), Number(m[6]));
}

/**
 * Supabase で除草の要求1件を処理する。env：{ cfg, storage, fetch, now, core }（試しのときに差し替える）。
 * 受けない要求 → null（同期）。受けた要求 → Promise（{ ok: true, data } | { ok: false } | null＝窓口へ送る）。
 */
function weedSbProcess(body, env) {
  var e = env || {
    cfg: weedSbConfig(typeof STOCK_SB_CONFIG !== 'undefined' ? STOCK_SB_CONFIG : null),
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    fetch: typeof fetch === 'function' ? fetch.bind(window) : null,
    now: function () { return Date.now(); },
    core: typeof window !== 'undefined' ? window.WEED_CORE : null
  };
  var session = e.storage ? weedSbReadSession(e.storage) : null;
  if (!e.fetch || !weedSbWants(body, e.cfg, session, e.core)) return null;
  var isWrite = WEED_SB_WRITES.indexOf(body.action) !== -1;
  var core = e.core;

  function call(path, init) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, WEED_SB_TIMEOUT_MS) : null;
    if (controller) init.signal = controller.signal;
    return e.fetch(e.cfg.url + path, init).then(function (res) {
      return res.text().then(function (text) {
        if (timer) clearTimeout(timer);
        var data = null;
        try { data = JSON.parse(text); } catch (x) { data = null; }
        return { status: res.status, data: data };
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }
  /** 期限の近いログインを新しくする。新しくできなければ null。 */
  function freshSession() {
    var nowSec = Math.floor(e.now() / 1000);
    if (typeof session.expires_at === 'number' && session.expires_at - 60 > nowSec) return Promise.resolve(session);
    return call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: e.cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then(function (r) {
      var s = r.status === 200 ? weedSbSessionOf(r.data, nowSec) : null;
      try {
        if (s) e.storage.setItem(WEED_SB_SESSION_KEY, JSON.stringify(s));
        else if (r.status === 400 || r.status === 401) e.storage.removeItem(WEED_SB_SESSION_KEY);
      } catch (x) { /* 入れられなくても進む */ }
      return s;
    });
  }
  function rpc(token, name, args) {
    return call('/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: e.cfg.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      if (r.status !== 200 || r.data === null || typeof r.data !== 'object') throw new Error('rpc ' + name + ' ' + r.status);
      return r.data;
    });
  }
  /** 社員の値（weed_values）として使えるか。使えない（store_off・形が違う・「記録」がない・社員でない）→ null。 */
  function usable(snap) {
    if (!snap || snap.status !== 'ok' || !snap.sheets || typeof snap.sheets !== 'object' || !snap.vers || typeof snap.vers !== 'object') return null;
    if (!Array.isArray(snap.sheets['記録'])) return null;
    var me = snap.me;
    if (!me || typeof me.name !== 'string' || me.name === '' || typeof me.userId !== 'string' || !/^U[0-9a-f]{32}$/.test(me.userId)) return null;
    return snap;
  }

  var PENDING = { pending: true };
  return freshSession().then(function (s) {
    if (!s) return null;
    var token = s.access_token;
    return rpc(token, 'weed_values', {}).then(function (first) {
      var snap0 = usable(first);
      if (snap0 === null) return null;
      var req = core.parseRequest({ postData: { contents: JSON.stringify(body) } });
      if (req === null) return { ok: true, data: core.invalid() };

      /** snap の値で、窓口と同じ手順（recordFormSteps_）を1回行う。書く・取り消すときは、1回目は Supabase に頼む前で止まる。 */
      function attempt(snap, n) {
        var me = snap.me;
        var nowMs = e.now();
        var answer = null;   // 書く・取り消すの Supabase の答え（1回目は null）
        var asked = null;    // 1回目に書こうとしたもの
        var lib = core.lib();
        lib.parseSettingValues = function () { return { notifyGroupId: WEED_SB_GROUP }; };
        function run(name, ms) {
          var book = core.makeBook(snap);
          var deps = {
            getChannelId: function () { return WEED_SB_CHANNEL; },
            now: function () { return ms; },
            verifyIdToken: function () { return { ok: true, userId: me.userId, name: name }; },
            getSettingValues: function () { return null; },
            getGroupMember: function () { return { ok: true, member: true, displayName: name }; },
            getMasters: core.readMasters,
            getRecordValues: core.readRecordValues,
            getStateOptions: core.readStateOptions,
            getFormExtras: core.readFormExtras,
            appendRecordRows: function (rows, select) {
              if (answer !== null) return asked.indexes;
              var indexes = core.planAppend(book, rows, select);
              if (indexes.length === 0) return indexes;   // みな二重：書かない（窓口と同じ）
              asked = { kind: 'append', indexes: indexes, rows: indexes.map(function (i) { return rows[i]; }) };
              throw PENDING;
            },
            cancelRecordRow: function (row, mark, check) {
              if (answer !== null) {
                if (answer.status !== 'ok') return { status: answer.status };
                var item = asked.r.item;
                if (typeof answer.row === 'number') item.row = answer.row;
                return asked.r;
              }
              var r = core.planCancel(book, check);
              if (!r || r.status !== 'ok') return r;
              asked = { kind: 'cancel', r: r };
              throw PENDING;
            }
          };
          core.use(book);
          try {
            return core.steps(req, deps, lib);
          } finally {
            core.use(null);
          }
        }
        try {
          return Promise.resolve({ ok: true, data: run(me.name, nowMs) });
        } catch (x) {
          if (x !== PENDING) return Promise.resolve({ ok: true, data: core.error() });
        }
        // 書く・取り消す：Supabase の関数に頼み、その答えでもう1回同じ手順を行って応答を作る
        var ask = asked.kind === 'append'
          ? rpc(token, 'weed_append_record', { p_ver: snap.vers['記録'], p_rows: asked.rows })
          : rpc(token, 'weed_cancel_record', { p_row: asked.r.item.row, p_received_at: asked.r.item.receivedAt, p_location: asked.r.item.locationCode });
        return ask.then(function (a) {
          if (a.status === 'store_off') return null;   // 書いていない：窓口へ
          if (asked.kind === 'append' && a.status === 'stale') {
            if (n >= WEED_SB_TRIES) return { ok: true, data: core.error() };
            return rpc(token, 'weed_values', {}).then(function (next) {
              var snap2 = usable(next);
              if (snap2 === null) return { ok: false };
              return attempt(snap2, n + 1);
            }, function () { return { ok: false }; });
          }
          if (asked.kind === 'append' && a.status !== 'ok') return { ok: true, data: core.error() };
          if (asked.kind === 'cancel' && ['ok', 'not_found', 'already', 'expired', 'not_ready'].indexOf(a.status) === -1) return { ok: true, data: core.error() };
          answer = a;
          var name = asked.kind === 'append' && typeof a.name === 'string' && a.name !== '' ? a.name : me.name;
          var ms = asked.kind === 'append' && weedSbAtMs(a.at) !== null ? weedSbAtMs(a.at) : nowMs;
          try {
            return { ok: true, data: run(name, ms) };
          } catch (y) {
            return { ok: true, data: core.error() };
          }
        }, function () {
          return { ok: false };
        });
      }
      return attempt(snap0, 1);
    }, function () {
      // 読めない（つながらない・社員の表にいない）：窓口へ送る
      return null;
    });
  }).then(function (x) { return x; }, function () {
    // ログインを新しくできない・思わぬ失敗：読むなら窓口へ、書くなら失敗（窓口へ送り直さない）
    return isWrite ? { ok: false } : null;
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { weedSbConfig: weedSbConfig, weedSbReadSession: weedSbReadSession, weedSbSessionOf: weedSbSessionOf, weedSbWants: weedSbWants, weedSbAtMs: weedSbAtMs, weedSbProcess: weedSbProcess };
}
