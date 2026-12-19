/**
 * Penjadwal Piket — penghubung Google Sheet dengan login.
 *
 * Pasang di spreadsheet: Ekstensi → Apps Script, tempel kode ini, simpan,
 * lalu Terapkan → Deployment baru → Aplikasi web
 * (Jalankan sebagai: Saya, Yang memiliki akses: Siapa saja).
 *
 * Akun disimpan di tab "Akun". Admin bisa menambah akun dari aplikasi
 * (Setelan → Akun) atau langsung di tab itu: isi kolom Password dengan
 * teks biasa, nanti otomatis diubah jadi hash saat akun itu masuk.
 * Peran: admin (boleh mengubah dan menyimpan) atau anggota (hanya melihat).
 */
const CHUNK = 40000;           // batas aman isi satu sel
const SESSION_DAYS = 30;       // lama login bertahan

function doGet() {
  return out_({ ok: true, app: 'penjadwal-piket' });
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Permintaan tidak valid' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    switch (b.action) {
      case 'status': return out_({ ok: true, hasUsers: users_().length > 0 });
      case 'setup': return setup_(b);
      case 'login': return login_(b);
    }
    const s = session_(b.token);
    if (!s) return out_({ ok: false, auth: true, error: 'Silakan masuk lagi' });
    switch (b.action) {
      case 'logout': dropSession_(b.token); return out_({ ok: true });
      case 'load': return load_();
      case 'save': if (s.role !== 'admin') return deny_(); return save_(b);
      case 'users': if (s.role !== 'admin') return deny_(); return out_({ ok: true, users: users_().map(u => ({ user: u.user, role: u.role })) });
      case 'adduser': if (s.role !== 'admin') return deny_(); return addUser_(b);
      case 'deluser': if (s.role !== 'admin') return deny_(); return delUser_(b, s);
      case 'changepass': return changePass_(b, s);
    }
    return out_({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- data ---------- */
function load_() {
  const sh = sheet_('Data');
  const n = sh.getLastRow();
  let json = '';
  if (n >= 2) json = sh.getRange(2, 1, n - 1, 1).getValues().map(r => r[0]).join('');
  return out_({ ok: true, data: json ? JSON.parse(json) : null, updated: String(sh.getRange('B2').getValue() || '') });
}

function save_(b) {
  const sh = sheet_('Data');
  const current = String(sh.getRange('B2').getValue() || '');
  if (b.base && current && b.base !== current) return out_({ ok: false, conflict: true, updated: current });
  const json = JSON.stringify(b.data);
  const parts = [];
  for (let i = 0; i < json.length; i += CHUNK) parts.push([json.slice(i, i + CHUNK)]);
  sh.clear();
  sh.getRange('A1:B1').setValues([['data (jangan diubah manual)', 'disimpan']]).setFontWeight('bold');
  sh.getRange(2, 1, parts.length, 1).setValues(parts);
  const updated = new Date().toISOString();
  sh.getRange('B2').setValue(updated);
  if (b.readable) {
    writeTable_('Orang', b.readable.orang);
    writeTable_('Jadwal', b.readable.jadwal);
  }
  return out_({ ok: true, updated: updated });
}

/* ---------- akun ---------- */
function accSheet_() {
  const sh = sheet_('Akun');
  if (sh.getLastRow() === 0) {
    sh.getRange('A1:C1').setValues([['Username', 'Password', 'Peran']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function users_() {
  const sh = accSheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 3).getValues()
    .map((r, i) => ({ row: i + 2, user: String(r[0]).trim(), pass: String(r[1]), role: String(r[2]).trim().toLowerCase() === 'admin' ? 'admin' : 'anggota' }))
    .filter(u => u.user);
}
function salt_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('SALT');
  if (!s) { s = Utilities.getUuid(); p.setProperty('SALT', s); }
  return s;
}
function hash_(pass) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt_() + '|' + pass, Utilities.Charset.UTF_8);
  return 'sha256:' + d.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
}
function checkPass_(u, pass) {
  if (u.pass.indexOf('sha256:') === 0) return u.pass === hash_(pass);
  // password masih teks biasa (diisi manual di sheet): cocokkan lalu ubah jadi hash
  if (u.pass === pass) { accSheet_().getRange(u.row, 2).setValue(hash_(pass)); return true; }
  return false;
}
function setup_(b) {
  if (users_().length) return out_({ ok: false, error: 'Akun admin sudah ada' });
  const user = String(b.user || '').trim(), pass = String(b.pass || '');
  if (!user || pass.length < 6) return out_({ ok: false, error: 'Username wajib, password minimal 6 karakter' });
  accSheet_().appendRow([user, hash_(pass), 'admin']);
  return out_(newSession_(user, 'admin'));
}
function login_(b) {
  const user = String(b.user || '').trim().toLowerCase();
  const u = users_().find(x => x.user.toLowerCase() === user);
  if (!u || !checkPass_(u, String(b.pass || ''))) { Utilities.sleep(800); return out_({ ok: false, error: 'Username atau password salah' }); }
  return out_(newSession_(u.user, u.role));
}
function addUser_(b) {
  const user = String(b.user || '').trim(), pass = String(b.pass || ''), role = b.role === 'admin' ? 'admin' : 'anggota';
  if (!user || pass.length < 6) return out_({ ok: false, error: 'Username wajib, password minimal 6 karakter' });
  const u = users_().find(x => x.user.toLowerCase() === user.toLowerCase());
  if (u) accSheet_().getRange(u.row, 2, 1, 2).setValues([[hash_(pass), role]]);
  else accSheet_().appendRow([user, hash_(pass), role]);
  return out_({ ok: true });
}
function delUser_(b, s) {
  const u = users_().find(x => x.user.toLowerCase() === String(b.user || '').toLowerCase());
  if (!u) return out_({ ok: false, error: 'Akun tidak ditemukan' });
  if (u.user === s.user) return out_({ ok: false, error: 'Tidak bisa menghapus akun sendiri' });
  accSheet_().deleteRow(u.row);
  return out_({ ok: true });
}
function changePass_(b, s) {
  const u = users_().find(x => x.user === s.user);
  if (!u || !checkPass_(u, String(b.old || ''))) return out_({ ok: false, error: 'Password lama salah' });
  if (String(b.pass || '').length < 6) return out_({ ok: false, error: 'Password baru minimal 6 karakter' });
  accSheet_().getRange(u.row, 2).setValue(hash_(String(b.pass)));
  return out_({ ok: true });
}

/* ---------- sesi ---------- */
function newSession_(user, role) {
  const p = PropertiesService.getScriptProperties();
  const now = Date.now();
  const all = p.getProperties();
  Object.keys(all).forEach(k => {           // bersihkan sesi kedaluwarsa
    if (k.indexOf('S_') === 0) { try { if (JSON.parse(all[k]).exp < now) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } }
  });
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  p.setProperty('S_' + token, JSON.stringify({ user: user, role: role, exp: now + SESSION_DAYS * 864e5 }));
  return { ok: true, token: token, user: user, role: role };
}
function session_(token) {
  if (!token) return null;
  const raw = PropertiesService.getScriptProperties().getProperty('S_' + token);
  if (!raw) return null;
  const s = JSON.parse(raw);
  if (s.exp < Date.now()) { dropSession_(token); return null; }
  const u = users_().find(x => x.user === s.user);   // akun dihapus = sesi ikut gugur
  if (!u) { dropSession_(token); return null; }
  s.role = u.role;                                    // peran terbaru dari sheet
  return s;
}
function dropSession_(token) {
  PropertiesService.getScriptProperties().deleteProperty('S_' + token);
}

/* ---------- bantu ---------- */
function deny_() { return out_({ ok: false, error: 'Hanya admin yang bisa melakukan ini' }); }
function writeTable_(name, rows) {
  if (!rows || !rows.length) return;
  const sh = sheet_(name);
  sh.clear();
  const w = Math.max.apply(null, rows.map(r => r.length));
  sh.getRange(1, 1, rows.length, w).setValues(rows.map(r => r.concat(Array(w - r.length).fill(''))));
  sh.getRange(1, 1, 1, w).setFontWeight('bold');
  sh.setFrozenRows(1);
}
function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
