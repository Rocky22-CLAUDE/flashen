'use strict';
// Chống nhúng trang web vào iframe giả mạo (Anti-Clickjacking)
if (window.top !== window.self) {
  try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ''; throw new Error('Blocked framing'); }
}

/* ================== TIỆN ÍCH & BẢO MẬT DỮ LIỆU ================== */
const KEY = 'flashen.data.v1';
const DAY = 86400000;
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const safeId = (s) => (/^[a-zA-Z0-9_-]{1,48}$/.test(String(s ?? '')) ? String(s) : uid());
const safeStr = (s, max = 1000) => String(s ?? '').slice(0, max).trim();
const isBadKey = (k) => k === '__proto__' || k === 'constructor' || k === 'prototype';
function safeDriveUrl(u, fileId) {
  try {
    const p = new URL(String(u || ''));
    if (p.protocol === 'https:' && (p.hostname === 'drive.google.com' || p.hostname === 'docs.google.com')) return p.toString();
  } catch (e) {}
  return fileId ? `https://drive.google.com/file/d/${encodeURIComponent(safeId(fileId))}/view` : 'https://drive.google.com';
}
const dkey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sod = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const eod = () => sod() + DAY - 1;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?,;:]/g, '').replace(/\s+/g, ' ').trim();
const EMOJIS = ['📘', '☀️', '💬', '🤖', '✈️', '💼', '🍔', '🏠', '🎓', '💡', '❤️', '🌏', '🎬', '⚽', '🩺', '💻'];

/* ================== DỮ LIỆU ================== */
function newCard(deckId, f) {
  return {
    id: uid(), deckId: safeId(deckId),
    front: safeStr(f.front, 500), back: safeStr(f.back, 500),
    phonetic: safeStr(f.phonetic, 200), example: safeStr(f.example, 1000),
    ef: 2.5, interval: 0, reps: 0, lapses: 0, due: 0, last: null, created: Date.now(), u: Date.now(),
  };
}
function defaultSettings() { return { newPerDay: 20, autoSpeak: true, rate: 0.9, typeMode: false, theme: 'auto' }; }
function sanitizeData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.decks) || !Array.isArray(raw.cards)) return null;
  const decks = raw.decks.slice(0, 500).map((d) => ({
    id: safeId(d?.id),
    name: safeStr(d?.name || 'Bộ thẻ', 80),
    desc: safeStr(d?.desc, 200),
    emoji: safeStr(d?.emoji || '📘', 16),
    created: Number.isFinite(+d?.created) ? +d.created : Date.now(),
    u: Number.isFinite(+d?.u) ? +d.u : Date.now(),
  }));
  const deckSet = new Set(decks.map((d) => d.id));
  const cards = raw.cards.slice(0, 50000).filter((c) => c && deckSet.has(safeId(c.deckId))).map((c) => ({
    id: safeId(c.id),
    deckId: safeId(c.deckId),
    front: safeStr(c.front, 500),
    back: safeStr(c.back, 500),
    phonetic: safeStr(c.phonetic, 200),
    example: safeStr(c.example, 1000),
    ef: Math.min(5, Math.max(1.3, Number.isFinite(+c.ef) ? +c.ef : 2.5)),
    interval: Math.max(0, Number.isFinite(+c.interval) ? Math.round(+c.interval) : 0),
    reps: Math.max(0, Number.isFinite(+c.reps) ? Math.round(+c.reps) : 0),
    lapses: Math.max(0, Number.isFinite(+c.lapses) ? Math.round(+c.lapses) : 0),
    due: Math.max(0, Number.isFinite(+c.due) ? +c.due : 0),
    last: c.last && Number.isFinite(+c.last) ? +c.last : null,
    created: Number.isFinite(+c.created) ? +c.created : Date.now(),
    u: Number.isFinite(+c.u) ? +c.u : Date.now(),
  })).filter((c) => c.front && c.back);
  const log = {};
  if (raw.log && typeof raw.log === 'object') {
    for (const k of Object.keys(raw.log)) {
      if (isBadKey(k) || !/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      const x = raw.log[k];
      if (x && typeof x === 'object') {
        log[k] = {
          rev: Math.max(0, Number.isFinite(+x.rev) ? Math.round(+x.rev) : 0),
          nw: Math.max(0, Number.isFinite(+x.nw) ? Math.round(+x.nw) : 0),
          ci: Math.max(0, Number.isFinite(+x.ci) ? Math.round(+x.ci) : 0),
        };
      }
    }
  }
  const deleted = {};
  if (raw.deleted && typeof raw.deleted === 'object') {
    for (const k of Object.keys(raw.deleted)) {
      if (isBadKey(k) || !/^[a-zA-Z0-9_-]{1,48}$/.test(k)) continue;
      if (Number.isFinite(+raw.deleted[k])) deleted[k] = +raw.deleted[k];
    }
  }
  const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings = {
    newPerDay: Math.max(0, Math.min(500, Number.isFinite(+st.newPerDay) ? Math.round(+st.newPerDay) : 20)),
    autoSpeak: typeof st.autoSpeak === 'boolean' ? st.autoSpeak : true,
    rate: Math.max(0.5, Math.min(1.3, Number.isFinite(+st.rate) ? +st.rate : 0.9)),
    typeMode: !!st.typeMode,
    theme: ['light', 'dark', 'auto'].includes(st.theme) ? st.theme : 'auto',
  };
  return {
    decks, cards, log, deleted, settings,
    settingsU: Number.isFinite(+raw.settingsU) ? +raw.settingsU : 0,
    lastBackup: Number.isFinite(+raw.lastBackup) ? +raw.lastBackup : undefined,
    snoozeBackup: Number.isFinite(+raw.snoozeBackup) ? +raw.snoozeBackup : undefined,
  };
}
function seed() {
  const s = { decks: [], cards: [], log: {}, deleted: {}, settings: defaultSettings() };
  SAMPLE_DECKS.forEach((d) => {
    const id = uid();
    s.decks.push({ id, name: d.name, desc: d.desc, emoji: d.emoji, created: Date.now(), u: Date.now() });
    d.cards.forEach((c) => s.cards.push(newCard(id, { front: c[0], phonetic: c[1], back: c[2], example: c[3] })));
  });
  return s;
}
function load() {
  try {
    const clean = sanitizeData(JSON.parse(localStorage.getItem(KEY)));
    if (clean) return clean;
  } catch (e) { /* ignore */ }
  return seed();
}
let S = load();
// local = true: chỉ lưu trên máy, không kích hoạt đồng bộ
function save(local) {
  localStorage.setItem(KEY, JSON.stringify(S));
  if (!local) {
    if (typeof GD !== 'undefined' && GD.fileId) { GD.dirty = true; saveGD(); }
    queueSync();
  }
}

/* ================== GIAO DIỆN SÁNG / TỐI ================== */
const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function isDarkTheme() {
  const t = S.settings?.theme || 'auto';
  return t === 'dark' || (t === 'auto' && !!darkMQ?.matches);
}
function applyTheme() {
  const dark = isDarkTheme();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const btn = $('#themeToggle');
  if (btn) {
    btn.textContent = dark ? '☀️' : '🌙';
    btn.title = dark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối';
  }
}
function setTheme(mode) {
  S.settings.theme = mode;
  S.settingsU = Date.now();
  applyTheme();
  save();
  if (location.hash === '#/settings') route();
}
function toggleTheme() { setTheme(isDarkTheme() ? 'light' : 'dark'); }
if (darkMQ?.addEventListener) {
  darkMQ.addEventListener('change', () => { if ((S.settings?.theme || 'auto') === 'auto') applyTheme(); });
}

/* ================== LƯU & ĐỒNG BỘ GOOGLE DRIVE TRỰC TIẾP (OAUTH + GOOGLE PICKER) ================== */
// Khi gắn cố định clientId (và apiKey) tại đây rồi đẩy lên GitHub Pages, mọi người dùng chỉ cần bấm "Lưu tiến độ" -> chọn file trên Google Drive!
const GDRIVE_APP_DEFAULT = {
  clientId: '895244386129-pgi05kq2a5ova2goo2gdjf7l0ma4n6dn.apps.googleusercontent.com',
  apiKey: '',
};
const GDRIVE_CFG_KEY = 'flashen.gdcfg';
const GDRIVE_STATE_KEY = 'flashen.gdrive';
const SYNC_KEY = 'flashen.sync'; // tương thích ngược với Apps Script nếu đã dùng

function getGDriveCfg() {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(GDRIVE_CFG_KEY)) || {}; } catch (e) {}
  // Khóa chặt Client ID chính chủ trên tên miền chính thức để chống kẻ xấu gài Client ID giả mạo
  const lockedClient = GDRIVE_APP_DEFAULT.clientId && location.hostname.endsWith('github.io')
    ? GDRIVE_APP_DEFAULT.clientId
    : (local.clientId || GDRIVE_APP_DEFAULT.clientId || '');
  return {
    clientId: lockedClient.trim(),
    apiKey: (local.apiKey || GDRIVE_APP_DEFAULT.apiKey || '').trim(),
  };
}

// Két sắt cách ly OAuth Token trong bộ nhớ RAM (KHÔNG lưu token xuống localStorage hay gắn lên window)
const DriveVault = (() => {
  let accessToken = '';
  let expiresAt = 0;
  return {
    isValid: () => !!(accessToken && Date.now() < expiresAt - 30000),
    setToken: (tok, ttlSec) => {
      accessToken = String(tok || '');
      expiresAt = Date.now() + ((+ttlSec || 3599) * 1000);
    },
    revokeAndClear: () => {
      const tok = accessToken;
      accessToken = ''; expiresAt = 0;
      if (tok && window.google?.accounts?.oauth2?.revoke) {
        try { window.google.accounts.oauth2.revoke(tok, () => {}); } catch (e) {}
      }
    },
    configurePicker: (builder) => builder.setOAuthToken(accessToken),
    // Chỉ cho phép đính kèm Bearer token tới đúng máy chủ chính thức www.googleapis.com
    fetchGoogle: (url, opts = {}) => {
      const u = new URL(url);
      if (u.protocol !== 'https:' || u.hostname !== 'www.googleapis.com') {
        throw new Error('Đã chặn gửi token tới tên miền không được phép');
      }
      return fetch(u.toString(), {
        ...opts,
        headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + accessToken },
      });
    },
  };
})();

let GD = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(GDRIVE_STATE_KEY)) || {};
    // Xóa bỏ hoàn toàn token cũ nếu từng lưu trên đĩa trước đây
    delete raw.token; delete raw.expiresAt;
    return raw;
  } catch (e) { return {}; }
})();
const saveGD = () => {
  const { token, expiresAt, ...safeMeta } = GD;
  localStorage.setItem(GDRIVE_STATE_KEY, JSON.stringify(safeMeta));
};
const hasValidGDToken = () => DriveVault.isValid();

let SY = (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } })();
const saveSY = () => localStorage.setItem(SYNC_KEY, JSON.stringify(SY));
let syncState = 'off', syncErr = '', syncTimer = null, syncBusy = false, syncAgain = false;

function hasAnySync() { return !!(GD.fileId || SY.url); }

/* --- Tải thư viện Google Identity & Google Picker khi cần --- */
const scriptPromises = {};
function loadExternalScript(src) {
  if (scriptPromises[src]) return scriptPromises[src];
  scriptPromises[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = resolve;
    s.onerror = () => { delete scriptPromises[src]; reject(new Error('Không tải được thư viện Google (kiểm tra kết nối mạng)')); };
    document.head.appendChild(s);
  });
  return scriptPromises[src];
}
async function ensureGsiLoaded() {
  if (window.google?.accounts?.oauth2) return;
  await loadExternalScript('https://accounts.google.com/gsi/client');
}
async function ensurePickerLoaded() {
  if (window.google?.picker) return;
  await loadExternalScript('https://apis.google.com/js/api.js');
  await new Promise((resolve, reject) => {
    window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Không tải được Google Picker')) });
  });
}

/* --- Xác thực tài khoản Google --- */
async function gdriveRequestToken(interactive = true) {
  const cfg = getGDriveCfg();
  if (!cfg.clientId) throw new Error('Chưa cấu hình Google Client ID');
  await ensureGsiLoaded();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email',
      hint: GD.email || '',
      callback: async (resp) => {
        if (resp.error) { reject(new Error(resp.error_description || resp.error)); return; }
        DriveVault.setToken(resp.access_token, resp.expires_in);
        try {
          const u = await DriveVault.fetchGoogle('https://www.googleapis.com/oauth2/v3/userinfo')
            .then((r) => (r.ok ? r.json() : null));
          if (u?.email) GD.email = safeStr(u.email, 120);
        } catch (e) {}
        saveGD();
        resolve(true);
      },
      error_callback: (err) => reject(new Error(err?.message || 'Đã đóng cửa sổ đăng nhập Google')),
    });
    client.requestAccessToken({ prompt: interactive && !GD.email ? 'select_account' : '' });
  });
}

