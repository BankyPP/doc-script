/* โพยหมอ — single-page app (hash routes)
   #/ · #/kb[/<แท็บ>?to=|/ward[/<วอร์ด>]|/skills|/symp[/<บท>?to=]|/approach/<id>] (ลิงก์เก่า #/preclinic, #/clinic ส่งต่อมาที่นี่) · #/diseases?q=&ward=&sys=&type=&gen=&onset=&prog=&seen=&e= · #/disease/<id> · #/exam?t=&src= · #/nl[/board|notes|exams|settings] · #/topics[/<id>/sum/<หน้า>|/<id>/practice?m=] · #/account */
(function () {
  'use strict';
  var C = window.POY_CONFIG, SYS = window.POY_SYSTEMS, OTHER = window.POY_OTHER;
  var CLI = window.POY_CLINIC, NLD = window.POY_NL || { notes: [] };
  var app = document.getElementById('app');

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return ('000' + n).slice(-4); }
  /* ค่าที่ซิงก์เข้าบัญชี (API key ไม่ซิงก์ — อยู่ในเบราว์เซอร์นั้นเท่านั้น) */
  var SYNC_KEYS = ['recent', 'quiz', 'level', 'count', 'engine', 'model', 'nlset', 'topicset', 'topicq', 'topicst', 'maiok', 'maifmtok'];
  function rawGet(k, d) { try { var v = localStorage.getItem('poy-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function rawSet(k, v) { try { localStorage.setItem('poy-' + k, JSON.stringify(v)); } catch (e) { } }
  var LS = {
    get: rawGet,
    set: function (k, v) {
      rawSet(k, v);
      if (SYNC_KEYS.indexOf(k) >= 0) { var ts = rawGet('ts', {}); ts[k] = Date.now(); rawSet('ts', ts); schedulePush(); }
    },
    del: function (k) { try { localStorage.removeItem('poy-' + k); } catch (e) { } }
  };

  /* ---------- บัญชี (Firebase — ใช้โปรเจกต์เดียวกับคลังข้อสอบเก่า MDCU) ---------- */
  var FB = null, fbFail = false, syncState = 'local', authErr = '';
  function fbOn() { return !!(window.POY_CONFIG.firebase && window.POY_CONFIG.firebase.apiKey); }
  /* ---------- รหัสเข้าเว็บ (soft lock เหมือนคลังข้อสอบเก่า) ---------- */
  var gateOk = false;
  /* เครื่องที่เชื่อถือ = เคยกดเข้าสู่ระบบในโพยหมอเองเท่านั้น (ล็อกอินค้างจากคลังข้อสอบเก่าไม่นับ) */
  /* รอบ reset (gate.r): //toggle pw reset เพิ่มเลขนี้ → เครื่องที่ยืนยันไว้รอบก่อนต้องใส่รหัสใหม่ (ไม่ log out) */
  function gateR() { var g = window.POY_CONFIG.gate; return (g && +g.r) || 0; }
  function devTrusted() { try { var v = localStorage.getItem('poy-trusted'); return v === 'r' + gateR() || (gateR() === 0 && v === '1'); } catch (e) { return false; } }
  function markTrusted() { try { localStorage.setItem('poy-trusted', 'r' + gateR()); } catch (e) { } }
  /* ใส่รหัสแล้วจำไว้จนปิดแท็บ (sessionStorage) */
  function passTok() { var g = window.POY_CONFIG.gate; return g && g.h ? g.h + ':' + gateR() : ''; }
  function gatePassed() { try { return sessionStorage.getItem('poy-pass') === passTok(); } catch (e) { return false; } }
  function markPassed() { try { sessionStorage.setItem('poy-pass', passTok()); } catch (e) { } }
  /* API key ใส่ได้ที่เดียว = หน้าบัญชี และขึ้นให้ใส่เฉพาะตอนล็อกอินอยู่ + ยืนยันเครื่องนี้แล้ว (ผู้ใช้สั่ง 29 ธ.ค. 2026, ทวทว) · คลัง NL / Compre ใช้ key เดียวกัน (poy-apikey)
     key ที่เคยใส่ไว้ในคลัง NL / Compre ก่อนหน้านี้ ย้ายมารวมเอง */
  ['bank-nl-v1-ai', 'bank-compre-v1-ai'].forEach(function (k) { var o = rawGet(k, null); if (o && o.key) { if (!rawGet('apikey', '')) rawSet('apikey', o.key); rawSet(k, { model: o.model || '' }); } });
  var keyDraft = null;   /* ที่พิมพ์ค้างในช่อง key — หน้าบัญชีวาดใหม่ระหว่างซิงก์ ไม่ให้หาย */
  function keyOK() { return !!(FB && FB.user) && devTrusted(); }
  function keyNote(key) {
    return '<span class="note" style="display:block;margin-top:10px">' + (key ? 'ใช้ key ที่บันทึกไว้ในเครื่องนี้แล้ว · <a href="#/account">แก้ / ลบที่หน้าบัญชี</a>' : 'ยังไม่มี key — <a href="#/account">ใส่ API key ที่หน้าบัญชี</a>' + (keyOK() ? '' : ' (ช่องใส่ key จะขึ้นเมื่อเข้าสู่ระบบและยืนยันเครื่องนี้แล้ว)')) + '</span>';
  }
  function gateOn() { var g = window.POY_CONFIG.gate; return !!(g && g.on && g.h) && !gateOk && !gatePassed() && !devTrusted(); }
  function gateHash(t) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode((window.POY_CONFIG.gate.salt || '') + t)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function renderGate() {
    document.body.classList.add('gated');
    document.title = window.POY_CONFIG.title;
    app.innerHTML = '<form class="gate" id="gateF" autocomplete="off"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' +
      '<input class="field" type="password" id="gateIn" placeholder="รหัสผ่าน" aria-label="รหัสผ่าน" autocomplete="off"><button class="btn" type="submit">เข้าเว็บ</button><p class="warn" id="gateErr" hidden>รหัสไม่ถูกต้อง</p></form>';
    var i = document.getElementById('gateIn'); setTimeout(function () { i.focus(); }, 50);
    document.getElementById('gateF').addEventListener('submit', function (e) {
      e.preventDefault();
      gateHash(i.value).then(function (h) { return h === window.POY_CONFIG.gate.h; }, function () { return false; }).then(function (ok) {
        if (ok) { gateOk = true; markPassed(); render(false); } else { document.getElementById('gateErr').hidden = false; i.value = ''; i.focus(); }
      });
    });
  }

  function fbRef() { return FB.fs.doc(FB.db, 'poymor', FB.user.uid, 'data', 'state'); }
  function who(u) {
    var dom = window.POY_CONFIG.userDomain || '', e = (u && u.email) || '';
    return dom && e.slice(-dom.length) === dom ? e.slice(0, -dom.length) : (e || (u && u.displayName) || '');
  }
  function toEmail(x) {
    x = String(x || '').trim(); if (x.indexOf('@') >= 0) return x;
    var n = x.toLowerCase(); if (!/^[a-z0-9._-]{3,30}$/.test(n)) throw { code: 'bad-username' };
    return n + window.POY_CONFIG.userDomain;
  }
  function errMsg(e) {
    var c = (e && e.code) || '';
    return ({
      'bad-username': 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9, จุด, ขีด ยาว 3–30 ตัว',
      'auth/invalid-email': 'ชื่อผู้ใช้หรืออีเมลไม่ถูกต้อง', 'auth/missing-password': 'กรุณาใส่รหัสผ่าน',
      'auth/weak-password': 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัว',
      'auth/email-already-in-use': 'ชื่อผู้ใช้/อีเมลนี้มีคนใช้แล้ว ถ้าเป็นของคุณให้กดเข้าสู่ระบบ',
      'auth/invalid-credential': 'ชื่อผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง', 'auth/wrong-password': 'ชื่อผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง',
      'auth/user-not-found': 'ยังไม่มีบัญชีนี้ ให้กดสมัครใหม่', 'auth/too-many-requests': 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่',
      'auth/popup-closed-by-user': 'ปิดหน้าต่าง Google ก่อนเข้าสู่ระบบเสร็จ', 'auth/network-request-failed': 'เชื่อมต่ออินเทอร์เน็ตไม่ได้',
      'auth/unauthorized-domain': 'โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase (Authentication → Settings → Authorized domains)',
      'permission-denied': 'Firestore ไม่อนุญาต — ตรวจ rules ของ poymor'
    })[c] || ((e && e.message) || 'เกิดข้อผิดพลาด');
  }
  function paintAcct() {
    var b = document.getElementById('acct'); if (!b) return;
    if (!fbOn()) { b.hidden = true; return; }
    b.hidden = false;
    var u = FB && FB.user;
    var dot = !u ? 'var(--rule-3)' : syncState === 'error' ? 'var(--sienna)' : syncState === 'saving' ? 'var(--ochre, #C9952E)' : 'var(--moss)';
    b.innerHTML = '<span class="dot" style="background:' + dot + '"></span>' + (u ? esc(who(u) || 'บัญชีของฉัน') : 'เข้าสู่ระบบ');
    b.title = !u ? 'บันทึกในเบราว์เซอร์นี้ — เข้าสู่ระบบเพื่อใช้หลายเครื่อง' : syncState === 'error' ? 'ซิงก์ไม่สำเร็จ — ยังบันทึกในเครื่องนี้' : syncState === 'saving' ? 'กำลังบันทึก…' : 'บันทึกในบัญชีแล้ว';
    if (route().name === 'account') render(true);
  }
  function mergeRemote(data) {
    var lts = rawGet('ts', {}), rts = (data && data.ts) || {}, v = (data && data.v) || {}, changed = [], needPush = false;
    SYNC_KEYS.forEach(function (k) {
      var r = rts[k] || 0, l = lts[k] || 0, hasLocal = localStorage.getItem('poy-' + k) != null;
      if (r > l && v[k] != null) { try { rawSet(k, JSON.parse(v[k])); lts[k] = r; changed.push(k); } catch (e) { } }
      else if (hasLocal && (l > r || !v.hasOwnProperty(k))) { if (!l) lts[k] = 1; needPush = true; }
    });
    rawSet('ts', lts);
    if (changed.length) {
      var n = route().name;
      if ((n === '' && changed.indexOf('recent') >= 0) || n === 'exam') render(true);
      else if (n === 'nl' && changed.indexOf('nlset') >= 0) {
        var ae = document.activeElement;
        if (!(ae && ae.closest && ae.closest('#nlset'))) render(true);
      }
    }
    return needPush;
  }
  var pushT = null;
  function schedulePush() {
    if (!FB || !FB.user) return;
    clearTimeout(pushT); syncState = 'saving'; paintAcct();
    pushT = setTimeout(pushNow, 1200);
  }
  function pushNow() {
    clearTimeout(pushT);
    if (!FB || !FB.user) return Promise.resolve();
    var v = {}; SYNC_KEYS.forEach(function (k) { var s = localStorage.getItem('poy-' + k); if (s != null) v[k] = s; });
    syncState = 'saving'; paintAcct();
    return FB.fs.setDoc(fbRef(), { v: v, ts: rawGet('ts', {}), u: FB.fs.serverTimestamp() }).then(function () { syncState = 'cloud'; paintAcct(); })
      .catch(function (e) { console.warn(e); syncState = 'error'; authErr = errMsg(e); paintAcct(); });
  }
  var unsub = null;
  function initFB() {
    if (!fbOn()) { paintAcct(); return; }
    var b = 'https://www.gstatic.com/firebasejs/10.12.2/';
    Promise.all([import(b + 'firebase-app.js'), import(b + 'firebase-auth.js'), import(b + 'firebase-firestore.js')]).then(function (m) {
      var fapp = m[0].initializeApp(window.POY_CONFIG.firebase);
      FB = { au: m[1], fs: m[2], auth: m[1].getAuth(fapp), db: m[2].getFirestore(fapp), user: null };
      shFlushFB(); stInit();
      if (onBoard()) render(true);
      m[1].setPersistence(FB.auth, m[1].browserLocalPersistence).catch(function () { });
      m[1].getRedirectResult(FB.auth).then(function (r) { if (r && r.user) markTrusted(); }).catch(function (e) { authErr = errMsg(e); paintAcct(); });
      m[1].onAuthStateChanged(FB.auth, function (u) {
        var was = FB.user ? FB.user.uid : null; FB.user = u; if (unsub) { unsub(); unsub = null; }
        if ((u ? u.uid : null) !== was) annOnAuth();
        if ((u ? u.uid : null) !== was && onBoard()) render(true);
        if (!u) { syncState = 'local'; paintAcct(); return; }
        authErr = ''; syncState = 'saving'; paintAcct(); tbPull();
        FB.fs.getDoc(fbRef()).then(function (snap) {
          var need = mergeRemote(snap.exists() ? snap.data() : null);
          syncState = 'cloud'; paintAcct();
          if (need) pushNow();
          unsub = FB.fs.onSnapshot(fbRef(), function (s) { if (s.exists() && !s.metadata.hasPendingWrites) mergeRemote(s.data()); });
        }).catch(function (e) { console.warn(e); syncState = 'error'; authErr = errMsg(e); paintAcct(); });
      });
    }).catch(function (e) { console.warn('firebase', e); fbFail = true; paintAcct(); if (onBoard()) render(true); });
  }
  window.addEventListener('pagehide', function () { if (pushT) pushNow(); });
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function fmtTime(d) {
    if (!d) return '';
    d = new Date(d);
    return d.toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function brush(c, w) {
    return '<svg width="' + (w || 150) + '" height="26" viewBox="0 0 180 28" aria-hidden="true"><path d="M4 15 C22 6 64 4 122 8 C150 10 168 12 176 16 C160 23 110 25 62 23 C30 22 10 21 4 15Z" fill="' + c + '" opacity=".88"/></svg>';
  }
  function bold(h) { return h.replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>'); }
  function rich(v) {
    var lines = String(v || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var out = '', ul = false;
    lines.forEach(function (l) {
      var m = l.match(/^[-•*·]\s*(.*)$/);
      if (m) { if (!ul) { out += '<ul>'; ul = true; } out += '<li>' + bold(esc(m[1])) + '</li>'; }
      else { if (ul) { out += '</ul>'; ul = false; } out += '<p>' + bold(esc(l)) + '</p>'; }
    });
    if (ul) out += '</ul>';
    return out;
  }
  function plain(v) { return String(v || '').replace(/\s*\n\s*[-•*·]?\s*/g, ' · ').replace(/^[-•*·]\s*/, ''); }
  var ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
  function roman(i) { return (ROMAN[i] || String(i + 1)) + '.'; }

  /* ---------- recent ---------- */
  function remember(item) {
    var r = LS.get('recent', []).filter(function (x) { return x.href !== item.href; });
    r.unshift(item); LS.set('recent', r.slice(0, 6));
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], f = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (ch !== '\r') f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  /* ---------- systems ---------- */
  function sysOf(v) {
    var s = String(v || '').toLowerCase().trim();
    if (!s) return OTHER;
    var i, j, m;
    for (i = 0; i < SYS.length; i++) if (s === SYS[i].name.toLowerCase() || s === SYS[i].id) return SYS[i];
    for (i = 0; i < SYS.length; i++) for (j = 0; j < SYS[i].match.length; j++) {
      m = SYS[i].match[j];
      if (m.length <= 3 && /^[a-z]+$/.test(m)) { if (new RegExp('(^|[^a-z])' + m + '([^a-z]|$)').test(s)) return SYS[i]; }
      else if (s.indexOf(m) >= 0) return SYS[i];
    }
    return OTHER;
  }
  function sysById(id) { if (id === 'other') return OTHER; for (var i = 0; i < SYS.length; i++) if (SYS[i].id === id) return SYS[i]; return null; }

  /* ---------- diseases: build from rows (sheet or sample) ---------- */
  var MAI = window.POY_MAI || { cols: {}, multi: [], filters: [], sysColors: {}, order: {}, short: {}, typeColors: {}, softWords: [] };
  function slug(s) { return String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9ก-๙]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x'; }
  function isTrue(v) { return /^(true|yes|✓|✔|1|y)$/i.test(String(v || '').trim()); }
  function splitMulti(v) { return String(v || '').split(/\s*,\s*/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function blankDisease(o) {
    o.systems = o.systems || []; o.prog = o.prog || []; o.seen = o.seen || []; o.aliases = o.aliases || [];
    o.ward = o.ward || ''; o.type = o.type || ''; o.gen = o.gen || ''; o.onset = o.onset || ''; o.icd = o.icd || ''; o.brief = o.brief || '';
    o.total = o.fields.length;
    o.groups = o.groups || [{ label: '', cols: o.fields.map(function (f) { return { label: f.label, sub: '', value: f.value }; }) }];
    return o;
  }
  /* ชีตแบบเดิม (หัวตารางแถวเดียว) — ใช้กับข้อมูลตัวอย่าง */
  function buildSimple(rows) {
    rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
    if (!rows.length) return [];
    var H = rows[0].map(function (h) { return String(h).trim(); });
    function find(re, not) { for (var i = 0; i < H.length; i++) if (re.test(H[i]) && !(not && not.test(H[i]))) return i; return -1; }
    var iTh = find(/ไทย|thai/i);
    var iName = find(/^(ชื่อโรค|โรค|disease|name|ชื่อ)/i, /ไทย|thai/i); if (iName < 0) iName = 0;
    var iSys = find(/ระบบ|system|หมวด|กลุ่มโรค|specialty/i);
    var iNo = find(/^(no\.?|ลำดับ|เลขที่|#|id)$/i);
    var skip = {}; [iTh, iName, iSys, iNo].forEach(function (i) { if (i >= 0) skip[i] = 1; });
    var out = [], seen = {};
    rows.slice(1).forEach(function (r, k) {
      var name = String(r[iName] || '').trim(); if (!name) return;
      var fields = [];
      H.forEach(function (h, j) { if (!skip[j]) fields.push({ label: h || ('คอลัมน์ ' + (j + 1)), value: String(r[j] == null ? '' : r[j]).trim() }); });
      var no = iNo >= 0 && String(r[iNo] || '').trim() ? String(r[iNo]).trim() : pad(k + 1);
      if (seen[no]) no = no + '-' + (k + 1); seen[no] = 1;
      var sysRaw = iSys >= 0 ? String(r[iSys] || '').trim() : '';
      out.push(blankDisease({
        no: no, id: no, row: k + 2, name: name, th: iTh >= 0 ? String(r[iTh] || '').trim() : '',
        sysRaw: sysRaw, sys: sysOf(sysRaw), systems: sysRaw ? [sysRaw] : [], fields: fields,
        filled: fields.filter(function (f) { return f.value; }).length
      }));
    });
    return out;
  }
  /* ชีต "1000 โรค": แถวหัว = หมวด, แถวถัดไป = หมวดย่อย (ช่องที่ merge ไว้ใช้หมวดจากช่องซ้าย) */
  function build(rows) {
    var hi = -1, i, j;
    for (i = 0; i < Math.min(rows.length, 6); i++) if (rows[i].some(function (c) { return MAI.cols.name && MAI.cols.name.test(String(c).trim()); })) { hi = i; break; }
    if (hi < 0) return buildSimple(rows);
    var H1 = rows[hi], H2 = rows[hi + 1] || [], W = Math.max(H1.length, H2.length);
    var iNm = H1.map(function (c) { return String(c).trim(); }).findIndex(function (c) { return MAI.cols.name.test(c); });
    var hasSub = !String(H2[iNm] || '').trim() && H2.some(function (c) { return String(c).trim(); });
    if (!hasSub) H2 = [];
    var cols = [], cur = '';
    for (j = 0; j < W; j++) {
      var g = String(H1[j] || '').replace(/\s*\n\s*/g, ' ').trim(), s = String(H2[j] || '').replace(/\s*\n\s*/g, ' ').trim();
      if (g) cur = g; else if (s) g = cur; else continue;
      cols.push({ j: j, group: g, sub: g === s ? '' : s, label: s && g !== s ? g + ' › ' + s : g, role: '' });
    }
    var role = {};
    Object.keys(MAI.cols).forEach(function (k) {
      cols.forEach(function (c) {
        if (c.role || !MAI.cols[k].test(c.label)) return;
        if (k === 'seen') { c.role = 'seen'; (role.seen = role.seen || []).push(c); }
        else if (!role[k]) { c.role = k; role[k] = c; }
      });
    });
    var content = cols.filter(function (c) { return !c.role || c.role === 'alias' || c.role === 'brief' || c.role === 'onset' || c.role === 'prog'; });
    function val(r, c) { return c ? String(r[c.j] == null ? '' : r[c.j]).trim() : ''; }
    var out = [], ids = {}, lastNo = 0, exact = {};
    rows.slice(hi + (hasSub ? 2 : 1)).forEach(function (r, k) {
      var name = val(r, role.name); if (!name) return;
      var rowNo = hi + (hasSub ? 2 : 1) + k + 1;
      /* เลขในช่อง # — ถ้าเป็น * หรือว่าง ให้นับต่อจากเลขก่อนหน้าเอง (ซ้ำหรือไม่ เว็บตรวจเอง) */
      var noRaw = val(r, role.no), no = /^\d+$/.test(noRaw) ? noRaw : String(lastNo + 1); lastNo = +no;
      var ek = name.trim().toLowerCase(); (exact[ek] = exact[ek] || []).push(out.length);
      var id = slug(name); if (ids[id]) id = id + '-' + rowNo; ids[id] = 1;
      var systems = splitMulti(val(r, role.sys));
      var groups = [], gmap = {}, fields = [], filled = 0;
      content.forEach(function (c) {
        var v = val(r, c);
        if (!gmap[c.group]) { gmap[c.group] = { label: c.group, cols: [] }; groups.push(gmap[c.group]); }
        gmap[c.group].cols.push({ label: c.label, sub: c.sub, value: v, role: c.role, j: c.j });
        fields.push({ label: c.label, value: v });
        if (v && c.role !== 'onset' && c.role !== 'prog') filled++;
      });
      var total = content.filter(function (c) { return c.role !== 'onset' && c.role !== 'prog'; }).length;
      var aliases = [];
      name.replace(/\([^)]*\)/g, function (m) { return m.replace(/\//g, '\u0000'); }).split('/').forEach(function (p) { p = p.replace(/\u0000/g, '/').trim(); if (p && p !== name) aliases.push(p); });
      var other = [];
      val(r, role.alias).split(/\r?\n/).forEach(function (l) { l = l.replace(/^[-•*·]\s*/, '').trim(); if (l) { aliases.push(l); other.push(l); } });
      out.push({
        no: no, star: false, id: id, row: rowNo, name: name, th: '',
        systems: systems, sysRaw: systems.join(', '), sys: sysOf(systems[0] || ''),
        ward: val(r, role.ward), type: val(r, role.type), gen: val(r, role.gen), onset: val(r, role.onset), prog: splitMulti(val(r, role.prog)),
        seen: (role.seen || []).filter(function (c) { return isTrue(val(r, c)); }).map(function (c) { return c.sub || c.group; }),
        icd: val(r, role.icd), brief: val(r, role.brief), briefJ: role.brief ? role.brief.j : -1, aliases: aliases, other: other,
        groups: groups, fields: fields, filled: filled, total: total
      });
    });
    Object.keys(exact).forEach(function (k) { if (exact[k].length > 1) exact[k].forEach(function (i) { out[i].star = true; }); });
    D.people = (role.seen || []).map(function (c) { return c.sub || c.group; });
    D.layout = { cols: cols, role: role, width: W };   /* ใช้ตอนเพิ่มโรคใหม่ (เขียนแถวใหม่ลงชีต) */
    return out;
  }

  var D = { list: [], src: 'sample', at: null, err: null, loading: false, people: [] };
  function hasSheet() { return !!(C.sheet && (C.sheet.id || C.sheet.csvUrl)); }
  /* export?format=csv ได้ข้อความตรงตามชีต · gviz เป็นทางสำรอง (อาจทิ้งค่าที่ชนิดไม่ตรงกับทั้งคอลัมน์ เช่น * ในช่อง #) */
  function sheetUrls() {
    var t = '_=' + Date.now();
    if (C.sheet.csvUrl) return [C.sheet.csvUrl + (C.sheet.csvUrl.indexOf('?') >= 0 ? '&' : '?') + t];
    var base = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(C.sheet.id), gid = encodeURIComponent(C.sheet.gid || '0');
    return [base + '/export?format=csv&gid=' + gid + '&' + t, base + '/gviz/tq?tqx=out:csv&headers=0&gid=' + gid + '&' + t];
  }
  function trimRows(rows) {
    var n = rows.length; while (n && !rows[n - 1].some(function (c) { return String(c).trim(); })) n--;
    return rows.slice(0, n).map(function (r) { var m = r.length; while (m && !String(r[m - 1]).trim()) m--; return r.slice(0, m); });
  }
  function initDiseases() {
    if (!hasSheet()) { D.list = maiStruct(window.POY_SAMPLE || []); D.src = 'sample'; return; }
    var cache = LS.get('dcache', null);
    if (cache && cache.id === (C.sheet.id || C.sheet.csvUrl) && cache.rows) { D.list = maiStruct(cache.rows); D.src = 'cache'; D.at = cache.at; }
    loadSheet();
    /* กลับมาที่แท็บหลังไปแก้ชีต → ดึงใหม่ (ห่างครั้งก่อนเกิน 30 วิ) */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && !D.loading && (!D.at || Date.now() - D.at > 30000)) loadSheet();
    });
    /* เปิดค้างไว้ก็ตามเอง: ดึงชีตใหม่ทุก 30 วิ (ไม่ทำตอนกำลังแก้) */
    setInterval(function () { if (document.visibilityState === 'visible' && !D.loading && !annEditing()) loadSheet(); }, 30000);
  }
  function fetchCSV(urls) {
    var u = urls[0];
    return fetch(u, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (txt) {
      if (/^\s*</.test(txt)) throw new Error('ชีตยังไม่ได้เปิดแชร์ให้ทุกคนที่มีลิงก์ดูได้');
      return txt;
    }).catch(function (e) { if (urls.length > 1) return fetchCSV(urls.slice(1)); throw e; });
  }
  function loadSheet() {
    if (!hasSheet() || D.loading) return;
    D.loading = true; D.err = null; refreshLive();
    fetchCSV(sheetUrls()).then(function (txt) {
      var rows = trimRows(parseCSV(txt)), sig = JSON.stringify(rows);
      D.same = D.src === 'sheet' && sig === D.sig; D.sig = sig;
      D.list = maiStruct(rows); D.src = 'sheet'; D.at = Date.now();
      LS.set('dcache', { id: C.sheet.id || C.sheet.csvUrl, at: D.at, rows: rows });
    }).catch(function (e) {
      D.err = e.message || String(e);
      if (!D.list.length) { D.list = maiStruct(window.POY_SAMPLE || []); D.src = 'sample'; }
    }).then(function () {
      D.loading = false; DUPS = null; FMTS = null;
      var r = route();
      /* ชีตไม่เปลี่ยน → ไม่วาดหน้าใหม่ (ดึงทุก 30 วิ หน้าจะได้ไม่กระตุก) เว้นแต่ฉบับที่แก้ในเว็บหมดหน้าที่แล้ว */
      var keep = D.same && !Object.keys(SH).some(function (k) { return k.indexOf('d:') === 0 && annOverlayOld(k); });
      D.same = false;
      if (!keep && ['', 'diseases', 'disease', 'exam'].indexOf(r.name) >= 0) render(true); else refreshLive();
    });
  }
  function liveHTML() {
    if (D.loading) return '<span class="live off" data-live><i></i>กำลังดึงข้อมูลจาก Google Sheet…</span>';
    if (D.err) return '<span class="live err" data-live><i></i>ดึงจาก Google Sheet ไม่สำเร็จ: ' + esc(D.err) + (D.src === 'cache' ? ' · แสดงข้อมูลที่ดึงไว้ล่าสุด' : ' · แสดงข้อมูลตัวอย่าง') + '</span>';
    if (D.src === 'sheet') return '<span class="live" data-live><i></i>ซิงก์กับ Google Sheet · ดึงล่าสุด ' + esc(fmtTime(D.at)) + '</span>';
    if (D.src === 'cache') return '<span class="live" data-live><i></i>ข้อมูลจาก Google Sheet · ' + esc(fmtTime(D.at)) + '</span>';
    return '<span class="live off" data-live><i></i>ข้อมูลตัวอย่าง · ยังไม่ได้เชื่อม Google Sheet</span>';
  }
  function refreshLive() { var el = document.querySelector('[data-live]'); if (el) el.outerHTML = liveHTML(); }
  function findDisease(key) {
    key = String(key || '').toLowerCase();
    if (!key) return null;
    var i;
    for (i = 0; i < D.list.length; i++) if (String(D.list[i].id).toLowerCase() === key) return D.list[i];
    for (i = 0; i < D.list.length; i++) if (D.list[i].no.toLowerCase() === key) return D.list[i];
    for (i = 0; i < D.list.length; i++) if (D.list[i].name.toLowerCase() === key) return D.list[i];
    var s = slug(key);
    for (i = 0; i < D.list.length; i++) if (slug(D.list[i].name) === s) return D.list[i];
    return null;
  }
  function dHref(d) { return '#/disease/' + encodeURIComponent(d.id); }
  function dLink(name) {
    var d = findDisease(name);
    return d ? dHref(d) : '#/diseases?q=' + encodeURIComponent(name);
  }

  /* ---------- 1000 MAI: โรคที่น่าจะซ้ำ ---------- */
  var DUPS = null;
  function nKey(s) { return String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/['’`]s\b/g, 's').replace(/[^a-z0-9ก-๙]+/g, ' ').trim(); }
  function softKey(s) { return nKey(s).split(' ').filter(function (w) { return MAI.softWords.indexOf(w) < 0; }).join(' '); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var p = [], q, i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      q = [i];
      for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = q;
    }
    return p[b.length];
  }
  function typoPair(a, b) {
    var x = nKey(a).split(' '), y = nKey(b).split(' ');
    if (x.length !== y.length) return false;
    var diff = [];
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) diff.push([x[i], y[i]]);
    if (diff.length !== 1) return false;
    var u = diff[0][0], v = diff[0][1];
    if (u.length < 5 || v.length < 5) return false;
    if (/^hyper/.test(u) && /^hypo/.test(v) || /^hypo/.test(u) && /^hyper/.test(v)) return false;
    var d = lev(u, v);
    return d >= 1 && d <= (Math.min(u.length, v.length) >= 10 ? 2 : 1);
  }
  function findDups() {
    if (DUPS) return DUPS;
    var L = D.list, pairs = [], seenPair = {};
    function add(a, b, why) {
      if (a === b) return;
      var k = [a.id, b.id].sort().join('|'); if (seenPair[k]) return;
      seenPair[k] = 1; pairs.push({ a: a.row < b.row ? a : b, b: a.row < b.row ? b : a, why: why, key: k });
    }
    var byExact = {}, byKey = {}, bySoft = {};
    L.forEach(function (d) {
      var e = d.name.trim().toLowerCase(), k = nKey(d.name).replace(/ /g, ''), s = softKey(d.name).replace(/ /g, '');
      (byExact[e] = byExact[e] || []).push(d);
      if (k) (byKey[k] = byKey[k] || []).push(d);
      if (s) (bySoft[s] = bySoft[s] || []).push(d);
    });
    function each(map, why) { Object.keys(map).forEach(function (k) { var g = map[k]; for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) add(g[i], g[j], why); }); }
    each(byExact, 'ชื่อตรงกันทุกตัวอักษร');
    each(byKey, 'ชื่อเหมือนกันถ้าไม่นับวงเล็บ ตัวพิมพ์ หรือเครื่องหมาย');
    each(bySoft, 'ต่างกันแค่คำทั่วไป เช่น acute / disease / syndrome');
    /* ชื่ออื่น (คั่นด้วย / ในชื่อโรค หรือช่อง Other names) ตรงกับชื่อโรคอีกแถว */
    L.forEach(function (d) {
      d.aliases.forEach(function (al) {
        var k = nKey(al).replace(/ /g, ''), s = softKey(al).replace(/ /g, '');
        if (k.length < 5) return;
        (byKey[k] || []).concat(bySoft[s] || []).forEach(function (x) { add(d, x, 'ชื่ออื่น "' + al + '" ของโรคนี้ ตรงกับอีกแถว'); });
      });
    });
    /* ชื่อในวงเล็บ (ตัวย่อ/ชื่อที่สอง) ตรงกับชื่อโรคอีกแถว เช่น "RSV Infection" ↔ "Respiratory Syncytial Virus Infection (RSV Infection)" */
    var byRaw = {};
    L.forEach(function (d) { d.name.split(/\s+\/\s+/).concat(d.aliases).forEach(function (n) { var k = n.replace(/\([^)]*\)/g, '').trim(); if (k) (byRaw[k] = byRaw[k] || []).push(d); }); });
    L.forEach(function (d) {
      (d.name.match(/\(([^)]*)\)/g) || []).forEach(function (m) {
        m.slice(1, -1).split(/\s+\/\s+/).forEach(function (al) {
          al = al.trim(); if (!al) return;
          var k = nKey(al).replace(/ /g, ''), s = softKey(al).replace(/ /g, '');
          var hit = (byRaw[al] || []).slice();
          if (k.length >= 5) hit = hit.concat(byKey[k] || [], bySoft[s] || []);
          hit.forEach(function (x) { add(d, x, 'ชื่อในวงเล็บ "' + al + '" ของโรคนี้ ตรงกับอีกแถว'); });
        });
      });
    });
    /* สะกดต่างกันนิดเดียว */
    for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) if (typoPair(L[i].name, L[j].name)) add(L[i], L[j], 'สะกดต่างกัน 1–2 ตัวอักษร — อาจพิมพ์ผิด');
    pairs.sort(function (p, q) { return p.a.row - q.a.row || p.b.row - q.b.row; });
    DUPS = pairs;
    return pairs;
  }

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '';
    var parts = path.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    return { name: parts[0] || '', args: parts.slice(1), q: new URLSearchParams(qs) };
  }
  var PAGES = {};
  var lastPath = null, pageCleanup = null;
  function onBoard() { var r = route(); return r.name === 'nl' && r.args[0] === 'board'; }
  function render(keepScroll) {
    if (gateOn()) { renderGate(); return; }
    if (keepScroll && !annForce && annEditing()) return;
    if (keepScroll && document.getElementById('nform') && rawGet('maidraft', null)) return;   /* กำลังกรอกโรคใหม่ — ไม่วาดฟอร์มซ้ำตอนดึงชีตเบื้องหลัง */   /* กำลังแก้เนื้อหาอยู่ — ไม่วาดหน้าซ้ำจากการซิงก์เบื้องหลัง */
    document.body.classList.remove('gated'); BKF = null;
    var r = route();
    var page = PAGES[r.name] || PAGES._404;
    if (pageCleanup) { try { pageCleanup(); } catch (e) { } pageCleanup = null; }
    var path = r.name + '/' + r.args.join('/');
    var keepNotes = annReset(path === lastPath);   /* กล่องโน้ตที่เปิดค้าง: วาดหน้าเดิมซ้ำ = เปิดไว้เหมือนเดิม · ออกจากหน้า = ปิดหมด */
    var here = r.name === 'disease' ? 'diseases' : r.name, sub = (r.name === 'nl' || r.name === 'topics') && r.args[0] ? r.name + '/' + r.args[0] : '';
    if (r.name === 'kb' && r.args[0]) {
      var gn = G.by[r.args[0]];
      sub = KB_SUB[r.args[0]] ? 'kb/' + r.args[0] : gn ? (gn.ck === 'skills' ? 'kb/skills' : gn.ck === 'symp' ? 'kb/symp' : gn.ck === 'ward' ? 'kb/ward' : 'kb/' + (gn.topN || gn).slug) : '';
    }
    document.querySelectorAll('#drawer [data-r]').forEach(function (a) {
      var k = a.getAttribute('data-r');
      var on = k === here || (k === sub && sub !== '');
      a.classList.toggle('on', on);
      if (on && (k === sub || !sub)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    paintDsub();
    var res = page(r);
    app.innerHTML = res.html;
    document.title = (res.title ? res.title + ' — ' : '') + C.title;
    annMountAll(app);
    flowFix(app);   /* กล่องที่มีตาราง/กางเต็มแถว → แยกออกจากคอลัมน์ (ดู flowFix) */   /* ฉบับที่แก้เอง + ขีดเส้นใต้โน้ต — ก่อน after() เพื่อให้ปุ่ม/ลิงก์ในเนื้อหาผูกกับ DOM ชุดสุดท้าย */
    if (res.after) res.after();
    annRestore(keepNotes);
    if (r.q.get('note')) annGoto(r.q.get('note'));
    var to = r.q.get('to'), tel = to && document.getElementById(to);
    if (tel) tel.scrollIntoView();
    else if (!keepScroll && path !== lastPath) window.scrollTo(0, 0);
    lastPath = path;
  }
  window.addEventListener('hashchange', function () { if (/[#&]tbank=/.test(location.hash)) { tbBoot(); return; } render(false); });
  function setQuery(r, patch) {
    var q = new URLSearchParams(r.q.toString());
    Object.keys(patch).forEach(function (k) { if (patch[k] == null || patch[k] === '') q.delete(k); else q.set(k, patch[k]); });
    var s = q.toString();
    history.replaceState(null, '', '#/' + [r.name].concat(r.args.map(encodeURIComponent)).join('/') + (s ? '?' + s : ''));
  }

  /* ---------- header search ---------- */
  ['gsearch', 'dsearch'].forEach(function (id) {
    document.getElementById(id).addEventListener('submit', function (e) {
      e.preventDefault();
      var v = this.querySelector('input').value.trim();
      closeDrawer(false);
      location.hash = '#/search' + (v ? '?q=' + encodeURIComponent(v) : '');
    });
  });

  /* ---------- เมนู ☰ (เด้งจากซ้าย) ---------- */
  var drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim'), burger = document.getElementById('burger');
  function openDrawer() {
    document.body.classList.add('dopen'); burger.setAttribute('aria-expanded', 'true');
    var f = drawer.querySelector('a.on[aria-current]') || drawer.querySelector('.dlinks a');
    setTimeout(function () { if (f) f.focus(); }, 60);
  }
  function closeDrawer(focusBack) {
    if (!document.body.classList.contains('dopen')) return;
    document.body.classList.remove('dopen'); burger.setAttribute('aria-expanded', 'false');
    if (focusBack) burger.focus();
  }
  /* เปิด/ปิดหัวข้อย่อยในเมนู — จำค่าที่กดไว้ ถ้ายังไม่เคยกด: เปิดเฉพาะส่วนที่อยู่ตอนนี้ */
  function dsubState(k) { try { var o = JSON.parse(localStorage.getItem('poy-dsub') || '{}'); return o.hasOwnProperty(k) ? !!o[k] : null; } catch (e) { return null; } }
  function paintDsub() {
    var cur = route().name;
    drawer.querySelectorAll('[data-tog]').forEach(function (b) {
      var k = b.getAttribute('data-tog'), s = dsubState(k), open = s === null ? cur === k : s;
      b.setAttribute('aria-expanded', String(open));
      var sub = document.getElementById('dsub-' + k); if (sub) sub.hidden = !open;
    });
  }
  drawer.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tog]'); if (!b) return;
    var k = b.getAttribute('data-tog'), open = b.getAttribute('aria-expanded') !== 'true';
    try { var o = JSON.parse(localStorage.getItem('poy-dsub') || '{}'); o[k] = open; localStorage.setItem('poy-dsub', JSON.stringify(o)); } catch (x) { }
    paintDsub();
  });
  burger.addEventListener('click', function () { if (document.body.classList.contains('dopen')) closeDrawer(true); else openDrawer(); });
  document.getElementById('dclose').addEventListener('click', function () { closeDrawer(true); });
  scrim.addEventListener('click', function () { closeDrawer(true); });
  drawer.addEventListener('click', function (e) { if (e.target.closest('a')) closeDrawer(false); });
  document.addEventListener('keydown', function (e) {
    if (!document.body.classList.contains('dopen')) return;
    if (e.key === 'Escape') { closeDrawer(true); return; }
    if (e.key === 'Tab') {   /* วนโฟกัสในเมนู */
      var f = Array.prototype.filter.call(drawer.querySelectorAll('a,button,input'), function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* =========================================================
     HOME
     ========================================================= */
  var PLANT = '<svg viewBox="0 0 540 560" width="100%" role="img" aria-label="ภาพร่างต้นไม้: รากคือ preclinic ลำต้นและใบคือ clinic ดอกคือการสอบ NL และ Compre">' +
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M40 330 C150 323 360 337 500 328" stroke="#1E2620" stroke-width="1.6"/>' +
    '<path d="M60 338 C70 336 84 340 96 337 M420 336 C436 333 452 337 470 334" stroke="#1E2620" stroke-width="1" opacity=".5"/>' +
    '<g stroke="#7A5C3E" stroke-width="1.8"><path d="M250 330 C248 380 256 420 246 474"/><path d="M249 360 C230 380 210 388 186 410 C176 420 170 428 162 444"/><path d="M251 372 C272 392 292 398 320 424 C330 434 336 446 338 458"/><path d="M248 412 C234 432 220 452 216 490"/><path d="M252 432 C266 450 282 462 290 496"/></g>' +
    '<g stroke="#7A5C3E" stroke-width="1" opacity=".7"><path d="M186 410 C178 404 170 404 160 406"/><path d="M320 424 C330 418 340 418 352 420"/><path d="M216 470 C208 474 200 482 196 494"/><path d="M246 474 C244 490 246 500 242 514"/><path d="M290 480 C298 486 304 494 306 506"/></g>' +
    '<path d="M250 330 C246 270 258 210 250 150 C246 118 252 96 250 82" stroke="#355A3A" stroke-width="2.6"/>' +
    '<path d="M249 272 C220 264 196 246 184 214 C216 218 240 238 249 272Z" fill="#355A3A" fill-opacity=".16" stroke="#355A3A" stroke-width="1.6"/><path d="M249 272 C228 252 206 232 186 216" stroke="#355A3A" stroke-width="1"/>' +
    '<path d="M252 226 C282 214 306 192 314 160 C284 166 260 190 252 226Z" fill="#355A3A" fill-opacity=".16" stroke="#355A3A" stroke-width="1.6"/><path d="M252 226 C272 206 292 184 312 162" stroke="#355A3A" stroke-width="1"/>' +
    '<path d="M250 182 C228 174 214 160 208 138 C228 142 244 156 250 182Z" fill="#355A3A" fill-opacity=".16" stroke="#355A3A" stroke-width="1.6"/>' +
    '<g transform="translate(250 64)" stroke="#A44A2A" stroke-width="1.5" fill="#A44A2A" fill-opacity=".2"><ellipse cx="0" cy="-17" rx="10" ry="18"/><ellipse cx="0" cy="-17" rx="10" ry="18" transform="rotate(72)"/><ellipse cx="0" cy="-17" rx="10" ry="18" transform="rotate(144)"/><ellipse cx="0" cy="-17" rx="10" ry="18" transform="rotate(216)"/><ellipse cx="0" cy="-17" rx="10" ry="18" transform="rotate(288)"/><circle cx="0" cy="0" r="7" fill="#C9952E" fill-opacity="1" stroke="#7A5C3E"/></g>' +
    '<g stroke="#1E2620" stroke-width="1" opacity=".75"><path d="M276 52 L352 40"/><path d="M314 168 L360 176"/><path d="M338 452 L372 466"/><path d="M246 250 L150 250"/></g></g>' +
    '<circle cx="248" cy="250" r="6" fill="#A44A2A"/>' +
    '<g font-family="Sarabun, sans-serif" font-size="15" fill="#1E2620">' +
    '<text x="358" y="36"><tspan font-family="Kanit, sans-serif" font-weight="600">ดอก</tspan><tspan x="358" dy="20" fill="#5A6258">Compre · NL · License</tspan></text>' +
    '<text x="366" y="172"><tspan font-family="Kanit, sans-serif" font-weight="600">ลำต้นและใบ</tspan><tspan x="366" dy="20" fill="#5A6258">Clinic ปี 4–6</tspan><tspan x="366" dy="20" fill="#5A6258">1000 MAI</tspan></text>' +
    '<text x="378" y="466"><tspan font-family="Kanit, sans-serif" font-weight="600">ราก</tspan><tspan x="378" dy="20" fill="#5A6258">Preclinic ปี 1–3</tspan></text>' +
    '<text x="142" y="246" text-anchor="end"><tspan font-family="Kanit, sans-serif" font-weight="600" fill="#A44A2A">ตอนนี้</tspan><tspan x="142" dy="20" fill="#5A6258">ปี ' + esc(C.currentYear) + '</tspan></text>' +
    '<text x="40" y="548" font-style="italic" fill="#5A6258" font-size="14">Fig. 1 — Medicus studens, ปี 1 → License</text></g></svg>';

  PAGES[''] = function () {
    var n = D.src === 'sample' ? 0 : D.list.length;
    var pct = Math.min(100, n / 10);
    var plots = [
      ['#/kb', '#355A3A', '01 · ปี 1 → License', 'Medical Soil', 'ทุกอย่างที่เรียนตั้งแต่ปี 1 เก็บตาม system ที่เดียว — ดูตามวอร์ดก็ได้ พร้อม Clinical skills และ Symptomatology' + (G.st === 'ready' ? ' — ' + G.top.pre.length + ' หมวด' : ''), G.st === 'ready' ? gLiveHTML() : '<span class="muted">ดึงจาก Google Docs</span>'],
      ['#/diseases', '#9B4F2E', '03 · หอพรรณไม้', '1000 MAI', 'หนึ่งโรค หนึ่งแผ่นตัวอย่าง — diag, lab, initial management ครบในหน้าเดียว',
        '<span class="live' + (D.src === 'sample' ? ' off' : '') + '"><i></i>' + (D.src === 'sample' ? 'ยังไม่ได้เชื่อม Google Sheet' : 'ซิงก์จาก Google Sheet') + '</span>',
        '<div style="display:flex;flex-direction:column;gap:6px"><div style="height:6px;background:#E4DDCB;border-radius:3px"><div style="width:' + pct + '%;height:6px;background:#9B4F2E;border-radius:3px"></div></div><span class="muted" style="font-size:14px">เก็บแล้ว ' + n + ' / 1000</span></div>'],
      ['#/exam', '#C9952E', '04 · ห้องสอบ', 'ข้อสอบจาก AI', 'เลือกโรค ระบบ หรือเอกสาร แล้วให้ AI ออกข้อสอบ case-based พร้อมเฉลย', '<span class="muted">ใช้ Claude หรือ API key</span>'],
      ['#/exam?t=mock', '#A33A3A', '05 · เก็งข้อสอบ', 'Mock exam ตาม blueprint', 'จัดชุดตาม blueprint ของ Compre และ NL กำหนดระดับความยากได้ 5 ระดับ', '<span class="muted">รอ blueprint และนิยามความยาก</span>']
    ];
    var rot = [-2.5, 2, -4, 1, -1.5];
    var plotsHTML = plots.map(function (p, i) {
      return '<a class="sheet plot" href="' + p[0] + '"><div class="tape" style="transform:rotate(' + rot[i] + 'deg)"></div>' + brush(p[1]) +
        '<span class="label">' + p[2] + '</span><h3>' + p[3] + '</h3><p class="muted">' + p[4] + '</p>' + (p[6] || '') +
        '<div class="foot">' + p[5] + '<span class="k" style="font-size:20px" aria-hidden="true">→</span></div></a>' +
        (i === 0 ? '<a class="sheet plot" href="#/topics"><div class="tape" style="transform:rotate(-1.8deg)"></div>' + brush('#2F7466') + '<span class="label">02 · เมล็ดพันธุ์</span><h3>Random Topic Summary</h3><p class="muted">สรุปแยกเป็นเรื่อง ๆ ตามหัวข้อที่เลือกเอง พร้อมโจทย์ AI ที่ออกทีละข้อจากหัวข้อใหญ่หรือย่อย</p><div class="foot"><span class="muted">' + (window.POY_TOPICS || []).map(function (x) { return esc(x.title); }).join(' · ') + '</span><span class="k" style="font-size:20px" aria-hidden="true">→</span></div></a>' : '');
    }).join('') +
      '<a class="sheet plot" href="#/nl"><div class="tape" style="transform:rotate(2.5deg)"></div>' + brush('#4A5560') + '<span class="label">06 · ยอดเขา</span><h3>ติว NL &amp; Compre</h3><p class="muted">บอร์ดประกาศ สรุปเนื้อหาจากจุฬาฯ และศิริราช ข้อสอบเก่า NL1–2 และ Compre 1–3</p><div class="foot">' + nlNextHTML() + '<span class="k" style="font-size:20px" aria-hidden="true">→</span></div></a>';

    var recent = LS.get('recent', []);
    var recentHTML = recent.length ? recent.slice(0, 4).map(function (x) {
      return '<a class="row" href="' + esc(x.href) + '"><span class="sw" style="background:' + esc(x.c || '#8A8F86') + '"></span><span style="flex:1;min-width:0"><span class="muted" style="font-size:14px;display:block">' + esc(x.crumb) + '</span><span class="k" style="font-size:18px;font-weight:500">' + esc(x.title) + '</span></span></a>';
    }).join('') : '<p class="muted" style="padding:14px 0">ยังไม่มี — เปิดหน้าไหนไว้ จะมาขึ้นตรงนี้</p>';

    var newest = D.list.slice(-4).reverse();
    var newHTML = newest.map(function (d) {
      return '<a class="row" href="' + dHref(d) + '"><span class="muted" style="font-style:italic;font-size:14px;width:74px;flex:none">No. ' + esc(d.no) + '</span><span class="k" style="flex:1;min-width:0;font-size:18px;font-weight:500">' + esc(d.name) + '</span>' + (d.systems[0] ? '<span class="mtag" style="background:' + sysCol(d.systems[0])[0] + ';color:' + sysCol(d.systems[0])[1] + '">' + esc(d.systems[0]) + '</span>' : '') + '</a>';
    }).join('');

    var tl = '';
    for (var y = 1; y <= 6; y++) {
      var cur = y === C.currentYear, past = y < C.currentYear;
      var dot = cur ? '<span class="n now"></span>' : '<span class="n" style="' + (past ? 'background:' + (y <= 3 ? '#3E7CA6' : '#5C7F3A') : 'border:2px solid ' + (y <= 3 ? '#3E7CA6' : '#5C7F3A') + ';background:var(--paper)') + '"></span>';
      tl += '<div>' + dot + '<span class="k" style="font-size:18px' + (cur ? ';color:var(--sienna)' : '') + '">ปี ' + y + (cur ? ' · ตอนนี้' : '') + '</span><span class="muted" style="font-size:14px">' + (y <= 3 ? 'Preclinic' : y === 6 ? 'Extern' : 'Clinic') + '</span></div>';
    }
    return {
      title: '', html:
        '<section class="wrap hero"><div style="flex:1 1 480px;min-width:0;display:flex;flex-direction:column;gap:26px"><span class="label">สมุดสนามของหมอ · เล่มที่ 1</span>' +
        '<h1>ทุกอย่างที่เคยเรียน<br>เก็บไว้ในเล่มเดียว</h1>' +
        '<p style="font-size:19px;max-width:560px;color:var(--ink-2)">คลังความรู้ตั้งแต่ปี 1 จนถึงวันสอบใบประกอบวิชาชีพ — สรุป preclinic, clinic, 1000 โรคที่ต้องรู้จัก และห้องสอบที่ให้ AI ช่วยออกข้อสอบจากสิ่งที่เราเก็บไว้เอง</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px"><a class="btn" href="#/diseases">เปิด 1000 MAI</a><a class="btn ghost" href="#/exam">เข้าห้องสอบ</a></div></div>' +
        '<figure style="flex:1 1 420px;max-width:560px;min-width:0">' + PLANT + '</figure></section>' +
        '<section style="border-top:1px solid var(--rule);padding:56px 0 72px"><div class="wrap" style="display:flex;flex-direction:column;gap:32px">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:12px 32px"><div style="display:flex;flex-direction:column;gap:8px"><span class="label">เมนู</span><h2 style="font-size:38px">วันนี้จะเดินแปลงไหน</h2></div>' +
        '<p class="muted" style="max-width:460px">แต่ละแปลงคือหนึ่งส่วนของเว็บ ข้อมูลบางส่วนดึงมาจาก Google Docs และ Google Sheet ที่เขียนอยู่แล้ว</p></div>' +
        '<div class="plots">' + plotsHTML + '</div></div></section>' +
        '<section class="band" style="padding:56px 0 64px"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:40px 64px">' +
        '<div style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:6px"><span class="label">ที่ค้างไว้</span><h2 style="font-size:30px;margin-bottom:8px">อ่านต่อจากครั้งก่อน</h2>' + recentHTML + '</div>' +
        '<div style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:6px"><span class="label">' + (D.src === 'sample' ? 'ข้อมูลตัวอย่าง' : 'เพิ่งเก็บเข้าหอพรรณไม้ · จาก Google Sheet') + '</span><h2 style="font-size:30px;margin-bottom:8px">ตัวอย่างล่าสุด</h2>' + newHTML + '</div>' +
        '</div></section>' +
        '<section id="path" style="padding:64px 0 72px"><div class="wrap" style="display:flex;flex-direction:column;gap:36px">' +
        '<div style="display:flex;flex-direction:column;gap:8px"><span class="label">เส้นทาง</span><h2 style="font-size:38px">จากปี 1 ถึงใบประกอบวิชาชีพ</h2></div>' +
        '<div style="overflow-x:auto;padding-bottom:8px"><div class="timeline"><svg viewBox="0 0 1000 40" preserveAspectRatio="none" style="position:absolute;left:0;top:14px;width:100%;height:40px" aria-hidden="true"><path d="M20 20 C180 8 320 32 500 18 C680 6 820 30 980 18" fill="none" stroke="#7A5C3E" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/></svg>' + tl + '</div></div>' +
        '</div></section>'
    };
  };

  /* =========================================================
     1000 MAI — list
     ========================================================= */
  var FKEYS = MAI.filters.map(function (f) { return f.key; });
  function dVals(d, k) {
    var v = k === 'sys' ? d.systems : k === 'prog' ? d.prog : k === 'seen' ? d.seen : [d[k]];
    return (v || []).filter(Boolean);
  }
  function sysCol(name) { return MAI.sysColors[name] || ['#E4DDCB', '#3A423B']; }
  function shortOf(k, v) { return (MAI.short[k] && MAI.short[k][v]) || v; }
  function tagHTML(k, v) {
    var c;
    if (k === 'sys') { c = sysCol(v); return '<span class="mtag" style="background:' + c[0] + ';color:' + c[1] + '">' + esc(v) + '</span>'; }
    if (k === 'type' && MAI.typeColors[v]) { c = MAI.typeColors[v]; return '<span class="mtag" style="background:' + c[0] + ';color:' + c[1] + '">' + esc(v) + '</span>'; }
    if (k === 'seen') return '<span class="mtag seen">✓ ' + esc(v) + '</span>';
    if (k === 'onset' || k === 'prog') return '<span class="mtag soft">' + esc(v) + '</span>';
    return '<span class="mtag o">' + esc(shortOf(k, v)) + '</span>';
  }
  function tagsHTML(d) {
    var h = d.star ? '<span class="mtag dup">ซ้ำ</span>' : '';
    ['sys', 'ward', 'type', 'gen', 'onset', 'prog'].forEach(function (k) { dVals(d, k).forEach(function (v) { h += tagHTML(k, v); }); });
    return h;
  }
  function selOf(st, k) { return st[k] ? st[k].split('|') : []; }
  function passes(d, st, skip) {
    for (var i = 0; i < FKEYS.length; i++) {
      var k = FKEYS[i]; if (k === skip) continue;
      var S = selOf(st, k); if (!S.length) continue;
      var dv = dVals(d, k);
      if (!(S.indexOf('~') >= 0 && !dv.length) && !dv.some(function (v) { return S.indexOf(v) >= 0; })) return false;
    }
    return true;
  }
  function textHit(d, q) {
    if (!q) return true;
    if (!d._hay) d._hay = (d.name + ' ' + d.aliases.join(' ') + ' ' + d.icd + ' ' + d.systems.join(' ') + ' ' + d.fields.map(function (f) { return f.value; }).join(' ')).toLowerCase();
    /* + โน้ตของฉันในหน้าโรคนั้น */
    if (textHit.v !== annVer) { textHit.v = annVer; textHit.m = {}; annAllNotes().forEach(function (x) { if (x.k.indexOf('d:') === 0) textHit.m[x.k.slice(2)] = (textHit.m[x.k.slice(2)] || '') + ' ' + (x.nt.t + ' ' + (x.nt.q || '')).toLowerCase(); }); }
    var hay = d._hay + (textHit.m[d.id] || '');
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function filterDiseases(st) {
    var q = (st.q || '').toLowerCase().trim();
    return D.list.filter(function (d) { return textHit(d, q) && (st.e !== '1' || d.filled) && passes(d, st, null); });
  }
  function optsOf(k) {
    var seen = {}, out = [];
    function push(v) { if (v && !seen[v]) { seen[v] = 1; out.push(v); } }
    if (k === 'sys') Object.keys(MAI.sysColors).forEach(push);
    else if (k === 'seen') (D.people || []).forEach(push);
    else (MAI.order[k] || []).forEach(push);
    D.list.forEach(function (d) { dVals(d, k).forEach(push); });
    return out;
  }
  /* คู่ที่กด "ไม่ซ้ำ" เก็บใน maiok (ซิงก์เข้าบัญชี) — ซ่อนถาวรจนกว่าจะกดเอากลับ
     คู่ที่ไม่ถูกจับว่าน่าซ้ำแล้ว (แก้ชื่อ/ลบแถวในชีต) จะถูกล้างออกจาก maiok เอง */
  function dupBox(st) {
    var all = findDups(), ok = LS.get('maiok', []);
    if (D.src === 'sheet') {
      var live = ok.filter(function (k) { return all.some(function (p) { return p.key === k; }); });
      if (live.length !== ok.length) { ok = live; LS.set('maiok', ok); }
    }
    var vis = all.filter(function (p) { return ok.indexOf(p.key) < 0; }), hid = all.filter(function (p) { return ok.indexOf(p.key) >= 0; });
    if (!vis.length && !hid.length) return '';
    function one(d) { return '<a href="' + dHref(d) + '"><span class="muted">No. ' + esc(d.no) + '</span> ' + esc(d.name) + '</a>'; }
    function li(p, back) {
      return '<li' + (back ? ' class="hid"' : '') + '><div class="pair">' + one(p.a) + '<span class="muted" aria-label="กับ">↔</span>' + one(p.b) + '</div><div class="why">' + esc(p.why) + '</div>' +
        (back ? '<button class="chip sm" type="button" data-unok="' + esc(p.key) + '">เอากลับ</button>' : '<button class="chip sm" type="button" data-ok="' + esc(p.key) + '">ไม่ซ้ำ</button>') + '</li>';
    }
    var hidPart = hid.length ? '<button class="linkbtn" type="button" data-showhid aria-expanded="' + !!st.hid + '">' + (st.hid ? 'ซ่อนรายการ' : 'ดู') + 'คู่ที่กดว่าไม่ซ้ำไว้ (' + hid.length + ')</button>' +
      (st.hid ? '<ul class="mai-hidlist">' + hid.map(function (p) { return li(p, true); }).join('') + '</ul>' : '') : '';
    if (!vis.length) return '<section class="wrap" style="padding-bottom:16px"><div class="mai-dupok"><span class="muted">✓ ไม่มีโรคที่น่าซ้ำค้างอยู่</span>' + hidPart + '</div></section>';
    return '<section class="wrap" style="padding-bottom:22px"><details class="mai-dup"' + (vis.length <= 2 || window.innerWidth >= 760 ? ' open' : '') + '><summary><span class="bang" aria-hidden="true">!</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="k" style="font-size:18px">อาจเป็นโรคซ้ำ ' + vis.length + ' คู่</span><span class="muted" style="font-size:14px">พิมพ์ผิด ชื่อเดียวกันคนละแบบ หรือโรคเดียวกันคนละชื่อ — แก้ในชีต หรือกด “ไม่ซ้ำ” เพื่อซ่อน</span></span></summary><ul>' +
      vis.map(function (p) { return li(p, false); }).join('') + '</ul>' + (hidPart ? '<div class="mai-dupfoot">' + hidPart + '</div>' : '') + '</details></section>';
  }
  /* ---------- 1000 MAI: ชื่อผิดรูปแบบ (ตามกฎการตั้งชื่อ — ตรวจในเบราว์เซอร์ด้วย mai-fmt.js) ----------
     กด "ไม่ผิด" = เก็บใน maifmtok (ซิงก์เข้าบัญชี) ผูกกับข้อความชื่อ — แก้ชื่อในชีตแล้วจะตรวจใหม่ */
  var FMTS = null;
  function hashStr(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) >>> 0; return h.toString(36); }
  function findFmt() {
    if (FMTS && FMTS.list === D.list) return FMTS.out;
    var F = window.POY_MAIFMT, out = [];
    if (F) D.list.forEach(function (d) {
      var probs = F.check(d.name).map(function (x) { return x.m; });
      (d.other || []).forEach(function (l) { F.check(l).forEach(function (x) { probs.push('Other names “' + l + '”: ' + x.m); }); });
      if (probs.length) out.push({ d: d, probs: probs, key: hashStr(d.name + '\n' + (d.other || []).join('\n')) });
    });
    FMTS = { list: D.list, out: out };
    return out;
  }
  function fmtBox(st) {
    var all = findFmt(), ok = LS.get('maifmtok', []);
    if (D.src === 'sheet') {
      var live = ok.filter(function (k) { return all.some(function (p) { return p.key === k; }); });
      if (live.length !== ok.length) { ok = live; LS.set('maifmtok', ok); }
    }
    var vis = all.filter(function (p) { return ok.indexOf(p.key) < 0; }), hid = all.filter(function (p) { return ok.indexOf(p.key) >= 0; });
    var rulesBtn = '<button class="linkbtn" type="button" data-mairules>อ่านกฎการตั้งชื่อโรค</button>';
    if (!vis.length && !hid.length) return '<section class="wrap" style="padding-bottom:16px"><div class="mai-dupok"><span class="muted">✓ ชื่อโรคทุกแถวเขียนตามกฎการตั้งชื่อ</span>' + rulesBtn + '</div></section>';
    function li(p, back) {
      return '<li' + (back ? ' class="hid"' : '') + '><div class="pair"><a href="' + dHref(p.d) + '"><span class="muted">No. ' + esc(p.d.no) + '</span> ' + esc(p.d.name) + '</a></div>' +
        '<ul class="why">' + p.probs.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' +
        (back ? '<button class="chip sm" type="button" data-unfok="' + esc(p.key) + '">เอากลับ</button>' : '<button class="chip sm" type="button" data-fok="' + esc(p.key) + '">ไม่ผิด</button>') + '</li>';
    }
    var hidBtn = hid.length ? '<button class="linkbtn" type="button" data-showfhid aria-expanded="' + !!st.fhid + '">' + (st.fhid ? 'ซ่อนรายการ' : 'ดู') + 'ชื่อที่กดว่าไม่ผิดไว้ (' + hid.length + ')</button>' : '';
    var hidList = hid.length && st.fhid ? '<ul class="mai-hidlist">' + hid.map(function (p) { return li(p, true); }).join('') + '</ul>' : '';
    var hidPart = hidBtn + hidList;
    /* ปุ่มดูรายการที่ซ่อนไว้อยู่ข้าง ✓ (ฝั่งขวา เหมือนกล่องโรคซ้ำ) · ปุ่มอ่านกฎอยู่ถัดลงมา */
    if (!vis.length) return '<section class="wrap" style="padding-bottom:16px"><div class="mai-dupok"><span class="muted">✓ ไม่มีชื่อผิดรูปแบบค้างอยู่</span>' + hidBtn + '<span style="flex-basis:100%">' + rulesBtn + '</span>' + hidList + '</div></section>';
    return '<section class="wrap" style="padding-bottom:22px"><details class="mai-dup mai-fmt"' + (st.fopen != null ? (st.fopen ? ' open' : '') : vis.length <= 2 || window.innerWidth >= 760 ? ' open' : '') + '><summary><span class="bang" aria-hidden="true">Aa</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="k" style="font-size:18px">ชื่อผิดรูปแบบ ' + vis.length + ' โรค</span><span class="muted" style="font-size:14px">เขียนไม่ตรงกฎการตั้งชื่อ ทำให้ค้นด้วย filter ในชีตไม่เจอ — แก้ในชีต หรือกด “ไม่ผิด” เพื่อซ่อน</span></span></summary>' +
      '<div class="mai-fmtbar">' + rulesBtn + '</div><ul>' + vis.map(function (p) { return li(p, false); }).join('') + '</ul>' + (hidPart ? '<div class="mai-dupfoot">' + hidPart + '</div>' : '') + '</details></section>';
  }
  /* กฎการตั้งชื่อโรค — เปิดจากปุ่ม data-mairules (หน้า 1000 MAI และหน้าเพิ่มโรค) */
  function maiRulesHTML() {
    var ok = function (t) { return '<span class="mr-ok">✓</span> <code>' + esc(t) + '</code>'; }, no = function (t) { return '<span class="mr-no">✗</span> <code>' + esc(t) + '</code>'; };
    return '<h2>กฎการตั้งชื่อโรค</h2>' +
      '<p class="muted">ใช้กับทั้งช่อง <b>Diagnosis</b> และ <b>Other names</b> · ตัวกรอง (filter) ของ Google Sheets ถือว่าตัวพิมพ์เล็กและตัวพิมพ์ใหญ่เป็นคนละตัวอักษร ชื่อโรคจึงต้องเขียนรูปแบบเดียวกันทั้งชีตจึงจะค้นหาเจอ</p>' +
      '<ol>' +
      '<li><b>ขึ้นต้นทุกคำด้วยตัวพิมพ์ใหญ่</b><br>' + ok('Chronic Kidney Disease') + '</li>' +
      '<li><b>คำที่มีขีด (-)</b> ให้ขึ้นต้นด้วยตัวพิมพ์ใหญ่ทั้งคำหน้าขีดและคำหลังขีดทุกครั้ง<br>' + ok('Non-Alcoholic Fatty Liver Disease') + '<br>' + no('Non-alcoholic Fatty Liver Disease') + '</li>' +
      '<li><b>คำเชื่อมไม่ต้องขึ้นต้นด้วยตัวพิมพ์ใหญ่</b> (ยกเว้นเป็นคำแรกของชื่อ) ได้แก่ a, an, the, and, or, with, for, of, in, to, on, at, by, from เป็นต้น<br>' + ok('Coarctation of the Aorta') + '</li>' +
      '<li><b>ชื่อ genus และ species</b> เขียนตามหลักการตั้งชื่อทางวิทยาศาสตร์ คือ genus ขึ้นต้นด้วยตัวพิมพ์ใหญ่ species เป็นตัวพิมพ์เล็กทั้งคำ<br>' + ok('Pneumocystis jirovecii Pneumonia (PJP)') + '</li>' +
      '<li><b>เขียนชื่อเต็มเสมอ</b> หากโรคมีตัวย่อสากล ให้ใส่ตัวย่อในวงเล็บตามหลังชื่อเต็ม (โรคที่ไม่มีตัวย่อไม่ต้องใส่วงเล็บ)<br>' + ok('Intrinsic Acute Kidney Injury (Intrinsic AKI)') + '<br>' + no('Intrinsic AKI (Acute Kidney Injury)') + '</li>' +
      '<li><b>ตัวย่อเขียนตัวพิมพ์เล็ก–ใหญ่ตามแบบสากล</b><br>' + ok('Acute Gastroenteritis (AGE)') + '<br>' + ok('Human Metapneumovirus Infection (hMPV Infection)') + '</li>' +
      '<li><b>วงเล็บต้องอยู่ท้ายสุดของชื่อ</b> และในวงเล็บต้องเขียนคำที่ไม่ได้ย่อให้ครบด้วย เพื่อให้ค้นด้วยชื่อย่อทั้งชื่อได้<br>' + ok('Respiratory Syncytial Virus Infection (RSV Infection)') + '<br>' + no('Respiratory Syncytial Virus (RSV) Infection') + ' — ค้นคำว่า “RSV Infection” ไม่เจอ</li>' +
      '<li><b>มีชื่อเต็มอีกชื่อที่ใช้บ่อยพอกัน</b> ให้คั่นด้วยเครื่องหมาย “ / ” โดยเว้นวรรคทั้งหน้าและหลังเครื่องหมาย ตัวย่อหลายแบบในวงเล็บก็คั่นแบบเดียวกัน<br>' + ok('Down Syndrome / Trisomy 21') + '<br>' + ok('Staphylococcal Scalded Skin Syndrome (SSSS / 4S)') + '</li>' +
      '<li><b>COVID-19</b> เขียนตัวพิมพ์ใหญ่และมีขีดเสมอ<br>' + ok('COVID-19-Associated Meningoencephalitis') + '</li>' +
      '<li><b>การเว้นวรรครอบเครื่องหมาย</b> วงเล็บเปิด “(” ต้องเว้นวรรคข้างหน้า วงเล็บปิด “)” ต้องเว้นวรรคข้างหลัง (ด้านในวงเล็บไม่ต้องเว้น) · เครื่องหมายทับ “/” ต้องเว้นวรรคทั้งหน้าและหลัง (ยกเว้น SJS/TEN และ Stevens-Johnson Syndrome/Toxic Epidermal Necrolysis ไม่ต้องเว้น เพราะเขียนแบบนี้กันทั่วไป) · ขีด “-” ไม่ต้องเว้นวรรคทั้งหน้าและหลัง<br>' + ok('Acute Gastroenteritis (AGE)') + '<br>' + no('Acute Gastroenteritis(AGE)') + '<br>' + no('Acute Gastroenteritis ( AGE )') + '<br>' + ok('Down Syndrome / Trisomy 21') + '<br>' + no('Down Syndrome/Trisomy 21') + '<br>' + ok('Non-Alcoholic Fatty Liver Disease') + '<br>' + no('Non - Alcoholic Fatty Liver Disease') + '</li>' +
      '</ol>' +
      '<h3>สิ่งที่ระบบตรวจให้</h3>' +
      '<ul><li><b>ชื่อซ้ำ</b> — ชีตจะไม่ใส่ลำดับในช่อง # ของแถวที่ชื่อซ้ำกับแถวอื่น (ไม่สนตัวพิมพ์เล็ก–ใหญ่) และหน้า 1000 MAI ขึ้นกล่อง “อาจเป็นโรคซ้ำ” ให้ เมื่อชื่อต่างกันแต่น่าจะเป็นโรคเดียวกัน เช่น แถวหนึ่งมีตัวย่อ อีกแถวไม่มี</li>' +
      '<li><b>ชื่อผิดรูปแบบ</b> — ชื่อที่ไม่เป็นไปตามกฎข้างบน รวมถึงตัวย่อที่ตัวอักษรไม่ตรงกับชื่อเต็มหรือตัวพิมพ์ไม่ตรงแบบสากล จะขึ้นในกล่อง “ชื่อผิดรูปแบบ” บนหน้า 1000 MAI · โรคที่ไม่ได้ใส่ตัวย่อไว้ ระบบไม่เตือน</li></ul>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mairules]'); if (!b) return;
    e.preventDefault();
    var dl = document.getElementById('mairules');
    if (!dl) {
      dl = document.createElement('dialog'); dl.id = 'mairules'; dl.className = 'mai-rules';
      dl.setAttribute('aria-label', 'กฎการตั้งชื่อโรค');
      dl.addEventListener('click', function (ev) { if (ev.target === dl || ev.target.closest('[data-mrclose]')) dl.close(); });
      document.body.appendChild(dl);
    }
    dl.innerHTML = '<div class="mr-in"><button class="mr-x" type="button" data-mrclose aria-label="ปิด">✕</button>' + maiRulesHTML() + '<div style="padding-top:8px"><button class="btn" type="button" data-mrclose>ปิด</button></div></div>';
    if (dl.showModal) dl.showModal(); else dl.setAttribute('open', '');
  });
  function letterOf(d) { var c = d.name.trim().charAt(0); c = ({ 'α': 'A', 'β': 'B', 'γ': 'G', 'δ': 'D' })[c] || c.toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }
  function maiRowHTML(d) {
    var ck = (D.people || []).map(function (p) { var on = d.seen.indexOf(p) >= 0; return '<span class="mai-cb' + (on ? ' on' : '') + '" role="img" aria-label="' + esc(p) + (on ? ' เคยดูคนไข้แล้ว' : ' ยังไม่เคยดู') + '">' + (on ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.6 3.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') + '</span>'; }).join('');
    return '<a class="mai-row' + (d.filled ? '' : ' blank') + '" href="' + dHref(d) + '">' + (ck ? '<span class="mai-ck">' + ck + '</span>' : '') + '<span class="mai-no">' + esc(d.no) + '</span><span class="mai-main"><span class="mai-name">' + esc(d.name) + '</span>' +
      '<span class="mai-tags">' + (d.pend ? '<span class="annflag stale">เพิ่มจากเว็บ · ' + ({ wait: 'รอเข้าชีต', send: 'กำลังส่ง', ok: 'เข้าชีตแล้ว', err: 'ส่งไม่สำเร็จ', manual: 'ต้องเพิ่มในชีตเอง', web: 'อยู่แค่ในเว็บ' }[d.pend.st] || '') + '</span>' : '') + tagsHTML(d) + '</span></span>' + (d.filled ? '' : '<span class="sr">ยังไม่ได้เขียนรายละเอียด</span>') + '</a>';
  }
  function diseasesView(st) {
    var q = (st.q || '').toLowerCase().trim();
    var base = D.list.filter(function (d) { return textHit(d, q) && (st.e !== '1' || d.filled); });
    var list = base.filter(function (d) { return passes(d, st, null); });
    var nSel = 0;
    var bar = MAI.filters.map(function (f) {
      var n = selOf(st, f.key).length; nSel += n;
      return '<button class="chip mai-fb' + (n ? ' on' : '') + (st.open === f.key ? ' open' : '') + '" type="button" data-open="' + f.key + '" aria-expanded="' + (st.open === f.key) + '" aria-controls="maiPanel">' + esc(f.label) + (n ? ' <b>' + n + '</b>' : '') + '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>';
    }).join('');
    var panel = '';
    if (st.open && FKEYS.indexOf(st.open) >= 0) {
      var k = st.open, S = selOf(st, k), pool = base.filter(function (d) { return passes(d, st, k); });
      var cnt = {}, none = 0;
      pool.forEach(function (d) { var v = dVals(d, k); if (!v.length) none++; v.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; }); });
      var f = MAI.filters.filter(function (x) { return x.key === k; })[0];
      panel = '<div class="mai-panel sheet" id="maiPanel" role="group" aria-label="' + esc(f.label) + '">' +
        optsOf(k).map(function (v) {
          var on = S.indexOf(v) >= 0, n = cnt[v] || 0, c = k === 'sys' ? sysCol(v) : null;
          return '<button class="mopt' + (on ? ' on' : '') + '" type="button" data-k="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + on + '"' + (!n && !on ? ' disabled' : '') + '>' +
            (c ? '<span class="sw" style="background:' + c[0] + ';border:1px solid rgba(30,38,32,.18)"></span>' : '') + esc(k === 'gen' ? shortOf(k, v) : v) + '<span class="oc">' + n + '</span></button>';
        }).join('') +
        '<button class="mopt' + (S.indexOf('~') >= 0 ? ' on' : '') + '" type="button" data-k="' + k + '" data-v="~" aria-pressed="' + (S.indexOf('~') >= 0) + '"' + (!none && S.indexOf('~') < 0 ? ' disabled' : '') + '><i>' + (k === 'seen' ? 'ยังไม่มีใครดู' : 'ยังไม่ระบุ') + '</i><span class="oc">' + none + '</span></button></div>';
    }
    var act = '';
    FKEYS.forEach(function (k) {
      selOf(st, k).forEach(function (v) {
        act += '<button class="pill mai-x" type="button" data-k="' + k + '" data-v="' + esc(v) + '" aria-label="เอาตัวกรอง ' + esc(v) + ' ออก">' + esc(v === '~' ? (k === 'seen' ? 'ยังไม่มีใครดู' : MAI.filters.filter(function (f) { return f.key === k; })[0].label + ': ยังไม่ระบุ') : k === 'gen' ? shortOf(k, v) : v) + ' <span aria-hidden="true">×</span></button>';
      });
    });
    var groups = [], cur = null;
    var gm = {};
    list.forEach(function (d) { var L = letterOf(d); if (!gm[L]) { gm[L] = { L: L, items: [] }; groups.push(gm[L]); } gm[L].items.push(d); });
    groups.sort(function (x, y) { return x.L === '#' ? 1 : y.L === '#' ? -1 : x.L < y.L ? -1 : 1; });
    var az = groups.length > 3 ? '<nav class="mai-az" aria-label="ไปที่ตัวอักษร">' + groups.map(function (g) { return '<button type="button" data-jump="' + g.L + '">' + g.L + '</button>'; }).join('') + '</nav>' : '';
    var body = !list.length ? '<div class="empty"><p class="k" style="font-size:20px">ไม่พบโรคที่ตรงกับตัวกรอง</p><p class="muted">ลองล้างคำค้นหรือตัวกรอง</p></div>' :
      ((D.people || []).length ? '<div class="mai-ckhead" aria-hidden="true">' + D.people.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</div>' : '') +
      groups.map(function (g) { return '<h2 class="mai-letter" id="mai-L-' + (g.L === '#' ? 'x' : g.L) + '">' + g.L + '</h2>' + g.items.map(maiRowHTML).join(''); }).join('');
    var nBlank = list.filter(function (d) { return !d.filled; }).length;
    return { top: dupBox(st) + fmtBox(st) +
      '<section class="wrap mai-tools"><div class="mai-fbar">' + bar + (nSel ? '<button class="linkbtn" type="button" data-clear>ล้างตัวกรอง</button>' : '') + '</div>' + panel +
      (act ? '<div class="mai-act">' + act + '</div>' : '') +
      '<div class="mai-count"><span class="muted">' + list.length + ' จาก ' + D.list.length + ' โรค' + (nBlank && st.e !== '1' ? ' · ยังว่าง ' + nBlank : '') + '</span>' +
      '<button class="chip sm' + (st.e === '1' ? ' on' : '') + '" type="button" data-e aria-pressed="' + (st.e === '1') + '">เฉพาะที่เขียนแล้ว</button></div>' + az + '</section>',
      list: '<section class="wrap mai-list" style="padding-bottom:80px">' + body + '</section>' };
  }
  PAGES.diseases = function (r) {
    var st = { q: r.q.get('q') || '', e: r.q.get('e') || '', open: '', hid: false, fhid: false, fopen: null };
    var v0 = diseasesView(st);
    FKEYS.forEach(function (k) { st[k] = r.q.get(k) || ''; });
    var n = D.src === 'sample' ? 0 : D.list.length;
    var ticks = '';
    for (var i = 1; i < 10; i++) ticks += 'M' + (1 + i * 37.8).toFixed(1) + ' 23v' + (i === 5 ? -12 : i % 2 ? -6 : -10);
    return {
      title: '1000 MAI', html:
        '<section class="wrap phead" style="padding-bottom:28px"><div style="flex:1 1 520px;min-width:0;display:flex;flex-direction:column;gap:16px"><span class="label">03 · หอพรรณไม้</span><div class="h1wrap"><h1>1000 MAI</h1><p class="h1sub">Medical Archive of Illnesses</p></div>' +
        '<p class="lede">หอพรรณไม้ของโรค — รู้จักให้พอจะ diag ได้ รู้ว่าต้องส่ง lab อะไร และเริ่ม initial management ได้</p>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px">' + liveHTML() + (hasSheet() ? '<button class="chip" type="button" id="reload" style="min-height:40px">ดึงใหม่</button><a class="chip on" href="#/disease/new" style="min-height:40px">+ เพิ่มโรค' + (LS.get('maidraft', null) ? ' (มีร่างค้าง)' : '') + '</a>' : '') + '</div></div>' +
        '<div style="flex:0 1 380px;min-width:240px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;align-items:baseline;gap:10px"><span class="k" style="font-size:64px;line-height:1">' + n + '</span><span class="muted" style="font-size:18px">/ 1000 โรค</span></div>' +
        '<svg viewBox="0 0 380 34" width="100%" aria-hidden="true"><rect x="1" y="1" width="378" height="22" rx="3" fill="#FBF9F3" stroke="#BDB39B"/><rect x="1" y="1" width="' + Math.max(0, Math.min(378, n * 0.378)) + '" height="22" rx="3" fill="#9B4F2E" opacity=".85"/><path d="' + ticks + '" stroke="#7A6E58" stroke-width="1"/><g font-family="Sarabun, sans-serif" font-size="10" fill="#5A6258"><text x="2" y="33">0</text><text x="182" y="33">500</text><text x="358" y="33">1000</text></g></svg></div></section>' +
        '<div id="dwrap"><div id="dtop">' + v0.top + '</div>' +
        '<section class="wrap mai-search"><label class="search" style="max-width:560px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span class="sr">ค้นใน 1000 MAI</span><input type="search" id="dq" placeholder="ค้นชื่อโรค อาการ หรือ lab ที่นึกถึง…" value="' + esc(st.q) + '"></label></section>' +
        '<div id="dlist">' + v0.list + '</div></div>',
      after: function () {
        var body = document.getElementById('dwrap'), top = document.getElementById('dtop'), lst = document.getElementById('dlist');
        function keepF() { var f = top.querySelector('.mai-fmt'); if (f) st.fopen = f.open; }
        function paint() { keepF(); var v = diseasesView(st); top.innerHTML = v.top; lst.innerHTML = v.list; }
        function upd(patch) { Object.keys(patch).forEach(function (k) { st[k] = patch[k]; }); var p = {}; Object.keys(patch).forEach(function (k) { if (k !== 'open') p[k] = patch[k]; }); setQuery(route(), p); paint(); }
        document.getElementById('dq').addEventListener('input', function () { upd({ q: this.value.trim() }); });
        body.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          if (b.hasAttribute('data-open')) { var k = b.getAttribute('data-open'); st.open = st.open === k ? '' : k; paint(); var fb = body.querySelector('[data-open="' + k + '"]'); if (fb) fb.focus(); }
          else if (b.hasAttribute('data-k')) {
            var key = b.getAttribute('data-k'), v = b.getAttribute('data-v'), S = selOf(st, key), at = S.indexOf(v);
            if (at >= 0) S.splice(at, 1); else S.push(v);
            var patch = {}; patch[key] = S.join('|'); upd(patch);
            var same = body.querySelector('.mopt[data-k="' + key + '"][data-v="' + (window.CSS && CSS.escape ? CSS.escape(v) : v) + '"]'); if (same) same.focus();
          }
          else if (b.hasAttribute('data-clear')) { var c = { open: '' }; FKEYS.forEach(function (k) { c[k] = ''; }); upd(c); }
          else if (b.hasAttribute('data-e')) upd({ e: st.e === '1' ? '' : '1' });
          else if (b.hasAttribute('data-jump')) { var L = b.getAttribute('data-jump'), t = document.getElementById('mai-L-' + (L === '#' ? 'x' : L)); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          else if (b.hasAttribute('data-ok')) { var ok = LS.get('maiok', []); ok.push(b.getAttribute('data-ok')); LS.set('maiok', ok); paint(); toast('ซ่อนแล้ว — ดูหรือเอากลับได้ที่ “คู่ที่กดว่าไม่ซ้ำไว้”'); }
          else if (b.hasAttribute('data-unok')) { var k2 = b.getAttribute('data-unok'); LS.set('maiok', LS.get('maiok', []).filter(function (x) { return x !== k2; })); paint(); }
          else if (b.hasAttribute('data-showhid')) { st.hid = !st.hid; paint(); }
          else if (b.hasAttribute('data-fok')) { var fo = LS.get('maifmtok', []); fo.push(b.getAttribute('data-fok')); LS.set('maifmtok', fo); paint(); toast('ซ่อนแล้ว — ดูหรือเอากลับได้ที่ “ชื่อที่กดว่าไม่ผิดไว้”'); }
          else if (b.hasAttribute('data-unfok')) { var k3 = b.getAttribute('data-unfok'); LS.set('maifmtok', LS.get('maifmtok', []).filter(function (x) { return x !== k3; })); paint(); }
          else if (b.hasAttribute('data-showfhid')) { st.fhid = !st.fhid; paint(); }
        });
        var rl = document.getElementById('reload'); if (rl) rl.addEventListener('click', loadSheet);
      }
    };
  };

  /* =========================================================
     แผ่นตัวอย่างโรค
     ========================================================= */
  PAGES.disease = function (r) {
    if (r.args[0] === 'new') return maiNewPage();
    var d = findDisease(r.args[0]);
    if (!d) return {
      title: 'ไม่พบโรค', html: '<section class="wrap phead"><div style="display:flex;flex-direction:column;gap:14px"><span class="label">1000 MAI</span><h1 style="font-size:44px">ไม่พบโรคนี้</h1><p class="muted">' + (D.loading ? 'กำลังดึงข้อมูลจาก Google Sheet…' : 'อาจถูกลบหรือเปลี่ยนชื่อในชีต') + '</p><a class="btn ghost" href="#/diseases" style="align-self:flex-start">กลับไป 1000 MAI</a></div></section>'
    };
    var s0 = d.systems[0] || '', col = s0 ? sysCol(s0) : [d.sys.c, '#fff'];
    remember({ href: dHref(d), title: d.name, crumb: '1000 MAI' + (s0 ? ' › ' + s0 : ''), c: col[0] });
    var idx = D.list.indexOf(d), prev = D.list[idx - 1], next = D.list[idx + 1];
    var rel = s0 ? D.list.filter(function (x) { return x !== d && x.systems.indexOf(s0) >= 0; }).sort(function (a, b) { return (b.filled ? 1 : 0) - (a.filled ? 1 : 0); }).slice(0, 8) : [];
    var sheetLink = C.sheet && C.sheet.id ? 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(C.sheet.id) + '/edit#gid=' + encodeURIComponent(C.sheet.gid || '0') + '&range=B' + d.row : '';
    /* ทุกช่องเนื้อหาอยู่ในหน้า (data-col = คอลัมน์ในชีต) — ช่องว่างซ่อนไว้ โผล่ตอนกด "แก้เนื้อหา" ให้พิมพ์เติมได้ */
    var shown = [], empty = [], num = 0;
    function vbox(c) { return '<div class="val' + (c.value ? '' : ' annempty') + '" data-col="' + c.j + '" data-ph="ยังว่าง — พิมพ์เพิ่มได้">' + rich(c.value) + '</div>'; }
    d.groups.forEach(function (g) {
      var cols = g.cols.filter(function (c) { return c.role !== 'brief' && c.role !== 'alias'; });
      if (!cols.length) return;
      var full = cols.filter(function (c) { return c.value; });
      cols.forEach(function (c) { if (!c.value && c.role !== 'onset' && c.role !== 'prog') empty.push(c.sub ? g.label + ' › ' + c.sub : g.label); });
      var one = cols.length === 1 && !cols[0].sub;
      shown.push('<section class="entry' + (full.length ? '' : ' annempty') + '"><span class="num">' + (full.length ? roman(num++) : '+') + '</span><div><h2>' + esc(g.label) + '</h2>' +
        (one ? vbox(cols[0]) :
          cols.map(function (c) {
            var v = c.role === 'onset' ? (c.value ? [c.value] : []) : c.role === 'prog' ? splitMulti(c.value) : null;
            if (v && !v.length) return '';
            return '<div class="mai-sub' + (c.value ? '' : ' annempty') + '"><h3>' + esc(c.sub || g.label) + '</h3>' + (v ? '<div class="mai-tags" contenteditable="false">' + v.map(function (x) { return tagHTML(c.role, x); }).join('') + '</div>' : vbox(c)) + '</div>';
          }).join('')) + '</div></section>');
    });
    var briefBox = d.briefJ >= 0 ? '<div class="lede mai-brief val' + (d.brief ? '' : ' annempty') + '" data-col="' + d.briefJ + '" data-ph="คำอธิบายสั้น — ยังว่าง">' + rich(d.brief) + '</div>' : '';
    function lbl(k, v) { return v ? '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }
    var tags = tagsHTML(d);
    return {
      title: d.name, html:
        '<div class="wrap" style="padding-top:28px;padding-bottom:80px"><nav aria-label="ตำแหน่ง" style="font-size:15px;margin-bottom:28px"><a href="#/diseases">1000 MAI</a>' +
        (s0 ? '<span class="muted"> › </span><a href="#/diseases?sys=' + encodeURIComponent(s0) + '">' + esc(s0) + '</a>' : '') + '<span class="muted"> › </span><span>' + esc(d.name) + '</span></nav>' +
        '<div class="dsheet mai-d"><aside>' +
        '<div class="sheet mai-card" style="position:relative;padding:34px 24px 24px;display:flex;flex-direction:column;gap:14px;align-items:flex-start"><div class="tape" style="left:28px;margin-left:0;transform:rotate(-6deg)"></div>' +
        brush(col[0], 220) + '<span class="k" style="font-size:28px">' + esc(d.name) + '</span>' +
        (d.aliases.length ? '<span class="muted" style="font-size:15px">ชื่ออื่น: ' + d.aliases.map(esc).join(' · ') + '</span>' : '') + '</div>' +
        '<div class="hlabel"><div class="t">หอพรรณไม้โพยหมอ · HERBARIUM MEDICUM</div><dl>' +
        lbl('เลขในชีต', 'No. ' + esc(d.no)) + lbl('Discovering ward', esc(d.ward)) +
        (d.systems.length ? '<div class="full"><dt>ระบบ</dt><dd class="mai-tags" style="padding-top:4px">' + d.systems.map(function (v) { return tagHTML('sys', v); }).join('') + '</dd></div>' : '') +
        lbl('ประเภท', esc(d.type)) + lbl('Genetic', esc(d.gen)) + lbl('ICD-10', esc(d.icd)) + lbl('เคยดูคนไข้', esc(d.seen.join(', '))) +
        lbl('เขียนแล้ว', d.filled + ' / ' + d.total + ' ช่อง') + lbl('แหล่งข้อมูล', D.src === 'sample' ? 'ข้อมูลตัวอย่าง' : 'Google Sheet แถว ' + d.row) +
        '</dl></div>' +
        '<div style="display:flex;flex-direction:column;gap:10px">' + (d.filled ? '<a class="btn" href="#/exam?src=' + encodeURIComponent('d:' + d.id) + '">สร้างข้อสอบจากโรคนี้</a>' : '') +
        (sheetLink ? '<a class="btn ghost" href="' + sheetLink + '" target="_blank" rel="noopener">แก้ข้อมูลใน Google Sheet ↗</a>' : '') + maiDelBtn(d) + '</div></aside>' +
        '<article><div style="display:flex;flex-direction:column;gap:14px;padding-bottom:24px"><span class="label">No. ' + esc(d.no) + (d.ward ? ' · ' + esc(d.ward) : '') + '</span>' +
        '<h1 style="font-size:clamp(34px,5vw,60px)">' + esc(d.name) + '</h1>' +
        (tags ? '<div class="mai-tags">' + tags + '</div>' : '') + (d.pend ? '' : dWardLine(d)) +
        '</div>' +
        (d.pend ? '<p class="warn" style="margin-bottom:14px">โรคนี้เพิ่งเพิ่มจากเว็บ — ' + ({ wait: 'รอเขียนลง Google Sheet', send: 'กำลังเขียนลงชีต', ok: 'เขียนลงชีตแล้ว รอเว็บดึง', err: 'เขียนลงชีตไม่สำเร็จ: ' + esc(d.pend.msg || ''), manual: 'ต้องเพิ่มในชีตเอง', web: 'อยู่แค่ในเว็บ' }[d.pend.st] || '') + ' · แก้เนื้อหาได้หลังเข้าชีตแล้ว</p>' : '') +
        '<div class="mai-body" data-ann="d:' + esc(d.id) + '"' + (d.pend ? ' data-ann-mode="note"' : '') + '>' + briefBox + shown.join('') + '</div>' +
        (!d.filled ? '<div class="empty" style="margin:8px 0 24px"><p class="k" style="font-size:20px">ยังไม่ได้เขียนรายละเอียดของโรคนี้</p><p class="muted">กด "แก้เนื้อหา" แล้วพิมพ์ในช่องที่ว่างได้เลย หรือเพิ่มในชีต</p></div>' : '') +
        (d.filled && empty.length ? '<details class="mai-empty"><summary class="muted">ช่องที่ยังไม่ได้เขียน (' + empty.length + ')</summary><div>' + empty.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + '</div></details>' : '') +
        (rel.length ? '<section style="border-top:1px solid var(--empty);padding-top:28px;margin-top:12px;display:flex;flex-direction:column;gap:10px"><span class="label">ระบบเดียวกัน · ' + esc(s0) + '</span><div style="display:flex;flex-wrap:wrap;gap:8px">' +
          rel.map(function (x) { return '<a class="pill' + (x.filled ? '' : ' mai-dim') + '" href="' + dHref(x) + '">' + esc(x.name) + '</a>'; }).join('') + '</div></section>' : '') +
        '<nav class="mai-pn" aria-label="โรคก่อนหน้าและถัดไป">' +
        (prev ? '<a href="' + dHref(prev) + '"><span class="muted" style="font-size:13px">← ก่อนหน้า</span><span class="k">' + esc(prev.name) + '</span></a>' : '<span></span>') +
        (next ? '<a href="' + dHref(next) + '" style="align-items:flex-end;text-align:right"><span class="muted" style="font-size:13px">ถัดไป →</span><span class="k">' + esc(next.name) + '</span></a>' : '') + '</nav>' +
        '<section style="margin-top:28px" class="sheet"><div style="padding:18px 20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px"><div><div class="k" style="font-size:17px;font-weight:500">ข้อสอบเก่าที่เกี่ยวกับโรคนี้</div><p class="muted" style="font-size:15px">เปิดคลังข้อสอบเก่า MDCU แล้วค้นชื่อโรค</p></div><a class="btn ghost" href="' + esc(C.acUrl) + '" target="_blank" rel="noopener">เปิดคลังข้อสอบเก่า ↗</a></div></section>' +
        '</article></div></div>'
    };
  };

  /* =========================================================
     GOOGLE DOC "โพยหมอ" → Preclinic + Clinic
     ข้อมูลตั้งค่า: data/gdoc.js · ตัวแปลง HTML: gdoc.js · ฉบับเก็บ: gdoc/*.json
     โหลดฉบับเก็บก่อน (เร็ว) แล้วดึง Doc สดจาก Google มาแทนเมื่อสำเร็จ
     ========================================================= */
  var GD = window.POY_GDOC || null, GLIB = window.POY_GDOC_LIB;
  var G = { st: 'idle', err: '', live: 'off', liveAt: 0, snapAt: '', main: null, ex: {}, nodes: [], by: {}, byHead: {}, top: { pre: [], clinic: [] } };
  function gslug(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9ก-๙]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'x'; }
  function gSpec() {
    var m = {};
    ((GD && GD.tree) || []).forEach(function (l, i) { var t = l.replace(/^\s+/, ''); m[t] = { d: Math.floor((l.length - t.length) / 2), i: i }; });
    return m;
  }
  /* no-cache = ถามเซิร์ฟเวอร์ทุกครั้งว่าไฟล์เปลี่ยนไหม (ฉบับเก็บของ Doc โพยหมอถูกอัปเดตอัตโนมัติโดย GitHub Actions) */
  function gFetchJSON(u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + (window.POY_GDOC_V || 1), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function gBuild() {
    var spec = gSpec(), hide = (GD.main.hide || []), nodes = [], by = {}, byHead = {}, used = {};
    function uniq(s) { var k = s, n = 2; while (used[k]) k = s + '-' + (n++); used[k] = 1; return k; }
    function add(n) { n.slug = uniq(n.slug); nodes.push(n); by[n.slug] = n; (n.heads || []).forEach(function (h) { byHead[h.id] = n; }); return n; }
    var tops = [], stack = [], prevDepth = 0, hideD = -1;
    ((G.main && G.main.tabs) || []).forEach(function (t) {
      /* t.d = ชั้นจริงจาก Doc (ฉบับที่ GitHub Actions ดึง) · ไม่มี → ใช้ tree ใน data/gdoc.js */
      var sp = spec[t.title], d = t.d != null ? t.d : sp ? sp.d : prevDepth;
      if (hideD >= 0 && d > hideD) return;
      hideD = -1;
      if (hide.indexOf(t.title) >= 0) { hideD = d; return; }
      d = Math.min(d, stack.length);
      var n = add({ title: t.title || '(แท็บไม่มีชื่อ)', dtitle: t.title, html: t.html, heads: t.heads || [], kids: [], depth: d, kind: 'doc', src: 'main', slug: gslug(t.title), tid: t.tid || '' });
      stack.length = d;
      if (d === 0) tops.push(n); else { n.parent = stack[d - 1]; n.parent.kids.push(n); }
      stack.push(n); prevDepth = d;
    });
    function findTitle(title, pref) {
      var hit = null;
      if (pref) nodes.forEach(function (n) { if (!hit && n.src === pref && n.title === title) hit = n; });
      nodes.forEach(function (n) { if (!hit && n.src === 'main' && n.title === title) hit = n; });
      return hit;
    }
    (GD.extras || []).forEach(function (e) {
      var data = G.ex[e.snap], key = e.snap.replace(/^.*\/|\.json$/g, '');
      if (e.kind === 'sheet') {
        var parent = findTitle(e.under);
        if (!parent) return;
        var g = add({ title: e.title, html: '', heads: [], kids: [], kind: 'sheets', src: key, from: e.from, at: data ? data.at : '', pending: !data, snap: e.snap, slug: key });
        g.parent = parent; parent.kids.push(g);
        if (data) data.sheets.forEach(function (s) {
          var c = add({ title: s.title, html: s.html, css: s.css, scope: s.scope, heads: [], kids: [], kind: 'sheet', src: key, from: e.from, at: data.at, slug: key + '-' + gslug(s.title) });
          c.parent = g; g.kids.push(c);
        });
      } else if (data) {
        /* tabs: true = รายการแท็บและที่แขวนอยู่ในไฟล์เอง (under ของแต่ละแท็บ) */
        (e.tabs === true ? data.tabs.map(function (x) { return { tab: x.title, under: x.under }; }) : e.tabs || []).forEach(function (m) {
          var t = data.tabs.filter(function (x) { return x.title === m.tab; })[0];
          var parent = findTitle(m.under, key);
          if (!t || !parent) return;
          var n = add({ title: t.title, html: t.html, heads: t.heads || [], kids: [], kind: 'doc', src: key, from: t.from || e.from, at: data.at, badge: e.badge, slug: t.slug || key + '-' + gslug(t.title), inst: e.inst, code: t.code, fcode: t.fcode || t.code, wfile: t.code ? t.ward : '' });
          n.parent = parent; parent.kids.push(n);
        });
      }
    });
    /* area = ฝั่งเดิมของแท็บ (pre = หมวดตาม system · clinic = Clinical skills / Symptomatology / สรุปวอร์ด)
       lv / wards = ป้ายระดับและวอร์ด — จาก tags ใน data/gdoc.js (แท็บย่อยได้ป้ายตามแท็บแม่)
       แท็บใต้ "สรุปวอร์ด" ได้วอร์ดจากชื่อแท็บเอง (เช่น Surgery → Gen Sx + Subspe Sx) */
    var TAGS = GD.tags || {};
    var gone = gStructApply(tops, add, by);
    if (Object.keys(gone).length) { var rm = {}; nodes.forEach(function (n) { for (var p = n; p; p = p.parent) if (gone[p.slug]) { rm[n.slug] = 1; break; } }); nodes = nodes.filter(function (n) { return !rm[n.slug]; }); }
    var WT = gWebTags();
    function fill(n, area, ck, top, d, lv, wards) {
      var t = WT[n.slug] || TAGS[n.title] || {};
      n.area = area; n.ck = ck; n.topN = top; n.depth = d;
      n.lv = t.lv || lv;
      n.wards = t.ward ? t.ward.slice() : wards.slice();
      if (ck === 'ward' && d === 1 && !t.ward) n.wards = wardsByName(n.title);
      n.wards = n.wards.filter(function (id) { return !!wardById(id); });
      n.ownTag = !!(WT[n.slug] || (TAGS[n.title] || {}).ward);
      n.kids.forEach(function (k) { fill(k, area, ck, top, d + 1, n.lv, n.wards); });
    }
    var T = { pre: [], clinic: [] };
    tops.forEach(function (n) { var ck = (GD.clinic || {})[n.title] || ''; fill(n, ck ? 'clinic' : 'pre', ck, n, 0, ck ? 'clinic' : '', []); T[ck ? 'clinic' : 'pre'].push(n); });
    G.nodes = nodes; G.by = by; G.byHead = byHead; G.top = T;
    gPaintDrawer();
  }
  function gLook(n) { var t = n.topN || n, l = (GD.look || {})[t.title]; return l ? { c: l[0], pig: l[1], th: l[2] } : { c: '#5A6258', pig: '', th: '' }; }
  /* ไฟล์ L/R ของวอร์ด: เนื้อหาชุดเดียว เปิดได้ทั้งจาก system และจากหน้าวอร์ด (data-ann เดียวกัน โน้ต/ที่แก้จึงตรงกัน) */
  var G_WCTX = null;
  function gHref(n, to) {
    var q = to ? '?to=' + encodeURIComponent(to) : '';
    if (G_WCTX && gPath(n).indexOf(G_WCTX.top) >= 0) return '#/kb/ward/' + G_WCTX.w.id + '/f/' + encodeURIComponent(n.slug) + q;
    return '#/kb/' + encodeURIComponent(n.slug) + q;
  }
  /* วอร์ด (data/clinic.js) ที่ชื่อแท็บตรงกับคำใน match */
  function wardsByName(title) {
    var t = String(title || '').toLowerCase();
    return CLI.wards.filter(function (w) { return (w.match || []).some(function (m) { return t.indexOf(m) >= 0; }); }).map(function (w) { return w.id; });
  }
  function wardById(id) { return CLI.wards.filter(function (w) { return w.id === id; })[0] || (id === 'none' ? WARD_NONE : null); }
  var WARD_NONE = { id: 'none', y: 0, name: 'ยังไม่มีวอร์ด', full: 'เนื้อหาที่ยังไม่เข้าวอร์ดไหน (เช่น preclinic ล้วน)', c: '#8A8F86' };
  /* ป้ายวอร์ดที่แก้ในเว็บ (poymor_struct act:'tag') — อันล่าสุดของแต่ละแท็บชนะ */
  function gWebTags() {
    var o = {};
    STRUCT.forEach(function (x) { if (x.act === 'tag' && x.slug) o[x.slug] = x.ward == null ? null : { ward: x.ward }; });
    Object.keys(o).forEach(function (k) { if (!o[k]) delete o[k]; });
    return o;
  }
  function gFull(n) { return !!(n.html && n.html.replace(/<[^>]+>/g, '').trim()) || (n.kind === 'sheet' && n.html); }
  function gCount(n) { var a = 0, b = 0; (function w(x) { b++; if (gFull(x)) a++; x.kids.forEach(w); })(n); return [a, b]; }
  function gFlat(n) { var o = []; (function w(x) { o.push(x); x.kids.forEach(w); })(n); return o; }
  function gPath(n) { var p = []; while (n) { p.unshift(n); n = n.parent; } return p; }
  function gRefresh(liveOnly) {
    var r = route();
    if (r.name === 'kb' || r.name === '' || (!liveOnly && r.name === 'exam')) render(true);
  }
  function gLoad() {
    if (!GD || G.st !== 'idle') return;
    G.st = 'loading';
    var docExtras = (GD.extras || []).filter(function (e) { return e.kind !== 'sheet'; });
    Promise.all([gFetchJSON(GD.main.snap)].concat(docExtras.map(function (e) { return gFetchJSON(e.snap).then(function (j) { G.ex[e.snap] = j; }, function (x) { console.warn('gdoc extra', e.snap, x); }); })))
      .then(function (res) { G.main = res[0]; G.snapAt = res[0].at || ''; G.st = 'ready'; gBuild(); setTimeout(glTree, 0); })
      .catch(function (e) { G.st = 'err'; G.err = e.message || String(e); })
      .then(function () { gRefresh(false); gLive(); });
  }
  /* ดึง Doc สด — export HTML ของ Google (Doc ต้องแชร์ Anyone with the link) */
  function gLive() {
    if (!GD || !GD.main.live || !GD.main.id || !GLIB || G.live === 'loading') return;
    G.live = 'loading';
    fetch('https://docs.google.com/document/d/' + GD.main.id + '/export?format=html&t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (h) {
        var o = GLIB.parse(h, {});
        if (!o.tabs.length || !o.tabs.some(function (t) { return t.title; })) throw new Error('ไม่พบแท็บใน Doc (อาจยังไม่ได้แชร์ Anyone with the link)');
        G.main = { tabs: o.tabs, at: '' }; G.live = 'ok'; G.liveAt = Date.now(); G.liveErr = '';
        if (G.st !== 'ready') G.st = 'ready';
        gBuild(); gRefresh(true);
      })
      .catch(function (e) { console.warn('gdoc live', e); G.live = 'fail'; G.liveErr = e.message || String(e); G.liveAt = Date.now(); gPaintLive(); });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && G.st === 'ready' && G.live !== 'loading' && Date.now() - G.liveAt > 10 * 60 * 1000) gLive();
  });
  /* ชีตโหลดเมื่อจำเป็น (ไฟล์ใหญ่) */
  function gNeedSheets(nodes) {
    var need = [];
    nodes.forEach(function (n) { if (n.kind === 'sheets' && n.pending && !n.loading) need.push(n); });
    need.forEach(function (n) {
      n.loading = true;
      gFetchJSON(n.snap).then(function (j) { G.ex[n.snap] = j; gBuild(); gRefresh(true); }, function (e) { n.loading = false; n.err = e.message || String(e); gRefresh(true); });
    });
  }
  /* ลิงก์ตรงไปชีตที่ยังไม่ได้โหลด → โหลดตารางทั้งหมดที่ค้างก่อน */
  function gPendingSheets() {
    var p = G.nodes.filter(function (n) { return n.kind === 'sheets' && n.pending && !n.err; });
    gNeedSheets(p);
    return p.length > 0;
  }
  function gLiveHTML() {
    if (glOn()) return GL.treeAt ? '<span class="live" data-glive><i></i>อ่านสดจาก Google Doc · เช็กเมื่อ ' + esc(fmtTime(new Date(GL.treeAt))) + '</span>' : '<span class="live off" data-glive><i></i>กำลังเช็กกับ Google Doc…</span>';
    if (!GD || !GD.main.live) return '<span class="live" data-glive title="GitHub Actions ดึง Doc มาอัปเดตเว็บทุก ~10 นาที"><i></i>อัปเดตจาก Google Doc อัตโนมัติ · ล่าสุด ' + esc(G.snapAt) + '</span>';
    if (G.live === 'ok') return '<span class="live" data-glive><i></i>ดึงสดจาก Google Doc · ' + esc(fmtTime(new Date(G.liveAt))) + '</span>';
    if (G.live === 'fail') return '<span class="live err" data-glive title="' + esc(G.liveErr || '') + '"><i></i>ดึง Doc สดไม่ได้ · ใช้ฉบับวันที่ ' + esc(G.snapAt) + '</span>';
    return '<span class="live off" data-glive><i></i>กำลังดึง Doc สด… (ระหว่างนี้ใช้ฉบับวันที่ ' + esc(G.snapAt) + ')</span>';
  }
  function gPaintLive() { document.querySelectorAll('[data-glive]').forEach(function (el) { el.outerHTML = gLiveHTML(); }); }
  /* ป้ายระดับ + วอร์ดของแท็บ (กดวอร์ดไปหน้ารวมของวอร์ดนั้น) */
  function gTagLine(n) {
    var h = (n.lv === 'clinic' ? '<span class="kbtag lv">Clinic</span>' : n.lv === 'pre' ? '<span class="kbtag lv">Preclinic</span>' : '') +
      ((n.wards || []).length ? (n.wards || []).map(function (id) { var w = wardById(id); return w ? '<a class="kbtag" href="#/kb/ward/' + w.id + '" style="--w:' + w.c + '">' + esc(w.name) + '</a>' : ''; }).join('') : '<a class="kbtag" href="#/kb/ward/none" style="--w:' + WARD_NONE.c + '">ยังไม่มีวอร์ด</a>');
    return '<div class="kbtags">' + (n.inst ? srcBadges(n.inst) : '') + h + '<button type="button" class="kbtag kbtagedit" data-tagedit="' + esc(n.slug) + '" aria-expanded="false">แก้ป้ายวอร์ด</button></div><div class="tagpick" data-tagpick="' + esc(n.slug) + '" hidden></div>';
  }
  function gSrcLine(n) {
    if (n.src === 'main') return '<span class="gsrcrow"><span class="gsrcw" data-gsrc="' + esc(n.slug) + '">' + glLine(n) + '</span>' + glBtn() + '</span>';
    return '<span class="muted" style="font-size:14px">จาก ' + esc(n.from || '') + ' · ดึงไว้เมื่อ ' + esc(n.at || '') + ' (ไม่อัปเดตเอง)</span>';
  }
  function gPaintDrawer() {
    var box = document.getElementById('dsub-kb-sys');
    if (!box) return;
    box.innerHTML = '<span class="dsgrp">ตาม system</span>' + G.top.pre.map(function (n) { return '<a href="' + gHref(n) + '" data-r="kb/' + esc(n.slug) + '">' + esc(n.title) + '</a>'; }).join('');
  }
  function gText(n) {
    var ed = shPeek('g:' + n.slug), own = !!ed;   /* หน้าที่แก้เองในเว็บ → ใช้ฉบับที่แก้ (เช่นตอนออกข้อสอบ) */
    if (n._t != null && !own) return n._t;
    var h = String(own ? ed.h : n.html || '').replace(/<\/(p|h\d|li|tr|figure)>/g, '$&\n').replace(/<br>/g, '\n').replace(/<\/td>/g, ' | ');
    var div = document.createElement('div'); div.innerHTML = h.replace(/<style[\s\S]*?<\/style>/g, '');
    var t = div.textContent.replace(/[ \t ]+/g, ' ').replace(/ ?\| ?\n/g, '\n').replace(/\n\s*\n+/g, '\n').trim();
    if (!own) n._t = t;
    return t;
  }
  function gWaiting(area) {
    var msg = G.st === 'err' ? '<p class="warn">โหลดสรุปจาก Google Doc ไม่สำเร็จ: ' + esc(G.err) + '</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเปิดสรุปจาก Google Doc…</p>';
    return '<section class="wrap" style="padding:24px 32px 80px"><div class="empty" style="text-align:left">' + msg + '</div></section>';
  }
  /* ---------- หน้าของแต่ละแท็บ ---------- */
  function gTreeNav(top, cur) {
    var path = gPath(cur);
    function item(n) {
      var on = n === cur, open = path.indexOf(n) >= 0;
      var s = '<a href="' + gHref(n) + '" class="gti-a' + (on ? ' on' : '') + (gFull(n) || n.kind === 'sheets' ? '' : ' gempty') + '" style="--d:' + (n.depth - top.depth) + '"' + (on ? ' aria-current="page"' : '') + '>' +
        (n.kind === 'sheets' ? '<span class="gico" aria-hidden="true">▦</span>' : n.kind === 'sheet' ? '<span class="gico" aria-hidden="true">▤</span>' : '') + '<span>' + esc(n.title) + '</span>' + (n.src !== 'main' && n.kind === 'doc' ? '<span class="gsrc">' + esc(n.badge || 'DocQ') + '</span>' : '') + '</a>';
      if (on && n.heads && n.heads.length) {
        var hs = n.heads.filter(function (h) { return h.l <= 2 && h.t; }).slice(0, 80);
        if (hs.length) s += '<div class="gtoc" style="--d:' + (n.depth - top.depth) + '">' + hs.map(function (h) { return '<a href="' + gHref(n, h.id) + '" class="l' + h.l + '">' + esc(h.t) + '</a>'; }).join('') + '</div>';
      }
      if (n.kids.length && (open || n.depth - top.depth < 1 || n.kind !== 'sheets')) {
        if (n === top) s += n.kids.map(item).join('');
        else {
          /* หัวข้อที่มีแท็บย่อย: ปุ่มเปิด/ปิดแท็บย่อยทั้งหมด (จำค่าไว้ในเครื่อง) · ค่าเริ่มต้นเปิดเฉพาะสายที่กำลังอ่าน */
          var sv = gTogState()[n.slug], ex = sv != null ? !!sv : open;
          s = '<div class="gtrow">' + s + '<button type="button" class="gtt" data-gtt="' + esc(n.slug) + '" aria-expanded="' + ex + '" aria-label="เปิด/ปิดหัวข้อย่อยของ ' + esc(n.title) + '" title="' + n.kids.length + ' หัวข้อย่อย"><span class="gttn">' + n.kids.length + '</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></svg></button></div>' +
            '<div class="gtk" data-gtk="' + esc(n.slug) + '"' + (ex ? '' : ' hidden') + '>' + n.kids.map(item).join('') + '</div>';
        }
      }
      return s;
    }
    var lk = gLook(top);
    var hasTog = top.kids.some(function (k) { return k.kids.length; });
    return '<details class="gtree" open><summary><span class="sw" style="background:' + lk.c + ';width:18px;height:18px"></span><span class="k" style="font-size:19px">' + esc(top.title) + '</span>' + (top.kids.length ? '<span class="muted gtc">' + top.kids.length + ' หัวข้อย่อย</span>' : '') + '<span class="gchev" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></svg></span><span class="sr">สารบัญ</span></summary>' +
      (hasTog ? '<div class="gtall"><button type="button" class="chip" data-gtall="1">ขยายทั้งหมด</button><button type="button" class="chip" data-gtall="0">ย่อทั้งหมด</button></div>' : '') +
      '<nav class="tree" aria-label="แท็บใน ' + esc(top.title) + '">' + item(top) + '</nav></details>';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-siref]');
    if (!a) return;
    e.preventDefault();
    var li = document.getElementById(a.getAttribute('data-siref'));
    if (!li) return;
    var d = li.closest('details'); if (d) d.open = true;
    li.scrollIntoView({ block: 'center' });
    li.classList.remove('si-hit'); void li.offsetWidth; li.classList.add('si-hit');
  });
  function gTogState() { try { return JSON.parse(localStorage.getItem('poy.gtt') || '{}') || {}; } catch (e) { return {}; } }
  function gTogSave(m) { try { localStorage.setItem('poy.gtt', JSON.stringify(m)); } catch (e) { } }
  function gTogSet(btn, ex, m) {
    var k = btn.getAttribute('data-gtt'), box = btn.parentNode.nextElementSibling;
    btn.setAttribute('aria-expanded', String(ex));
    if (box && box.classList.contains('gtk')) box.hidden = !ex;
    m[k] = ex ? 1 : 0;
  }
  function gKidCards(n) {
    if (!n.kids.length) return '';
    return '<div class="gkids">' + n.kids.map(function (k) {
      var c = gCount(k);
      return '<a class="sheet gkid" href="' + gHref(k) + '"><span class="k" style="font-size:17px;font-weight:500">' + (k.kind === 'sheets' ? '▦ ' : k.kind === 'sheet' ? '▤ ' : '') + esc(k.title) + '</span>' +
        '<span class="muted" style="font-size:13px">' + (k.kind === 'sheets' ? (k.kids.length ? k.kids.length + ' ชีต' : 'ตาราง') : k.kind === 'sheet' ? 'ชีต' : (gFull(k) ? 'มีเนื้อหา' : 'ยังว่าง') + (c[1] > 1 ? ' · ' + (c[1] - 1) + ' แท็บย่อย' : '')) + (k.src !== 'main' && k.kind === 'doc' ? ' · ' + esc(k.badge || 'DocQ') : '') + '</span></a>';
    }).join('') + '</div>';
  }
  function gSheetBody(n) {
    var sibs = n.parent ? n.parent.kids : [n];
    return '<div class="gsheets"><nav class="gstabs" aria-label="ชีต">' + sibs.map(function (s) { return '<a class="chip' + (s === n ? ' on" aria-current="page' : '') + '" href="' + gHref(s) + '">' + esc(s.title) + '</a>'; }).join('') + '</nav>' +
      (n.html ? '<style>' + n.css + '</style><div class="gsheet ' + esc(n.scope) + '"><div class="gsw" data-ann="g:' + esc(n.slug) + '">' + n.html + '</div></div>' : '<div class="empty"><p class="muted">ชีตนี้ว่าง</p></div>') + '</div>';
  }
  function gNodePage(n, r, ctx) {
    G_WCTX = ctx || null;
    try { return gNodePage_(n, r, ctx); } finally { G_WCTX = null; }
  }
  function gNodePage_(n, r, ctx) {
    var top = ctx ? ctx.top : n.topN || n, lk = gLook(n), path = gPath(n);
    var sysLink = '';
    if (ctx) {
      G_WCTX = null;
      sysLink = '<a class="chip" href="' + gHref(top) + '">อยู่ใน Medical Soil ที่ ' + esc(gPath(top).slice(0, -1).map(function (x) { return x.title; }).join(' › ')) + ' →</a>';
      G_WCTX = ctx;
      path = path.slice(path.indexOf(top));
    }
    gNeedSheets(gFlat(top));
    remember({ href: gHref(n), title: n.title, crumb: ctx ? 'Medical Soil › ตามวอร์ด › ' + ctx.w.name : 'Medical Soil › ' + path.slice(0, -1).map(function (x) { return x.title; }).join(' › '), c: lk.c });
    var flat = gFlat(top).filter(function (x) { return x.kind !== 'sheets' || true; }), i = flat.indexOf(n), prev = flat[i - 1], next = flat[i + 1];
    var crumb = path.map(function (x, k) { return k === path.length - 1 ? '<span>' + esc(x.title) + '</span>' : '<a href="' + gHref(x) + '">' + esc(x.title) + '</a>'; }).join('<span class="muted"> › </span>');
    var body;
    if (n.kind === 'sheet') body = gSheetBody(n);
    else if (n.kind === 'sheets') body = n.pending ? (n.err ? '<p class="warn">โหลดตารางไม่สำเร็จ: ' + esc(n.err) + '</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเปิดตาราง…</p>') :
      '<p class="muted">แยกตามชีตเหมือนในไฟล์เดิม — เลือกชีตด้านล่าง</p>' + gKidCards(n);
    else body = '<div class="gdoc" data-ann="g:' + esc(n.slug) + '" data-ph="ยังว่าง — พิมพ์เนื้อหาได้เลย">' + (gFull(n) ? n.html : '') + '</div>' + (gFull(n) || shPeek('g:' + n.slug) ? '' : '<div class="empty" style="text-align:left"><p class="muted">แท็บนี้ยังไม่มีเนื้อหา — กด "แก้เนื้อหา" แล้วพิมพ์ได้เลย' + (n.kids.length ? ' — มีแท็บย่อยด้านล่าง' : '') + '</p></div>') +
      (n.kids.length ? '<div class="gsub"><span class="label">แท็บย่อยใน ' + esc(n.title) + '</span>' + gKidCards(n) + '</div>' : '');
    var pmLinks = !ctx && (n.topN || n) === n && n.area === 'pre' ? pmChFor(n.title).map(function (c) { return '<a class="chip" href="#/kb/pm?ch=' + c.id + '">Pocket Medicine › ' + esc(c.t) + ' →</a>'; }).join('') : '';
    var tools = sysLink + pmLinks + (gFull(n) ? '<a class="chip" href="#/exam?src=' + encodeURIComponent('g:' + n.slug) + '">สร้างข้อสอบจากหน้านี้</a>' : '') +
      (n.src === 'main' ? '<a class="chip" href="https://docs.google.com/document/d/' + esc(GD.main.id) + '/edit" target="_blank" rel="noopener">เปิด Doc ต้นฉบับ ↗</a>' : '');
    var art = '<article class="sheet doc gdocart"><div style="display:flex;flex-direction:column;gap:10px"><nav class="muted" aria-label="ตำแหน่ง" style="font-size:14px">' + '<a href="#/kb">Medical Soil</a>' + (ctx ? '<span class="muted"> › </span><a href="#/kb/ward">ตามวอร์ด</a><span class="muted"> › </span><a href="#/kb/ward/' + ctx.w.id + '">' + esc(ctx.w.name) + '</a>' : n.ck === 'ward' ? '<span class="muted"> › </span><a href="#/kb/ward">ตามวอร์ด</a>' : n.ck === 'skills' ? '<span class="muted"> › </span><a href="#/kb/skills">Clinical skills</a>' : '') + '<span class="muted"> › </span>' + crumb + '</nav>' +
      '<h2 style="overflow-wrap:anywhere">' + esc(n.title) + '</h2>' + gTagLine(n) + (n.src === 'web' ? '<span class="muted" style="font-size:14px">แท็บที่สร้างในเว็บ' + (n.web.byName ? ' โดย ' + esc(n.web.byName) : '') + '</span>' : gSrcLine(n)) + gTabTools(n) + (tools ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' + tools + '</div>' : '') + '</div>' + body +
      '<nav aria-label="หน้าก่อนหน้าและถัดไป" class="gpn">' +
      (prev ? '<a href="' + gHref(prev) + '"><span class="muted" style="font-size:13px">← ก่อนหน้า</span><span class="k" style="font-size:17px;font-weight:500">' + esc(prev.title) + '</span></a>' : '<span></span>') +
      (next ? '<a href="' + gHref(next) + '" style="align-items:flex-end;text-align:right"><span class="muted" style="font-size:13px">ถัดไป →</span><span class="k" style="font-size:17px;font-weight:500">' + esc(next.title) + '</span></a>' : '') + '</nav></article>';
    return {
      title: n.title,
      html: '<div class="wrap reader greader">' + gTreeNav(top, n) + art + '</div>',
      after: gAfter
    };
  }
  /* ---------- อ่าน Doc สดผ่าน Apps Script (ไม่ต้องรอ GitHub Actions ซึ่งจริง ๆ รันราวชั่วโมงละครั้ง) ----------
     โครงแท็บ: ?op=tree ทุกครั้งที่เปิดเว็บ (แท็บใหม่/เปลี่ยนชื่อ/ย้ายขึ้นทันที) · เนื้อหา: ?op=tab เฉพาะแท็บที่กำลังเปิดอ่าน
     ข้อความเหมือนฉบับเก็บ = ใช้ฉบับเก็บต่อ (รูปเป็นไฟล์ในเว็บ) · ต่าง = ใช้ฉบับสด */
  var GL = { tree: null, treeL: false, treeAt: 0, tab: {} };
  function glOn() { return !!(aiUrl() && GD && GD.main.id && GLIB); }
  function glGet(q) {
    return fetch(aiUrl() + '?' + q, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || (j.notai ? 'ไฟล์ไม่ใช่ [AI]' : 'อ่านไม่ได้')); return j; });
  }
  function glTree() {
    if (!glOn() || GL.treeL || G.st !== 'ready' || (GL.tree && Date.now() - GL.treeAt < 120000)) return;
    GL.treeL = true;
    glGet('op=tree&id=' + encodeURIComponent(GD.main.id)).then(function (j) {
      GL.tree = j.tabs; GL.treeAt = Date.now();
      var hide = GD.main.hide || [], keep = [], skip = null;
      j.tabs.forEach(function (t) { if (skip != null && t.d > skip) return; skip = hide.indexOf(t.title) >= 0 ? t.d : null; if (skip == null) keep.push(t); });
      var old = G.main.tabs || [], snap = {}, st = [];
      old.forEach(function (t) { st.length = t.d || 0; st.push(t.title); snap[st.join('\u0001')] = t; });
      var out = [], st2 = [], changed = keep.length !== old.length;
      keep.forEach(function (t, i) {
        st2.length = t.d; st2.push(t.title);
        var o = snap[st2.join('\u0001')];
        if (!o || !old[i] || old[i].title !== t.title || (old[i].d || 0) !== t.d) changed = true;
        out.push({ title: t.title, d: t.d, tid: t.id, html: o ? o.html : '', heads: o ? o.heads || [] : [] });
      });
      G.main = { tabs: out, at: G.main.at };
      gBuild();
      gPaintLive();
      if (changed && !annEditing()) gRefresh(true);
      glMaybeTab();
      if (!changed && route().name === 'kb' && !route().args[0]) toast('ตรงกับ Google Doc แล้ว');
    }).catch(function (e) { console.warn('live tree', e); }).then(function () { GL.treeL = false; });
  }
  function glText(h) { var d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<style[\s\S]*?<\/style>/g, ''); return d.textContent.replace(/\s+/g, ' ').trim() + '|' + d.querySelectorAll('img').length; }
  function glLine(n) {
    var s = n.tid && GL.tab[n.tid];
    if (!glOn()) return gLiveHTML();
    if (s && s.L) return '<span class="live off"><i></i>กำลังเช็กกับ Google Doc…</span>';
    if (s && s.err) return '<span class="live err" title="' + esc(s.err) + '"><i></i>ดึงสดไม่ได้ · ใช้ฉบับวันที่ ' + esc(G.snapAt) + '</span>';
    if (s && s.at) return '<span class="live"><i></i>ตรงกับ Google Doc · เช็กเมื่อ ' + esc(fmtTime(new Date(s.at))) + '</span>';
    return '<span class="live off"><i></i>กำลังเช็กกับ Google Doc…</span>';
  }
  /* ปุ่ม "ดึงใหม่" แบบ 1000 MAI — ถาม Google Doc ใหม่ทันที (โครงแท็บ + แท็บที่เปิดอยู่) */
  function glBtn() { return glOn() ? '<button class="chip glre" type="button" data-glreload>ดึงใหม่</button>' : ''; }
  function glReload() {
    GL.treeAt = 0; GL.tree = null;
    var r = route(), n = r.name === 'kb' && G.by[r.args[0]];
    if (n && n.tid && GL.tab[n.tid]) GL.tab[n.tid].at = 0;
    if (n) glPaint(n);
    glTree();
    toast('กำลังดึงจาก Google Doc…');
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-glreload]')) { e.preventDefault(); glReload(); } });
  function glPaint(n) { document.querySelectorAll('[data-gsrc="' + n.slug + '"]').forEach(function (el) { el.innerHTML = glLine(n); }); }
  function glMaybeTab() { var r = route(); if (r.name === 'kb' && G.by[r.args[0]]) glTab(G.by[r.args[0]]); }
  function glTab(n) {
    if (!glOn() || !n || n.src !== 'main') return;
    if (!n.tid) { glTree(); return; }
    var s = GL.tab[n.tid] || (GL.tab[n.tid] = {});
    if (s.L || (s.at && Date.now() - s.at < 60000)) return;
    s.L = true; glPaint(n);
    glGet('op=tab&id=' + encodeURIComponent(GD.main.id) + '&tab=' + encodeURIComponent(n.tid)).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'อ่านแท็บไม่ได้');
      var r = GLIB.fromScript(j, { prefix: 'g' }), html = r.html, heads = r.heads;   /* export หรือ HTML ที่สร้างจากตัว Doc — แปลงด้วยตัวเดียวกัน หน้าตาเหมือนกัน */
      s.at = Date.now(); s.err = '';
      if (glText(html) !== glText(n.html) || annOverlayOld('g:' + n.slug)) {
        G.main.tabs.forEach(function (t) { if (t.tid === n.tid) { t.html = html; t.heads = heads; } });
        n.html = html; n.heads = heads; n._t = null;
        var cur = route();
        if (cur.name === 'kb' && G.by[cur.args[0]] === n && !annEditing()) { s.L = false; render(true); return; }
      }
    }).catch(function (e) { s.err = e.message || String(e); s.at = Date.now(); }).then(function () { s.L = false; glPaint(n); });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { glTree(); glMaybeTab(); } });
  /* เปิดค้างไว้ก็ตามเอง: เช็กกับ Google Doc ทุก 2 นาทีตอนหน้าเปิดอยู่ (ไม่ทำตอนกำลังแก้) */
  setInterval(function () { if (document.visibilityState === 'visible' && !annEditing()) { glTree(); glMaybeTab(); } }, 120000);
  function gAfter() {
    setTimeout(glMaybeTab, 0);
    var t = document.querySelector('.gtree');
    if (t && window.matchMedia('(max-width: 899px)').matches) t.open = false;
    if (t) t.addEventListener('click', function (e) {
      var b = e.target.closest('.gtt'), all = e.target.closest('[data-gtall]'), m;
      if (b) { e.preventDefault(); m = gTogState(); gTogSet(b, b.getAttribute('aria-expanded') !== 'true', m); gTogSave(m); }
      else if (all) { e.preventDefault(); m = gTogState(); var ex = all.getAttribute('data-gtall') === '1'; t.querySelectorAll('.gtt').forEach(function (x) { gTogSet(x, ex, m); }); gTogSave(m); }
    });
    document.querySelectorAll('.gdoc [data-anchor]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var id = a.getAttribute('data-anchor'), el = document.getElementById(id);
        if (el) { el.scrollIntoView(); return; }
        var n = G.byHead[id]; if (n) location.hash = gHref(n, id);
      });
    });
    document.querySelectorAll('.gdoc img').forEach(function (im) { im.addEventListener('error', function () { im.alt = 'โหลดรูปไม่ได้'; im.classList.add('gbad'); }); });
  }
  /* ---------- ค้นในสรุป ---------- */
  function gSearchHTML(q, area) {
    var ql = q.toLowerCase(), hits = [];
    G.nodes.forEach(function (n) {
      if (area && n.area !== area) return;
      var t = gText(n), i = t.toLowerCase().indexOf(ql), ti = n.title.toLowerCase().indexOf(ql) >= 0;
      if (i < 0 && !ti) return;
      var snip = '';
      if (i >= 0) { var a = Math.max(0, i - 50); snip = (a ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, i + q.length + 70)) + '…'; }
      hits.push('<a href="' + gHref(n) + '"><span class="pn"><span class="sw" style="background:' + gLook(n).c + '"></span></span><span><b>' + esc(gPath(n).map(function (x) { return x.title; }).join(' › ')) + '</b>' + (snip ? '<small>' + snip.replace(/\n/g, ' ') + '</small>' : '') + '</span></a>');
    });
    var nh = noteHits(function (k) { if (k.indexOf('g:') !== 0) return false; var n = G.by[k.slice(2)]; return n && (!area || n.area === area); }, q);
    return '<span class="label">พบ ' + hits.length + ' หน้า' + (nh.length ? ' · โน้ต ' + nh.length : '') + (hits.length > 80 ? ' · แสดง 80 แรก' : '') + '</span>' + noteHitLinks(nh, q) + hits.slice(0, 80).join('');
  }
  function gSearchBar(area, ph) {
    return '<div class="sxbar"><form class="search sxsearch" id="gsf" role="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<label class="sr" for="gq3">ค้นในสรุป</label><input id="gq3" type="search" placeholder="' + esc(ph) + '" data-area="' + area + '"></form>' + gLiveHTML() + glBtn() + '</div><div id="gres" class="sxres" hidden></div>';
  }
  function gSearchAfter() {
    var inp = document.getElementById('gq3'), res = document.getElementById('gres'), t = null;
    if (!inp) return;
    function run() {
      var v = inp.value.trim();
      if (v.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
      res.hidden = false; res.innerHTML = gSearchHTML(v, inp.getAttribute('data-area'));
    }
    inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 220); });
    document.getElementById('gsf').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(t); run(); });
  }
  function gTopCard(n) {
    var lk = gLook(n), c = gCount(n);
    return '<a class="sheet sys" href="' + gHref(n) + '">' +
      '<svg width="100%" height="30" viewBox="0 0 240 34" preserveAspectRatio="none" aria-hidden="true"><path d="M3 18 C30 6 90 4 160 9 C200 12 228 14 237 19 C214 28 150 31 86 29 C44 28 12 25 3 18Z" fill="' + lk.c + '" opacity=".88"/></svg>' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h3 style="font-size:20px;overflow-wrap:anywhere">' + esc(n.title) + '</h3>' + (lk.pig ? '<span class="muted" style="font-size:12px;font-style:italic;white-space:nowrap">' + esc(lk.pig) + '</span>' : '') + '</div>' +
      (lk.th ? '<span class="muted" style="font-size:15px">' + esc(lk.th) + '</span>' : '') +
      '<span style="font-size:14px;margin-top:auto;border-top:1px dashed var(--rule);padding-top:10px">' + (n.kids.length ? esc(n.kids.slice(0, 4).map(function (k) { return k.title; }).join(' · ')) + (n.kids.length > 4 ? ' …' : '') : 'แท็บเดียว') + '</span>' +
      '<span class="muted" style="font-size:13px">' + c[0] + ' / ' + c[1] + ' หน้ามีเนื้อหา</span></a>';
  }

  /* =========================================================
     Medical Soil (#/kb) — รวม Preclinic + Clinic เป็นคลังเดียว
     ที่เก็บหลัก = แท็บตาม system ใน Doc โพยหมอ (ไม่ว่าจะเรียนตอนปีไหน)
     วอร์ด = ป้าย/มุมมอง (#/kb/ward/<id>) ไม่ใช่ที่เก็บ · Clinical skills + Symptomatology = ทักษะที่ข้าม system
     ========================================================= */
  var KB_SUB = { symp: 1, skills: 1, ward: 1, approach: 1, x: 1, pm: 1, gp: 1 };
  /* กลุ่ม "<วอร์ด> Exclusive" — บทที่ไม่เข้า system ไหน เป็นโลกของมันเอง ติดป้ายวอร์ดอย่างเดียว
     บทที่ clone มาจากติว NL (nl: <id> ใน data/nl.js) ใช้ data-ann เดียวกับต้นฉบับ → แก้/โน้ตที่ไหนก็ตรงกันทั้งสองที่ */
  var KB_EXCL = [
    { id: 'ped', ward: 'ped', title: 'Ped Exclusive', th: 'เรื่องเฉพาะกุมารฯ ที่ไม่เข้า system ไหน', items: [{ id: 'neonatology', title: 'Neonatology', nl: 'nl2-neonatology-mdcu' }] }
  ];
  function exclItem(g, it) { var n = it.nl && (NLD.notes || []).filter(function (x) { return x.id === it.nl; })[0]; return n || null; }
  function exclCards(list) {
    return list.map(function (g) {
      var w = wardById(g.ward) || { c: '#9B4F2E', name: g.ward };
      return '<a class="sheet sys" href="#/kb/x/' + g.id + '"><svg width="100%" height="30" viewBox="0 0 240 34" preserveAspectRatio="none" aria-hidden="true"><path d="M3 18 C30 6 90 4 160 9 C200 12 228 14 237 19 C214 28 150 31 86 29 C44 28 12 25 3 18Z" fill="' + w.c + '" opacity=".88"/></svg>' +
        '<h3 style="font-size:20px">' + esc(g.title) + '</h3><span class="muted" style="font-size:15px">' + esc(g.th) + '</span>' +
        '<span style="font-size:14px;margin-top:auto;border-top:1px dashed var(--rule);padding-top:10px">' + esc(g.items.map(function (x) { return x.title; }).join(' · ')) + '</span><span class="muted" style="font-size:13px">ป้ายวอร์ด: ' + esc(w.name) + '</span></a>';
    }).join('');
  }
  function exclPage(r) {
    var g = KB_EXCL.filter(function (x) { return x.id === r.args[1]; })[0];
    if (!g) return kbHub(r, '');
    var w = wardById(g.ward) || { c: '#9B4F2E', name: g.ward };
    var it = r.args[2] && g.items.filter(function (x) { return x.id === r.args[2]; })[0];
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span>' + (it ? '<a href="#/kb/x/' + g.id + '">' + esc(g.title) + '</a><span class="muted"> › </span><span>' + esc(it.title) + '</span>' : '<span>' + esc(g.title) + '</span>');
    var tag = '<span class="pill"><span class="sw" style="background:' + w.c + '"></span>' + esc(w.name) + '</span>';
    if (!it) {
      remember({ href: '#/kb/x/' + g.id, title: g.title, crumb: 'Medical Soil', c: w.c });
      return { title: g.title, html: clinicHead('', crumb, esc(g.title), esc(g.th) + ' ' + tag) + '<section class="wrap" style="padding-bottom:80px"><div class="gkids">' + g.items.map(function (x) {
        var n = exclItem(g, x);
        return '<a class="sheet gkid" href="#/kb/x/' + g.id + '/' + x.id + '"><span class="k" style="font-size:17px;font-weight:500">' + esc(x.title) + '</span><span class="muted" style="font-size:13px">' + (n ? 'clone จากติว NL & Compre › ' + esc(n.title) : 'ยังว่าง') + '</span></a>';
      }).join('') + '</div></section>' };
    }
    var n = exclItem(g, it);
    remember({ href: '#/kb/x/' + g.id + '/' + it.id, title: it.title, crumb: 'Medical Soil › ' + g.title, c: w.c });
    if (!n) return { title: it.title, html: clinicHead('', crumb, esc(it.title), tag) + '<section class="wrap" style="padding-bottom:80px"><p class="muted">ยังไม่มีเนื้อหา</p></section>' };
    return {
      title: it.title, html: clinicHead('', crumb, esc(it.title), tag + ' ' + srcBadges(n.src) + '<br><span class="muted" style="font-size:15px">clone จาก <a href="#/nl/notes/' + encodeURIComponent(n.id) + '">ติว NL & Compre › ' + esc(n.title) + '</a> — แก้เนื้อหาหรือ Add note ที่นี่ จะตรงกับในติว NL ด้วย (และกลับกัน)</span>') +
        '<section class="wrap" style="padding-bottom:80px"><article class="sheet doc"><div class="val" data-ann="n:' + esc(n.id) + '">' + (n.html || '') + '</div>' +
        '<p style="margin-top:16px"><a class="chip" href="#/exam?src=' + encodeURIComponent('n:' + n.id) + '">สร้างข้อสอบจากเรื่องนี้</a></p></article></section>'
    };
  }
  /* ลิงก์เก่า #/preclinic/… และ #/clinic/… → ที่ใหม่ */
  function kbGo(to, r) { var q = r.q.toString(); location.replace(to + (q ? '?' + q : '')); return { title: '', html: '' }; }
  PAGES.preclinic = function (r) { return kbGo('#/kb' + (r.args[0] ? '/' + encodeURIComponent(r.args[0]) : ''), r); };
  PAGES.clinic = function (r) {
    var a = r.args[0] || '';
    if (a === 'symp') return kbGo('#/kb/symp' + (r.args[1] ? '/' + encodeURIComponent(r.args[1]) : ''), r);
    if (a === 'skills' || a === 'ward') return kbGo('#/kb/' + a, r);
    if (a === 'doc') return kbGo('#/kb' + (r.args[1] ? '/' + encodeURIComponent(r.args[1]) : ''), r);
    if (a && CLI.approaches.some(function (x) { return x.id === a; })) return kbGo('#/kb/approach/' + a, r);
    return kbGo('#/kb', r);
  };
  PAGES.kb = function (r) {
    gLoad();
    var a = r.args[0] || '';
    if (a === 'symp') return sympPage(r);
    if (a === 'skills') return skillsPage(r);
    if (a === 'ward') return wardPage(r);
    if (a === 'approach') return approachPage(r);
    if (a === 'x') return exclPage(r);
    if (a === 'pm') return pmPage(r);
    if (a === 'gp') return gpPage(r);
    if (a) {
      if (G.st !== 'ready') return { title: 'Medical Soil', html: clinicHead('', '', 'Medical Soil', '') + gWaiting('') };
      var n = G.by[a];
      if (n) return gNodePage(n, r);
      if (gPendingSheets()) return { title: 'Medical Soil', html: clinicHead('', '', 'Medical Soil', '') + gWaiting('') };
    }
    return kbHub(r, a);
  };
  function kbBooks(href) {
    return CLI.wards.concat([WARD_NONE]).map(function (w, i) {
      var h = [200, 200, 186, 194, 204][i % 5], k = kbWardNodes(w.id).length;
      return '<a class="book" href="' + href(w) + '" style="background:' + w.c + ';height:' + h + 'px"><span class="k" style="font-size:22px">' + esc(w.name) + '</span><span style="font-size:13px;opacity:.9">' + esc(w.full) + '</span>' +
        (G.st === 'ready' ? '<span style="font-size:13px;opacity:.9;margin-top:auto">' + (k ? k + ' หน้าสรุป' : 'ยังไม่มีสรุป') + '</span>' : '') + '</a>';
    }).join('');
  }
  function kbHub(r, missing) {
    remember({ href: '#/kb', title: 'Medical Soil', crumb: 'หน้าหลัก', c: '#355A3A' });
    var head = clinicHead('', '', 'Medical Soil', 'ทุกเรื่องเก็บตาม system ที่เดียว ไม่ว่าจะเรียนตอน preclinic หรือ clinic — อยากดูเฉพาะวอร์ดที่วนอยู่ กด <b>ตามวอร์ด</b>');
    if (G.st !== 'ready') return { title: 'Medical Soil', html: head + gWaiting('') };
    var aps = CLI.approaches.map(function (x) { return '<a class="pill" href="#/kb/approach/' + x.id + '"><span class="sw" style="background:#5C7F3A"></span>' + esc(x.title) + '</a>'; }).join('');
    return {
      title: 'Medical Soil', html: head +
        '<section class="wrap" style="padding-bottom:22px;display:flex;flex-direction:column;gap:14px">' + (missing ? '<p class="warn">ไม่พบแท็บนี้ใน Doc แล้ว — อาจถูกเปลี่ยนชื่อ</p>' : '') + gSearchBar('', 'ค้นในสรุปทุกแท็บ…') + '</section>' +
        '<section class="wrap" style="padding-bottom:40px;display:flex;flex-direction:column;gap:12px"><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px"><span class="label">ตาม system · จาก Google Doc ' + esc(GD.main.name) + '</span><button type="button" class="chip" data-stact="top">+ หมวดใหม่</button></div><div class="syss">' + G.top.pre.map(gTopCard).join('') + '</div>' +
        (KB_EXCL.length ? '<span class="label" style="margin-top:14px">นอก system · เฉพาะวอร์ด</span><div class="syss">' + exclCards(KB_EXCL) + '</div>' : '') + '</section>' +
        '<section class="band" style="padding:36px 0 72px"><div class="wrap" style="display:flex;flex-direction:column;gap:14px"><span class="label">ตามวอร์ด · ดึงหน้าที่ติดป้ายวอร์ดนั้นจากทุก system มารวมให้</span>' +
        '<div style="overflow-x:auto;padding:12px 2px 0"><div class="shelf">' + kbBooks(function (w) { return '#/kb/ward/' + w.id; }) + '</div></div>' +
        (aps ? '<span class="label" style="margin-top:18px">Approach ตามอาการนำ</span><div style="display:flex;flex-wrap:wrap;gap:8px">' + aps + '<a class="chip" href="#/kb/symp">Symptomatology &amp; Approach ทุกบท →</a></div>' : '') +
        '</div></section>',
      after: gSearchAfter
    };
  }
  /* หน้าที่ติดป้ายวอร์ดนี้ — เอาเฉพาะชั้นบนสุดของแต่ละสาย (แท็บย่อยตามไปเอง) */
  function kbWardNodes(id) {
    if (G.st !== 'ready') return [];
    if (id === 'none') return G.nodes.filter(function (n) { return n.area === 'pre' && !(n.wards || []).length && !(n.parent && !(n.parent.wards || []).length) && (gFull(n) || n.kids.length); });
    return G.nodes.filter(function (n) { return (n.wards || []).indexOf(id) >= 0 && !(n.parent && (n.parent.wards || []).indexOf(id) >= 0); });
  }
  function maiWardList(w) {
    if (w.id === 'none') return [];
    var L = D.list.filter(function (d) { return dWards(d).indexOf(w.id) >= 0; }), first = function (d) { return dDiscWards(d).indexOf(w.id) >= 0 ? 0 : 1; };
    return L.sort(function (a, b) { return first(a) - first(b); });
  }
  /* เรียง L → R → T → N แล้วตามเลข (กติกาเดียวกับเว็บข้อสอบเก่า) */
  function codeKey(c) { var m = /^([A-Z])([\d.]+)/.exec(String(c || '')); return m ? [Math.max('LRTN'.indexOf(m[1]), 0) + ('LRTN'.indexOf(m[1]) < 0 ? 4 : 0), parseFloat(m[2]) || 0] : [9, 0]; }
  function kbWardFiles(id) {
    return G.nodes.filter(function (n) { return n.wfile === id; }).sort(function (a, b) { var x = codeKey(a.code), y = codeKey(b.code); return x[0] - y[0] || x[1] - y[1]; });
  }
  function kbWardFilesHTML(w) {
    var L = kbWardFiles(w.id);
    if (!L.length) return '';
    return '<span class="label">Lecture &amp; Resource · ' + esc(w.name) + ' · ' + L.length + ' ไฟล์</span><div class="wfiles">' + L.map(function (n) {
      return '<a class="sheet wfile" href="#/kb/ward/' + w.id + '/f/' + encodeURIComponent(n.slug) + '"><span class="wfcode">' + esc(n.code) + '</span><span class="wfmain"><span class="k" style="font-size:17px;font-weight:500">' + esc(n.title.replace(n.code + ' ', '')) + '</span>' +
        '<span class="muted" style="font-size:13px">' + n.kids.length + ' หน้าย่อย · อยู่ใน ' + esc(gPath(n).slice(0, -1).map(function (x) { return x.title; }).join(' › ')) + '</span></span>' + srcBadges(n.inst) + '</a>';
    }).join('') + '</div>';
  }
  function wardPage(r) {
    var w = wardById(r.args[1]);
    if (w && r.args[2] === 'f') {
      if (G.st !== 'ready') return { title: w.name, html: clinicHead('ward', '', esc(w.name), '') + gWaiting('') };
      var fn = G.by[r.args[3]], froot = fn;
      while (froot && !froot.wfile) froot = froot.parent;
      if (fn && froot && froot.wfile === w.id) return gNodePage(fn, r, { w: w, top: froot });
      return kbGo('#/kb/ward/' + w.id, r);
    }
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span>' + (w ? '<a href="#/kb/ward">ตามวอร์ด</a><span class="muted"> › </span><span>' + esc(w.name) + '</span>' : '<span>ตามวอร์ด</span>');
    if (!w) {
      remember({ href: '#/kb/ward', title: 'ตามวอร์ด', crumb: 'Medical Soil', c: '#5C7F3A' });
      var wardTops = G.st === 'ready' ? gClinicTops('ward') : [];
      return {
        title: 'ตามวอร์ด', html: clinicHead('ward', crumb, 'ตามวอร์ด', 'เลือกวอร์ด แล้วเว็บรวมสรุปที่ติดป้ายวอร์ดนั้นจากทุก system + โรคใน 1000 MAI ที่เจอในวอร์ดนั้นมาให้') +
          '<section style="padding-bottom:40px"><div class="wrap"><div style="overflow-x:auto;padding:12px 2px 0"><div class="shelf">' + kbBooks(function (x) { return '#/kb/ward/' + x.id; }) + '</div></div></div></section>' +
          (G.st !== 'ready' ? gWaiting('') : wardTops.length ? '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:12px"><span class="label">สรุปวอร์ดจาก Google Doc ' + esc(GD.main.name) + '</span><div class="syss">' + wardTops.map(gTopCard).join('') + '</div></section>' : '')
      };
    }
    remember({ href: '#/kb/ward/' + w.id, title: w.name, crumb: 'Medical Soil › ตามวอร์ด', c: w.c });
    var head = clinicHead('ward', crumb, esc(w.name) + ' <span class="sxh1en">' + esc(w.full) + '</span>', '');
    if (G.st !== 'ready') return { title: w.name, html: head + gWaiting('') };
    var ns = kbWardNodes(w.id).filter(function (n) { return !n.wfile; }), groups = [], gm = {};
    ns.forEach(function (n) { var t = n.topN || n; if (!gm[t.slug]) { gm[t.slug] = { t: t, items: [] }; groups.push(gm[t.slug]); } gm[t.slug].items.push(n); });
    var docHTML = groups.length ? groups.map(function (g) {
      var lk = gLook(g.t);
      return '<div class="kbwg"><div class="sxgh"><span class="sw" style="background:' + lk.c + '"></span><h3 class="k" style="font-size:19px">' + esc(g.t.ck === 'ward' ? 'สรุปวอร์ด' : g.t.title) + '</h3>' + (lk.th && g.t.ck !== 'ward' ? '<span class="muted" style="font-size:14px">' + esc(lk.th) + '</span>' : '') + '</div>' +
        '<div class="gkids">' + g.items.map(function (n) {
          var c = gCount(n);
          return '<a class="sheet gkid" href="' + gHref(n) + '"><span class="k" style="font-size:17px;font-weight:500">' + esc(n.title) + '</span><span class="muted" style="font-size:13px">' + esc(gPath(n).slice(0, -1).map(function (x) { return x.title; }).join(' › ') || 'แท็บหลัก') + ' · ' + (gFull(n) ? 'มีเนื้อหา' : 'ยังว่าง') + (c[1] > 1 ? ' · ' + (c[1] - 1) + ' แท็บย่อย' : '') + '</span></a>';
        }).join('') + '</div></div>';
    }).join('') : '<div class="empty" style="text-align:left"><p class="muted">ยังไม่มีสรุปที่ติดป้าย ' + esc(w.name) + ' — สรุปที่เรียนจากวอร์ดนี้ใส่ไว้ในแท็บ system ของเรื่องนั้นใน Doc แล้วบอกให้ติดป้ายวอร์ด หน้าจะมาขึ้นตรงนี้เอง</p></div>';
    var ml = maiWardList(w);
    var maiHTML = w.id !== 'none' ? '<section class="wrap" style="padding-bottom:28px;display:flex;flex-direction:column;gap:12px"><span class="label">โรคใน 1000 MAI ที่เจอได้ในวอร์ดนี้ · ' + ml.length + ' โรค <span style="text-transform:none;letter-spacing:0">(ตั้งต้นจาก Discovering ward ในชีต · แก้ป้ายได้ในหน้าโรค)</span></span>' +
      (ml.length ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' + ml.slice(0, 40).map(function (d) { return '<a class="pill' + (d.filled ? '' : ' mai-dim') + '" href="' + dHref(d) + '">' + esc(d.name) + '</a>'; }).join('') + '</div>' : '<p class="muted">' + (D.loading ? 'กำลังดึงชีต…' : 'ยังไม่มีโรคที่ติดป้าย ' + esc(w.name)) + '</p>') +
      (w.mai ? '<a class="chip" style="align-self:flex-start" href="#/diseases?ward=' + encodeURIComponent(w.mai) + '">ดูโรคที่ Discovering ward = ' + esc(w.mai) + ' ใน 1000 MAI →</a>' : '') + '</section>' : '';
    return {
      title: w.name, html: head +
        '<section class="wrap" style="padding-bottom:36px;display:flex;flex-direction:column;gap:18px">' + kbWardFilesHTML(w) + '<span class="label">สรุปจากทุก system ที่ติดป้าย ' + esc(w.name) + '</span>' + docHTML +
        (KB_EXCL.filter(function (g) { return g.ward === w.id; }).length ? '<span class="label">นอก system · ' + esc(w.name) + ' Exclusive</span><div class="syss">' + exclCards(KB_EXCL.filter(function (g) { return g.ward === w.id; })) + '</div>' : '') + '</section>' + maiHTML +
        '<section class="wrap" style="padding-bottom:80px"><a class="sheet tool" href="' + esc(C.acUrl) + '" target="_blank" rel="noopener" style="border:1.5px solid var(--ink);max-width:420px"><span class="label">เชื่อมกับ</span><span class="k" style="font-size:18px;font-weight:500">คลังข้อสอบเก่า MDCU ↗</span></a></section>'
    };
  }
  /* Approach ตามอาการนำ (data/clinic.js → approaches) */
  function approachPage(r) {
    var ap = CLI.approaches.filter(function (a) { return a.id === r.args[1]; })[0] || CLI.approaches[0];
    if (!ap) return kbHub(r, '');
    remember({ href: '#/kb/approach/' + ap.id, title: ap.title, crumb: 'Medical Soil › ตามอาการนำ', c: '#5C7F3A' });
    var steps = ap.steps.map(function (s, i) {
      var last = i === ap.steps.length - 1;
      var inner = s.links ? '<div style="display:flex;flex-direction:column">' + s.links.map(function (l) {
        var d = findDisease(l[1]);
        return '<a class="go" href="' + dLink(l[1]) + '"><span style="flex:1 1 200px">' + esc(l[0]) + '</span><span class="muted" aria-hidden="true">→</span><span class="k" style="flex:0 0 190px;font-weight:500;display:inline-flex;align-items:center;gap:8px"><span class="sw" style="background:' + (d ? d.sys.c : '#2F7466') + '"></span>' + esc(l[1]) + '</span></a>';
      }).join('') + '</div>' : s.html;
      return '<div class="st"><div class="mk"><b>' + (i + 1) + '</b>' + (last ? '' : '<i></i>') + '</div><div style="padding-bottom:' + (last ? 0 : 28) + 'px"><h3>' + esc(s.title) + '</h3>' + inner + '</div></div>';
    }).join('');
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><a href="#/kb/symp">ตามอาการนำ</a><span class="muted"> › </span><span>' + esc(ap.group) + '</span>';
    return {
      title: ap.title, html: clinicHead('symp', crumb, esc(ap.title), esc(ap.sub)) +
        '<section class="band" style="padding:36px 0 80px"><div class="wrap"><article class="sheet" style="padding:clamp(22px,4vw,44px)"><div style="display:flex;flex-direction:column" data-ann="c:' + esc(ap.id) + '">' + steps + '</div></article>' +
        '<p style="margin-top:20px"><a class="chip" href="#/exam?src=' + encodeURIComponent('c:' + ap.id) + '">สร้างข้อสอบจาก approach นี้</a></p></div></section>'
    };
  }

  /* =========================================================
     CLINIC › Clinical skills · Symptomatology & Approach
     ตำราอายุรศาสตร์ อาการวิทยา (ศิริราช) — เนื้อหาแต่ละบทอยู่ใน docs/symp/chNN.json
     ========================================================= */
  var SY = window.POY_SYMP || { v: 1, groups: [], chapters: [], book: {} };
  var SYD = {}, SYS_SEARCH = { d: null, L: false, E: '' };
  function syCh(key) { key = String(key || ''); return SY.chapters.filter(function (c) { return c.id === key || String(c.no) === key; })[0] || null; }
  function syGroup(c) { return SY.groups.filter(function (g) { return g.id === c.g; })[0] || { c: '#5C7F3A', t: '' }; }
  function syLoad(c) {
    var s = SYD[c.no] || (SYD[c.no] = {});
    if (s.d || s.L || s.E) return s.d || null;
    s.L = true;
    fetch('symp/' + c.file + '?v=' + SY.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { s.d = j; }).catch(function (e) { s.E = e.message || String(e); }).then(function () {
        s.L = false; var r = route(); if (r.name === 'kb' && r.args[0] === 'symp' && r.args[1] === c.id) render(true);
      });
    return null;
  }
  function sySearchLoad(cb) {
    if (SYS_SEARCH.d) return cb();
    (SYS_SEARCH.q = SYS_SEARCH.q || []).push(cb);   /* หน้าวาดใหม่ระหว่างโหลด → เรียกทุก callback ที่รอ (ไม่ทิ้งของหน้าใหม่) */
    if (SYS_SEARCH.L) return;
    SYS_SEARCH.L = true;
    fetch('symp/search.json?v=' + SY.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { SYS_SEARCH.d = j; }).catch(function (e) { SYS_SEARCH.E = e.message || String(e); }).then(function () { SYS_SEARCH.L = false; var q = SYS_SEARCH.q; SYS_SEARCH.q = []; q.forEach(function (f) { try { f(); } catch (e) { } }); });
  }
  /* =========================================================
     Pocket Medicine 8e (#/kb/pm) — ทั้งเล่ม reflow เป็นหน้าเว็บ อ่านเร็วบนมือถือ · แท็ก International
     ข้อมูล: data/pm.js (สารบัญ) + pm/<id>.json (เนื้อหาแต่ละเรื่อง) + pm/img (ตาราง/รูปตัดจากเล่ม) + pm/search.json (ค้นทั้งเล่ม)
     สร้างด้วย tools/pm/extract.py → build_site.py · บล็อก: ['h2',html] ['h3',html] ['p',html,ย่อหน้า(em),bullet] ['img',ไฟล์,w,h,ข้อความในภาพ,สัดส่วนความกว้าง]
     ส่วน (section) ที่ 0 = ก่อนหัวข้อ h2 แรก · k = h2 ตัวที่ k → id="pm-s<k>" · โน้ต/แก้เนื้อหาเก็บที่ key pm:<เรื่อง>:<ส่วน>
     ========================================================= */
  var PM = window.POY_PM || { v: 1, chapters: [], book: {} }, PMD = {}, PMS = { d: null, L: false, E: '' };
  var PM_TAG = '<span class="src intl">International</span>';
  /* บทของเล่ม ↔ แท็บ system ชั้นบนใน Medical Soil (ชื่อแท็บใน Doc โพยหมอ) — บทที่ไม่มี system ตรงตัว (ID, Consults, Appendix, Abbreviations) ไม่ผูก */
  var PM_SYS = { cardio: ['CVS'], pulm: ['RS'], gi: ['GI'], neph: ['KUB'], heme: ['Hemato'], endo: ['Endocrine System'], rheum: ['MS', 'Immune System'], neuro: ['Neuro'] };
  function pmChFor(title) { return PM.chapters.filter(function (c) { return (PM_SYS[c.id] || []).indexOf(title) >= 0; }); }
  function pmSysNodes(c) { return G.st === 'ready' ? (G.top.pre || []).filter(function (n) { return (PM_SYS[c.id] || []).indexOf(n.title) >= 0; }) : []; }
  /* เนื้อหาเรื่องเป็นข้อความล้วนสำหรับให้ AI ออกข้อสอบ */
  function pmText(x, T) {
    var tx = ['## Pocket Medicine 8e › ' + x.c.t + ' › ' + x.t.t];
    T.b.forEach(function (b) {
      if (b[0] === 'h2') tx.push('## ' + htmlText(b[1]));
      else if (b[0] === 'h3') tx.push('### ' + htmlText(b[1]));
      else if (b[0] === 'p') tx.push((b[3] ? '• ' : '') + htmlText(b[1]));
      else if (b[0] === 'img' && b[4]) tx.push('[ตาราง/รูป] ' + b[4]);
    });
    return tx.join('\n');
  }
  function pmAll() { var a = []; PM.chapters.forEach(function (c) { c.topics.forEach(function (t) { a.push({ c: c, t: t }); }); }); return a; }
  function pmFind(id) { return pmAll().filter(function (x) { return x.t.id === id; })[0] || null; }
  function pmLoad(id) {
    var s = PMD[id] || (PMD[id] = {});
    if (s.d || s.L || s.E) return s.d || null;
    s.L = true;
    fetch('pm/' + id + '.json?v=' + PM.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { s.d = j; }).catch(function (e) { s.E = e.message || String(e); }).then(function () {
        s.L = false; var r = route(); if (r.name === 'kb' && r.args[0] === 'pm' && r.args[1] === id) render(true);
      });
    return null;
  }
  function pmSearchLoad(cb) {
    if (PMS.d) return cb();
    (PMS.q = PMS.q || []).push(cb);
    if (PMS.L) return;
    PMS.L = true;
    fetch('pm/search.json?v=' + PM.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { PMS.d = j; }).catch(function (e) { PMS.E = e.message || String(e); }).then(function () { PMS.L = false; var q = PMS.q; PMS.q = []; q.forEach(function (f) { try { f(); } catch (e) { } }); });
  }
  function pmSecs(T) {
    var S = [{ h: '', b: [] }];
    T.b.forEach(function (b) { if (b[0] === 'h2') S.push({ h: b[1], b: [] }); else S[S.length - 1].b.push(b); });
    return S;
  }
  function pmBlock(b) {
    if (b[0] === 'h3') return '<h3 class="pmh3">' + b[1] + '</h3>';
    if (b[0] === 'p') return '<p class="pmp' + (b[3] ? ' b' : '') + '"' + (b[2] ? ' style="--i:' + b[2] + '"' : '') + '>' + b[1] + '</p>';
    if (b[0] === 'img') return '<figure class="pmfig" data-alt="' + esc(b[4] || '') + '" style="--w:' + Math.min(1, b[5] || 1).toFixed(2) + '"><a href="pm/img/' + b[1] + '" target="_blank" rel="noopener" title="เปิดภาพเต็ม"><img src="pm/img/' + b[1] + '?v=' + PM.v + '" width="' + b[2] + '" height="' + b[3] + '" loading="lazy" alt="' + esc((b[4] || 'ตาราง/รูปจาก Pocket Medicine').slice(0, 300)) + '"></a></figure>';
    return '';
  }
  function pmPage(r) { return r.args[1] ? pmTopicPage(r, r.args[1]) : pmHub(r); }
  function pmLede() { return esc(PM.book.title || 'Pocket Medicine') + ' · ' + esc(PM.book.ed || '') + ' · ' + esc(PM.book.by || '') + ' ' + PM_TAG; }
  function pmHub(r) {
    remember({ href: '#/kb/pm', title: 'Pocket Medicine', crumb: 'Medical Soil', c: '#355A3A' });
    var qq = (r.q.get('q') || '').trim(), all = pmAll(), ni = 0, och = r.q.get('ch') || '';
    all.forEach(function (x) { ni += x.t.i; });
    var body = PM.chapters.map(function (c) {
      var sysn = pmSysNodes(c);
      return '<details class="pmch" id="pmch-' + c.id + '" style="--c:' + c.c + '"' + (och === c.id ? ' open' : '') + '><summary><span class="sw" style="background:' + c.c + '"></span><span class="k">' + esc(c.t) + '</span><span class="muted">' + esc(c.th) + ' · ' + c.topics.length + ' เรื่อง</span></summary>' +
        (sysn.length ? '<div class="pmsys">' + sysn.map(function (n) { return '<a class="chip" href="' + gHref(n) + '">สรุปของฉันใน Medical Soil › ' + esc(n.title) + ' →</a>'; }).join('') + '</div>' : '') + '<div class="pmtl">' +
        c.topics.map(function (t) { return '<a href="#/kb/pm/' + t.id + '"><b>' + esc(t.t) + '</b>' + (t.h.length ? '<small>' + esc(t.h.slice(0, 8).join(' · ') + (t.h.length > 8 ? ' …' : '')) + '</small>' : '') + '</a>'; }).join('') + '</div></details>';
    }).join('');
    return {
      title: 'Pocket Medicine', html: clinicHead('pm', '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><span>Pocket Medicine</span>', 'Pocket Medicine',
        pmLede() + '<br><span class="muted" style="font-size:15px">เนื้อหาครบทั้งเล่ม จัดเป็นหน้าเว็บอ่านบนมือถือ · ตาราง/รูป/ECG เป็นภาพตัดจากเล่ม กดเพื่อดูภาพเต็ม · ' + all.length + ' เรื่อง · ' + ni + ' ตาราง/รูป</span>') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:18px">' +
        '<div class="sxbar"><form class="search sxsearch" id="pmsf" role="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="pmq">ค้นทั้งเล่ม</label><input id="pmq" type="search" placeholder="ค้นทั้งเล่ม เช่น anion gap, Wells, CHA2DS2" value="' + esc(qq) + '" autocomplete="off"></form>' +
        '<button type="button" class="chip" data-pmall="1">เปิดทุกบท</button><button type="button" class="chip" data-pmall="0">ปิดทุกบท</button></div>' +
        '<div id="pmres" class="sxres" hidden></div><div class="pmchs">' + body + '</div></section>',
      after: function () {
        var inp = document.getElementById('pmq'), res = document.getElementById('pmres'), t = null;
        document.querySelectorAll('[data-pmall]').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('data-pmall') === '1'; document.querySelectorAll('.pmch').forEach(function (d) { d.open = on; }); }); });
        function words(v) { return v.toLowerCase().split(/\s+/).filter(Boolean); }
        function hl(s, ws) {
          s = String(s || ''); var sl = s.toLowerCase(), m = [];
          ws.forEach(function (w) { var i = 0; while ((i = sl.indexOf(w, i)) >= 0) { m.push([i, i + w.length]); i += w.length; } });
          m.sort(function (x, y) { return x[0] - y[0]; });
          var o = '', p = 0; m.forEach(function (q) { if (q[0] < p) return; o += esc(s.slice(p, q[0])) + '<mark>' + esc(s.slice(q[0], q[1])) + '</mark>'; p = q[1]; });
          return o + esc(s.slice(p));
        }
        function run() {
          if (!document.body.contains(res)) return;
          var v = inp.value.trim(); setQuery(route(), { q: v });
          if (v.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
          res.hidden = false;
          if (!PMS.d) { res.innerHTML = '<p class="muted">' + (PMS.E ? 'โหลดดัชนีค้นหาไม่ได้: ' + esc(PMS.E) : 'กำลังโหลดดัชนีทั้งเล่ม…') + '</p>'; if (!PMS.E) pmSearchLoad(run); return; }
          var ws = words(v), R = [];
          all.forEach(function (x) { var s = x.t.t + ' ' + x.c.t; if (ws.every(function (w) { return s.toLowerCase().indexOf(w) >= 0; })) R.push([0, '<a href="#/kb/pm/' + x.t.id + '"><span class="pn">เรื่อง</span><span><b>' + hl(x.t.t, ws) + '</b><small>' + esc(x.c.t) + '</small></span></a>']); });
          PMS.d.forEach(function (row) {
            var x = pmFind(row.c); if (!x) return;
            var lines = row.x.split('\n'), hits = lines.filter(function (l) { var s = l.toLowerCase(); return ws.some(function (w) { return s.indexOf(w) >= 0; }); });
            var whole = (row.h + '\n' + row.x).toLowerCase();
            if (!ws.every(function (w) { return whole.indexOf(w) >= 0; })) return;
            var best = hits.filter(function (l) { var s = l.toLowerCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); });
            var sn = (best.length ? best : hits).slice(0, 2).map(function (l) { l = l.replace(/^## /, ''); return l.length > 220 ? l.slice(0, 220) + '…' : l; });
            R.push([best.length ? 1 : 2, '<a href="#/kb/pm/' + row.c + '?to=pm-s' + row.s + '&q=' + encodeURIComponent(v) + '"><span class="pn">' + esc(x.c.t.split(/[ -]/)[0]) + '</span><span><b>' + esc(x.t.t) + (row.h ? ' › ' + hl(row.h, ws) : '') + '</b>' + sn.map(function (l) { return '<small>' + hl(l, ws) + '</small>'; }).join('') + '</span></a>']);
          });
          R.sort(function (a, b) { return a[0] - b[0]; });
          res.innerHTML = R.length ? '<p class="muted" style="font-size:14px">' + R.length + ' ผล</p>' + R.slice(0, 80).map(function (q) { return q[1]; }).join('') : '<p class="muted">ไม่พบ “' + esc(v) + '”</p>';
        }
        inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 180); });
        document.getElementById('pmsf').addEventListener('submit', function (e) { e.preventDefault(); run(); });
        if (qq) run();
        var oc = och && document.getElementById('pmch-' + och); if (oc) setTimeout(function () { oc.scrollIntoView({ block: 'start' }); }, 30);
      }
    };
  }
  function pmTopicPage(r, id) {
    var x = pmFind(id);
    if (!x) return { title: 'ไม่พบเรื่อง', html: clinicHead('pm', '', 'ไม่พบเรื่องนี้', '<a href="#/kb/pm">กลับไปสารบัญ Pocket Medicine</a>') };
    var c = x.c, t = x.t, all = pmAll(), ix = all.map(function (y) { return y.t.id; }).indexOf(id), pv = all[ix - 1], nx = all[ix + 1];
    remember({ href: '#/kb/pm/' + id, title: t.t, crumb: 'Medical Soil › Pocket Medicine › ' + c.t, c: c.c });
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><a href="#/kb/pm">Pocket Medicine</a><span class="muted"> › </span><span>' + esc(c.t) + '</span>';
    var head = clinicHead('pm', crumb, esc(t.t), '<span class="pill"><span class="sw" style="background:' + c.c + '"></span>' + esc(c.t) + '</span> ' + PM_TAG + ' <span class="muted" style="font-size:14px">Pocket Medicine 8e · หน้า ' + (t.p[0] + 1) + (t.p[1] > t.p[0] ? '–' + (t.p[1] + 1) : '') + ' ในไฟล์</span>');
    var nav = '<div class="pmnav">' + (pv ? '<a class="chip" href="#/kb/pm/' + pv.t.id + '">← ' + esc(pv.t.t) + '</a>' : '<span></span>') + (nx ? '<a class="chip" href="#/kb/pm/' + nx.t.id + '">' + esc(nx.t.t) + ' →</a>' : '') + '</div>';
    var T = pmLoad(id), s = PMD[id];
    if (!T) return { title: t.t, html: head + '<section class="wrap" style="padding-bottom:80px"><p class="muted">' + (s && s.E ? 'โหลดไม่ได้: ' + esc(s.E) : 'กำลังโหลด…') + '</p></section>' };
    var S = pmSecs(T), qq = (r.q.get('q') || '').trim();
    var jump = S.length > 2 ? '<details class="pmjump"><summary>ในเรื่องนี้ · ' + (S.length - 1) + ' หัวข้อ</summary><div>' + S.map(function (sec, k) { return sec.h ? '<a class="chip" href="#/kb/pm/' + id + '?to=pm-s' + k + '" data-go="pm-s' + k + '">' + esc(htmlText(sec.h)) + '</a>' : ''; }).join('') + '</div></details>' : '';
    var secs = S.map(function (sec, k) {
      if (!sec.h && !sec.b.length) return '';
      var inner = '<div class="pmb" data-ann="pm:' + id + ':' + k + '">' + sec.b.map(pmBlock).join('') + '</div>';
      return sec.h ? '<details class="pmsec" id="pm-s' + k + '" open><summary><h2>' + sec.h + '</h2></summary>' + inner + '</details>' : '<div class="pmsec" id="pm-s' + k + '">' + inner + '</div>';
    }).join('');
    return {
      title: t.t, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:14px">' +
        '<div class="sxtools"><form class="search sxsearch pmfind" id="pmff" role="search"><label class="sr" for="pmf">ค้นในเรื่องนี้</label><input id="pmf" type="search" placeholder="ค้นในเรื่องนี้ — แสดงเฉพาะบรรทัดที่ตรง" value="' + esc(qq) + '" autocomplete="off"></form><span id="pmfn" class="muted" style="font-size:14px"></span>' +
        (S.length > 2 ? '<button type="button" class="chip" data-all="1">เปิดทั้งหมด</button><button type="button" class="chip" data-all="0">ปิดทั้งหมด</button>' : '') +
        '<a class="chip" href="#/exam?src=' + encodeURIComponent('p:' + id) + '">ออกข้อสอบจากเรื่องนี้</a>' +
        pmSysNodes(c).map(function (n) { return '<a class="chip" href="' + gHref(n) + '">สรุปของฉัน › ' + esc(n.title) + ' →</a>'; }).join('') + '</div>' + jump +
        '<article class="sheet doc pmdoc">' + secs + '</article>' + nav + '</section>',
      after: function () {
        var root = document.querySelector('.pmdoc'), inp = document.getElementById('pmf'), cnt = document.getElementById('pmfn'), t2 = null;
        document.querySelectorAll('[data-all]').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('data-all') === '1'; root.querySelectorAll('details.pmsec').forEach(function (d) { d.open = on; }); }); });
        document.querySelectorAll('.pmjump [data-go]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var el = document.getElementById(a.getAttribute('data-go')); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth' }); } }); });
        var to = r.q.get('to'), tel = to && document.getElementById(to); if (tel && tel.tagName === 'DETAILS') tel.open = true;
        function filt() {
          var v = inp.value.trim().toLowerCase(), ws = v.split(/\s+/).filter(Boolean), n = 0, rng = [];
          setQuery(route(), { q: inp.value.trim() });
          root.querySelectorAll('.pmsec').forEach(function (sec) {
            var any = false, kids = [].slice.call(sec.querySelectorAll('.pmb > *')), lastH = null, hHit = false;
            kids.forEach(function (el) {
              if (v.length < 2) { el.classList.remove('pmhide'); return; }
              if (el.classList.contains('pmh3')) { if (lastH) lastH.classList.toggle('pmhide', !hHit); lastH = el; hHit = false; }
              var txt = (el.textContent + ' ' + (el.getAttribute('data-alt') || '')).toLowerCase(), ok = ws.every(function (w) { return txt.indexOf(w) >= 0; });
              if (!el.classList.contains('pmh3')) { el.classList.toggle('pmhide', !ok); if (ok) { hHit = true; n++; } }
              if (ok) any = true;
            });
            if (lastH && v.length >= 2) lastH.classList.toggle('pmhide', !hHit);
            var h2 = sec.querySelector('summary'), h2ok = h2 && ws.length && ws.every(function (w) { return h2.textContent.toLowerCase().indexOf(w) >= 0; });
            if (h2ok && v.length >= 2) { kids.forEach(function (el) { el.classList.remove('pmhide'); }); any = true; }
            sec.classList.toggle('pmhide', v.length >= 2 && !any);
            if (v.length >= 2 && any && sec.tagName === 'DETAILS') sec.open = true;
          });
          cnt.textContent = v.length >= 2 ? (n ? n + ' บรรทัด/ภาพที่ตรง' : 'ไม่พบในเรื่องนี้') : '';
          /* ไฮไลต์คำด้วย CSS Custom Highlight (ไม่แตะ DOM ของเนื้อหา → โน้ต/ฉบับแก้ไม่พัง) */
          if (window.CSS && CSS.highlights && window.Highlight) {
            CSS.highlights.delete('pmhit');
            if (v.length >= 2) {
              var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
              while (tw.nextNode()) {
                var nd = tw.currentNode, s = nd.nodeValue.toLowerCase();
                if (nd.parentElement.closest('.pmhide')) continue;
                ws.forEach(function (w) { var i = 0; while ((i = s.indexOf(w, i)) >= 0) { var g = new Range(); g.setStart(nd, i); g.setEnd(nd, i + w.length); rng.push(g); i += w.length; } });
              }
              if (rng.length) { var hlt = new Highlight(); rng.forEach(function (g) { hlt.add(g); }); CSS.highlights.set('pmhit', hlt); }
            }
          }
        }
        inp.addEventListener('input', function () { clearTimeout(t2); t2 = setTimeout(filt, 160); });
        document.getElementById('pmff').addEventListener('submit', function (e) { e.preventDefault(); filt(); var f = root.querySelector('.pmb > :not(.pmhide):not(.pmh3)'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
        if (qq) { filt(); var f0 = tel && tel.querySelector('.pmb > :not(.pmhide):not(.pmh3)'); if (f0) setTimeout(function () { f0.scrollIntoView({ block: 'center' }); }, 30); }
      }
    };
  }
  /* =========================================================
     Survival Guide GP (#/kb/gp) — Team Side™ – Common Survival Guide For GP (Saxsax 205 · ศิริราช รุ่น 126) ทั้งเล่ม reflow เป็นหน้าเว็บ · แท็ก ศิริราช
     ข้อมูล: data/gp.js (สารบัญ) + gp/<id>.json (เนื้อหาแต่ละเรื่อง) + gp/img (รูปจากเล่ม) + gp/search.json (ค้นทั้งเล่ม)
     สร้างด้วย tools/gp/extract.py · บล็อก: ['h2',html] ['p',html,ระดับเยื้อง,bullet] ['tbl',[[[cell html,colspan]]],แถวหัว] ['img',ไฟล์,w,h,ข้อความ OCR,สัดส่วนความกว้าง]
     ส่วน (section) ที่ 0 = ก่อนหัวข้อ h2 แรก · k = h2 ตัวที่ k → id="gp-s<k>" · โน้ต/แก้เนื้อหาเก็บที่ key gp:<เรื่อง>:<ส่วน> · ห้องสอบ src=v:<เรื่อง>
     หน้าเว็บใช้คลาสเดียวกับ Pocket Medicine (pmdoc/pmsec/pmb/pmp…) + gpdoc สำหรับส่วนที่ต่าง (ตาราง order sheet, ช่องติ๊ก, ขีดหน้ารายการ)
     ========================================================= */
  var GP = window.POY_GP || { v: 1, chapters: [], book: {} }, GPD = {}, GPS = { d: null, L: false, E: '' };
  var GP_TAG = '<span class="src si">ศิริราช</span>';
  var GP_NAME = 'Survival Guide GP';
  function gpText(x, T) {
    var tx = ['## ' + (GP.book.title || GP_NAME) + ' › ' + x.c.t + ' › ' + x.t.t];
    T.b.forEach(function (b) {
      if (b[0] === 'h2') tx.push('## ' + htmlText(b[1]));
      else if (b[0] === 'p') tx.push((b[3] ? '- ' : '') + htmlText(b[1]));
      else if (b[0] === 'tbl') b[1].forEach(function (r) { tx.push(r.map(function (c) { return htmlText(c[0].replace(/<\/div><div/g, '</div> / <div').replace(/<span class="gpck"[^>]*><\/span>/g, '☐ ')); }).join(' | ')); });
      else if (b[0] === 'img' && b[4]) tx.push('[รูป] ' + b[4].replace(/\n/g, ' '));
      else if (b[0] === 'flow') { var f = b[1], NM = {}; f.nodes.forEach(function (n) { NM[n.id] = n; }); tx.push('## Algorithm: ' + f.title);
        f.nodes.forEach(function (n) { if (n.d) tx.push('[' + htmlText(n.t) + '] ' + htmlText(n.d)); });
        f.edges.forEach(function (e) { tx.push(htmlText(NM[e.f].t) + (e.l ? ' —[' + e.l + ']→ ' : ' → ') + htmlText(NM[e.t].t)); });
        f.nodes.forEach(function (n) { (n.go || []).forEach(function (g) { if (NM[g]) tx.push(htmlText(n.t) + ' ⇒ ไปที่ ' + htmlText(NM[g].t)); }); }); }
      else if (b[0] === 'side') tx.push(htmlText(b[1]) + ': ' + htmlText(b[2]));
      else if (b[0] === 'chart') tx.push('[กราฟ] ' + b[1].title + ': ' + htmlText(b[1].caption));
    });
    return tx.join('\n');
  }
  function gpAll() { var a = []; GP.chapters.forEach(function (c) { c.topics.forEach(function (t) { a.push({ c: c, t: t }); }); }); return a; }
  function gpFind(id) { return gpAll().filter(function (x) { return x.t.id === id; })[0] || null; }
  function gpLoad(id) {
    var s = GPD[id] || (GPD[id] = {});
    if (s.d || s.L || s.E) return s.d || null;
    s.L = true;
    fetch('gp/' + id + '.json?v=' + GP.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { s.d = j; }).catch(function (e) { s.E = e.message || String(e); }).then(function () {
        s.L = false; var r = route(); if (r.name === 'kb' && r.args[0] === 'gp' && r.args[1] === id) render(true);
      });
    return null;
  }
  function gpSearchLoad(cb) {
    if (GPS.d) return cb();
    (GPS.q = GPS.q || []).push(cb);
    if (GPS.L) return;
    GPS.L = true;
    fetch('gp/search.json?v=' + GP.v).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { GPS.d = j; }).catch(function (e) { GPS.E = e.message || String(e); }).then(function () { GPS.L = false; var q = GPS.q; GPS.q = []; q.forEach(function (f) { try { f(); } catch (e) { } }); });
  }
  function gpBlock(b) {
    if (b[0] === 'p') return '<p class="pmp' + (b[3] ? ' b' : '') + '"' + (b[2] ? ' style="--i:' + b[2] + '"' : '') + '>' + b[1] + '</p>';
    if (b[0] === 'tbl') return '<div class="gptbl"><table' + (b[1][0] && b[1][0].length === 2 ? ' class="c2"' : '') + '>' + b[1].map(function (r, i) {
      var th = b[2] && i === 0;
      return '<tr>' + r.map(function (c) { return '<' + (th ? 'th' : 'td') + (c[1] > 1 ? ' colspan="' + c[1] + '"' : '') + '>' + c[0] + '</' + (th ? 'th' : 'td') + '>'; }).join('') + '</tr>';
    }).join('') + '</table></div>';
    if (b[0] === 'flow') return flowShell(b[1]);
    if (b[0] === 'side') return '<details class="gpside" open><summary>' + b[1] + '</summary><div class="gpsidei">' + b[2] + '</div></details>';
    if (b[0] === 'chart') return gpChartShell(b[1]);
    if (b[0] === 'img') return '<figure class="pmfig gpfig" data-alt="' + esc(b[4] || '') + '" style="--w:' + Math.min(1, b[5] || 1).toFixed(2) + '"><a href="gp/img/' + b[1] + '" target="_blank" rel="noopener" title="เปิดภาพเต็ม"><img src="gp/img/' + b[1] + '?v=' + GP.v + '" width="' + b[2] + '" height="' + b[3] + '" loading="lazy" alt="' + esc((b[4] || 'รูปจาก ' + GP_NAME).slice(0, 300)) + '"></a></figure>';
    return '';
  }
  /* กราฟกดดูได้ (เช่น Pharmacokinetics of insulin) — เส้นถอดจากสีในรูปต้นฉบับ (tools/gp/digitize_insulin.py) · กดชื่อ/เส้นเพื่อเลือก กดซ้ำเพื่อซ่อน-แสดง · แตะกราฟดูว่าชนิดไหนยังออกฤทธิ์ ณ เวลานั้น */
  function gpChartShell(c) {
    return '<div class="gpchart" data-chart="' + esc(c.id) + '"><div class="fhd"><div class="fti"><span class="label">กราฟ · จากรูปในเล่ม ' + bkChips(['gp']) + '</span><b class="k">' + esc(c.title) + '</b><small>เส้นถอดจากรูปต้นฉบับ · กดชื่อยาเพื่อไฮไลต์ กดซ้ำเพื่อซ่อน/แสดง · แตะบนกราฟเพื่อดูเวลา</small></div>' +
      '<div class="ftools"><button type="button" class="fbtn" data-a="img" aria-pressed="false">รูปต้นฉบับ</button></div></div>' +
      '<div class="gpleg">' + c.series.map(function (x) { return '<button type="button" class="chip" data-k="' + x.k + '" aria-pressed="true"><span class="sw" style="background:' + x.c + '"></span>' + esc(x.n) + '</button>'; }).join('') + '</div>' +
      '<div class="gpcv"></div><div class="finfo" aria-live="polite"><p class="muted">กดชื่อยาหรือเส้นกราฟเพื่อดู onset / peak / duration</p></div>' +
      '<p class="gpcap">' + c.caption + '</p><figure class="forig" hidden><img src="gp/img/' + c.img + '" alt="รูปต้นฉบับ: ' + esc(c.title) + '" loading="lazy"></figure></div>';
  }
  function gpChartMount(box, c) {
    if (!c || box._m) return; box._m = true;
    var W = 640, H = 340, L = 56, R = 14, T = 12, B = 52, X = function (h) { return L + h / 26 * (W - L - R); }, Y = function (v) { return H - B - v / 0.7 * (H - T - B); };
    var on = {}, sel = null, cv = box.querySelector('.gpcv'), info = box.querySelector('.finfo');
    c.series.forEach(function (x) { on[x.k] = true; });
    function path(p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join(' '); }
    function lvl(p, h) { for (var i = 1; i < p.length; i++) if (p[i][0] >= h) { var a = p[i - 1], b = p[i], t = b[0] > a[0] ? (h - a[0]) / (b[0] - a[0]) : 0; return a[1] + (b[1] - a[1]) * t; } return 0; }
    function draw(hx) {
      var g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(c.title) + '"><g class="ax"><line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/><line x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + (H - B) + '"/>';
      for (var h = 0; h <= 25; h += 5) g += '<line x1="' + X(h) + '" y1="' + (H - B) + '" x2="' + X(h) + '" y2="' + (H - B + 5) + '"/><text x="' + X(h) + '" y="' + (H - B + 26) + '" text-anchor="middle">' + h + '</text>';
      g += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">Time (hours)</text><text transform="translate(20 ' + ((T + H - B) / 2) + ') rotate(-90)" text-anchor="middle">Insulin level</text></g>';
      c.series.forEach(function (x) {
        if (!on[x.k]) return;
        var dim = sel && sel !== x.k;
        g += '<path class="gpln" data-k="' + x.k + '" d="' + path(x.p) + '" stroke="' + x.c + '" style="opacity:' + (dim ? .2 : 1) + ';stroke-width:' + (sel === x.k ? 4 : 2.6) + '"/><path class="gphit" data-k="' + x.k + '" d="' + path(x.p) + '"/>';
      });
      if (hx != null) g += '<line class="gpcur" x1="' + X(hx) + '" y1="' + T + '" x2="' + X(hx) + '" y2="' + (H - B) + '"/>';
      cv.innerHTML = g + '</svg>';
    }
    function show(k) {
      sel = k; draw(); var x = c.series.filter(function (s) { return s.k === k; })[0];
      box.querySelectorAll('.gpleg .chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === k); });
      info.innerHTML = x ? '<div class="fih"><span class="sw" style="background:' + x.c + ';width:12px;height:12px;border-radius:50%;display:inline-block"></span><b>' + esc(x.n) + '</b></div><div class="fid">' + esc(x.info) + '</div>' : '<p class="muted">กดชื่อยาหรือเส้นกราฟเพื่อดู onset / peak / duration</p>';
    }
    box.querySelector('.gpleg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k');
      if (sel === k) { on[k] = !on[k]; b.setAttribute('aria-pressed', String(on[k])); b.classList.remove('on'); sel = null; draw(); info.innerHTML = '<p class="muted">' + (on[k] ? 'แสดง ' : 'ซ่อน ') + esc(b.textContent) + ' แล้ว — กดอีกครั้งเพื่อเลือก</p>'; return; }
      if (!on[k]) { on[k] = true; b.setAttribute('aria-pressed', 'true'); }
      show(k);
    });
    cv.addEventListener('click', function (e) {
      var hp = e.target.closest('.gphit'); if (hp) { show(hp.getAttribute('data-k')); return; }
      var sv = cv.querySelector('svg'), r = sv.getBoundingClientRect(), h = ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * 26;
      if (h < 0 || h > 26) return;
      draw(h);
      info.innerHTML = '<div class="fih"><b>ที่ ' + h.toFixed(1) + ' ชั่วโมง</b></div><div class="fid"><ul>' + c.series.filter(function (x) { return on[x.k]; }).map(function (x) { var v = lvl(x.p, h); return '<li><span class="sw" style="background:' + x.c + ';width:10px;height:10px;border-radius:50%;display:inline-block"></span> ' + esc(x.n) + ': ' + (v > 0.005 ? 'ยังมีระดับในเลือด' : 'ไม่มีระดับในเลือดตามกราฟ') + '</li>'; }).join('') + '</ul><p class="note">อ่านจากเส้นที่ถอดจากรูป — ใช้ดูภาพรวม ตัวเลข onset / peak / duration ดูจากคำอธิบายใต้รูป</p></div>';
    });
    box.querySelector('[data-a="img"]').addEventListener('click', function (e) { var fg = box.querySelector('.forig'), o = fg.hidden; fg.hidden = !o; e.currentTarget.setAttribute('aria-pressed', String(o)); });
    draw();
  }
  function gpPage(r) { return r.args[1] ? gpTopicPage(r, r.args[1]) : gpHub(r); }
  function gpLede() { return esc(GP.book.title || GP_NAME) + ' · ' + esc(GP.book.by || '') + ' ' + GP_TAG; }
  function gpHub(r) {
    remember({ href: '#/kb/gp', title: GP_NAME, crumb: 'Medical Soil', c: '#2F7466' });
    var qq = (r.q.get('q') || '').trim(), all = gpAll(), och = r.q.get('ch') || '', ni = 0, nt = 0, nf = 0;
    all.forEach(function (x) { ni += x.t.i || 0; nt += x.t.tb || 0; nf += x.t.f || 0; });
    var body = GP.chapters.map(function (c) {
      return '<details class="pmch" id="gpch-' + c.id + '" style="--c:' + c.c + '"' + (och === c.id || (!och && c.id !== 'intro') ? ' open' : '') + '><summary><span class="sw" style="background:' + c.c + '"></span><span class="k">' + esc(c.t) + '</span><span class="muted">' + esc(c.th) + ' · ' + c.topics.length + ' เรื่อง</span></summary>' +
        (c.note ? '<p class="gpnote">' + c.note + '</p>' : '') + '<div class="pmtl">' +
        c.topics.map(function (t) { return '<a href="#/kb/gp/' + t.id + '"' + (t.sub ? ' class="gpsub"' : '') + '><b>' + esc(t.t) + '</b>' + (t.h.length ? '<small>' + esc(t.h.slice(0, 8).join(' · ') + (t.h.length > 8 ? ' …' : '')) + '</small>' : '') + '</a>'; }).join('') + '</div></details>';
    }).join('');
    return {
      title: GP_NAME, html: clinicHead('gp', '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><span>' + GP_NAME + '</span>', GP_NAME,
        gpLede() + '<br><span class="muted" style="font-size:15px">เนื้อหาครบทั้งเล่ม จัดเป็นหน้าเว็บอ่านบนมือถือ · ฉบับ last updated ' + esc(GP.book.upd || '') + ' (<a href="' + esc(GP.book.url || '#') + '" target="_blank" rel="noopener">ฉบับล่าสุดของผู้เขียน ↗</a>) · ' + all.length + ' เรื่อง · ' + nt + ' ตาราง · ' + nf + ' algorithm/กราฟกดโต้ตอบได้ (กด "รูปต้นฉบับ" เทียบรูปในเล่ม) · ' + ni + ' รูป</span>') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:18px">' +
        '<div class="sxbar"><form class="search sxsearch" id="gpsf" role="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="gpq">ค้นทั้งเล่ม</label><input id="gpq" type="search" placeholder="ค้นทั้งเล่ม เช่น Centor, ICD-10 J02, NE (4:250), DKA" value="' + esc(qq) + '" autocomplete="off"></form>' +
        '<button type="button" class="chip" data-gpall="1">เปิดทุกบท</button><button type="button" class="chip" data-gpall="0">ปิดทุกบท</button></div>' +
        '<div id="gpres" class="sxres" hidden></div><div class="pmchs">' + body + '</div></section>',
      after: function () {
        var inp = document.getElementById('gpq'), res = document.getElementById('gpres'), t = null;
        document.querySelectorAll('[data-gpall]').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('data-gpall') === '1'; document.querySelectorAll('.pmch').forEach(function (d) { d.open = on; }); }); });
        function words(v) { return v.toLowerCase().split(/\s+/).filter(Boolean); }
        function hl(s, ws) {
          s = String(s || ''); var sl = s.toLowerCase(), m = [];
          ws.forEach(function (w) { var i = 0; while ((i = sl.indexOf(w, i)) >= 0) { m.push([i, i + w.length]); i += w.length; } });
          m.sort(function (x, y) { return x[0] - y[0]; });
          var o = '', p = 0; m.forEach(function (q) { if (q[0] < p) return; o += esc(s.slice(p, q[0])) + '<mark>' + esc(s.slice(q[0], q[1])) + '</mark>'; p = q[1]; });
          return o + esc(s.slice(p));
        }
        function run() {
          if (!document.body.contains(res)) return;
          var v = inp.value.trim(); setQuery(route(), { q: v });
          if (v.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
          res.hidden = false;
          if (!GPS.d) { res.innerHTML = '<p class="muted">' + (GPS.E ? 'โหลดดัชนีค้นหาไม่ได้: ' + esc(GPS.E) : 'กำลังโหลดดัชนีทั้งเล่ม…') + '</p>'; if (!GPS.E) gpSearchLoad(run); return; }
          var ws = words(v), R = [];
          all.forEach(function (x) { var s = x.t.t + ' ' + x.c.t; if (ws.every(function (w) { return s.toLowerCase().indexOf(w) >= 0; })) R.push([0, '<a href="#/kb/gp/' + x.t.id + '"><span class="pn">เรื่อง</span><span><b>' + hl(x.t.t, ws) + '</b><small>' + esc(x.c.t) + '</small></span></a>']); });
          GPS.d.forEach(function (row) {
            var x = gpFind(row.c); if (!x) return;
            var lines = row.x.split('\n'), hits = lines.filter(function (l) { var s = l.toLowerCase(); return ws.some(function (w) { return s.indexOf(w) >= 0; }); });
            var whole = (row.h + '\n' + row.x).toLowerCase();
            if (!ws.every(function (w) { return whole.indexOf(w) >= 0; })) return;
            var best = hits.filter(function (l) { var s = l.toLowerCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); });
            var sn = (best.length ? best : hits).slice(0, 2).map(function (l) { return l.length > 220 ? l.slice(0, 220) + '…' : l; });
            R.push([best.length ? 1 : 2, '<a href="#/kb/gp/' + row.c + '?to=gp-s' + row.s + '&q=' + encodeURIComponent(v) + '"><span class="pn">' + (x.c.id === 'er' ? 'ER' : x.c.id === 'opd' ? 'OPD' : '·') + '</span><span><b>' + esc(x.t.t) + (row.h ? ' › ' + hl(row.h, ws) : '') + '</b>' + sn.map(function (l) { return '<small>' + hl(l, ws) + '</small>'; }).join('') + '</span></a>']);
          });
          R.sort(function (a, b) { return a[0] - b[0]; });
          res.innerHTML = R.length ? '<p class="muted" style="font-size:14px">' + R.length + ' ผล</p>' + R.slice(0, 80).map(function (q) { return q[1]; }).join('') : '<p class="muted">ไม่พบ “' + esc(v) + '”</p>';
        }
        inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 180); });
        document.getElementById('gpsf').addEventListener('submit', function (e) { e.preventDefault(); run(); });
        if (qq) run();
        var oc = och && document.getElementById('gpch-' + och); if (oc) setTimeout(function () { oc.scrollIntoView({ block: 'start' }); }, 30);
      }
    };
  }
  function gpTopicPage(r, id) {
    var x = gpFind(id);
    if (!x) return { title: 'ไม่พบเรื่อง', html: clinicHead('gp', '', 'ไม่พบเรื่องนี้', '<a href="#/kb/gp">กลับไปสารบัญ ' + GP_NAME + '</a>') };
    var c = x.c, t = x.t, all = gpAll(), ix = all.map(function (y) { return y.t.id; }).indexOf(id), pv = all[ix - 1], nx = all[ix + 1];
    remember({ href: '#/kb/gp/' + id, title: t.t, crumb: 'Medical Soil › ' + GP_NAME + ' › ' + c.t, c: c.c });
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><a href="#/kb/gp">' + GP_NAME + '</a><span class="muted"> › </span><a href="#/kb/gp?ch=' + c.id + '">' + esc(c.t) + '</a>';
    var head = clinicHead('gp', crumb, esc(t.t), '<span class="pill"><span class="sw" style="background:' + c.c + '"></span>' + esc(c.t) + '</span> ' + GP_TAG + ' <span class="muted" style="font-size:14px">Team Side™ · หน้า ' + (t.p[0] + 1) + (t.p[1] > t.p[0] ? '–' + (t.p[1] + 1) : '') + ' ในไฟล์</span>');
    var nav = '<div class="pmnav">' + (pv ? '<a class="chip" href="#/kb/gp/' + pv.t.id + '">← ' + esc(pv.t.t) + '</a>' : '<span></span>') + (nx ? '<a class="chip" href="#/kb/gp/' + nx.t.id + '">' + esc(nx.t.t) + ' →</a>' : '') + '</div>';
    var T = gpLoad(id), s = GPD[id];
    if (!T) return { title: t.t, html: head + '<section class="wrap" style="padding-bottom:80px"><p class="muted">' + (s && s.E ? 'โหลดไม่ได้: ' + esc(s.E) : 'กำลังโหลด…') + '</p></section>' };
    var S = pmSecs(T), qq = (r.q.get('q') || '').trim();
    var jump = S.length > 2 ? '<details class="pmjump"><summary>ในเรื่องนี้ · ' + (S.length - 1) + ' หัวข้อ</summary><div>' + S.map(function (sec, k) { return sec.h ? '<a class="chip" href="#/kb/gp/' + id + '?to=gp-s' + k + '" data-go="gp-s' + k + '">' + esc(htmlText(sec.h)) + '</a>' : ''; }).join('') + '</div></details>' : '';
    var secs = S.map(function (sec, k) {
      if (!sec.h && !sec.b.length) return '';
      var inner = '<div class="pmb" data-ann="gp:' + id + ':' + k + '">' + sec.b.map(gpBlock).join('') + '</div>';
      return sec.h ? '<details class="pmsec" id="gp-s' + k + '" open><summary><h2>' + sec.h + '</h2></summary>' + inner + '</details>' : '<div class="pmsec" id="gp-s' + k + '">' + inner + '</div>';
    }).join('');
    return {
      title: t.t, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:14px">' +
        '<div class="sxtools"><form class="search sxsearch pmfind" id="gpff" role="search"><label class="sr" for="gpf">ค้นในเรื่องนี้</label><input id="gpf" type="search" placeholder="ค้นในเรื่องนี้ — แสดงเฉพาะบรรทัดที่ตรง" value="' + esc(qq) + '" autocomplete="off"></form><span id="gpfn" class="muted" style="font-size:14px"></span>' +
        (S.length > 2 ? '<button type="button" class="chip" data-all="1">เปิดทั้งหมด</button><button type="button" class="chip" data-all="0">ปิดทั้งหมด</button>' : '') +
        '<a class="chip" href="#/exam?src=' + encodeURIComponent('v:' + id) + '">ออกข้อสอบจากเรื่องนี้</a></div>' + jump +
        '<article class="sheet doc pmdoc gpdoc">' + secs + '</article>' + nav + '</section>',
      after: function () {
        var root = document.querySelector('.gpdoc'), inp = document.getElementById('gpf'), cnt = document.getElementById('gpfn'), t2 = null, FMG = {}, CHG = {};
        T.b.forEach(function (b) { if (b[0] === 'flow') FMG[b[1].id] = b[1]; else if (b[0] === 'chart') CHG[b[1].id] = b[1]; });
        function mountIn(el) {
          el.querySelectorAll('.fbox').forEach(function (fb) { if (fb.offsetParent !== null) flowMount(fb, FMG[fb.getAttribute('data-f')]); });
          el.querySelectorAll('.gpchart').forEach(function (cb) { if (cb.offsetParent !== null) gpChartMount(cb, CHG[cb.getAttribute('data-chart')]); });
        }
        root.querySelectorAll('details.pmsec').forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) mountIn(d); }); });
        mountIn(root);
        document.querySelectorAll('[data-all]').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('data-all') === '1'; root.querySelectorAll('details.pmsec').forEach(function (d) { d.open = on; }); }); });
        document.querySelectorAll('.pmjump [data-go]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var el = document.getElementById(a.getAttribute('data-go')); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth' }); } }); });
        var to = r.q.get('to'), tel = to && document.getElementById(to); if (tel && tel.tagName === 'DETAILS') tel.open = true;
        if (tel && !qq) setTimeout(function () { tel.scrollIntoView({ block: 'start' }); }, 30);
        function filt() {
          var v = inp.value.trim().toLowerCase(), ws = v.split(/\s+/).filter(Boolean), n = 0, rng = [];
          setQuery(route(), { q: inp.value.trim() });
          root.querySelectorAll('.pmsec').forEach(function (sec) {
            var any = false, kids = [].slice.call(sec.querySelectorAll('.pmb > *'));
            kids.forEach(function (el) {
              if (v.length < 2) { el.classList.remove('pmhide'); return; }
              var txt = (el.textContent + ' ' + (el.getAttribute('data-alt') || '')).toLowerCase(), ok = ws.every(function (w) { return txt.indexOf(w) >= 0; });
              el.classList.toggle('pmhide', !ok); if (ok) { n++; any = true; }
            });
            var h2 = sec.querySelector('summary'), h2ok = h2 && ws.length && ws.every(function (w) { return h2.textContent.toLowerCase().indexOf(w) >= 0; });
            if (h2ok && v.length >= 2) { kids.forEach(function (el) { el.classList.remove('pmhide'); }); any = true; }
            sec.classList.toggle('pmhide', v.length >= 2 && !any);
            if (v.length >= 2 && any && sec.tagName === 'DETAILS') sec.open = true;
          });
          cnt.textContent = v.length >= 2 ? (n ? n + ' บรรทัด/ตาราง/รูปที่ตรง' : 'ไม่พบในเรื่องนี้') : '';
          mountIn(root);
          if (window.CSS && CSS.highlights && window.Highlight) {
            CSS.highlights.delete('pmhit');
            if (v.length >= 2) {
              var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
              while (tw.nextNode()) {
                var nd = tw.currentNode, s = nd.nodeValue.toLowerCase();
                if (nd.parentElement.closest('.pmhide')) continue;
                ws.forEach(function (w) { var i = 0; while ((i = s.indexOf(w, i)) >= 0) { var g = new Range(); g.setStart(nd, i); g.setEnd(nd, i + w.length); rng.push(g); i += w.length; } });
              }
              if (rng.length) { var hlt = new Highlight(); rng.forEach(function (g) { hlt.add(g); }); CSS.highlights.set('pmhit', hlt); }
            }
          }
        }
        inp.addEventListener('input', function () { clearTimeout(t2); t2 = setTimeout(filt, 160); });
        document.getElementById('gpff').addEventListener('submit', function (e) { e.preventDefault(); filt(); var f = root.querySelector('.pmb > :not(.pmhide)'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
        if (qq) { filt(); var f0 = tel && tel.querySelector('.pmb > :not(.pmhide)'); if (f0) setTimeout(function () { f0.scrollIntoView({ block: 'center' }); }, 30); }
      }
    };
  }
  function clinicTabs(cur) {
    return '<div class="subtabs" aria-label="มุมมองของ Medical Soil">' + [['', 'ตาม system'], ['ward', 'ตามวอร์ด'], ['skills', 'Clinical skills'], ['symp', 'Symptomatology & Approach'], ['pm', 'Pocket Medicine'], ['gp', 'Survival Guide GP']].map(function (x) {
      return '<a class="chip' + (x[0] === cur ? ' on" aria-current="page' : '') + '" href="#/kb' + (x[0] ? '/' + x[0] : '') + '">' + x[1] + '</a>';
    }).join('') + '</div>';
  }
  function clinicHead(cur, crumb, h1, lede) {
    return '<section class="wrap phead" style="padding-bottom:24px"><div style="display:flex;flex-direction:column;gap:14px;min-width:0;max-width:100%">' +
      (crumb ? '<nav aria-label="ตำแหน่ง" style="font-size:15px">' + crumb + '</nav>' : '<span class="label">01 · ปี 1 → License</span>') +
      '<h1 style="font-size:clamp(36px,5vw,64px);overflow-wrap:anywhere">' + h1 + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : '') + clinicTabs(cur) + '</div></section>';
  }
  var SY_SRC = '<span class="src si">ศิริราช</span>';
  function syBookLine() { return esc(SY.book.title || '') + ' · ' + esc(SY.book.by || '') + ' · ' + esc(SY.book.ed || ''); }
  /* ที่มาของเนื้อหา — ตำราศิริราช (si) · เล่มเหลือง (yb) · เพิ่มโดย Claude (ai) — ป้ายติดทุกหัวข้อ/กล่อง/algorithm */
  var BK = { si: 'ตำราศิริราช', yb: 'เล่มเหลือง', bb: 'Blackbook', tn: 'เอกสารคำสอน อ.พญ.ภัณฑิลา', ts: 'เอกสารคำสอน อ.สุชาย', ai: 'เพิ่มโดย Claude', gp: 'Team Side GP' }, SY_DS = ['si'];
  function bkChips(a) { return '<span class="bks">' + (a || []).map(function (k) { return BK[k] ? '<span class="bk ' + k + '" data-bk="' + k + '" role="button" tabindex="0" title="กรองตามที่มา: ' + BK[k] + '">' + BK[k] + '</span>' : ''; }).join('') + '</span>'; }
  function syBks(c) { var b = c.b || { si: { no: c.no } }, a = []; if (b.si) a.push('si'); if (b.yb) a.push('yb'); if (b.bb) a.push('bb'); if (b.tn) a.push('tn'); if (b.ts) a.push('ts'); if (b.ai) a.push('ai'); return a; }
  /* แท็กสถาบัน: เล่มเหลือง = approach จากทั้งสองสถาบัน → "จุฬาฯ + ศิริราช" · ตำราศิริราช → "ศิริราช" · Blackbook (U of Calgary) → "International" · เอกสารคำสอน อ.พญ.ภัณฑิลา และ อ.สุชาย (Dysnatremia) → "ศิริราช" */
  function syInst(c) { var b = c.b || { si: 1 }; return (b.yb ? '<span class="src both">จุฬาฯ + ศิริราช</span> ' : '') + (b.si || b.tn || b.ts ? '<span class="src si">ศิริราช</span> ' : '') + (b.bb ? '<span class="src intl">International</span>' : ''); }
  function syBooksLine() { var B = SY.books || {}; return ['si', 'yb', 'bb', 'tn', 'ts'].filter(function (k) { return B[k]; }).map(function (k) { return '<b>' + BK[k] + '</b> = ' + esc(B[k].title) + (B[k].by ? ' · ' + esc(B[k].by) : '') + (B[k].ed ? ' · ' + esc(B[k].ed) : ''); }).join('<br>'); }
  /* ป้ายที่มา = ตัวกรอง (ผู้ใช้ขอ 10 พ.ย. 2026) — กดป้ายใดก็ได้ในหน้า Symptomatology (หน้ารวม + หน้าบท) เพื่อกรองตามที่มา เลือกได้หลายป้าย (แสดงส่วนที่มาจากป้ายใดป้ายหนึ่ง) กดซ้ำ = เอาออก · เก็บใน ?b=si.yb
     หน้ารวม: ซ่อนบทที่ไม่มีที่มานั้น (ลิงก์บทพา ?b ไปด้วย) · หน้าบท: ซ่อนหัวข้อ/กล่อง/หัวข้อย่อย/algorithm ที่ไม่ได้มาจากป้ายที่เลือก */
  var BKF = null;
  function bkKey(el) { var k = el.getAttribute('data-bk'); if (k && BK[k]) return k; for (var i = 0; i < el.classList.length; i++) if (el.classList[i] !== 'bk' && BK[el.classList[i]]) return el.classList[i]; return ''; }
  function bkHit(F, el, sel) { if (!F.length) return true; var ks = [].map.call(el.querySelectorAll(sel), bkKey).filter(Boolean); return !ks.length || ks.some(function (k) { return F.indexOf(k) >= 0; }); }
  function bkVis(el, on) { el.classList.toggle('bkx', !on); return on; }
  function bkFilter(root, apply) {
    var F = (route().q.get('b') || '').split('.').filter(function (k) { return BK[k]; });
    function paint() {
      setQuery(route(), { b: F.join('.') });
      var msg = apply(F), bar = root.querySelector('.bkfbar');
      if (bar) { bar.hidden = !F.length; bar.innerHTML = F.length ? '<span class="label">กรองตามที่มา</span>' + bkChips(F) + '<span class="muted" style="font-size:14px">' + msg + '</span><button type="button" class="chip" data-bkclr>ล้างตัวกรอง</button>' : ''; }
      root.classList.toggle('bkf', F.length > 0);
      root.querySelectorAll('.bks .bk').forEach(function (b) { b.classList.toggle('on', F.indexOf(bkKey(b)) >= 0); });
    }
    BKF = { root: root, hit: function (e) {
      if (e.target.closest('[data-bkclr]')) { F = []; paint(); return; }
      var b = e.target.closest('.bks .bk'), k = b && bkKey(b); if (!k) return;
      e.preventDefault(); e.stopPropagation();
      var i = F.indexOf(k); if (i >= 0) F.splice(i, 1); else F.push(k);
      paint();
    } };
    paint();
  }
  document.addEventListener('click', function (e) { if (BKF && document.body.contains(BKF.root) && BKF.root.contains(e.target)) BKF.hit(e); }, true);
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.bks .bk') && BKF && BKF.root.contains(e.target)) BKF.hit(e); }, true);
  /* เลขอ้างอิงในแต่ละเล่ม เช่น "ศิริราช บท 13 · เหลือง 1.1" */
  function syRef(c, long) {
    var b = c.b || { si: { no: c.no } }, o = [];
    if (b.si) o.push((long ? 'ตำราศิริราช บทที่ ' : 'ศิริราช บท ') + b.si.no + (long && b.si.pages ? ' (หน้า ' + b.si.pages + ')' : ''));
    if (b.yb) o.push((long ? 'เล่มเหลือง ' : 'เหลือง ') + b.yb.map(function (y) { return y.k; }).join(', '));
    if (b.bb) o.push((long ? 'Blackbook ' : 'BB ') + b.bb.map(function (y) { return y.k.replace('หน้า ', long ? 'หน้า ' : 'p.'); }).join(', '));
    if (b.tn) o.push((long ? 'เอกสารคำสอน ' : 'คำสอน ') + b.tn.map(function (y) { return y.k; }).join(', '));
    if (b.ts) o.push((long ? 'เอกสารคำสอน อ.สุชาย ' : 'คำสอน ') + b.ts.map(function (y) { return y.k; }).join(', '));
    if (!o.length && b.ai) o.push('เพิ่มโดย Claude');
    return o.join(' · ');
  }

  /* ---------- Clinical skills ---------- */
  /* แท็บหลักของ Doc โพยหมอที่อยู่ฝั่ง Clinic (ตั้งใน data/gdoc.js → clinic) */
  function gClinicTops(ck) { return G.top.clinic.filter(function (n) { return n.ck === ck; }); }
  function gClinicBlock(ck, label) {
    if (G.st !== 'ready') return gWaiting('clinic').replace('<section class="wrap" style="padding:24px 32px 80px">', '<div>').replace(/<\/section>$/, '</div>');
    var tops = gClinicTops(ck);
    if (!tops.length) return '';
    return '<div style="display:flex;flex-direction:column;gap:12px"><span class="label">' + label + '</span>' +
      '<div class="syss">' + tops.map(gTopCard).join('') + '</div></div>';
  }
  function skillsPage() {
    gLoad();
    remember({ href: '#/kb/skills', title: 'Clinical skills', crumb: 'Medical Soil', c: '#5C7F3A' });
    var rel = SY.chapters.filter(function (c) { return c.g === 'base'; });
    return {
      title: 'Clinical skills', html: clinicHead('skills', '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><span>Clinical skills</span>', 'Clinical skills',
        'ทักษะทางคลินิก — ซักประวัติ ตรวจร่างกาย หัตถการ จาก Google Doc ' + esc(GD ? GD.main.name : '') + ' (แยกตามแท็บเดิม อัปเดตเองเมื่อแก้ Doc)') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:28px">' +
        (G.st === 'ready' ? gSearchBar('', 'ค้นในสรุปทุกแท็บ…') : '') +
        gClinicBlock('skills', 'จาก Google Doc ' + esc(GD ? GD.main.name : '')) +
        (rel.length ? '<div style="display:flex;flex-direction:column;gap:12px"><span class="label">ที่เกี่ยวข้องใน Symptomatology &amp; Approach</span><div class="sxcards">' + rel.map(syCard).join('') + '</div></div>' : '') +
        '</section>',
      after: gSearchAfter
    };
  }


  /* ---------- หน้ารวมบท ---------- */
  function syCard(c) {
    var g = syGroup(c);
    return '<a class="sheet sxcard" href="#/kb/symp/' + c.id + '" style="--g:' + g.c + '"><span class="sxno">' + esc(syRef(c)) + '</span><h3>' + esc(c.th) + '</h3><span class="sxen">' + esc(c.en) + '</span>' + bkChips(syBks(c)) +
      '<span class="sxmeta">' + c.n + ' หัวข้อ' + (c.f ? ' · ' + c.f + ' algorithm' : '') + (c.i ? ' · ' + c.i + ' รูป' : '') + '</span></a>';
  }
  function gSympCard() {
    gLoad();
    if (G.st !== 'ready') return '';
    var n = gClinicTops('symp')[0];
    if (!n) return '';
    var lk = gLook(n), c = gCount(n);
    return '<a class="sheet gsymp" href="' + gHref(n) + '" style="--g:' + lk.c + '"><span class="label">สรุปของฉัน · Google Doc ' + esc(GD.main.name) + '</span><span class="k" style="font-size:22px">' + esc(n.title) + '</span>' +
      '<span class="muted" style="font-size:14px">' + esc((n.heads || []).filter(function (h) { return h.l === 1 && h.t; }).slice(0, 12).map(function (h) { return h.t; }).join(' · ')) + '</span><span class="muted" style="font-size:13px">' + c[0] + ' / ' + c[1] + ' หน้ามีเนื้อหา · อัปเดตเองเมื่อแก้ Doc</span></a>';
  }
  function sympHub(r) {
    remember({ href: '#/kb/symp', title: 'Symptomatology & Approach', crumb: 'Medical Soil', c: '#5C7F3A' });
    var view = r.q.get('v') === 'book' ? 'book' : 'sys', qq = (r.q.get('q') || '').trim();
    var body;
    if (!SY.chapters.length) body = '<div class="empty"><p class="muted">ยังไม่มีบท</p></div>';
    else if (view === 'book') body = [['si', 'ตามลำดับตำราศิริราช', function (c) { return c.b ? (c.b.si ? c.b.si.no : 0) : c.no; }], ['yb', 'ตามลำดับเล่มเหลือง', function (c) { return c.b && c.b.yb ? c.b.yb[0].o : 0; }], ['bb', 'ตามลำดับ Blackbook', function (c) { return c.b && c.b.bb ? c.b.bb[0].o : 0; }]].map(function (bk) {
      var cs = SY.chapters.filter(function (c) { return bk[2](c); }).sort(function (a, b) { return bk[2](a) - bk[2](b); });
      return cs.length ? '<section class="sxgrp"><div class="sxgh">' + bkChips([bk[0]]) + '<h2>' + bk[1] + '</h2><span class="muted sxcnt">' + cs.length + ' บท</span></div><div class="sxcards">' + cs.map(syCard).join('') + '</div></section>' : '';
    }).join('');
    else body = SY.groups.map(function (g) {
      var cs = SY.chapters.filter(function (c) { return c.g === g.id; });
      if (!cs.length) return '';
      return '<section class="sxgrp"><div class="sxgh"><span class="sw" style="background:' + g.c + '"></span><h2>' + esc(g.t) + '</h2><span class="muted sxcnt">' + cs.length + ' บท</span></div><div class="sxcards">' + cs.map(syCard).join('') + '</div></section>';
    }).join('');
    var nf = 0, ni = 0; SY.chapters.forEach(function (c) { nf += c.f; ni += c.i; });
    var hq = function (v) { return '#/kb/symp' + (v === 'book' ? '?v=book' : ''); };
    return {
      title: 'Symptomatology & Approach', html: clinicHead('symp', '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><span>Symptomatology &amp; Approach</span>', 'Symptomatology &amp; Approach',
        'approach ตามอาการนำจากหลายเล่ม merge กันตามหัวข้อ ทุกจุดมีป้ายบอกที่มา ' + bkChips(['si', 'yb', 'bb', 'tn', 'ts']) + ' · algorithm กดดูทีละกล่องหรือเดินทีละขั้น<br><span class="muted" style="font-size:15px">' + syBooksLine() + '</span>') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:26px">' +
        '<div class="sxbar"><form class="search sxsearch" id="sxsf" role="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="sxq">ค้นทุกบท</label><input id="sxq" type="search" placeholder="ค้นชื่อบท หัวข้อ เนื้อหา Tag เช่น MCV, Rockall, เล่มเหลือง" value="' + esc(qq) + '" autocomplete="off"></form>' +
        '<div class="filters" role="group" aria-label="เรียงบท"><a class="chip' + (view === 'sys' ? ' on' : '') + '" href="' + hq('sys') + '">ตามระบบ</a><a class="chip' + (view === 'book' ? ' on' : '') + '" href="' + hq('book') + '">ตามเล่ม</a></div>' +
        '<span class="muted" style="font-size:14px">' + SY.chapters.length + ' / ' + (SY.total || SY.chapters.length) + ' บท · ' + nf + ' algorithm · ' + ni + ' รูป</span></div>' +
        '<div class="bkfbar" hidden></div><div id="sxres" class="sxres" hidden></div>' + gSympCard() + body + '</section>',
      after: function () {
        var inp = document.getElementById('sxq'), res = document.getElementById('sxres'), t = null, ft = '';
        /* ค้นทุกอย่างในหน้า: ชื่อบท (ไทย/อังกฤษ/เลขบทในแต่ละเล่ม) · Tag (เล่ม สถาบัน กลุ่มระบบ) · หัวข้อ · algorithm · เนื้อหา · โน้ต — ผลแยกป้ายประเภท + ตัวกรอง */
        var TY = { chap: 'ชื่อบท', tag: 'Tag', head: 'หัวข้อ', algo: 'Algorithm', body: 'เนื้อหา', note: 'โน้ต' };
        function syTags(c) {
          var b = c.b || { si: 1 }, o = syBks(c).map(function (k) { return BK[k]; });
          if (b.yb) o.push('จุฬาฯ + ศิริราช', 'จุฬาฯ', 'จุฬา', 'MDCU', 'Chula');
          if (b.si || b.tn || b.ts || b.yb) o.push('ศิริราช', 'SI', 'Siriraj');
          if (b.bb) o.push('International');
          o.push(syGroup(c).t); return o.filter(Boolean);
        }
        function words(v) { return v.toLowerCase().split(/\s+/).filter(Boolean); }
        function has(s, ws) { s = String(s || '').toLowerCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); }
        function hl(s, ws) {
          s = String(s || ''); var sl = s.toLowerCase(), m = [];
          ws.forEach(function (w) { var i = 0; while ((i = sl.indexOf(w, i)) >= 0) { m.push([i, i + w.length]); i += w.length; } });
          m.sort(function (x, y) { return x[0] - y[0]; });
          var o = '', p = 0; m.forEach(function (r) { if (r[0] < p) return; o += esc(s.slice(p, r[0])) + '<mark>' + esc(s.slice(r[0], r[1])) + '</mark>'; p = r[1]; });
          return o + esc(s.slice(p));
        }
        function snip(s, ws) {
          s = String(s || '').replace(/\n/g, ' '); var sl = s.toLowerCase(), i = -1;
          ws.some(function (w) { i = sl.indexOf(w); return i >= 0; });
          if (i < 0) i = 0; var a = Math.max(0, i - 50), e = Math.min(s.length, i + 120);
          return (a ? '…' : '') + hl(s.slice(a, e), ws) + (e < s.length ? '…' : '');
        }
        function row(ty, href, no, title, sub) { return '<a href="' + href + '" data-ty="' + ty + '"><span class="pn">' + no + '</span><span><span class="rtype sy' + ty + '">' + TY[ty] + '</span><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></a>'; }
        function run() {
          if (!document.body.contains(res)) return;
          var v = inp.value.trim(); setQuery(route(), { q: v });
          if (v.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
          res.hidden = false;
          var ws = words(v), ql = v.toLowerCase(), R = [];
          var BF = (route().q.get('b') || '').split('.').filter(function (k) { return BK[k]; }), bq = BF.length ? 'b=' + BF.join('.') : '';
          function bok(c) { return !BF.length || syBks(c).some(function (k) { return BF.indexOf(k) >= 0; }); }
          SY.chapters.forEach(function (c) {
            if (!bok(c)) return;
            var href = '#/kb/symp/' + c.id + (bq ? '?' + bq : ''), nm = c.th + ' ' + c.en + ' ' + syRef(c);
            if (has(nm, ws)) { var sc = (c.th + ' ' + c.en).toLowerCase().indexOf(ql) >= 0 ? 0 : 1; R.push([sc, row('chap', href, c.no, hl(c.th, ws) + ' · ' + hl(c.en, ws), hl(syRef(c), ws))]); return; }
            var tg = syTags(c), hit = tg.filter(function (x) { return has(x, ws); });
            if (hit.length || has(tg.join(' ') + ' ' + syRef(c, true), ws)) R.push([10, row('tag', href, c.no, esc(c.th) + ' · ' + esc(c.en), 'Tag: ' + (hit.length ? hit : tg).map(function (x) { return hl(x, ws); }).join(' · '))]);
          });
          if (SYS_SEARCH.d) SYS_SEARCH.d.forEach(function (x) {
            var c = syCh(x.c); if (!c || !bok(c)) return;
            var href = '#/kb/symp/' + c.id + '?to=' + (x.f ? 'f-' + x.f : 's-' + x.s) + (bq ? '&' + bq : ''), ty = x.f ? 'algo' : 'head';
            if (has(x.h, ws)) R.push([x.f ? 30 : 20, row(ty, href, c.no, esc(c.th) + ' › ' + hl(x.h, ws), has(x.x, ws) ? snip(x.x, ws) : '')]);
            else if (has(x.x, ws)) R.push([x.x.toLowerCase().indexOf(ql) >= 0 ? 40 : 41, row('body', href, c.no, esc(c.th) + ' › ' + esc(x.h), snip(x.x, ws))]);
          });
          R.sort(function (a, b) { return a[0] - b[0]; });
          var nh = noteHits(function (k) { return k.indexOf('y:') === 0; }, v), cnt = { note: nh.length }, rows = R.map(function (r) { return r[1]; });
          rows.forEach(function (h) { var k = h.match(/data-ty="(\w+)"/)[1]; cnt[k] = (cnt[k] || 0) + 1; });
          if (ft && !cnt[ft]) ft = '';
          var tot = rows.length + nh.length, show = ft ? (ft === 'note' ? [] : rows.filter(function (h) { return h.indexOf('data-ty="' + ft + '"') >= 0; })) : rows;
          var chips = tot ? '<div class="filters sxft" role="group" aria-label="กรองประเภทผล"><button type="button" class="chip' + (!ft ? ' on' : '') + '" data-ft="">ทั้งหมด ' + tot + '</button>' +
            Object.keys(TY).filter(function (k) { return cnt[k]; }).map(function (k) { return '<button type="button" class="chip' + (ft === k ? ' on' : '') + '" data-ft="' + k + '">' + TY[k] + ' ' + cnt[k] + '</button>'; }).join('') + '</div>' : '';
          res.innerHTML = '<span class="label">พบ ' + tot + ' รายการ' + (show.length > 120 ? ' · แสดง 120 แรก' : '') + '</span>' + chips +
            (!SYS_SEARCH.d ? (SYS_SEARCH.E ? '<p class="warn">โหลดดัชนีเนื้อหาไม่สำเร็จ: ' + esc(SYS_SEARCH.E) + '</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังโหลดดัชนีเนื้อหา…</p>') : '') +
            (!ft || ft === 'note' ? noteHitLinks(nh, v) : '') + show.slice(0, 120).join('') +
            (!tot && SYS_SEARCH.d ? '<p class="muted" style="padding:4px 8px">ไม่พบ</p>' : '');
          if (!SYS_SEARCH.d && !SYS_SEARCH.E) sySearchLoad(run);
        }
        res.addEventListener('click', function (e) { var b = e.target.closest('[data-ft]'); if (!b) return; ft = b.getAttribute('data-ft'); run(); });
        inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 220); });
        document.getElementById('sxsf').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(t); run(); });
        var first = true;
        bkFilter(app, function (F) {
          var seen = {};
          app.querySelectorAll('.sxgrp').forEach(function (g) {
            var v = 0;
            g.querySelectorAll('.sxcard').forEach(function (a) {
              var h = a.getAttribute('href').split('?')[0];
              if (bkVis(a, bkHit(F, a, '.bks .bk'))) { v++; seen[h] = 1; }
              a.setAttribute('href', h + (F.length ? '?b=' + F.join('.') : ''));
            });
            bkVis(g, v > 0); var cn = g.querySelector('.sxcnt'); if (cn) cn.textContent = v + ' บท';
          });
          if (!first && inp.value.trim().length >= 2) run();
          first = false;
          return 'แสดง ' + Object.keys(seen).length + ' / ' + SY.chapters.length + ' บท';
        });
        if (qq) run();
      }
    };
  }

  /* ---------- อ่านบท ---------- */
  function syOpen(id, v) {
    var all = LS.get('sxopen', {}) || {};
    if (v === undefined) return all[id] || [];
    all[id] = v; LS.set('sxopen', all);
  }
  function syFix(h) { return String(h || '').replace(/<img /g, '<img loading="lazy" decoding="async" ').replace(/<table/g, '<table') ; }
  var CHEV = '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></svg>';
  function syIsWide(h) {
    if (/class="flow"/.test(h)) return true;
    var m = h.match(/<tr[\s\S]*?<\/tr>/g) || [], mx = 0;
    m.forEach(function (tr) { var n = (tr.match(/<t[hd][\s>]/g) || []).length; if (n > mx) mx = n; });
    return mx >= 3;
  }
  function syBox(b, opened) {
    var inner = syFix(b.html) + (b.sub || []).map(function (x) { return '<div class="sxs2" id="s-' + x.id + '"><h4>' + esc(x.h) + ' ' + bkChips(x.src || SY_DS) + '</h4>' + syFix(x.html) + '</div>'; }).join('');
    var open = opened.indexOf(b.id) < 0 ? ' open' : '';   /* กล่องย่อยเปิดไว้เป็นค่าเริ่มต้น · จำเฉพาะกล่องที่ปิด */
    return '<details class="sxbox' + (syIsWide(inner) ? ' wide' : '') + '" id="s-' + b.id + '" data-sid="' + b.id + '" data-def="open"' + open + '><summary><h3>' + esc(b.h) + '</h3>' + bkChips(b.src || SY_DS) + CHEV + '</summary><div class="sxbb">' + inner + '</div></details>';
  }
  function sySec(s, i, st) {
    var open = st.indexOf(s.id) >= 0 ? ' open' : '';
    return '<details class="sxsec" id="s-' + s.id + '" data-sid="' + s.id + '"' + open + '><summary><span class="sxn">' + (i + 1) + '</span><h2>' + esc(s.h) + '</h2>' + bkChips(s.src || SY_DS) + (s.pg ? '<span class="sxpg">หน้า ' + s.pg + '</span>' : '') + CHEV + '</summary>' +
      '<div class="sxbody">' + (s.html ? '<div class="sxlead">' + syFix(s.html) + '</div>' : '') + (s.sub && s.sub.length ? '<div class="sxgrid">' + s.sub.map(function (b) { return syBox(b, st); }).join('') + '</div>' : '') + '</div></details>';
  }
  function sympChapter(c, r) {
    var g = syGroup(c), d = syLoad(c), s = SYD[c.no];
    var crumb = '<a href="#/kb">Medical Soil</a><span class="muted"> › </span><a href="#/kb/symp">Symptomatology &amp; Approach</a><span class="muted"> › </span><span>' + esc(c.th) + '</span>';
    var head = clinicHead('symp', crumb, esc(c.th) + ' <span class="sxh1en">' + esc(c.en) + '</span>', esc(syRef(c, true)) + ' ' + syInst(c));
    if (!d) return { title: c.th, html: head + '<section class="wrap" style="padding-bottom:80px">' + (s && s.E ? '<p class="warn">เปิดบทไม่สำเร็จ: ' + esc(s.E) + ' — ลองรีเฟรชหน้า</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเปิดบท…</p>') + '</section>' };
    remember({ href: '#/kb/symp/' + c.id, title: c.th + ' · ' + c.en, crumb: 'Medical Soil › Symptomatology', c: g.c });
    var st = syOpen(c.id), flows = d.flows || [], FM = {};
    flows.forEach(function (f) { FM[f.id] = f; });
    SY_DS = c.b && !c.b.si ? (c.b.yb ? ['yb'] : c.b.bb ? ['bb'] : c.b.tn ? ['tn'] : c.b.ts ? ['ts'] : ['ai']) : ['si'];
    ANN_HOOK.y = sxAnnHook(c, FM);
    var secs = d.sections.map(function (x, i) { return sySec(x, i, st); }).join('').replace(/<div class="flow" data-flow="([\w-]+)"><\/div>/g, function (m, id) { return FM[id] ? flowShell(FM[id]) : ''; });
    var toc = d.sections.map(function (x, i) { return '<a href="#/kb/symp/' + c.id + '?to=s-' + x.id + '" data-go="s-' + x.id + '"><span class="pn">' + (i + 1) + '</span><span>' + esc(x.h) + '</span></a>'; }).join('');
    var ftoc = flows.length ? '<div class="grp">Algorithm ในบทนี้</div>' + flows.map(function (f) { return '<a href="#/kb/symp/' + c.id + '?to=f-' + f.id + '" data-go="f-' + f.id + '"><span class="pn fi">⇣</span><span>' + esc(f.title) + '</span></a>'; }).join('') : '';
    var i = SY.chapters.indexOf(c), prev = SY.chapters[i - 1], next = SY.chapters[i + 1];
    var nav = '<nav aria-label="บทก่อนหน้าและถัดไป" class="pnav">' +
      (prev ? '<a href="#/kb/symp/' + prev.id + '"><span class="muted" style="font-size:13px">← ' + esc(syRef(prev)) + '</span><span class="k" style="font-size:17px;font-weight:500">' + esc(prev.th) + '</span></a>' : '<span></span>') +
      (next ? '<a href="#/kb/symp/' + next.id + '" style="align-items:flex-end;text-align:right"><span class="muted" style="font-size:13px">' + esc(syRef(next)) + ' →</span><span class="k" style="font-size:17px;font-weight:500">' + esc(next.th) + '</span></a>' : '') + '</nav>';
    return {
      title: c.th + ' · ' + c.en, html: head +
        '<section class="band" style="padding:30px 0 80px"><div class="wrap reader sxreader" id="sxr" style="--g:' + g.c + '">' +
        '<details class="ttree sxtoc" id="sxtoc" open><summary class="k">หัวข้อในบท <span class="muted" style="font-weight:400;font-size:14px">· ' + d.sections.length + ' หัวข้อ</span></summary><nav class="tree" aria-label="หัวข้อในบท ' + esc(c.th) + '">' + toc + ftoc + '</nav></details>' +
        '<article class="sheet doc sxdoc sx"><div class="sxtools"><button type="button" class="chip" data-all="1">เปิดทั้งหมด</button><button type="button" class="chip" data-all="0">ปิดทั้งหมด</button><a class="chip" href="#/exam?src=' + encodeURIComponent('y:' + c.id) + '">ออกข้อสอบจากบทนี้</a>' +
        (flows.length ? '<span class="muted" style="font-size:14px">' + flows.length + ' algorithm — กดกล่องเพื่อดูรายละเอียด หรือเลือก "ทีละขั้น"</span>' : '') + '</div>' +
        '<p class="sxlegend">ที่มา ' + bkChips(syBks(c)) + (JSON.stringify(d).indexOf('class=\\"hw') >= 0 ? ' · <span class="hw">ตัวเอียงสีน้ำเงิน</span> = ลายมือ/โน้ตที่เขียนเพิ่มในเล่มเหลือง' : '') + ' · <span class="muted">กดป้ายเพื่อกรอง</span></p><div class="bkfbar" hidden></div>' +
        '<div class="sxsecs" data-ann="y:' + esc(c.id) + '">' + secs + '</div>' + nav + '</article></div></section>',
      after: function () {
        var root = document.getElementById('sxr');
        if (window.innerWidth < 900) { var tt = document.getElementById('sxtoc'); if (tt) tt.open = false; }
        function save() {
          var o = [], closed = [];
          root.querySelectorAll('details.sxsec').forEach(function (x) { if (x.open) o.push(x.getAttribute('data-sid')); });
          root.querySelectorAll('details.sxbox').forEach(function (x) { if (!x.open) closed.push(x.getAttribute('data-sid')); });
          syOpen(c.id, o.concat(closed));
        }
        function mountIn(el) { el.querySelectorAll('.fbox').forEach(function (fb) { if (fb.offsetParent !== null) flowMount(fb, FM[fb.getAttribute('data-f')]); }); }
        root.querySelectorAll('details.sxsec,details.sxbox').forEach(function (x) {
          x.addEventListener('toggle', function () { if (x.open) mountIn(x); if (!x._q) save(); });
        });
        root.querySelectorAll('details.sxsec[open]').forEach(mountIn);
        bkFilter(root, function (F) {
          var ns = 0, all = 0;
          root.querySelectorAll('.sxdoc .fbox').forEach(function (f) { bkVis(f, bkHit(F, f, '.fti .bk')); });
          root.querySelectorAll('.sxs2').forEach(function (x) { bkVis(x, bkHit(F, x, ':scope>h4 .bk')); });
          root.querySelectorAll('details.sxbox').forEach(function (b) { bkVis(b, bkHit(F, b, ':scope>summary .bk') || !!b.querySelector('.sxs2:not(.bkx),.fbox:not(.bkx)')); });
          root.querySelectorAll('details.sxsec').forEach(function (s) {
            all++;
            var on = bkVis(s, bkHit(F, s, ':scope>summary .bk') || !!s.querySelector('details.sxbox:not(.bkx),.fbox:not(.bkx)'));
            if (on) ns++;
            var a = root.querySelector('.sxtoc [data-go="s-' + s.getAttribute('data-sid') + '"]'); if (a) bkVis(a, on);
          });
          root.querySelectorAll('.sxtoc [data-go^="f-"]').forEach(function (a) { var f = document.getElementById(a.getAttribute('data-go')); bkVis(a, !f || !f.classList.contains('bkx')); });
          mountIn(root);
          return 'แสดง ' + ns + ' / ' + all + ' หัวข้อ';
        });
        root.querySelector('.sxtools').addEventListener('click', function (e) {
          var b = e.target.closest('[data-all]'); if (!b) return;
          var on = b.getAttribute('data-all') === '1';
          root.querySelectorAll('details.sxsec,details.sxbox').forEach(function (x) { x._q = true; x.open = on; x._q = false; });
          save(); if (on) mountIn(root);
        });
        function go(id, smooth) {
          var el = document.getElementById(id); if (!el) return;
          for (var p = el; p && p !== root; p = p.parentElement) if (p.tagName === 'DETAILS' && !p.open) { p._q = true; p.open = true; p._q = false; }
          save(); mountIn(root);
          el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
          el.classList.remove('hl'); void el.offsetWidth; el.classList.add('hl');
        }
        root.addEventListener('click', function (e) {
          var a = e.target.closest('[data-go]'); if (!a) return;
          e.preventDefault(); setQuery(route(), { to: a.getAttribute('data-go') });
          if (window.innerWidth < 900) { var tt = document.getElementById('sxtoc'); if (tt) tt.open = false; }
          go(a.getAttribute('data-go'), true);
        });
        bindLightbox(root);
        var to = r.q.get('to'); if (to) setTimeout(function () { go(to, false); }, 30);
      }
    };
  }
  function sympPage(r) {
    if (!r.args[1]) return sympHub(r);
    var c = syCh(r.args[1]);
    if (!c) return { title: 'ไม่พบบท', html: clinicHead('symp', '', 'ไม่พบบทนี้', '<a href="#/kb/symp">กลับไปหน้ารวมบท</a>') };
    return sympChapter(c, r);
  }

  /* ---------- ภาพขยาย ---------- */
  function bindLightbox(root) {
    root.addEventListener('click', function (e) {
      var im = e.target.closest('.sx figure img, .forig img'); if (!im) return;
      var cap = im.closest('figure') && im.closest('figure').querySelector('figcaption');
      var ov = document.createElement('div'); ov.className = 'lbox'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'ภาพขยาย');
      ov.innerHTML = '<button type="button" class="burger lbx" aria-label="ปิดภาพ"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 6.3L18 17.6M18 6.2L6.2 17.8"/></svg></button><img src="' + im.getAttribute('src') + '" alt="' + esc(im.getAttribute('alt') || '') + '">' + (cap ? '<p>' + cap.innerHTML + '</p>' : '');
      document.body.appendChild(ov); document.body.classList.add('lbopen');
      function close() { ov.remove(); document.body.classList.remove('lbopen'); document.removeEventListener('keydown', k); im.focus && im.focus(); }
      function k(ev) { if (ev.key === 'Escape') close(); }
      ov.addEventListener('click', function (ev) { if (ev.target === ov || ev.target.closest('.lbx')) close(); });
      document.addEventListener('keydown', k);
      ov.querySelector('.lbx').focus();
    });
  }

  /* =========================================================
     FLOW — algorithm กดโต้ตอบได้ (จัดวางเองแบบ layered, ไม่ใช้ไลบรารีนอก)
     ========================================================= */
  var FK = { start: 'จุดเริ่ม', q: 'คำถาม / จุดตัดสินใจ', act: 'สิ่งที่ทำ', dx: 'การวินิจฉัย / ผลลัพธ์', stop: 'เร่งด่วน / ส่งต่อ', note: 'หมายเหตุ' };
  function flowShell(f) {
    return '<div class="fbox" id="f-' + f.id + '" data-f="' + f.id + '"><div class="fhd"><div class="fti"><span class="label">ALGORITHM · ' + (f.book === 'ai' ? '' : f.src === 'fig' ? 'จากรูปในเล่ม' : 'สร้างจากเนื้อหาในเล่ม') + ' ' + bkChips([f.book || 'si']) + '</span><b class="k">' + esc(f.title) + '</b>' + (f.note ? '<small>' + esc(f.note) + '</small>' : '') + '</div>' +
      '<div class="ftools"><div class="seg" role="group" aria-label="มุมมอง"><button type="button" data-m="map" aria-pressed="true">แผนภาพ</button><button type="button" data-m="walk" aria-pressed="false">ทีละขั้น</button></div>' +
      '<span class="fz"><button type="button" data-a="out" aria-label="ย่อ">−</button><button type="button" data-a="fit" aria-label="พอดีกรอบ">พอดี</button><button type="button" data-a="in" aria-label="ขยาย">+</button></span>' +
      (f.img ? '<button type="button" class="fbtn" data-a="img" aria-pressed="false">รูปต้นฉบับ</button>' : '') +
      '<button type="button" class="fbtn" data-a="full" aria-label="เต็มจอ" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div></div>' +
      '<div class="fcan"><div class="fsize"><div class="fstage"></div></div></div><div class="fwalk" hidden></div><div class="finfo" aria-live="polite"><p class="muted">กดกล่องเพื่อไฮไลต์เส้นทางและดูรายละเอียด</p></div>' +
      (f.img ? '<figure class="forig" hidden><img src="' + (f.imgp || 'symp/img/') + f.img + '" alt="รูปต้นฉบับ: ' + esc(f.title) + '" loading="lazy"></figure>' : '') + '</div>';
  }

  function flowLayout(N, E) {
    /* N: [{id,w,h}] · E: [{f,t,lw}] → {nodes:{id:{x,y,w,h}}, edges:[{pts,lab:{x,y}}], W, H} */
    var GAP = 22, RS = 60, PAD = 16, id2 = {}, out = {}, inn = {};
    N.forEach(function (n) { id2[n.id] = n; out[n.id] = []; inn[n.id] = []; });
    E.forEach(function (e, i) { e.i = i; out[e.f].push(e); inn[e.t].push(e); });
    /* rank = longest path from roots */
    var rank = {}, indeg = {}, q = [], order = [];
    N.forEach(function (n) { indeg[n.id] = inn[n.id].length; if (!indeg[n.id]) q.push(n.id); });
    while (q.length) { var v = q.shift(); order.push(v); out[v].forEach(function (e) { if (--indeg[e.t] === 0) q.push(e.t); }); }
    N.forEach(function (n) { if (order.indexOf(n.id) < 0) order.push(n.id); });   /* วนวน: กันพัง */
    order.forEach(function (v) { rank[v] = inn[v].reduce(function (m, e) { return Math.max(m, rank[e.f] == null ? 0 : rank[e.f] + 1); }, 0); });
    /* ดึง root ที่ไม่ใช่ตัวหลัก (เช่น note) ลงมาใกล้ลูก */
    order.slice().reverse().forEach(function (v) { if (!inn[v].length && out[v].length && rank[v] === 0) { var m = Math.min.apply(null, out[v].map(function (e) { return rank[e.t]; })); if (m - 1 > 0) rank[v] = m - 1; } });
    /* dummy nodes */
    var nodes = N.map(function (n) { return { id: n.id, w: n.w, h: n.h, r: rank[n.id], up: [], dn: [] }; }), NB = {};
    nodes.forEach(function (n) { NB[n.id] = n; });
    var chains = [];
    E.forEach(function (e) {
      var a = NB[e.f], b = NB[e.t], ch = [a], k = 0;
      for (var r = a.r + 1; r < b.r; r++) { var dmy = { id: '_' + e.i + '_' + (k++), w: 10, h: 0, r: r, up: [], dn: [], dummy: true }; nodes.push(dmy); NB[dmy.id] = dmy; ch.push(dmy); }
      ch.push(b);
      for (var j = 0; j < ch.length - 1; j++) { ch[j].dn.push(ch[j + 1]); ch[j + 1].up.push(ch[j]); }
      if (e.lw) b.lw = Math.max(b.lw || 0, e.lw);
      chains.push(ch);
    });
    var L = [], maxR = 0; nodes.forEach(function (n) { maxR = Math.max(maxR, n.r); });
    for (var r = 0; r <= maxR; r++) L.push([]);
    /* ลำดับเริ่มต้นแบบ DFS */
    var seen = {};
    function dfs(n) { if (seen[n.id]) return; seen[n.id] = 1; L[n.r].push(n); n.dn.forEach(dfs); }
    nodes.filter(function (n) { return !n.up.length; }).forEach(dfs); nodes.forEach(dfs);
    function idx() { L.forEach(function (l) { l.forEach(function (n, i) { n.o = i; }); }); }
    idx();
    function bary(n, dir) { var nb = dir ? n.up : n.dn; if (!nb.length) return n.o; return nb.reduce(function (s, x) { return s + x.o; }, 0) / nb.length; }
    for (var it = 0; it < 16; it++) {
      var down = it % 2 === 0;
      for (var li = down ? 1 : L.length - 2; down ? li < L.length : li >= 0; li += down ? 1 : -1) {
        L[li].forEach(function (n) { n.b = bary(n, down); });
        L[li].sort(function (a, b) { return a.b - b.b || a.o - b.o; });
        L[li].forEach(function (n, i) { n.o = i; });
      }
    }
    /* พิกัด x */
    function ww(n) { return Math.max(n.w, n.lw || 0); }
    function pack(l, want) {
      var a = [], b = [], i;
      for (i = 0; i < l.length; i++) { a[i] = want[i]; if (i) a[i] = Math.max(a[i], a[i - 1] + (ww(l[i - 1]) + ww(l[i])) / 2 + GAP); }
      for (i = l.length - 1; i >= 0; i--) { b[i] = want[i]; if (i < l.length - 1) b[i] = Math.min(b[i], b[i + 1] - (ww(l[i + 1]) + ww(l[i])) / 2 - GAP); }
      var c = a.map(function (x, k) { return (x + b[k]) / 2; });
      for (i = 1; i < l.length; i++) c[i] = Math.max(c[i], c[i - 1] + (ww(l[i - 1]) + ww(l[i])) / 2 + GAP);
      l.forEach(function (n, k) { n.x = c[k]; });
    }
    L.forEach(function (l) { var x = 0; l.forEach(function (n) { n.x = x + ww(n) / 2; x += ww(n) + GAP; }); });
    for (it = 0; it < 24; it++) {
      var dn = it % 2 === 0;
      for (li = dn ? 1 : L.length - 2; dn ? li < L.length : li >= 0; li += dn ? 1 : -1) {
        pack(L[li], L[li].map(function (n) { var nb = dn ? n.up : n.dn; if (!nb.length) nb = dn ? n.dn : n.up; return nb.length ? nb.reduce(function (s, x) { return s + x.x; }, 0) / nb.length : n.x; }));
      }
    }
    var minX = Infinity, maxX = -Infinity;
    nodes.forEach(function (n) { minX = Math.min(minX, n.x - ww(n) / 2); maxX = Math.max(maxX, n.x + ww(n) / 2); });
    nodes.forEach(function (n) { n.x += PAD - minX; });
    /* พิกัด y */
    var y = PAD, LH = [];
    L.forEach(function (l, k) { var h = l.reduce(function (m, n) { return Math.max(m, n.h); }, 0); LH[k] = { y: y, h: h }; y += h + RS; });
    nodes.forEach(function (n) { var b = LH[n.r]; n.y = b.y + (b.h - n.h) / 2; });
    var res = { nodes: {}, edges: [], W: maxX - minX + PAD * 2, H: y - RS + PAD };
    N.forEach(function (n) { var m = NB[n.id]; res.nodes[n.id] = { x: m.x - m.w / 2, y: m.y, w: m.w, h: m.h, cx: m.x }; });
    chains.forEach(function (ch, i) {
      var pts = ch.map(function (n, k) { return k === 0 ? [n.x, n.y + n.h] : k === ch.length - 1 ? [n.x, n.y] : [n.x, n.y]; });
      var p = pts[pts.length - 2], t = pts[pts.length - 1], e = E[i], many = inn[e.t].filter(function (x) { return x.lw; }).length > 1;
      /* ป้ายเงื่อนไขวางเหนือกล่องปลายทาง (กล่องถูกเว้นระยะตามความกว้างป้ายแล้ว จึงไม่ทับกัน) · ถ้าปลายทางมีหลายป้ายเข้า (เส้นรวม) วางใต้กล่องต้นทางแทน */
      var s0 = pts[0], s1 = pts[1];
      res.edges[i] = { pts: pts, lab: many ? { x: s0[0] + (s1[0] - s0[0]) * 0.3, y: s0[1] + 6 + (e.lh || 20) / 2 } : { x: t[0], y: t[1] - 6 - (e.lh || 20) / 2 } };
    });
    return res;
  }
  function flowPath(pts) {
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], my = (b[1] - a[1]) / 2;
      d += ' C' + a[0] + ' ' + (a[1] + my) + ' ' + b[0] + ' ' + (b[1] - my) + ' ' + b[0] + ' ' + (b[1] - 6);
      if (i < pts.length - 1) d += ' L' + b[0] + ' ' + b[1];
    }
    return d;
  }
  function flowMount(box, f) {
    if (!f || box._m) return; box._m = true;
    var stage = box.querySelector('.fstage'), size = box.querySelector('.fsize'), can = box.querySelector('.fcan'), info = box.querySelector('.finfo'), walk = box.querySelector('.fwalk');
    var NM = {}, OUT = {}, IN = {};
    f.nodes.forEach(function (n) { NM[n.id] = n; OUT[n.id] = []; IN[n.id] = []; });
    f.edges.forEach(function (e, i) { e._i = i; if (OUT[e.f] && IN[e.t]) { OUT[e.f].push(e); IN[e.t].push(e); } });
    var roots = f.nodes.filter(function (n) { return !IN[n.id].length; });
    stage.innerHTML = f.nodes.map(function (n) {
      return '<button type="button" class="fn k-' + (n.k || 'act') + (n.d ? ' more' : '') + '" data-id="' + esc(n.id) + '"><span>' + n.t + '</span>' + (n.d ? '<i aria-hidden="true">+</i>' : '') + '</button>';
    }).join('') + f.edges.map(function (e, i) { return e.l ? '<span class="fel" data-e="' + i + '">' + esc(e.l) + '</span>' : ''; }).join('');
    var scale = 1, lay = null;
    function measure() {
      stage.style.transform = 'none'; stage.style.width = '4000px';
      var N = f.nodes.map(function (n) { var el = stage.querySelector('.fn[data-id="' + cssq(n.id) + '"]'); var bb = el.getBoundingClientRect(); return { id: n.id, w: Math.ceil(bb.width) + 2, h: Math.ceil(bb.height) }; });
      var E = f.edges.filter(function (e) { return NM[e.f] && NM[e.t]; }).map(function (e) { var el = stage.querySelector('.fel[data-e="' + e._i + '"]'); return { f: e.f, t: e.t, lw: el ? el.offsetWidth + 8 : 0, lh: el ? el.offsetHeight : 0, _i: e._i }; });
      lay = flowLayout(N, E);
      f.nodes.forEach(function (n) { var p = lay.nodes[n.id], el = stage.querySelector('.fn[data-id="' + cssq(n.id) + '"]'); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.width = p.w + 'px'; });
      var svg = '<svg class="fsvg" width="' + lay.W + '" height="' + lay.H + '" aria-hidden="true"><defs><marker id="ah-' + f.id + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>';
      E.forEach(function (e, k) {
        var g = lay.edges[k];
        svg += '<path class="fe" data-e="' + e._i + '" d="' + flowPath(g.pts) + '" marker-end="url(#ah-' + f.id + ')"/>';
        var lb = stage.querySelector('.fel[data-e="' + e._i + '"]');
        if (lb) { lb.style.left = (g.lab.x - lb.offsetWidth / 2) + 'px'; lb.style.top = (g.lab.y - lb.offsetHeight / 2) + 'px'; }
      });
      var old = stage.querySelector('svg'); if (old) old.remove();
      stage.insertAdjacentHTML('afterbegin', svg + '</svg>');
      stage.style.width = lay.W + 'px'; stage.style.height = lay.H + 'px';
      fit();
    }
    function apply() { stage.style.transform = 'scale(' + scale + ')'; size.style.width = Math.ceil(lay.W * scale) + 'px'; size.style.height = Math.ceil(lay.H * scale) + 'px'; }
    function fit() { var w = can.clientWidth - 4; scale = Math.max(window.innerWidth < 700 ? 0.74 : 0.45, Math.min(1, w / lay.W)); apply(); var r0 = roots[0] && lay.nodes[roots[0].id]; can.scrollLeft = r0 ? Math.max(0, r0.cx * scale - can.clientWidth / 2) : 0; }
    var sel = null;
    function anc(id) { var s = {}, st = [id]; while (st.length) { var x = st.pop(); if (s[x]) continue; s[x] = 1; IN[x].forEach(function (e) { st.push(e.f); }); } return s; }
    function select(id, scroll) {
      sel = id;
      var A = id ? anc(id) : null, kids = {};
      if (id) OUT[id].forEach(function (e) { kids[e.t] = 1; });
      stage.querySelectorAll('.fn').forEach(function (el) {
        var k = el.getAttribute('data-id');
        el.classList.toggle('sel', k === id); el.classList.toggle('dim', !!id && !A[k] && !kids[k]); el.classList.toggle('path', !!id && !!A[k] && k !== id);
        el.setAttribute('aria-pressed', String(k === id));
      });
      stage.querySelectorAll('.fe,.fel').forEach(function (el) {
        var e = f.edges[+el.getAttribute('data-e')], hot = id && A[e.t] && A[e.f], nx = id && e.f === id;
        el.classList.toggle('hot', !!hot); el.classList.toggle('nx', !!nx); el.classList.toggle('dim', !!id && !hot && !nx);
      });
      if (!id) { info.innerHTML = '<p class="muted">กดกล่องเพื่อไฮไลต์เส้นทางและดูรายละเอียด</p>'; return; }
      var n = NM[id];
      info.innerHTML = '<div class="fih"><span class="fk k-' + (n.k || 'act') + '">' + FK[n.k || 'act'] + '</span><b>' + n.t + '</b></div>' + (n.d ? '<div class="fid">' + n.d + '</div>' : '') +
        (IN[id].length ? '<div class="fopt"><span class="label">มาจาก</span>' + IN[id].map(function (e) { return '<button type="button" class="chip" data-to="' + esc(e.f) + '">← ' + strip(NM[e.f].t) + (e.l ? ' <small>(' + esc(e.l) + ')</small>' : '') + '</button>'; }).join('') + '</div>' : '') +
        (n.go ? '<div class="fopt"><span class="label">ไปที่</span>' + n.go.map(function (g) { return NM[g] ? '<button type="button" class="chip" data-to="' + esc(g) + '">↪ ' + strip(NM[g].t) + '</button>' : ''; }).join('') + '</div>' : '') +
        (OUT[id].length ? '<div class="fopt"><span class="label">ไปต่อ</span>' + OUT[id].map(function (e) { return '<button type="button" class="chip" data-to="' + esc(e.t) + '">' + (e.l ? '<b>' + esc(e.l) + '</b> → ' : '→ ') + strip(NM[e.t].t) + '</button>'; }).join('') + '</div>' : n.go ? '' : '<p class="note">ปลายทางของเส้นนี้</p>') +
        '<button type="button" class="chip" data-to="">ล้างการเลือก</button>';
      if (scroll) { var el = stage.querySelector('.fn[data-id="' + cssq(id) + '"]'); if (el) { var p = lay.nodes[id]; can.scrollTo({ left: Math.max(0, (p.cx) * scale - can.clientWidth / 2), behavior: 'smooth' }); } }
    }
    function strip(h) { var d = document.createElement('div'); d.innerHTML = h; return esc(d.textContent); }
    stage.addEventListener('click', function (e) { var b = e.target.closest('.fn'); if (!b) return; var id = b.getAttribute('data-id'); select(sel === id ? null : id); });
    info.addEventListener('click', function (e) { var b = e.target.closest('[data-to]'); if (!b) return; select(b.getAttribute('data-to') || null, true); });
    /* ทีละขั้น */
    var trail = [];
    function paintWalk() {
      if (!trail.length) {
        if (roots.length === 1) trail = [roots[0].id];
        else { walk.innerHTML = '<p class="label">เริ่มจาก</p><div class="fopt">' + roots.map(function (n) { return '<button type="button" class="fchoice" data-w="' + esc(n.id) + '">' + n.t + '</button>'; }).join('') + '</div>'; return; }
      }
      var cur = NM[trail[trail.length - 1]], opts = OUT[cur.id];
      walk.innerHTML = '<ol class="ftrail">' + trail.map(function (id, i) { return '<li><button type="button" data-back="' + i + '"' + (i === trail.length - 1 ? ' aria-current="step"' : '') + '>' + strip(NM[id].t) + '</button></li>'; }).join('') + '</ol>' +
        '<div class="fcard k-' + (cur.k || 'act') + '"><span class="fk k-' + (cur.k || 'act') + '">' + FK[cur.k || 'act'] + '</span><p class="fct">' + cur.t + '</p>' + (cur.d ? '<div class="fid">' + cur.d + '</div>' : '') + '</div>' +
        (opts.length ? '<div class="fopts">' + opts.map(function (e) { return '<button type="button" class="fchoice" data-w="' + esc(e.t) + '">' + (e.l ? '<b>' + esc(e.l) + '</b>' : '<b>ต่อไป</b>') + '<span>' + NM[e.t].t + '</span></button>'; }).join('') + '</div>'
          : cur.go ? '<div class="fopts">' + cur.go.map(function (g) { return NM[g] ? '<button type="button" class="fchoice" data-w="' + esc(g) + '"><b>ไปที่</b><span>' + NM[g].t + '</span></button>' : ''; }).join('') + '</div>' : '<p class="note">จบเส้นทาง</p>') +
        '<div class="filters" style="margin-top:6px">' + (trail.length > 1 ? '<button type="button" class="chip" data-back="' + (trail.length - 2) + '">← ย้อนกลับ</button>' : '') + '<button type="button" class="chip" data-reset="1">เริ่มใหม่</button></div>';
    }
    walk.addEventListener('click', function (e) {
      var b = e.target.closest('[data-w],[data-back],[data-reset]'); if (!b) return;
      if (b.hasAttribute('data-w')) trail.push(b.getAttribute('data-w'));
      else if (b.hasAttribute('data-back')) trail = trail.slice(0, +b.getAttribute('data-back') + 1);
      else trail = [];
      paintWalk();
      var top = walk.getBoundingClientRect().top; if (top < 70) window.scrollBy({ top: top - 90, behavior: 'smooth' });
    });
    box.querySelector('.ftools').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var m = b.getAttribute('data-m'), a = b.getAttribute('data-a');
      if (m) {
        box.querySelectorAll('[data-m]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        var w = m === 'walk'; walk.hidden = !w; can.hidden = w; info.hidden = w; box.querySelector('.fz').hidden = w; box.classList.toggle('walking', w);
        if (w) paintWalk(); else fit();
      } else if (a === 'in') { scale = Math.min(1.8, scale * 1.2); apply(); }
      else if (a === 'out') { scale = Math.max(0.3, scale / 1.2); apply(); }
      else if (a === 'fit') fit();
      else if (a === 'img') { var fg = box.querySelector('.forig'), on = fg.hidden; fg.hidden = !on; b.setAttribute('aria-pressed', String(on)); }
      else if (a === 'full') {
        var full = !box.classList.contains('full'); box.classList.toggle('full', full); document.body.classList.toggle('fopen', full); b.setAttribute('aria-pressed', String(full));
        if (!can.hidden) fit();
      }
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('full')) box.querySelector('[data-a="full"]').click(); });
    var rt = null;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (document.body.contains(box) && lay && !can.hidden) fit(); }, 200); });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(measure);
  }
  function cssq(s) { return String(s).replace(/["\\]/g, '\\$&'); }

  /* =========================================================
     ห้องสอบ
     ========================================================= */
  var LEVELS = [
    ['ต้นกล้า', 'recall ข้อเท็จจริงตรง ๆ จากเนื้อหา', '<path d="M12 22V13"/><path d="M12 15C8 15 6 12 6 9C9 9 12 11 12 15Z"/><path d="M12 13C15 13 18 11 18 8C15 8 12 10 12 13Z"/><path d="M7 22h10"/>'],
    ['ไม้พุ่ม', 'เข้าใจและประยุกต์ขั้นเดียว เคสสั้น', '<circle cx="8" cy="15" r="4.5"/><circle cx="16" cy="15" r="4.5"/><circle cx="12" cy="10" r="4.5"/><path d="M12 19.5V22M6 22h12"/>'],
    ['ไม้ใหญ่', 'เคสเต็ม ต้องวินิจฉัยก่อนแล้วเลือก investigation หรือ management', '<circle cx="12" cy="9" r="6.5"/><path d="M12 15.5V22M12 18l-3-2M12 17l3-2.5M7 22h10"/>'],
    ['ป่าดิบ', 'เคสซับซ้อน มีโรคร่วมหรือข้อมูลรบกวน ตัวลวงใกล้เคียงกันมาก', '<path d="M7 3L2 15h10Z"/><path d="M17 6l-5 12h10Z"/><path d="M7 15v6M17 18v4M2 22h20"/>'],
    ['ยอดเขา', 'หลายขั้นตอน รายละเอียดระดับ guideline แยกแยะข้อยกเว้น', '<path d="M2 21L9 7l4 6 3-4 6 12Z"/><path d="M7.2 10.6L9 12l1.6-1.6"/>']
  ];
  /* จำนวนข้อ: ปุ่ม 1 / 5 / 10 / 20 + พิมพ์เอง (1–100) */
  var CNT_PRESET = [1, 5, 10, 20], CNT_MAX = 100;
  function cntOf(v) { var n = Math.floor(+v); return n >= 1 && n <= CNT_MAX ? n : 0; }
  /* ---------- ห้องสอบ: เลือกแหล่งทีละขั้น (แหล่ง → หมวด → หัวข้อย่อย… ลึกเท่าที่อยาก) ----------
     ค่าเดิมยังเป็น src แบบเดิม: all · s:<ระบบ> · d:<โรค> · g:<แท็บ> · y:<บท> · c:<approach> · p:<เรื่อง Pocket Medicine> · v:<เรื่อง Survival Guide GP> */
  var SP = { path: [], q: '' };
  function spNodeOk(n) { return gFull(n) || (n.kids.length && gCount(n)[0]); }
  function spLevel(path) {
    var last = path[path.length - 1] || '', o = { title: 'เลือกแหล่ง', use: null, opts: [] };
    if (!path.length) {
      o.opts = [{ go: 'mai', label: '1000 MAI', sub: 'โรคทั้งหมด · ตามระบบ · รายโรค' }];
      if (G.st === 'ready') o.opts.push({ go: 'kb', label: 'Medical Soil', sub: 'แท็บจาก Google Doc ' + GD.main.name + ' · เลือกแท็บย่อยต่อได้' });
      if (SY.chapters.length) o.opts.push({ go: 'sy', label: 'Symptomatology & Approach (ตำราศิริราช + เล่มเหลือง + Blackbook)', sub: 'เลือกกลุ่ม แล้วเลือกบท' });
      if (CLI.approaches.length) o.opts.push({ go: 'ap', label: 'Approach ตามอาการนำ', sub: CLI.approaches.length + ' เรื่อง' });
      if ((NLD.notes || []).length) o.opts.push({ go: 'nl', label: 'ติว NL & Compre', sub: 'สรุปเนื้อหา ' + NLD.notes.length + ' เรื่อง · เลือกสาขา แล้วเลือกเรื่อง' });
      if (PM.chapters.length) o.opts.push({ go: 'pm', label: 'Pocket Medicine', sub: PM.chapters.length + ' บท · เลือกบท แล้วเลือกเรื่อง' });
      if (GP.chapters.length) o.opts.push({ go: 'gp', label: 'Survival Guide GP (Team Side™)', sub: GP.chapters.length + ' บท · เลือกบท แล้วเลือกเรื่อง' });
      if ((window.POY_TOPICS || []).length) o.opts.push({ go: 'tp', label: 'Random Topic Summary', sub: 'ไปหน้าฝึกของหัวข้อ (AI ออกทีละข้อ เลือกหัวข้อย่อยได้)' });
      return o;
    }
    if (last === 'nl') {
      o.title = 'ติว NL & Compre';
      var gm = {}, order = [];
      NLD.notes.forEach(function (x) { var g = spNlGroup(x); if (!gm[g]) { gm[g] = 0; order.push(g); } gm[g]++; });
      o.opts = order.map(function (g) { return { go: 'nlg:' + g, label: g, sub: gm[g] + ' เรื่อง' }; });
      return o;
    }
    if (last.indexOf('nlg:') === 0) {
      var gg = last.slice(4); o.title = gg;
      o.opts = NLD.notes.filter(function (x) { return spNlGroup(x) === gg; }).map(function (x) {
        return { val: 'n:' + x.id, label: x.title, sub: [(x.topic || '').split('›').slice(1).join('›').trim(), (x.exams || []).map(function (e) { return e === 'nl' ? 'NL' : 'Compre'; }).join(' · '), (x.src || []).join(' · ')].filter(Boolean).join(' · ') };
      });
      return o;
    }
    if (last === 'tp') {
      o.title = 'Random Topic Summary';
      o.opts = (window.POY_TOPICS || []).map(function (t) { return { href: '#/topics/' + t.id + '/practice?m=ai', label: t.title, sub: (t.th ? t.th + ' · ' : '') + 'เปิดหน้าฝึกของหัวข้อนี้ ↗', c: t.c }; });
      return o;
    }
    if (last === 'mai') {
      o.title = '1000 MAI'; o.use = { val: 'all', label: 'สุ่มจากทุกโรค' };
      var used = {}, cnt = {}; D.list.forEach(function (d) { used[d.sys.id] = d.sys; cnt[d.sys.id] = (cnt[d.sys.id] || 0) + 1; });
      o.opts = Object.keys(used).map(function (k) { return { go: 'sys:' + k, label: used[k].name, sub: cnt[k] + ' โรค', c: used[k].c }; });
      return o;
    }
    if (last.indexOf('sys:') === 0) {
      var sid = last.slice(4), ds = D.list.filter(function (d) { return d.sys.id === sid; });
      o.title = ds[0] ? ds[0].sys.name : sid; o.use = { val: 's:' + sid, label: 'สุ่มจากทั้งระบบ ' + o.title };
      o.opts = ds.map(function (d) { return { val: 'd:' + d.id, label: d.name, dim: !d.filled }; });
      return o;
    }
    if (last === 'kb') {
      o.title = 'Medical Soil';
      o.opts = (G.top.pre || []).concat(G.top.clinic || []).filter(spNodeOk).map(function (n) { return spNodeOpt(n); });
      return o;
    }
    if (last.indexOf('n:') === 0) {
      var n = G.by[last.slice(2)]; if (!n) return o;
      o.title = n.title; o.use = { val: 'g:' + n.slug, label: n.kids.length ? 'ใช้ ' + n.title + ' ทั้งหมด (รวมแท็บย่อย)' : 'ใช้ ' + n.title };
      o.opts = n.kids.filter(spNodeOk).map(function (k) { return spNodeOpt(k); });
      return o;
    }
    if (last === 'sy') {
      o.title = 'Symptomatology & Approach';
      o.opts = SY.groups.map(function (g) { var cs = SY.chapters.filter(function (c) { return c.g === g.id; }); return cs.length ? { go: 'grp:' + g.id, label: g.t, sub: cs.length + ' บท', c: g.c } : null; }).filter(Boolean);
      return o;
    }
    if (last.indexOf('grp:') === 0) {
      var gid = last.slice(4), gr = SY.groups.filter(function (g) { return g.id === gid; })[0];
      o.title = gr ? gr.t : gid;
      o.opts = SY.chapters.filter(function (c) { return c.g === gid; }).map(function (c) { return { val: 'y:' + c.id, label: c.th, sub: c.en + ' · ' + syRef(c) }; });
      return o;
    }
    if (last === 'pm') {
      o.title = 'Pocket Medicine';
      o.opts = PM.chapters.map(function (c) { return { go: 'pmc:' + c.id, label: c.t, sub: c.th + ' · ' + c.topics.length + ' เรื่อง', c: c.c }; });
      return o;
    }
    if (last === 'gp') {
      o.title = 'Survival Guide GP';
      o.opts = GP.chapters.map(function (c) { return { go: 'gpc:' + c.id, label: c.t, sub: c.th + ' · ' + c.topics.length + ' เรื่อง', c: c.c }; });
      return o;
    }
    if (last.indexOf('gpc:') === 0) {
      var gc = GP.chapters.filter(function (c) { return c.id === last.slice(4); })[0];
      o.title = gc ? gc.t : last.slice(4);
      o.opts = gc ? gc.topics.map(function (t) { return { val: 'v:' + t.id, label: t.t, sub: t.h.slice(0, 4).join(' · ') }; }) : [];
      return o;
    }
    if (last.indexOf('pmc:') === 0) {
      var pc = PM.chapters.filter(function (c) { return c.id === last.slice(4); })[0];
      o.title = pc ? pc.t : last.slice(4);
      o.opts = pc ? pc.topics.map(function (t) { return { val: 'p:' + t.id, label: t.t, sub: t.h.slice(0, 4).join(' · ') }; }) : [];
      return o;
    }
    if (last === 'ap') {
      o.title = 'Approach ตามอาการนำ';
      o.opts = CLI.approaches.map(function (a) { return { val: 'c:' + a.id, label: a.title }; });
    }
    return o;
  }
  function spNlGroup(x) { return String(x.topic || 'อื่น ๆ').split('›')[0].trim() || 'อื่น ๆ'; }
  function spNodeOpt(n) {
    var kids = n.kids.filter(spNodeOk);
    return kids.length ? { go: 'n:' + n.slug, label: n.title, sub: kids.length + ' แท็บย่อย', c: gLook(n).c } : { val: 'g:' + n.slug, label: n.title, c: gLook(n).c };
  }
  function spPathOf(src) {
    if (!src || src === 'all') return ['mai'];
    var k = src.slice(2);
    if (src.indexOf('s:') === 0) return ['mai', 'sys:' + k];
    if (src.indexOf('d:') === 0) { var d = findDisease(k); return d ? ['mai', 'sys:' + d.sys.id] : ['mai']; }
    if (src.indexOf('g:') === 0 && G.st === 'ready' && G.by[k]) { var n = G.by[k], ps = gPath(n); if (!n.kids.filter(spNodeOk).length) ps = ps.slice(0, -1); return ['kb'].concat(ps.map(function (x) { return 'n:' + x.slug; })); }
    if (src.indexOf('y:') === 0) { var c = syCh(k); return c ? ['sy', 'grp:' + c.g] : ['sy']; }
    if (src.indexOf('c:') === 0) return ['ap'];
    if (src.indexOf('p:') === 0) { var px = pmFind(k); return px ? ['pm', 'pmc:' + px.c.id] : ['pm']; }
    if (src.indexOf('v:') === 0) { var gx = gpFind(k); return gx ? ['gp', 'gpc:' + gx.c.id] : ['gp']; }
    if (src.indexOf('n:') === 0) { var nx = NLD.notes.filter(function (x) { return x.id === k; })[0]; return nx ? ['nl', 'nlg:' + spNlGroup(nx)] : ['nl']; }
    return [];
  }
  function spLabel(src) {
    var k = (src || '').slice(2);
    if (!src || src === 'all') return 'สุ่มจากทุกโรค (1000 MAI)';
    if (src.indexOf('s:') === 0) { var d0 = D.list.filter(function (d) { return d.sys.id === k; })[0]; return 'สุ่มจากระบบ ' + (d0 ? d0.sys.name : k) + ' (1000 MAI)'; }
    if (src.indexOf('d:') === 0) { var d = findDisease(k); return d ? d.name + ' (1000 MAI)' : k; }
    if (src.indexOf('g:') === 0) { var n = G.by[k]; return n ? gPath(n).map(function (x) { return x.title; }).join(' › ') + (n.kids.length ? ' (รวมแท็บย่อย)' : '') : k; }
    if (src.indexOf('y:') === 0) { var c = syCh(k); return c ? 'Symptomatology › ' + c.th + ' (' + syRef(c) + ')' : k; }
    if (src.indexOf('c:') === 0) { var a = CLI.approaches.filter(function (x) { return x.id === k; })[0]; return a ? 'Approach › ' + a.title : k; }
    if (src.indexOf('p:') === 0) { var px = pmFind(k); return px ? 'Pocket Medicine › ' + px.c.t + ' › ' + px.t.t : k; }
    if (src.indexOf('v:') === 0) { var gx = gpFind(k); return gx ? 'Survival Guide GP › ' + gx.c.t + ' › ' + gx.t.t : k; }
    if (src.indexOf('n:') === 0) { var nx = NLD.notes.filter(function (x) { return x.id === k; })[0]; return nx ? 'ติว NL & Compre › ' + nx.title : k; }
    return src;
  }
  function spCrumb(x) {
    if (x === 'mai') return '1000 MAI'; if (x === 'kb') return 'Medical Soil'; if (x === 'sy') return 'Symptomatology'; if (x === 'ap') return 'Approach'; if (x === 'nl') return 'NL & Compre'; if (x === 'tp') return 'Random Topic Summary'; if (x === 'pm') return 'Pocket Medicine'; if (x === 'gp') return 'Survival Guide GP';
    return spLevel([x]).title;
  }
  function spPaint() {
    var box = document.getElementById('spick'); if (!box) return;
    var cur = document.getElementById('src').value, L = spLevel(SP.path), q = SP.q.trim().toLowerCase();
    var opts = q ? L.opts.filter(function (o) { return (o.label + ' ' + (o.sub || '')).toLowerCase().indexOf(q) >= 0; }) : L.opts;
    var crumbs = '<button type="button" class="spc" data-spback="0">เริ่มใหม่</button>' + SP.path.map(function (x, i) { return '<span class="muted" aria-hidden="true">›</span><button type="button" class="spc' + (i === SP.path.length - 1 ? ' on' : '') + '" data-spback="' + (i + 1) + '">' + esc(spCrumb(x)) + '</button>'; }).join('');
    box.innerHTML = '<div class="spsel"><span class="muted">ตอนนี้เลือก</span> <b>' + esc(spLabel(cur)) + '</b></div>' +
      '<nav class="spcrumbs" aria-label="ขั้นที่เลือก">' + crumbs + '</nav>' +
      (L.opts.length > 12 ? '<input class="field spq" type="search" placeholder="กรองรายการในขั้นนี้…" value="' + esc(SP.q) + '" aria-label="กรองรายการ">' : '') +
      '<div class="spopts">' + (L.use ? '<button type="button" class="spo use' + (cur === L.use.val ? ' on' : '') + '" data-spval="' + esc(L.use.val) + '"><span>' + esc(L.use.label) + '</span></button>' : '') +
      opts.map(function (o) {
        if (o.href) return '<a class="spo" href="' + esc(o.href) + '"' + (o.c ? ' style="--c:' + esc(o.c) + '"' : '') + '><span>' + esc(o.label) + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span><span class="spgo" aria-hidden="true">↗</span></a>';
        return '<button type="button" class="spo' + (o.val && o.val === cur ? ' on' : '') + (o.dim ? ' dim' : '') + '"' + (o.go ? ' data-spgo="' + esc(o.go) + '"' : ' data-spval="' + esc(o.val) + '"') + (o.c ? ' style="--c:' + esc(o.c) + '"' : '') + '>' +
          '<span>' + esc(o.label) + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>' + (o.go ? '<span class="spgo" aria-hidden="true">›</span>' : '') + '</button>';
      }).join('') + (!opts.length ? '<p class="muted">ไม่มีรายการ</p>' : '') + '</div>';
    var qi = box.querySelector('.spq');
    if (qi) qi.addEventListener('input', function () { SP.q = qi.value; var pos = qi.selectionStart; spPaint(); var n2 = document.querySelector('#spick .spq'); if (n2) { n2.focus(); n2.setSelectionRange(pos, pos); } });
  }
  function spSet(val) {
    document.getElementById('src').value = val; SP.src = val;
    setQuery(route(), { src: val });
    srcPreload(val);
    spPaint();
  }
  function spInit(src) {
    if (SP.src !== src || !SP.path.length) { SP.path = spPathOf(src); SP.q = ''; }   /* วาดหน้าใหม่ (เช่นชีตอัปเดต) ไม่ทำให้ขั้นที่เลือกค้างไว้หาย */
    SP.src = src;
    var box = document.getElementById('spick'); if (!box) return;
    spPaint();
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-spgo],[data-spval],[data-spback]'); if (!b) return;
      e.preventDefault();
      if (b.hasAttribute('data-spback')) { SP.path = SP.path.slice(0, +b.getAttribute('data-spback')); SP.q = ''; spPaint(); }
      else if (b.hasAttribute('data-spgo')) { SP.path = SP.path.concat([b.getAttribute('data-spgo')]); SP.q = ''; spPaint(); box.scrollIntoView({ block: 'nearest' }); }
      else spSet(b.getAttribute('data-spval'));
    });
  }
  function sourceOptions(sel) {
    var o = '<optgroup label="1000 MAI"><option value="all">สุ่มจากทุกโรค</option>';
    var used = {}; D.list.forEach(function (d) { used[d.sys.id] = d.sys; });
    Object.keys(used).forEach(function (k) { o += '<option value="s:' + k + '">สุ่มจากระบบ ' + esc(used[k].name) + '</option>'; });
    o += '</optgroup><optgroup label="1000 MAI · รายโรค">' + D.list.map(function (d) { return '<option value="d:' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('') + '</optgroup>';
    if (G.st === 'ready') ['pre', 'clinic'].forEach(function (ar) {
      var opts = G.nodes.filter(function (n) { return n.area === ar && (gFull(n) || (n.kids.length && gCount(n)[0])); });
      if (opts.length) o += '<optgroup label="Medical Soil · ' + (ar === 'pre' ? 'ตาม system' : 'Clinical skills · Symptomatology · สรุปวอร์ด') + '">' + opts.map(function (n) {
        return '<option value="g:' + esc(n.slug) + '">' + esc(gPath(n).map(function (x) { return x.title; }).join(' › ') + (n.kids.length ? ' (รวมแท็บย่อย)' : '')) + '</option>';
      }).join('') + '</optgroup>';
    });
    o += '<optgroup label="Medical Soil · Approach ตามอาการนำ">' + CLI.approaches.map(function (a) { return '<option value="c:' + a.id + '">' + esc('Approach › ' + a.title) + '</option>'; }).join('') + '</optgroup>';
    PM.chapters.forEach(function (c) { o += '<optgroup label="Pocket Medicine · ' + esc(c.t) + '">' + c.topics.map(function (t) { return '<option value="p:' + t.id + '">' + esc('Pocket Medicine › ' + t.t) + '</option>'; }).join('') + '</optgroup>'; });
    GP.chapters.forEach(function (c) { o += '<optgroup label="Survival Guide GP · ' + esc(c.t) + '">' + c.topics.map(function (t) { return '<option value="v:' + t.id + '">' + esc('Survival Guide GP › ' + t.t) + '</option>'; }).join('') + '</optgroup>'; });
    if (SY.chapters.length) o += '<optgroup label="Symptomatology &amp; Approach (ตำราศิริราช + เล่มเหลือง + Blackbook)">' + SY.chapters.map(function (c) { return '<option value="y:' + c.id + '">' + esc(c.th + ' · ' + c.en + ' (' + syRef(c) + ')') + '</option>'; }).join('') + '</optgroup>';
    if (sel) o = o.replace('value="' + esc(sel) + '"', 'value="' + esc(sel) + '" selected');
    return o;
  }
  /* แหล่งที่ต้องโหลดไฟล์ก่อน (Symptomatology บท, Pocket Medicine เรื่อง) — โหลดล่วงหน้าตั้งแต่เลือก */
  function srcPreload(v) {
    v = v || '';
    if (v.indexOf('y:') === 0 && syCh(v.slice(2))) syLoad(syCh(v.slice(2)));
    if (v.indexOf('p:') === 0 && pmFind(v.slice(2))) pmLoad(v.slice(2));
    if (v.indexOf('v:') === 0 && gpFind(v.slice(2))) gpLoad(v.slice(2));
  }
  function htmlText(h) { var div = document.createElement('div'); div.innerHTML = h; return div.textContent.replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim(); }
  function diseaseText(d) { return '## ' + d.name + (d.th ? ' (' + d.th + ')' : '') + ' — ระบบ ' + d.sys.name + '\n' + d.fields.filter(function (f) { return f.value; }).map(function (f) { return f.label + ': ' + f.value; }).join('\n'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function gatherSource(src, n, limit) {
    var label = '', text = '';
    if (src.indexOf('d:') === 0) { var d = findDisease(src.slice(2)); if (d) { label = d.name; text = diseaseText(d); } }
    else if (src.indexOf('g:') === 0) {
      var gn = G.by[src.slice(2)];
      if (gn) {
        gNeedSheets(gFlat(gn));
        label = gPath(gn).map(function (x) { return x.title; }).join(' › ');
        text = gFlat(gn).filter(gFull).map(function (x) { return '## ' + gPath(x).map(function (y) { return y.title; }).join(' › ') + '\n' + gText(x); }).join('\n\n');
      }
    } else if (src.indexOf('n:') === 0) {
      var nn = NLD.notes.filter(function (x) { return x.id === src.slice(2); })[0];
      if (nn) { var ne = shPeek('n:' + nn.id); label = 'ติว NL & Compre › ' + nn.title; text = '## ' + nn.title + (nn.topic ? ' (' + nn.topic + ')' : '') + '\n' + htmlText(ne ? ne.h : nn.html || ''); }
    } else if (src.indexOf('c:') === 0) {
      var a = CLI.approaches.filter(function (x) { return x.id === src.slice(2); })[0];
      if (a) { label = 'Approach ' + a.title; text = '## ' + a.title + '\n' + a.steps.map(function (s, i) { return (i + 1) + '. ' + s.title + ': ' + (s.links ? s.links.map(function (l) { return l[0] + ' → ' + l[1]; }).join('; ') : htmlText(s.html)); }).join('\n'); }
    } else if (src.indexOf('p:') === 0) {
      var px = pmFind(src.slice(2)), pd = px && pmLoad(px.t.id);
      if (pd) { label = 'Pocket Medicine 8e › ' + px.c.t + ' › ' + px.t.t; text = pmText(px, pd); }
    } else if (src.indexOf('v:') === 0) {
      var gx = gpFind(src.slice(2)), gd = gx && gpLoad(gx.t.id);
      if (gd) { label = 'Team Side™ – Common Survival Guide For GP › ' + gx.c.t + ' › ' + gx.t.t; text = gpText(gx, gd); }
    } else if (src.indexOf('y:') === 0) {
      var yc = syCh(src.slice(2)), yd = yc && syLoad(yc);
      if (yd) {
        label = 'ตำราอาการวิทยา (ศิริราช) บทที่ ' + yc.no + ' ' + yc.th + ' · ' + yc.en;
        var tx = [];
        (function walk(ss, dep) { ss.forEach(function (x) { tx.push(new Array(dep + 3).join('#') + ' ' + x.h); if (x.html) tx.push(htmlText(x.html)); walk(x.sub || [], dep + 1); }); })(yd.sections, 0);
        (yd.flows || []).forEach(function (f) { tx.push('## Algorithm: ' + f.title); f.edges.forEach(function (e) { var a = f.nodes.filter(function (x) { return x.id === e.f; })[0], b = f.nodes.filter(function (x) { return x.id === e.t; })[0]; if (a && b) tx.push(htmlText(a.t) + (e.l ? ' —[' + e.l + ']→ ' : ' → ') + htmlText(b.t)); }); });
        text = '## ' + label + '\n' + tx.join('\n');
      }
    } else {
      var pool = src === 'all' ? D.list : D.list.filter(function (x) { return 's:' + x.sys.id === src; });
      pool = shuffle(pool.filter(function (x) { return x.filled; })).slice(0, Math.max(n, 3));
      label = src === 'all' ? 'สุ่มจากทุกโรค' : 'สุ่มจากระบบ ' + (pool[0] ? pool[0].sys.name : '');
      text = pool.map(diseaseText).join('\n\n');
    }
    if (text.length > limit) text = text.slice(0, limit) + '\n…(ตัดเนื้อหาส่วนที่เหลือ)';
    return { label: label, text: text };
  }
  function buildPrompt(o, forClaude) {
    var lv = LEVELS[o.level - 1];
    return 'คุณเป็นอาจารย์แพทย์ที่ออกข้อสอบ MCQ สำหรับนักศึกษาแพทย์ไทยชั้นปีที่ ' + C.currentYear + ' (เตรียม Compre และ NL)\n' +
      'สร้างข้อสอบ ' + o.n + ' ข้อ จากเนื้อหาด้านล่าง\n\n' +
      'กติกา\n- โจทย์เป็น clinical vignette (case-based) ภาษาอังกฤษแบบข้อสอบทางการ ตัวเลือก 5 ข้อ A–E เป็นภาษาอังกฤษ คำตอบถูกข้อเดียว\n' +
      '- ห้ามใบ้คำตอบในโจทย์ (เช่นใส่ชื่อโรคในวงเล็บหลังค่าแลป) ตัวเลือกที่ถูกต้องห้ามยาวหรือละเอียดกว่าตัวเลือกอื่น\n' +
      '- ระดับความยาก ' + o.level + '/5 (' + lv[0] + '): ' + lv[1] + '\n' +
      '- คำอธิบายเป็นภาษาไทย: ทำไมข้อถูกถึงถูก และทำไมแต่ละตัวเลือกที่เหลือผิด\n' + srcRules(o.n > 1) +
      (forClaude ? '- แสดงทีละข้อ รอฉันตอบก่อนแล้วค่อยเฉลยและไปข้อต่อไป สรุปคะแนนตอนจบ\n' :
        '\nตอบเป็น JSON อย่างเดียว ไม่มีข้อความอื่น รูปแบบ:\n{"questions":[{"stem":"...","options":["...","...","...","...","..."],"answer":"A","explanation":"...","topic":"..."}]}\n') +
      '\nเนื้อหา (' + o.src.label + ')\n<<<\n' + o.src.text + '\n>>>';
  }
  function extractJSON(s) {
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('AI ไม่ได้ตอบเป็น JSON');
    return JSON.parse(s.slice(a, b + 1));
  }
  function quizHTML(quiz) {
    if (!quiz) return '';
    var L = 'ABCDE';
    return '<div style="display:flex;flex-direction:column;gap:6px"><span class="label">ชุดล่าสุด · ' + esc(quiz.label) + ' · ระดับ ' + quiz.level + ' ' + esc(LEVELS[quiz.level - 1][0]) + '</span>' +
      '<p class="muted" style="font-size:14px">สร้างเมื่อ ' + esc(fmtTime(quiz.at)) + ' · ' + esc(quiz.model) + ' · ตอบแล้ว ' + quiz.qs.filter(function (q) { return q.pick != null; }).length + '/' + quiz.qs.length + ' · ถูก ' + quiz.qs.filter(function (q) { return q.pick != null && L[q.pick] === q.answer; }).length + '</p></div>' +
      quiz.qs.map(function (q, i) {
        var done = q.pick != null, ans = L.indexOf(String(q.answer || '').trim().toUpperCase().charAt(0));
        return '<article class="sheet q" data-qi="' + i + '">' + (i === 0 ? '<div class="tape" style="left:26px;margin-left:0;transform:rotate(-4deg)"></div>' : '') +
          '<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px"><span class="k" style="font-size:28px">' + (i + 1) + '</span><span class="muted" style="font-size:14px">/ ' + quiz.qs.length + (q.topic ? ' · ' + esc(q.topic) : '') + '</span></div>' +
          '<p lang="en">' + esc(q.stem) + '</p><div style="display:flex;flex-direction:column;gap:2px" lang="en">' +
          (q.options || []).map(function (op, j) {
            var cls = done ? (j === ans ? ' ok' : j === q.pick ? ' bad' : '') : '';
            return '<button class="choice' + cls + '" type="button" data-pick="' + j + '"' + (done ? ' disabled' : '') + '><b>' + L[j] + '</b><span>' + esc(String(op).replace(/^[A-E][.)]\s*/, '')) + '</span></button>';
          }).join('') + '</div>' +
          (done ? '<div class="explain"><p class="k" style="font-weight:500;color:' + (q.pick === ans ? 'var(--moss)' : 'var(--sienna-dk)') + '">' + (q.pick === ans ? 'ถูก' : 'ยังไม่ถูก') + ' · เฉลย ' + esc(L[ans] || q.answer) + '</p>' + rich(q.explanation) + '</div>' : '') +
          '</article>';
      }).join('');
  }

  PAGES.exam = function (r) {
    var t = r.q.get('t') || 'gen';
    var src = r.q.get('src') || 'all';
    var key = LS.get('apikey', ''), model = LS.get('model', C.ai.models[0].id), eng = LS.get('engine', key ? 'api' : 'claude');
    var lvl = LS.get('level', 3), cnt = LS.get('count', 5);
    var tabs = [['gen', 'สร้างข้อสอบ'], ['mock', 'Mock exam ตาม blueprint'], ['guess', 'เก็งข้อสอบ']].map(function (x) {
      return '<a class="chip' + (t === x[0] ? ' on' : '') + '" role="tab" aria-selected="' + (t === x[0]) + '" href="#/exam?t=' + x[0] + '">' + x[1] + '</a>';
    }).join('');
    var levelHTML = LEVELS.map(function (l, i) {
      return '<label class="lv"><input type="radio" name="lv" value="' + (i + 1) + '"' + (lvl === i + 1 ? ' checked' : '') + '><span><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#355A3A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + l[2] + '</svg><b class="k" style="font-weight:500">' + (i + 1) + ' · ' + l[0] + '</b></span></label>';
    }).join('');
    var head = '<section class="wrap phead" style="padding-bottom:24px"><div style="display:flex;flex-direction:column;gap:16px"><span class="label">05–06 · ห้องสอบ</span><h1 style="font-size:clamp(38px,5vw,66px);max-width:900px">ให้ AI ออกข้อสอบจากสิ่งที่เราเก็บไว้</h1>' +
      '<p class="lede">สร้างข้อสอบจากโรค ระบบ หรือเอกสารที่เลือก หรือจัด mock exam ทั้งชุดตาม blueprint ของ Compre และ NL</p>' +
      '<div role="tablist" aria-label="โหมดห้องสอบ" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">' + tabs + '</div></div></section>';

    if (t === 'guess') return {
      title: 'เก็งข้อสอบ', html: head + '<section class="wrap" style="padding-bottom:80px"><div class="empty"><p class="k" style="font-size:22px">เก็งข้อสอบ — กำลังเตรียม</p><p class="muted" style="max-width:560px;margin:8px auto 0">AI จะอ่านข้อสอบเก่า blueprint และสิ่งที่เก็บไว้ในโพยหมอ แล้วจัดหัวข้อที่น่าจะออกพร้อมเหตุผล — รอ blueprint และข้อสอบเก่าที่จะเชื่อมจากคลังข้อสอบเก่า</p></div></section>'
    };
    if (t === 'mock') return {
      title: 'Mock exam', html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-wrap:wrap;gap:32px 48px;align-items:flex-start">' +
        '<div class="sheet" style="flex:1 1 540px;min-width:0;padding:clamp(22px,3.5vw,40px)">' +
        '<div class="step"><span class="n">1</span><fieldset><legend class="h">สนามสอบ</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' + NLX().map(function (x, i) { return '<label class="opt"><input type="radio" name="field"' + (i ? '' : ' checked') + '><span>' + esc(x.name) + '</span></label>'; }).join('') + '</div></fieldset></div>' +
        '<div class="step"><span class="n">2</span><div><span class="h">Blueprint</span><div class="empty" style="padding:22px"><p class="muted">ยังไม่มี blueprint — ส่ง blueprint ของ Compre / NL มา แล้ว Claude จะใส่สัดส่วนแต่ละหมวดให้</p></div></div></div>' +
        '<div class="step"><span class="n">3</span><fieldset><legend class="h">ระดับความยาก</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' + levelHTML + '</div><p class="note" style="margin-top:10px">นิยามแต่ละระดับตอนนี้เป็นแบบชั่วคราว รอกำหนดใหม่</p></fieldset></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;border-top:1px solid var(--empty);padding-top:24px"><button class="btn" type="button" disabled>เริ่ม Mock exam</button><span class="note" style="align-self:center">เปิดใช้เมื่อมี blueprint</span></div></div>' +
        '<aside style="flex:1 1 360px;min-width:0" class="info">ระหว่างรอ blueprint ใช้แท็บ “สร้างข้อสอบ” ทำชุดสั้นจากระบบหรือโรคที่อยากซ้อมได้เลย</aside></section>'
    };

    var quiz = LS.get('quiz', null);
    var models = C.ai.models.map(function (m) { return '<option value="' + esc(m.id) + '"' + (m.id === model ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('');
    return {
      title: 'ห้องสอบ', html: head +
        '<section class="wrap" style="display:flex;flex-wrap:wrap;gap:40px 48px;align-items:flex-start;padding-bottom:80px">' +
        '<form id="gen" class="sheet" style="flex:1 1 480px;min-width:0;padding:clamp(22px,3.5vw,40px)">' +
        '<div class="step"><span class="n">1</span><div style="min-width:0"><span class="h">ออกข้อสอบจาก</span><input type="hidden" id="src" value="' + esc(src) + '"><div id="spick" class="spick"></div>' +
        (D.src === 'sample' ? '<p class="note" style="margin-top:8px">ตอนนี้ 1000 MAIยังเป็นข้อมูลตัวอย่าง (เต็มแค่ Melioidosis)</p>' : '') + '</div></div>' +
        '<div class="step"><span class="n">2</span><fieldset><legend class="h">จำนวนข้อ</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' +
        CNT_PRESET.map(function (n) { return '<label class="opt"><input type="radio" name="cnt" value="' + n + '"' + (cnt === n ? ' checked' : '') + '><span>' + n + ' ข้อ</span></label>'; }).join('') +
        '<label class="opt"><input type="radio" name="cnt" value="c"' + (CNT_PRESET.indexOf(cnt) < 0 ? ' checked' : '') + '><span>พิมพ์เอง</span></label>' +
        '<span class="cntw"><input class="field cntin" id="cntIn" type="number" min="1" max="' + CNT_MAX + '" step="1" inputmode="numeric" value="' + (CNT_PRESET.indexOf(cnt) < 0 ? cnt : '') + '" placeholder="1–' + CNT_MAX + '" aria-label="จำนวนข้อที่พิมพ์เอง (1–' + CNT_MAX + ')"><span class="muted">ข้อ</span></span>' +
        '</div></fieldset></div>' +
        '<div class="step"><span class="n">3</span><fieldset><legend class="h">ระดับความยาก</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' + levelHTML + '</div><p class="note" style="margin-top:10px" id="lvdesc"></p></fieldset></div>' +
        '<div class="step"><span class="n">4</span><fieldset><legend class="h">ใช้ AI ผ่าน</legend><div style="display:flex;flex-direction:column;gap:10px">' +
        '<label class="eng"><input type="radio" name="eng" value="claude"' + (eng === 'claude' ? ' checked' : '') + '><span><b class="k" style="font-weight:500;font-size:17px">Claude</b><br><span class="muted" style="font-size:15px">เปิดแชทใหม่ใน claude.ai ด้วยบัญชีของคุณ ไม่ต้องใส่ key — ทำข้อสอบในแชท</span></span></label>' +
        '<label class="eng"><input type="radio" name="eng" value="api"' + (eng === 'api' ? ' checked' : '') + '><span style="flex:1;min-width:0"><b class="k" style="font-weight:500;font-size:17px">Anthropic API key</b><br><span class="muted" style="font-size:15px">ทำข้อสอบในหน้านี้เลย · key เก็บไว้ในเบราว์เซอร์นี้เท่านั้น</span>' +
        keyNote(key) +
        '<select id="model" class="field" style="margin-top:8px" aria-label="รุ่นของ Claude">' + models + '</select></span></label></div></fieldset></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;border-top:1px solid var(--empty);padding-top:24px"><button class="btn" type="submit" id="go">สร้างข้อสอบ</button><span id="status" class="note" role="status"></span></div>' +
        '</form>' +
        '<div id="quiz" style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:22px">' +
        (quiz ? quizHTML(quiz) : '<div class="empty"><p class="k" style="font-size:20px">ยังไม่มีข้อสอบ</p><p class="muted">เลือกแหล่งเนื้อหาแล้วกด “สร้างข้อสอบ” — ถ้าใช้ API key ข้อสอบจะขึ้นตรงนี้</p></div>') +
        '</div></section>',
      after: function () {
        var form = document.getElementById('gen'), st = document.getElementById('status');
        function lvNow() { var c = form.querySelector('input[name=lv]:checked'); return c ? +c.value : 3; }
        function showLv() { var l = LEVELS[lvNow() - 1]; document.getElementById('lvdesc').textContent = 'ระดับ ' + lvNow() + ' ' + l[0] + ': ' + l[1] + ' (นิยามชั่วคราว)'; }
        showLv();
        srcPreload(document.getElementById('src').value);
        spInit(document.getElementById('src').value);
        document.getElementById('cntIn').addEventListener('input', function () { form.querySelector('input[name=cnt][value=c]').checked = true; if (cntOf(this.value)) LS.set('count', cntOf(this.value)); });
        form.addEventListener('change', function (e) {
          if (e.target.name === 'lv') { LS.set('level', lvNow()); showLv(); }
          if (e.target.name === 'cnt') { if (e.target.value === 'c') { var ci = document.getElementById('cntIn'); ci.focus(); if (cntOf(ci.value)) LS.set('count', cntOf(ci.value)); } else LS.set('count', +e.target.value); }
          if (e.target.id === 'cntIn') { form.querySelector('input[name=cnt][value=c]').checked = true; if (cntOf(e.target.value)) LS.set('count', cntOf(e.target.value)); }
          if (e.target.name === 'eng') LS.set('engine', e.target.value);
          if (e.target.id === 'model') LS.set('model', e.target.value);
          if (e.target.id === 'src') { setQuery(route(), { src: e.target.value }); srcPreload(e.target.value); }
        });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var cv = (form.querySelector('input[name=cnt]:checked') || { value: 5 }).value;
          var nQ = cv === 'c' ? cntOf(document.getElementById('cntIn').value) : +cv;
          if (!nQ) { var ci2 = document.getElementById('cntIn'); ci2.focus(); toast('ใส่จำนวนข้อ 1–' + CNT_MAX); return; }
          var o = { n: nQ, level: lvNow() };
          var engine = (form.querySelector('input[name=eng]:checked') || { value: 'claude' }).value;
          var srcVal = document.getElementById('src').value;
          if (engine === 'claude') {
            o.src = gatherSource(srcVal, o.n, 4500);
            if (!o.src.text) { st.textContent = /^[ypv]:/.test(srcVal) ? 'กำลังโหลดเนื้อหาบทนี้ — รอสักครู่แล้วกดอีกครั้ง' : 'ไม่มีเนื้อหาในแหล่งที่เลือก'; return; }
            var p = buildPrompt(o, true);
            try { navigator.clipboard.writeText(p); } catch (err) { }
            window.open('https://claude.ai/new?q=' + encodeURIComponent(p), '_blank', 'noopener');
            st.textContent = 'เปิด Claude ในแท็บใหม่แล้ว · คัดลอกคำสั่งไว้ให้ด้วย ถ้าแชทไม่ขึ้นข้อความให้วางเอง';
            return;
          }
          var k = LS.get('apikey', '');
          if (!k) { st.innerHTML = 'ใส่ API key ที่ <a href="#/account">หน้าบัญชี</a> ก่อน'; return; }
          var mdl = document.getElementById('model').value;
          o.src = gatherSource(srcVal, o.n, 40000);
          if (!o.src.text) { st.textContent = /^[ypv]:/.test(srcVal) ? 'กำลังโหลดเนื้อหาบทนี้ — รอสักครู่แล้วกดอีกครั้ง' : 'ไม่มีเนื้อหาในแหล่งที่เลือก'; return; }
          var btn = document.getElementById('go'); btn.disabled = true;
          st.innerHTML = '<span class="spin" aria-hidden="true"></span> กำลังให้ AI ออกข้อสอบ ' + o.n + ' ข้อ…';
          fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
            body: JSON.stringify({ model: mdl, max_tokens: Math.min(64000, 1200 * o.n + 1000), messages: [{ role: 'user', content: buildPrompt(o, false) }] })
          }).then(function (res) {
            return res.json().then(function (j) { if (!res.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + res.status)); return j; });
          }).then(function (j) {
            var txt = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
            var data = extractJSON(txt);
            var qs = (data.questions || []).filter(function (q) { return q && q.stem && q.options && q.options.length; });
            if (!qs.length) throw new Error('ไม่ได้ข้อสอบกลับมา');
            var qz = { at: Date.now(), label: o.src.label, level: o.level, model: mdl, qs: qs.map(function (q) { return { stem: q.stem, options: q.options.slice(0, 5), answer: q.answer, explanation: q.explanation, topic: q.topic }; }) };
            LS.set('quiz', qz);
            document.getElementById('quiz').innerHTML = quizHTML(qz);
            st.textContent = 'ได้ข้อสอบ ' + qs.length + ' ข้อ';
          }).catch(function (err) {
            st.innerHTML = '<span class="warn" style="display:inline-block">สร้างไม่สำเร็จ: ' + esc(err.message || err) + '</span>';
          }).then(function () { btn.disabled = false; });
        });
        document.getElementById('quiz').addEventListener('click', function (e) {
          var b = e.target.closest('[data-pick]'); if (!b || b.disabled) return;
          var art = b.closest('[data-qi]'), qi = +art.getAttribute('data-qi');
          var qz = LS.get('quiz', null); if (!qz || !qz.qs[qi]) return;
          qz.qs[qi].pick = +b.getAttribute('data-pick');
          LS.set('quiz', qz);
          var y = window.scrollY;
          document.getElementById('quiz').innerHTML = quizHTML(qz);
          window.scrollTo(0, y);
        });
      }
    };
  };

  /* =========================================================
     ติว NL & Compre — หน้ารวม + หน้าย่อย (บอร์ดประกาศ · สรุปเนื้อหา · ข้อสอบ · ตั้งค่า)
     ========================================================= */
  var NL_TYPES = ['MCQ', 'MEQ', 'OSCE'];
  var KIND = { nl: 'NL', compre: 'Compre' };
  var SRC = { MDCU: ['mdcu', 'จุฬาฯ'], SI: ['si', 'ศิริราช'], BOTH: ['both', 'จุฬาฯ + ศิริราช'], INTL: ['intl', 'International'] };
  function NLX() { return (C.nl && C.nl.exams) || []; }
  /* ตั้งค่าการสอบ: ค่าที่แก้ในเว็บ (LS nlset, ซิงก์บัญชี) ทับค่าเริ่มต้นใน config.js */
  function nlSet() {
    var saved = LS.get('nlset', {}) || {};
    return NLX().map(function (x) {
      var src = saved[x.id] && saved[x.id].parts ? saved[x.id].parts : (x.parts || []), by = {};
      src.forEach(function (p) { if (p && p.type) by[p.type] = p; });
      return {
        id: x.id, name: x.name, kind: x.kind, group: x.group || '', part: x.part || '',
        parts: NL_TYPES.filter(function (t) { return by[t]; }).map(function (t) { var p = by[t]; return { type: t, date: p.date || '', time: p.time || '', n: p.n || '', min: p.min || '' }; })
      };
    });
  }
  function nlSave(list) { var o = {}; list.forEach(function (x) { o[x.id] = { parts: x.parts }; }); LS.set('nlset', o); }
  function dayDiff(ds) { var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(ds + 'T00:00:00') - t) / 864e5); }
  function thDate(ds) { return new Date(ds + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function daysText(ds) { var d = dayDiff(ds); return d > 0 ? 'อีก ' + d + ' วัน' : d === 0 ? 'วันนี้' : 'ผ่านไปแล้ว'; }
  function nextPart(x) {
    var b = null; x.parts.forEach(function (p) { if (p.date && dayDiff(p.date) >= 0 && (!b || p.date < b.date)) b = p; }); return b;
  }
  function nlNextHTML() {
    var b = null; nlSet().forEach(function (x) { var p = nextPart(x); if (p && (!b || p.date < b.p.date)) b = { x: x, p: p }; });
    return b ? '<span class="muted">' + esc(b.x.name + ' ' + b.p.type) + ' · ' + daysText(b.p.date) + '</span>' : '<span class="muted">ใส่วันสอบได้ในหน้าตั้งค่า</span>';
  }
  function partLine(p) {
    var bits = [];
    if (p.date) bits.push(thDate(p.date) + (p.time ? ' ' + p.time + ' น.' : ''));
    if (p.n) bits.push(p.n + (p.type === 'OSCE' ? ' สถานี' : ' ข้อ'));
    if (p.min) bits.push(p.min + ' นาที');
    return '<span class="k" style="font-weight:500">' + p.type + '</span> <span class="muted">' + (bits.length ? esc(bits.join(' · ')) : 'ยังไม่ได้ใส่รายละเอียด') + '</span>';
  }
  function srcBadges(arr) { return (arr || []).map(function (k) { var s = SRC[k]; return s ? '<span class="src ' + s[0] + '">' + s[1] + '</span>' : ''; }).join(''); }

  var ICON = {
    board: '<path d="M12 3.2c1.6 0 2.9 1.2 2.9 2.8 0 1.2-.7 2.1-1.7 2.5l.6 5.3H10.2l.6-5.3C9.8 8.1 9.1 7.2 9.1 6c0-1.6 1.3-2.8 2.9-2.8z"/><path d="M12 13.8v7"/><path d="M8.6 13.8c2.2.3 4.6.2 6.8 0"/>',
    notes: '<path d="M5 4.5c2.5-.4 5.6-.2 7 1.4 1.4-1.6 4.5-1.8 7-1.4v14c-2.5-.4-5.6-.2-7 1.4-1.4-1.6-4.5-1.8-7-1.4z"/><path d="M12 5.9v14"/>',
    exams: '<path d="M6 3.8h9l3 3v13.4H6z"/><path d="M9 10.5l1.6 1.6 3.2-3.4"/><path d="M9 16h6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.4M12 18.1v2.4M3.5 12h2.4M18.1 12h2.4M6 6l1.7 1.7M16.3 16.3 18 18M6 18l1.7-1.7M16.3 7.7 18 6"/>'
  };
  function icon(k, c) { return '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="' + (c || '#355A3A') + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>'; }
  var NL_SUB = [
    ['board', 'บอร์ดประกาศ', 'ประกาศเรื่อง NL และ Compre — แยกตามเรื่องและสถาบัน เข้าสู่ระบบแล้วแปะ/แก้ได้ทุกประกาศ', '#A44A2A'],
    ['notes', 'สรุปเนื้อหา', 'เลคเชอร์ สรุป และ resource จากทั้งจุฬาฯ และศิริราช — บอกที่มาทุกเรื่อง', '#355A3A'],
    ['exams', 'ข้อสอบ', 'NL (Part 1 · Part 2) · Compre 1 · Compre 2 · Compre 3 — blueprint, แผนอ่าน และคลังข้อสอบเก่า', '#C9952E'],
    ['settings', 'ตั้งค่า', 'วันสอบ รูปแบบ จำนวน และเวลาสอบของแต่ละการสอบ', '#4A5560']
  ];
  function nlHead(cur, h1, lede) {
    var me = NL_SUB.filter(function (x) { return x[0] === cur; })[0];
    var tabs = NL_SUB.map(function (x) { return '<a class="chip' + (x[0] === cur ? ' on" aria-current="page' : '') + '" href="#/nl/' + x[0] + '">' + x[1] + '</a>'; }).join('');
    return '<section class="wrap phead" style="padding-bottom:20px"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      (me ? '<nav aria-label="ตำแหน่ง" style="font-size:15px"><a href="#/nl">ติว NL &amp; Compre</a><span class="muted"> › </span><span>' + me[1] + '</span></nav>' : '<span class="label">06 · ยอดเขา</span>') +
      '<h1 style="font-size:clamp(38px,5vw,64px)">' + h1 + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : '') +
      (me ? '<div class="subtabs" aria-label="หน้าย่อย">' + tabs + '</div>' : '') + '</div></section>';
  }

  PAGES.nl = function (r) {
    var a = r.args[0];
    if (a === 'board') return nlBoard(r);
    if (a === 'notes') return nlNotes(r);
    if (a === 'exams') return nlExams();
    if (a === 'x') return nlExam(r.args[1], r);
    if (a === 'settings') return nlSettings();
    remember({ href: '#/nl', title: 'ติว NL & Compre', crumb: 'ยอดเขา', c: '#4A5560' });
    var cards = NL_SUB.map(function (x, i) {
      return '<a class="sheet plot" href="#/nl/' + x[0] + '"><div class="tape" style="transform:rotate(' + [-2, 2.5, -1.5, 1][i] + 'deg)"></div>' + icon(x[0], x[3]) +
        '<h3>' + x[1] + '</h3><p class="muted">' + x[2] + '</p><div class="foot"><span></span><span class="k" style="font-size:20px" aria-hidden="true">→</span></div></a>';
    }).join('');
    var dest = nlSet().map(function (x) {
      var p = nextPart(x), all = x.parts.filter(function (q) { return q.date; });
      var sub = p ? thDate(p.date) + ' · ' + daysText(p.date) : all.length ? 'ผ่านไปแล้ว' : 'ยังไม่ได้ใส่วันสอบ';
      return '<div class="sheet dest"><span class="label">' + KIND[x.kind] + '</span><span class="k" style="font-size:22px">' + esc(x.name) + '</span><span class="muted" style="font-size:15px">' + esc(sub) + '</span>' +
        (x.parts.length ? '<span class="types">' + x.parts.map(function (q) { return '<span class="pill">' + q.type + '</span>'; }).join('') + '</span>' : '') + '</div>';
    }).join('');
    return {
      title: 'ติว NL & Compre', html: nlHead('', 'ติว NL &amp; Compre', 'รวมของสำหรับสอบใบประกอบ (NL) และ Comprehensive — เนื้อหาจากทั้งจุฬาฯ และศิริราช บอกที่มาทุกเรื่อง') +
        '<section class="wrap" style="padding-bottom:56px"><div class="plots four">' + cards + '</div></section>' +
        '<section class="band" style="padding:48px 0 56px"><div class="wrap" style="display:flex;flex-direction:column;gap:24px">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:12px 32px"><div style="display:flex;flex-direction:column;gap:8px"><span class="label">ปลายทาง</span><h2 style="font-size:32px">นับวันถึงสนามสอบ</h2></div><a class="chip" href="#/nl/settings">แก้วันสอบในตั้งค่า</a></div>' +
        '<div class="dests">' + dest + '</div></div></section>'
    };
  };

  /* ---------- ตั้งค่า ---------- */
  function nlSettings() {
    var list = nlSet();
    var html = list.map(function (x) {
      var on = {}; x.parts.forEach(function (p) { on[p.type] = p; });
      var types = NL_TYPES.map(function (t) {
        return '<label class="opt"><input type="checkbox" data-t="' + t + '"' + (on[t] ? ' checked' : '') + '><span>' + t + '</span></label>';
      }).join('');
      var rows = x.parts.map(function (p) {
        var f = function (k, lab, type, attrs) { return '<label class="pf"><span class="label">' + lab + '</span><input class="field" type="' + type + '" data-k="' + k + '" value="' + esc(p[k]) + '"' + (attrs || '') + '></label>'; };
        return '<div class="prow" data-t="' + p.type + '"><span class="k ptype">' + p.type + '</span><div class="pfs">' +
          '<label class="pf"><span class="label">วันสอบ</span><input class="field" type="date" data-k="date" value="' + esc(p.date) + '"><span class="note" data-days' + (p.date ? '' : ' hidden') + '>' + (p.date ? daysText(p.date) : '') + '</span></label>' +
          f('time', 'เวลาเริ่ม', 'time') +
          f('n', p.type === 'OSCE' ? 'จำนวนสถานี' : 'จำนวนข้อ', 'number', ' min="0" inputmode="numeric"') +
          f('min', 'เวลาสอบ (นาที)', 'number', ' min="0" inputmode="numeric"') + '</div></div>';
      }).join('');
      return '<fieldset class="sheet xset" data-x="' + x.id + '"><legend class="sr">' + esc(x.name) + '</legend>' +
        '<div class="xhead"><span class="label">' + KIND[x.kind] + '</span><h2 class="k" style="font-size:26px">' + esc(x.name) + '</h2></div>' +
        '<div><span class="label" style="display:block;margin-bottom:8px">รูปแบบที่มีสอบ</span><div class="types">' + types + '</div></div>' +
        (rows || '<p class="note">เลือกรูปแบบที่การสอบนี้มี แล้วใส่วันสอบ จำนวน และเวลา</p>') + '</fieldset>';
    }).join('');
    return {
      title: 'ตั้งค่า — ติว NL & Compre', html: nlHead('settings', 'ตั้งค่าการสอบ', 'ใส่วันสอบ รูปแบบ จำนวน และเวลาสอบของแต่ละการสอบ — บันทึกให้อัตโนมัติ และซิงก์เข้าบัญชีถ้าเข้าสู่ระบบ') +
        '<section class="wrap" style="padding-bottom:80px"><form id="nlset" class="nlset" onsubmit="return false">' + html + '</form></section>',
      after: function () {
        var form = document.getElementById('nlset'), t = null;
        function find(el) { var fs = el.closest('[data-x]'); return fs ? list.filter(function (x) { return x.id === fs.getAttribute('data-x'); })[0] : null; }
        form.addEventListener('change', function (e) {
          var cb = e.target.closest('input[data-t]'); if (!cb) return;
          var x = find(cb), ty = cb.getAttribute('data-t'); if (!x) return;
          if (cb.checked) { x.parts.push({ type: ty, date: '', time: '', n: '', min: '' }); x.parts.sort(function (a, b) { return NL_TYPES.indexOf(a.type) - NL_TYPES.indexOf(b.type); }); }
          else {
            var p = x.parts.filter(function (q) { return q.type === ty; })[0];
            if (p && (p.date || p.time || p.n || p.min) && !confirm('ลบรายละเอียด ' + ty + ' ของ ' + x.name + '?')) { cb.checked = true; return; }
            x.parts = x.parts.filter(function (q) { return q.type !== ty; });
          }
          clearTimeout(t); nlSave(list); render(true);
          var again = document.querySelector('[data-x="' + x.id + '"] input[data-t="' + ty + '"]'); if (again) again.focus();
        });
        form.addEventListener('input', function (e) {
          var inp = e.target.closest('input[data-k]'); if (!inp) return;
          var x = find(inp), row = inp.closest('[data-t]'); if (!x || !row) return;
          var p = x.parts.filter(function (q) { return q.type === row.getAttribute('data-t'); })[0]; if (!p) return;
          var k = inp.getAttribute('data-k'), v = inp.value.trim();
          if ((k === 'n' || k === 'min') && v) v = String(Math.max(0, Math.round(+v) || 0));
          p[k] = v;
          if (k === 'date') { var dd = row.querySelector('[data-days]'); if (dd) { dd.textContent = v ? daysText(v) : ''; dd.hidden = !v; } }
          clearTimeout(t); t = setTimeout(function () { nlSave(list); }, 400);
        });
        pageCleanup = function () { if (t) { clearTimeout(t); nlSave(list); } };
      }
    };
  }

  /* ---------- ข้อสอบ (รายการการสอบ) ---------- */
  function xBank(x) { var c = NLX().filter(function (y) { return y.id === x.id; })[0]; return c && c.bank; }
  function xInst(x) { var c = NLX().filter(function (y) { return y.id === x.id; })[0]; return (c && c.inst) || []; }
  /* NL Part 1 + Part 2 = การ์ด NL ใบเดียว (ผู้ใช้สั่ง 12 ธ.ค. 2026) — รายการที่มี group เดียวกันรวมเป็นการ์ดเดียว แต่ละ Part มีบรรทัดของตัวเอง */
  var GROUP = { nl: 'NL' };
  function nlGroups() {
    var out = [], seen = {};
    nlSet().forEach(function (x) {
      if (!x.group) { out.push(x); return; }
      if (seen[x.group]) { seen[x.group].members.push(x); return; }
      var g = { id: x.group, name: GROUP[x.group] || x.group, kind: x.kind, group: x.group, members: [x], parts: [] };
      seen[x.group] = g; out.push(g);
    });
    return out;
  }
  function nlExams() {
    var cards = nlGroups().map(function (x) {
      if (x.members) {
        var rowsG = x.members.map(function (m) {
          return '<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px"><b class="k" style="font-size:17px;min-width:64px">' + esc(m.part) + '</b>' +
            (m.parts.length ? '<span style="display:flex;flex-direction:column;gap:4px">' + m.parts.map(function (p) { return '<span>' + partLine(p) + '</span>'; }).join('') + '</span>'
              : '<span class="muted">ยังไม่ได้ตั้งรูปแบบ — <a href="#/nl/settings">ไปที่ตั้งค่า</a></span>') + '</div>';
        }).join('');
        return '<div class="sheet xcard"><div class="xhead"><span class="label">' + KIND[x.kind] + ' · ' + x.members.map(function (m) { return esc(m.part); }).join(' · ') + '</span><h2 class="k" style="font-size:28px">' + esc(x.name) + '</h2></div>' +
          '<div style="display:flex;flex-direction:column;gap:10px">' + rowsG + '</div>' +
          '<p class="note" style="border-top:1px dashed var(--rule);padding-top:12px">ข้อสอบเก่ารวมจากทั้งสองฝั่ง กำกับที่มาทุกข้อ <span class="src mdcu">จุฬาฯ</span> <span class="src si">ศิริราช</span> · หน้าการสอบและคลังมีปุ่มสลับ Part</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px"><a class="btn" href="#/nl/x/' + x.id + '">หน้าการสอบ</a>' + (xBank(x.members[0]) ? '<a class="btn ghost" href="' + esc(xBank(x.members[0])) + '">คลังข้อสอบเก่า</a>' : '') + '</div></div>';
      }
      var inst = xInst(x);
      return '<div class="sheet xcard"><div class="xhead"><span class="label">' + KIND[x.kind] + (inst.length ? ' · ' + inst.map(function (k) { return SRC[k][1] + 'เท่านั้น'; }).join(' ') : '') + '</span><h2 class="k" style="font-size:28px">' + esc(x.name) + '</h2></div>' +
        (x.parts.length ? '<div style="display:flex;flex-direction:column;gap:6px">' + x.parts.map(function (p) { return '<div>' + partLine(p) + '</div>'; }).join('') + '</div>'
          : '<p class="muted">ยังไม่ได้ตั้งรูปแบบ — <a href="#/nl/settings">ไปที่ตั้งค่า</a></p>') +
        '<p class="note" style="border-top:1px dashed var(--rule);padding-top:12px">' + (x.kind === 'compre'
          ? 'ข้อสอบเก่าแยกตามสถาบัน <span class="src mdcu">จุฬาฯ</span> <span class="src si">ศิริราช</span>'
          : 'ข้อสอบเก่ารวมจากทั้งสองฝั่ง กำกับที่มาทุกข้อ <span class="src mdcu">จุฬาฯ</span> <span class="src si">ศิริราช</span>') + '</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px"><a class="btn" href="#/nl/x/' + x.id + '">หน้าการสอบ</a>' + (xBank(x) ? '<a class="btn ghost" href="' + esc(xBank(x)) + '">คลังข้อสอบเก่า</a>' : '') + '</div></div>';
    }).join('');
    return {
      title: 'ข้อสอบ — ติว NL & Compre', html: nlHead('exams', 'ข้อสอบ', 'แต่ละการสอบมีหน้าของตัวเอง (blueprint · วิเคราะห์ · แผนอ่าน) และคลังข้อสอบเก่าที่ใช้หน้า home + หน้าทำข้อสอบชุดเดียวกับเว็บข้อสอบเก่า') +
        '<section class="wrap" style="padding-bottom:80px"><div class="xcards">' + cards + '</div></section>'
    };
  }

  /* ---------- หน้าการสอบ #/nl/x/<id>[?t=bp|plan&who=bank|fye&s=n] ---------- */
  var BPD = window.POY_BP || {};
  function pct(n, d) { return d ? Math.round(n * 1000 / d) / 10 : 0; }
  function bstat(id) { var s = window.POY_BANKSTAT; return (s && s[id]) || null; }
  function tagN(st, tag) { return st && st.tag && st.tag[tag] || 0; }
  function bar(v, max, cls) { return '<span class="bpbar' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, max ? v * 100 / max : 0)) + '%"></i></span>'; }
  function xHead(x, h1, lede) {
    return '<section class="wrap phead" style="padding-bottom:20px"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<nav aria-label="ตำแหน่ง" style="font-size:15px"><a href="#/nl">ติว NL &amp; Compre</a><span class="muted"> › </span><a href="#/nl/exams">ข้อสอบ</a><span class="muted"> › </span><span>' + esc(x.name) + '</span></nav>' +
      '<h1 style="font-size:clamp(38px,5vw,64px)">' + h1 + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : '') + '</div></section>';
  }
  function xActions(x) {
    var p = nextPart(x), b = xBank(x), st = bstat(x.id);
    return '<div class="xact sheet"><div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="label">คลังข้อสอบเก่า</span>' +
      '<span class="k" style="font-size:20px">' + (st ? st.n + ' ข้อ' : '—') + '</span>' +
      '<span class="muted" style="font-size:14px">' + (p ? esc(p.type + ' · ' + thDate(p.date) + ' · ' + daysText(p.date)) : (function () { var d = x.parts.filter(function (q) { return q.date; }).sort(function (a, c) { return a.date < c.date ? 1 : -1; })[0]; return d ? esc(d.type + ' · ' + thDate(d.date) + ' · สอบไปแล้ว') : 'ยังไม่ได้ใส่วันสอบ — <a href="#/nl/settings">ตั้งค่า</a>'; })()) + '</span></div>' +
      (b ? '<a class="btn" href="' + esc(b) + '">เข้าคลังข้อสอบเก่า →</a>' : '') + '</div>';
  }
  function nlExam(id, r) {
    var grp = nlGroups().filter(function (g) { return g.members && (g.id === id || g.members.some(function (m) { return m.id === id; })); })[0], ptab = '';
    if (grp) {   /* NL: หน้าเดียว ปุ่มสลับ Part 1 / Part 2 (?p=2) — ลิงก์เก่า #/nl/x/nl1, nl2 เปิด Part นั้น */
      var pi = grp.members.map(function (m) { return m.id; }).indexOf(id);
      if (pi < 0) pi = Math.max(0, Math.min(grp.members.length - 1, (parseInt(r.q.get('p'), 10) || 1) - 1));
      ptab = '<div class="subtabs" role="tablist" aria-label="Part">' + grp.members.map(function (m, k) {
        return '<a class="chip' + (k === pi ? ' on' : '') + '" role="tab" aria-selected="' + (k === pi) + '" href="#/nl/x/' + grp.id + (k ? '?p=' + (k + 1) : '') + '">' + esc(m.part) + '</a>';
      }).join('') + '</div>';
      id = grp.members[pi].id;
    }
    var x = nlSet().filter(function (y) { return y.id === id; })[0];
    if (!x) return { title: 'ไม่พบการสอบ', html: xHead({ name: 'ไม่พบ' }, 'ไม่พบการสอบนี้', '') };
    remember({ href: '#/nl/x/' + (grp ? grp.id + (x.part === 'Part 1' ? '' : '?p=2') : id), title: x.name, crumb: 'ติว NL & Compre › ข้อสอบ', c: '#4A5560' });
    var body;
    if (id === 'nl1') body = bpNew(x, r);
    else if (id === 'c1') body = c1Page(x, r);
    else body = '<div class="empty"><p class="k" style="font-size:20px">' + (x.kind === 'compre' ? 'ยังไม่มีประกาศเรื่อง ' + esc(x.name) : 'ยังไม่มี blueprint ของ ' + esc(x.name)) + '</p><p class="muted" style="max-width:560px;margin:8px auto 0">' +
      (x.kind === 'compre' ? 'ยังไม่รู้ว่าจะมีสอบจริงไหม และศิริราชจะมี Compre แบบไหน — ได้ข้อมูลเมื่อไรส่งมาในแชท แล้วจะขึ้นหน้านี้' : 'NL Part 2 = NL3 เก่า — ส่ง blueprint มาเมื่อไร หน้านี้จะมีสัดส่วนข้อสอบ วิเคราะห์ และสิ่งที่ควรอ่านแบบ Part 1') + '</p></div>';
    return {
      title: x.name + ' — ติว NL & Compre',
      html: xHead(grp ? { name: grp.name } : x, esc(grp ? grp.name : x.name), id === 'nl1' ? 'Part 1 = NL1 เก่า + NL2 เก่า (ความรู้ถึงปี 5) — ปี 4 สอบได้ ไม่ผ่านสอบใหม่ปี 5 ได้' : id === 'c1' ? 'จุฬาฯ เท่านั้น (ศิริราชไม่มี) · ใช้ blueprint NL1 เก่า' : id === 'nl2' ? 'Part 2 = NL3 เก่า' : '') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:28px">' + ptab + xActions(x) + '<div data-ann="x:' + esc(id) + '">' + body + '</div></section>'
    };
  }

  /* NL Part 1 — blueprint ใหม่ + วิเคราะห์ */
  function bpNew(x, r) {
    var B = BPD.nl1; if (!B) return '<p class="warn">ไม่พบข้อมูล blueprint</p>';
    var st = bstat('nl1'), T = B.total, P1 = B.parts[0], P2 = B.parts[1];
    var emerg = P2.items[0], sys = P2.items.slice(1), sysN = sys.reduce(function (a, i) { return a + i.n; }, 0);
    var sortN = r.q.get('s') === 'n';
    var seg = function (n, lab, c) { return '<span class="seg" style="flex:' + n + ';background:' + c + '"><b>' + n + '</b><small>' + lab + ' · ' + pct(n, T) + '%</small></span>'; };
    var over = '<div class="sheet bpcard"><div class="bphead"><span class="label">ภาพรวม</span><h2 class="k">' + T + ' ข้อ · ' + esc(B.format) + '</h2>' +
      '<p class="muted">' + esc(B.eff) + ' · ' + esc(B.basis) + '</p></div>' +
      '<div class="bpstack">' + seg(P1.n, 'หมวด 1 ภาวะปกติ/หลักการดูแล', '#7A5C3E') + seg(emerg.n, 'ฉุกเฉิน (กลุ่ม 1)', '#A44A2A') + seg(sysN, 'โรคตามระบบ (กลุ่ม 2+3)', '#355A3A') + '</div>' +
      '<p class="note">' + esc(P2.note) + '</p>' +
      '<p><a class="chip" href="' + esc(B.pdf) + '" target="_blank" rel="noopener">📄 ไฟล์ blueprint ต้นฉบับ (PDF)</a></p></div>';
    var oldH = st ? '<th>ข้อสอบเก่าในคลัง</th>' : '';
    var oldC = function (tag) { if (!st) return ''; var n = tagN(st, tag); return '<td class="num">' + (n ? n : '<span class="muted">0</span>') + '</td>'; };
    var h1 = '<div class="sheet bpcard"><div class="bphead"><span class="label">หมวดที่ 1 · ' + P1.n + ' ข้อ (' + pct(P1.n, T) + '%)</span><h2 class="k">' + esc(P1.t.replace(/^หมวดที่ 1 /, '')) + '</h2><p class="muted">' + esc(P1.en) + '</p></div>' +
      '<div class="tbl bpt"><table><thead><tr><th>หัวข้อ</th><th>ข้อ</th><th>%</th>' + oldH + '</tr></thead><tbody>' + P1.items.map(function (i) {
        return '<tr><td><b class="code">' + i.code + '</b> ' + esc(i.t) + (i.ref ? ' <span class="muted">(รายละเอียดในเกณฑ์ฯ ' + esc(i.ref) + ')</span>' : '') + '</td><td class="num">' + i.n + '</td><td class="num">' + pct(i.n, T) + '</td>' + oldC(i.tag) + '</tr>';
      }).join('') + '</tbody></table></div></div>';
    var grp = '<div class="bpgrps">' + P2.groups.map(function (g, gi) {
      return '<div class="sheet bpg g' + (gi + 1) + '"><span class="label">' + g.n + ' ข้อ · ' + pct(g.n, T) + '%</span><h3 class="k">' + esc(g.t) + '</h3><ul>' + g.want.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>';
    }).join('') + '</div>';
    var TK = P2.tasks, tot = [0, 0, 0, 0, 0];
    TK.rows.forEach(function (rw) { rw.p.forEach(function (v, k) { tot[k] += rw.n * v / 100; }); });
    var tasks = '<div class="sheet bpcard"><div class="bphead"><span class="label">สัดส่วนตามภารกิจของแพทย์ (โดยประมาณ)</span><h2 class="k">ถามอะไรบ้าง</h2></div>' +
      '<div class="tbl bpt"><table><thead><tr><th></th>' + TK.short.map(function (s, k) { return '<th title="' + esc(TK.head[k]) + '">' + esc(s) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      TK.rows.map(function (rw) { return '<tr><td><b class="code">' + rw.code + '</b> ' + esc(rw.t) + ' <span class="muted">(' + rw.n + ')</span></td>' + rw.p.map(function (v) { return '<td class="num">' + (v ? v + '% <span class="muted">≈' + (Math.round(rw.n * v / 10) / 10) + '</span>' : '—') + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr class="sum"><td>รวมหมวด 2 (220 ข้อ)</td>' + tot.map(function (v) { return '<td class="num">≈' + Math.round(v) + ' <span class="muted">(' + pct(v, T) + '% ของ 250)</span></td>'; }).join('') + '</tr></tbody></table></div></div>';
    var list = sys.slice();
    if (sortN) list.sort(function (a, b) { return b.n - a.n || (b.g2 || 0) - (a.g2 || 0); });
    var mx = 14;
    var sysH = '<div class="sheet bpcard"><div class="bphead" style="flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:10px"><div><span class="label">2.2 + 2.3 · ' + (emerg.n + sysN) + ' ข้อ</span><h2 class="k">ฉุกเฉิน + โรคตามระบบ</h2></div>' +
      '<div class="filters"><a class="chip' + (sortN ? '' : ' on') + '" href="#/nl/x/nl">เรียงตาม blueprint</a><a class="chip' + (sortN ? ' on' : '') + '" href="#/nl/x/nl?s=n">เรียงตามจำนวนข้อ</a></div></div>' +
      '<p class="note"><span class="lg g2"></span> กลุ่ม 2 ดูแลเอง <span class="lg g3"></span> กลุ่ม 3 แยกโรค/ส่งต่อ · ตัวเลขขวา = จำนวนข้อ (% ของ 250)' + (st ? ' · 📚 = ข้อสอบเก่าในคลังที่ติดแท็กนี้' : '') + '</p>' +
      '<div class="bprow emerg"><span class="bpn"><b class="code">2.2</b> โรค/ภาวะ/กลุ่มอาการฉุกเฉิน (กลุ่มที่ 1)</span><span class="bpv"><span class="bpwrap" aria-hidden="true"><span class="bpbar e" style="width:100%"><i style="width:100%"></i></span></span><b>' + emerg.n + '</b> <span class="muted">' + pct(emerg.n, T) + '%</span>' + (st ? ' <span class="old">📚 ' + tagN(st, emerg.tag) + '</span>' : '') + '</span></div>' +
      list.map(function (i) {
        return '<div class="bprow"><span class="bpn"><b class="code">' + i.code + '</b> ' + esc(i.t.charAt(0) + i.t.slice(1).toLowerCase()) + '</span><span class="bpv"><span class="bpwrap" aria-hidden="true"><span class="bpbar" style="width:' + Math.round(i.n * 100 / mx) + '%">' +
          '<i class="g2" style="width:' + (i.n ? i.g2 * 100 / i.n : 0) + '%"></i><i class="g3" style="width:' + (i.n ? i.g3 * 100 / i.n : 0) + '%"></i></span></span><b>' + i.n + '</b> <span class="muted nw">' + pct(i.n, T) + '% · ' + i.g2 + '/' + i.g3 + '</span>' +
          (st ? ' <span class="old">📚 ' + tagN(st, i.tag) + '</span>' : '') + '</span></div>';
      }).join('') + '</div>';
    var read = '<div class="sheet bpcard"><div class="bphead"><span class="label">วิเคราะห์จาก blueprint</span><h2 class="k">ออกเยอะ-น้อย และควรอ่านอะไร</h2><p class="muted">ตอนนี้วิเคราะห์จากตัวเลขใน blueprint อย่างเดียว — ข้อสอบเก่าที่ส่งมาจะติดแท็กตามหัวข้อด้านบนและนับให้เองในช่อง 📚</p></div>' +
      '<div class="bpread">' + B.read.map(function (x, i) { return '<div class="rd"><span class="n">' + (i + 1) + '</span><div><h3 class="k">' + esc(x.h) + '</h3><p>' + esc(x.p) + '</p></div></div>'; }).join('') + '</div></div>';
    var src = '';
    if (st && st.n) {
      src = '<div class="sheet bpcard"><div class="bphead"><span class="label">ข้อสอบเก่าในคลัง NL Part 1 · ' + st.n + ' ข้อ</span><h2 class="k">มาจากไหน</h2></div><div class="dests">' +
        Object.keys(st.sets).map(function (k) { return '<div class="dest sheet"><span class="k" style="font-size:20px">' + st.sets[k] + ' ข้อ</span><span class="muted" style="font-size:14px">' + esc(k) + '</span></div>'; }).join('') + '</div></div>';
    }
    return over + read + grp + tasks + sysH + h1 + src +
      '<p class="note">blueprint NL1 เก่า (300 ข้อ) ไม่ใช้กับ NL Part 1 — อยู่ที่ <a href="#/nl/x/c1">Compre 1</a> · ที่มา: ' + esc(B.file) + '</p>';
  }

  /* Compre 1 — blueprint NL1 เก่า + แผนอ่าน (Bank = จุฬาฯ · Fye = ศิริราช) */
  var PLAN_WHO = [['bank', 'Bank', 'MDCU'], ['fye', 'Fye', 'SI']];
  function planStat(subjs) {
    var n = 0, c = [0, 0, 0, 0];
    subjs.forEach(function (s) { (s.topics || []).forEach(function (t) { n++; t.c.forEach(function (v, k) { if (v) c[k]++; }); }); });
    return { n: n, c: c };
  }
  function planBars(cols, ps, big) {
    return '<div class="pbars' + (big ? ' big' : '') + '">' + cols.map(function (h, k) {
      var p = ps.n ? Math.round(ps.c[k] * 100 / ps.n) : 0;
      return '<div class="pb"><span class="pl">' + esc(h) + '</span>' + bar(ps.c[k], ps.n, 'k' + k) + '<span class="pv">' + p + '%<small> ' + ps.c[k] + '/' + ps.n + '</small></span></div>';
    }).join('') + '</div>';
  }
  function c1Page(x, r) {
    var t = r.q.get('t') === 'bp' ? 'bp' : 'plan', who = r.q.get('who') === 'fye' ? 'fye' : 'bank';
    var PL = (window.POY_PLAN && window.POY_PLAN.c1) || {}, D = PL[who];
    var tabs = '<div class="subtabs" role="tablist"><a class="chip' + (t === 'plan' ? ' on' : '') + '" href="#/nl/x/c1?t=plan&who=' + who + '">แผนอ่าน / progress</a><a class="chip' + (t === 'bp' ? ' on' : '') + '" href="#/nl/x/c1?t=bp">Blueprint NL1 เก่า</a></div>';
    var B = PL.bank;
    if (t === 'bp') {
      if (!B) return tabs + '<p class="warn">ไม่พบข้อมูล</p>';
      var nchk = B.bpcols.reduce(function (a, g) { return a + g[1].length; }, 0);
      var head1 = '<tr><th rowspan="2">Code</th><th rowspan="2">Contents</th><th rowspan="2">%</th><th rowspan="2">ข้อ</th><th rowspan="2">Association<br><span style="font-weight:400">AJ\'Bally 2024</span></th>' + B.bpcols.map(function (g) { return '<th colspan="' + g[1].length + '" class="gh">' + esc(g[0]) + '</th>'; }).join('') + '</tr>';
      var head2 = '<tr>' + B.bpcols.map(function (g) { return g[1].map(function (s) { return '<th class="ck">' + esc(s) + '</th>'; }).join(''); }).join('') + '</tr>';
      var rows = B.bp.map(function (rw) {
        var top = /^B\d+$/.test(rw.c);
        return '<tr class="' + (top ? 'top' : '') + '"><td><b class="code">' + esc(rw.c) + '</b></td><td>' + esc(rw.t) + '</td><td class="num">' + esc(rw.pct) + '</td><td class="num">' + esc(rw.amt) + '</td><td>' + esc(rw.assoc) + '</td>' +
          (rw.chk.length ? rw.chk.map(function (v) { return '<td class="ck">' + (v ? '<span class="tick" aria-label="ทำแล้ว">✓</span>' : '') + '</td>'; }).join('') : '<td colspan="' + nchk + '"></td>') + '</tr>';
      }).join('');
      return tabs + '<div class="sheet bpcard"><div class="bphead"><span class="label">NL1 เก่า · 300 ข้อ · ใช้กับ Compre 1</span><h2 class="k">Blueprint NL1 เก่า</h2>' +
        '<p class="muted">จาก Google Sheet "Compre - NL1 Plan" แท็บ Blueprint (ของ Bank) · ✓ = ช่องที่ติ๊กไว้ในชีต · ดึงครั้งเดียว ' + esc(thDate(B.pulled)) + ' (ไม่ live — อัปเดตด้วย //update ggfile)</p></div>' +
        '<div class="tbl bpt old"><table><thead>' + head1 + head2 + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<p class="note">* เนื้อหา B1.1–B1.4 อยู่ในระบบที่เกี่ยวข้อง · B1.6 = 5 ข้อ (medical ethics)</p></div>';
    }
    var wt = '<div class="subtabs" role="tablist" aria-label="ของใคร">' + PLAN_WHO.map(function (w) {
      return '<a class="chip' + (who === w[0] ? ' on' : '') + '" href="#/nl/x/c1?t=plan&who=' + w[0] + '">' + w[1] + ' <span class="src ' + SRC[w[2]][0] + '">' + SRC[w[2]][1] + '</span></a>';
    }).join('') + '</div>';
    if (!D) return tabs + wt + '<div class="empty"><p class="k" style="font-size:20px">ยังไม่มีแผนอ่านของ Fye</p><p class="muted" style="max-width:560px;margin:8px auto 0">Compre 1 มีแค่จุฬาฯ — ศิริราชไม่มีสอบนี้ แท็บนี้จึงว่างไว้ก่อน ใช้กับการสอบอื่นทีหลัง</p></div>';
    var all = [];
    D.years.forEach(function (y) { y.sems.forEach(function (s) { all = all.concat(s.subj); }); });
    var tot = planStat(all);
    var yrs = D.years.map(function (y) {
      var ys = []; y.sems.forEach(function (s) { ys = ys.concat(s.subj); });
      return '<section class="pyear"><div class="pyh"><h2 class="k">' + esc(y.y) + '</h2>' + planBars(D.cols, planStat(ys)) + '</div>' +
        y.sems.map(function (s) {
          return '<div class="psem"><span class="label">ภาค ' + esc(s.s) + '</span><div class="psubj">' + s.subj.map(function (sb) {
            if (!sb.topics) return '<div class="sheet pcard none"><span class="k">' + esc(sb.name) + '</span><span class="muted" style="font-size:13px">ไม่มีรายการในชีต</span></div>';
            var ps = planStat([sb]);
            return '<details class="sheet pcard"><summary><span class="k">' + esc(sb.name) + '</span>' + (sb.bp ? '<span class="pill">' + esc(sb.bp) + '</span>' : '') + '<span class="muted" style="font-size:13px">' + ps.n + ' เรื่อง</span>' + planBars(D.cols, ps) + '</summary>' +
              '<div class="tbl ptl"><table><thead><tr><th>#</th><th>Topics</th>' + D.cols.map(function (c) { return '<th class="ck">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
              sb.topics.map(function (tp) { return '<tr><td class="num">' + esc(tp.n) + '</td><td>' + (tp.t ? esc(tp.t) : '<span class="muted">—</span>') + '</td>' + tp.c.map(function (v) { return '<td class="ck">' + (v ? '<span class="tick">✓</span>' : '') + '</td>'; }).join('') + '</tr>'; }).join('') +
              '</tbody></table></div></details>';
          }).join('') + '</div></div>';
        }).join('') + '</section>';
    }).join('');
    return tabs + wt + '<div class="sheet bpcard"><div class="bphead"><span class="label">Bank · จุฬาฯ · ' + tot.n + ' เรื่อง (slides) ปี 1–3</span><h2 class="k">อ่านไปถึงไหนแล้ว</h2>' +
      '<p class="muted">จาก Google Sheet "Compre - NL1 Plan" (แท็บรายวิชา) · ดึงครั้งเดียว ' + esc(thDate(D.pulled)) + ' — ไม่ live · Study / Tutor / Review #1 / Review #2 = ช่องติ๊กในชีต</p></div>' + planBars(D.cols, tot, true) + '</div>' + yrs;
  }

  /* ---------- flowFix: สรุปแบบหลายคอลัมน์ (.nbx · .sxgrid · .sim · .nxgrid · .nxqgrid) ----------
     กล่องที่มีตาราง หรือกล่องที่ตั้งใจกางเต็มแถว (column-span: all) → ย้ายออกมาเป็นแถวเต็มความกว้างของตัวเอง
     เหตุผล: ตารางในคอลัมน์ ~340px ถูกบีบจนตัดกลางคำ และ Safari (iPad/iPhone) วาด column-span ทับกล่องข้างบนจนเนื้อหาโดนตัด
     แยกเป็นคอนเทนเนอร์พี่น้อง class เดิม (สไตล์ลูกยังใช้ได้) · data-ff กันทำซ้ำ · คอนเทนต์ที่โหลดทีหลังจับด้วย MutationObserver */
  var FF_SEL = '.nbx,.sxgrid,.sim,.nxgrid,.nxqgrid';
  function flowFix(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(FF_SEL).forEach(function (box) {
      if (box.hasAttribute('data-ff') || !box.parentNode) return;
      var kids = [].slice.call(box.children);
      var wide = kids.map(function (k) {
        var cs = window.getComputedStyle(k);
        return !!(k.querySelector('table') || k.tagName === 'TABLE' || cs.columnSpan === 'all');
      });
      if (wide.indexOf(true) < 0) { box.setAttribute('data-ff', '1'); return; }
      var frag = document.createDocumentFragment(), run = null, first = true;
      var mk = function (v) { var c = box.cloneNode(false); if (!first) c.removeAttribute('id'); first = false; c.setAttribute('data-ff', v); frag.appendChild(c); return c; };
      kids.forEach(function (k, i) {
        if (wide[i]) { run = null; mk('w').appendChild(k); }
        else { if (!run) run = mk('1'); run.appendChild(k); }
      });
      [].slice.call(frag.children).forEach(function (c) { if (c.getAttribute('data-ff') === '1' && c.children.length === 1) c.setAttribute('data-ff', 'w'); });
      box.parentNode.replaceChild(frag, box);
    });
  }
  (function () {
    var t = 0, app0 = document.getElementById('app');
    if (!app0 || !window.MutationObserver) return;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { flowFix(app0); }, 60); }).observe(app0, { childList: true, subtree: true });
  })();

  /* ---------- สรุปเนื้อหา ---------- */
  /* แท็ก code B ตาม blueprint (กล่อง <section data-bp="B10.1.1(3) B10.2.6">) → แถบตัวกรองเหนือสรุป */
  function bpCodes(html) {
    var m, re = /data-bp="([^"]+)"/g, n = {};
    while ((m = re.exec(html))) m[1].split(/\s+/).forEach(function (c) { if (c) n[c] = (n[c] || 0) + 1; });
    return n;
  }
  function bpKey(c) { return c.replace(/[()]/g, '.').split('.').filter(Boolean).map(function (x) { return /^\d+$/.test(x) ? ('000' + x).slice(-3) : x; }).join('.'); }
  function bpBar(html) {
    var n = bpCodes(html), ks = Object.keys(n);
    if (!ks.length) return '';
    var top = {};
    ks.forEach(function (c) { var t = (c.match(/^B\d+(\.\d+)?/) || [c])[0]; top[t] = (top[t] || 0) + n[c]; });
    var chip = function (c, lab, cnt, cls) { return '<button type="button" class="chip' + (cls ? ' ' + cls : '') + '" data-bpf="' + esc(c) + '">' + esc(lab) + (cnt ? ' <span class="muted">' + cnt + '</span>' : '') + '</button>'; };
    return '<div class="bptags"><span class="label">แท็ก code B</span>' + chip('', 'ทั้งหมด', 0, 'on') +
      Object.keys(top).sort(function (a, b) { return bpKey(a) < bpKey(b) ? -1 : 1; }).map(function (t) { return chip(t, t, top[t], 'bptop'); }).join('') +
      '<details class="bpmore"><summary>รหัสย่อย</summary>' + ks.sort(function (a, b) { return bpKey(a) < bpKey(b) ? -1 : 1; }).map(function (c) { return chip(c, c, n[c]); }).join('') + '</details></div>';
  }
  function bpBarAfter() {
    var bar = document.querySelector('.bptags');
    if (!bar) return;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-bpf]'); if (!b) return;
      var f = b.getAttribute('data-bpf');
      bar.querySelectorAll('[data-bpf]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.val section[data-bp]').forEach(function (s) {
        var ok = !f || s.getAttribute('data-bp').split(/\s+/).some(function (c) { return c === f || c.indexOf(f + '.') === 0 || c.indexOf(f + '(') === 0; });
        s.style.display = ok ? '' : 'none';
      });
    });
  }

  function nlNotes(r) {
    var notes = NLD.notes || [], id = r.args[1];
    var note = id && notes.filter(function (n) { return n.id === id; })[0];
    if (note) {
      remember({ href: '#/nl/notes/' + encodeURIComponent(note.id), title: note.title, crumb: 'ติว NL & Compre › สรุปเนื้อหา', c: '#4A5560' });
      return {
        title: note.title, html: nlHead('notes', esc(note.title), '') +
          '<section class="wrap" style="padding-bottom:80px"><article class="sheet doc"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' + srcBadges(note.src) +
          (note.exams || []).map(function (k) { return '<span class="pill">' + (KIND[k] || esc(k)) + '</span>'; }).join('') +
          (note.topic ? '<span class="muted" style="font-size:14px">' + esc(note.topic) + '</span>' : '') + '<a class="chip" style="margin-left:auto" href="#/exam?src=' + encodeURIComponent('n:' + note.id) + '">สร้างข้อสอบจากเรื่องนี้</a></div>' +
          bpBar(note.html || '') +
          '<div class="val" data-ann="n:' + esc(note.id) + '">' + (note.html || '') + '</div>' +
          ((note.files && note.files.length) || note.updated ? '<p class="note" style="border-top:1px dashed var(--rule);padding-top:12px">' + (note.files && note.files.length ? 'ไฟล์ต้นทาง: ' + esc(note.files.join(', ')) : '') + (note.updated ? ' · อัปเดต ' + esc(note.updated) : '') + '</p>' : '') +
          '</article><p style="margin-top:20px"><a class="btn ghost" href="#/nl/notes">กลับไปสรุปทั้งหมด</a></p></section>',
        after: bpBarAfter
      };
    }
    var fx = r.q.get('x') || '', fs = r.q.get('s') || '';
    var chip = function (k, v, lab, cur) { return '<a class="chip' + (cur === v ? ' on' : '') + '" href="#/nl/notes?' + (k === 'x' ? 'x=' + v + (fs ? '&s=' + fs : '') : (fx ? 'x=' + fx + '&' : '') + 's=' + v) + '">' + lab + '</a>'; };
    var list = notes.filter(function (n) { return (!fx || (n.exams || []).indexOf(fx) >= 0) && (!fs || (n.src || []).indexOf(fs) >= 0); });
    var groups = {}, order = [];
    list.forEach(function (n) { var g = n.topic || 'อื่น ๆ'; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(n); });
    var body = !notes.length
      ? '<div class="empty"><p class="k" style="font-size:22px">ยังไม่มีสรุป</p><p class="muted" style="max-width:560px;margin:8px auto 0">ส่งเลคเชอร์ สรุป resource หรือข้อสอบเก่ามาในแชทกับ Claude พร้อมบอกว่ามาจากจุฬาฯ หรือศิริราช แล้วสรุปจะขึ้นที่นี่ ทุกเรื่องกำกับที่มา <span class="src mdcu">จุฬาฯ</span> <span class="src si">ศิริราช</span></p></div>'
      : !list.length ? '<div class="empty"><p class="muted">ไม่มีสรุปที่ตรงกับตัวกรอง</p></div>'
        : order.map(function (g) {
          return '<div class="grp-h label">' + esc(g) + '</div>' + groups[g].map(function (n) {
            return '<a class="row" href="#/nl/notes/' + encodeURIComponent(n.id) + '"><span class="k" style="flex:1;min-width:0;font-size:18px;font-weight:500">' + esc(n.title) + '</span><span style="display:inline-flex;gap:6px;flex-wrap:wrap">' + srcBadges(n.src) + '</span></a>';
          }).join('');
        }).join('');
    return {
      title: 'สรุปเนื้อหา — ติว NL & Compre', html: nlHead('notes', 'สรุปเนื้อหา', 'เนื้อหาจากทั้งจุฬาฯ และศิริราช ไม่มีฝั่งไหนเป็นหลัก — Compre ใช้เนื้อหาเดียวกับ NL') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:20px">' +
        (notes.length ? '<div class="filters"><span class="label">การสอบ</span>' + chip('x', '', 'ทั้งหมด', fx) + chip('x', 'nl', 'NL', fx) + chip('x', 'compre', 'Compre', fx) +
          '<span class="label" style="margin-left:12px">ที่มา</span>' + chip('s', '', 'ทั้งหมด', fs) + chip('s', 'MDCU', 'จุฬาฯ', fs) + chip('s', 'SI', 'ศิริราช', fs) + '</div>' : '') +
        '<div>' + body + '</div></section>'
    };
  }

  /* ---------- บอร์ดประกาศ (Firestore — ทุกคนอ่านได้ · เข้าสู่ระบบแล้วโพสต์ได้ · แก้ได้ทุกประกาศ (เก็บประวัติทุกครั้ง) · ลบได้เฉพาะของตัวเอง) ----------
     แท็ก: เรื่อง (tag: nl / compre / both) + สถาบัน (inst: ['MDCU','SI'] — ว่าง = ไม่ระบุ) · ตัวกรองทุกแท็ก
     ประกาศตั้งต้น (POY_NL.board) ขึ้นเสมอจนกว่าจะมีคนแก้ — แก้ครั้งแรกจะสร้างเอกสาร id เดียวกันใน Firestore (ประวัติเก็บฉบับตั้งต้นไว้ด้วย) */
  var BTAG = { nl: 'NL', compre: 'Compre', both: 'NL + Compre' };
  var BINST = { MDCU: 'จุฬาฯ', SI: 'ศิริราช' };
  var BOARD = { list: null, err: '', f: '', fi: '', editing: null, dirty: false, hist: {} };
  function boardCol() { return FB.fs.collection(FB.db, (C.nl && C.nl.board) || 'poymor_board'); }
  function seeds() { return (NLD.board || []).map(function (s) { var o = {}; for (var k in s) o[k] = s[k]; o.seed = true; return o; }); }
  function seedOf(id) { return (NLD.board || []).filter(function (s) { return s.id === id; })[0]; }
  function pubName(u) {
    if (!u) return '';
    if (u.displayName) return u.displayName;
    var dom = C.userDomain || '', e = u.email || '';
    return dom && e.slice(-dom.length) === dom ? e.slice(0, -dom.length) : (e.split('@')[0] || '');
  }
  function linkify(t) {
    return esc(t).replace(/https?:\/\/[^\s<]+/g, function (u) {
      var tail = (u.match(/[).,;:!?]+$/) || [''])[0]; u = u.slice(0, u.length - tail.length);
      return '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>' + tail;
    });
  }
  function boardText(v) {
    var out = '', ul = false;
    String(v || '').split(/\r?\n/).forEach(function (l) {
      l = l.trim(); if (!l) { if (ul) { out += '</ul>'; ul = false; } return; }
      var m = l.match(/^[-•*·]\s+(.*)$/);
      if (m) { if (!ul) { out += '<ul>'; ul = true; } out += '<li>' + linkify(m[1]) + '</li>'; }
      else { if (ul) { out += '</ul>'; ul = false; } out += '<p>' + linkify(l) + '</p>'; }
    });
    return out + (ul ? '</ul>' : '');
  }
  function pDate(x) { return x && x.toDate ? x.toDate() : x ? new Date(x) : null; }
  function boardErr(e) {
    return e && e.code === 'permission-denied' ? 'Firestore ยังไม่อนุญาต — ต้องวาง rules ของ poymor_board ชุดใหม่ (อยู่ใน README ของ repo)' : errMsg(e);
  }
  function tagRadios(name, cur) {
    return Object.keys(BTAG).map(function (k) { return '<label class="opt"><input type="radio" name="' + name + '" value="' + k + '"' + (cur === k ? ' checked' : '') + '><span>' + BTAG[k] + '</span></label>'; }).join('');
  }
  function instChecks(name, cur) {
    cur = cur || [];
    return Object.keys(BINST).map(function (k) { return '<label class="opt"><input type="checkbox" name="' + name + '" value="' + k + '"' + (cur.indexOf(k) >= 0 ? ' checked' : '') + '><span>' + BINST[k] + '</span></label>'; }).join('');
  }
  function readInst(root, name) { return Array.prototype.map.call(root.querySelectorAll('input[name="' + name + '"]:checked'), function (i) { return i.value; }); }
  /* รวมของ Firestore กับประกาศตั้งต้น (ตั้งต้นที่ยังไม่มีใครแก้ = ใช้ของในโค้ด) — ปักหมุดตั้งต้นไว้บนสุด */
  function boardAll() {
    var L = (BOARD.list || []).slice(), ids = {};
    L.forEach(function (p) { ids[p.id] = 1; var s = seedOf(p.id); if (s) { p.pin = s.pin; p.att = s.att; } });
    seeds().forEach(function (s) { if (!ids[s.id]) L.push(s); });
    return L.sort(function (a, b) { return (b.pin || 0) - (a.pin || 0) || ((pDate(b.at) || 0) - (pDate(a.at) || 0)); });
  }
  function bMatch(p, f, fi) { return (!f || p.tag === f || p.tag === 'both') && (!fi || (p.inst || []).indexOf(fi) >= 0); }
  function boardFilters() {
    var L = boardAll();
    var n = function (f, fi) { return L.filter(function (p) { return bMatch(p, f, fi); }).length; };
    var one = function (key, cur, x, cnt) { return '<button class="chip' + (cur === x[0] ? ' on' : '') + '" type="button" data-' + key + '="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + ' <span style="opacity:.7">' + cnt + '</span></button>'; };
    return '<span class="label">เรื่อง</span>' + [['', 'ทั้งหมด'], ['nl', 'NL'], ['compre', 'Compre']].map(function (x) { return one('bf', BOARD.f, x, n(x[0], BOARD.fi)); }).join('') +
      '<span class="label" style="margin-left:10px">สถาบัน</span>' + [['', 'ทั้งหมด'], ['MDCU', 'จุฬาฯ'], ['SI', 'ศิริราช']].map(function (x) { return one('bi', BOARD.fi, x, n(BOARD.f, x[0])); }).join('');
  }
  function attHTML(att) {
    return (att || []).map(function (a) {
      return a.img ? '<figure class="batt"><a href="' + esc(a.img) + '" target="_blank" rel="noopener"><img src="' + esc(a.img) + '" alt="' + esc(a.label) + '" loading="lazy"></a><figcaption class="note">' + esc(a.label) + '</figcaption></figure>'
        : '<a class="chip batt-f" href="' + esc(a.href) + '" target="_blank" rel="noopener">📄 ' + esc(a.label) + '</a>';
    }).join('');
  }
  function noteHTML(p, i) {
    var mine = FB && FB.user && FB.user.uid === p.uid && !p.seed, at = pDate(p.at), ed = pDate(p.ed), can = !!(FB && FB.user);
    var rot = [-.8, .6, -.4, .9, -.6, .3][i % 6];
    return '<article class="sheet bnote' + (p.pin ? ' pinned' : '') + '" data-id="' + esc(p.id) + '" style="transform:rotate(' + rot + 'deg)">' +
      '<svg class="pin" width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><circle cx="11" cy="9" r="7" fill="' + (p.tag === 'compre' ? '#A44A2A' : p.tag === 'nl' ? '#355A3A' : '#C9952E') + '"/><circle cx="9" cy="7" r="2" fill="#fff" opacity=".45"/><path d="M11 16v10" stroke="#5A6258" stroke-width="1.4" stroke-linecap="round"/></svg>' +
      '<div class="btags"><span class="btag ' + esc(p.tag) + '">' + (BTAG[p.tag] || '') + '</span>' + (p.inst || []).map(function (k) { return BINST[k] ? '<span class="src ' + SRC[k][0] + '">' + BINST[k] + '</span>' : ''; }).join('') + (p.pin ? '<span class="btag pinl">📌 ปักหมุด</span>' : '') + '</div>' +
      '<h3>' + esc(p.title) + '</h3>' + (p.body ? '<div class="val" data-ann="b:' + esc(p.id) + '" data-ann-mode="note">' + boardText(p.body) + '</div>' : '') + attHTML(p.att) +
      '<div class="bfoot"><span class="muted">' + esc(p.name || 'ไม่ระบุชื่อ') + (at ? ' · ' + esc(fmtTime(at)) : '') + (ed ? ' · แก้ล่าสุด' + (p.edName ? ' โดย ' + esc(p.edName) : '') + ' ' + esc(fmtTime(ed)) : '') + '</span>' +
      '<span style="display:inline-flex;gap:6px;flex-wrap:wrap">' + (can ? '<button class="chip" type="button" data-be="' + esc(p.id) + '">แก้ไข</button>' : '') +
      (ed && !p.seed ? '<button class="chip" type="button" data-bh="' + esc(p.id) + '">ประวัติ</button>' : '') +
      (mine ? '<button class="chip" type="button" data-bd="' + esc(p.id) + '">ลบ</button>' : '') + '</span></div>' +
      '<div class="bhist" data-hist="' + esc(p.id) + '" hidden></div></article>';
  }
  function boardListHTML() {
    var f = BOARD.f, fi = BOARD.fi, list = boardAll().filter(function (p) { return bMatch(p, f, fi); });
    var top = BOARD.err ? '<p class="warn">' + esc(BOARD.err) + '</p>' : !BOARD.list && fbOn() && !fbFail ? '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังโหลดประกาศ…</p>' : '';
    if (!list.length) return top + '<div class="empty"><p class="k" style="font-size:20px">ไม่มีประกาศที่ตรงกับตัวกรอง</p><p class="muted">ประกาศใหม่แปะได้จากกล่องด้านบน</p></div>';
    return top + '<div class="bnotes">' + list.map(noteHTML).join('') + '</div>';
  }
  function paintBoard() {
    if (BOARD.editing) { BOARD.dirty = true; return; }
    var a = document.getElementById('bList'), b = document.getElementById('bFil');
    if (a) { a.innerHTML = boardListHTML(); annMountAll(a); }
    if (b) b.innerHTML = boardFilters();
  }
  function bDraft(v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem('poy-bdraft') || '{}'); sessionStorage.setItem('poy-bdraft', JSON.stringify(v)); } catch (e) { return {}; } }
  function histHTML(id, items) {
    if (!items) return '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังโหลดประวัติ…</p>';
    if (!items.length) return '<p class="muted">ยังไม่มีประวัติการแก้ไข</p>';
    return '<span class="label">ฉบับก่อนหน้า (ใหม่ → เก่า) · กด "ใช้ฉบับนี้" เพื่อย้อนกลับ</span>' + items.map(function (h, k) {
      var at = pDate(h.at);
      return '<div class="hitem"><div class="muted" style="font-size:13px">' + esc(h.name || '') + (at ? ' · ' + esc(fmtTime(at)) : '') + ' · ' + (BTAG[h.tag] || '') + ((h.inst || []).length ? ' · ' + h.inst.map(function (x) { return BINST[x]; }).join(', ') : '') + '</div>' +
        '<b>' + esc(h.title) + '</b><div class="val" style="font-size:14px">' + boardText(h.body) + '</div>' +
        (FB && FB.user ? '<button class="chip" type="button" data-hr="' + esc(id) + '" data-hk="' + k + '">ใช้ฉบับนี้</button>' : '') + '</div>';
    }).join('');
  }
  /* แก้ไข = เก็บฉบับเดิมเข้า hist ก่อน แล้วค่อยเขียนฉบับใหม่ (ประกาศตั้งต้นที่ยังไม่อยู่ใน Firestore → สร้างเอกสาร id เดิม) */
  function boardSave(p, v) {
    var fs = FB.fs, ref = fs.doc(boardCol(), p.id), me = pubName(FB.user) || LS.get('bname', '') || 'ไม่ระบุชื่อ';
    var old = { tag: p.tag, inst: p.inst || [], title: p.title || '', body: p.body || '', by: FB.user.uid, name: (p.edName || p.name || '').slice(0, 40), at: fs.serverTimestamp() };
    var upd = { tag: v.tag, inst: v.inst, title: v.title.slice(0, 120), body: v.body.slice(0, 4000), ed: fs.serverTimestamp(), edBy: FB.user.uid, edName: me.slice(0, 40) };
    var first = p.seed ? fs.setDoc(ref, { uid: FB.user.uid, name: (p.name || '').slice(0, 40), tag: p.tag, inst: p.inst || [], title: p.title.slice(0, 120), body: (p.body || '').slice(0, 4000), at: fs.serverTimestamp() }) : Promise.resolve();
    return first.then(function () { return fs.addDoc(fs.collection(ref, 'hist'), old); }).then(function () { return fs.updateDoc(ref, upd); }).then(function () { delete BOARD.hist[p.id]; });
  }
  function nlBoard(r) {
    BOARD.f = r.q.get('f') || ''; if (!BTAG[BOARD.f] || BOARD.f === 'both') BOARD.f = '';
    BOARD.fi = r.q.get('i') || ''; if (!BINST[BOARD.fi]) BOARD.fi = '';
    BOARD.editing = null; BOARD.dirty = false;
    var form;
    if (!fbOn() || fbFail) form = '<div class="sheet bform"><p class="muted">' + (fbOn() ? 'เชื่อมต่อระบบบัญชีไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรชหน้า' : 'ยังไม่ได้ตั้งค่า Firebase') + '</p></div>';
    else if (!FB) form = '<div class="sheet bform"><p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเชื่อมต่อ…</p></div>';
    else if (!FB.user) form = '<div class="sheet bform"><span class="k" style="font-size:20px">อยากแปะหรือแก้ประกาศ?</span><p class="muted">ทุกคนอ่านบอร์ดได้ — เข้าสู่ระบบก่อนถึงจะแปะประกาศใหม่หรือแก้ประกาศไหนก็ได้ (บัญชีเดียวกับคลังข้อสอบเก่า)</p><a class="btn" href="#/account" style="align-self:flex-start">เข้าสู่ระบบ</a></div>';
    else {
      var d = bDraft(), nm = LS.get('bname', '') || pubName(FB.user);
      form = '<form class="sheet bform" id="bForm" autocomplete="off"><span class="k" style="font-size:20px">แปะประกาศใหม่</span>' +
        '<fieldset><legend class="label" style="margin-bottom:8px">เรื่องของ</legend><div class="types">' + tagRadios('btag', d.tag || 'nl') + '</div></fieldset>' +
        '<fieldset><legend class="label" style="margin-bottom:8px">สถาบัน (เลือกได้ทั้งสอง)</legend><div class="types">' + instChecks('binst', d.inst || []) + '</div></fieldset>' +
        '<label class="sr" for="bTitle">หัวข้อ</label><input class="field" id="bTitle" maxlength="120" placeholder="หัวข้อประกาศ" value="' + esc(d.title || '') + '">' +
        '<label class="sr" for="bBody">รายละเอียด</label><textarea class="field" id="bBody" maxlength="4000" rows="5" placeholder="รายละเอียด — ขึ้นบรรทัดด้วย &quot;- &quot; เป็น bullet · ใส่ลิงก์ได้">' + esc(d.body || '') + '</textarea>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><label class="sr" for="bName">ชื่อที่แสดง</label><input class="field" id="bName" maxlength="40" placeholder="ชื่อที่แสดง" value="' + esc(nm) + '" style="flex:1 1 200px;width:auto">' +
        '<button class="btn" type="submit" id="bPost">แปะประกาศ</button></div><p class="warn" id="bErr" hidden></p></form>';
    }
    return {
      title: 'บอร์ดประกาศ — ติว NL & Compre', html: nlHead('board', 'บอร์ดประกาศ', 'ประกาศเรื่อง NL และ Compre แยกตามเรื่องและสถาบัน — ใครเข้าสู่ระบบแล้วแก้ประกาศไหนก็ได้ ทุกการแก้เก็บประวัติไว้ย้อนกลับได้') +
        '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:28px">' + form +
        '<div style="display:flex;flex-direction:column;gap:18px"><div class="filters" id="bFil" role="group" aria-label="ตัวกรอง">' + boardFilters() + '</div><div id="bList" aria-live="polite">' + boardListHTML() + '</div></div></section>',
      after: function () {
        var el = function (id) { return document.getElementById(id); };
        if (FB) {
          BOARD.err = '';
          var q = FB.fs.query(boardCol(), FB.fs.orderBy('at', 'desc'), FB.fs.limit(300));
          var un = FB.fs.onSnapshot(q, function (snap) {
            BOARD.list = snap.docs.map(function (dc) { var v = dc.data({ serverTimestamps: 'estimate' }); v.id = dc.id; return v; });
            BOARD.err = ''; paintBoard();
          }, function (e) { console.warn(e); BOARD.list = BOARD.list || []; BOARD.err = boardErr(e); paintBoard(); });
          pageCleanup = function () { un(); BOARD.editing = null; };
        }
        var f = el('bForm');
        if (f) {
          var save = function () { var c = f.querySelector('input[name=btag]:checked'); bDraft({ tag: c ? c.value : 'nl', inst: readInst(f, 'binst'), title: el('bTitle').value, body: el('bBody').value }); };
          f.addEventListener('input', save); f.addEventListener('change', save);
          el('bName').addEventListener('change', function () { LS.set('bname', this.value.trim()); });
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            var c = f.querySelector('input[name=btag]:checked'), title = el('bTitle').value.trim(), body = el('bBody').value.trim(), name = el('bName').value.trim() || pubName(FB.user) || 'ไม่ระบุชื่อ';
            var er = el('bErr'); er.hidden = true;
            if (!title) { er.textContent = 'ใส่หัวข้อก่อน'; er.hidden = false; el('bTitle').focus(); return; }
            var btn = el('bPost'); btn.disabled = true;
            FB.fs.addDoc(boardCol(), { uid: FB.user.uid, name: name.slice(0, 40), tag: c ? c.value : 'nl', inst: readInst(f, 'binst'), title: title.slice(0, 120), body: body.slice(0, 4000), at: FB.fs.serverTimestamp() })
              .then(function () { bDraft({}); el('bTitle').value = ''; el('bBody').value = ''; toast('แปะประกาศแล้ว'); })
              .catch(function (x) { er.textContent = boardErr(x); er.hidden = false; })
              .then(function () { btn.disabled = false; });
          });
        }
        el('bFil').addEventListener('click', function (e) {
          var b = e.target.closest('[data-bf],[data-bi]'); if (!b) return;
          if (b.hasAttribute('data-bf')) BOARD.f = b.getAttribute('data-bf'); else BOARD.fi = b.getAttribute('data-bi');
          setQuery(route(), { f: BOARD.f, i: BOARD.fi }); paintBoard();
        });
        el('bList').addEventListener('click', function (e) {
          var del = e.target.closest('[data-bd]'), edt = e.target.closest('[data-be]'), hb = e.target.closest('[data-bh]'), hr = e.target.closest('[data-hr]');
          var find = function (id) { return boardAll().filter(function (x) { return x.id === id; })[0]; };
          if (del) {
            if (!confirm('ลบประกาศนี้?')) return;
            FB.fs.deleteDoc(FB.fs.doc(boardCol(), del.getAttribute('data-bd'))).then(function () { toast('ลบแล้ว'); }).catch(function (x) { toast(boardErr(x)); });
          } else if (hb) {
            var id0 = hb.getAttribute('data-bh'), box = el('bList').querySelector('[data-hist="' + id0 + '"]');
            if (!box) return;
            if (!box.hidden) { box.hidden = true; return; }
            box.hidden = false; box.innerHTML = histHTML(id0, BOARD.hist[id0]);
            if (!BOARD.hist[id0]) FB.fs.getDocs(FB.fs.query(FB.fs.collection(FB.fs.doc(boardCol(), id0), 'hist'), FB.fs.orderBy('at', 'desc'), FB.fs.limit(50))).then(function (s) {
              BOARD.hist[id0] = s.docs.map(function (dc) { return dc.data({ serverTimestamps: 'estimate' }); }); box.innerHTML = histHTML(id0, BOARD.hist[id0]);
            }).catch(function (x) { box.innerHTML = '<p class="warn">' + esc(boardErr(x)) + '</p>'; });
          } else if (hr) {
            var p0 = find(hr.getAttribute('data-hr')), h = (BOARD.hist[hr.getAttribute('data-hr')] || [])[+hr.getAttribute('data-hk')];
            if (!p0 || !h || !confirm('ย้อนประกาศนี้กลับเป็นฉบับที่เลือก? (ฉบับปัจจุบันจะเก็บในประวัติ)')) return;
            boardSave(p0, { tag: h.tag, inst: h.inst || [], title: h.title, body: h.body || '' }).then(function () { toast('ย้อนกลับแล้ว'); }).catch(function (x) { toast(boardErr(x)); });
          } else if (edt) {
            var id = edt.getAttribute('data-be'), p = find(id), art = edt.closest('.bnote');
            if (!p || !art) return;
            BOARD.editing = id; art.style.transform = 'none';
            art.innerHTML = '<form class="bform" data-ef style="padding:0;border:0;background:none"><span class="k" style="font-size:18px">แก้ไขประกาศ</span><div class="types">' + tagRadios('etag-' + id, p.tag) + '</div><div class="types">' + instChecks('einst-' + id, p.inst) + '</div>' +
              '<input class="field" data-ek="title" maxlength="120" value="' + esc(p.title) + '" aria-label="หัวข้อ"><textarea class="field" data-ek="body" maxlength="4000" rows="8" aria-label="รายละเอียด">' + esc(p.body || '') + '</textarea>' +
              '<p class="note">ฉบับเดิมจะเก็บในประวัติ ย้อนกลับได้</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit">บันทึก</button><button class="btn ghost" type="button" data-ec>ยกเลิก</button></div></form>';
            var ef = art.querySelector('form'); ef.querySelector('[data-ek=title]').focus();
            var done = function () { BOARD.editing = null; if (BOARD.dirty) BOARD.dirty = false; paintBoard(); };
            ef.querySelector('[data-ec]').addEventListener('click', done);
            ef.addEventListener('submit', function (ev) {
              ev.preventDefault();
              var t = ef.querySelector('[data-ek=title]').value.trim(), bd = ef.querySelector('[data-ek=body]').value.trim(), c = ef.querySelector('input[type=radio]:checked');
              if (!t) { ef.querySelector('[data-ek=title]').focus(); return; }
              boardSave(p, { tag: c ? c.value : p.tag, inst: readInst(ef, 'einst-' + id), title: t, body: bd })
                .then(function () { toast('บันทึกแล้ว'); done(); }).catch(function (x) { toast(boardErr(x)); });
            });
          }
        });
      }
    };
  }

  /* =========================================================
     Random Topic Summary
     #/topics · #/topics/<id>[/sum[/<หน้า>]] · #/topics/<id>/practice?m=ai|test|flash
     ========================================================= */
  var TOPICS = window.POY_TOPICS || [];
  /* เมนูซ้าย: หัวข้อของ Random Topic Summary ดึงจาก data/topics.js (เพิ่มหัวข้อแล้วขึ้นเอง) */
  (function () {
    var box = document.getElementById('dsub-topics');
    if (box) box.innerHTML = TOPICS.map(function (t) { return '<a href="#/topics/' + esc(t.id) + '" data-r="topics/' + esc(t.id) + '">' + esc(t.title) + '</a>'; }).join('');
  })();
  var TD = {};               /* id → { data, st, ...L (กำลังโหลด), ...E (ผิดพลาด) } */
  var PAGE_R = 1191.12 / 841.92, IMG_W = 2813;
  function topicById(id) { return TOPICS.filter(function (t) { return t.id === id; })[0]; }
  function p2(n) { return ('0' + n).slice(-2); }
  function tImg(t, n) { return t.dir + 'p' + p2(n) + '.webp?v=' + (t.v || 1); }
  function tLoad(t, what) {
    var s = TD[t.id] || (TD[t.id] = {});
    if (s[what] || s[what + 'L'] || s[what + 'E']) return s[what] || null;
    s[what + 'L'] = true;
    fetch(t.dir + (what === 'data' ? 'data.json' : 'selftest.json') + '?v=' + (t.v || 1)).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    }).then(function (j) { s[what] = j; }).catch(function (e) { s[what + 'E'] = e.message || String(e); }).then(function () {
      s[what + 'L'] = false;
      var r = route(); if (r.name === 'topics' && r.args[0] === t.id) render(true);
    });
    return null;
  }
  /* หน่วยเนื้อหา = กล่องในหน้า (หรือทั้งคอลัมน์ ถ้าคอลัมน์นั้นไม่มีกล่องย่อย) */
  function tUnits(d) {
    var out = [];
    d.pages.forEach(function (p) {
      p.cols.forEach(function (c, ci) {
        if (c.boxes.length) c.boxes.forEach(function (b, bi) { out.push({ key: p.n + '-' + ci + '-' + bi, p: p.n, pt: p.t, head: c.h, hc: c.c, title: b.t || c.h || ('คอลัมน์ ' + (ci + 1)), text: b.x, bb: b.bb, sz: b.sz, cells: b.cells, chk: b.chk, links: b.links }); });
        else out.push({ key: p.n + '-' + ci, p: p.n, pt: p.t, head: c.h, hc: c.c, title: c.h || ('คอลัมน์ ' + (ci + 1)), text: c.x || '', bb: c.bb });
      });
    });
    return out;
  }
  function tUnitsCached(t, d) { var s = TD[t.id]; if (!s.units) s.units = tUnits(d); return s.units; }
  function uLink(t, u) { return '#/topics/' + t.id + '/sum/' + u.p + '?to=u' + u.key; }
  function groupOf(d, n) { return d.groups.filter(function (g) { return g.pages.indexOf(n) >= 0; })[0]; }
  /* ขนาดภาพหน้า (px) — หน้าไหนไม่ระบุ img ใช้ A4 แนวนอน 2813 px */
  function pageWH(t, n) {
    var s = TD[t.id], p = s && s.data && s.data.pages[n - 1];
    return p && p.img ? p.img : [IMG_W, Math.round(IMG_W / PAGE_R)];
  }
  /* ภาพตัดเฉพาะกล่อง (ไฟล์ภาพแยกของแต่ละกล่อง) */
  function cropHTML(t, u) {
    if (u.cells) return rowHTML(t, u);
    var wh = pageWH(t, u.p), bb = u.bb, w = u.sz ? u.sz[0] : Math.round(bb[2] * wh[0]), h = u.sz ? u.sz[1] : Math.round(bb[3] * wh[1]);
    return '<figure class="crop" id="u' + u.key + '"><button type="button" class="cimg" data-zoom="' + u.p + '" data-bb="' + bb.join(',') + '" style="max-width:' + Math.round(w * 1.15) + 'px;min-width:' + Math.round(w * 0.6) + 'px" aria-label="ขยายภาพ: ' + esc(u.title) + '">' +
      '<img src="' + t.dir + 'c/' + u.key + '.webp?v=' + (t.v || 1) + '" width="' + w + '" height="' + h + '" alt="" loading="lazy" decoding="async"></button>' + cropExtra(u) + '</figure>';
  }
  /* ใต้กล่อง: ผลตรวจข้อมูล (ภาพต้นฉบับไม่ถูกแก้) + ลิงก์จาก QR ในไฟล์ */
  function cropExtra(u) {
    var h = (u.chk || []).map(function (c) {
      return '<div class="cchk ' + (c.lv === 'fix' ? 'fix' : 'note') + '"><span class="cchk-l">' + (c.lv === 'fix' ? 'ตรวจแล้ว · ควรแก้' : 'ตรวจแล้ว · หมายเหตุ') + '</span>' + esc(c.tx) +
        (c.src && c.src.length ? ' <span class="cchk-s">' + c.src.map(function (x) { return '<a href="' + esc(x.u) + '" target="_blank" rel="noopener">' + esc(x.t) + '</a>'; }).join(' · ') + '</span>' : '') + '</div>';
    }).join('');
    if (u.links && u.links.length) h += '<div class="clinks">' + u.links.map(function (x) { return '<a class="chip" href="' + esc(x.u) + '" target="_blank" rel="noopener">' + esc(x.t) + ' ↗</a>'; }).join('') + '</div>';
    return h;
  }
  /* แถวของตาราง: ช่องแรก (ชื่อ) เป็นหัวการ์ด ช่องที่เหลือเรียงเป็นกล่องพร้อมชื่อคอลัมน์ — ทุกช่องเป็นภาพตัดจากต้นฉบับ */
  function rowHTML(t, u) {
    var wh = pageWH(t, u.p), p = TD[t.id].data.pages[u.p - 1], heads = p.heads || [], hcol = p.hcol || [];
    function cimg(k, cls) {
      var bb = u.cells[k], w = Math.round(bb[2] * wh[0]) + 5, h = Math.round(bb[3] * wh[1]) + 5;
      return '<button type="button" class="cimg ' + (cls || '') + '" data-zoom="' + u.p + '" data-bb="' + bb.join(',') + '" aria-label="ขยายภาพ: ' + esc(u.title + (k ? ' · ' + (heads[k] || '') : '')) + '">' +
        '<img src="' + t.dir + 'c/' + u.key + '-' + k + '.webp?v=' + (t.v || 1) + '" width="' + w + '" height="' + h + '" alt="" loading="lazy" decoding="async"></button>';
    }
    var cells = '';
    for (var k = 1; k < u.cells.length; k++) {
      cells += '<div class="rcell' + (u.cells[k][2] * wh[0] > 420 ? ' wide' : '') + '"><span class="rlab" style="color:' + (hcol[k] || 'var(--muted)') + '">' + esc(heads[k] || '') + '</span>' + cimg(k) + '</div>';
    }
    return '<figure class="crop rcard" id="u' + u.key + '"' + (u.hc ? ' style="border-left-color:' + u.hc + '"' : '') + '><div class="rhead">' + cimg(0, 'rname') +
      '<button type="button" class="chip" data-zoom="' + u.p + '" data-bb="' + u.bb.join(',') + '">ดูทั้งแถวในหน้า</button></div><div class="rcells">' + cells + '</div></figure>';
  }
  /* ดูภาพเต็ม ซูมได้ */
  function openZoom(t, n, bb) {
    var back = document.activeElement, o = document.createElement('div');
    o.className = 'zoom'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'ภาพหน้า ' + n);
    o.innerHTML = '<div class="zbar"><span class="k">หน้า ' + n + ' / ' + t.pages + '</span><span style="flex:1"></span>' +
      '<button class="chip" type="button" data-z="-" aria-label="ย่อ">−</button><button class="chip" type="button" data-z="+" aria-label="ขยาย">+</button><button class="chip" type="button" data-z="x">ปิด</button></div>' +
      '<div class="zsc"><img src="' + tImg(t, n) + '" alt="หน้า ' + n + ' ของสรุป ' + esc(t.title) + '"></div>';
    document.body.appendChild(o); document.body.classList.add('zopen');
    var sc = o.querySelector('.zsc'), img = o.querySelector('img');
    var wh = pageWH(t, n), IW = wh[0], R = wh[0] / wh[1];
    var w = Math.round(Math.min(IW, Math.max(Math.min(1900, IW), window.innerWidth * 1.6)));
    function setW(nw) {
      var cx = (sc.scrollLeft + sc.clientWidth / 2) / w, cy = (sc.scrollTop + sc.clientHeight / 2) / (w / R);
      w = Math.round(Math.max(sc.clientWidth, Math.min(IW * 2.2, nw))); img.style.width = w + 'px'; img.style.height = Math.round(w / R) + 'px';
      sc.scrollLeft = cx * w - sc.clientWidth / 2; sc.scrollTop = cy * (w / R) - sc.clientHeight / 2;
    }
    img.style.width = w + 'px'; img.style.height = Math.round(w / R) + 'px';
    if (bb) { sc.scrollLeft = bb[0] * w - 12; sc.scrollTop = bb[1] * (w / R) - 12; }
    function close() { o.remove(); document.body.classList.remove('zopen'); document.removeEventListener('keydown', key); if (back && back.focus) back.focus(); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    o.querySelector('.zbar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-z]'); if (!b) return;
      var z = b.getAttribute('data-z'); if (z === 'x') close(); else setW(w * (z === '+' ? 1.3 : 1 / 1.3));
    });
    o.querySelector('[data-z="x"]').focus();
  }
  function bindZoom(t, root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-zoom]'); if (!b) return;
      var bb = (b.getAttribute('data-bb') || '').split(',').map(Number);
      openZoom(t, +b.getAttribute('data-zoom'), bb.length === 4 ? bb : null);
    });
  }

  function topicHead(t, cur, extra) {
    var tabs = [['sum', 'สรุป'], ['practice', 'ฝึก']].map(function (x) {
      return '<a class="chip' + (x[0] === cur ? ' on" aria-current="page' : '') + '" href="#/topics/' + t.id + '/' + x[0] + '">' + x[1] + '</a>';
    }).join('');
    return '<section class="wrap phead" style="padding-bottom:20px"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<nav aria-label="ตำแหน่ง" style="font-size:15px"><a href="#/topics">Random Topic Summary</a><span class="muted"> › </span><span>' + esc(t.title) + '</span></nav>' +
      '<h1 style="font-size:clamp(38px,5vw,64px)">' + esc(t.title) + '</h1>' +
      '<p class="lede">' + esc(t.th) + ' · <span class="muted">' + esc(t.source) + '</span></p>' +
      '<div class="subtabs" aria-label="ส่วนของหัวข้อ">' + tabs + (extra || '') + '</div></div></section>';
  }
  function loadingHTML(s, what) {
    return s && s[what + 'E'] ? '<p class="warn">โหลดข้อมูลไม่สำเร็จ: ' + esc(s[what + 'E']) + ' — ลองรีเฟรชหน้า</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเปิดหัวข้อ…</p>';
  }

  PAGES.topics = function (r) {
    var t = topicById(r.args[0]);
    if (!r.args[0] || !t) return topicsHub();
    if (r.args[1] === 'practice') return topicPractice(t, r);
    return topicSummary(t, r);
  };

  function topicsHub() {
    remember({ href: '#/topics', title: 'Random Topic Summary', crumb: 'เมล็ดพันธุ์', c: '#2F7466' });
    var cards = TOPICS.map(function (t, i) {
      return '<div class="sheet plot tcard"><div class="tape" style="transform:rotate(' + [-2, 2, -1.5][i % 3] + 'deg)"></div>' + brush(t.c) +
        '<span class="label">' + t.pages + ' หน้า · เพิ่มเมื่อ ' + esc(t.added) + '</span><h3>' + esc(t.title) + '</h3><p class="muted">' + esc(t.th) + '</p>' +
        '<p class="note">' + esc(t.source) + '</p>' +
        '<div class="foot" style="gap:10px;justify-content:flex-start"><a class="btn" href="#/topics/' + t.id + '/sum">อ่านสรุป</a><a class="btn ghost" href="#/topics/' + t.id + '/practice">ฝึกโจทย์</a></div></div>';
    }).join('') +
      '<div class="plot soon" style="justify-content:center"><span class="label">หัวข้อถัดไป</span><h3 style="font-size:22px">+ เพิ่มหัวข้อ</h3><p class="muted">ส่งไฟล์สรุปมาในแชทกับ Claude พร้อมบอกชื่อหัวข้อ แล้วจะขึ้นเป็นการ์ดใหม่ที่นี่ แยกส่วนสรุปกับส่วนฝึก</p></div>';
    return {
      title: 'Random Topic Summary', html:
        '<section class="wrap phead"><div style="flex:1 1 520px;min-width:0;display:flex;flex-direction:column;gap:16px"><span class="label">02 · เมล็ดพันธุ์</span><h1 style="font-size:clamp(40px,5.4vw,72px)">Random Topic Summary</h1>' +
        '<p class="lede">สรุปแยกเป็นเรื่อง ๆ ตามหัวข้อที่เลือกเอง — แต่ละหัวข้อมีส่วนสรุป (แบ่งหัวข้อย่อย) และส่วนฝึก: AI ออกโจทย์ทีละข้อต่อเนื่องจากหัวข้อใหญ่หรือย่อยที่เลือก</p></div></section>' +
        '<section class="wrap" style="padding-bottom:80px"><div class="plots">' + cards + '</div></section>'
    };
  }

  /* หัวข้อแบบข้อความ (data.json kind:'html' — ทำจาก Round I/O ด้วย tools/topic-from-io/build.py): html ของหน้าเหมือน Round I/O ทุกตัวอักษร
     คลาสเป็น si-* (ใช้สไตล์ .sim ชุดเดียวกับเนื้อหา SI ในคลังข้อสอบเก่า) · กล่อง = หน่วยเนื้อหา (id u<หน้า>-0-<ลำดับ>) */
  function topicHTMLBody(t, d, p, n) {
    var R = p.refs || [];
    return (d.legend ? '<details class="tleg"><summary>สัญลักษณ์ในสรุป</summary><div class="sim"><div class="si-legend">' + d.legend + '</div></div></details>' : '') +
      '<div class="sim tsim" data-ann="t:' + esc(t.id) + ':' + n + '">' + (n === 1 && d.src ? '<div class="si-intro">' + esc(d.src) + '</div>' : '') + p.html +
      (R.length ? '<details class="si-refs"><summary>Reference (' + R.length + ')</summary><ol>' + R.map(function (x, i) {
        return '<li id="tref-' + n + '-' + (i + 1) + '">' + x.t + (x.u ? ' <a href="' + esc(x.u) + '" target="_blank" rel="noopener">' + esc(x.u.replace(/^https?:\/\//, '').slice(0, 60)) + '</a>' : '') + '</li>';
      }).join('') + '</ol></details>' : '') + '</div>';
  }

  /* ---------- สรุป ---------- */
  function topicSummary(t, r) {
    var s = TD[t.id] || {}, d = tLoad(t, 'data');
    var dl = (t.pdfs || (t.pdf ? [{ f: t.pdf, t: 'ไฟล์ต้นฉบับ (PDF)' }] : [])).map(function (x) { return '<a class="chip" href="' + t.dir + encodeURIComponent(x.f) + '" download>' + esc(x.t) + '</a>'; }).join('');
    if (!d) return { title: t.title, html: topicHead(t, 'sum', dl) + '<section class="wrap" style="padding-bottom:80px">' + loadingHTML(TD[t.id], 'data') + '</section>' };
    var n = Math.max(1, Math.min(d.pages.length, +r.args[2] || 1)), p = d.pages[n - 1], g = groupOf(d, n);
    var html = d.kind === 'html', full = !html && r.q.get('v') === 'page', qq = (r.q.get('q') || '').trim();
    remember({ href: '#/topics/' + t.id + '/sum/' + n, title: t.title + ' · หน้า ' + n, crumb: 'Random Topic Summary › ' + p.t, c: t.c });
    var units = tUnitsCached(t, d), mine = units.filter(function (u) { return u.p === n; });
    var tree = d.groups.map(function (gr) {
      var items = gr.pages.map(function (pn) {
        var pp = d.pages[pn - 1], on = pn === n;
        return '<a href="#/topics/' + t.id + '/sum/' + pn + '"' + (on ? ' class="on" aria-current="page"' : '') + '><span class="pn">' + pn + '</span><span>' + esc(pp.t) + '</span></a>' +
          (on && !full ? '<div class="tsub">' + mine.map(function (u) { return '<a href="#/topics/' + t.id + '/sum/' + pn + '?to=u' + u.key + '">' + esc(u.title) + '</a>'; }).join('') + '</div>' : '');
      }).join('');
      if (gr.fold) return '<details class="tfold"' + (gr.pages.indexOf(n) >= 0 ? ' open' : '') + '><summary class="grp">' + esc(gr.t) + '</summary>' + items + '</details>';
      return '<div class="grp">' + esc(gr.t) + '</div>' + items;
    }).join('');
    var body;
    var pwh = pageWH(t, n);
    if (html) body = topicHTMLBody(t, d, p, n);
    else if (full) body = '<button type="button" class="cimg fullp" data-zoom="' + n + '" aria-label="ขยายภาพหน้า ' + n + '"><img src="' + tImg(t, n) + '" width="' + pwh[0] + '" height="' + pwh[1] + '" alt=""' + (pwh[0] < pwh[1] ? ' style="max-width:720px"' : '') + '></button><p class="note">แตะที่ภาพเพื่อขยาย</p>';
    else {
      var lastHead = null;
      body = '<div class="crops" data-ann="t:' + esc(t.id) + ':' + n + '" data-ann-mode="box">' + mine.map(function (u) {
        var h = u.head && u.head !== lastHead && !/^\s*$/.test(u.head) ? '<div class="chead label"' + (u.hc ? ' style="color:' + u.hc + '"' : '') + '>' + esc(u.head.replace(/\s*\(ต่อ\)\s*$/, '')) + '</div>' : '';
        lastHead = u.head; return h + cropHTML(t, u);
      }).join('') + '</div>';
      if (p.heads || p.lay) body = body.replace('<div class="crops" ', '<div class="crops trows" ');
      if (p.note) body = '<p class="note">' + esc(p.note) + '</p>' + body;
    }
    var prev = d.pages[n - 2], next = d.pages[n];
    var nav = '<nav aria-label="หน้าก่อนหน้าและถัดไป" class="pnav">' +
      (prev ? '<a href="#/topics/' + t.id + '/sum/' + (n - 1) + '"><span class="muted" style="font-size:13px">← หน้า ' + (n - 1) + '</span><span class="k" style="font-size:17px;font-weight:500">' + esc(prev.t) + '</span></a>' : '<span></span>') +
      (next ? '<a href="#/topics/' + t.id + '/sum/' + (n + 1) + '" style="align-items:flex-end;text-align:right"><span class="muted" style="font-size:13px">หน้า ' + (n + 1) + ' →</span><span class="k" style="font-size:17px;font-weight:500">' + esc(next.t) + '</span></a>' : '') + '</nav>';
    var hits = '';
    if (qq) {
      var ql = qq.toLowerCase(), hs = units.filter(function (u) { return (u.title + ' ' + u.text).toLowerCase().indexOf(ql) >= 0; });
      var nh = noteHits(function (k) { return k.indexOf('t:' + t.id + ':') === 0; }, qq);
      hits = '<div class="thits"><span class="label">พบ ' + hs.length + ' ส่วน' + (nh.length ? ' · โน้ต ' + nh.length : '') + '</span>' + noteHitLinks(nh, qq) + hs.slice(0, 40).map(function (u) { return '<a href="' + uLink(t, u) + '&q=' + encodeURIComponent(qq) + '"><span class="pn">' + u.p + '</span><span>' + esc(u.title) + '</span></a>'; }).join('') + '</div>';
    }
    var pageQ = function (v) { return '#/topics/' + t.id + '/sum/' + n + (v ? '?v=page' : ''); };
    return {
      title: t.title + ' · หน้า ' + n, html: topicHead(t, 'sum', dl) +
        '<section class="band" style="padding:36px 0 80px"><div class="wrap reader" id="treader">' +
        '<details class="ttree" id="ttree" open><summary class="k">หัวข้อย่อย <span class="muted" style="font-weight:400;font-size:14px">· หน้า ' + n + ' / ' + d.pages.length + '</span></summary>' +
        '<form class="search tsearch" id="tsrch" role="search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="tq">ค้นในหัวข้อนี้</label><input id="tq" type="search" placeholder="ค้นในหัวข้อนี้ ' + esc(t.searchPh || 'เช่น CRAB, PID') + '" value="' + esc(qq) + '"></form>' +
        hits + '<nav class="tree" aria-label="หัวข้อย่อยของ ' + esc(t.title) + '">' + tree + '</nav></details>' +
        '<article class="sheet doc tdoc"><div style="display:flex;flex-direction:column;gap:8px"><span class="muted" style="font-size:14px">' + esc(g ? g.t : '') + ' · หน้า ' + n + ' / ' + d.pages.length + '</span><h2 style="font-size:clamp(24px,3vw,32px)">' + esc(p.t) + '</h2>' +
        '<div class="filters" role="group" aria-label="มุมมอง">' + (html ? (p.io ? '<a class="chip" href="' + esc(p.io) + '" target="_blank" rel="noopener">หน้านี้ใน Round I/O ↗</a>' : '') : '<a class="chip' + (full ? '' : ' on') + '" href="' + pageQ(false) + '">อ่านทีละกล่อง</a><a class="chip' + (full ? ' on' : '') + '" href="' + pageQ(true) + '">ทั้งหน้า</a>') +
        '<a class="chip" href="#/topics/' + t.id + '/practice?m=ai&p=' + n + '">ฝึกโจทย์หน้านี้</a></div></div>' + body + nav + '</article></div></section>',
      after: function () {
        if (window.innerWidth < 900) { var tt = document.getElementById('ttree'); if (tt && !qq) tt.open = false; }
        bindZoom(t, document.getElementById('treader'));
        document.getElementById('tsrch').addEventListener('submit', function (e) {
          e.preventDefault(); var v = document.getElementById('tq').value.trim();
          location.hash = '#/topics/' + t.id + '/sum/' + n + (v ? '?q=' + encodeURIComponent(v) : '');
        });
        if (r.q.get('to')) { var el = document.getElementById(r.q.get('to')); if (el) { el.classList.add(html ? 'si-hit' : 'hl'); if (html) el.scrollIntoView({ block: 'start' }); } }
        if (html) document.getElementById('treader').addEventListener('click', function (e) {
          var a = e.target.closest('[data-tref]'); if (!a) return; e.preventDefault();
          var li = document.getElementById('tref-' + n + '-' + a.getAttribute('data-tref')), dt = li && li.closest('details');
          if (!li) return; if (dt) dt.open = true; li.scrollIntoView({ block: 'center' }); li.classList.add('si-hit'); setTimeout(function () { li.classList.remove('si-hit'); }, 1800);
        });
      }
    };
  }

  /* ---------- ฝึก ---------- */
  function tset(id) { var all = LS.get('topicset', {}) || {}; return all[id] || {}; }
  function tsetSave(id, v) { var all = LS.get('topicset', {}) || {}; all[id] = v; LS.set('topicset', all); }
  function tprog(k, id) { var all = LS.get(k, {}) || {}; return all[id] || {}; }
  function tprogSave(k, id, v) { var all = LS.get(k, {}) || {}; all[id] = v; LS.set(k, all); }

  function topicPractice(t, r) {
    var m = r.q.get('m') || 'ai';
    var modes = [['ai', 'AI ออกโจทย์ทีละข้อ'], ['bank', 'คลังโจทย์']].concat(t.selftest ? [['test', 'ข้อสอบในสรุป']] : []).concat([['flash', 'Flashcard']]);
    var tabs = '<div class="filters" role="tablist" aria-label="วิธีฝึก" style="margin-bottom:6px">' + modes.map(function (x) {
      return '<a class="chip' + (m === x[0] ? ' on' : '') + '" role="tab" aria-selected="' + (m === x[0]) + '" href="#/topics/' + t.id + '/practice?m=' + x[0] + '">' + x[1] + '</a>';
    }).join('') + '</div>';
    var head = topicHead(t, 'practice');
    if (m === 'flash') return flashPage(t, head, tabs, r);
    var d = tLoad(t, 'data');
    if (!d) return { title: 'ฝึก — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px">' + tabs + loadingHTML(TD[t.id], 'data') + '</section>' };
    if (m === 'test') return selfTestPage(t, d, head, tabs);
    if (m === 'bank') return bankPage(t, d, head, tabs);
    return aiPage(t, d, r, head, tabs);
  }

  function flashPage(t, head, tabs, r) {
    var all = t.flash || [], sid = r && r.q.get('s'), cur = all.filter(function (f) { return f.id === sid; })[0];
    /* topic picker first, always — even with one set (standing rule, every site) */
    if (!cur && all.length) return { title: 'Flashcard — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:22px">' + tabs +
      '<p class="muted" style="margin:0">เลือกเรื่องที่จะฝึก</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px">' + all.map(function (f, i) {
        return '<a class="sheet" style="display:flex;flex-direction:column;gap:6px;text-decoration:none;color:inherit;padding:16px 18px' + (f.file ? '' : ';opacity:.55') + '" href="#/topics/' + t.id + '/practice?m=flash&s=' + encodeURIComponent(f.id) + '">' +
          '<span class="label">' + String(i + 1).padStart(2, '0') + (f.file ? '' : ' · ยังไม่มีไฟล์') + '</span><span class="k" style="font-size:20px">' + esc(f.title) + '</span><span class="muted" style="font-size:14px">' + esc(f.note || '') + '</span></a>';
      }).join('') + '</div></section>' };
    var sets = cur ? [cur] : [];
    var back = cur ? '<a class="chip" style="width:fit-content" href="#/topics/' + t.id + '/practice?m=flash">← เลือกเรื่อง Flashcard</a>' : '';
    var body = back + sets.map(function (f) {
      if (!f.file) return '<div class="empty" style="text-align:left"><span class="label">' + esc(f.note || '') + '</span><p class="k" style="font-size:22px;margin:6px 0">' + esc(f.title) + '</p>' +
        '<p class="muted" style="max-width:640px">ช่องนี้เตรียมไว้แล้ว — รอไฟล์ flashcard (ส่งไฟล์ .html ของ artifact มาในแชท แล้ว Claude จะใส่ให้เล่นได้ตรงนี้ พร้อมลิงก์ไปหน้า ' + (f.pages || []).join('–') + ' ของสรุป)</p>' +
        ((f.pages || []).length ? '<p style="margin-top:12px"><a class="chip" href="#/topics/' + t.id + '/sum/' + f.pages[0] + '">เปิดสรุปหน้า ' + f.pages.join('–') + '</a></p>' : '') + '</div>';
      return '<div class="sheet" style="padding:0;overflow:hidden"><div style="padding:14px 18px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;border-bottom:1px solid var(--rule-2)"><span class="k" style="font-size:19px">' + esc(f.title) + '</span><span class="muted" style="font-size:14px">' + esc(f.note || '') + '</span><a class="chip" style="margin-left:auto" href="' + t.dir + f.file + '" target="_blank" rel="noopener">เปิดเต็มจอ ↗</a></div>' +
        '<iframe class="flashf" src="' + t.dir + f.file + '" title="' + esc(f.title) + '" loading="lazy"></iframe></div>';
    }).join('');
    return { title: 'Flashcard — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:22px">' + tabs + (body || '<div class="empty"><p class="muted">ยังไม่มี flashcard ในหัวข้อนี้</p></div>') + '</section>' };
  }

  /* ----- ข้อสอบในสรุป (ตามไฟล์ — ไม่แก้เนื้อหา แค่ทำให้กดตอบได้) ----- */
  var STS = { order: null, key: '' };
  function selfTestPage(t, d, head, tabs) {
    var st = tLoad(t, 'st');
    if (!st) return { title: 'ข้อสอบในสรุป — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px">' + tabs + loadingHTML(TD[t.id], 'st') + '</section>' };
    var pr = tprog('topicst', t.id), ans = pr.a || {}, secs = pr.sec || [], ord = pr.ord || 'seq', flt = pr.f || 'all';
    var L = 'ABCDE';
    function build() {
      var list = st.qs.filter(function (q) {
        if (secs.length && secs.indexOf(q.s) < 0) return false;
        var a = ans[q.n];
        if (flt === 'todo' && a != null) return false;
        if (flt === 'wrong' && !(a != null && L[a] !== q.answer)) return false;
        return true;
      }).map(function (q) { return q.n; });
      if (ord === 'rnd') list = shuffle(list);
      return list;
    }
    var key = [secs.join(','), ord, flt].join('|');
    if (!STS.order || STS.key !== t.id + key) { STS.order = build(); STS.key = t.id + key; STS.i = 0; if (pr.cur && STS.order.indexOf(pr.cur) >= 0 && ord === 'seq') STS.i = STS.order.indexOf(pr.cur); }
    var done = st.qs.filter(function (q) { return ans[q.n] != null; }), ok = done.filter(function (q) { return L[ans[q.n]] === q.answer; }).length;
    var chips = function (attr, list, cur, multi) {
      return list.map(function (x) {
        var on = multi ? cur.indexOf(x[0]) >= 0 : cur === x[0];
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" ' + attr + '="' + x[0] + '" aria-pressed="' + on + '">' + x[1] + '</button>';
      }).join('');
    };
    function qHTML() {
      if (!STS.order.length) return '<div class="empty"><p class="k" style="font-size:20px">ไม่มีข้อที่ตรงกับตัวกรอง</p><p class="muted">ลองเปลี่ยนตัวกรองด้านบน</p></div>';
      var qn = STS.order[STS.i], q = st.qs[qn - 1], a = ans[qn], doneQ = a != null, ai = L.indexOf(q.answer);
      return '<article class="sheet q" data-stq="' + qn + '"><div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px"><span class="k" style="font-size:28px">ข้อ ' + qn + '</span><span class="muted" style="font-size:14px">' + (STS.i + 1) + ' / ' + STS.order.length + ' · ' + esc(st.sections[q.s]) + '</span></div>' +
        '<p>' + esc(q.stem) + '</p><div style="display:flex;flex-direction:column;gap:2px">' +
        q.options.map(function (op, j) {
          var cls = doneQ ? (j === ai ? ' ok' : j === a ? ' bad' : '') : '';
          return '<button class="choice' + cls + '" type="button" data-sp="' + j + '"' + (doneQ ? ' disabled' : '') + '><b>' + L[j] + '</b><span>' + esc(op) + '</span></button>';
        }).join('') + '</div>' +
        (doneQ ? '<div class="explain"><p class="k" style="font-weight:500;color:' + (a === ai ? 'var(--moss)' : 'var(--sienna-dk)') + '">' + (a === ai ? 'ถูก' : 'ยังไม่ถูก') + ' · ตอบ ' + q.answer + '</p><p>' + esc(q.explanation) + '</p>' +
          '<p style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px"><button class="chip" type="button" data-sredo>ลบคำตอบข้อนี้</button><a class="chip" href="#/topics/' + t.id + '/sum/' + (qn <= 66 ? 18 : qn <= 132 ? 19 : 20) + '?v=page">ดูในหน้าสรุป</a></p></div>' : '') +
        '</article><div class="qnav"><button class="btn ghost" type="button" data-sgo="-1"' + (STS.i ? '' : ' disabled') + '>← ข้อก่อน</button><button class="btn" type="button" data-sgo="1"' + (STS.i < STS.order.length - 1 ? '' : ' disabled') + '>ข้อต่อไป →</button></div>';
    }
    function gridHTML() {
      return st.qs.map(function (q) {
        var a = ans[q.n], cls = a == null ? '' : L[a] === q.answer ? ' ok' : ' bad', inList = STS.order.indexOf(q.n) >= 0;
        return '<button type="button" class="gn' + cls + (STS.order[STS.i] === q.n ? ' cur' : '') + '" data-sj="' + q.n + '"' + (inList ? '' : ' disabled') + ' aria-label="ข้อ ' + q.n + '">' + q.n + '</button>';
      }).join('');
    }
    return {
      title: 'ข้อสอบในสรุป — ' + t.title, html: head + '<section class="wrap" id="stwrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:20px">' + tabs +
        '<p class="muted" style="max-width:760px">ข้อสอบ ' + st.qs.length + ' ข้อที่อยู่ในไฟล์สรุป (หน้า 18–20) — เนื้อหาตามต้นฉบับ แค่ทำให้กดตอบได้ทีละข้อ · บันทึกคำตอบให้อัตโนมัติ</p>' +
        '<div class="sheet" style="padding:18px 20px;display:flex;flex-direction:column;gap:12px">' +
        '<div class="filters"><span class="label" style="min-width:64px">หมวด</span><button type="button" class="chip' + (secs.length ? '' : ' on') + '" data-ssec="all">ทุกหมวด</button>' + chips('data-ssec', st.sections.map(function (x, i) { return [i, x]; }), secs, true) + '</div>' +
        '<div class="filters"><span class="label" style="min-width:64px">ลำดับ</span>' + chips('data-sord', [['seq', 'ตามลำดับ'], ['rnd', 'สุ่ม']], ord) +
        '<span class="label" style="margin-left:10px">แสดง</span>' + chips('data-sflt', [['all', 'ทุกข้อ'], ['todo', 'ยังไม่ทำ'], ['wrong', 'ทำผิด']], flt) + '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;border-top:1px dashed var(--rule);padding-top:12px"><span>ทำแล้ว <b>' + done.length + '</b> / ' + st.qs.length + ' · ถูก <b>' + ok + '</b>' + (done.length ? ' (' + Math.round(ok / done.length * 100) + '%)' : '') + '</span>' +
        (done.length ? '<button type="button" class="chip" data-sreset style="margin-left:auto">ล้างคำตอบทั้งหมด</button>' : '') + '</div></div>' +
        '<div id="stq">' + qHTML() + '</div>' +
        '<details class="sheet" style="padding:14px 18px"><summary class="k" style="cursor:pointer;min-height:32px">กระโดดไปข้อ…</summary><div class="ggrid" id="sgrid">' + gridHTML() + '</div></details></section>',
      after: function () {
        function save() { tprogSave('topicst', t.id, { a: ans, sec: secs, ord: ord, f: flt, cur: STS.order[STS.i] || null }); }
        function paint() { document.getElementById('stq').innerHTML = qHTML(); document.getElementById('sgrid').innerHTML = gridHTML(); }
        document.getElementById('stwrap').addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || b.disabled) return;
          if (b.hasAttribute('data-sp')) { ans[STS.order[STS.i]] = +b.getAttribute('data-sp'); save(); var y = window.scrollY; render(true); window.scrollTo(0, y); return; }
          if (b.hasAttribute('data-sgo')) { STS.i = Math.max(0, Math.min(STS.order.length - 1, STS.i + +b.getAttribute('data-sgo'))); save(); paint(); document.getElementById('stq').scrollIntoView({ block: 'start' }); return; }
          if (b.hasAttribute('data-sj')) { STS.i = STS.order.indexOf(+b.getAttribute('data-sj')); save(); paint(); document.getElementById('stq').scrollIntoView({ block: 'start' }); return; }
          if (b.hasAttribute('data-sredo')) { delete ans[STS.order[STS.i]]; save(); render(true); return; }
          if (b.hasAttribute('data-sreset')) { if (!confirm('ล้างคำตอบทั้ง ' + done.length + ' ข้อ?')) return; ans = {}; STS.order = null; save(); render(true); return; }
          var v;
          if ((v = b.getAttribute('data-ssec')) != null) { if (v === 'all') secs = []; else { v = +v; secs = secs.indexOf(v) >= 0 ? secs.filter(function (x) { return x !== v; }) : secs.concat([v]); } }
          else if ((v = b.getAttribute('data-sord')) != null) ord = v;
          else if ((v = b.getAttribute('data-sflt')) != null) flt = v;
          else return;
          STS.order = null; tprogSave('topicst', t.id, { a: ans, sec: secs, ord: ord, f: flt, cur: null }); render(true);
        });
      }
    };
  }

  /* ----- AI ออกโจทย์ทีละข้อ (เหมือน Admission round: ออกต่อไปเรื่อย ๆ) ----- */
  var AIQ = { t: null, cur: null, next: null, busy: false, err: '', units: null, nq: 0, ok: 0 };
  function tDefU(t, u) { return (t.testPages || []).indexOf(u.p) < 0; }
  function aiScope(t, d, set) {
    var all = tUnitsCached(t, d), sel = set.units;
    if (!sel || !sel.length) return all.filter(function (u) { return tDefU(t, u); });   /* ค่าเริ่มต้น: ทุกหน้า ยกเว้นหน้าข้อสอบ */
    return all.filter(function (u) { return sel.indexOf(u.key) >= 0; });
  }
  /* สัดส่วนเรื่องที่ออก — ค่าเริ่มต้นทุกหัวข้อ: POY_TOPIC_DEFAULTS.mix (หัวข้อไหนใส่ mix เองจะใช้ของหัวข้อนั้น) — สุ่มทีละข้อ */
  function aiMix(t, forChat) {
    var m = t.mix || (window.POY_TOPIC_DEFAULTS || {}).mix; if (!m) return '';
    if (forChat) return '- สัดส่วนเรื่อง: ประมาณ ' + Math.round(m.p * 100) + '% ของข้อ ' + m.main + ' · ที่เหลือ ' + m.other + '\n';
    return '- ข้อนี้: ' + (Math.random() < m.p ? m.main + (m.hint ? ' ' + m.hint : '') : m.other) + '\n';
  }
  /* กติกาสร้างโจทย์จากไฟล์ = แบบ Unit round (ผู้ใช้สั่ง 27 ต.ค. 2026 · Project doc kit/กติกาสร้างโจทย์จาก-lecture-resource.md):
     ~85–90% ตอบได้จากเนื้อหาล้วน · ~10–15% เกินเนื้อหาได้เล็กน้อย · ครอบคลุมทุกเรื่องถ่วงตาม high-yield · ตัวพิมพ์/รูป : ลายมือ ≈ 80 : 20 (ตัวพิมพ์น้อย → เพิ่มลายมือ) */
  function srcRules(many) {
    var common = '- ออกให้กระจายครอบคลุมทุกเรื่องในเนื้อหา ถ่วงน้ำหนักตาม high-yield และจุดที่เนื้อหาเน้น (★ ดาว สัญลักษณ์เน้น) ไม่วนเรื่องเดิม · ถ้าเนื้อหาแยกลายมือ/โน้ตที่จดออกจากตัวพิมพ์หรือรูปบนสไลด์ ให้อิงตัวพิมพ์/รูปประมาณ 80% ลายมือ 20% (ถ้าสไลด์/หน้าไหนตัวพิมพ์น้อยหรือแทบไม่มี ให้เพิ่มสัดส่วนลายมือตามความเหมาะสม) · มีสูตร/ตัวเลข/คะแนน/staging ออกข้อคำนวณได้ (คำอธิบายแสดงวิธีคิดทีละขั้น) · คำอธิบายบอกที่มาว่ามาจากส่วนไหนของเนื้อหา\n';
    if (many) return common + '- สัดส่วน: ประมาณ 85–90% ของข้อตอบได้จากเนื้อหาล้วน (ความรู้นอกเนื้อหาใช้แค่ปรุงเคสและตัวลวง) · ประมาณ 10–15% เกินเนื้อหาได้เล็กน้อย โดยยังต้องใช้ความรู้จากเนื้อหาร่วมด้วย อยู่ในหัวข้อเดียวกับเนื้อหา ความรู้นอกเนื้อหาเป็นแค่ส่วนเสริม (guideline ล่าสุด) และคำอธิบายบอกว่าส่วนไหนเกินเนื้อหา ("นอกไฟล์: …") · ห้ามแต่งข้อมูล\n';
    return common + (Math.random() < 0.125
      ? '- ข้อนี้ออกเกินเนื้อหาได้เล็กน้อย: ต้องยังใช้ความรู้จากเนื้อหาด้านล่างร่วมด้วย อยู่ในหัวข้อเดียวกับเนื้อหา ความรู้นอกเนื้อหาเป็นแค่ส่วนเสริม (guideline ล่าสุด) และในคำอธิบายบอกว่าส่วนไหนเกินเนื้อหา ("นอกไฟล์: …") · ห้ามแต่งข้อมูล\n'
      : '- ข้อนี้: จุดที่ถามและคำตอบต้องมาจากเนื้อหาด้านล่างโดยตรง (ตอบได้จากเนื้อหาล้วน) — ความรู้มาตรฐานนอกเนื้อหาใช้ได้แค่ปรุงเคสและตัวลวง · ห้ามแต่งข้อมูล\n');
  }
  function aiPrompt(t, u, set, recent, forChat, pool) {
    var lv = LEVELS[(set.level || 3) - 1];
    var rules = 'กติกา\n- โจทย์เป็น clinical vignette (case-based) ภาษาอังกฤษแบบข้อสอบทางการ ตัวเลือก 5 ข้อ A–E เป็นภาษาอังกฤษ คำตอบถูกข้อเดียว\n' +
      '- ใส่ข้อมูลเท่าที่จำเป็นให้ได้คำตอบเดียว ห้ามใบ้คำตอบในโจทย์ (เช่นใส่ชื่อโรคในวงเล็บหลังค่าแลป) ตัวเลือกที่ถูกห้ามยาวหรือละเอียดกว่าตัวเลือกอื่น\n' +
      '- ระดับความยาก ' + (set.level || 3) + '/5 (' + lv[0] + '): ' + lv[1] + '\n' +
      (set.focus ? '- เน้นเรื่อง: ' + set.focus + '\n' : '') + aiMix(t, forChat) +
      '- คำอธิบายเป็นภาษาไทย: ทำไมข้อถูกถึงถูก ทำไมแต่ละตัวเลือกที่เหลือผิด และสรุปความรู้ของข้อนี้ให้ครบในตัว\n' +
      srcRules(forChat) +
      '- ข้อความสรุปสกัดมาจาก PDF อาจมีสระ/วรรณยุกต์ไทยเพี้ยนหรือสัญลักษณ์หายบางจุด (เช่น ⊕ ⊖ ★ = ดอกจัน/ออกสอบ) ให้ตีความตามความหมายทางการแพทย์\n';
    var head = 'คุณเป็นอาจารย์แพทย์ที่ออกข้อสอบ MCQ ให้นักศึกษาแพทย์ไทยชั้นปีที่ ' + C.currentYear + ' (เตรียม Compre และ NL) หัวข้อ "' + t.title + '" (' + t.th + ')\n';
    if (forChat) {
      var txt = '', used = [];
      shuffle(pool).forEach(function (x) { var s = '## ' + x.pt + ' › ' + x.title + '\n' + x.text + '\n\n'; if (txt.length + s.length < 3800) { txt += s; used.push(x); } });
      return head + 'ออกข้อสอบทีละข้อ สุ่มหัวข้อย่อยไปเรื่อย ๆ จากหัวข้อย่อยที่ฉันเลือก — แสดงทีละข้อ รอฉันตอบก่อนแล้วค่อยเฉลย แล้วออกข้อต่อไปทันที ต่อเนื่องจนกว่าฉันจะบอกให้หยุด ไม่ต้องสรุปคะแนนจนกว่าจะหยุด\n\n' + rules +
        '\nหัวข้อย่อยที่เลือก (' + pool.length + '): ' + pool.map(function (x) { return x.title; }).join(' · ').slice(0, 1500) +
        '\n\nตัวอย่างเนื้อหาจากสรุป (บางส่วน)\n<<<\n' + txt + '>>>';
    }
    var ctx = u.text;
    if (ctx.length < 450) tUnitsCached(t, TD[t.id].data).forEach(function (x) { if (x.p === u.p && x.head === u.head && x.key !== u.key && ctx.length < 1400) ctx += '\n\n' + x.title + '\n' + x.text; });
    return head + 'ออกข้อสอบ 1 ข้อ จากหัวข้อย่อยด้านล่าง\n\n' + rules +
      (recent.length ? '- ห้ามซ้ำหรือคล้ายข้อที่ออกไปแล้ว:\n' + recent.map(function (s) { return '  · ' + s; }).join('\n') + '\n' : '') +
      '\nตอบเป็น JSON อย่างเดียว ไม่มีข้อความอื่น รูปแบบ:\n{"stem":"...","options":["...","...","...","...","..."],"answer":"A","explanation":"...","tags":["หัวข้อย่อย 1–3 คำ"]}\n' +
      '\nเนื้อหา (' + u.pt + ' › ' + u.title + ')\n<<<\n' + ctx + '\n>>>';
  }
  function callClaude(key, model, prompt, maxTok) {
    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: model, max_tokens: maxTok, messages: [{ role: 'user', content: prompt }] })
    }).then(function (res) {
      return res.json().then(function (j) { if (!res.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + res.status)); return j; });
    }).then(function (j) { return (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join(''); });
  }
  function aiPick(units, hist) {
    var lastU = (hist || []).slice(-4).map(function (h) { return h.u; });
    var pool = units.filter(function (u) { return lastU.indexOf(u.key) < 0 && u.text.length > 40; });
    if (!pool.length) pool = units;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function aiFetch(t, d) {
    var set = tset(t.id), units = aiScope(t, d, set), pr = tprog('topicq', t.id), hist = pr.h || [];
    var u = aiPick(units, hist);
    var recent = hist.slice(-10).map(function (h) { return h.s; });
    if (AIQ.cur && AIQ.cur.stem) recent.push(AIQ.cur.stem.slice(0, 160));
    var key = LS.get('apikey', ''), mdl = LS.get('model', C.ai.models[0].id);
    return callClaude(key, mdl, aiPrompt(t, u, set, recent, false), 2500).then(function (txt) {
      var q = extractJSON(txt);
      if (!q.stem || !q.options || q.options.length < 2) throw new Error('AI ไม่ได้ส่งข้อสอบกลับมา');
      return { id: tbNewId(), t: t.id, stem: q.stem, options: q.options.slice(0, 5), answer: String(q.answer || '').trim().toUpperCase().charAt(0), explanation: q.explanation || '', tags: q.tags || [], u: u.key, ut: u.title, up: u.p, lv: set.level || 3, model: mdl };
    });
  }
  function aiQHTML(t) {
    var q = AIQ.cur, L = 'ABCDE';
    if (AIQ.err && !q) return '<p class="warn">' + esc(AIQ.err) + '</p>';
    if (!q) return '<div class="sheet q"><p class="muted"><span class="spin" aria-hidden="true"></span> AI กำลังออกข้อ ' + (AIQ.nq + 1) + '…</p></div>';
    var done = q.pick != null, ai = L.indexOf(q.answer);
    return '<article class="sheet q"><div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px"><span class="k" style="font-size:28px">' + (AIQ.nq + 1) + '</span>' +
      '<span style="display:inline-flex;flex-wrap:wrap;gap:6px">' + [q.ut].concat(q.tags || []).slice(0, 3).map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + '</span></div>' +
      '<p lang="en">' + esc(q.stem) + '</p><div style="display:flex;flex-direction:column;gap:2px" lang="en">' +
      q.options.map(function (op, j) {
        var cls = done ? (j === ai ? ' ok' : j === q.pick ? ' bad' : '') : '';
        return '<button class="choice' + cls + '" type="button" data-ap="' + j + '"' + (done ? ' disabled' : '') + '><b>' + L[j] + '</b><span>' + esc(String(op).replace(/^[A-E][.)]\s*/, '')) + '</span></button>';
      }).join('') + '</div>' +
      (done ? '<div class="explain"><p class="k" style="font-weight:500;color:' + (q.pick === ai ? 'var(--moss)' : 'var(--sienna-dk)') + '">' + (q.pick === ai ? 'ถูก' : 'ยังไม่ถูก') + ' · เฉลย ' + esc(L[ai] || q.answer) + '</p>' + rich(q.explanation) +
        '<p style="margin-top:4px"><a class="chip" href="#/topics/' + t.id + '/sum/' + q.up + '?to=u' + q.u + '">ดูสรุปส่วนนี้ (หน้า ' + q.up + ')</a></p></div>' : '') +
      '</article>' + (done ? '<div class="qnav"><span class="muted" id="aiNx" style="align-self:center;font-size:15px">' + (AIQ.next ? 'ข้อต่อไปพร้อมแล้ว' : '') + '</span><button class="btn" type="button" data-anext>ข้อต่อไป →</button></div>' + ufaHTML(t.id) +
        '<p class="note">ทุกข้อที่ตอบเก็บไว้ใน <a href="#/topics/' + t.id + '/practice?m=bank">คลังโจทย์</a> ของหัวข้อนี้ ทำซ้ำได้</p>' : '');
  }
  function aiPaint(t) {
    var el = document.getElementById('aiQ'); if (!el || AIQ.t !== t.id) return;
    el.innerHTML = '<p class="note">ทำในรอบนี้ ' + (AIQ.nq + (AIQ.cur && AIQ.cur.pick != null ? 1 : 0)) + ' ข้อ · ถูก ' + AIQ.ok + '</p>' + aiQHTML(t) +
      (AIQ.err && !AIQ.cur ? '<p style="margin-top:10px"><button class="btn ghost" type="button" data-anext>ลองอีกครั้ง</button></p>' : '');
  }
  function aiPrefetch(t, d) {
    var mine = AIQ.run;
    AIQ.next = null;
    AIQ.nextP = aiFetch(t, d).then(function (q) { if (AIQ.run === mine) { AIQ.next = q; var el = document.getElementById('aiNx'); if (el) el.textContent = 'ข้อต่อไปพร้อมแล้ว'; } return q; });
    AIQ.nextP.catch(function () { });
  }
  function aiShowNext(t, d) {
    var mine = AIQ.run;
    AIQ.err = ''; AIQ.cur = null; AIQ.busy = true; aiPaint(t);
    var p = AIQ.next ? Promise.resolve(AIQ.next) : (AIQ.nextP || aiFetch(t, d));
    AIQ.next = null; AIQ.nextP = null;
    p.then(function (q) {
      if (AIQ.run !== mine) return;
      AIQ.cur = q; AIQ.busy = false; aiPaint(t);
      var el = document.getElementById('aiQ'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      aiPrefetch(t, d);
    }).catch(function (err) { if (AIQ.run !== mine) return; AIQ.busy = false; AIQ.err = 'ออกข้อสอบไม่สำเร็จ: ' + (err.message || err); aiPaint(t); });
  }
  function aiPage(t, d, r, head, tabs) {
    var set = tset(t.id), units = tUnitsCached(t, d);
    if (r.q.get('p')) { var pn = +r.q.get('p'); set = Object.assign({}, set, { units: units.filter(function (u) { return u.p === pn; }).map(function (u) { return u.key; }) }); tsetSave(t.id, set); history.replaceState(null, '', '#/topics/' + t.id + '/practice?m=ai'); }
    var sel = set.units && set.units.length ? set.units : units.filter(function (u) { return tDefU(t, u); }).map(function (u) { return u.key; });
    var on = function (k) { return sel.indexOf(k) >= 0; };
    var key = LS.get('apikey', ''), model = LS.get('model', C.ai.models[0].id), eng = set.eng || (key ? 'api' : 'claude'), lvl = set.level || 3;
    var scope = d.groups.map(function (g) {
      var gu = units.filter(function (u) { return g.pages.indexOf(u.p) >= 0; }), gn = gu.filter(function (u) { return on(u.key); }).length;
      return '<details class="sg"><summary><label class="ck sgl"><input type="checkbox" data-sg="' + g.id + '"' + (gn === gu.length ? ' checked' : '') + (gn && gn < gu.length ? ' data-mixed' : '') + '><span class="k" style="font-weight:500">' + esc(g.t) + '</span></label><span class="muted" style="font-size:13px;margin-left:auto">' + gn + '/' + gu.length + '</span></summary>' +
        g.pages.map(function (pn) {
          var pu = gu.filter(function (u) { return u.p === pn; }), k = pu.filter(function (u) { return on(u.key); }).length;
          return '<div class="sp"><label class="ck"><input type="checkbox" data-spg="' + pn + '"' + (k === pu.length ? ' checked' : '') + (k && k < pu.length ? ' data-mixed' : '') + '><span>หน้า ' + pn + ' · ' + esc(d.pages[pn - 1].t) + '</span></label>' +
            '<div class="su">' + pu.map(function (u) { return '<label class="ck"><input type="checkbox" data-su="' + u.key + '"' + (on(u.key) ? ' checked' : '') + '><span>' + esc(u.title) + '</span></label>'; }).join('') + '</div></div>';
        }).join('') + '</details>';
    }).join('');
    var levelHTML = LEVELS.map(function (l, i) {
      return '<label class="lv"><input type="radio" name="tlv" value="' + (i + 1) + '"' + (lvl === i + 1 ? ' checked' : '') + '><span><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#355A3A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + l[2] + '</svg><b class="k" style="font-weight:500">' + (i + 1) + ' · ' + l[0] + '</b></span></label>';
    }).join('');
    var models = C.ai.models.map(function (m) { return '<option value="' + esc(m.id) + '"' + (m.id === model ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('');
    var pr = tprog('topicq', t.id), running = AIQ.t === t.id && (AIQ.cur || AIQ.busy);
    return {
      title: 'ฝึก — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:20px">' + tabs +
        '<p class="muted" style="max-width:780px">AI ออกโจทย์ case-based ทีละข้อต่อไปเรื่อย ๆ จากหัวข้อที่เลือก — เลือกทั้งหัวข้อ เป็นกลุ่ม เป็นหน้า หรือเฉพาะหัวข้อย่อยก็ได้ แต่ละข้อสุ่มหัวข้อย่อยใหม่' +
        (pr.n ? ' · ที่ผ่านมาทำแล้ว ' + pr.n + ' ข้อ ถูก ' + (pr.ok || 0) : '') + '</p>' +
        '<div class="aiwrap"><form id="aiset" class="sheet" style="padding:clamp(20px,3vw,32px)" onsubmit="return false">' +
        '<div class="step"><span class="n">1</span><fieldset><legend class="h">หัวข้อที่จะออก <span class="muted" style="font-size:15px;font-weight:400" id="aiCnt">' + sel.length + ' / ' + units.length + ' หัวข้อย่อย</span></legend>' +
        '<div class="filters" style="margin-bottom:10px"><button type="button" class="chip" data-sall="1">ทั้งหัวข้อ</button><button type="button" class="chip" data-sall="0">ไม่เลือกเลย</button></div><div class="scope">' + scope + '</div>' +
        '<label class="h" for="aiFocus" style="font-size:16px;margin:14px 0 8px">เน้นเรื่อง (ไม่ใส่ก็ได้)</label><input class="field" id="aiFocus" maxlength="120" placeholder="' + esc(t.focusPh || 'เช่น CRAB, เลือกยาในคนท้อง, dose เด็ก') + '" value="' + esc(set.focus || '') + '"></fieldset></div>' +
        '<div class="step"><span class="n">2</span><fieldset><legend class="h">ระดับความยาก</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' + levelHTML + '</div></fieldset></div>' +
        '<div class="step"><span class="n">3</span><fieldset><legend class="h">ใช้ AI ผ่าน</legend><div style="display:flex;flex-direction:column;gap:10px">' +
        '<label class="eng"><input type="radio" name="teng" value="api"' + (eng === 'api' ? ' checked' : '') + '><span style="flex:1;min-width:0"><b class="k" style="font-weight:500;font-size:17px">Anthropic API key</b><br><span class="muted" style="font-size:15px">ทำในหน้านี้ทีละข้อ ข้อถัดไปเตรียมไว้ระหว่างอ่านเฉลย · key เก็บในเบราว์เซอร์นี้เท่านั้น (ใช้ร่วมกับห้องสอบ)</span>' +
        keyNote(key) +
        '<select id="tmodel" class="field" style="margin-top:8px" aria-label="รุ่นของ Claude">' + models + '</select></span></label>' +
        '<label class="eng"><input type="radio" name="teng" value="claude"' + (eng === 'claude' ? ' checked' : '') + '><span><b class="k" style="font-weight:500;font-size:17px">Claude</b><br><span class="muted" style="font-size:15px">' + (C.ai.room ? 'ห้องฝึกโพยหมอใน Claude ใช้บัญชี Claude ของคุณ ไม่ต้องใช้ key (ปุ่มเปิดอยู่ที่หน้าบัญชี) — AI ออกทีละข้อเหมือนหน้านี้ ทำเสร็จกด “ส่งไปเว็บ” (เก็บเข้าคลังของคุณ) หรือ “🌐 Update for all” (แชร์ให้ทุกคน)' : 'เปิดแชทใหม่ใน claude.ai ด้วยบัญชีของคุณ — Claude ออกทีละข้อต่อเนื่องในแชท (ส่งเนื้อหาไปได้บางส่วนเพราะลิงก์ยาวจำกัด)') + '</span></span></label></div></fieldset></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;border-top:1px solid var(--empty);padding-top:22px"><button class="btn" type="button" id="aiGo">' + (running ? 'เริ่มใหม่ด้วยค่านี้' : 'เริ่มฝึก') + '</button><span id="aiSt" class="note" role="status"></span></div></form>' +
        '<div id="aiQ" class="aiq" aria-live="polite">' + (AIQ.t === t.id && (AIQ.cur || AIQ.busy || AIQ.err) ? '<p class="note">ทำในรอบนี้ ' + (AIQ.nq + (AIQ.cur && AIQ.cur.pick != null ? 1 : 0)) + ' ข้อ · ถูก ' + AIQ.ok + '</p>' + aiQHTML(t) : '<div class="empty"><p class="k" style="font-size:20px">ยังไม่ได้เริ่ม</p><p class="muted">เลือกหัวข้อแล้วกด “เริ่มฝึก” — โจทย์จะขึ้นตรงนี้ทีละข้อ</p></div>') + '</div></div></section>',
      after: function () {
        var form = document.getElementById('aiset'), st = document.getElementById('aiSt');
        form.querySelectorAll('input[data-mixed]').forEach(function (x) { x.indeterminate = true; });
        function readSel() { return Array.prototype.map.call(form.querySelectorAll('input[data-su]:checked'), function (x) { return x.getAttribute('data-su'); }); }
        function saveSet() {
          var lv = form.querySelector('input[name=tlv]:checked'), en = form.querySelector('input[name=teng]:checked');
          var s2 = { units: readSel(), focus: document.getElementById('aiFocus').value.trim(), level: lv ? +lv.value : 3, eng: en ? en.value : 'api' };
          tsetSave(t.id, s2); return s2;
        }
        function syncParents() {
          form.querySelectorAll('[data-spg]').forEach(function (pg) {
            var bx = pg.closest('.sp').querySelectorAll('input[data-su]'), k = Array.prototype.filter.call(bx, function (x) { return x.checked; }).length;
            pg.checked = k === bx.length; pg.indeterminate = k > 0 && k < bx.length;
          });
          form.querySelectorAll('[data-sg]').forEach(function (gg) {
            var bx = gg.closest('details').querySelectorAll('input[data-su]'), k = Array.prototype.filter.call(bx, function (x) { return x.checked; }).length;
            gg.checked = k === bx.length; gg.indeterminate = k > 0 && k < bx.length;
            gg.closest('summary').querySelector('.muted').textContent = k + '/' + bx.length;
          });
          document.getElementById('aiCnt').textContent = readSel().length + ' / ' + units.length + ' หัวข้อย่อย';
        }
        form.addEventListener('click', function (e) {
          var b = e.target.closest('[data-sall]'); if (!b) return;
          form.querySelectorAll('input[data-su]').forEach(function (x) { x.checked = b.getAttribute('data-sall') === '1'; });
          syncParents(); saveSet();
        });
        form.addEventListener('change', function (e) {
          var x = e.target;
          if (x.hasAttribute('data-sg')) x.closest('details').querySelectorAll('input[data-su]').forEach(function (y) { y.checked = x.checked; });
          if (x.hasAttribute('data-spg')) x.closest('.sp').querySelectorAll('input[data-su]').forEach(function (y) { y.checked = x.checked; });
          if (x.id === 'tmodel') LS.set('model', x.value);
          syncParents(); saveSet();
        });
        document.getElementById('aiFocus').addEventListener('change', saveSet);
        /* กดที่ checkbox ใน summary ไม่ให้พับ/กาง */
        form.querySelectorAll('.sgl').forEach(function (l) { l.addEventListener('click', function (e) { e.stopPropagation(); }); });
        var qbox = document.getElementById('aiQ');
        document.getElementById('aiGo').addEventListener('click', function () {
          var s2 = saveSet(), pool = aiScope(t, d, s2);
          if (!s2.units.length) { st.textContent = 'เลือกอย่างน้อย 1 หัวข้อย่อย'; return; }
          if (s2.eng === 'claude' && C.ai.room) {
            st.innerHTML = 'ห้องฝึกโพยหมอใน Claude เปิดได้ที่ <a href="#/account">หน้าบัญชี</a>' + (keyOK() ? '' : ' (ปุ่มจะขึ้นเมื่อเข้าสู่ระบบและยืนยันเครื่องนี้แล้ว)') + ' — เลือกหัวข้อ “' + esc(t.title) + '” ในนั้น · ทำเสร็จกด “ส่งไปเว็บ” หรือ “🌐 Update for all” โจทย์จะมาอยู่ใน <a href="#/topics/' + t.id + '/practice?m=bank">คลังโจทย์</a> · <button class="linkbtn" type="button" id="aiChat">เปิดเป็นแชทธรรมดาแทน</button>';
            document.getElementById('aiChat').addEventListener('click', function () {
              var pm = aiPrompt(t, null, s2, [], true, pool);
              try { navigator.clipboard.writeText(pm).catch(function () { }); } catch (er) { }
              window.open('https://claude.ai/new?q=' + encodeURIComponent(pm), '_blank', 'noopener');
              st.textContent = 'เปิดแชท Claude แล้ว · คัดลอกคำสั่งไว้ให้ด้วย (โจทย์ในแชทธรรมดาส่งกลับเว็บไม่ได้)';
            });
            return;
          }
          if (s2.eng === 'claude') {
            var pmt = aiPrompt(t, null, s2, [], true, pool);
            try { navigator.clipboard.writeText(pmt).catch(function () { }); } catch (er) { }
            window.open('https://claude.ai/new?q=' + encodeURIComponent(pmt), '_blank', 'noopener');
            st.textContent = 'เปิด Claude ในแท็บใหม่แล้ว · คัดลอกคำสั่งไว้ให้ด้วย ถ้าแชทไม่ขึ้นข้อความให้วางเอง'; return;
          }
          var k = LS.get('apikey', '');
          if (!k) { st.innerHTML = 'ใส่ API key ที่ <a href="#/account">หน้าบัญชี</a> ก่อน'; return; }
          LS.set('model', document.getElementById('tmodel').value); st.textContent = '';
          AIQ.t = t.id; AIQ.run = Date.now(); AIQ.nq = 0; AIQ.ok = 0; AIQ.next = null; AIQ.nextP = null; AIQ.cur = null;
          aiShowNext(t, d);
        });
        qbox.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || b.disabled) return;
          if (b.hasAttribute('data-ap') && AIQ.cur && AIQ.cur.pick == null) {
            var q = AIQ.cur; q.pick = +b.getAttribute('data-ap');
            var good = 'ABCDE'.charAt(q.pick) === q.answer; if (good) AIQ.ok++;
            var pr2 = tprog('topicq', t.id); pr2.n = (pr2.n || 0) + 1; pr2.ok = (pr2.ok || 0) + (good ? 1 : 0);
            pr2.h = (pr2.h || []).concat([{ s: q.stem.slice(0, 160), u: q.u, r: good ? 1 : 0 }]).slice(-40); tprogSave('topicq', t.id, pr2);
            var bx = tbQ(q); bx.via = 'web'; bx.src = 'mine'; bx.at = Date.now(); bx.my = [[q.pick, good ? 1 : 0, Date.now()]]; tbPut(bx);
            aiPaint(t);
          } else if (b.hasAttribute('data-ufa')) { updateForAll(t.id);
          } else if (b.hasAttribute('data-anext')) { AIQ.nq += AIQ.cur && AIQ.cur.pick != null ? 1 : 0; aiShowNext(t, d); }
        });
      }
    };
  }


  /* =========================================================
     คลังโจทย์ของ Random Topic Summary
     - คลังของฉัน: localStorage poy-tbank {id: โจทย์} + บัญชี Firestore poymor/<uid>/tbank/<id> (ทีละข้อ)
       ได้มาจาก: โจทย์ AI ที่ทำในเว็บด้วย API key · ลิงก์ #tbank= จากห้องฝึกใน Claude (ปุ่ม "ส่งไปเว็บ")
     - คลังรวมจากทุกคน: Firestore poymor_shared/<หัวข้อ>/items/<id> {d, ts, by} — ปุ่ม 🌐 Update for all
       (ในเว็บต้องเข้าสู่ระบบ ยังไม่เข้า = เก็บรอใน poy-tbank-pend แล้วแชร์ทันทีที่เข้าสู่ระบบ)
     ========================================================= */
  var TBANK_MAX_LINK = 40;
  function tbAll() { return rawGet('tbank', {}) || {}; }
  function tbOf(tid) { var a = tbAll(); return Object.keys(a).map(function (k) { return a[k]; }).filter(function (x) { return x && x.t === tid; }).sort(function (p, q) { return (p.at || 0) - (q.at || 0); }); }
  function tbNewId() { return 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  var tbDirty = {}, tbT = null;
  function tbPut(x) {
    var a = tbAll(); x.ts = Date.now(); a[x.id] = x; rawSet('tbank', a);
    tbDirty[x.id] = 1; clearTimeout(tbT); tbT = setTimeout(tbFlush, 1500);
  }
  function tbCol() { return FB.fs.collection(FB.db, 'poymor', FB.user.uid, 'tbank'); }
  function tbFlush() {
    if (!FB || !FB.user) return;
    var a = tbAll(), ids = Object.keys(tbDirty); tbDirty = {};
    ids.forEach(function (id) {
      if (!a[id]) return;
      FB.fs.setDoc(FB.fs.doc(tbCol(), id), { d: JSON.stringify(a[id]), ts: a[id].ts || Date.now() }).catch(function (e) { console.warn('tbank', e); tbDirty[id] = 1; });
    });
  }
  /* เข้าสู่ระบบแล้ว: รวมคลังในบัญชีกับในเครื่อง (ใหม่กว่าชนะ) แล้วแชร์ข้อที่รอแชร์ */
  function tbPull() {
    if (!FB || !FB.user) return;
    FB.fs.getDocs(tbCol()).then(function (snap) {
      var a = tbAll(), rts = {}, changed = false;
      snap.forEach(function (doc) {
        var v; try { v = JSON.parse(doc.data().d); } catch (e) { return; }
        if (!v || !v.id) return; rts[v.id] = v.ts || 0;
        if (!a[v.id] || (v.ts || 0) > (a[v.id].ts || 0)) { a[v.id] = v; changed = true; }
      });
      rawSet('tbank', a);
      Object.keys(a).forEach(function (id) { if ((a[id].ts || 0) > (rts[id] || 0)) tbDirty[id] = 1; });
      tbFlush();
      tbFlushPend();
      if (changed && route().name === 'topics') render(true);
    }).catch(function (e) { console.warn('tbank pull', e); });
  }
  function tbQ(x) { return { id: x.id, t: x.t, u: x.u, up: x.up, ut: x.ut, stem: x.stem, options: x.options, answer: x.answer, explanation: x.explanation, tags: x.tags || [], lv: x.lv, via: x.via || '', at: x.at || 0 }; }
  function tbUnshared(tid) { return tbOf(tid).filter(function (x) { return !x.shared && x.src !== 'shared' && x.stem && x.options; }); }

  /* ----- คลังรวมจากทุกคน ----- */
  var SH = {};   /* หัวข้อ → { list, t, err, L } */
  function shLoad(tid, force) {
    var s = SH[tid] || (SH[tid] = { list: [], t: 0, err: '', L: false });
    if (s.L || (s.t && !force)) return s;
    if (!FB) { if (!fbOn() || fbFail) { s.err = fbOn() ? 'เชื่อมต่อฐานข้อมูลไม่ได้' : 'ยังไม่ได้ตั้งค่าบัญชี'; s.t = Date.now(); } return s; }
    s.L = true;
    FB.fs.getDocs(FB.fs.collection(FB.db, 'poymor_shared', tid, 'items')).then(function (snap) {
      var L = [];
      snap.forEach(function (doc) { var x = doc.data(), v; try { v = JSON.parse(x.d); } catch (e) { return; } if (v && v.stem && v.options) { v.sid = doc.id; v.by = x.by; v.sts = x.ts || 0; L.push(v); } });
      s.list = L.sort(function (p, q) { return p.sts - q.sts; }); s.err = '';
    }).catch(function (e) { console.warn('shared', e); s.err = errMsg(e); }).then(function () {
      s.L = false; s.t = Date.now();
      var r = route(); if (r.name === 'topics' && r.args[0] === tid && r.args[1] === 'practice') render(true);
    });
    return s;
  }
  function tbPendGet() { return rawGet('tbank-pend', {}) || {}; }
  function shareUpload(tid, ids) {
    var a = tbAll(); ids = ids.filter(function (id) { return a[id]; });
    if (!ids.length) return Promise.resolve(0);
    if (!FB || !FB.user) {
      var p = tbPendGet(); p[tid] = (p[tid] || []).concat(ids).filter(function (v, i, arr) { return arr.indexOf(v) === i; }); rawSet('tbank-pend', p);
      return Promise.resolve(-ids.length);
    }
    var n = 0, err = '';
    return Promise.all(ids.map(function (id) {
      var x = a[id];
      return FB.fs.setDoc(FB.fs.doc(FB.db, 'poymor_shared', tid, 'items', id), { d: JSON.stringify(tbQ(x)), ts: Date.now(), by: FB.user.uid })
        .then(function () { x.shared = Date.now(); tbPut(x); n++; })
        .catch(function (e) { console.warn('share', e); err = errMsg(e); });
    })).then(function () {
      if (!n && err) toast('แชร์ไม่สำเร็จ: ' + err + (/permission/i.test(err) ? ' — ตรวจ Firestore rules' : ''));
      if (n) shLoad(tid, true);
      return n;
    });
  }
  function tbFlushPend() {
    var p = tbPendGet(), tids = Object.keys(p); if (!tids.length || !FB || !FB.user) return;
    rawSet('tbank-pend', {});
    Promise.all(tids.map(function (tid) { return shareUpload(tid, p[tid] || []); })).then(function (ns) {
      var n = ns.reduce(function (s, v) { return s + Math.max(0, v); }, 0);
      if (n) toast('แชร์โจทย์ให้ทุกคนแล้ว ' + n + ' ข้อ');
    });
  }
  function updateForAll(tid) {
    var ids = tbUnshared(tid).map(function (x) { return x.id; });
    if (!ids.length) { toast('ไม่มีโจทย์ใหม่ที่ยังไม่ได้แชร์'); return; }
    shareUpload(tid, ids).then(function (n) {
      if (n < 0) { toast('เข้าสู่ระบบก่อน แล้วระบบจะแชร์ให้ทุกคนทันที'); location.hash = '#/account'; }
      else if (n) { toast('แชร์โจทย์ให้ทุกคนแล้ว ' + n + ' ข้อ'); render(true); }
    });
  }
  function ufaHTML(tid) {
    var n = tbUnshared(tid).length; if (!n || !fbOn()) return '';
    return '<div class="ufa"><button class="btn ghost" type="button" data-ufa="' + esc(tid) + '">🌐 Update for all (' + n + ')</button><span class="note">แชร์โจทย์ที่ AI สร้างในหัวข้อนี้ขึ้นคลังรวม ให้ทุกคน ทุกเครื่อง เห็น — ไม่รวมคำตอบของคุณ</span></div>';
  }

  /* ----- ลิงก์ #tbank= จากห้องฝึกใน Claude: z.<base64url ของ deflate-raw(JSON)> · {v:1, q:[โจทย์…], s:1 = แชร์ให้ทุกคนด้วย} ----- */
  function ub64(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function unpackStr(t) {
    var k = t.slice(0, 2), u = ub64(t.slice(2));
    if (k === 'z.') return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(function (b) { return new TextDecoder().decode(b); });
    return Promise.resolve(new TextDecoder().decode(u));
  }
  function tbBoot() {
    var m = /[#&]tbank=([zj]\.[A-Za-z0-9_-]+)/.exec(location.hash || ''); if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search + '#/topics'); } catch (e) { location.hash = '#/topics'; }
    unpackStr(m[1]).then(function (s) {
      var b = JSON.parse(s), qs = (b && b.q) || [], a = tbAll(), byT = {}, n = 0;
      qs.forEach(function (q) {
        if (!q || !q.id || !q.t || !q.stem || !Array.isArray(q.options)) return;
        var old = a[q.id], mine = (old && old.my || []).concat(q.my || []);
        var seen = {}; mine = mine.filter(function (r) { var k = r.join(','); if (seen[k]) return false; seen[k] = 1; return true; });
        var x = Object.assign({}, old || {}, tbQ(q), { src: 'mine', via: 'claude', my: mine });
        if (old && old.shared) x.shared = old.shared;
        tbPut(x); a[x.id] = x; (byT[q.t] = byT[q.t] || []).push(x.id); n++;
      });
      var tids = Object.keys(byT), first = tids[0];
      if (!n) { toast('ลิงก์นี้ไม่มีโจทย์ที่นำเข้าได้'); return; }
      if (b.s) {
        Promise.all(tids.map(function (tid) { return shareUpload(tid, byT[tid]); })).then(function (ns) {
          var up = ns.reduce(function (s2, v) { return s2 + Math.max(0, v); }, 0), wait = ns.some(function (v) { return v < 0; });
          toast(wait ? 'เก็บโจทย์ ' + n + ' ข้อแล้ว — เข้าสู่ระบบเพื่อแชร์ให้ทุกคน (แชร์ให้ทันทีที่เข้า)' : 'เก็บโจทย์ ' + n + ' ข้อ และแชร์ให้ทุกคนแล้ว ' + up + ' ข้อ');
          if (wait) location.hash = '#/account';
        });
      } else toast('เก็บโจทย์จาก Claude เข้าคลังของคุณแล้ว ' + n + ' ข้อ');
      if (!b.s || (FB && FB.user)) location.hash = '#/topics/' + first + '/practice?m=bank';
    }).catch(function (e) { console.warn('tbank link', e); toast('เปิดลิงก์โจทย์ไม่สำเร็จ — ลองกดส่งจาก Claude ใหม่'); });
  }

  /* ----- หน้า "คลังโจทย์" ของหัวข้อ + ตัวทำโจทย์ ----- */
  var BQ = { t: null, list: [], i: 0, ok: 0, label: '' };
  function bqStart(t, list, label) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    BQ = { t: t.id, list: a.map(function (x) { return Object.assign({}, x, { pick: null }); }), i: 0, ok: 0, label: label };
    render(true);
    setTimeout(function () { var el = document.getElementById('bqQ'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 30);
  }
  function lastOk(x) { var m = x.my || []; return m.length ? !!m[m.length - 1][1] : null; }
  function bqHTML(t) {
    if (BQ.t !== t.id || !BQ.list.length) return '<div class="empty"><p class="k" style="font-size:20px">เลือกชุดที่จะทำ</p><p class="muted">โจทย์จะขึ้นตรงนี้ทีละข้อ</p></div>';
    if (BQ.i >= BQ.list.length) return '<div class="sheet q"><p class="k" style="font-size:22px">จบชุดแล้ว</p><p>' + esc(BQ.label) + ' · ถูก ' + BQ.ok + ' / ' + BQ.list.length + ' ข้อ</p></div>';
    var q = BQ.list[BQ.i], L = 'ABCDE', done = q.pick != null, ai = L.indexOf(q.answer);
    return '<p class="note">' + esc(BQ.label) + ' · ข้อ ' + (BQ.i + 1) + ' / ' + BQ.list.length + ' · ถูก ' + BQ.ok + '</p>' +
      '<article class="sheet q"><div style="display:flex;flex-wrap:wrap;gap:6px">' + [q.ut].concat(q.tags || []).filter(Boolean).slice(0, 3).map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + '</div>' +
      '<p lang="en">' + esc(q.stem) + '</p><div style="display:flex;flex-direction:column;gap:2px" lang="en">' +
      q.options.map(function (op, j) {
        var cls = done ? (j === ai ? ' ok' : j === q.pick ? ' bad' : '') : '';
        return '<button class="choice' + cls + '" type="button" data-bp="' + j + '"' + (done ? ' disabled' : '') + '><b>' + L[j] + '</b><span>' + esc(String(op).replace(/^[A-E][.)]\s*/, '')) + '</span></button>';
      }).join('') + '</div>' +
      (done ? '<div class="explain"><p class="k" style="font-weight:500;color:' + (q.pick === ai ? 'var(--moss)' : 'var(--sienna-dk)') + '">' + (q.pick === ai ? 'ถูก' : 'ยังไม่ถูก') + ' · เฉลย ' + esc(L[ai] || q.answer) + '</p>' + rich(q.explanation) +
        (q.up ? '<p style="margin-top:4px"><a class="chip" href="#/topics/' + t.id + '/sum/' + q.up + '?to=u' + q.u + '">ดูสรุปส่วนนี้ (หน้า ' + q.up + ')</a></p>' : '') + '</div>' : '') +
      '</article>' + (done ? '<div class="qnav"><span></span><button class="btn" type="button" data-bnext>' + (BQ.i + 1 < BQ.list.length ? 'ข้อต่อไป →' : 'ดูผล') + '</button></div>' : '');
  }
  function bqAnswer(t, j) {
    var q = BQ.list[BQ.i]; if (!q || q.pick != null) return;
    q.pick = j; var good = 'ABCDE'.charAt(j) === q.answer; if (good) BQ.ok++;
    var a = tbAll(), x = a[q.id];
    if (!x) x = Object.assign(tbQ(q), { src: 'shared', shared: q.sts || Date.now(), my: [] });  /* ข้อจากคลังรวม: ตอบแล้วเก็บเข้าคลังของฉัน */
    x.my = (x.my || []).concat([[j, good ? 1 : 0, Date.now()]]); tbPut(x);
    var el = document.getElementById('bqQ'); if (el) el.innerHTML = bqHTML(t);
  }
  function bankPage(t, d, head, tabs) {
    var mine = tbOf(t.id), sh = shLoad(t.id), shL = sh.list;
    var a = tbAll(), shTodo = shL.filter(function (x) { return !a[x.id]; });
    var wrong = mine.filter(function (x) { return lastOk(x) === false; }), fresh = mine.filter(function (x) { return !(x.my || []).length; });
    var nWeb = mine.filter(function (x) { return x.via === 'web'; }).length, nCl = mine.filter(function (x) { return x.via === 'claude'; }).length, nSh = mine.filter(function (x) { return x.src === 'shared'; }).length;
    var shBox = '<div class="sheet bk"><span class="label">ทุกคน</span><h3>🌐 คลังรวมจากทุกคน</h3>' +
      (!fbOn() ? '<p class="muted">ยังไม่ได้ตั้งค่าบัญชีของเว็บ</p>' :
        sh.err ? '<p class="warn">โหลดคลังรวมไม่ได้ (' + esc(sh.err) + ')' + (/permission/i.test(sh.err) ? ' — ตรวจ Firestore rules' : '') + '</p>' :
        !sh.t ? '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังโหลดคลังรวม…</p>' :
        !shL.length ? '<p class="muted">ยังไม่มีโจทย์ในคลังรวม — กด 🌐 Update for all ในห้องฝึกใน Claude หรือในหน้านี้ เพื่อแชร์โจทย์ที่ AI สร้างขึ้นมาที่นี่</p>' :
        '<p class="muted">โจทย์ที่ AI สร้างและมีคนแชร์ไว้ ' + shL.length + ' ข้อ · ยังไม่เคยทำ ' + shTodo.length + ' ข้อ — ตอบแล้วจะเก็บเข้าคลังของคุณ</p>' +
        '<div class="bkact"><button class="btn ghost" type="button" data-bs="shall">ทำทั้งหมด</button><button class="btn" type="button" data-bs="shnew"' + (shTodo.length ? '' : ' disabled') + '>ทำข้อที่ยังไม่เคยทำ (' + shTodo.length + ')</button></div>') + '</div>';
    var myBox = '<div class="sheet bk"><span class="label">เฉพาะคุณ</span><h3>คลังของฉัน</h3>' +
      (!mine.length ? '<p class="muted">ยังไม่มีโจทย์ — โจทย์ที่ทำในหน้า “AI ออกโจทย์ทีละข้อ” ด้วย API key จะเก็บไว้ที่นี่เอง และโจทย์ที่ทำในห้องฝึกใน Claude ส่งมาได้ด้วยปุ่ม “ส่งไปเว็บ”</p>' :
        '<p class="muted">' + mine.length + ' ข้อ · ทำในเว็บ ' + nWeb + ' · จาก Claude ' + nCl + (nSh ? ' · จากคลังรวม ' + nSh : '') + ' · ล่าสุดตอบผิด ' + wrong.length + ' · ยังไม่เคยตอบ ' + fresh.length + '</p>' +
        '<div class="bkact"><button class="btn ghost" type="button" data-bs="all">ทำทั้งหมด</button><button class="btn ghost" type="button" data-bs="wrong"' + (wrong.length ? '' : ' disabled') + '>ทำข้อที่ผิด (' + wrong.length + ')</button>' +
        (fresh.length ? '<button class="btn ghost" type="button" data-bs="fresh">ข้อที่ยังไม่เคยตอบ (' + fresh.length + ')</button>' : '') + '</div>') +
      ufaHTML(t.id) + (FB && FB.user ? '' : '<p class="note">เข้าสู่ระบบเพื่อให้คลังของฉันตามไปทุกเครื่อง</p>') + '</div>';
    return {
      title: 'คลังโจทย์ — ' + t.title, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:20px">' + tabs +
        '<div class="bkgrid">' + shBox + myBox + '</div><div id="bqQ" class="aiq" aria-live="polite">' + bqHTML(t) + '</div></section>',
      after: function () {
        var root = app.querySelector('.bkgrid').parentNode;
        root.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || b.disabled) return;
          var k = b.getAttribute('data-bs');
          if (k === 'shall') bqStart(t, shL, 'คลังรวม · ทั้งหมด');
          else if (k === 'shnew') bqStart(t, shTodo, 'คลังรวม · ข้อที่ยังไม่เคยทำ');
          else if (k === 'all') bqStart(t, mine, 'คลังของฉัน · ทั้งหมด');
          else if (k === 'wrong') bqStart(t, wrong, 'คลังของฉัน · ข้อที่ผิด');
          else if (k === 'fresh') bqStart(t, fresh, 'คลังของฉัน · ข้อที่ยังไม่เคยตอบ');
          else if (b.hasAttribute('data-ufa')) updateForAll(t.id);
          else if (b.hasAttribute('data-bp')) bqAnswer(t, +b.getAttribute('data-bp'));
          else if (b.hasAttribute('data-bnext')) { BQ.i++; var el = document.getElementById('bqQ'); if (el) { el.innerHTML = bqHTML(t); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
        });
      }
    };
  }

  PAGES._404 = function () {
    return { title: 'ไม่พบหน้า', html: '<section class="wrap phead"><div style="display:flex;flex-direction:column;gap:14px"><h1 style="font-size:44px">ไม่พบหน้านี้</h1><a class="btn ghost" href="#/" style="align-self:flex-start">กลับหน้าแรก</a></div></section>' };
  };

  /* =========================================================
     บัญชีของฉัน
     ========================================================= */
  PAGES.account = function () {
    var head = '<section class="wrap phead" style="padding-bottom:24px"><div style="display:flex;flex-direction:column;gap:14px"><span class="label">บัญชี</span><h1 style="font-size:clamp(38px,5vw,60px)">บัญชีของฉัน</h1></div></section>';
    var box = function (inner) { return head + '<section class="wrap" style="padding-bottom:80px"><div class="sheet" style="max-width:560px;padding:clamp(22px,4vw,36px);display:flex;flex-direction:column;gap:16px">' + inner + '</div></section>'; };
    if (!fbOn()) return { title: 'บัญชี', html: box('<p>ยังไม่ได้ตั้งค่า Firebase — ข้อมูลบันทึกในเบราว์เซอร์นี้อย่างเดียว</p>') };
    if (!FB) return { title: 'บัญชี', html: box(fbFail ? '<p>เชื่อมต่อระบบบัญชีไม่ได้ ตรวจอินเทอร์เน็ตแล้วรีเฟรชหน้า ระหว่างนี้ใช้งานได้ตามปกติ (บันทึกในเครื่อง)</p>' : '<p class="muted"><span class="spin" aria-hidden="true"></span> กำลังเชื่อมต่อระบบบัญชี…</p>') };
    var syncList = '<ul class="muted" style="font-size:15px"><li>หน้าที่อ่านค้าง</li><li>ข้อสอบ AI ชุดล่าสุดและคำตอบ</li><li>ค่าที่เลือกในห้องสอบ (ระดับ จำนวนข้อ วิธีใช้ AI รุ่น)</li><li>ตั้งค่าการสอบ NL &amp; Compre (วันสอบ รูปแบบ จำนวน เวลา)</li><li>Random Topic Summary: หัวข้อที่เลือกฝึก คะแนน คำตอบข้อสอบในสรุป และคลังโจทย์ของฉัน</li></ul><p class="note">API key ไม่ซิงก์ — อยู่ในเบราว์เซอร์ที่ใส่ไว้เท่านั้น</p>';
    if (FB.user) {
      var st = syncState === 'error' ? '<p class="warn">ซิงก์ไม่สำเร็จ: ' + esc(authErr) + ' — ข้อมูลยังบันทึกในเครื่องนี้</p>'
        : syncState === 'saving' ? '<p class="info"><span class="spin" aria-hidden="true"></span> กำลังบันทึก…</p>' : '<p class="info">บันทึกในบัญชีแล้ว · เปิดจากเครื่องไหนก็ได้</p>';
      return {
        title: 'บัญชี', html: box('<div><span class="label">เข้าสู่ระบบเป็น</span><p class="k" style="font-size:24px;margin-top:4px">' + esc(who(FB.user)) + '</p></div>' + st +
          (devTrusted() ? '' : '<div class="sheet" style="padding:16px 18px;display:flex;flex-direction:column;gap:10px"><p>เครื่องนี้ล็อกอินอยู่ แต่ยังไม่ได้ยืนยันในโพยหมอ จึงต้องใส่รหัสทุกครั้งที่เปิดแท็บใหม่</p><button class="btn ghost" type="button" id="trust" style="align-self:flex-start">ยืนยันเข้าสู่ระบบในโพยหมอ (เครื่องนี้ไม่ต้องใส่รหัสอีก)</button></div>') +
          (keyOK() && C.ai.room ? '<details class="sheet acf" id="roomCard" data-acf="room"' + (LS.get('acf', {}).room ? ' open' : '') + '><summary><b class="k">✦ เปิดใน Claude</b><span class="muted">ฟรี ใช้บัญชี Claude</span></summary><div class="acfb"><p>ห้องฝึกโพยหมอ — AI ออกโจทย์ Random Topic Summary ทีละข้อ ใช้ได้ฟรีด้วยบัญชี Claude ของคุณ ไม่ต้องใช้ API key</p>' +
            '<a class="btn" href="' + esc(C.ai.room) + '" target="_blank" rel="noopener" style="align-self:flex-start">เปิดห้องฝึกโพยหมอใน Claude ↗</a></div></details>' : '') +
          (keyOK() ? '<details class="sheet acf" id="keyCard" data-acf="key"' + (LS.get('acf', {}).key ? ' open' : '') + '><summary><b class="k">🔑 Anthropic API key</b><span class="muted">' + (LS.get('apikey', '') ? 'ใส่แล้ว' : 'ยังไม่ได้ใส่') + '</span></summary><div class="acfb"><p>ใส่ที่นี่ที่เดียว ใช้กับทุกส่วนที่ต้องใช้ AI ในโพยหมอ รวมคลัง NL และ Compre</p>' +
            '<input id="akey" type="password" class="field" placeholder="sk-ant-…" autocomplete="off" spellcheck="false" aria-label="Anthropic API key" value="' + esc(keyDraft != null ? keyDraft : LS.get('apikey', '')) + '">' +
            '<div style="display:flex;flex-wrap:wrap;gap:10px"><button class="btn" type="button" id="aksave">บันทึก key</button>' + (LS.get('apikey', '') ? '<button class="btn ghost" type="button" id="akdel">ลบ key</button>' : '') + '</div>' +
            '<p class="note">key เก็บไว้ในเบราว์เซอร์นี้เท่านั้น ไม่ส่งไปที่อื่นนอกจาก api.anthropic.com · คิดเงินตามการใช้งานจากบัญชี API ของคุณ</p></div></details>' : '') +
          '<div><span class="label">สิ่งที่ซิงก์ข้ามเครื่อง</span>' + syncList + '</div>' +
          '<label class="ck"><input type="checkbox" id="wipe"><span>ลบข้อมูลออกจากเครื่องนี้ด้วยตอนออกจากระบบ <span class="muted">(แนะนำถ้าเป็นเครื่องคนอื่น — ข้อมูลยังอยู่ในบัญชี)</span></span></label>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn" href="#/">กลับหน้าแรก</a><button class="btn ghost" type="button" id="out">ออกจากระบบ</button></div>'),
        after: function () {
          var tb = document.getElementById('trust'), ks = document.getElementById('aksave'), kd = document.getElementById('akdel');
          /* กล่อง AI พับ / กางได้ — เครื่องนี้จำไว้ว่าเปิดหรือพับอยู่ */
          app.querySelectorAll('[data-acf]').forEach(function (d) { d.addEventListener('toggle', function () { var o = LS.get('acf', {}); o[d.getAttribute('data-acf')] = d.open ? 1 : 0; LS.set('acf', o); }); });
          if (ks) ks.addEventListener('click', function () {
            var k = document.getElementById('akey').value.trim();
            if (!/^sk-/.test(k)) { toast('key ควรขึ้นต้นด้วย sk-'); return; }
            keyDraft = null; LS.set('apikey', k); toast('บันทึก API key แล้ว'); render(true);
          });
          if (ks) document.getElementById('akey').addEventListener('input', function () { keyDraft = this.value; });
          if (kd) kd.addEventListener('click', function () { keyDraft = null; LS.del('apikey'); toast('ลบ API key แล้ว'); render(true); });
          if (tb) tb.addEventListener('click', function () { markTrusted(); toast('จำเครื่องนี้แล้ว ไม่ต้องใส่รหัสอีก'); render(true); });
          document.getElementById('out').addEventListener('click', function () {
            var wipe = document.getElementById('wipe').checked;
            keyDraft = null; pushNow().then(function () { return FB.au.signOut(FB.auth); }).then(function () {
              if (wipe) { SYNC_KEYS.concat(['ts', 'apikey']).forEach(function (k) { LS.del(k); }); }
              toast('ออกจากระบบแล้ว'); location.hash = '#/';
            });
          });
        }
      };
    }
    return {
      title: 'เข้าสู่ระบบ', html: box(
        '<p>ไม่บังคับ — เข้าสู่ระบบเพื่อบันทึกในบัญชี แล้วใช้ได้หลายเครื่อง สิ่งที่ทำไว้ในเครื่องนี้จะรวมเข้าบัญชีให้</p>' +
        '<p class="info">ใช้บัญชีเดียวกับคลังข้อสอบเก่า MDCU ได้เลย</p>' +
        '<button class="btn" type="button" id="gIn">เข้าสู่ระบบด้วย Google</button>' +
        '<p class="note">ถ้าเปิดจากในแอป LINE/IG แล้วกด Google ไม่ได้ ให้เปิดลิงก์ใน Safari/Chrome หรือใช้ชื่อผู้ใช้ด้านล่าง</p>' +
        '<div class="label" style="border-top:1px dashed var(--rule);padding-top:16px">หรือใช้ชื่อผู้ใช้ / อีเมล</div>' +
        '<label class="sr" for="em">ชื่อผู้ใช้หรืออีเมล</label><input class="field" id="em" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ชื่อผู้ใช้ (a-z, 0-9) หรืออีเมล">' +
        '<label class="sr" for="pw">รหัสผ่าน</label><input class="field" id="pw" type="password" autocomplete="current-password" placeholder="รหัสผ่าน (อย่างน้อย 6 ตัว)">' +
        '<p class="warn" id="err"' + (authErr ? '' : ' hidden') + '>' + esc(authErr) + '</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><button class="btn" type="button" id="eIn">เข้าสู่ระบบ</button><button class="btn ghost" type="button" id="eUp">สมัครใหม่</button><button class="chip" type="button" id="eReset" style="margin-left:auto">ลืมรหัสผ่าน</button></div>' +
        '<a class="chip" href="#/" style="align-self:flex-start">ใช้งานโดยไม่เข้าสู่ระบบ</a>'),
      after: function () {
        var A = FB.au, el = function (id) { return document.getElementById(id); };
        function err(m) { authErr = m; el('err').textContent = m; el('err').hidden = !m; }
        function cred(fn) { err(''); var e; try { e = toEmail(el('em').value); } catch (x) { err(errMsg(x)); return; } fn(FB.auth, e, el('pw').value).then(markTrusted).catch(function (x) { err(errMsg(x)); }); }
        el('gIn').addEventListener('click', function () {
          err(''); var p = new A.GoogleAuthProvider();
          A.signInWithPopup(FB.auth, p).then(markTrusted).catch(function (e) {
            if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].indexOf(e.code) >= 0) A.signInWithRedirect(FB.auth, p).catch(function (e2) { err(errMsg(e2)); });
            else err(errMsg(e));
          });
        });
        el('eIn').addEventListener('click', function () { cred(A.signInWithEmailAndPassword); });
        el('eUp').addEventListener('click', function () { cred(A.createUserWithEmailAndPassword); });
        el('eReset').addEventListener('click', function () {
          var v = el('em').value.trim();
          if (v.indexOf('@') < 0) { err('รีเซ็ตรหัสได้เฉพาะบัญชีที่สมัครด้วยอีเมล — ใส่อีเมลแล้วกดอีกครั้ง'); return; }
          A.sendPasswordResetEmail(FB.auth, v).then(function () { err('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว'); }).catch(function (e) { err(errMsg(e)); });
        });
      }
    };
  };

  /* =========================================================
     ค้นทั้งเว็บ (#/search?q=) — ช่องค้นบนสุด
     ค้นใน: Medical Soil (ทุกแท็บ รวมฉบับที่แก้ในเว็บ) · Symptomatology · Pocket Medicine · Survival Guide GP · 1000 MAI · ติว NL (สรุป, blueprint, บอร์ด) ·
            ข้อสอบเก่า NL/Compre · Random Topic Summary · Approach · โน้ตของฉัน
     เรียงตามความเกี่ยวข้อง: ชื่อเรื่อง > แท็ก > เนื้อหา (นับจำนวนครั้ง) + ครบทุกคำ + ตรงทั้งวลี
     คำที่เกี่ยวข้อง: แท็กสถาบัน (จุฬา = MDCU …) · สะกดใกล้เคียง · AI (ถ้าใส่ API key ไว้) ขยายเป็นคำที่เกี่ยวข้องทางการแพทย์
     ========================================================= */
  var SRCH = { bank: null, bankL: false, ai: {} };
  var TAG_ALIAS = [
    [['จุฬา', 'จุฬาฯ', 'จุฬาลงกรณ์', 'chula', 'mdcu', 'cu'], ['mdcu', 'จุฬาฯ']],
    [['ศิริราช', 'si', 'siriraj', 'sirirat', 'มหิดล'], ['si', 'ศิริราช']],
    [['preclinic', 'pre-clinic', 'พรีคลินิก'], ['preclinic']],
    [['clinic', 'คลินิก'], ['clinic']],
    [['โน้ต', 'note', 'notes'], ['โน้ต']],
    [['ศัลย', 'ศัลย์', 'ศัลยกรรม', 'เซิร์จ', 'เซิจ', 'surgery', 'surg', 'gen sx', 'subspe'], ['sx y4']],
    [['เมด', 'เม็ด', 'อายุร', 'อายุรกรรม', 'medicine', 'internal med'], ['med y4']],
    [['เพด', 'เพดส์', 'กุมาร', 'กุมารเวช', 'กุมารเวชศาสตร์', 'pediatrics', 'peds'], ['ped y4']],
    [['ออบ', 'สูติ', 'นรีเวช', 'สูตินรี', 'สูติศาสตร์', 'obstetrics', 'ob', 'gyn', 'obgyn'], ['ob-gyn y4']],
    [['ออร์โธ', 'ออโธ', 'orthopedics'], ['ortho y5']],
    [['จักษุ', 'ตา', 'ophthalmology', 'ophthal'], ['eye y5']],
    [['โสต', 'หูคอจมูก', 'otolaryngology'], ['ent y5']],
    [['จิตเวช', 'ไซค์', 'psychiatry'], ['psych y5']],
    [['วิสัญญี', 'อะเนส', 'anesthesia', 'anesthesiology'], ['anes y5']],
    [['นิติเวช', 'forensic'], ['forensic y5']],
    [['ผิวหนัง', 'dermatology'], ['derm y5']],
    [['รังสี', 'radiology'], ['radio y5']],
    [['ฉุกเฉิน', 'emergency', 'er'], ['em y5']]
  ];
  var annVer = 0;
  function annAllNotes() {
    if (annAllNotes.v === annVer && annAllNotes.c) return annAllNotes.c;
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf('poy-ann:') === 0) { var k = key.slice(8); annGet(k).n.forEach(function (nt) { out.push({ k: k, nt: nt }); }); }
      }
    } catch (e) { }
    annAllNotes.c = out; annAllNotes.v = annVer;
    return out;
  }
  /* key ของกล่องเนื้อหา → ชื่อที่อ่านรู้เรื่อง + ลิงก์ */
  function annKeyInfo(k) {
    var i = k.indexOf(':'), p = k.slice(0, i), r = k.slice(i + 1), n, x;
    if (p === 'g' && (n = G.by[r])) return { label: 'Medical Soil › ' + gPath(n).map(function (y) { return y.title; }).join(' › '), href: gHref(n), c: gLook(n).c };
    if (p === 'y' && (x = syCh(r))) return { label: 'Symptomatology › ' + x.th, href: '#/kb/symp/' + x.id, c: syGroup(x).c };
    if (p === 'gp') { var gq = r.split(':'); x = gpFind(gq[0]); return { label: 'Medical Soil › Survival Guide GP › ' + (x ? x.t.t : gq[0]), href: '#/kb/gp/' + gq[0] + (gq[1] ? '?to=gp-s' + gq[1] : ''), c: x ? x.c.c : '#2F7466' }; }
    if (p === 'pm') { var pq = r.split(':'); x = pmFind(pq[0]); return { label: 'Medical Soil › Pocket Medicine › ' + (x ? x.t.t : pq[0]), href: '#/kb/pm/' + pq[0] + (pq[1] ? '?to=pm-s' + pq[1] : ''), c: x ? x.c.c : '#355A3A' }; }
    if (p === 'd' && (x = findDisease(r))) return { label: '1000 MAI › ' + x.name, href: dHref(x), c: x.sys.c };
    if (p === 'n') { x = (NLD.notes || []).filter(function (y) { return y.id === r; })[0]; return { label: 'ติว NL › สรุปเนื้อหา › ' + (x ? x.title : r), href: '#/nl/notes/' + encodeURIComponent(r), c: '#4A5560' }; }
    if (p === 'x') return { label: 'ติว NL › ' + r.toUpperCase(), href: '#/nl/x/' + r, c: '#4A5560' };
    if (p === 'b') return { label: 'ติว NL › บอร์ดประกาศ', href: '#/nl/board', c: '#4A5560' };
    if (p === 'c') { x = CLI.approaches.filter(function (y) { return y.id === r; })[0]; return { label: 'Medical Soil › Approach › ' + (x ? x.title : r), href: '#/kb/approach/' + r, c: '#5C7F3A' }; }
    if (p === 't') { var q = r.split(':'), t = (window.POY_TOPICS || []).filter(function (y) { return y.id === q[0]; })[0]; return { label: 'Random Topic Summary › ' + (t ? t.title : q[0]) + ' · หน้า ' + q[1], href: '#/topics/' + q[0] + '/sum/' + q[1], c: t ? t.c : '#2F7466' }; }
    return { label: k, href: '#/', c: '#8A8F86' };
  }
  function noteHref(k, id) { var h = annKeyInfo(k).href; return h + (h.indexOf('?') >= 0 ? '&' : '?') + 'note=' + encodeURIComponent(id); }
  /* โน้ตในขอบเขตของช่องค้นนั้น (test = เลือก key ที่อยู่ในขอบเขต) */
  function noteHits(test, q) {
    var ql = q.toLowerCase();
    return annAllNotes().filter(function (x) { return test(x.k) && (x.nt.t + ' ' + (x.nt.q || '')).toLowerCase().indexOf(ql) >= 0; });
  }
  function snipOf(text, words) {
    var tl = text.toLowerCase(), i = -1, w = '';
    words.some(function (x) { var j = tl.indexOf(x); if (j >= 0) { i = j; w = x; return true; } return false; });
    if (i < 0) return esc(text.slice(0, 140)) + (text.length > 140 ? '…' : '');
    var a = Math.max(0, i - 60);
    return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + w.length)) + '</mark>' + esc(text.slice(i + w.length, i + w.length + 90)) + '…';
  }
  function noteHitLinks(hits, q) {
    return hits.slice(0, 40).map(function (x) {
      var inf = annKeyInfo(x.k);
      return '<a href="' + noteHref(x.k, x.nt.id) + '"><span class="pn"><span class="rtype note">โน้ต</span></span><span><b>' + esc(inf.label) + '</b><small>' + snipOf(x.nt.t, [q.toLowerCase()]).replace(/\n/g, ' ') + (x.nt.q ? ' · <i>“' + esc(x.nt.q.slice(0, 60)) + '”</i>' : '') + '</small></span></a>';
    }).join('');
  }

  /* ---------- ดัชนี ---------- */
  function srchDocs() {
    var L = [];
    if (G.st === 'ready') G.nodes.forEach(function (n) {
      if (n.kind === 'sheets') return;
      var top = n.topN || n, lk = gLook(n);
      L.push({ type: 'content', title: n.title, path: 'Medical Soil › ' + gPath(n).slice(0, -1).map(function (y) { return y.title; }).join(' › '), text: gText(n), c: lk.c,
        tags: [top.title, lk.th, n.fcode || '', n.lv === 'clinic' ? 'clinic' : n.lv === 'pre' ? 'preclinic' : ''].concat((n.inst || []).reduce(function (a, k) { return a.concat(k, SRC[k] ? SRC[k][1] : ''); }, [])).concat((n.wards || []).length ? (n.wards || []).map(function (w) { var x = wardById(w); return x ? x.name : w; }) : n.area === 'pre' ? [WARD_NONE.name] : []).filter(Boolean), href: gHref(n), node: n });
    });
    (SYS_SEARCH.d || []).forEach(function (x) {
      var c = syCh(x.c); if (!c) return;
      L.push({ type: 'content', title: x.h, path: 'Symptomatology › ' + c.th, text: x.x, c: syGroup(c).c, tags: (x.b || ['si']).map(function (k) { return k === 'si' ? 'ศิริราช SI ตำราศิริราช' : k === 'yb' ? 'เล่มเหลือง จุฬาฯ + ศิริราช จุฬาฯ MDCU จุฬา ศิริราช SI ทั้งสองสถาบัน' : k === 'bb' ? 'Blackbook International Calgary' : k === 'tn' ? 'เอกสารคำสอน ภัณฑิลา วาณิชย์การ ศิริราช SI' : k === 'ts' ? 'เอกสารคำสอน สุชาย ศรีทิพยวรรณ Dysnatremia ศิริราช SI' : 'Claude'; }).concat([syGroup(c).t, c.en]), href: '#/kb/symp/' + c.id + '?to=' + (x.f ? 'f-' + x.f : 's-' + x.s) });
    });
    (PMS.d || []).forEach(function (x) {
      var p = pmFind(x.c); if (!p) return;
      L.push({ type: 'content', title: x.h ? p.t.t + ' › ' + x.h : p.t.t, path: 'Medical Soil › Pocket Medicine › ' + p.c.t, text: x.x, c: p.c.c, tags: ['Pocket Medicine', 'International', p.c.t, p.t.t], href: '#/kb/pm/' + x.c + '?to=pm-s' + x.s });
    });
    (GPS.d || []).forEach(function (x) {
      var p = gpFind(x.c); if (!p) return;
      L.push({ type: 'content', title: x.h ? p.t.t + ' › ' + x.h : p.t.t, path: 'Medical Soil › Survival Guide GP › ' + p.c.t, text: x.x, c: p.c.c, tags: ['Survival Guide GP', 'Team Side', 'GP', 'ศิริราช', 'SI', p.c.t, p.t.t], href: '#/kb/gp/' + x.c + '?to=gp-s' + x.s });
    });
    D.list.forEach(function (d) {
      var e = shPeek('d:' + d.id);
      L.push({ type: 'disease', title: d.name, path: '1000 MAI' + (d.no ? ' · No. ' + d.no : ''), c: d.sys.c,
        text: (d.aliases.join(' · ') + '\n' + (e ? htmlText(e.h) : d.brief + '\n' + d.fields.map(function (f) { return f.value ? f.label + ': ' + f.value : ''; }).join('\n'))),
        tags: d.systems.concat([d.ward, d.type, d.gen, d.icd]).concat(dWards(d).map(function (id) { return wardById(id).name; })).filter(Boolean), href: dHref(d) });
    });
    (NLD.notes || []).forEach(function (x) {
      var e = shPeek('n:' + x.id);
      L.push({ type: 'content', title: x.title, path: 'ติว NL & Compre › สรุปเนื้อหา' + (x.topic ? ' › ' + x.topic : ''), text: htmlText(e ? e.h : x.html || ''), c: '#4A5560',
        tags: (x.src || []).concat((x.src || []).map(function (s) { return s === 'MDCU' ? 'จุฬาฯ' : s === 'SI' ? 'ศิริราช' : s; })).concat((x.exams || []).map(function (s) { return s === 'nl' ? 'NL' : 'Compre'; })), href: '#/nl/notes/' + encodeURIComponent(x.id) });
    });
    ((BOARD && BOARD.list) || NLD.board || []).forEach(function (p) {
      L.push({ type: 'post', title: p.title, path: 'ติว NL & Compre › บอร์ดประกาศ', text: String(p.body || ''), c: '#4A5560',
        tags: (p.inst || []).concat((p.inst || []).map(function (s) { return s === 'MDCU' ? 'จุฬาฯ' : 'ศิริราช'; })).concat([p.tag === 'nl' ? 'NL' : p.tag === 'compre' ? 'Compre' : '']).filter(Boolean), href: '#/nl/board' });
    });
    (SRCH.bank || []).forEach(function (q, i) {
      var ex = ((C.nl && C.nl.exams) || []).filter(function (x) { return x.id === q.w; })[0];
      L.push({ type: 'exam', title: q.stem.slice(0, 110) + (q.stem.length > 110 ? '…' : ''), path: 'ข้อสอบเก่า ' + q.wn + ' · ' + q.set + (q.ro ? ' · ' + q.ro : ''), c: '#C9952E',
        text: q.stem + '\n' + q.opts + '\nเฉลย ' + q.key + '\n' + q.why, tags: [q.inst, q.inst === 'MDCU' ? 'จุฬาฯ' : q.inst === 'SI' ? 'ศิริราช' : '', q.wn, q.set].filter(Boolean), href: ex && ex.bank ? ex.bank : 'bank/' + q.b + '/', ext: true });
    });
    (window.POY_TOPICS || []).forEach(function (t) {
      var s = TD[t.id];
      if (!s || !s.data) return;
      tUnitsCached(t, s.data).forEach(function (u) {
        L.push({ type: 'content', title: u.title, path: 'Random Topic Summary › ' + t.title + ' · หน้า ' + u.p, text: u.text, c: t.c, tags: [t.title], href: uLink(t, u) });
      });
    });
    CLI.approaches.forEach(function (a) {
      var e = shPeek('c:' + a.id);
      L.push({ type: 'content', title: a.title, path: 'Medical Soil › Approach ตามอาการนำ', c: '#5C7F3A', tags: [a.group],
        text: e ? htmlText(e.h) : a.sub + '\n' + a.steps.map(function (s) { return s.title + ' ' + (s.html ? htmlText(s.html) : (s.links || []).map(function (l) { return l.join(' '); }).join(' ')); }).join('\n'), href: '#/kb/approach/' + a.id });
    });
    annAllNotes().forEach(function (x) {
      var inf = annKeyInfo(x.k);
      L.push({ type: 'note', title: x.nt.t.split('\n')[0].slice(0, 90), path: inf.label, text: x.nt.t + '\n' + (x.nt.q || ''), c: inf.c, tags: ['โน้ต'], href: noteHref(x.k, x.nt.id), quote: x.nt.q });
    });
    return L;
  }
  function srchLoadAll() {
    var wait = [];
    gLoad(); if (G.st !== 'ready' && G.st !== 'err') wait.push('สรุปจาก Doc');
    if (!SYS_SEARCH.d && !SYS_SEARCH.E) { wait.push('Symptomatology'); sySearchLoad(srchKick); }
    if (!PMS.d && !PMS.E) { wait.push('Pocket Medicine'); pmSearchLoad(srchKick); }
    if (!GPS.d && !GPS.E) { wait.push('Survival Guide GP'); gpSearchLoad(srchKick); }
    (window.POY_TOPICS || []).forEach(function (t) { var s = TD[t.id] || {}; if (!s.data && !s.dataE) { tLoad(t, 'data'); wait.push(t.title); } });
    if (!SRCH.bank && !SRCH.bankL) {
      SRCH.bankL = true;
      fetch('bank/qs.json?v=' + (window.POY_GDOC_V || 1), { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (j) { SRCH.bank = j; }, function () { SRCH.bank = []; }).then(srchKick);
    }
    if (!SRCH.bank) wait.push('ข้อสอบเก่า');
    if (D.loading) wait.push('1000 MAI');
    return wait;
  }
  function srchKick() { clearTimeout(srchKick.t); srchKick.t = setTimeout(function () { if (route().name === 'search') render(true); }, 150); }
  /* คำที่ใช้ค้น: คำเดิม + แท็กสถาบัน + สะกดใกล้เคียง + AI */
  function srchTerms(q, docs) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
    words.forEach(function (w) {
      var ex = [{ w: w, k: 1 }];
      TAG_ALIAS.forEach(function (a) { if (a[0].indexOf(w) >= 0) a[1].forEach(function (t) { if (t !== w) ex.push({ w: t, k: 1, tag: true }); }); });
      out.push({ q: w, ex: ex });
    });
    /* สะกดใกล้เคียง — เฉพาะคำภาษาอังกฤษที่ไม่เจอเลย */
    var vocab = null;
    out.forEach(function (o) {
      if (!/^[a-z][a-z0-9-]{3,}$/.test(o.q)) return;
      if (docs.some(function (d) { return d._t.indexOf(o.q) >= 0; })) return;
      if (!vocab) { vocab = {}; docs.forEach(function (d) { (d._t.match(/[a-z][a-z0-9-]{3,}/g) || []).forEach(function (v) { vocab[v] = 1; }); }); }
      var lim = o.q.length >= 7 ? 2 : 1, near = [];
      Object.keys(vocab).forEach(function (v) { if (Math.abs(v.length - o.q.length) <= lim && lev(v, o.q) <= lim) near.push(v); });
      near.slice(0, 6).forEach(function (v) { o.ex.push({ w: v, k: 0.7, near: true }); });
    });
    var ai = SRCH.ai[q.toLowerCase()];
    if (ai && ai.terms) ai.terms.forEach(function (t) { out.push({ q: t, ex: [{ w: t.toLowerCase(), k: 0.45, rel: true }], rel: true }); });
    return out;
  }
  function srchScore(d, terms, phrase) {
    var sc = 0, all = true, hitW = [], rel = [];
    terms.forEach(function (o) {
      var best = 0;
      o.ex.forEach(function (x) {
        var s = 0, w = x.w;
        if (d._ti.indexOf(w) >= 0) s += d._ti === w ? 30 : 12;
        if (d._tg.some(function (t) { return t === w; })) s += 10; else if (d._tg.some(function (t) { return t.indexOf(w) >= 0; })) s += 5;
        var c = 0, i = d._x.indexOf(w); while (i >= 0 && c < 8) { c++; i = d._x.indexOf(w, i + w.length); }
        if (c) s += 2 + c * 1.5;
        s *= x.k;
        if (s > 0) { hitW.push(w); if (o.rel) rel.push(o.q); }
        if (s > best) best = s;
      });
      if (!best && !o.rel) all = false;
      sc += best;
    });
    if (!sc) return null;
    if (all && terms.filter(function (o) { return !o.rel; }).length > 1) sc *= 1.5;
    if (phrase && phrase.indexOf(' ') > 0) { if (d._ti.indexOf(phrase) >= 0) sc += 15; else if (d._x.indexOf(phrase) >= 0) sc += 6; }
    if (!all && !rel.length) sc *= 0.5;
    return { s: sc, w: hitW, rel: rel, only: !terms.some(function (o) { return !o.rel && o.ex.some(function (x) { return hitW.indexOf(x.w) >= 0; }); }) };
  }
  function srchAI(q) {
    var key = LS.get('apikey', ''), ql = q.toLowerCase();
    if (!key || SRCH.ai[ql]) return;
    try { var c = JSON.parse(sessionStorage.getItem('poy-srai:' + ql) || 'null'); if (c) { SRCH.ai[ql] = c; return; } } catch (e) { }
    SRCH.ai[ql] = { L: true };
    var prompt = 'คำค้นในคลังความรู้แพทย์: "' + q + '"\nให้คำค้นที่เกี่ยวข้องทางการแพทย์ไม่เกิน 12 คำ (อังกฤษและไทย) เช่น คำพ้อง ตัวย่อ ชื่อเต็ม โรค/ภาวะที่มีสิ่งนี้เป็นลักษณะสำคัญ ยา/lab ที่เกี่ยวโดยตรง — คำสั้น ๆ ที่น่าจะพิมพ์อยู่ในเนื้อหาจริง ไม่ซ้ำกับคำค้นเดิม\nตอบเป็น JSON array ของ string อย่างเดียว';
    callClaude(key, LS.get('model', C.ai.models[0].id), prompt, 300).then(function (t) {
      var m = t.match(/\[[\s\S]*\]/), arr = m ? JSON.parse(m[0]) : [];
      SRCH.ai[ql] = { terms: arr.filter(function (x) { return typeof x === 'string' && x.trim().length > 1 && x.toLowerCase() !== ql; }).slice(0, 12) };
      try { sessionStorage.setItem('poy-srai:' + ql, JSON.stringify(SRCH.ai[ql])); } catch (e) { }
    }).catch(function (e) { SRCH.ai[ql] = { err: e.message || String(e) }; }).then(srchKick);
  }
  var RTYPE = { content: 'เนื้อหา', note: 'โน้ต', disease: '1000 MAI', exam: 'ข้อสอบเก่า', post: 'ประกาศ' };
  PAGES.search = function (r) {
    var q = (r.q.get('q') || '').trim(), ft = r.q.get('t') || '';
    var head = '<section class="wrap phead" style="padding-bottom:20px"><div style="display:flex;flex-direction:column;gap:14px;min-width:0;width:100%"><span class="label">ค้นทั้งเว็บ</span>' +
      '<form class="search" id="sform" role="search" style="flex:none;width:100%;max-width:720px;min-height:54px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5A6258" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="sq">ค้นทั้งเว็บ</label><input id="sq" type="search" value="' + esc(q) + '" placeholder="โรค อาการ ยา lab แท็ก เช่น จุฬา, ศิริราช…" style="font-size:18px"></form></div></section>';
    if (!q) return { title: 'ค้นทั้งเว็บ', html: head + '<section class="wrap" style="padding-bottom:80px"><p class="muted">พิมพ์คำที่อยากค้น — ค้นได้ทุกส่วนของเว็บ รวมโน้ตของคุณและแท็ก เช่น <b>จุฬา</b> / <b>MDCU</b> / <b>ศิริราช</b></p></section>', after: srchAfter };
    var wait = srchLoadAll();
    srchAI(q);
    var docs = srchDocs();
    docs.forEach(function (d) { var seen = {}; d.tags = (d.tags || []).filter(function (t) { var k = String(t).toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }); });
    docs.forEach(function (d) { d._ti = d.title.toLowerCase(); d._x = String(d.text || '').toLowerCase(); d._tg = (d.tags || []).map(function (t) { return String(t).toLowerCase(); }); d._t = d._ti + '\n' + d._x; });
    var terms = srchTerms(q, docs), phrase = q.toLowerCase(), res = [];
    docs.forEach(function (d) { var s = srchScore(d, terms, phrase); if (s) { d.sc = s; res.push(d); } });
    res.sort(function (a, b) { return b.sc.s - a.sc.s; });
    var cnt = {}; res.forEach(function (d) { cnt[d.type] = (cnt[d.type] || 0) + 1; });
    var shown = ft && ft !== 'tag' ? res.filter(function (d) { return d.type === ft; }) : res;
    var near = [], tagx = [];
    terms.forEach(function (o) { o.ex.forEach(function (x) { if (x.near && near.indexOf(x.w) < 0) near.push(x.w); if (x.tag && tagx.indexOf(x.w) < 0) tagx.push(x.w); }); });
    var ai = SRCH.ai[q.toLowerCase()], key = LS.get('apikey', '');
    var info = (tagx.length ? '<span>รวมแท็ก: ' + tagx.map(esc).join(', ') + '</span>' : '') + (near.length ? '<span>สะกดใกล้เคียง: ' + near.map(esc).join(', ') + '</span>' : '') +
      (ai && ai.L ? '<span><span class="spin" aria-hidden="true"></span> AI กำลังหาคำที่เกี่ยวข้อง…</span>' : ai && ai.terms && ai.terms.length ? '<span>คำที่เกี่ยวข้อง (AI): ' + ai.terms.map(esc).join(', ') + '</span>' : '') +
      (!key ? '<span>อยากให้ขึ้นเรื่องที่เกี่ยวข้องแม้ไม่มีคำนี้ — ใส่ API key ที่ <a href="#/account">หน้าบัญชี</a></span>' : '') +
      (wait.length ? '<span><span class="spin" aria-hidden="true"></span> กำลังโหลด: ' + wait.map(esc).join(', ') + '</span>' : '');
    /* ตัวกรอง "แท็ก" = เฉพาะสิ่งที่ติดแท็กซึ่งมีคำที่ค้น (รวมชื่อเรียกอื่นของแท็ก เช่น จุฬา → MDCU, ศัลย → Sx Y4) */
    var tw = [phrase].concat(tagx.map(function (x) { return String(x).toLowerCase(); }));
    var tagRes = docs.filter(function (d) { return d._tg.some(function (t) { return tw.some(function (w) { return w && t.indexOf(w) >= 0; }); }); });
    tagRes.sort(function (a, b) { return (b.sc ? b.sc.s : 0) - (a.sc ? a.sc.s : 0); });
    tagRes.forEach(function (d) { if (!d.sc) d.sc = { s: 0, w: [], rel: [] }; });
    if (ft === 'tag') shown = tagRes;
    var chips = '<div class="filters" role="group" aria-label="ประเภท"><a class="chip' + (ft ? '' : ' on') + '" href="#/search?q=' + encodeURIComponent(q) + '">ทั้งหมด ' + res.length + '</a>' +
      Object.keys(RTYPE).filter(function (k) { return cnt[k]; }).map(function (k) { return '<a class="chip' + (ft === k ? ' on' : '') + '" href="#/search?q=' + encodeURIComponent(q) + '&t=' + k + '">' + RTYPE[k] + ' ' + cnt[k] + '</a>'; }).join('') +
      '<a class="chip' + (ft === 'tag' ? ' on' : '') + '" href="#/search?q=' + encodeURIComponent(q) + '&t=tag">Tag ' + tagRes.length + '</a></div>';
    var list = shown.slice(0, 150).map(function (d) {
      var ws = d.sc.w.length ? d.sc.w : [phrase];
      return '<a class="sheet sres" href="' + esc(d.href) + '"' + (d.ext ? ' target="_blank" rel="noopener"' : '') + ' style="--c:' + esc(d.c || '#8A8F86') + '">' +
        '<div class="srh"><span class="rtype ' + d.type + '">' + RTYPE[d.type] + '</span><span class="muted srp">' + esc(d.path) + '</span></div>' +
        '<span class="k srt">' + esc(d.title) + '</span>' +
        '<span class="srs">' + snipOf(String(d.text || '').replace(/\s+/g, ' '), ws) + '</span>' +
        ((d.tags || []).length || d.sc.only ? '<span class="srtags">' + (d.sc.only ? '<span class="pill rel">เกี่ยวข้อง: ' + esc(d.sc.rel.slice(0, 2).join(', ')) + '</span>' : '') + d.tags.slice(0, 5).map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join('') + '</span>' : '') + '</a>';
    }).join('');
    return {
      title: 'ค้น: ' + q, html: head + '<section class="wrap" style="padding-bottom:80px;display:flex;flex-direction:column;gap:14px">' +
        (info ? '<p class="sinfo muted">' + info + '</p>' : '') + chips +
        (shown.length ? '<div class="sresults">' + list + '</div>' + (shown.length > 150 ? '<p class="muted">แสดง 150 อันดับแรก จาก ' + shown.length + '</p>' : '') :
          '<div class="empty"><p class="k" style="font-size:20px">ไม่พบ "' + esc(q) + '"</p><p class="muted">' + (wait.length ? 'ยังโหลดไม่ครบ รอสักครู่' : 'ลองคำอื่น สะกดแบบอื่น หรือคำภาษาไทย/อังกฤษ') + '</p></div>') + '</section>',
      after: srchAfter
    };
  };
  function srchAfter() {
    var f = document.getElementById('sform');
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = document.getElementById('sq').value.trim(); location.hash = '#/search' + (v ? '?q=' + encodeURIComponent(v) : ''); });
  }
  /* เปิดหน้าจากผลค้นโน้ต: ?note=<id> → ไปที่โน้ตนั้นแล้วเปิดกล่อง */
  function annGoto(id) {
    var sp = app.querySelector('[data-n="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (!sp) return;
    var el = sp.closest('[data-ann]');
    annOpenAncestors(sp, el.parentElement);
    setTimeout(function () { sp.scrollIntoView({ block: 'center' }); annOpen(el, id, false); }, 60);
  }

  /* =========================================================
     โน้ต + แก้เนื้อหา — ใช้ได้กับทุกกล่องเนื้อหาที่มี data-ann="<key>"
     (สรุปจาก Doc g:<แท็บ> · Symptomatology y:<บท> · 1000 MAI d:<โรค> · NL n:<เรื่อง> · Approach c:<id>)
     - เลือกข้อความ → ปุ่ม "Add note" → พิมพ์โน้ต → ตรงนั้นขีดเส้นใต้ · กดเส้นใต้ = เปิดกล่องโน้ต (ปิดเมื่อกด ✕ หรือออกจากหน้า)
       โน้ต = ของแต่ละคน: localStorage poy-ann:<key> = { n:[{id,q,pre,suf,s,t,at,box?}], ts } + Firestore poymor/<uid>/ann/<key>
     - "แก้เนื้อหา" = ทุกคนที่เข้าสู่ระบบแก้ได้ และทุกคนเห็นฉบับเดียวกัน (มีประวัติ ย้อนได้)
       Firestore poymor_edit/<key> = { k, h, b, by, name, at, sync } + hist/ (ฉบับก่อนหน้า) · cache ในเครื่อง poy-sh:<key>
     - เนื้อหาที่มาจากไฟล์ Google ชื่อขึ้นต้น [AI] → ลอกที่แก้เข้าไฟล์ผ่าน Apps Script (ดูส่วนถัดไป)
     - โน้ตผูกกับ "ข้อความที่เลือก + ข้อความรอบ ๆ" ไม่ใช่ตำแหน่งตายตัว → ต้นฉบับเปลี่ยนก็ยังหาเจอถ้าข้อความนั้นยังอยู่
     ========================================================= */
  var ANN_HOOK = {}, annPulled = {}, annOrigView = {}, annForce = false;
  function annLKey(k) { return 'poy-ann:' + k; }
  function annGet(k) {
    try { var v = JSON.parse(localStorage.getItem(annLKey(k)) || 'null'); if (v && typeof v === 'object') return { n: v.n || [], ts: v.ts || 0 }; } catch (e) { }
    return { n: [], ts: 0 };
  }
  function annPut(k, o) {
    o.ts = Date.now(); annVer++;
    try { localStorage.setItem(annLKey(k), JSON.stringify(o)); } catch (e) { toast('เก็บในเครื่องไม่ได้ — พื้นที่ในเบราว์เซอร์เต็ม'); }
    annPush(k, o);
  }
  function annRef(k) { return FB.fs.doc(FB.db, 'poymor', FB.user.uid, 'ann', encodeURIComponent(k).replace(/\./g, '%2E').slice(0, 700)); }
  function annPush(k, o) {
    if (!FB || !FB.user) return;
    FB.fs.setDoc(annRef(k), { v: JSON.stringify(o), ts: o.ts }).catch(function (e) { console.warn('ann push', e); toast('บันทึกขึ้นบัญชีไม่สำเร็จ — เก็บไว้ในเครื่องนี้แล้ว'); });
  }
  function annSel$(k) { return '[data-ann="' + (window.CSS && CSS.escape ? CSS.escape(k) : String(k).replace(/["\\]/g, '\\$&')) + '"]'; }
  function annPull(k) {
    if (!FB || !FB.user || annPulled[k]) return;
    annPulled[k] = 1;
    FB.fs.getDoc(annRef(k)).then(function (snap) {
      var loc = annGet(k);
      if (!snap.exists()) { if (loc.ts) annPush(k, loc); return; }
      var d = snap.data(), rem = null;
      try { rem = JSON.parse(d.v); } catch (e) { }
      if (!rem) return;
      if ((d.ts || 0) > loc.ts) {
        try { localStorage.setItem(annLKey(k), JSON.stringify(rem)); } catch (e) { }
        if (document.querySelector(annSel$(k))) render(true);
      } else if (loc.ts > (d.ts || 0)) annPush(k, loc);
    }).catch(function (e) { console.warn('ann pull', e); annPulled[k] = 0; });
  }
  function annOnAuth() {
    annPulled = {};
    document.querySelectorAll('[data-ann]').forEach(function (el) { annPull(el.getAttribute('data-ann')); });
    if (FB && FB.user) setTimeout(annSyncAllPending, 800);
    /* โน้ตทุกหน้าจากบัญชี (ให้ช่องค้นเจอโน้ตที่จดจากเครื่องอื่น แม้ยังไม่เคยเปิดหน้านั้นในเครื่องนี้) */
    if (FB && FB.user) FB.fs.getDocs(FB.fs.collection(FB.db, 'poymor', FB.user.uid, 'ann')).then(function (qs) {
      qs.forEach(function (d) {
        var k = decodeURIComponent(d.id), x = d.data(), loc = annGet(k), rem = null;
        try { rem = JSON.parse(x.v); } catch (e) { }
        if (rem && (x.ts || 0) > loc.ts) { try { localStorage.setItem(annLKey(k), JSON.stringify({ n: rem.n || [], ts: x.ts })); } catch (e) { } annVer++; annPulled[k] = 1; }
      });
    }).catch(function (e) { console.warn('ann all', e); });
  }
  /* ---------- ฉบับที่แก้ (แชร์ทุกคน) ---------- */
  var SH = {}, shFetched = {}, shWaitFB = [], shAt = 0;
  function shId(k) { return encodeURIComponent(k).replace(/\./g, '%2E').slice(0, 700); }
  function shRef(k) { return FB.fs.doc(FB.db, 'poymor_edit', shId(k)); }
  /* ฉบับแก้ในเว็บที่รวมเข้าไฟล์ต้นทางแล้ว: ไม่เอามาทับต้นฉบับอีก (ฉบับที่แก้ทีหลังเวลานี้ยังใช้ตามปกติ) */
  var SH_FOLDED = { 'y:chest-pain': Date.parse('2026-11-03T04:30:05.204Z') };
  function shFolded(k, at) { return !!(SH_FOLDED[k] && at && at <= SH_FOLDED[k]); }
  function shCache(k, v) {
    try {
      if (arguments.length < 2) { var x = localStorage.getItem('poy-sh:' + k); if (x == null) return undefined; x = JSON.parse(x); return shFolded(k, x && x.at) ? null : x; }
      localStorage.setItem('poy-sh:' + k, JSON.stringify(v));
    } catch (e) { }
  }
  function shPeek(k) { if (k in SH) return SH[k] || null; var c = shCache(k); return c || null; }
  function shGet(k) {
    if (!(k in SH)) { var c = shCache(k); if (c !== undefined) SH[k] = c; }
    shFetch(k);
    return SH[k] || null;
  }
  function shRec(d) {
    if (!d || d.h == null || shFolded(d.k, tsMs(d.at))) return null;
    return { h: d.h, b: d.b || '', by: d.by || '', name: d.name || '', at: tsMs(d.at), sync: d.sync || null };
  }
  function shFetch(k) {
    if (shFetched[k]) return;
    if (!FB) { if (shWaitFB.indexOf(k) < 0) shWaitFB.push(k); return; }
    shFetched[k] = 1;
    FB.fs.getDoc(shRef(k)).then(function (snap) {
      var before = JSON.stringify(SH[k] || null), rec = shRec(snap.exists() ? snap.data() : null);
      SH[k] = rec; shCache(k, rec);
      if (JSON.stringify(rec) !== before && document.querySelector(annSel$(k)) && !annEditing()) annRerender();
    }).catch(function (e) { console.warn('poymor_edit', e); shFetched[k] = 0; });
  }
  function shFlushFB() { var q = shWaitFB; shWaitFB = []; q.forEach(shFetch); }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - shAt > 5 * 60 * 1000) {
      shAt = Date.now(); shFetched = {};
      document.querySelectorAll('[data-ann]').forEach(function (el) { if (!annMode(el)) shFetch(el.getAttribute('data-ann')); });
    }
  });
  /* บันทึกฉบับใหม่ (h = null = กลับไปใช้ต้นฉบับ) — ฉบับเดิมเก็บใน hist */
  function shSave(k, h, b, sync) {
    var prev = SH[k] || null;
    var rec = h == null ? null : { h: h, b: b || '', by: FB.user.uid, name: who(FB.user), at: Date.now(), sync: sync || null };
    SH[k] = rec; shCache(k, rec);
    var data = { k: k, h: h == null ? null : h, b: b || '', by: FB.user.uid, name: who(FB.user), at: FB.fs.serverTimestamp(), sync: sync || null };
    return FB.fs.setDoc(shRef(k), data).then(function () {
      if (prev) return FB.fs.addDoc(FB.fs.collection(FB.db, 'poymor_edit', shId(k), 'hist'), { h: prev.h, by: prev.by, name: prev.name, at: FB.fs.serverTimestamp() });
    }).catch(function (e) { console.warn(e); toast('บันทึกขึ้นเว็บไม่สำเร็จ: ' + errMsg(e)); });
  }
  function shHistHTML(k, box) {
    box.innerHTML = '<p class="muted" style="padding:10px 14px"><span class="spin" aria-hidden="true"></span> กำลังเปิดประวัติ…</p>';
    var col = FB.fs.collection(FB.db, 'poymor_edit', shId(k), 'hist');
    FB.fs.getDocs(FB.fs.query(col, FB.fs.orderBy('at', 'desc'), FB.fs.limit(30))).then(function (qs) {
      var rows = [], cur = SH[k];
      rows.push('<div class="annli"><span class="annq" style="padding:10px 14px;flex:1">ตอนนี้ · ' + (cur ? esc(cur.name || '') + ' · ' + esc(fmtTime(new Date(cur.at || Date.now()))) : 'ต้นฉบับ') + '</span></div>');
      qs.forEach(function (d) {
        var x = d.data();
        rows.push('<div class="annli"><span class="annq" style="padding:10px 14px;flex:1">' + esc(x.name || '') + ' · ' + esc(fmtTime(new Date(tsMs(x.at) || Date.now()))) + '</span><button type="button" class="chip" data-annuse="' + esc(d.id) + '">ใช้ฉบับนี้</button></div>');
        box['_h' + d.id] = x.h;
      });
      rows.push('<div class="annli"><span class="annq" style="padding:10px 14px;flex:1">ต้นฉบับจากไฟล์</span><button type="button" class="chip" data-annuse="orig">ใช้ฉบับนี้</button></div>');
      box.innerHTML = rows.join('');
    }).catch(function (e) { box.innerHTML = '<p class="warn">' + esc(errMsg(e)) + '</p>'; });
  }
  function annHash(s) { s = String(s || ''); var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + s.length; }
  function annEditing() { return !!document.querySelector('.annediting'); }
  window.addEventListener('beforeunload', function (e) { if (annEditing()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- ข้อความในกล่อง: รายการ text node + ตำแหน่งสะสม ---------- */
  function annTexts(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return /^(STYLE|SCRIPT)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    var list = [], pos = 0, n;
    while ((n = w.nextNode())) { list.push({ n: n, a: pos }); pos += n.data.length; }
    return { list: list, text: list.map(function (x) { return x.n.data; }).join(''), len: pos };
  }
  function annPos(T, node, off) {
    var i;
    if (node.nodeType === 3) { for (i = 0; i < T.list.length; i++) if (T.list[i].n === node) return T.list[i].a + off; }
    var r = document.createRange(); r.setStart(node, off); r.collapse(true);
    for (i = 0; i < T.list.length; i++) if (r.comparePoint(T.list[i].n, 0) >= 0) return T.list[i].a;
    return T.len;
  }
  function annFind(text, nt) {
    var q = nt.q || '', best = -1, bs = -Infinity, i = q ? text.indexOf(q) : -1;
    while (i >= 0) {
      var sc = 0, k, pre = nt.pre || '', suf = nt.suf || '';
      for (k = 1; k <= pre.length && text.charAt(i - k) === pre.charAt(pre.length - k); k++) sc++;
      for (k = 0; k < suf.length && text.charAt(i + q.length + k) === suf.charAt(k); k++) sc++;
      sc -= Math.abs(i - (nt.s || 0)) / 1e7;
      if (sc > bs) { bs = sc; best = i; }
      i = text.indexOf(q, i + 1);
    }
    return best;
  }
  var ANN_NOWRAP = /^(TABLE|TBODY|THEAD|TFOOT|TR|UL|OL|DL|SELECT|COLGROUP)$/;
  function annWrap(root, s, e, id) {
    var T = annTexts(root), segs = [];
    T.list.forEach(function (x) { var a = x.a, b = a + x.n.data.length; if (b > s && a < e) segs.push({ n: x.n, from: Math.max(s, a) - a, to: Math.min(e, b) - a }); });
    var first = null;
    segs.forEach(function (g) {
      var n = g.n;
      if (ANN_NOWRAP.test(n.parentNode.nodeName)) return;
      if (g.to < n.data.length) n.splitText(g.to);
      if (g.from > 0) n = n.splitText(g.from);
      var sp = document.createElement('span'); sp.className = 'annu'; sp.setAttribute('data-n', id);
      if (!first) { sp.tabIndex = 0; sp.setAttribute('role', 'button'); sp.setAttribute('aria-label', 'เปิดโน้ต'); first = sp; }
      n.parentNode.insertBefore(sp, n); sp.appendChild(n);
    });
    return first;
  }
  function annUnwrap(root) {
    root.querySelectorAll('.annu').forEach(function (sp) { var p = sp.parentNode; while (sp.firstChild) p.insertBefore(sp.firstChild, sp); p.removeChild(sp); });
    root.normalize();
  }
  function annApply(el) {
    var o = annGet(el.getAttribute('data-ann'));
    el._annLost = [];
    if (el._annView === 'orig' && el._annHasEdit) { /* ดูต้นฉบับชั่วคราว — โน้ตยังขีดได้ถ้าข้อความตรง */ }
    o.n.forEach(function (nt) {
      var T = annTexts(el), i = annFind(T.text, nt);
      if (i < 0 || !annWrap(el, i, i + nt.q.length, nt.id)) el._annLost.push(nt.id);
    });
  }

  /* ---------- ติดตั้งในแต่ละกล่อง ---------- */
  function annMountAll(root) { root.querySelectorAll('[data-ann]').forEach(annMount); }
  /* data-ann-mode: (ไม่ใส่) = เลือกข้อความ + แก้ได้ · "note" = จดโน้ตได้อย่างเดียว (เนื้อหาที่มีระบบแก้ของตัวเอง เช่นบอร์ดประกาศ)
     · "box" = เนื้อหาเป็นภาพ (Random Topic Summary) — จดโน้ตทั้งกล่อง: ปุ่ม "+ โน้ต" ใต้กล่องที่มี id="u…" */
  function annMode(el) { return el.getAttribute('data-ann-mode') || ''; }
  function annRefresh(el) { if (annMode(el) === 'box') annBoxApply(el); else { annUnwrap(el); annApply(el); } annPaintBar(el); annPlaceAll(); }
  function annBoxApply(el) {
    var o = annGet(el.getAttribute('data-ann'));
    el.querySelectorAll('.annbb').forEach(function (x) { x.remove(); });
    el._annLost = [];
    var by = {};
    o.n.forEach(function (nt) { (by[nt.box] = by[nt.box] || []).push(nt); });
    el.querySelectorAll('[id^="u"]').forEach(function (bx) {
      var k = bx.id.slice(1), list = by[k] || [];
      delete by[k];
      var d = document.createElement('div'); d.className = 'annbb';
      d.innerHTML = list.map(function (nt) { return '<button type="button" class="annchip" data-n="' + esc(nt.id) + '">' + ANN_NOTE + '<span>' + esc(nt.t.length > 60 ? nt.t.slice(0, 60) + '…' : nt.t) + '</span></button>'; }).join('') +
        '<button type="button" class="annplus" data-annbadd="' + esc(k) + '">+ โน้ต</button>';
      bx.parentNode.insertBefore(d, bx.nextSibling);
    });
    Object.keys(by).forEach(function (k) { by[k].forEach(function (nt) { el._annLost.push(nt.id); }); });
  }
  function annMount(el) {
    var k = el.getAttribute('data-ann'), o = annGet(k), hook = ANN_HOOK[k.split(':')[0]];
    if (annMode(el) === 'box') {
      var bar0 = document.createElement('div'); bar0.className = 'annbar'; bar0.setAttribute('data-annbar', k);
      el.parentNode.insertBefore(bar0, el); el._annBar = bar0;
      annBoxApply(el); annPaintBar(el); annPull(k);
      return;
    }
    el._annOrig = el.innerHTML;
    el._annBase = annHash(el._annOrig);
    var e = annMode(el) === 'note' ? null : shGet(k);
    el._annSync = '';
    if (e && annSyncOnMount(el, k, e)) e = null;
    el._annHasEdit = !!e;
    el._annView = e && !annOrigView[k] ? 'mine' : 'orig';
    if (el._annView === 'mine') { el.innerHTML = e.h; if (hook && hook.thaw) hook.thaw(el); }
    var bar = document.createElement('div'); bar.className = 'annbar'; bar.setAttribute('data-annbar', k);
    el.parentNode.insertBefore(bar, el); el._annBar = bar;
    annApply(el);
    annPaintBar(el);
    annPull(k);
  }
  var ANN_PEN = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4.2-1 10.4-10.4a2.1 2.1 0 0 0-3-3L5.2 16 4 20z"/><path d="M14 7l3 3"/></svg>';
  var ANN_NOTE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/><path d="M8.5 9h7M8.5 12.5h4"/></svg>';
  function annPaintBar(el) {
    var k = el.getAttribute('data-ann'), o = annGet(k), bar = el._annBar;
    if (!bar) return;
    if (el.classList.contains('annediting')) {
      bar.innerHTML = '<span class="annstate">' + ANN_PEN + ' กำลังแก้ — พิมพ์แก้ตรงไหนก็ได้</span><button type="button" class="chip on" data-annact="save">บันทึก</button><button type="button" class="chip" data-annact="cancel">ยกเลิก</button>';
      return;
    }
    var lost = el._annLost || [], cnt = o.n.length, md = annMode(el), e = md ? null : SH[k] || null;
    var stale = e && e.b && e.b !== el._annBase && !(e.sync && e.sync.st === 'ok');
    bar.innerHTML = (md ? '' : '<button type="button" class="chip" data-annact="edit"' + (el._annView === 'orig' && el._annHasEdit ? ' disabled title="กลับไปฉบับที่แก้ก่อน"' : '') + '>' + ANN_PEN + ' แก้เนื้อหา</button>') +
      (cnt ? '<button type="button" class="chip" data-annact="list" aria-expanded="false">' + ANN_NOTE + ' โน้ต ' + cnt + (lost.length ? ' · หาไม่เจอ ' + lost.length : '') + '</button>' : '<span class="annhint">' + (md === 'box' ? 'กด "+ โน้ต" ใต้กล่องเพื่อจด' : 'เลือกข้อความเพื่อ Add note') + '</span>') +
      (md || !el._annSync ? '' : '<span class="annflag' + (el._annSync === 'err' || el._annSync === 'wait' ? ' stale' : '') + '" title="' + esc(el._annSyncMsg || '') + '">' + ANN_SYNC_TXT[el._annSync] + '</span>') +
      (el._annHasEdit && e ? '<span class="annflag' + (stale ? ' stale' : '') + '">' + (el._annView === 'orig' ? 'กำลังดูต้นฉบับ' : 'แก้ในเว็บ' + (e.name ? ' · ' + esc(e.name) : '') + (e.at ? ' · ' + esc(fmtTime(new Date(e.at))) : '')) + (stale ? ' · ต้นฉบับเปลี่ยนหลังจากที่แก้' : '') + '</span>' +
        '<button type="button" class="chip" data-annact="view">' + (el._annView === 'orig' ? 'กลับไปฉบับที่แก้' : 'ดูต้นฉบับ') + '</button><button type="button" class="chip" data-annact="reset">คืนค่าต้นฉบับ</button>' : '') +
      (!md && FB ? '<button type="button" class="chip" data-annact="hist" aria-expanded="false">ประวัติ</button>' : '') +
      '<div class="annlist" hidden></div><div class="annlist annhist" hidden></div>';
  }
  function annListHTML(el) {
    var k = el.getAttribute('data-ann'), o = annGet(k), lost = el._annLost || [];
    return o.n.map(function (nt) {
      var miss = lost.indexOf(nt.id) >= 0;
      return '<div class="annli' + (miss ? ' miss' : '') + '"><button type="button" data-anngo="' + esc(nt.id) + '"' + (miss ? ' disabled' : '') + '><span class="annq">' + (nt.box ? '' : '“') + esc(nt.q.length > 70 ? nt.q.slice(0, 70) + '…' : nt.q) + (nt.box ? '' : '”') + '</span><span class="annt1">' + esc(nt.t) + '</span>' +
        (miss ? '<span class="annmiss">หาข้อความนี้ในหน้าไม่เจอแล้ว</span>' : '') + '</button>' + (miss ? '<button type="button" class="chip" data-anndel="' + esc(nt.id) + '">ลบ</button>' : '') + '</div>';
    }).join('');
  }
  function annRerender() { annForce = true; render(true); annForce = false; }

  /* ---------- แก้เนื้อหา ---------- */
  function annClean(root) {
    root.querySelectorAll('script,iframe,object,embed').forEach(function (x) { x.remove(); });
    root.querySelectorAll('*').forEach(function (x) {
      Array.prototype.slice.call(x.attributes).forEach(function (a) {
        if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) || a.name === 'contenteditable') x.removeAttribute(a.name);
      });
    });
  }
  function annStartEdit(el) {
    if (annEditing()) { toast('บันทึกหรือยกเลิกการแก้อีกกล่องก่อน'); return; }
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อนถึงจะแก้ได้ — แก้แล้วทุกคนเห็นฉบับเดียวกัน'); return; }
    annCloseAll();
    annUnwrap(el);
    el.classList.add('annediting');
    var hook = ANN_HOOK[el.getAttribute('data-ann').split(':')[0]];
    if (hook && hook.lock) hook.lock(el);
    el.contentEditable = 'true';
    el.setAttribute('spellcheck', 'false');
    annPaintBar(el);
    el.focus({ preventScroll: true });
  }
  function annSaveEdit(el) {
    var k = el.getAttribute('data-ann'), hook = ANN_HOOK[k.split(':')[0]];
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
    var c = el.cloneNode(true);
    annUnwrap(c);
    c.querySelectorAll('[contenteditable]').forEach(function (x) { x.removeAttribute('contenteditable'); });
    if (hook && hook.freeze) hook.freeze(c);
    annClean(c);
    var h = c.innerHTML;
    var oc = document.createElement('div'); oc.innerHTML = el._annOrig; if (hook && hook.freeze) hook.freeze(oc); annClean(oc);
    annCommit(k, el, oc.innerHTML, h);
  }

  /* บันทึกฉบับ h (ตอนแก้เสร็จ และตอนเลือกฉบับจากประวัติ) — oc = ต้นฉบับ (แช่แข็งแล้ว) */
  function annCommit(k, el, oc, h) {
    var prev = SH[k] || null, sync = annPlanSync(el, k, prev, oc, h);
    var same = h === oc && !(sync && sync.st === 'wait');
    if (same && !prev) { toast('ไม่มีอะไรเปลี่ยนจากต้นฉบับ'); annRerender(); return; }
    shSave(k, same ? null : h, el._annBase, sync).then(function () {
      if (sync && sync.st === 'wait') { annSyncTried[k] = 1; annSyncSend(k); }
    });
    delete annOrigView[k];
    toast(same ? 'กลับไปใช้ต้นฉบับแล้ว' : sync ? 'บันทึกแล้ว — ทุกคนเห็น · กำลังลอกเข้าไฟล์ [AI] ใน Google' : 'บันทึกแล้ว — ทุกคนเห็นฉบับนี้');
    annRerender();
  }
  /* ---------- กล่องโน้ต ---------- */
  var annLayer = null;
  function annLayerEl() { if (!annLayer || !annLayer.isConnected) { annLayer = document.createElement('div'); annLayer.className = 'annlayer'; document.body.appendChild(annLayer); } return annLayer; }
  function annAnchorRect(el, id) {
    var sp = el.querySelector('[data-n="' + id + '"]');
    if (!sp) return null;
    var rs = sp.getClientRects(); return rs.length ? rs[rs.length - 1] : null;
  }
  function annPlace(box, rc) {
    var w = Math.min(340, window.innerWidth - 24);
    box.style.width = w + 'px';
    var x = Math.max(12, Math.min(rc.left + window.scrollX, window.scrollX + window.innerWidth - w - 12));
    box.style.left = x + 'px'; box.style.top = (rc.bottom + window.scrollY + 8) + 'px';
  }
  function annPlaceAll() {
    if (!annLayer) return;
    annLayer.querySelectorAll('.annbox[data-box]').forEach(function (b) {
      var el = document.querySelector(annSel$(b.getAttribute('data-k')));
      var rc = el && annAnchorRect(el, b.getAttribute('data-box'));
      if (rc && (rc.width || rc.height)) { b.hidden = false; annPlace(b, rc); } else b.hidden = true;
    });
    var add = annLayer.querySelector('.annadd');
    if (add && annSelNow) { var r2 = annSelNow.rect(); if (r2) annPlace(add, r2); }
  }
  window.addEventListener('resize', function () { clearTimeout(annPlaceAll._t); annPlaceAll._t = setTimeout(annPlaceAll, 120); });
  function annOpenAncestors(node, stop) { for (var p = node; p && p !== stop; p = p.parentElement) if (p.tagName === 'DETAILS' && !p.open) p.open = true; }
  function annOpen(el, id, focus) {
    var k = el.getAttribute('data-ann'), o = annGet(k), nt = o.n.filter(function (x) { return x.id === id; })[0];
    if (!nt) return;
    var sp = el.querySelector('[data-n="' + id + '"]');
    if (sp) annOpenAncestors(sp, el.parentElement);
    var L = annLayerEl(), box = L.querySelector('.annbox[data-box="' + id + '"]');
    if (!box) {
      box = document.createElement('div'); box.className = 'annbox'; box.setAttribute('data-box', id); box.setAttribute('data-k', k);
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'โน้ต');
      L.appendChild(box);
    }
    annBoxView(box, nt);
    L.appendChild(box);   /* ขึ้นมาบนสุด */
    var rc = annAnchorRect(el, id);
    if (rc) annPlace(box, rc);
    if (focus) { var c = box.querySelector('.annx'); if (c) c.focus({ preventScroll: true }); }
  }
  function annBoxView(box, nt) {
    box.innerHTML = '<div class="annbh"><span class="k">โน้ต</span><span class="annq">' + (nt.box ? '' : '“') + esc(nt.q.length > 90 ? nt.q.slice(0, 90) + '…' : nt.q) + (nt.box ? '' : '”') + '</span><button type="button" class="annx" data-annbox="close" aria-label="ปิดโน้ต">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6.3L18 17.6M18 6.2L6.2 17.8"/></svg></button></div>' +
      '<div class="annbody">' + esc(nt.t) + '</div>' +
      '<div class="annbf"><span class="muted">' + esc(fmtTime(new Date(nt.at || Date.now()))) + '</span><button type="button" class="chip" data-annbox="edit">แก้โน้ต</button><button type="button" class="chip" data-annbox="del">ลบ</button></div>';
  }
  function annComposer(box, quote, text, onSave) {
    box.innerHTML = '<div class="annbh"><span class="k">' + (text ? 'แก้โน้ต' : 'Add note') + '</span><span class="annq">“' + esc(quote.length > 90 ? quote.slice(0, 90) + '…' : quote) + '”</span></div>' +
      '<label class="sr" for="annta">โน้ต</label><textarea id="annta" rows="4" placeholder="จดอะไรไว้ตรงนี้…">' + esc(text || '') + '</textarea>' +
      '<div class="annbf"><button type="button" class="chip on" data-annc="ok">บันทึก</button><button type="button" class="chip" data-annc="no">ยกเลิก</button></div>';
    var ta = box.querySelector('textarea');
    setTimeout(function () { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
    box._annSave = function () { var v = ta.value.trim(); if (!v) { ta.focus(); return; } onSave(v); };
    ta.addEventListener('keydown', function (e) { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); box._annSave(); } });
  }
  function annCloseAll() { if (annLayer) annLayer.innerHTML = ''; annSelNow = null; }
  /* render(): เก็บกล่องที่เปิดอยู่ (ถ้าวาดหน้าเดิมซ้ำ) แล้วล้างทิ้ง */
  function annReset(same) {
    var keep = [];
    if (same && annLayer) annLayer.querySelectorAll('.annbox[data-box]').forEach(function (b) { keep.push([b.getAttribute('data-k'), b.getAttribute('data-box')]); });
    annCloseAll();
    return keep;
  }
  function annRestore(keep) {
    (keep || []).forEach(function (x) { var el = document.querySelector(annSel$(x[0])); if (el && !el.classList.contains('annediting')) annOpen(el, x[1], false); });
  }

  /* ---------- เลือกข้อความ → ปุ่ม Add note ---------- */
  var annSelNow = null, annSelT = null;
  function annBoxOf(node) { var e = node && (node.nodeType === 1 ? node : node.parentElement); return e && e.closest('[data-ann]'); }
  function annCheckSel() {
    var L = annLayer, add = L && L.querySelector('.annadd');
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { if (add && !add._busy) { add.remove(); annSelNow = null; } return; }
    var rg = sel.getRangeAt(0), el = annBoxOf(rg.startContainer);
    if (!el || el !== annBoxOf(rg.endContainer) || el.classList.contains('annediting') || annMode(el) === 'box') { if (add) add.remove(); annSelNow = null; return; }
    var T = annTexts(el), s = annPos(T, rg.startContainer, rg.startOffset), e = annPos(T, rg.endContainer, rg.endOffset);
    while (s < e && /\s/.test(T.text.charAt(s))) s++;
    while (e > s && /\s/.test(T.text.charAt(e - 1))) e--;
    if (e <= s) { if (add) add.remove(); annSelNow = null; return; }
    var rr = rg.cloneRange();
    annSelNow = { el: el, s: s, e: e, q: T.text.slice(s, e), pre: T.text.slice(Math.max(0, s - 40), s), suf: T.text.slice(e, e + 40),
      rect: function () { var rs = rr.getClientRects(); return rs.length ? rs[rs.length - 1] : rr.getBoundingClientRect(); } };
    if (!add) {
      add = document.createElement('button'); add.type = 'button'; add.className = 'annadd chip on';
      add.innerHTML = ANN_NOTE + ' Add note';
      add.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      annLayerEl().appendChild(add);
    }
    annPlace(add, annSelNow.rect());
    add.style.width = 'auto';
  }
  document.addEventListener('selectionchange', function () { clearTimeout(annSelT); annSelT = setTimeout(annCheckSel, 200); });
  function annAddFromSel() {
    var S = annSelNow; if (!S) return;
    var L = annLayerEl(), add = L.querySelector('.annadd'); if (add) add.remove();
    var box = document.createElement('div'); box.className = 'annbox compose'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Add note');
    L.appendChild(box);
    annPlace(box, S.rect());
    annComposer(box, S.q, '', function (v) {
      var k = S.el.getAttribute('data-ann'), o = annGet(k);
      var nt = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q: S.q, pre: S.pre, suf: S.suf, s: S.s, t: v, at: Date.now() };
      o.n.push(nt); annPut(k, o);
      box.remove(); annSelNow = null;
      try { window.getSelection().removeAllRanges(); } catch (e) { }
      annRefresh(S.el);
      toast('เพิ่มโน้ตแล้ว');
    });
    box._annCancel = function () { box.remove(); };
  }

  function annBoxCompose(btn) {
    var el = btn.closest('[data-ann]'), k = el.getAttribute('data-ann'), ukey = btn.getAttribute('data-annbadd');
    var bx = el.querySelector('#u' + (window.CSS && CSS.escape ? CSS.escape(ukey) : ukey)), lab = bx && bx.querySelector('[aria-label]');
    var title = lab ? lab.getAttribute('aria-label').replace(/^ขยายภาพ:\s*/, '') : ukey;
    var L = annLayerEl(), box = document.createElement('div'); box.className = 'annbox compose'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Add note');
    L.appendChild(box); annPlace(box, btn.getBoundingClientRect());
    annComposer(box, title, '', function (v) {
      var o = annGet(k);
      o.n.push({ id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), box: ukey, q: title, t: v, at: Date.now() });
      annPut(k, o); box.remove(); annRefresh(el); toast('เพิ่มโน้ตแล้ว');
    });
    box._annCancel = function () { box.remove(); };
  }
  /* ---------- ปุ่มทั้งหมด (delegate) ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('.annadd')) { e.preventDefault(); annAddFromSel(); return; }
    var c = t.closest('[data-annc]');
    if (c) { var bx = c.closest('.annbox'); if (c.getAttribute('data-annc') === 'ok') bx._annSave(); else if (bx._annCancel) bx._annCancel(); return; }
    var bb = t.closest('[data-annbox]');
    if (bb) {
      var box = bb.closest('.annbox'), k = box.getAttribute('data-k'), id = box.getAttribute('data-box'), el = document.querySelector(annSel$(k)), act = bb.getAttribute('data-annbox');
      var o = annGet(k), nt = o.n.filter(function (x) { return x.id === id; })[0];
      if (act === 'close' || !nt) { box.remove(); return; }
      if (act === 'edit') {
        annComposer(box, nt.q, nt.t, function (v) { nt.t = v; nt.at = Date.now(); annPut(k, o); annBoxView(box, nt); });
        box._annCancel = function () { annBoxView(box, nt); };
      } else if (act === 'del' && confirm('ลบโน้ตนี้?')) {
        o.n = o.n.filter(function (x) { return x.id !== id; }); annPut(k, o); box.remove();
        if (el) annRefresh(el);
      }
      return;
    }
    var u = t.closest('.annu,.annchip');
    if (u && !u.closest('.annediting')) { e.preventDefault(); annOpen(u.closest('[data-ann]'), u.getAttribute('data-n'), true); return; }
    var ba = t.closest('[data-annbadd]');
    if (ba) { annBoxCompose(ba); return; }
    var go = t.closest('[data-anngo]');
    if (go) {
      var bar0 = go.closest('.annbar'), el0 = bar0 && bar0.nextElementSibling;
      if (el0) { var sp = el0.querySelector('[data-n="' + go.getAttribute('data-anngo') + '"]'); if (sp) { annOpenAncestors(sp, el0.parentElement); sp.scrollIntoView({ block: 'center' }); annOpen(el0, go.getAttribute('data-anngo'), true); } }
      return;
    }
    var dl = t.closest('[data-anndel]');
    if (dl) {
      var bar1 = dl.closest('.annbar'), el1 = bar1 && bar1.nextElementSibling;
      if (el1 && confirm('ลบโน้ตนี้?')) { var k1 = el1.getAttribute('data-ann'), o1 = annGet(k1); o1.n = o1.n.filter(function (x) { return x.id !== dl.getAttribute('data-anndel'); }); annPut(k1, o1); annRefresh(el1); }
      return;
    }
    var use = t.closest('[data-annuse]');
    if (use) {
      if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
      var hbx = use.closest('.annhist'), elU = hbx.closest('.annbar').nextElementSibling, kU = elU.getAttribute('data-ann'), hk = ANN_HOOK[kU.split(':')[0]];
      var ocU = document.createElement('div'); ocU.innerHTML = elU._annOrig; if (hk && hk.freeze) hk.freeze(ocU); annClean(ocU);
      var hv = hbx['_h' + use.getAttribute('data-annuse')];
      if (confirm('ใช้ฉบับนี้แทนฉบับปัจจุบัน?')) annCommit(kU, elU, ocU.innerHTML, hv == null ? ocU.innerHTML : hv);
      return;
    }
    var a = t.closest('[data-annact]');
    if (!a) return;
    var bar = a.closest('.annbar'), box2 = bar && bar.nextElementSibling;
    if (!box2 || !box2.hasAttribute('data-ann')) return;
    var key = box2.getAttribute('data-ann'), w = a.getAttribute('data-annact');
    if (w === 'edit') annStartEdit(box2);
    else if (w === 'save') annSaveEdit(box2);
    else if (w === 'cancel') annRerender();
    else if (w === 'view') { if (annOrigView[key]) delete annOrigView[key]; else annOrigView[key] = 1; annRerender(); }
    else if (w === 'reset') {
      if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
      if (confirm('คืนค่าต้นฉบับ? ทุกคนจะเห็นต้นฉบับ (ฉบับที่แก้ยังอยู่ในประวัติ · โน้ตยังอยู่)')) { shSave(key, null, ''); delete annOrigView[key]; annRerender(); }
    }
    else if (w === 'hist') {
      var hb = bar.querySelector('.annhist'), op = hb.hidden;
      if (op) shHistHTML(key, hb);
      hb.hidden = !op; a.setAttribute('aria-expanded', String(op));
    }
    else if (w === 'list') {
      var lst = bar.querySelector('.annlist'), open = lst.hidden;
      if (open) lst.innerHTML = annListHTML(box2);
      lst.hidden = !open; a.setAttribute('aria-expanded', String(open));
    }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('annu')) { e.preventDefault(); e.target.click(); }
  });

  /* =========================================================
     เขียนกลับเข้าไฟล์ Google ชื่อขึ้นต้น "[AI]" — ผ่าน Google Apps Script ของเจ้าของ (tools/ai-sync/Code.gs)
     - แก้เนื้อหาบนเว็บ → คำนวณว่าข้อความย่อหน้าไหนเปลี่ยน/เพิ่ม/ลบ → ส่งไปให้สคริปต์ลอกเข้าไฟล์ตรงตัว
     - สคริปต์ตรวจเองว่าคนส่งเป็นเจ้าของ (บัญชีที่อนุญาต) และไฟล์ชื่อขึ้นต้น [AI] จริง — ไฟล์อื่นไม่แตะ
     - ยังส่งไม่ได้ (ยังไม่ตั้ง url / ยังไม่เข้าสู่ระบบ / เน็ตหลุด) → เก็บรอไว้ ส่งให้เองครั้งถัดไปที่เปิดหน้า
     - ไฟล์อัปเดตแล้วและเว็บดึงฉบับใหม่มา (Doc ~10 นาที · ชีต 1000 โรค ทันที) → ฉบับที่แก้ในเว็บหายไปเอง เหลือต้นฉบับที่มีของที่แก้อยู่แล้ว
     ========================================================= */
  var ANN_SYNC_TXT = { wait: 'รอส่งเข้า Google', send: 'กำลังส่งเข้า Google…', ok: 'ส่งเข้า Google แล้ว', err: 'ส่งเข้า Google ไม่สำเร็จ', notai: 'ไฟล์ต้นทางไม่ใช่ [AI] — แก้แค่ในเว็บ' };
  var annSyncTried = {};
  function aiUrl() { return (C.aiSync && C.aiSync.url) || ''; }
  function annTarget(k) {
    var i = k.indexOf(':'), pre = k.slice(0, i), rest = k.slice(i + 1);
    if (pre === 'g' && G.st === 'ready') {
      var n = G.by[rest];
      if (!n || n.kind !== 'doc') return null;
      if (gNodeFile(n)) return { kind: 'doc', id: GD.main.id, path: gPath(n).map(function (x) { return x.dtitle || x.title; }) };
      var ex = (GD.extras || []).filter(function (e) { return e.id && e.snap.replace(/^.*\/|\.json$/g, '') === n.src; })[0];
      return ex ? { kind: 'doc', id: ex.id, path: [n.title] } : null;
    }
    if (pre === 'd' && C.sheet && C.sheet.id) {
      var d = findDisease(rest);
      return d && d.row && !d.pend ? { kind: 'sheet', id: C.sheet.id, gid: String(C.sheet.gid || '0'), row: d.row } : null;
    }
    return null;
  }
  function annNorm(t) { return String(t || '').replace(/[ ​ ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  var ANN_BLK = 'p,h1,h2,h3,h4,h5,h6,li,td,th,dt,dd,div';
  function annBlocks(html) {
    var div = document.createElement('div'); div.innerHTML = html;
    div.querySelectorAll('style,script,.annbb').forEach(function (x) { x.remove(); });
    var out = [];
    div.querySelectorAll(ANN_BLK).forEach(function (b) {
      if (b.querySelector(ANN_BLK)) return;
      if (b.tagName === 'DIV' && !annNorm(b.textContent)) return;
      var rc = b.cloneNode(true); rc.querySelectorAll('br').forEach(function (x) { x.replaceWith('\u000b'); });   /* ขึ้นบรรทัดในย่อหน้า = soft line break ของ Google Doc */
      out.push({ k: b.tagName.toLowerCase(), t: annNorm(b.textContent), raw: rc.textContent.replace(/[\u00a0\u2009]/g, ' ').replace(/\u200b/g, '').replace(/\n+/g, ' ').replace(/^[ \u000b]+|[ \u000b]+$/g, '') });
    });
    return out;
  }
  /* diff ระดับย่อหน้า (LCS หลังตัดหัวท้ายที่ตรงกัน) → [['=',i,j] | ['-',i] | ['+',j]] */
  function annDiff(A, B) {
    var s = 0, ea = A.length, eb = B.length, out = [], i, j;
    while (s < ea && s < eb && A[s] === B[s]) s++;
    while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { ea--; eb--; }
    for (i = 0; i < s; i++) out.push(['=', i, i]);
    var n = ea - s, m = eb - s;
    if (n * m > 4e6) { for (i = s; i < ea; i++) out.push(['-', i]); for (j = s; j < eb; j++) out.push(['+', j]); }
    else {
      var L = []; for (i = 0; i <= n; i++) L.push(new Uint16Array(m + 1));
      for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = A[s + i] === B[s + j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      i = 0; j = 0;
      while (i < n && j < m) {
        if (A[s + i] === B[s + j]) { out.push(['=', s + i, s + j]); i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) { out.push(['-', s + i]); i++; }
        else { out.push(['+', s + j]); j++; }
      }
      for (; i < n; i++) out.push(['-', s + i]);
      for (; j < m; j++) out.push(['+', s + j]);
    }
    for (i = 0; ea + i < A.length; i++) out.push(['=', ea + i, eb + i]);
    return out;
  }
  function annDocOps(oldHTML, newHTML) {
    var A = annBlocks(oldHTML), B = annBlocks(newHTML), ops = [];
    var At = A.map(function (x) { return x.t; }), Bt = B.map(function (x) { return x.t; });
    function ref(i) { var c = 0; for (var x = 0; x < i; x++) if (At[x] === At[i]) c++; return { old: At[i], n: c, prev: i > 0 ? At[i - 1] : null, next: i < At.length - 1 ? At[i + 1] : null }; }
    var sc = annDiff(At, Bt), last = -1, k = 0;
    while (k < sc.length) {
      if (sc[k][0] === '=') { last = sc[k][1]; k++; continue; }
      var dels = [], adds = [];
      while (k < sc.length && sc[k][0] !== '=') { (sc[k][0] === '-' ? dels : adds).push(sc[k][1]); k++; }
      var pair = Math.min(dels.length, adds.length), q;
      for (q = 0; q < pair; q++) ops.push({ t: 'mod', at: ref(dels[q]), text: B[adds[q]].raw });
      for (q = pair; q < dels.length; q++) ops.push({ t: 'del', at: ref(dels[q]) });
      if (adds.length > pair) {
        var anchor = pair ? dels[pair - 1] : last, next = k < sc.length ? sc[k][1] : -1;
        ops.push({ t: 'ins', after: anchor >= 0 ? ref(anchor) : null, before: anchor < 0 && next >= 0 ? ref(next) : null,
          items: adds.slice(pair).map(function (j2) { return { text: B[j2].raw, k: B[j2].k }; }) });
      }
      if (dels.length) last = dels[dels.length - 1];
    }
    return ops;
  }
  /* ช่องในชีต: html ของกล่อง data-col → ค่าในช่อง (บรรทัด, "- " = bullet, ตัวหนา = **…**) */
  function annCellText(box) {
    var lines = [];
    function inl(n) {
      if (n.nodeType === 3) return n.data;
      if (n.nodeType !== 1 || n.classList.contains('annbb')) return '';
      if (n.tagName === 'BR') return '\n';
      var t = Array.prototype.map.call(n.childNodes, inl).join('');
      return /^(B|STRONG)$/.test(n.tagName) && t.trim() ? '**' + t + '**' : t;
    }
    Array.prototype.forEach.call(box.childNodes, function (n) {
      if (n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName)) Array.prototype.forEach.call(n.children, function (li) { lines.push('- ' + inl(li)); });
      else inl(n).split('\n').forEach(function (l) { lines.push(l); });
    });
    return lines.map(function (l) { return l.replace(/[ ​]/g, ' ').replace(/[ \t]+/g, ' ').trim(); }).filter(function (l) { return l && l !== '-'; }).join('\n');
  }
  function annCells(html) {
    var div = document.createElement('div'); div.innerHTML = html; annUnwrap(div);
    var m = {}; div.querySelectorAll('[data-col]').forEach(function (b) { m[b.getAttribute('data-col')] = annCellText(b); });
    return m;
  }
  function annCellOps(oldHTML, newHTML) {
    var a = annCells(oldHTML), b = annCells(newHTML), ops = [];
    Object.keys(b).forEach(function (j) { if (a[j] !== b[j]) ops.push({ t: 'cell', col: +j, value: b[j] }); });
    return ops;
  }
  function annSame(tg, h1, h2) {
    if (tg.kind === 'sheet') return JSON.stringify(annCells(h1)) === JSON.stringify(annCells(h2));
    return annBlocks(h1).map(function (x) { return x.t; }).join('\n') === annBlocks(h2).map(function (x) { return x.t; }).join('\n');
  }
  /* ตอนบันทึกฉบับที่แก้: เตรียมสิ่งที่ต้องส่งเข้าไฟล์ (เทียบกับสิ่งที่ไฟล์มีอยู่ตอนนี้) */
  function annPlanSync(el, k, prevE, origClean, h) {
    var tg = annTarget(k);
    if (!tg) return null;
    var ps = prevE && prevE.sync;
    var base = ps && ps.st === 'ok' ? prevE.h : origClean;   /* ส่งรอบก่อนเข้าไฟล์แล้ว → ไฟล์ตอนนี้ = ฉบับที่แก้ครั้งก่อน */
    var ops = tg.kind === 'sheet' ? annCellOps(base, h) : annDocOps(base, h);
    if (!ops.length) return ps && ps.st !== 'ok' ? null : ps || null;
    return { st: 'wait', tg: tg, ops: ops, at: Date.now() };
  }
  function annSyncMark(k, st, msg, local) {
    var e = SH[k]; if (!e || !e.sync) return;
    e.sync.st = st; e.sync.msg = msg || '';
    if (st === 'ok') { delete e.sync.ops; e.sync.done = Date.now(); }
    shCache(k, e);
    if (!local && FB && FB.user) FB.fs.updateDoc(shRef(k), { sync: e.sync }).catch(function (x) { console.warn('sync mark', x); });
    document.querySelectorAll(annSel$(k)).forEach(function (el) { el._annSync = st; el._annSyncMsg = msg || ''; annPaintBar(el); });
  }
  function aiPost(body) {
    return FB.user.getIdToken().then(function (tok) {
      body.token = tok;
      return fetch(aiUrl(), { method: 'POST', body: JSON.stringify(body) });   /* text/plain = ไม่มี preflight — Apps Script รับได้ */
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function annSyncSend(k) {
    var sy = SH[k] && SH[k].sync;
    if (!sy || !sy.ops || !(sy.st === 'wait' || sy.st === 'err' || sy.st === 'send')) return;
    if (!aiUrl()) { annSyncMark(k, 'wait', 'ยังไม่ได้ตั้งตัวเชื่อม Google (Apps Script) — ตั้งแล้วจะส่งให้เอง', true); return; }
    if (!FB || !FB.user) { annSyncMark(k, sy.st, 'รอคนที่เข้าสู่ระบบเปิดหน้านี้ แล้วจะส่งให้เอง', true); return; }
    claim(shRef(k), 'sync.st').then(function () {
      annSyncMark(k, 'send', '', true);
      return aiPost({ target: sy.tg, ops: sy.ops });
    }).then(function (res) {
      if (res.notai) annSyncMark(k, 'notai', 'ชื่อไฟล์ไม่ขึ้นต้น [AI] — สคริปต์ไม่แตะไฟล์นี้');
      else if (res.ok && !(res.miss || []).length) annSyncMark(k, 'ok');
      else annSyncMark(k, 'err', res.error || ('หาตำแหน่งในไฟล์ไม่เจอ ' + (res.miss || []).length + ' จุด: ' + (res.miss || []).slice(0, 3).join(' · ')));
    }).catch(function (e) { if (e && /taken|gone/.test(e.message)) return; annSyncMark(k, 'err', e.message || String(e)); });
  }

  /* ตอนเปิดหน้า: ส่งของที่ค้าง · ไฟล์มีของที่แก้แล้ว → เลิกใช้ฉบับในเว็บ */
  /* เวลาที่เนื้อหาในหน้านี้ดึงสดจากไฟล์ล่าสุด (0 = ไม่รู้/ใช้ snapshot) */
  function annFreshAt(k) {
    var i = k.indexOf(':'), pre = k.slice(0, i), rest = k.slice(i + 1);
    if (pre === 'g' && G.st === 'ready') { var n = G.by[rest], t = n && n.src === 'main' && n.tid && GL.tab[n.tid]; return t && !t.err && t.at || 0; }
    if (pre === 'd') return D.src === 'sheet' ? D.at || 0 : 0;
    return 0;
  }
  /* ส่งเข้าไฟล์สำเร็จแล้ว และเว็บดึงไฟล์มาใหม่หลังจากนั้น → ฉบับในเว็บหมดหน้าที่ (ถ้าใครแก้/ลบในไฟล์ต่อ ให้ตามไฟล์) */
  function annOverlayOld(k) {
    var e = SH[k], sy = e && e.sync;
    return !!(sy && sy.st === 'ok' && sy.done && annFreshAt(k) > sy.done + 5000);
  }
  function annSyncOnMount(el, k, e) {
    var sy = e.sync;
    el._annSync = sy ? sy.st : ''; el._annSyncMsg = sy ? sy.msg || '' : '';
    if (!sy) return false;
    /* ไฟล์มีของที่แก้แล้ว (สคริปต์หรือ Claude ลอกให้) หรือมีคนแก้ในไฟล์หลังจากนั้น → เลิกใช้ฉบับในเว็บ ไฟล์เป็นตัวจริง */
    if (sy.st !== 'notai' && (annSame(sy.tg, el._annOrig, e.h) || annOverlayOld(k) || (sy.st === 'ok' && e.b && e.b !== el._annBase))) {
      SH[k] = null; shCache(k, null); el._annSync = '';
      if (FB && FB.user) FB.fs.setDoc(shRef(k), { k: k, h: null, b: '', by: FB.user.uid, name: who(FB.user), at: FB.fs.serverTimestamp(), sync: null }).catch(function () { });
      return true;
    }
    if ((sy.st === 'wait' || sy.st === 'err' || sy.st === 'send') && !annSyncTried[k]) { annSyncTried[k] = 1; setTimeout(function () { annSyncSend(k); }, 600); }
    return false;
  }

  /* เข้าสู่ระบบแล้ว: ส่งทุกอย่างที่ค้าง (ของทุกคน ทุกหน้า — ไม่ต้องเปิดหน้านั้น) */
  function annSyncAllPending() {
    if (!FB || !FB.user || !aiUrl()) return;
    FB.fs.getDocs(FB.fs.query(FB.fs.collection(FB.db, 'poymor_edit'), FB.fs.where('sync.st', 'in', ['wait', 'err', 'send']))).then(function (qs) {
      qs.forEach(function (d) { var x = d.data(), k = x.k; if (!k) return; var rec = shRec(x); if (!rec) return; SH[k] = rec; shCache(k, rec); if (!annSyncTried[k]) { annSyncTried[k] = 1; annSyncSend(k); } });
    }).catch(function (e) { console.warn('pending edits', e); });
    stFlush();
  }


  /* =========================================================
     โครงสร้างที่ทุกคนเพิ่ม/ลบ/เปลี่ยนชื่อได้ (แชร์) — Firestore poymor_struct/<id>
     act: addtab {title, parent:<slug แม่>|'', ppath:[ชื่อแท็บแม่ในไฟล์…]} · rentab {slug, path, title} · deltab {slug, path}
          adddis {name, vals:[ค่าต่อคอลัมน์ของชีต]} · deldis {name, row}
     st:  wait → ok (ลอกเข้าไฟล์แล้ว) · manual (สคริปต์ทำไม่ได้ — คำสั่ง //update ggfile reverse all บอกว่าต้องทำอะไร) · err · notai · web (แก้แค่ในเว็บ)
     เมื่อไฟล์มีของนั้นแล้วและเว็บดึงฉบับใหม่มา รายการนี้ลบตัวเองทิ้ง
     ========================================================= */
  var STRUCT = [], stUnsub = null, stSending = {};
  try { STRUCT = JSON.parse(localStorage.getItem('poy-struct') || '[]') || []; } catch (e) { STRUCT = []; }
  function tsMs(x) { return x && x.toMillis ? x.toMillis() : x && x.seconds ? x.seconds * 1000 : +x || 0; }
  function stInit() {
    if (stUnsub || !FB) return;
    stUnsub = FB.fs.onSnapshot(FB.fs.collection(FB.db, 'poymor_struct'), function (qs) {
      var l = [];
      qs.forEach(function (d) { var x = d.data({ serverTimestamps: 'estimate' }); x.id = d.id; x.at = tsMs(x.at); l.push(x); });
      l.sort(function (a, b) { return a.at - b.at; });
      STRUCT = l;
      try { localStorage.setItem('poy-struct', JSON.stringify(l)); } catch (e) { }
      stChanged();
    }, function (e) { console.warn('poymor_struct', e); });
  }
  function stChanged() {
    if (G.st === 'ready') gBuild();
    if (D.rows) D.list = maiMerge();
    stClean();
    var n = route().name;
    if (!annEditing() && (n === 'kb' || n === 'diseases' || n === 'disease' || n === '' || n === 'search')) render(true);
    stFlush();
  }
  function stOf(act) { return STRUCT.filter(function (x) { return x.act === act; }); }
  function stAdd(rec, then) {
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน — เพิ่ม/ลบ/เปลี่ยนชื่อแล้วทุกคนเห็น'); return; }
    rec.by = FB.user.uid; rec.byName = who(FB.user); rec.at = FB.fs.serverTimestamp();
    rec.st = rec.st || 'wait'; rec.msg = '';
    FB.fs.addDoc(FB.fs.collection(FB.db, 'poymor_struct'), rec).then(function (ref) { if (then) then(ref.id); })
      .catch(function (e) { toast('บันทึกไม่สำเร็จ: ' + errMsg(e)); });
  }
  function stRef(id) { return FB.fs.doc(FB.db, 'poymor_struct', id); }
  function stDel(id) { if (FB && FB.user) FB.fs.deleteDoc(stRef(id)).catch(function () { }); }
  /* จองงาน (กันสองเครื่องส่งซ้ำ) — สำเร็จ = เครื่องนี้เป็นคนส่ง */
  function claim(ref, field) {
    return FB.fs.runTransaction(FB.db, function (tx) {
      return tx.get(ref).then(function (d) {
        if (!d.exists()) throw new Error('gone');
        var v = d.data(), cur = field === 'sync.st' ? (v.sync || {}).st : v.st, at = tsMs(field === 'sync.st' ? (v.sync || {}).claimAt : v.claimAt);
        if (!(cur === 'wait' || cur === 'err' || (cur === 'send' && Date.now() - at > 120000))) throw new Error('taken');
        var up = {}; up[field] = 'send'; up[field === 'sync.st' ? 'sync.claimAt' : 'claimAt'] = Date.now();
        tx.update(ref, up);
      });
    });
  }
  function stOp(x) {
    var sheetT = { kind: 'sheet', id: C.sheet && C.sheet.id, gid: String((C.sheet && C.sheet.gid) || '0') };
    var docT = { kind: 'doc', id: GD && GD.main.id };
    if (x.act === 'addtab') return { target: docT, ops: [{ t: 'addtab', path: x.ppath || [], title: x.title }] };
    if (x.act === 'rentab') return { target: docT, ops: [{ t: 'rentab', path: x.path, title: x.title }] };
    if (x.act === 'deltab') return { target: docT, ops: [{ t: 'deltab', path: x.path }] };
    if (x.act === 'adddis') return { target: sheetT, ops: [{ t: 'append', values: x.vals, nameCol: D.layout ? D.layout.role.name.j : 1 }] };
    if (x.act === 'deldis') return { target: sheetT, ops: [{ t: 'delrow', row: x.row, name: x.name, nameCol: D.layout ? D.layout.role.name.j : 1 }] };
    return null;
  }
  function stFlush() {
    if (!FB || !FB.user || !aiUrl()) return;
    STRUCT.forEach(function (x) {
      if (!(x.st === 'wait' || x.st === 'err' || (x.st === 'send' && Date.now() - tsMs(x.claimAt) > 120000)) || stSending[x.id]) return;
      var body = stOp(x); if (!body || !body.target.id) return;
      stSending[x.id] = 1;
      claim(stRef(x.id), 'st').then(function () { return aiPost(body); }).then(function (res) {
        var st = res.notai ? 'notai' : res.manual ? 'manual' : res.ok && !(res.miss || []).length ? 'ok' : 'err';
        return FB.fs.updateDoc(stRef(x.id), { st: st, msg: res.error || res.note || (res.miss || []).join(' · ') || '' });
      }).catch(function (e) {
        if (e && /taken|gone/.test(e.message)) return;
        FB.fs.updateDoc(stRef(x.id), { st: 'err', msg: e.message || String(e) }).catch(function () { });
      }).then(function () { delete stSending[x.id]; });
    });
  }
  /* ไฟล์มีของนั้นแล้ว (เว็บดึงฉบับใหม่มา) → ลบรายการทิ้ง */
  function gMainByPath(path) {
    if (G.st !== 'ready' || !path) return null;
    var level = G.nodes.filter(function (n) { return n.src === 'main' && !n.parent; }), hit = null;
    path.forEach(function (t, i) {
      hit = level.filter(function (n) { return (n.dtitle || n.title) === t; })[0] || null;
      level = hit ? hit.kids.filter(function (k) { return k.src === 'main'; }) : [];
      if (!hit) path = [];
    });
    return hit;
  }
  function stClean() {
    if (!FB || !FB.user) return;
    var gOk = G.st === 'ready' && G.main && G.main.at, mOk = D.src === 'sheet' && D.base;
    STRUCT.forEach(function (x) {
      if (x.st === 'web') return;
      if (gOk && x.act === 'addtab' && gMainByPath((x.ppath || []).concat([x.title]))) stDel(x.id);
      else if (gOk && x.act === 'rentab' && !gMainByPath(x.path) && gMainByPath(x.path.slice(0, -1).concat([x.title]))) stDel(x.id);
      else if (gOk && x.act === 'deltab' && !gMainByPath(x.path)) stDel(x.id);
      else if (mOk && x.act === 'adddis' && D.base.some(function (d) { return d.name.trim().toLowerCase() === x.name.trim().toLowerCase(); })) stDel(x.id);
      else if (mOk && x.act === 'deldis' && !D.base.some(function (d) { return d.name.trim().toLowerCase() === x.name.trim().toLowerCase(); })) stDel(x.id);
    });
  }
  /* แท็บที่สร้าง/เปลี่ยนชื่อ/ลบในเว็บ → ใส่ลงต้นไม้ของ Medical Soil (เรียกจาก gBuild) */
  function gStructApply(tops, add, by) {
    var gone = {};
    STRUCT.forEach(function (x) {
      if (x.act === 'addtab') {
        var parent = x.parent ? by[x.parent] : null;
        if (x.parent && !parent) return;
        var sibs = parent ? parent.kids : tops;
        if (sibs.some(function (k) { return (k.dtitle || k.title) === x.title && !k.web; })) return;   /* ไฟล์มีแท็บนี้แล้ว */
        var n = add({ title: x.title, dtitle: x.title, html: '', heads: [], kids: [], kind: 'doc', src: parent && parent.src !== 'main' && parent.src !== 'web' ? parent.src : 'web', slug: 'w-' + x.id, web: x });
        if (parent) { n.parent = parent; parent.kids.push(n); } else tops.push(n);
      } else if (x.act === 'rentab') {
        var r = by[x.slug]; if (r && r.title !== x.title) { r.title = x.title; r.ren = x; }
      } else if (x.act === 'deltab') {
        var d = by[x.slug]; if (d) gone[d.slug] = 1;
      }
    });
    function drop(list) { for (var i = list.length - 1; i >= 0; i--) { if (gone[list[i].slug]) list.splice(i, 1); else drop(list[i].kids); } }
    drop(tops);
    return gone;
  }
  /* ปุ่มเพิ่ม/เปลี่ยนชื่อ/ลบแท็บ */
  function gTabTools(n) {
    var st = n.web ? n.web.st : n.ren ? n.ren.st : '';
    var T = { wait: 'รอสร้างในไฟล์', send: 'กำลังส่ง…', manual: 'ต้องสร้างในไฟล์เอง', err: 'ส่งไม่สำเร็จ', ok: 'สร้างในไฟล์แล้ว รออัปเดต', notai: 'ไฟล์ไม่ใช่ [AI]', web: 'อยู่แค่ในเว็บ' };
    return '<div class="tabtools"><button type="button" class="chip" data-stact="sub" data-slug="' + esc(n.slug) + '">+ แท็บย่อย</button>' +
      '<button type="button" class="chip" data-stact="ren" data-slug="' + esc(n.slug) + '">เปลี่ยนชื่อ</button>' +
      '<button type="button" class="chip" data-stact="del" data-slug="' + esc(n.slug) + '">ลบแท็บ</button>' +
      (n.web ? '<span class="annflag' + (st === 'ok' ? '' : ' stale') + '" title="' + esc(n.web.msg || '') + '">แท็บใหม่ · ' + (T[st] || st) + '</span>' : '') +
      (n.ren ? '<span class="annflag stale" title="' + esc(n.ren.msg || '') + '">เปลี่ยนชื่อ · ' + (T[st] || st) + '</span>' : '') + '</div>';
  }
  function gNodeFile(n) { var p = gPath(n); return p.every(function (x) { return x.src === 'main' || x.src === 'web'; }); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-stact]'); if (!b) return;
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน — เพิ่ม/ลบ/เปลี่ยนชื่อแล้วทุกคนเห็น'); return; }
    var act = b.getAttribute('data-stact'), n = G.by[b.getAttribute('data-slug')], title;
    var dpath = function (x) { return gPath(x).map(function (y) { return y.dtitle || y.title; }); };
    if (act === 'top' || act === 'sub') {
      title = (prompt(act === 'top' ? 'ชื่อหมวดใหม่ (แท็บใหญ่)' : 'ชื่อแท็บย่อยใหม่ใต้ "' + n.title + '"') || '').trim();
      if (!title) return;
      var inFile = act === 'top' || gNodeFile(n);
      stAdd({ act: 'addtab', title: title, parent: act === 'top' ? '' : n.slug, ppath: act === 'top' ? [] : dpath(n), st: inFile ? 'wait' : 'web' }, function (id) { toast('เพิ่มแท็บ "' + title + '" แล้ว'); location.hash = '#/kb/w-' + id; });
    } else if (act === 'ren' && n) {
      title = (prompt('ชื่อใหม่ของแท็บ "' + n.title + '"', n.title) || '').trim();
      if (!title || title === n.title) return;
      if (n.web && n.web.st !== 'ok') { FB.fs.updateDoc(stRef(n.web.id), { title: title }).catch(function (x) { toast(errMsg(x)); }); return; }
      stAdd({ act: 'rentab', slug: n.slug, path: dpath(n), title: title, st: gNodeFile(n) ? 'wait' : 'web' });
    } else if (act === 'del' && n) {
      if (!confirm('ลบแท็บ "' + n.title + '"' + (n.kids.length ? ' และแท็บย่อยทั้งหมด (' + n.kids.length + ')' : '') + '? ' + (gNodeFile(n) && !n.web ? 'แท็บในไฟล์ [AI] จะถูกลบด้วย' : ''))) return;
      if (n.web && n.web.st !== 'ok') { stDel(n.web.id); gFlat(n).forEach(function (k) { if (k.web) stDel(k.web.id); }); location.hash = n.parent ? gHref(n.parent) : '#/kb'; return; }
      stAdd({ act: 'deltab', slug: n.slug, path: dpath(n), st: gNodeFile(n) ? 'wait' : 'web' }, function () { location.hash = n.parent ? gHref(n.parent) : '#/kb'; });
    }
  });

  /* ---------- แก้ป้ายวอร์ดของแท็บในเว็บ (ทุกคนเห็น · ไม่เขียนเข้าไฟล์) ---------- */
  /* เป้าหมายของตัวเลือกป้าย: แท็บใน Medical Soil (key = slug) หรือโรคใน 1000 MAI (key = d:<id>) */
  function tagTarget(key) {
    if (key.indexOf('d:') === 0) {
      var d = findDisease(key.slice(2)); if (!d) return null;
      var dw = dWebTags()[d.id];
      return { key: key, cur: dWards(d), web: !!dw, resetLbl: 'คืนค่าเดิม (ตาม Discovering ward)', note: 'ไม่ติ๊กเลย = ไม่ขึ้นในหน้าวอร์ดไหน · Discovering ward ในชีตไม่เปลี่ยน · ทุกคนเห็นเหมือนกัน',
        save: function (ward) { tagStore('dtag', { did: d.id, name: d.name }, function (x) { return x.did === d.id; }, ward); } };
    }
    var n = G.by[key]; if (!n) return null;
    return { key: key, cur: n.wards || [], web: !!gWebTags()[n.slug], resetLbl: 'คืนค่าเดิม' + (n.parent && !(GD.tags || {})[n.title] ? ' (ตามแท็บแม่)' : ''), note: 'ไม่ติ๊กเลย = ยังไม่มีวอร์ด · แท็บย่อยได้ป้ายตามแท็บนี้ (เว้นแต่แท็บย่อยตั้งของตัวเอง) · ทุกคนเห็นเหมือนกัน',
      save: function (ward) { tagStore('tag', { slug: n.slug, title: n.title }, function (x) { return x.slug === n.slug; }, ward); } };
  }
  function tagPickHTML(t) {
    var box = function (w) { return '<label class="tagck" style="--w:' + w.c + '"><input type="checkbox" value="' + w.id + '"' + (t.cur.indexOf(w.id) >= 0 ? ' checked' : '') + '><span>' + esc(w.name) + '</span></label>'; };
    var grp = function (y, lab) { var ws = CLI.wards.filter(function (w) { return (w.y || 4) === y; }); return ws.length ? '<div class="tagrow"><span class="label">' + lab + '</span><div class="tagcks">' + ws.map(box).join('') + '</div></div>' : ''; };
    return grp(4, 'ปี 4') + grp(5, 'ปี 5') +
      '<p class="muted" style="font-size:13px;margin:0">' + t.note + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="chip on" data-tagsave="' + esc(t.key) + '">บันทึกป้าย</button>' +
      (t.web ? '<button type="button" class="chip" data-tagreset="' + esc(t.key) + '">' + esc(t.resetLbl) + '</button>' : '') +
      '<button type="button" class="chip" data-tagcancel="' + esc(t.key) + '">ยกเลิก</button></div>';
  }
  function tagStore(act, rec, same, ward) {
    var old = STRUCT.filter(function (x) { return x.act === act && same(x); });
    stAdd(Object.assign({ act: act, ward: ward, st: 'web' }, rec), function () {
      old.forEach(function (x) { stDel(x.id); });
      toast(ward ? 'บันทึกป้ายแล้ว — ทุกคนเห็น' : 'คืนค่าป้ายเดิมแล้ว');
    });
  }
  /* วอร์ดของโรค = ป้ายที่แก้ในเว็บ ถ้ามี · ไม่งั้นเริ่มจาก Discovering ward ในชีต (โรคหนึ่งเจอได้หลายวอร์ด) */
  function dWebTags() {
    var o = {};
    STRUCT.forEach(function (x) { if (x.act === 'dtag' && x.did) o[x.did] = x.ward == null ? null : { ward: x.ward }; });
    Object.keys(o).forEach(function (k) { if (!o[k]) delete o[k]; });
    return o;
  }
  function dDiscWards(d) { var v = dVals(d, 'ward'); return CLI.wards.filter(function (w) { return w.mai && v.indexOf(w.mai) >= 0; }).map(function (w) { return w.id; }); }
  function dWards(d) { var t = dWebTags()[d.id]; return (t ? t.ward : dDiscWards(d)).filter(function (id) { return !!wardById(id); }); }
  function dWardLine(d) {
    var ws = dWards(d), key = 'd:' + d.id;
    return '<div class="kbtags"><span class="kbtag lv">เจอได้ในวอร์ด</span>' + (ws.length ? ws.map(function (id) { var w = wardById(id); return '<a class="kbtag" href="#/kb/ward/' + w.id + '" style="--w:' + w.c + '">' + esc(w.name) + '</a>'; }).join('') : '<span class="kbtag lv">ยังไม่ได้ติด</span>') +
      '<button type="button" class="kbtag kbtagedit" data-tagedit="' + esc(key) + '" aria-expanded="false">แก้ป้ายวอร์ด</button></div><div class="tagpick" data-tagpick="' + esc(key) + '" hidden></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tagedit],[data-tagsave],[data-tagreset],[data-tagcancel]'); if (!b) return;
    var key = b.getAttribute('data-tagedit') || b.getAttribute('data-tagsave') || b.getAttribute('data-tagreset') || b.getAttribute('data-tagcancel');
    var t = tagTarget(key), sel = window.CSS && CSS.escape ? CSS.escape(key) : key;
    var pk = document.querySelector('[data-tagpick="' + sel + '"]'), ed = document.querySelector('[data-tagedit="' + sel + '"]');
    if (!t || !pk) return;
    if (b.hasAttribute('data-tagcancel')) { pk.hidden = true; if (ed) ed.setAttribute('aria-expanded', 'false'); return; }
    if (b.hasAttribute('data-tagedit')) {
      if (!pk.hidden) { pk.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
      if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน — แก้ป้ายแล้วทุกคนเห็น'); return; }
      pk.innerHTML = tagPickHTML(t); pk.hidden = false; b.setAttribute('aria-expanded', 'true'); return;
    }
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
    if (b.hasAttribute('data-tagreset')) { t.save(null); return; }
    t.save(Array.prototype.map.call(pk.querySelectorAll('input:checked'), function (x) { return x.value; }));
  });

  /* ---------- 1000 MAI: โรคที่เพิ่ม/ลบในเว็บ ---------- */
  function maiStruct(rows) { D.rows = rows; return maiMerge(); }
  function maiMerge() {
    var base = build(D.rows), names = {};
    D.base = base;
    base.forEach(function (d) { names[d.name.trim().toLowerCase()] = 1; });
    var adds = stOf('adddis').filter(function (x) { return !names[x.name.trim().toLowerCase()]; });
    var list = adds.length ? build(D.rows.concat(adds.map(function (x) { return x.vals; }))) : base;
    var pend = {}; adds.forEach(function (x) { pend[x.name.trim().toLowerCase()] = x; });
    var del = {}; stOf('deldis').forEach(function (x) { del[x.name.trim().toLowerCase()] = x; });
    list.forEach(function (d) { var k = d.name.trim().toLowerCase(); if (pend[k] && d.row > D.rows.length) d.pend = pend[k]; });
    return list.filter(function (d) { return !del[d.name.trim().toLowerCase()]; });
  }
  /* ช่องเลือกหลายค่า (ระบบ / Symptom progression) — ตัวเลือกตาม dropdown ในชีต (data/mai.js) · ค่าในชีตคั่นด้วย ", " แบบ chip ของ Google Sheets */
  function mselOpts(role) { return role === 'sys' ? Object.keys(MAI.sysColors) : (MAI.order[role] || []); }
  function mselChip(role, v) { return tagHTML(role === 'sys' ? 'sys' : 'onset', v); }
  function mselHTML(id, j, role) {
    var opts = mselOpts(role);
    return '<div class="msel" data-msel="' + role + '"><input type="hidden" data-j="' + j + '" value="">' +
      '<button type="button" class="msel-btn" id="' + id + '" aria-haspopup="true" aria-expanded="false"><span class="msel-val"><span class="muted">— เลือกได้หลายอัน —</span></span><svg class="msel-car" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      '<div class="msel-pop" hidden role="group" aria-label="ตัวเลือก">' +
      '<div class="msel-list">' + opts.map(function (v) {
        return '<label class="msel-opt"><input type="checkbox" value="' + esc(v) + '">' + mselChip(role, v) + '</label>';
      }).join('') + '</div>' +
      '<div class="msel-foot"><button type="button" class="chip" data-mselclr>ล้าง</button><button type="button" class="chip on" data-mseldone>เสร็จ</button></div></div></div>';
  }
  function mselSync(box) {
    var role = box.getAttribute('data-msel'), vals = Array.prototype.map.call(box.querySelectorAll('.msel-opt input:checked'), function (x) { return x.value; });
    box.querySelector('input[type=hidden]').value = vals.join(', ');
    box.querySelector('.msel-val').innerHTML = vals.length ? vals.map(function (v) { return mselChip(role, v); }).join('') : '<span class="muted">— เลือกได้หลายอัน —</span>';
  }
  function mselClose(box) { if (!box) return; box.querySelector('.msel-pop').hidden = true; box.querySelector('.msel-btn').setAttribute('aria-expanded', 'false'); }
  document.addEventListener('click', function (e) {
    var box = e.target.closest('.msel');
    document.querySelectorAll('.msel').forEach(function (b) { if (b !== box) mselClose(b); });
    if (!box) return;
    if (e.target.closest('.msel-btn')) {
      var pop = box.querySelector('.msel-pop'), open = pop.hidden;
      pop.hidden = !open; e.target.closest('.msel-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
    } else if (e.target.closest('[data-mselclr]')) {
      box.querySelectorAll('.msel-opt input').forEach(function (x) { x.checked = false; }); mselSync(box);
    } else if (e.target.closest('[data-mseldone]')) { mselClose(box); box.querySelector('.msel-btn').focus(); }
  });
  document.addEventListener('change', function (e) { var box = e.target.closest && e.target.closest('.msel'); if (box) mselSync(box); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var box = e.target.closest && e.target.closest('.msel');
    if (box && !box.querySelector('.msel-pop').hidden) { mselClose(box); box.querySelector('.msel-btn').focus(); }
  });

  function maiNewPage() {
    var Lx = D.layout;
    var head = '<section class="wrap phead"><div style="display:flex;flex-direction:column;gap:14px"><nav aria-label="ตำแหน่ง" style="font-size:15px"><a href="#/diseases">1000 MAI</a><span class="muted"> › </span><span>เพิ่มโรค</span></nav><h1 style="font-size:clamp(36px,5vw,56px)">เพิ่มโรคใหม่</h1>' +
      '<p class="lede">กรอกเท่าที่มี — บันทึกแล้วทุกคนเห็น และเขียนเป็นแถวใหม่ใน Google Sheet "[AI] 1000 โรค" ให้เอง</p>' +
      '<button class="chip" type="button" data-mairules style="align-self:flex-start;min-height:40px">📖 กฎการตั้งชื่อโรค</button></div></section>';
    if (!Lx) return { title: 'เพิ่มโรค', html: head + '<section class="wrap" style="padding-bottom:80px"><p class="muted">' + (D.loading ? '<span class="spin" aria-hidden="true"></span> กำลังดึงชีต…' : 'ยังอ่านหัวตารางของชีตไม่ได้') + '</p></section>' };
    var opts = {}; ['ward', 'type', 'gen', 'onset'].forEach(function (k) { opts[k] = optsOf(k); });
    var f = Lx.cols.filter(function (c) { return c.role !== 'seen' && c.role !== 'no'; }).map(function (c) {
      var id = 'nf' + c.j, lab = '<label for="' + id + '" class="k" style="font-size:15px;font-weight:500">' + esc(c.label) + (c.role === 'name' ? ' *' : '') + '</label>';
      if (opts[c.role]) return '<div class="nfr">' + lab + '<select id="' + id + '" data-j="' + c.j + '"><option value="">—</option>' + opts[c.role].map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('') + '</select></div>';
      if (c.role === 'sys' || c.role === 'prog') return '<div class="nfr">' + lab + mselHTML(id, c.j, c.role) + '</div>';
      var fh = c.role === 'name' || c.role === 'alias' ? '<div class="nf-fmt" data-fmthint="' + c.role + '" aria-live="polite"></div>' : '';
      if (c.role === 'name' || c.role === 'icd') return '<div class="nfr">' + lab + '<input id="' + id + '" data-j="' + c.j + '"' + (c.role === 'name' ? ' required data-fmt="name" autocapitalize="words" spellcheck="false"' : '') + '>' + fh + '</div>';
      return '<div class="nfr">' + lab + '<textarea id="' + id + '" data-j="' + c.j + '" rows="3" placeholder="ขึ้นบรรทัดใหม่ด้วย - = bullet"' + (c.role === 'alias' ? ' data-fmt="alias"' : '') + '></textarea>' + fh + '</div>';
    }).join('');
    return {
      title: 'เพิ่มโรค', html: head + '<section class="wrap" style="padding-bottom:80px"><form class="sheet nform" id="nform">' + f +
        '<p class="muted" id="nfdraft" style="font-size:14px;margin:0" aria-live="polite"></p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">บันทึกโรคนี้</button><a class="btn ghost" href="#/diseases">ออก (ร่างยังเก็บไว้)</a><button class="btn ghost" type="button" id="nfclear">ล้างร่าง</button></div></form></section>',
      after: function () {
        /* ร่างที่ยังกรอกไม่เสร็จ: เก็บทุกครั้งที่พิมพ์/เลือก ออกจากหน้า ปิดแท็บ หรือเว็บวาดหน้าใหม่ตอนดึงชีต ก็กลับมาครบ */
        var fm = document.getElementById('nform'), dn = document.getElementById('nfdraft');
        function dGet() { var v = {}; fm.querySelectorAll('[data-j]').forEach(function (x) { if (x.value.trim()) v[x.getAttribute('data-j')] = x.value; }); return v; }
        function dSave() {
          var v = dGet();
          if (Object.keys(v).length) { LS.set('maidraft', { v: v, at: Date.now() }); dn.textContent = 'เก็บร่างไว้ในเครื่องนี้แล้ว · ' + fmtTime(new Date()); }
          else { LS.del('maidraft'); dn.textContent = ''; }
        }
        var dr = LS.get('maidraft', null);
        if (dr && dr.v) {
          fm.querySelectorAll('[data-j]').forEach(function (x) {
            var val = dr.v[x.getAttribute('data-j')]; if (val == null) return;
            x.value = val;
            var box = x.closest('.msel');
            if (box) { var on = val.split(/\s*,\s*/); box.querySelectorAll('.msel-opt input').forEach(function (c) { c.checked = on.indexOf(c.value) >= 0; }); mselSync(box); }
          });
          dn.textContent = 'กรอกต่อจากร่างที่เก็บไว้ · ' + fmtTime(new Date(dr.at));
        }
        fm.addEventListener('input', dSave);
        fm.addEventListener('change', dSave);
        /* ตรวจรูปแบบชื่อทันทีที่พิมพ์ (กฎการตั้งชื่อ) */
        function fmtHint() {
          var F = window.POY_MAIFMT; if (!F) return;
          fm.querySelectorAll('[data-fmt]').forEach(function (x) {
            var box = fm.querySelector('[data-fmthint="' + x.getAttribute('data-fmt') + '"]'); if (!box) return;
            var lines = x.getAttribute('data-fmt') === 'alias' ? x.value.split(/\r?\n/).map(function (l) { return l.replace(/^\s*[-•*·]\s*/, '').trim(); }).filter(Boolean) : [x.value.trim()].filter(Boolean);
            var probs = [];
            lines.forEach(function (l) { F.check(l).forEach(function (p) { probs.push((lines.length > 1 ? '“' + l + '”: ' : '') + p.m); }); });
            box.innerHTML = probs.length ? '<span class="nf-bad">ยังไม่ตรงกฎการตั้งชื่อ</span><ul>' + probs.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : lines.length ? '<span class="nf-good">✓ ตรงกฎการตั้งชื่อ</span>' : '';
          });
        }
        fm.addEventListener('input', fmtHint);
        fmtHint();
        document.getElementById('nfclear').addEventListener('click', function () {
          if (!confirm('ล้างทุกช่องที่กรอกไว้?')) return;
          LS.del('maidraft'); render(false);
        });
        fm.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
          var vals = [];
          for (var j = 0; j < Lx.width; j++) vals.push('');
          this.querySelectorAll('[data-j]').forEach(function (x) { vals[+x.getAttribute('data-j')] = x.value.trim(); });
          var name = vals[Lx.role.name.j];
          if (!name) { toast('ใส่ชื่อโรคก่อน'); return; }
          if (D.list.some(function (d) { return d.name.trim().toLowerCase() === name.toLowerCase(); }) && !confirm('มี "' + name + '" อยู่แล้ว — เพิ่มซ้ำอีกแถว?')) return;
          stAdd({ act: 'adddis', name: name, vals: vals, st: C.sheet && C.sheet.id ? 'wait' : 'web' }, function () { LS.del('maidraft'); toast('เพิ่ม ' + name + ' แล้ว'); location.hash = '#/diseases'; });
        });
      }
    };
  }
  function maiDelBtn(d) {
    return '<button type="button" class="btn ghost" data-maidel="' + esc(d.name) + '" data-row="' + d.row + '">ลบโรคนี้</button>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-maidel]'); if (!b) return;
    var name = b.getAttribute('data-maidel'), d = D.list.filter(function (x) { return x.name === name; })[0];
    if (!FB || !FB.user) { toast('เข้าสู่ระบบก่อน'); return; }
    if (!confirm('ลบ "' + name + '" ออกจาก 1000 MAI? (แถวในชีต [AI] 1000 โรค จะถูกลบด้วย)')) return;
    if (d && d.pend) { stDel(d.pend.id); location.hash = '#/diseases'; return; }
    stAdd({ act: 'deldis', name: name, row: +b.getAttribute('data-row') }, function () { toast('ลบ ' + name + ' แล้ว'); location.hash = '#/diseases'; });
  });

  /* Symptomatology: algorithm ในบทเป็นของ interactive — ตอนแก้ล็อกไว้ และเก็บเป็นตัวแทน แล้วสร้างใหม่ตอนเปิด */
  function sxAnnHook(c, FM) {
    return {
      lock: function (el) { el.querySelectorAll('.fbox').forEach(function (f) { f.contentEditable = 'false'; }); },
      freeze: function (el) {
        el.querySelectorAll('.fbox').forEach(function (f) { var p = document.createElement('div'); p.className = 'flow'; p.setAttribute('data-flow', f.getAttribute('data-f')); f.parentNode.replaceChild(p, f); });
        el.querySelectorAll('details').forEach(function (d) { d.removeAttribute('open'); });
      },
      thaw: function (el) {
        el.innerHTML = el.innerHTML.replace(/<div class="flow" data-flow="([\w-]+)"><\/div>/g, function (m, id) { return FM[id] ? flowShell(FM[id]) : ''; });
        var st = syOpen(c.id);
        el.querySelectorAll('details.sxsec').forEach(function (d) { d.open = st.indexOf(d.getAttribute('data-sid')) >= 0; });
        el.querySelectorAll('details.sxbox').forEach(function (d) { d.open = st.indexOf(d.getAttribute('data-sid')) < 0; });
      }
    };
  }

  /* ---------- boot ---------- */
  var lm = new Date(document.lastModified);
  document.getElementById('built').textContent = isNaN(lm) ? '' : 'อัปเดตเว็บล่าสุด ' + fmtTime(lm);
  initDiseases();
  gLoad();
  tbBoot();
  render(false);
  initFB();
})();
