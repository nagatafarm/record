/**
 * stock-sb.js — T71 なえログの中で開いた在庫の画面は、在庫を Supabase から直接読み書きする（窓口を通さないので速い）。
 *
 * - 使うのは、なえログの合言葉で開いた（idToken が naelog. で始まる）ときで、なえログが Supabase のログイン（localStorage の
 *   naelog.sb）を持っていて、sb-config.js に Supabase の住所と公開用のキーがあるときだけ。どれかが欠ければ、今までどおり窓口へ送る。
 * - 計算と決まり（一覧・要発注・自分の記録・履歴・応答の文）は、窓口と同じ stock-core.js（src/Stock.js の写し）で作る。
 *   書く・取り消すは、Supabase の関数（stock_append・stock_cancel）が、日時・名前・二重の記録・24時間を確かめて書く。
 * - 読むときに Supabase とつながらない・社員の表にいないときは、窓口へ送る（窓口も Supabase を読む）。
 *   書く・取り消すときに失敗したら、窓口へは送り直さない（二重に書かないため）。
 * - 品目・種類・名前などの現場の情報を、このファイルに書かない。キー・合言葉をログに出さない。
 */

var STOCK_SB_SESSION_KEY = 'naelog.sb';
var STOCK_SB_READS = ['stockList', 'stockMine', 'stockHistory'];
var STOCK_SB_WRITES = ['stockRecord', 'stockBatch', 'stockCancel'];
var STOCK_SB_TIMEOUT_MS = 20000;
var STOCK_SB_URL_PATTERN = /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/;
var STOCK_SB_MOVES = { '入庫': 'in', '出庫': 'out', '棚卸': 'count', '発注': 'order', '棚卸完了': 'done' };

/** sb-config.js の設定（住所と公開用のキー）。形が違えば null。 */
function stockSbConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return null;
  if (typeof cfg.url !== 'string' || !STOCK_SB_URL_PATTERN.test(cfg.url)) return null;
  if (typeof cfg.key !== 'string' || !/^[A-Za-z0-9._-]{20,400}$/.test(cfg.key)) return null;
  return { url: cfg.url, key: cfg.key };
}

/** localStorage の Supabase のログイン。形が違えば null。例外を投げない。 */
function stockSbReadSession(storage) {
  try {
    var s = JSON.parse(storage.getItem(STOCK_SB_SESSION_KEY) || 'null');
    if (!s || typeof s.access_token !== 'string' || typeof s.refresh_token !== 'string') return null;
    return s;
  } catch (e) {
    return null;
  }
}

/** Supabase の返事のログインを、localStorage に入れる形にする（expires_at がなければ expires_in から）。 */
function stockSbSessionOf(d, nowSec) {
  if (!d || typeof d.access_token !== 'string' || typeof d.refresh_token !== 'string') return null;
  var exp = typeof d.expires_at === 'number' ? d.expires_at : nowSec + (typeof d.expires_in === 'number' ? d.expires_in : 3600);
  return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: exp };
}

/** この要求を Supabase で受けるか（純粋）。 */
function stockSbWants(body, cfg, session, core) {
  if (!body || typeof body !== 'object' || cfg === null || session === null || !core) return false;
  if (typeof body.idToken !== 'string' || body.idToken.indexOf('naelog.') !== 0) return false;
  return STOCK_SB_READS.indexOf(body.action) !== -1 || STOCK_SB_WRITES.indexOf(body.action) !== -1;
}

/**
 * Supabase で在庫の要求1件を処理する。env：{ cfg, storage, fetch, now, core }（試しのときに差し替える）。
 * 受けない要求 → null（同期）。受けた要求 → Promise（{ ok: true, data } | { ok: false } | null＝窓口へ送る）。
 */