/* --- Gọi Google Drive REST API v3 --- */
async function gdFetch(url, opts = {}) {
  if (!hasValidGDToken()) {
    setSync('expired');
    throw new Error('Phiên Google Drive đã hết hạn – hãy bấm "Kết nối lại Drive"');
  }
  const r = await DriveVault.fetchGoogle(url, opts);
  if (r.status === 401 || r.status === 403) {
    DriveVault.revokeAndClear(); setSync('expired');
    throw new Error('Phiên đăng nhập hết hạn – hãy bấm "Kết nối lại Drive"');
  }
  if (r.status === 404) {
    throw new Error('Không tìm thấy file trên Google Drive (có thể file đã bị xóa)');
  }
  if (!r.ok) {
    let msg = `Lỗi Google Drive (${r.status})`;
    try { const j = await r.json(); if (j.error?.message) msg = j.error.message; } catch (e) {}
    throw new Error(msg);
  }
  return r;
}

async function gdriveReadFile(fileId) {
  const r = await gdFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
  const txt = await r.text();
  if (!txt || !txt.trim()) return null;
  try { return sanitizeData(JSON.parse(txt)); } catch (e) { return null; }
}

async function gdriveWriteFile(fileId, dataObj, isUnload = false) {
  const body = JSON.stringify(dataObj);
  await gdFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body,
    ...(isUnload && body.length < 60000 ? { keepalive: true } : {}),
  });
}

async function gdriveEnsureFolder(folderName = 'FlashEN') {
  const safeFolder = String(folderName).replace(/['\\]/g, '');
  const q = encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and name='${safeFolder}' and trashed=false`);
  const r = await gdFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`);
  const j = await r.json();
  if (j.files?.length) return j.files[0].id;
  const cr = await gdFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ name: folderName, mimeType: 'application/vnd.google-apps.folder' }),
  });
  return (await cr.json()).id;
}

async function gdriveCreateFile(name, parentId, dataObj) {
  const cleanName = (name || 'flashen-progress.json').trim().replace(/(\.json)?$/i, '.json');
  const meta = { name: cleanName, mimeType: 'application/json' };
  if (parentId) meta.parents = [parentId];
  const boundary = '-------flashen' + Date.now();
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(meta) +
    `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(dataObj) +
    `\r\n--${boundary}--`;
  const r = await gdFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
    body,
  });
  return r.json();
}

async function gdriveListOwnFiles() {
  const q = encodeURIComponent(`mimeType='application/json' and trashed=false`);
  const r = await gdFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,webViewLink)&pageSize=20`);
  const j = await r.json();
  return j.files || [];
}