function stockSbProcess(body, env) {
  var e = env || {
    cfg: stockSbConfig(typeof STOCK_SB_CONFIG !== 'undefined' ? STOCK_SB_CONFIG : null),
    storage: typeof localStorage !== 'undefined' ? localStorage : null,
    fetch: typeof fetch === 'function' ? fetch.bind(window) : null,
    now: function () { return Date.now(); },
    core: typeof window !== 'undefined' ? window.STOCK_CORE : null
  };
  var session = e.storage ? stockSbReadSession(e.storage) : null;
  if (!e.fetch || !stockSbWants(body, e.cfg, session, e.core)) return null;
  var isWrite = STOCK_SB_WRITES.indexOf(body.action) !== -1;
  var core = e.core;

  function call(path, init) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, STOCK_SB_TIMEOUT_MS) : null;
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
      var s = r.status === 200 ? stockSbSessionOf(r.data, nowSec) : null;
      try {
        if (s) e.storage.setItem(STOCK_SB_SESSION_KEY, JSON.stringify(s));
        else if (r.status === 400 || r.status === 401) e.storage.removeItem(STOCK_SB_SESSION_KEY);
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
      if (r.status !== 200 || r.data === null) {
        var err = new Error('rpc ' + name + ' ' + r.status);
        err.denied = r.status === 401 || r.status === 403;
        throw err;
      }
      return r.data;
    });
  }

  var PENDING = { pending: true };
  return freshSession().then(function (s) {
    if (!s) return null;
    return rpc(s.access_token, 'stock_values', {}).then(function (snap) {
      var me = snap && snap.me && typeof snap.me.name === 'string' && typeof snap.me.userId === 'string' ? snap.me : null;
      if (!me) return null;
      var req = core.parseRequest({ postData: { contents: JSON.stringify(body) } });
      if (req === null) return { ok: true, data: { result: 'invalid', message: '画面を開き直してください' } };
      var lib = core.lib();
      var nowMs = e.now();
      var answer = null;   // 書く・取り消すの Supabase の答え（1回目は null）
      var asked = null;    // 1回目に Stock.js が書こうとしたもの
      function sheetValues(name) {
        return snap.sheets && Object.prototype.hasOwnProperty.call(snap.sheets, name) && Array.isArray(snap.sheets[name]) ? snap.sheets[name] : null;
      }
      function appendRows(sheetName, rows, check) {
        if (answer === null) {
          asked = { kind: 'append', sheet: sheetName, rows: rows };
          throw PENDING;
        }
        if (answer.status === 'ok' && Array.isArray(answer.values)) return { status: 'ok', values: answer.values };
        if (answer.status === 'duplicated') return { status: 'duplicated', indexes: answer.indexes };
        return { status: 'not_ready' };
      }
      var deps = {
        getKindValues: function () { return Array.isArray(snap.kinds) ? { status: 'ok', values: snap.kinds } : { status: 'no_sheet' }; },
        getSheetValues: sheetValues,
        appendRecordRow: function (sheetName, row, check) { return appendRows(sheetName, [row], check); },
        appendRecordRows: appendRows,
        cancelRecordRow: function (sheetName, row, mark, check) {
          if (answer === null) {
            var r = check(core.arrange(sheetValues(sheetName)));
            if (!r || r.status !== 'ok') return r;
            asked = { kind: 'cancel', sheet: sheetName, row: row, item: r.item };
            throw PENDING;
          }
          if (answer.status === 'ok' && Array.isArray(answer.values)) return { status: 'ok', item: asked.item, values: answer.values };
          return { status: answer.status === 'already' || answer.status === 'expired' || answer.status === 'not_ready' ? answer.status : 'not_found' };
        }
      };
      function run() {
        var prepared = core.prepare(deps);
        if (prepared.response) return prepared.response;
        var kinds = prepared.kinds;
        if (req.action === 'stockList') return core.list(kinds, me.name, nowMs, deps);
        if (req.action === 'stockMine') return core.mine(kinds, me.userId, nowMs, deps, lib);
        if (req.action === 'stockHistory') return core.history(kinds, nowMs, deps, lib);
        if (req.action === 'stockRecord') return core.record(kinds, req, me.name, me.userId, nowMs, deps, lib);
        if (req.action === 'stockBatch') return core.batch(kinds, req, me.name, me.userId, nowMs, deps, lib);
        return core.cancel(kinds, req, me.name, me.userId, nowMs, deps, lib);
      }
      try {
        return { ok: true, data: run() };
      } catch (x) {
        if (x !== PENDING) return { ok: true, data: core.error() };
      }
      // 書く・取り消す：Supabase の関数に頼み、その答えでもう1回同じ処理をして応答を作る
      var ask;
      if (asked.kind === 'append') {
        var move = STOCK_SB_MOVES[String(asked.rows[0][3])];
        ask = rpc(s.access_token, 'stock_append', {
          p_sheet: asked.sheet, p_move: move,
          p_entries: asked.rows.map(function (r) { return { item: r[2], count: r[4] }; })
        });
      } else {
        ask = rpc(s.access_token, 'stock_cancel', {
          p_sheet: asked.sheet, p_row: asked.row, p_at: asked.item.recordedAt, p_item: asked.item.item
        });
      }
      return ask.then(function (a) {
        answer = a && typeof a === 'object' ? a : { status: 'error' };
        try {
          return { ok: true, data: run() };
        } catch (y) {
          return { ok: true, data: core.error() };
        }
      }, function () {
        return { ok: false };
      });
    }, function (err) {
      // 読めない（つながらない・社員の表にいない）：窓口へ送る
      return null;
    });
  }).then(function (x) { return x; }, function () {
    // ログインを新しくできない・思わぬ失敗：読むなら窓口へ、書くなら失敗（窓口へ送り直さない）
    return isWrite ? { ok: false } : null;
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { stockSbConfig: stockSbConfig, stockSbReadSession: stockSbReadSession, stockSbSessionOf: stockSbSessionOf, stockSbWants: stockSbWants, stockSbProcess: stockSbProcess };
}