/* --- Chuyển sang Google Drive để chọn file (Google Picker hoặc trình chọn Drive tích hợp) --- */
async function pickDriveFile() {
  const cfg = getGDriveCfg();
  if (!hasValidGDToken()) {
    try { await gdriveRequestToken(true); }
    catch (e) { toast('⚠ ' + e.message); return; }
  }
  if (cfg.apiKey) {
    try {
      await ensurePickerLoaded();
      closeModal();
      const P = window.google.picker;
      const appId = cfg.clientId.split('-')[0] || '';
      const docsView = new P.DocsView(P.ViewId.DOCS)
        .setIncludeFolders(true)
        .setMimeTypes('application/json,text/plain')
        .setLabel('Chọn file tiến độ có sẵn (.json)');
      const folderView = new P.DocsView(P.ViewId.FOLDERS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMimeTypes('application/vnd.google-apps.folder')
        .setLabel('Chọn thư mục để tạo file mới');
      const builder = DriveVault.configurePicker(new P.PickerBuilder()
        .setTitle('Chọn file lưu tiến độ trên Google Drive (hoặc chọn thư mục để tạo mới)')
        .setDeveloperKey(cfg.apiKey)
        .setOrigin(window.location.protocol + '//' + window.location.host)
        .addView(docsView)
        .addView(folderView))
        .setCallback(async (data) => {
          if (data[P.Response.ACTION] === P.Action.PICKED) {
            const doc = data[P.Response.DOCUMENTS][0];
            if (doc.mimeType === 'application/vnd.google-apps.folder') {
              await createAndBindInFolder(doc.id, doc.name);
            } else {
              await bindExistingDriveFile(doc.id, doc.name, doc.url || '');
            }
          } else if (data[P.Response.ACTION] === P.Action.CANCEL && !GD.fileId) {
            openAfterPickerCancelModal();
          }
        });
      if (/^\d+$/.test(appId)) builder.setAppId(appId);
      builder.build().setVisible(true);
      return;
    } catch (e) {
      // Nếu API key chưa bật Picker API, tự động chuyển sang trình chọn file Google Drive tích hợp
    }
  }
  await openBuiltInDriveChooser();
}

function openAfterPickerCancelModal() {
  openModal(`
    <h2>💾 Tạo file lưu mới trên Google Drive?</h2>
    <p class="muted small">Nếu trên Google Drive của anh chưa có sẵn file tiến độ, bấm nút bên dưới để hệ thống tự tạo file <code>flashen-progress.json</code> trong thư mục <b>FlashEN</b> trên Google Drive và tự động lưu từ nay về sau.</p>
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Để sau</button>
      <button type="button" class="btn btn-ghost" onclick="pickDriveFile()">📂 Mở lại Google Drive</button>
      <button type="button" class="btn btn-primary" onclick="autoCreateDefaultDriveFile()">➕ Tạo file mới & Tự động lưu</button>
    </div>`);
}

async function openBuiltInDriveChooser() {
  openModal(`<h2>☁️ Đang mở danh sách file trên Google Drive...</h2><p class="muted small">Tài khoản: <b>${esc(GD.email || 'Google Drive')}</b></p>`);
  let files = [];
  try { files = await gdriveListOwnFiles(); } catch (e) {}
  const listHtml = files.length
    ? `<div class="small" style="font-weight:700;margin-top:6px">Chọn file tiến độ có sẵn trên Google Drive:</div>
       <div class="drive-file-list">${files.map((f) => {
         const dt = f.modifiedTime ? new Date(f.modifiedTime).toLocaleString('vi-VN') : '';
         return `<button type="button" class="drive-file-item" data-fid="${esc(f.id)}" data-fname="${esc(f.name)}" data-furl="${esc(f.webViewLink || '')}">
           <div><b>📄 ${esc(f.name)}</b><div class="muted small">Cập nhật: ${esc(dt)}</div></div>
           <span class="pill ok">Chọn</span>
         </button>`;
       }).join('')}</div>
       <div class="or">— hoặc tạo file lưu mới trên Google Drive —</div>`
    : `<p class="muted small">Chưa có file tiến độ nào của FlashEN trên Google Drive này. Hãy đặt tên file dưới đây để tạo trên thư mục <b>FlashEN</b> trong Google Drive của anh:</p>`;

  openModal(`
    <h2>☁️ Chọn file lưu trên Google Drive</h2>
    <p class="muted small">Tài khoản: <b>${esc(GD.email || 'Đã đăng nhập')}</b> · <a class="link" href="https://drive.google.com" target="_blank" rel="noopener">Mở xem Google Drive ↗</a></p>
    ${listHtml}
    <form id="newDriveFileForm" class="form">
      <label>Tên file lưu trên Google Drive (thư mục FlashEN)
        <input name="fname" value="flashen-progress.json" required>
      </label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>
        <button type="submit" class="btn btn-primary">➕ Tạo file này & Tự động lưu</button>
      </div>
    </form>`);
  document.querySelectorAll('[data-fid]').forEach((b) => {
    b.onclick = () => bindExistingDriveFile(b.dataset.fid, b.dataset.fname, b.dataset.furl);
  });
  $('#newDriveFileForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Đang tạo trên Google Drive...';
    await autoCreateDefaultDriveFile(e.target.fname.value);
  };
}

async function createAndBindInFolder(folderId, folderName) {
  try {
    setSync('syncing'); toast(`Đang tạo file lưu trong thư mục "${folderName}"...`);
    const f = await gdriveCreateFile('flashen-progress.json', folderId, syncData());
    Object.assign(GD, { fileId: f.id, fileName: f.name, webViewLink: f.webViewLink || '', lastSync: Date.now(), dirty: false });
    saveGD(); setSync('ok');
    toast(`✓ Đã tạo "${f.name}" trên Google Drive! Hệ thống sẽ tự động lưu.`);
    route();
  } catch (e) { syncErr = e.message; setSync('error'); alert('Không tạo được file: ' + e.message); }
}

async function autoCreateDefaultDriveFile(customName = 'flashen-progress.json') {
  try {
    setSync('syncing');
    const folderId = await gdriveEnsureFolder('FlashEN');
    const f = await gdriveCreateFile(customName, folderId, syncData());
    Object.assign(GD, { fileId: f.id, fileName: f.name, webViewLink: f.webViewLink || '', lastSync: Date.now(), dirty: false });
    saveGD(); closeModal(); setSync('ok');
    toast(`✓ Đã lưu vào Google Drive (FlashEN/${f.name})! Từ giờ hệ thống tự động lưu.`);
    route();
  } catch (e) { syncErr = e.message; setSync('error'); alert('Lỗi tạo file trên Google Drive: ' + e.message); }
}

async function bindExistingDriveFile(fileId, fileName, webViewLink = '') {
  try {
    closeModal(); setSync('syncing'); toast(`Đang kết nối file "${fileName}"...`);
    const remote = await gdriveReadFile(fileId);
    Object.assign(GD, { fileId, fileName, webViewLink });
    saveGD();

    if (remote && Array.isArray(remote.cards)) {
      const localUntouched = !S.cards.some((c) => c.last) && !Object.values(S.log).some((x) => x?.ci || x?.rev);
      if (localUntouched) {
        S = { log: {}, deleted: {}, ...remote, settings: { ...defaultSettings(), ...(remote.settings || {}) }, lastBackup: S.lastBackup };
        save(true); applyTheme();
        await gdriveWriteFile(fileId, syncData());
        GD.lastSync = Date.now(); GD.dirty = false; saveGD(); setSync('ok');
        toast(`✓ Đã tải tiến độ từ "${fileName}" & bật tự động lưu!`);
        route();
        return;
      }
      openModal(`
        <h2>🔄 Đồng bộ với file "${esc(fileName)}"</h2>
        <p class="muted small">File trên Google Drive đã có <b>${remote.decks?.length || 0}</b> bộ thẻ (<b>${remote.cards.length}</b> thẻ). Anh muốn xử lý dữ liệu như thế nào?</p>
        <div class="form">
          <button type="button" class="btn btn-primary" id="mergeChoice">🔀 Gộp chung tiến độ máy này & Google Drive (Khuyên dùng)</button>
          <button type="button" class="btn btn-ghost" id="remoteChoice">☁️ Dùng toàn bộ dữ liệu từ file trên Google Drive</button>
          <button type="button" class="btn btn-ghost" id="localChoice">💻 Ghi đè dữ liệu trên máy này lên file Google Drive</button>
        </div>`);
      const finishChoice = async (newData) => {
        closeModal(); setSync('syncing');
        S = { ...S, ...newData }; save(true); applyTheme();
        await gdriveWriteFile(fileId, syncData());
        GD.lastSync = Date.now(); GD.dirty = false; saveGD(); setSync('ok');
        toast('✓ Đã đồng bộ & bật tự động lưu Google Drive!');
        route();
      };
      $('#mergeChoice').onclick = () => finishChoice(merge(syncData(), remote));
      $('#remoteChoice').onclick = () => finishChoice({ log: {}, deleted: {}, ...remote, settings: { ...defaultSettings(), ...(remote.settings || {}) } });
      $('#localChoice').onclick = () => finishChoice(syncData());
      return;
    }

    // File rỗng hoặc mới tinh -> lưu dữ liệu hiện tại vào luôn
    await gdriveWriteFile(fileId, syncData());
    GD.lastSync = Date.now(); GD.dirty = false; saveGD(); setSync('ok');
    toast(`✓ Đã lưu vào "${fileName}"! Từ giờ hệ thống sẽ tự động lưu.`);
    route();
  } catch (e) {
    syncErr = e.message; setSync('error');
    alert('Không đọc/ghi được file đã chọn: ' + e.message);
  }
}

/* --- Khi người dùng bấm nút "💾 Lưu tiến độ" trên thanh menu --- */
async function onSaveProgressClick() {
  if (location.protocol === 'file:') {
    openModal(`
      <h2>🌐 Mở bản Online để kết nối Google Drive</h2>
      <p class="muted small">Vì lý do bảo mật của Google, tính năng đăng nhập & chọn file trực tiếp trên Google Drive chỉ hoạt động trên đường link web Online (<code>https://</code>), không chạy khi mở từ ổ cứng (<code>file://</code>).</p>
      <div class="drive-info-box small">
        <b>Link web Online của anh:</b><br>
        <a class="link" href="https://rocky22-claude.github.io/flashen/" target="_blank" rel="noopener">https://rocky22-claude.github.io/flashen/</a>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" onclick="exportAll()">⇩ Tải file sao lưu về máy</button>
        <a class="btn btn-primary" href="https://rocky22-claude.github.io/flashen/" target="_blank" rel="noopener">🌐 Mở bản Online ngay</a>
      </div>`);
    return;
  }

  const cfg = getGDriveCfg();
  if (!cfg.clientId && !SY.url) {
    openGDriveAppSetupModal();
    return;
  }

  // Đã chọn file trên Google Drive trước đó
  if (GD.fileId) {
    if (!hasValidGDToken()) {
      await gdriveReconnect();
      return;
    }
    sync();
    openDriveStatusModal();
    return;
  }

  // Nếu đang dùng Apps Script cũ và chưa có Client ID
  if (SY.url && !cfg.clientId) {
    location.hash = '#/settings';
    return;
  }

  // Lần đầu bấm "Lưu tiến độ" -> chuyển sang đăng nhập Google & chọn file trên Google Drive
  try {
    toast('Đang mở đăng nhập Google Drive...');
    await gdriveRequestToken(true);
    await pickDriveFile();
  } catch (e) {
    toast('⚠ ' + e.message);
  }
}

async function gdriveReconnect() {
  try {
    setSync('syncing'); toast('Đang kết nối lại Google Drive...');
    await gdriveRequestToken(false);
    await sync();
    if (syncState === 'ok') toast('✓ Đã kết nối lại & tự động lưu Google Drive!');
  } catch (e) {
    setSync('expired');
    toast('⚠ ' + e.message);
  }
  if (!SES && $('#modal').classList.contains('hidden')) route();
}

function openDriveStatusModal() {
  const driveUrl = safeDriveUrl(GD.webViewLink, GD.fileId);
  openModal(`
    <h2>☁️ Tự động lưu Google Drive <span class="pill ok">Đang bật</span></h2>
    <div class="drive-info-box">
      <div class="drive-info-row"><span class="muted">Tài khoản:</span><b>${esc(GD.email || 'Google Drive')}</b></div>
      <div class="drive-info-row"><span class="muted">File đang lưu:</span><b>📄 ${esc(GD.fileName || 'flashen-progress.json')}</b></div>
      <div class="drive-info-row"><span class="muted">Trạng thái:</span><b id="modalSyncText">${esc(syncLabel())}</b></div>
    </div>
    <p class="muted small">Mỗi khi anh ôn thẻ, thêm từ mới hoặc điểm danh ngày mới, hệ thống tự động lưu ngầm vào file trên mà anh không cần bấm lại.</p>
    <div class="row-gap" style="margin-top:14px">
      <button type="button" class="btn btn-primary" onclick="sync();toast('Đang lưu lên Google Drive...')">🔄 Lưu ngay</button>
      <a class="btn btn-ghost" href="${esc(driveUrl)}" target="_blank" rel="noopener">↗ Xem trên Drive</a>
      <button type="button" class="btn btn-ghost" onclick="pickDriveFile()">📂 Đổi file khác</button>
      <button type="button" class="btn btn-danger" onclick="disconnectGDrive()">Ngắt kết nối</button>
    </div>`);
}

function disconnectGDrive() {
  if (!confirm('Ngắt tự động lưu & thu hồi phiên đăng nhập Google Drive trên trình duyệt này? (File trên Google Drive và dữ liệu trên máy vẫn giữ nguyên)')) return;
  DriveVault.revokeAndClear();
  GD = {}; saveGD(); closeModal(); setSync(SY.url ? 'ok' : 'off'); route();
}

function openGDriveAppSetupModal() {
  const cfg = getGDriveCfg();
  const origin = location.origin;
  openModal(`
    <h2>🔑 Gắn mã Google Drive cho trang web (1 lần duy nhất)</h2>
    <p class="muted small">Để nút <b>"💾 Lưu tiến độ"</b> mở được cửa sổ đăng nhập Google & chọn file trên Google Drive chính thức, Google yêu cầu chủ trang web tạo 1 mã <b>OAuth Client ID</b> miễn phí cho tên miền <code>${esc(origin)}</code>:</p>
    <details class="guide-box" open>
      <summary>📖 4 bước lấy mã miễn phí (2 phút)</summary>
      <ol class="guide small">
        <li>Mở <a class="link" href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud Console</a> → tạo Project mới (vd: <code>FlashEN</code>).</li>
        <li>Vào <a class="link" href="https://console.cloud.google.com/apis/library" target="_blank" rel="noopener">APIs & Services → Library</a> → tìm và bấm <b>Enable</b> cho <b>Google Drive API</b> và <b>Google Picker API</b>.</li>
        <li>Vào <a class="link" href="https://console.cloud.google.com/apis/credentials/consent" target="_blank" rel="noopener">OAuth consent screen</a> → chọn <b>External</b> → điền tên App <code>FlashEN</code> & email → Save → bấm <b>Publish App</b> (để bạn bè ai cũng đăng nhập được).</li>
        <li>Vào <a class="link" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials</a> → <b>+ Create Credentials</b>:
          <br>• Chọn <b>OAuth client ID</b> → loại <b>Web application</b> → mục <b>Authorized JavaScript origins</b> dán đúng: <code>${esc(origin)}</code> → Create → copy <b>Client ID</b>.
          <br>• (Tùy chọn để mở cửa sổ duyệt thư mục Drive) Bấm <b>+ Create Credentials → API key</b> → copy <b>API Key</b>.
        </li>
      </ol>
    </details>
    <form id="gdCfgForm" class="form">
      <label>Google OAuth Client ID *
        <input name="clientId" required placeholder="1234567890-xxxx.apps.googleusercontent.com" value="${esc(cfg.clientId)}" autocomplete="off">
      </label>
      <label>Google Picker API Key (không bắt buộc – có thì mở giao diện duyệt toàn bộ Google Drive)
        <input name="apiKey" placeholder="AIzaSy..." value="${esc(cfg.apiKey)}" autocomplete="off">
      </label>
      <p class="muted small">💡 Mẹo: Sau khi tạo xong, anh gửi mã Client ID này cho trợ lý AI để gắn cứng vào trang web — từ đó bạn bè mở link lên chỉ việc bấm <b>Lưu tiến độ</b> là chọn file trên Drive ngay!</p>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button>
        <button type="submit" class="btn btn-primary">Lưu & Mở Google Drive ngay</button>
      </div>
    </form>`);
  $('#gdCfgForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    localStorage.setItem(GDRIVE_CFG_KEY, JSON.stringify({ clientId: f.clientId.trim(), apiKey: f.apiKey.trim() }));
    closeModal();
    if (location.hash === '#/settings') route();
    await onSaveProgressClick();
  };
}

/* --- Logic gộp & tự động đồng bộ nền --- */
async function api(action, data, cfg = SY) {
  let u;
  try { u = new URL(String(cfg?.url || '')); } catch (e) { throw new Error('URL không hợp lệ'); }
  if (u.protocol !== 'https:' || (u.hostname !== 'script.google.com' && u.hostname !== 'script.googleusercontent.com')) {
    throw new Error('Đã chặn kết nối tới máy chủ không phải Google Apps Script');
  }
  let r;
  try {
    r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: cfg.key, action, data }) });
  } catch (e) { throw new Error('Không kết nối được (kiểm tra mạng hoặc URL)'); }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('URL không đúng, hoặc chưa chọn quyền truy cập "Bất kỳ ai" khi triển khai'); }
  if (!j.ok) throw new Error(j.error || 'Lỗi máy chủ');
  return j;
}
function syncData() { const { lastBackup, snoozeBackup, ...d } = S; return d; }
function mergeArr(a = [], b = [], del) {
  const m = new Map();
  for (const x of [...a, ...b]) { const o = m.get(x.id); if (!o || (x.u || 0) > (o.u || 0)) m.set(x.id, x); }
  return [...m.values()].filter((x) => !(del[x.id] && del[x.id] >= (x.u || 0)));
}
function merge(L, R) {
  const deleted = { ...(L.deleted || {}) };
  for (const k in (R.deleted || {})) deleted[k] = Math.max(deleted[k] || 0, R.deleted[k]);
  const log = { ...(L.log || {}) };
  for (const k in (R.log || {})) {
    const a = log[k], b = R.log[k];
    log[k] = a ? {
      rev: Math.max(a.rev || 0, b.rev || 0),
      nw: Math.max(a.nw || 0, b.nw || 0),
      ci: a.ci && b.ci ? Math.min(a.ci, b.ci) : (a.ci || b.ci || 0),
    } : b;
  }
  const decks = mergeArr(L.decks, R.decks, deleted);
  const ids = new Set(decks.map((d) => d.id));
  const cards = mergeArr(L.cards, R.cards, deleted).filter((c) => ids.has(c.deckId));
  const remoteSettings = (R.settingsU || 0) > (L.settingsU || 0);
  return { ...L, decks, cards, log, deleted,
    settings: remoteSettings ? { ...defaultSettings(), ...R.settings } : L.settings,
    settingsU: Math.max(L.settingsU || 0, R.settingsU || 0) };
}
function queueSync() {
  if (!hasAnySync()) return;
  if (GD.fileId && !hasValidGDToken()) { setSync('expired'); return; }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncTimer = null; sync(); }, 2500);
}
async function sync(opts = {}) {
  if (!hasAnySync()) return;
  if (GD.fileId && !hasValidGDToken()) { setSync('expired'); return; }
  if (syncBusy) { syncAgain = true; return; }
  syncBusy = true; setSync('syncing');
  try {
    let data = syncData();
    if (GD.fileId) {
      if (!opts.forcePush) {
        const remote = await gdriveReadFile(GD.fileId);
        if (remote && Array.isArray(remote.cards)) {
          const before = JSON.stringify(syncData());
          data = merge(syncData(), remote);
          if (JSON.stringify(data) !== before) {
            S = { ...S, ...data }; save(true); applyTheme();
            if (!SES && $('#modal').classList.contains('hidden')) route();
          }
        }
      }
      await gdriveWriteFile(GD.fileId, data, !!opts.isUnload);
      GD.lastSync = Date.now(); GD.dirty = false; saveGD(); setSync('ok');
    } else if (SY.url) {
      if (!opts.forcePush) {
        const r = await api('pull');
        const cleanRemote = sanitizeData(r.data);
        if (cleanRemote) {
          const before = JSON.stringify(syncData());
          data = merge(syncData(), cleanRemote);
          if (JSON.stringify(data) !== before) {
            S = { ...S, ...data }; save(true); applyTheme();
            if (!SES && $('#modal').classList.contains('hidden')) route();
          }
        }
      }
      await api('push', data);
      SY.lastSync = Date.now(); saveSY(); setSync('ok');
    }
  } catch (e) {
    syncErr = e.message;
    if (syncState !== 'expired') setSync('error');
  }
  syncBusy = false;
  if (syncAgain) { syncAgain = false; sync(); }
}
function syncLabel() {
  if (GD.fileId) {
    if (syncState === 'syncing') return `⟳ Đang lưu vào "${GD.fileName || 'Google Drive'}"...`;
    if (syncState === 'expired') return `Phiên Google tạm hết hạn${GD.dirty ? ' (có thay đổi chờ lưu)' : ''} – bấm để tiếp tục tự động lưu`;
    if (syncState === 'error') return '⚠ Lỗi: ' + syncErr;
    if (GD.lastSync) {
      const d = new Date(GD.lastSync);
      return `✓ Tự động lưu vào "${GD.fileName}" lúc ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} (${d.toLocaleDateString('vi-VN')})`;
    }
    return `Đã gắn file "${GD.fileName}"`;
  }
  if (!SY.url) return 'Chưa chọn file trên Google Drive';
  if (syncState === 'syncing') return '⟳ Đang đồng bộ...';
  if (syncState === 'error') return '⚠ Lỗi: ' + syncErr;
  if (SY.lastSync) { const d = new Date(SY.lastSync); return `✓ Đã lưu lên Google Drive lúc ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${d.toLocaleDateString('vi-VN')}`; }
  return 'Đã kết nối';
}
function setSync(st) {
  syncState = st;
  const btn = $('#saveDriveBtn');
  if (btn) {
    btn.className = 'save-drive-btn ' + (hasAnySync() ? st : 'off');
    if (!hasAnySync()) btn.innerHTML = '💾 <span>Lưu tiến độ</span>';
    else if (st === 'syncing') btn.innerHTML = '☁️ <span>Đang lưu...</span>';
    else if (st === 'expired') btn.innerHTML = '☁️ <span>Kết nối lại Drive</span>';
    else if (st === 'error') btn.innerHTML = '☁️ <span>Lỗi lưu ⚠</span>';
    else btn.innerHTML = '☁️ <span>Đã lưu Drive ✓</span>';
    btn.title = syncLabel();
  }
  const t = $('#syncText'); if (t) t.textContent = syncLabel();
  const mt = $('#modalSyncText'); if (mt) mt.textContent = syncLabel();
}
function driveReconnectBanner() {
  if (!GD.fileId || hasValidGDToken()) return '';
  return `<div class="drive-reconnect-bar">
    <div class="small">☁️ Đã gắn file Google Drive <b>${esc(GD.fileName || 'flashen-progress.json')}</b>${GD.dirty ? ' · <b>Có tiến độ mới chờ lưu</b>' : ''}. Bấm 1 chạm để bật tự động lưu cho phiên học hôm nay:</div>
    <button type="button" class="btn btn-primary btn-sm" onclick="gdriveReconnect()">☁️ Tiếp tục tự động lưu</button>
  </div>`;
}
async function connectSync(url, key) {
  const cfg = { url, key };
  toast('Đang kết nối Google Drive...');
  try {
    const r = await api('pull', null, cfg);
    const cleanRemote = sanitizeData(r.data);
    if (cleanRemote && (cleanRemote.cards.length || cleanRemote.decks.length)) {
      const useRemote = confirm(`Trên Google Drive đã có dữ liệu (${cleanRemote.decks.length} bộ thẻ, ${cleanRemote.cards.length} thẻ).\n\nOK = Dùng dữ liệu trên Drive (thay dữ liệu trên máy này) – khuyên dùng\nHủy = Gộp chung dữ liệu máy này với Drive`);
      if (useRemote) { S = { ...cleanRemote, lastBackup: S.lastBackup }; save(true); applyTheme(); }
    }
    SY = { url, key, lastSync: 0 }; saveSY();
    await sync();
    if (syncState === 'ok') toast('✓ Đã kết nối Google Drive'); else alert('Đã kết nối nhưng đồng bộ lỗi: ' + syncErr);
  } catch (e) {
    alert('Không kết nối được: ' + e.message);
  }
  location.hash = '#/settings'; route();
}
function disconnectSync() {
  if (!confirm('Ngắt kết nối Google Drive trên thiết bị này? (Dữ liệu trên Drive và trên máy vẫn được giữ nguyên)')) return;
  SY = {}; saveSY(); setSync('off'); route();
}
const encCode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const decCode = (s) => JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
function copyBox(title, text, note = '') {
  openModal(`<h2>${title}</h2>${note}<textarea class="input mono" rows="8" readonly id="copyArea">${esc(text)}</textarea>
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Đóng</button><button class="btn btn-primary" id="copyBtn">📋 Sao chép</button></div>`);
  const ta = $('#copyArea'); ta.focus(); ta.select();
  $('#copyBtn').onclick = () => {
    ta.select();
    const done = () => { toast('Đã sao chép'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => { document.execCommand('copy'); done(); });
    else { document.execCommand('copy'); done(); }
  };
}
function copyScript() { copyBox('Code Google Apps Script', APPS_SCRIPT, '<p class="muted small">Sao chép toàn bộ đoạn code này và dán vào script.google.com.</p>'); }
function copyConnectCode() {
  const code = encCode({ u: SY.url, k: SY.key });
  const link = /^https?:/.test(location.protocol) ? `${location.href.split('#')[0]}#/connect/${encodeURIComponent(code)}` : '';
  copyBox('Mã kết nối cho thiết bị khác', link || code,
    `<p class="muted small">Gửi ${link ? 'link' : 'mã'} này sang điện thoại (qua Zalo, email...). ${link ? 'Mở link trên điện thoại là tự kết nối.' : 'Trên điện thoại mở FlashEN → Cài đặt → dán vào ô <b>"Mã kết nối"</b> → Kết nối.'}<br>⚠ Không chia sẻ mã này cho người khác vì nó chứa mật khẩu.</p>`);
}
const APPS_SCRIPT = `/**
 * FlashEN – Đồng bộ dữ liệu học tiếng Anh với Google Drive
 * Dữ liệu được lưu trong thư mục "FlashEN" trên Google Drive của anh.
 */
var SECRET = 'DOI-MAT-KHAU-NAY';   // <<< ĐỔI thành mật khẩu riêng của anh
var FOLDER = 'FlashEN';
var FILE = 'flashen-data.json';
var KEEP_DAYS = 30;                // giữ bản sao lưu theo ngày trong 30 ngày

function doGet() { return out_({ ok: true, app: 'FlashEN sync' }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Dữ liệu không hợp lệ' }); }
  if (req.key !== SECRET) return out_({ ok: false, error: 'Sai mật khẩu' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var folder = folder_();
    var it = folder.getFilesByName(FILE);
    var file = it.hasNext() ? it.next() : null;
    if (req.action === 'pull') {
      return out_({ ok: true, data: file ? JSON.parse(file.getBlob().getDataAsString('UTF-8')) : null });
    }
    if (req.action === 'push') {
      var text = JSON.stringify(req.data);
      if (file) file.setContent(text); else folder.createFile(FILE, text, MimeType.PLAIN_TEXT);
      snapshot_(folder, text);
      return out_({ ok: true });
    }
    return out_({ ok: false, error: 'Lệnh không hợp lệ' });
  } finally {
    lock.releaseLock();
  }
}

function folder_() {
  var it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}

function snapshot_(folder, text) {
  var name = 'backup-' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') + '.json';
  var it = folder.getFilesByName(name);
  if (it.hasNext()) { it.next().setContent(text); return; }
  folder.createFile(name, text, MimeType.PLAIN_TEXT);
  var limit = Date.now() - KEEP_DAYS * 86400000;
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.getName().indexOf('backup-') === 0 && f.getDateCreated().getTime() < limit) f.setTrashed(true);
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
`;
save(true);

const isNew = (c) => !c.last;
const isDue = (c) => !!c.last && c.due <= eod();
function todayLog() { const k = dkey(); return S.log[k] || (S.log[k] = { rev: 0, nw: 0, ci: 0 }); }
const hasActive = (k) => { const x = S.log[k]; return !!(x && (x.ci || x.rev)); };
const isCheckedIn = (k = dkey()) => !!S.log[k]?.ci;
function newLeft() { return Math.max(0, S.settings.newPerDay - (S.log[dkey()]?.nw || 0)); }
function counts(deckId) {
  const cs = S.cards.filter((c) => !deckId || c.deckId === deckId);
  const nw = cs.filter(isNew).length;
  const mastered = cs.filter((c) => c.interval >= 21).length;
  return { total: cs.length, due: cs.filter(isDue).length, nw, mastered, learning: cs.length - nw - mastered };
}
function streak() {
  let n = 0, t = sod();
  if (!hasActive(dkey(t))) t -= DAY;
  while (hasActive(dkey(t))) { n++; t -= DAY; }
  return n;
}
function checkinStats() {
  const keys = Object.keys(S.log).filter(hasActive).sort();
  let best = 0, cur = 0, prev = null;
  for (const k of keys) {
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    cur = (prev !== null && Math.round((t - prev) / DAY) === 1) ? cur + 1 : 1;
    if (cur > best) best = cur;
    prev = t;
  }
  const s = streak();
  return { cur: s, best: Math.max(best, s), total: keys.length };
}
function wordOfToday() {
  if (!S.cards.length) return null;
  const s = dkey();
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return S.cards[h % S.cards.length];
}
function doCheckin(inCalendar) {
  const L = todayLog();
  if (!L.ci) {
    L.ci = Date.now();
    save();
    confetti();
    toast(`🎉 Điểm danh ngày mới thành công! Chuỗi ${streak()} ngày 🔥`);
  }
  if (inCalendar) openCheckinModal();
  else { closeModal(); route(); }
}
function weekStripHtml() {
  const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const today = sod();
  const dow = (new Date(today).getDay() + 6) % 7; // 0 = Thứ 2
  const mon = today - dow * DAY;
  return `<div class="week-strip">${labels.map((lb, i) => {
    const t = mon + i * DAY, k = dkey(t), lg = S.log[k];
    const done = !!(lg && (lg.ci || lg.rev));
    const isToday = t === today, fut = t > today;
    const cls = done ? 'done' : isToday ? 'today' : fut ? 'fut' : 'miss';
    const mark = done ? '✓' : isToday ? '•' : new Date(t).getDate();
    const tip = `${lb} (${k}): ${lg?.ci ? 'Đã điểm danh' : (lg?.rev ? 'Đã học' : (fut ? 'Chưa tới' : 'Chưa điểm danh'))}${lg?.rev ? ` · ${lg.rev} lượt ôn` : ''}`;
    return `<div class="ws-day ${cls}" title="${tip}"><span class="ws-lb">${lb}</span><span class="ws-dot">${mark}</span></div>`;
  }).join('')}</div>`;
}
function checkinSection() {
  const ci = S.log[dkey()]?.ci;
  const now = new Date();
  const dateStr = now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr = ci ? new Date(ci).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
  const st = checkinStats();
  return `<section class="panel checkin-bar ${ci ? 'checked' : 'pending'}">
    <div class="ci-info">
      <div class="ci-badge">${ci ? '✅' : '📅'}</div>
      <div>
        <div class="ci-date">${dateStr}</div>
        <div class="ci-title">${ci
          ? `Đã điểm danh hôm nay <span class="muted small">(lúc ${timeStr})</span>`
          : 'Qua ngày mới rồi! Điểm danh để duy trì thói quen học tiếng Anh nhé.'}</div>
        <div class="ci-sub muted small">Tổng tích lũy: <b>${st.total}</b> ngày · Kỷ lục: <b>${st.best}</b> ngày liên tiếp 🏆</div>
      </div>
    </div>
    ${weekStripHtml()}
    <div class="ci-actions">
      ${ci ? '' : '<button class="btn btn-primary" onclick="doCheckin(false)">✋ Điểm danh hôm nay</button>'}
      <button class="btn btn-ghost btn-sm" onclick="openCheckinModal()">📅 Lịch điểm danh</button>
    </div>
  </section>`;
}
function openNewDayPrompt() {
  if (isCheckedIn() || !$('#modal').classList.contains('hidden')) return;
  sessionStorage.setItem('flashen.ciPrompt', dkey());
  const st = checkinStats();
  const w = wordOfToday();
  const dateStr = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  openModal(`
    <div class="newday-modal">
      <div class="nd-icon">🌅</div>
      <h2>Chào ngày mới, anh ơi!</h2>
      <p class="muted small">${dateStr}</p>
      <p class="nd-msg">${st.cur > 0
        ? `Anh đang giữ chuỗi <b>🔥 ${st.cur} ngày liên tiếp</b>. Điểm danh ngay để nối dài kỷ lục nhé!`
        : 'Hãy điểm danh ngày mới để khởi động chuỗi ngày học tiếng Anh đều đặn nhé!'}</p>
      ${weekStripHtml()}
      ${w ? `<div class="wotd">
        <div class="wotd-head">💡 Từ vựng khởi động hôm nay</div>
        <div class="wotd-word"><b>${esc(w.front)}</b> ${w.phonetic ? `<span class="phon">${esc(w.phonetic)}</span>` : ''} ${speakBtn(w.front, 'sm')}</div>
        <div class="wotd-mean">${esc(w.back)}</div>
        ${w.example ? `<div class="ex">“${esc(w.example)}”</div>` : ''}
      </div>` : ''}
      <div class="form-actions center" style="margin-top:16px">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Để sau</button>
        <button type="button" class="btn btn-primary btn-lg" onclick="doCheckin(false)">✋ Điểm danh ngày mới</button>
      </div>
    </div>`);
}
function openCheckinModal(ym) {
  const now = new Date();
  let [y, m] = (ym && /^\d{4}-\d{2}$/.test(ym)) ? ym.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1];
  const prevD = new Date(y, m - 2, 1), nextD = new Date(y, m, 1);
  const prevYm = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;
  const nextYm = `${nextD.getFullYear()}-${String(nextD.getMonth() + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7; // 0 = T2
  const todayK = dkey();
  const st = checkinStats();
  let monthCount = 0, cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<div class="cal-cell empty-cell"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const k = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const lg = S.log[k];
    const done = !!(lg && (lg.ci || lg.rev));
    if (done) monthCount++;
    const isToday = k === todayK;
    const tip = [
      k,
      lg?.ci ? `Điểm danh lúc ${new Date(lg.ci).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : (lg?.rev ? 'Đã học' : 'Chưa điểm danh'),
      lg?.rev ? `${lg.rev} lượt ôn` : '',
    ].filter(Boolean).join(' · ');
    cells += `<div class="cal-cell ${done ? 'done' : ''} ${isToday ? 'today' : ''}" title="${tip}">
      <span class="cal-d">${d}</span>
      <span class="cal-mark">${lg?.ci ? '✓' : (lg?.rev ? '•' : '')}</span>
      ${lg?.rev ? `<span class="cal-rev">${lg.rev}</span>` : ''}
    </div>`;
  }
  const ci = isCheckedIn();
  openModal(`
    <div class="cal-head">
      <h2>📅 Lịch điểm danh</h2>
      <div class="cal-nav">
        <button type="button" class="icon-btn" onclick="openCheckinModal('${prevYm}')" title="Tháng trước">◀</button>
        <b>Tháng ${m} / ${y}</b>
        <button type="button" class="icon-btn" onclick="openCheckinModal('${nextYm}')" title="Tháng sau">▶</button>
      </div>
    </div>
    <div class="cal-stats">
      <div><b>🔥 ${st.cur}</b><span>Chuỗi hiện tại</span></div>
      <div><b>🏆 ${st.best}</b><span>Kỷ lục</span></div>
      <div><b>${monthCount}/${daysInMonth}</b><span>Tháng ${m}</span></div>
      <div><b>✅ ${st.total}</b><span>Tổng ngày</span></div>
    </div>
    <div class="cal-weekdays"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span></div>
    <div class="cal-grid">${cells}</div>
    <div class="cal-legend muted small"><span><i class="lg-box done">✓</i> Đã điểm danh</span><span><i class="lg-box">12</i> Số lượt ôn thẻ</span></div>
    <div class="form-actions" style="margin-top:14px">
      ${ci ? '<span class="pill ok" style="margin-right:auto;align-self:center">✓ Hôm nay đã điểm danh</span>' : '<button type="button" class="btn btn-primary" style="margin-right:auto" onclick="doCheckin(true)">✋ Điểm danh hôm nay</button>'}
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button>
    </div>`);
}

/* ================== THUẬT TOÁN LẶP LẠI NGẮT QUÃNG (SM-2) ==================
   g: 0 = Quên, 1 = Khó, 2 = Được, 3 = Dễ */
function schedule(c, g) {
  let { ef, interval, reps, lapses } = c;
  let due;
  if (g === 0) {
    reps = 0; lapses++; interval = 0;
    ef = Math.max(1.3, ef - 0.2);
    due = Date.now() + 60000; // ôn lại ngay trong phiên
  } else {
    if (reps === 0) interval = [0, 1, 1, 4][g];
    else if (reps === 1) interval = [0, 2, 3, 7][g];
    else interval = Math.max(interval + 1, Math.round(interval * [0, 1.2, ef, ef * 1.3][g]));
    ef = Math.max(1.3, ef + [0, -0.15, 0, 0.15][g]);
    reps++;
    due = sod() + interval * DAY;
  }
  return { ef, interval, reps, lapses, due, last: Date.now() };
}
function fmtDays(n) {
  if (n < 30) return `${n} ngày`;
  if (n < 365) return `${+(n / 30).toFixed(1)} tháng`;
  return `${+(n / 365).toFixed(1)} năm`;
}
function fmtIv(c, g) { return g === 0 ? '1 phút' : fmtDays(schedule(c, g).interval); }

/* ================== GIAO DIỆN CHUNG ================== */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function openModal(html) {
  $('#modalBox').innerHTML = html; $('#modal').classList.remove('hidden');
  const f = $('#modalBox input:not([type=hidden]), #modalBox textarea'); if (f) f.focus();
}
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('mousedown', (e) => { if (e.target.id === 'modal') closeModal(); });

let voices = [];
function loadVoices() { voices = ('speechSynthesis' in window) ? speechSynthesis.getVoices() : []; }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speak(text) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; u.rate = S.settings.rate || 0.9;
  const v = voices.find((v) => v.lang === 'en-US' && /Google|Natural/i.test(v.name)) || voices.find((v) => v.lang === 'en-US') || voices.find((v) => v.lang.startsWith('en'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-say]');
  if (b) { e.preventDefault(); speak(b.dataset.say); }
});
const speakBtn = (t, cls = '') => `<button class="speak ${cls}" data-say="${esc(t)}" title="Nghe phát âm">🔊</button>`;

function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function readFile(accept, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
  i.onchange = () => {
    const f = i.files[0]; if (!f) return;
    if (f.size > 10 * 1024 * 1024) { alert('File quá lớn (tối đa 10 MB) để đảm bảo an toàn.'); return; }
    const r = new FileReader(); r.onload = () => cb(r.result, f.name); r.readAsText(f, 'utf-8');
  };
  i.click();
}
// Mỗi dòng: từ | nghĩa | phiên âm | ví dụ   (ngăn cách bằng | hoặc Tab)
function parseLines(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/\t|\|/).map((x) => x.trim());
    return { front: p[0], back: p[1], phonetic: p[2] || '', example: p[3] || '' };
  }).filter((c) => c.front && c.back);
}

/* ================== ĐIỀU HƯỚNG ================== */
let SES = null;
function route() {
  const [p, a, b] = location.hash.replace(/^#\/?/, '').split('/');
  const nav = p === 'deck' ? 'decks' : (p || 'home');
  document.querySelectorAll('[data-nav]').forEach((x) => x.classList.toggle('active', x.dataset.nav === nav));
  document.body.classList.toggle('studying', p === 'study');
  if (p !== 'study') SES = null;
  window.scrollTo(0, 0);
  switch (p) {
    case 'decks': return viewDecks();
    case 'deck': return viewDeck(a);
    case 'study': return startStudy(a, b);
    case 'settings': return viewSettings();
    case 'connect': {
      try {
        const o = decCode(decodeURIComponent(a || ''));
        history.replaceState(null, '', '#/settings');
        if (!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(String(o?.u || ''))) throw 0;
        if (!confirm(`Bạn có chắc muốn kết nối đồng bộ tới địa chỉ Google Apps Script này không?\n\n${o.u}\n\n(Chỉ bấm OK nếu đây là mã do chính bạn tạo ra)`)) {
          location.hash = '#/settings'; return;
        }
        return connectSync(o.u, o.k);
      } catch (e) { alert('Link kết nối không hợp lệ'); location.hash = '#/settings'; return; }
    }
    default: return viewHome();
  }
}
window.addEventListener('hashchange', route);

/* ================== TRANG CHỦ ================== */
function heatmap() {
  const days = 7 * 18;
  const today = sod();
  const start = today - (days - 1 - ((6 - ((new Date().getDay() + 6) % 7)))) * DAY; // kết thúc vào Chủ nhật tuần này
  let cells = '';
  for (let i = 0; i < days; i++) {
    const t = start + i * DAY, k = dkey(t), lg = S.log[k];
    const v = lg?.rev || 0, ci = !!lg?.ci;
    const lv = t > today ? 'f' : (v === 0 && !ci) ? 0 : v < 10 ? 1 : v < 25 ? 2 : v < 50 ? 3 : 4;
    cells += `<div class="hm l${lv}" title="${k}: ${ci ? 'Đã điểm danh · ' : ''}${v} lượt ôn"></div>`;
  }
  return `<div class="heatmap">${cells}</div>
    <div class="hm-legend">Ít <span class="hm l0"></span><span class="hm l1"></span><span class="hm l2"></span><span class="hm l3"></span><span class="hm l4"></span> Nhiều</div>`;
}
function deckCard(d) {
  const did = safeId(d.id);
  const c = counts(did);
  const pct = c.total ? Math.round((c.mastered / c.total) * 100) : 0;
  return `<div class="deck-card">
    <a href="#/deck/${did}" class="deck-main">
      <div class="deck-emoji">${esc(d.emoji || '📘')}</div>
      <div><h3>${esc(d.name)}</h3><p>${esc(d.desc || '')}</p></div>
    </a>
    <div class="deck-meta">
      <span class="pill due">${c.due} cần ôn</span><span class="pill new">${c.nw} mới</span><span class="pill">${c.total} thẻ</span>
    </div>
    <div class="progress" title="Đã thuộc ${pct}%"><div style="width:${pct}%"></div></div>
    <div class="deck-actions">
      <a class="btn btn-primary btn-sm" href="#/study/${did}/srs">▶ Ôn tập</a>
      <a class="btn btn-ghost btn-sm" href="#/study/${did}/free">Luyện tự do</a>
    </div>
  </div>`;
}
function viewHome() {
  const c = counts();
  const nl = Math.min(newLeft(), c.nw);
  const todo = c.due + nl;
  const tl = S.log[dkey()] || { rev: 0 };
  const hour = new Date().getHours();
  const hi = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  app.innerHTML = `
  ${driveReconnectBanner()}
  ${backupBanner()}
  <section class="hero">
    <div class="hero-text">
      <h1>${hi}, anh 👋</h1>
      <p>${todo
        ? `Hôm nay có <b>${c.due}</b> thẻ cần ôn và <b>${nl}</b> thẻ mới đang chờ anh.`
        : (c.total ? '🎉 Anh đã hoàn thành bài ôn hôm nay! Quay lại vào ngày mai nhé.' : 'Hãy tạo bộ thẻ đầu tiên để bắt đầu học.')}</p>
      <div class="hero-actions">
        ${todo ? `<a class="btn btn-white btn-lg" href="#/study/all/srs">▶ Bắt đầu ôn tập (${todo})</a>` : ''}
        ${c.total ? `<a class="btn btn-outline-white btn-lg" href="#/study/all/free">🔀 Luyện tự do</a>` : `<a class="btn btn-white btn-lg" href="#/decks">+ Tạo bộ thẻ</a>`}
        ${!hasAnySync() ? `<button type="button" class="btn btn-outline-white btn-lg" onclick="onSaveProgressClick()">💾 Lưu tiến độ lên Drive</button>` : ''}
      </div>
    </div>
    <div class="streak" onclick="openCheckinModal()" title="Xem lịch điểm danh"><div class="fire">🔥</div><div class="num">${streak()}</div><div>ngày liên tiếp</div></div>
  </section>

  ${checkinSection()}

  <section class="stats">
    <div class="stat"><div class="stat-num">${tl.rev}</div><div class="stat-label">Lượt ôn hôm nay</div></div>
    <div class="stat"><div class="stat-num c-due">${c.due}</div><div class="stat-label">Cần ôn</div></div>
    <div class="stat"><div class="stat-num c-new">${c.nw}</div><div class="stat-label">Thẻ chưa học</div></div>
    <div class="stat"><div class="stat-num c-learn">${c.learning}</div><div class="stat-label">Đang học</div></div>
    <div class="stat"><div class="stat-num c-ok">${c.mastered}</div><div class="stat-label">Đã thuộc</div></div>
  </section>

  <section class="panel">
    <div class="sec-head"><h2>Hoạt động gần đây</h2></div>
    ${heatmap()}
  </section>

  <section>
    <div class="sec-head"><h2>Bộ thẻ của anh</h2><a href="#/decks" class="link">Quản lý →</a></div>
    <div class="deck-grid">${S.decks.map(deckCard).join('') || '<p class="muted">Chưa có bộ thẻ nào.</p>'}</div>
  </section>`;
}

/* ================== BỘ THẺ ================== */
function viewDecks() {
  app.innerHTML = `
  <div class="page-head">
    <div><h1>Bộ thẻ</h1><p class="muted">${S.decks.length} bộ · ${S.cards.length} thẻ</p></div>
    <div class="row-gap">
      <button class="btn btn-ghost" onclick="importDeckFile()">⇪ Nhập bộ thẻ từ file</button>
      <button class="btn btn-primary" onclick="editDeck()">+ Tạo bộ thẻ</button>
    </div>
  </div>
  <div class="deck-grid">${S.decks.map(deckCard).join('') || '<div class="empty">Chưa có bộ thẻ nào. Nhấn <b>+ Tạo bộ thẻ</b> để bắt đầu.</div>'}</div>`;
}
function editDeck(id) {
  const d = id ? S.decks.find((x) => x.id === id) : null;
  const cur = d?.emoji || '📘';
  openModal(`<h2>${d ? 'Sửa bộ thẻ' : 'Tạo bộ thẻ mới'}</h2>
  <form id="deckForm" class="form">
    <label>Tên bộ thẻ *<input name="name" required maxlength="60" value="${esc(d?.name)}" placeholder="vd: IELTS Vocabulary"></label>
    <label>Mô tả<input name="desc" maxlength="120" value="${esc(d?.desc)}" placeholder="Mô tả ngắn (không bắt buộc)"></label>
    <div class="label">Biểu tượng</div>
    <div class="emoji-pick">${EMOJIS.map((e) => `<button type="button" class="${e === cur ? 'sel' : ''}" data-e="${e}">${e}</button>`).join('')}</div>
    <input type="hidden" name="emoji" value="${cur}">
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>
      <button type="submit" class="btn btn-primary">${d ? 'Lưu' : 'Tạo'}</button>
    </div>
  </form>`);
  const form = $('#deckForm');
  form.querySelectorAll('[data-e]').forEach((b) => b.onclick = () => {
    form.querySelectorAll('[data-e]').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel'); form.emoji.value = b.dataset.e;
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (d) Object.assign(d, { name: f.name.trim(), desc: f.desc.trim(), emoji: f.emoji, u: Date.now() });
    else {
      const nd = { id: uid(), name: f.name.trim(), desc: f.desc.trim(), emoji: f.emoji, created: Date.now(), u: Date.now() };
      S.decks.push(nd); save(); closeModal(); location.hash = `#/deck/${nd.id}`; toast('Đã tạo bộ thẻ'); return;
    }
    save(); closeModal(); route(); toast('Đã lưu');
  };
}
function deleteDeck(id) {
  const d = S.decks.find((x) => x.id === id);
  if (!d || !confirm(`Xóa bộ thẻ "${d.name}" và toàn bộ thẻ bên trong?`)) return;
  S.deleted[id] = Date.now();
  S.decks = S.decks.filter((x) => x.id !== id);
  S.cards = S.cards.filter((c) => c.deckId !== id);
  save(); location.hash = '#/decks'; toast('Đã xóa bộ thẻ');
}
function exportDeck(id) {
  const d = S.decks.find((x) => x.id === id);
  const data = { type: 'flashen-deck', name: d.name, desc: d.desc, emoji: d.emoji,
    cards: S.cards.filter((c) => c.deckId === id).map((c) => [c.front, c.phonetic, c.back, c.example]) };
  download(`${d.name.replace(/[^\p{L}\p{N}]+/gu, '_')}.json`, JSON.stringify(data, null, 2));
}
function importDeckFile() {
  readFile('.json,.txt,.csv,.tsv', (text, fname) => {
    let deck;
    try {
      const j = JSON.parse(text);
      if (j.type !== 'flashen-deck' || !Array.isArray(j.cards)) throw 0;
      deck = { name: safeStr(j.name || 'Bộ thẻ', 80), desc: safeStr(j.desc, 200), emoji: safeStr(j.emoji || '📘', 16), cards: j.cards.slice(0, 10000).map((c) => ({ front: c?.[0], phonetic: c?.[1], back: c?.[2], example: c?.[3] })) };
    } catch (e) {
      const cards = parseLines(text);
      if (!cards.length) return alert('File không hợp lệ. Hãy dùng file bộ thẻ .json đã xuất, hoặc file .txt mỗi dòng: từ | nghĩa | phiên âm | ví dụ');
      deck = { name: fname.replace(/\.\w+$/, ''), desc: 'Nhập từ file', emoji: '📘', cards };
    }
    const id = uid();
    S.decks.push({ id, name: deck.name, desc: deck.desc, emoji: deck.emoji, created: Date.now(), u: Date.now() });
    deck.cards.filter((c) => c.front && c.back).forEach((c) => S.cards.push(newCard(id, c)));
    save(); toast(`Đã nhập "${deck.name}" (${deck.cards.length} thẻ)`); location.hash = `#/deck/${id}`;
  });
}

/* ================== CHI TIẾT BỘ THẺ ================== */
function cardStatus(c) {
  if (isNew(c)) return '<span class="pill new">Mới</span>';
  if (c.due <= eod()) return '<span class="pill due">Cần ôn</span>';
  const n = Math.ceil((c.due - sod()) / DAY);
  return `<span class="pill ${c.interval >= 21 ? 'ok' : ''}">${c.interval >= 21 ? '✓ ' : ''}Ôn sau ${fmtDays(n)}</span>`;
}
function viewDeck(rawId) {
  const d = S.decks.find((x) => x.id === rawId);
  if (!d) { location.hash = '#/decks'; return; }
  const id = safeId(d.id);
  const c = counts(id);
  app.innerHTML = `
  <a href="#/decks" class="crumb">← Tất cả bộ thẻ</a>
  <section class="deck-head panel">
    <div class="deck-emoji big">${esc(d.emoji || '📘')}</div>
    <div class="grow">
      <h1>${esc(d.name)}</h1>
      <p class="muted">${esc(d.desc || '')}</p>
      <div class="deck-meta"><span class="pill due">${c.due} cần ôn</span><span class="pill new">${c.nw} mới</span><span class="pill ok">${c.mastered} đã thuộc</span><span class="pill">${c.total} thẻ</span></div>
    </div>
    <div class="deck-head-actions">
      <a class="btn btn-primary" href="#/study/${id}/srs">▶ Ôn tập</a>
      <a class="btn btn-ghost" href="#/study/${id}/free">🔀 Luyện tự do</a>
      <div class="row-gap">
        <button class="btn btn-ghost btn-sm" onclick="editDeck('${id}')" title="Sửa">✎ Sửa</button>
        <button class="btn btn-ghost btn-sm" onclick="exportDeck('${id}')" title="Xuất bộ thẻ để chia sẻ / dùng lại">⇩ Xuất</button>
        <button class="btn btn-danger btn-sm" onclick="deleteDeck('${id}')" title="Xóa bộ thẻ">🗑</button>
      </div>
    </div>
  </section>
  <div class="toolbar">
    <input id="search" class="input" placeholder="🔍 Tìm từ hoặc nghĩa...">
    <button class="btn btn-ghost" onclick="bulkImport('${id}')">⇪ Thêm hàng loạt</button>
    <button class="btn btn-primary" onclick="editCard(null,'${id}')">+ Thêm thẻ</button>
  </div>
  <div id="cardList" class="card-list"></div>`;
  const render = () => {
    const q = norm($('#search').value);
    const list = S.cards.filter((x) => x.deckId === id && (!q || norm(x.front + ' ' + x.back).includes(q)));
    $('#cardList').innerHTML = list.length ? list.map((x) => `
      <div class="card-row">
        <div class="cr-word">
          <div><b>${esc(x.front)}</b> ${speakBtn(x.front, 'sm')}</div>
          ${x.phonetic ? `<div class="phon">${esc(x.phonetic)}</div>` : ''}
        </div>
        <div class="cr-mean">
          <div>${esc(x.back)}</div>
          ${x.example ? `<div class="ex">“${esc(x.example)}”</div>` : ''}
        </div>
        <div class="cr-status">${cardStatus(x)}</div>
        <div class="cr-act">
          <button class="icon-btn" onclick="editCard('${safeId(x.id)}')" title="Sửa">✎</button>
          <button class="icon-btn danger" onclick="deleteCard('${safeId(x.id)}')" title="Xóa">🗑</button>
        </div>
      </div>`).join('') : `<div class="empty">${q ? 'Không tìm thấy thẻ phù hợp.' : 'Bộ thẻ trống. Nhấn <b>+ Thêm thẻ</b> hoặc <b>Thêm hàng loạt</b>.'}</div>`;
  };
  $('#search').oninput = render;
  render();
}
function editCard(cardId, deckId) {
  const c = cardId ? S.cards.find((x) => x.id === cardId) : null;
  openModal(`<h2>${c ? 'Sửa thẻ' : 'Thêm thẻ mới'}</h2>
  <form id="cardForm" class="form">
    <label>Từ / cụm từ tiếng Anh *<input name="front" required value="${esc(c?.front)}" placeholder="vd: resilient"></label>
    <label>Phiên âm<input name="phonetic" value="${esc(c?.phonetic)}" placeholder="vd: /rɪˈzɪl.jənt/"></label>
    <label>Nghĩa tiếng Việt *<input name="back" required value="${esc(c?.back)}" placeholder="vd: kiên cường"></label>
    <label>Câu ví dụ<textarea name="example" rows="2" placeholder="vd: She is resilient in difficult times.">${esc(c?.example)}</textarea></label>
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>
      ${c ? '' : '<button type="submit" name="more" value="1" class="btn btn-ghost">Lưu & thêm tiếp</button>'}
      <button type="submit" class="btn btn-primary">Lưu</button>
    </div>
  </form>`);
  const form = $('#cardForm');
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (c) Object.assign(c, { front: f.front.trim(), back: f.back.trim(), phonetic: f.phonetic.trim(), example: f.example.trim(), u: Date.now() });
    else S.cards.push(newCard(deckId, f));
    save();
    if (e.submitter?.name === 'more') { form.reset(); form.front.focus(); toast('Đã thêm thẻ'); }
    else { closeModal(); toast('Đã lưu thẻ'); }
    route();
  };
}
function deleteCard(id) {
  if (!confirm('Xóa thẻ này?')) return;
  S.deleted[id] = Date.now();
  S.cards = S.cards.filter((c) => c.id !== id); save(); route(); toast('Đã xóa thẻ');
}
function bulkImport(deckId) {
  openModal(`<h2>Thêm thẻ hàng loạt</h2>
  <p class="muted small">Mỗi dòng một thẻ theo dạng: <code>từ | nghĩa | phiên âm | ví dụ</code> (phiên âm và ví dụ không bắt buộc). Có thể dán trực tiếp từ Excel / Google Sheets (cột cách nhau bằng Tab).</p>
  <form id="bulkForm" class="form">
    <textarea name="text" rows="10" placeholder="apple | quả táo | /ˈæp.əl/ | I eat an apple every day.
book | quyển sách
run | chạy | /rʌn/"></textarea>
    <label class="check"><input type="checkbox" name="skip" checked> Bỏ qua từ đã có trong bộ thẻ</label>
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>
      <button type="submit" class="btn btn-primary">Thêm</button>
    </div>
  </form>`);
  $('#bulkForm').onsubmit = (e) => {
    e.preventDefault();
    const form = e.target;
    const exist = new Set(S.cards.filter((c) => c.deckId === deckId).map((c) => norm(c.front)));
    let n = 0, skipped = 0;
    parseLines(form.text.value).forEach((c) => {
      if (form.skip.checked && exist.has(norm(c.front))) { skipped++; return; }
      exist.add(norm(c.front)); S.cards.push(newCard(deckId, c)); n++;
    });
    save(); closeModal(); route();
    toast(`Đã thêm ${n} thẻ${skipped ? `, bỏ qua ${skipped} thẻ trùng` : ''}`);
  };
}

/* ================== HỌC / ÔN TẬP ================== */
function startStudy(deckId, mode) {
  const deck = deckId === 'all' ? null : S.decks.find((d) => d.id === deckId);
  if (deckId !== 'all' && !deck) { location.hash = '#/'; return; }
  mode = mode === 'free' ? 'free' : 'srs';
  const pool = S.cards.filter((c) => !deck || c.deckId === deck.id);
  let q;
  if (mode === 'free') q = shuffle(pool.map((c) => c.id));
  else {
    const due = shuffle(pool.filter(isDue).map((c) => c.id));
    const nw = pool.filter(isNew).sort((a, b) => a.created - b.created).slice(0, newLeft()).map((c) => c.id);
    q = [...due, ...nw];
  }
  SES = { deckId, mode, q, total: q.length, done: 0, again: 0, flipped: false, typed: null, suggest: 2, cur: null, title: deck ? deck.name : 'Tất cả bộ thẻ' };
  renderStudy();
}
function renderStudy() {
  const s = SES;
  if (!s.q.length) return renderDone();
  const c = S.cards.find((x) => x.id === s.q[0]);
  if (!c) { s.q.shift(); return renderStudy(); }
  s.cur = c; s.flipped = false; s.typed = null; s.suggest = 2;
  const type = S.settings.typeMode;
  const pct = (s.done / (s.done + s.q.length)) * 100;
  const back = s.deckId === 'all' ? '#/' : `#/deck/${s.deckId}`;
  const hint = c.front.split('').map((ch, i) => (i === 0 || ch === ' ' || /[^a-z]/i.test(ch)) ? ch : '_').join('');
  app.innerHTML = `
  <div class="study">
    <div class="study-top">
      <a href="${back}" class="btn btn-ghost btn-sm">✕ Thoát</a>
      <div class="study-title">${esc(s.title)} · <span>${s.mode === 'free' ? 'Luyện tự do' : 'Ôn tập'}</span></div>
      <label class="switch" title="Nhìn nghĩa, gõ từ tiếng Anh"><input type="checkbox" id="typeToggle" ${type ? 'checked' : ''}><span class="slider"></span> ⌨ Gõ từ</label>
    </div>
    <div class="progress big"><div style="width:${pct}%"></div></div>
    <div class="study-count">Còn lại <b>${s.q.length}</b> · Đã xong <b>${s.done}</b>
      ${s.mode === 'srs' && isNew(c) ? '<span class="pill new">Thẻ mới</span>' : ''}
      ${c.lapses && !isNew(c) ? `<span class="pill due">Đã quên ${c.lapses} lần</span>` : ''}
    </div>

    <div class="flip" id="flip">
      <div class="flip-inner">
        <div class="face front">
          ${type ? `
            <div class="face-label">Từ tiếng Anh nào có nghĩa là</div>
            <div class="word mean">${esc(c.back)}</div>
            <div class="hint-letters">${esc(hint)}</div>
          ` : `
            <div class="word">${esc(c.front)}</div>
            ${c.phonetic ? `<div class="phon">${esc(c.phonetic)}</div>` : ''}
            ${speakBtn(c.front, 'big')}
            <div class="tap">Nhấn vào thẻ hoặc phím Space để lật</div>
          `}
        </div>
        <div class="face back">
          <div id="typedRes"></div>
          <div class="word dark">${esc(c.front)} ${speakBtn(c.front)}</div>
          ${c.phonetic ? `<div class="phon dark">${esc(c.phonetic)}</div>` : ''}
          <div class="divider"></div>
          <div class="meaning">${esc(c.back)}</div>
          ${c.example ? `<div class="example">“${esc(c.example)}” ${speakBtn(c.example, 'sm')}</div>` : ''}
        </div>
      </div>
    </div>

    ${type ? `<div class="type-row" id="typeRow">
      <input id="typeIn" class="input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ từ tiếng Anh rồi nhấn Enter...">
      <button class="btn btn-primary" id="checkBtn">Kiểm tra</button>
      <button class="btn btn-ghost" id="giveUp">Xem đáp án</button>
    </div>` : ''}
    <div class="answer-bar" id="bar">${type ? '' : '<button class="btn btn-primary btn-lg wide" id="showBtn">Lật thẻ <kbd>Space</kbd></button>'}</div>
  </div>`;

  $('#typeToggle').onchange = (e) => { S.settings.typeMode = e.target.checked; S.settingsU = Date.now(); save(); renderStudy(); };
  $('#flip').onclick = (e) => { if (e.target.closest('[data-say]')) return; if (!s.flipped && !type) reveal(); };
  if (type) {
    $('#checkBtn').onclick = checkType;
    $('#giveUp').onclick = () => { s.typed = { v: '', ok: false }; reveal(); };
    $('#typeIn').focus();
  } else {
    $('#showBtn').onclick = reveal;
    if (S.settings.autoSpeak) speak(c.front);
  }
}
function checkType() {
  const s = SES; if (s.flipped) return;
  const v = $('#typeIn').value;
  if (!v.trim()) { $('#typeIn').focus(); return; }
  s.typed = { v, ok: norm(v) === norm(s.cur.front) };
  reveal();
}
function reveal() {
  const s = SES; if (!s || s.flipped) return;
  s.flipped = true;
  $('#flip').classList.add('flipped');
  const c = s.cur;
  if (s.typed) {
    s.suggest = s.typed.ok ? 2 : 0;
    $('#typedRes').innerHTML = s.typed.ok
      ? '<div class="res ok">✓ Chính xác!</div>'
      : `<div class="res bad">✗ ${s.typed.v ? `Bạn gõ: <s>${esc(s.typed.v)}</s>` : 'Chưa nhớ'}</div>`;
    const ti = $('#typeIn'); if (ti) { ti.disabled = true; ti.blur(); }
    $('#typeRow')?.classList.add('hide');
  }
  if (S.settings.autoSpeak && (S.settings.typeMode)) speak(c.front);
  const btns = s.mode === 'free'
    ? [[0, 'again', 'Chưa nhớ', ''], [2, 'good', 'Đã nhớ', '']]
    : [[0, 'again', 'Quên', fmtIv(c, 0)], [1, 'hard', 'Khó', fmtIv(c, 1)], [2, 'good', 'Được', fmtIv(c, 2)], [3, 'easy', 'Dễ', fmtIv(c, 3)]];
  $('#bar').innerHTML = `<div class="grades ${s.mode === 'free' ? 'two' : ''}">${btns.map(([g, cls, label, iv], i) =>
    `<button class="grade ${cls} ${g === s.suggest && s.typed ? 'suggest' : ''}" data-g="${g}">
      <span class="g-label">${label}</span>${iv ? `<span class="g-iv">${iv}</span>` : ''}<kbd>${i + 1}</kbd>
    </button>`).join('')}</div>`;
  $('#bar').querySelectorAll('[data-g]').forEach((b) => b.onclick = () => grade(+b.dataset.g));
}
function grade(g) {
  const s = SES; if (!s || !s.flipped) return;
  const c = S.cards.find((x) => x.id === s.cur.id) || s.cur;
  s.q.shift();
  const L = todayLog(); L.rev++;
  if (s.mode === 'srs') {
    if (isNew(c)) L.nw++;
    Object.assign(c, schedule(c, g), { u: Date.now() });
  }
  if (g === 0) { s.again++; s.q.splice(Math.min(s.q.length, 3), 0, c.id); }
  else s.done++;
  save();
  renderStudy();
}
function renderDone() {
  const s = SES;
  const back = s.deckId === 'all' ? '#/' : `#/deck/${s.deckId}`;
  const empty = s.total === 0;
  if (!empty) confetti();
  app.innerHTML = `
  <div class="done panel">
    <div class="big-emoji">${empty ? '☕' : '🎉'}</div>
    <h1>${empty ? 'Không có thẻ nào cần ôn' : 'Hoàn thành phiên học!'}</h1>
    <p class="muted">${empty
      ? (s.mode === 'srs' ? 'Hôm nay anh đã ôn hết rồi. Có thể luyện tự do hoặc thêm thẻ mới.' : 'Bộ thẻ này chưa có thẻ nào.')
      : 'Tuyệt vời! Các thẻ sẽ được tự động lên lịch ôn lại đúng lúc anh sắp quên.'}</p>
    ${empty ? '' : `<div class="done-stats">
      <div><b>${s.done}</b><span>thẻ đã ôn</span></div>
      <div><b>${s.again}</b><span>lần quên</span></div>
      <div><b>🔥 ${streak()}</b><span>ngày liên tiếp</span></div>
    </div>`}
    <div class="row-gap center">
      <a class="btn btn-primary" href="${back}">← Quay lại</a>
      ${s.mode === 'srs' ? `<a class="btn btn-ghost" href="#/study/${s.deckId}/free">🔀 Luyện tự do</a>` : `<button class="btn btn-ghost" onclick="startStudy('${s.deckId}','free')">🔁 Luyện lại</button>`}
    </div>
  </div>`;
}
function confetti() {
  const box = document.createElement('div'); box.className = 'confetti';
  const colors = ['#6366f1', '#a855f7', '#f59e0b', '#10b981', '#ef4444', '#3b82f6'];
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.5}s;transform:rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 4000);
}
document.addEventListener('keydown', (e) => {
  const s = SES;
  if (!s || !s.cur || !$('#modal').classList.contains('hidden') || !$('#flip')) return;
  if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') {
    if (e.key === 'Enter') { e.preventDefault(); checkType(); }
    return;
  }
  if (e.code === 'Space' || e.key === 'Enter') {
    e.preventDefault();
    if (!s.flipped) { if (!S.settings.typeMode) reveal(); else $('#typeIn')?.focus(); }
    else grade(s.suggest);
    return;
  }
  if (s.flipped && /^[1-4]$/.test(e.key)) {
    const map = s.mode === 'free' ? [0, 2] : [0, 1, 2, 3];
    const g = map[+e.key - 1]; if (g !== undefined) grade(g);
  }
  if (e.key.toLowerCase() === 'r') speak(s.cur.front);
});

/* ================== CÀI ĐẶT ================== */
function viewSettings() {
  const st = S.settings;
  app.innerHTML = `
  <div class="page-head"><div><h1>Cài đặt</h1><p class="muted">Dữ liệu được lưu tự động trong trình duyệt này.</p></div></div>
  <div class="settings">
    ${syncPanel()}
    <section class="panel">
      <h2>Giao diện & Học tập</h2>
      <div class="set-row" style="border-top:0;padding-top:4px">
        <div><b>Chế độ màu</b><p class="muted small">Giao diện tối giúp đỡ mỏi mắt khi học ban đêm.</p></div>
        <div class="seg">
          <button type="button" data-theme-opt="light" class="${(st.theme || 'auto') === 'light' ? 'active' : ''}">☀️ Sáng</button>
          <button type="button" data-theme-opt="dark" class="${(st.theme || 'auto') === 'dark' ? 'active' : ''}">🌙 Tối</button>
          <button type="button" data-theme-opt="auto" class="${(st.theme || 'auto') === 'auto' ? 'active' : ''}">💻 Tự động</button>
        </div>
      </div>
      <div class="set-row"><div><b>Số thẻ mới mỗi ngày</b><p class="muted small">Gợi ý 10–20 thẻ để không bị quá tải.</p></div>
        <input type="number" id="newPerDay" class="input num" min="0" max="500" value="${st.newPerDay}"></div>
      <div class="set-row"><div><b>Tự động phát âm</b><p class="muted small">Đọc từ tiếng Anh khi hiện thẻ.</p></div>
        <label class="switch"><input type="checkbox" id="autoSpeak" ${st.autoSpeak ? 'checked' : ''}><span class="slider"></span></label></div>
      <div class="set-row"><div><b>Tốc độ đọc</b><p class="muted small"><span id="rateVal">${st.rate}</span>x</p></div>
        <div class="row-gap"><input type="range" id="rate" min="0.5" max="1.3" step="0.1" value="${st.rate}"><button class="btn btn-ghost btn-sm" data-say="Hello! How are you today?">🔊 Thử</button></div></div>
    </section>

    <section class="panel">
      <h2>Sao lưu & dùng lại dữ liệu</h2>
      <p class="muted small">Xuất toàn bộ bộ thẻ và tiến độ học ra file để lưu trữ hoặc chuyển sang máy/trình duyệt khác. Web sẽ nhắc anh sao lưu mỗi 7 ngày.</p>
      <p class="small"><b>${lastBackupText()}</b></p>
      <div class="row-gap">
        <button class="btn btn-primary" onclick="exportAll()">⇩ Xuất bản sao lưu</button>
        <button class="btn btn-ghost" onclick="importAll()">⇪ Khôi phục từ file</button>
      </div>
    </section>

    <section class="panel">
      <h2>Cách hoạt động</h2>
      <ul class="guide">
        <li><b>Ôn tập</b> dùng thuật toán lặp lại ngắt quãng (SM-2): thẻ nhớ tốt sẽ xuất hiện thưa dần (1 → 3 → 8 → 20 ngày...), thẻ quên sẽ được ôn lại ngay.</li>
        <li>Sau khi lật thẻ, tự đánh giá: <b>Quên</b> · <b>Khó</b> · <b>Được</b> · <b>Dễ</b> (phím 1–4).</li>
        <li><b>Luyện tự do</b>: xáo trộn toàn bộ thẻ, không ảnh hưởng lịch ôn.</li>
        <li><b>Chế độ gõ từ</b>: nhìn nghĩa tiếng Việt và gõ từ tiếng Anh.</li>
        <li>Phím tắt: <kbd>Space</kbd> lật thẻ, <kbd>1</kbd>–<kbd>4</kbd> đánh giá, <kbd>R</kbd> nghe lại.</li>
        <li>Thẻ có khoảng ôn ≥ 21 ngày được tính là <b>đã thuộc</b>.</li>
      </ul>
    </section>

    <section class="panel danger-zone">
      <h2>Vùng nguy hiểm</h2>
      <div class="row-gap">
        <button class="btn btn-ghost" onclick="resetProgress()">↺ Đặt lại tiến độ học</button>
        <button class="btn btn-ghost" onclick="addSamples()">＋ Thêm lại bộ thẻ mẫu</button>
        <button class="btn btn-danger" onclick="wipeAll()">🗑 Xóa toàn bộ dữ liệu</button>
      </div>
    </section>
  </div>`;
  document.querySelectorAll('[data-theme-opt]').forEach((b) => { b.onclick = () => setTheme(b.dataset.themeOpt); });
  $('#newPerDay').onchange = (e) => { st.newPerDay = Math.max(0, Math.min(500, +e.target.value || 0)); S.settingsU = Date.now(); save(); toast('Đã lưu'); };
  $('#autoSpeak').onchange = (e) => { st.autoSpeak = e.target.checked; S.settingsU = Date.now(); save(); };
  $('#rate').oninput = (e) => { st.rate = +e.target.value; $('#rateVal').textContent = st.rate; S.settingsU = Date.now(); save(); };
  const sf = $('#syncForm');
  if (sf) sf.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(sf));
    let url = f.url.trim(), key = f.key;
    if (f.code.trim()) {
      try { const o = decCode(f.code.includes('#/connect/') ? decodeURIComponent(f.code.split('#/connect/')[1]) : f.code); url = o.u; key = o.k; }
      catch (x) { return alert('Mã kết nối không hợp lệ'); }
    }
    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(url)) return alert('URL phải có dạng https://script.google.com/macros/s/.../exec');
    if (!key) return alert('Hãy nhập mật khẩu');
    sf.querySelector('button[type=submit]').disabled = true;
    connectSync(url, key);
  };
}
function syncPanel() {
  const cfg = getGDriveCfg();
  if (GD.fileId) {
    const driveUrl = safeDriveUrl(GD.webViewLink, GD.fileId);
    return `<section class="panel sync-panel">
      <h2>☁️ Tự động lưu Google Drive <span class="pill ${hasValidGDToken() ? 'ok' : 'due'}">${hasValidGDToken() ? 'Đang tự động lưu' : 'Chờ kích hoạt phiên'}</span></h2>
      <p class="small">Tài khoản: <b>${esc(GD.email || 'Google Drive')}</b> · File: <b>📄 ${esc(GD.fileName || 'flashen-progress.json')}</b></p>
      <p class="small">Trạng thái: <b id="syncText">${esc(syncLabel())}</b></p>
      <p class="muted small">Mỗi khi anh học thẻ, thêm từ hoặc điểm danh, hệ thống tự động lưu ngầm vào file đã chọn trên Google Drive.</p>
      <div class="row-gap">
        ${hasValidGDToken()
          ? `<button class="btn btn-primary" onclick="sync()">🔄 Lưu & đồng bộ ngay</button>`
          : `<button class="btn btn-primary" onclick="gdriveReconnect()">☁️ Tiếp tục tự động lưu</button>`}
        <a class="btn btn-ghost" href="${esc(driveUrl)}" target="_blank" rel="noopener">↗ Mở file trên Drive</a>
        <button class="btn btn-ghost" onclick="pickDriveFile()">📂 Chọn file lưu khác</button>
        <button class="btn btn-danger" onclick="disconnectGDrive()">Ngắt kết nối</button>
      </div>
    </section>`;
  }
  if (SY.url) return `<section class="panel sync-panel">
    <h2>☁️ Đồng bộ Google Drive (Apps Script) <span class="pill ok">Đã bật</span></h2>
    <p class="small">Trạng thái: <b id="syncText">${esc(syncLabel())}</b></p>
    <div class="row-gap">
      <button class="btn btn-primary" onclick="sync()">⟳ Đồng bộ ngay</button>
      <button class="btn btn-ghost" onclick="copyConnectCode()">📱 Mã kết nối cho điện thoại</button>
      <button class="btn btn-danger" onclick="disconnectSync()">Ngắt kết nối</button>
    </div>
  </section>`;
  return `<section class="panel sync-panel">
    <h2>☁️ Tự động lưu tiến độ lên Google Drive</h2>
    <p class="muted small">Bấm <b>"💾 Lưu tiến độ & Chọn file trên Google Drive"</b> để đăng nhập tài khoản Google, chọn file (hoặc thư mục) lưu trong Google Drive của anh — sau đó hệ thống sẽ <b>tự động lưu mọi tiến độ học</b> về sau.</p>
    <div class="row-gap" style="margin:12px 0">
      <button type="button" class="btn btn-primary" onclick="onSaveProgressClick()">💾 Lưu tiến độ & Chọn file trên Google Drive</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="openGDriveAppSetupModal()">⚙ ${cfg.clientId ? 'Sửa mã Google Client ID' : 'Cấu hình Google Client ID'}</button>
    </div>
    <details class="guide-box">
      <summary>🔧 Tùy chọn nâng cao: Đồng bộ bằng Google Apps Script (không cần Client ID)</summary>
      <ol class="guide">
        <li>Mở <a class="link" href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a>, xóa code có sẵn, bấm <button class="btn btn-ghost btn-sm" onclick="copyScript()">📋 Lấy code</button> rồi dán vào.</li>
        <li>Đổi <code>DOI-MAT-KHAU-NAY</code> thành mật khẩu riêng → bấm 💾 <b>Lưu</b>.</li>
        <li>Bấm <b>Triển khai → Tùy chọn triển khai mới → Ứng dụng web</b>, chọn <b>Thực thi: Tôi</b> và <b>Quyền truy cập: Bất kỳ ai</b> → <b>Triển khai</b>.</li>
        <li>Sao chép URL đuôi <code>/exec</code> dán vào dưới đây:</li>
      </ol>
      <form id="syncForm" class="form">
        <label>URL ứng dụng web<input name="url" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off"></label>
        <label>Mật khẩu (SECRET)<input name="key" type="password" autocomplete="off"></label>
        <div class="or">— hoặc dán Mã kết nối từ máy khác —</div>
        <label>Mã kết nối<input name="code" placeholder="Dán mã kết nối" autocomplete="off"></label>
        <div class="form-actions"><button class="btn btn-primary" type="submit">☁️ Kết nối Apps Script</button></div>
      </form>
    </details>
  </section>`;
}
function exportAll() {
  S.lastBackup = Date.now(); save();
  download(`flashen-backup-${dkey()}.json`, JSON.stringify(S)); toast('Đã xuất bản sao lưu');
  if (location.hash.replace(/^#\/?/, '') === '' ) route();
}
/* ---- Nhắc sao lưu: hiện sau mỗi 7 ngày (chỉ khi đã có tiến độ học) ---- */
const BACKUP_EVERY = 7 * DAY;
function needBackup() {
  if (!S.cards.some((c) => c.last) && !Object.values(S.log).some((x) => x?.ci)) return false;
  if (GD.fileId && GD.lastSync && Date.now() - GD.lastSync < BACKUP_EVERY) return false;
  if (SY.url && SY.lastSync && Date.now() - SY.lastSync < BACKUP_EVERY) return false; // đã tự lưu lên Drive
  if (S.snoozeBackup && Date.now() < S.snoozeBackup) return false;
  return !S.lastBackup || Date.now() - S.lastBackup >= BACKUP_EVERY;
}
function backupBanner() {
  if (!needBackup()) return '';
  const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / DAY) : null;
  return `<div class="backup-banner">
    <div class="bb-icon">💾</div>
    <div class="grow"><b>Đến lúc sao lưu dữ liệu rồi!</b>
      <div class="small">${days === null ? 'Anh chưa sao lưu lần nào.' : `Lần sao lưu gần nhất: ${days} ngày trước.`} Hãy lưu file vào Google Drive / USB để không bao giờ mất tiến độ học.</div></div>
    <div class="row-gap">
      <button class="btn btn-primary btn-sm" onclick="exportAll()">⇩ Sao lưu ngay</button>
      <button class="btn btn-ghost btn-sm" onclick="snoozeBackup()">Để mai</button>
    </div>
  </div>`;
}
function snoozeBackup() { S.snoozeBackup = sod() + DAY; save(); route(); }
function lastBackupText() {
  if (!S.lastBackup) return 'Chưa sao lưu lần nào.';
  const d = new Date(S.lastBackup);
  return `Lần sao lưu gần nhất: ${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.`;
}
function importAll() {
  readFile('.json', (text) => {
    try {
      const j = JSON.parse(text);
      if (j.type === 'flashen-deck') return alert('Đây là file bộ thẻ. Hãy vào mục "Bộ thẻ" → "Nhập bộ thẻ từ file".');
      const clean = sanitizeData(j);
      if (!clean) throw 0;
      if (!confirm(`Khôi phục ${clean.decks.length} bộ thẻ, ${clean.cards.length} thẻ? Dữ liệu hiện tại sẽ bị thay thế.`)) return;
      S = { ...clean, lastBackup: Date.now() };
      S.cards.forEach((c) => c.u = Date.now()); S.decks.forEach((d) => d.u = Date.now());
      save(true); applyTheme(); sync({ forcePush: true }); toast('Đã khôi phục dữ liệu'); location.hash = '#/';
    } catch (e) { alert('File sao lưu không hợp lệ.'); }
  });
}
function resetProgress() {
  if (!confirm('Đặt lại toàn bộ tiến độ học và lịch sử điểm danh? Các thẻ sẽ trở về trạng thái "mới".')) return;
  S.cards.forEach((c) => Object.assign(c, { ef: 2.5, interval: 0, reps: 0, lapses: 0, due: 0, last: null, u: Date.now() }));
  S.log = {}; save(true); sync({ forcePush: true }); toast('Đã đặt lại tiến độ');
}
function addSamples() {
  const s = seed(); S.decks.push(...s.decks); S.cards.push(...s.cards); save(); toast('Đã thêm bộ thẻ mẫu');
}
function wipeAll() {
  if (!confirm('Xóa TOÀN BỘ bộ thẻ và tiến độ? Hành động này không thể hoàn tác.')) return;
  const deleted = { ...S.deleted };
  [...S.decks, ...S.cards].forEach((x) => deleted[x.id] = Date.now());
  S = { decks: [], cards: [], log: {}, deleted, settings: S.settings }; save(true); sync({ forcePush: true });
  location.hash = '#/'; route(); toast('Đã xóa toàn bộ dữ liệu');
}

let activeDayKey = dkey();
function checkNewDay(forceModal) {
  const nowKey = dkey();
  const rolledOver = nowKey !== activeDayKey;
  if (rolledOver) {
    activeDayKey = nowKey;
    sessionStorage.removeItem('flashen.ciPrompt');
    if (!SES) route();
  }
  if (!isCheckedIn() && (rolledOver || forceModal || sessionStorage.getItem('flashen.ciPrompt') !== nowKey)) {
    if (!SES) openNewDayPrompt();
  }
}

applyTheme();
const initSyncState = GD.fileId ? (hasValidGDToken() ? 'ok' : 'expired') : (SY.url ? 'ok' : 'off');
setSync(initSyncState);
route();
if ((GD.fileId && hasValidGDToken()) || SY.url) sync().finally(() => checkNewDay(false));
else setTimeout(() => checkNewDay(false), 250);

setInterval(() => { if (dkey() !== activeDayKey) checkNewDay(true); }, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && dkey() !== activeDayKey) checkNewDay(true);
  if (!hasAnySync()) return;
  if (GD.fileId && !hasValidGDToken()) { setSync('expired'); return; }
  if (document.visibilityState === 'visible') sync();            // lấy tiến độ mới từ thiết bị khác
  else if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; sync({ isUnload: true }); } // lưu ngay trước khi rời trang
});
