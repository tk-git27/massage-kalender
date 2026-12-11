/* Massage-Kalender: Türchen öffnen schreibt Minuten gut, Einlösungen ziehen sie ab. Minuten verfallen nie. */
{
const CFG = window.KALENDER_CONFIG || {};
const DEMO = !CFG.supabaseUrl || !CFG.supabaseAnonKey;
const DEFAULT_SETTINGS = {start:'2026-12-25', seed:'elch-kuh-hund', std:{mode:'fix',min:10,max:10}, months:{}};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const MN = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const fmtMin = m => { const h = Math.floor(m/60), r = m%60; return h ? `${h} Std${r ? ' '+r+' Min' : ''}` : `${m} Min`; };
const fmtDate = s => { const d = parse(s); return `${d.getDate()}. ${MN[d.getMonth()]}`; };
function hash(s){ let h = 2166136261; for (const c of s){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const ls = { get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} } };
const today = () => { const s = ls.get('mk-sim'); if (s) return parse(s); const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

/* ---------- Datenschicht: Supabase oder Demo (localStorage) ---------- */
let db = null;
const api = DEMO ? {
  async session(){ return true; },
  async login(){ return true; },
  async logout(){},
  async isAdmin(){ return true; },
  async load(){ const s = ls.get('mk-demo') || {settings:DEFAULT_SETTINGS, openings:[], redemptions:[]}; return structuredClone(s); },
  async save(fn){ const s = await this.load(); fn(s); ls.set('mk-demo', s); },
  async closeDoor(day){ await this.save(s => { s.openings = s.openings.filter(o => o.day !== day); }); },
  async openDoor(day, minutes){ await this.save(s => { if (!s.openings.some(o => o.day === day)) s.openings.push({day, minutes}); }); },
  async addRedemption(r){ await this.save(s => s.redemptions.push({...r, id: Date.now()})); },
  async deleteRedemption(id){ await this.save(s => { s.redemptions = s.redemptions.filter(x => x.id != id); }); },
  async saveSettings(st){ await this.save(s => { s.settings = st; }); }
} : {
  async session(){ const { data } = await db.auth.getSession(); return !!data.session; },
  async login(email, password){ const { error } = await db.auth.signInWithPassword({email, password}); if (error) throw error; },
  async logout(){ await db.auth.signOut(); },
  async isAdmin(){ const { data } = await db.rpc('is_admin'); return !!data; },
  async load(){
    const [s, o, r] = await Promise.all([
      db.from('settings').select('data').eq('id', 1).maybeSingle(),
      db.from('openings').select('day,minutes'),
      db.from('redemptions').select('id,day,minutes,note').order('day', {ascending:false})
    ]);
    const err = s.error || o.error || r.error; if (err) throw err;
    return { settings: {...DEFAULT_SETTINGS, ...(s.data?.data || {})}, openings: o.data, redemptions: r.data };
  },
  async closeDoor(day){ const { error } = await db.from('openings').delete().eq('day', day); if (error) throw error; },
  async openDoor(day, minutes){ const { error } = await db.from('openings').insert({day, minutes}); if (error && error.code !== '23505') throw error; },
  async addRedemption(r){ const { error } = await db.from('redemptions').insert(r); if (error) throw error; },
  async deleteRedemption(id){ const { error } = await db.from('redemptions').delete().eq('id', id); if (error) throw error; },
  async saveSettings(st){ const { error } = await db.from('settings').upsert({id:1, data:st, updated_at:new Date().toISOString()}); if (error) throw error; }
};

/* ---------- Minuten ---------- */
let S = null, admin = false, pool = [], sel = null, pastOpen = false;
const cfgFor = mk => S.settings.months[mk] || S.settings.std;
function minsOn(d){
  const c = cfgFor(key(d).slice(0,7));
  if (c.mode === 'fix') return +c.min;
  const lo = Math.min(+c.min, +c.max), hi = Math.max(+c.min, +c.max), steps = Math.floor((hi-lo)/5);
  return lo + (hash(S.settings.seed + key(d)) % (steps+1)) * 5;
}
const opened = day => S.openings.find(o => o.day === day);
const earned = () => S.openings.reduce((a,o) => a + +o.minutes, 0);
const redeemed = () => S.redemptions.reduce((a,r) => a + +r.minutes, 0);

/* ---------- Bilder ---------- */
const ANIMALS = ['elch','kuh','hund'];
const LABEL = {elch:'Elch', kuh:'Kuh', hund:'Golden Retriever'};
function seeded(list, seed){ return [...list].sort((a,b) => hash(seed+a.file) - hash(seed+b.file)); }
function pictureFor(day){
  const n = Math.round((parse(day) - parse(S.settings.start)) / 864e5);
  const list = seeded(pool, S.settings.seed);
  const img = list.length ? list[((n % list.length) + list.length) % list.length] : null;
  return {animal: img ? img.animal : 'elch', img};
}
const eyes = `<circle cx="50" cy="60" r="4.2" fill="#2b1d14"/><circle cx="70" cy="60" r="4.2" fill="#2b1d14"/><circle cx="51.4" cy="58.6" r="1.4" fill="#fff"/><circle cx="71.4" cy="58.6" r="1.4" fill="#fff"/><circle cx="42" cy="72" r="4.5" fill="#f08f9a" opacity=".6"/><circle cx="78" cy="72" r="4.5" fill="#f08f9a" opacity=".6"/>`;
const DRAW = {
  elch:`<path d="M42 42C32 32 22 34 16 22M31 35c-3-8-1-14-4-20M78 42c10-10 20-8 26-20M89 35c3-8 1-14 4-20" stroke="#c49a6c" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="34" cy="52" rx="11" ry="6" fill="#7d4f31" transform="rotate(-25 34 52)"/><ellipse cx="86" cy="52" rx="11" ry="6" fill="#7d4f31" transform="rotate(25 86 52)"/><ellipse cx="60" cy="63" rx="25" ry="28" fill="#9b6a45"/><ellipse cx="60" cy="85" rx="20" ry="14" fill="#c9a07a"/><ellipse cx="53" cy="84" rx="2.6" ry="3.4" fill="#5a3a26"/><ellipse cx="67" cy="84" rx="2.6" ry="3.4" fill="#5a3a26"/>${eyes}`,
  kuh:`<path d="M40 42c-4-6-4-12 0-16M80 42c4-6 4-12 0-16" stroke="#e8d9b5" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="60" cy="62" rx="27" ry="28" fill="#fff" stroke="#e5ddd2" stroke-width="2"/><path d="M44 38q10-6 16 4q-4 10-14 8q-8-4-2-12zM74 58q8-4 10 6q-2 8-8 4q-6-4-2-10z" fill="#2d2a2a"/><ellipse cx="60" cy="82" rx="21" ry="14" fill="#f4b6bd"/><ellipse cx="52" cy="82" rx="3" ry="4" fill="#c06a76"/><ellipse cx="68" cy="82" rx="3" ry="4" fill="#c06a76"/>${eyes}`,
  hund:`<path d="M38 42C20 44 18 74 30 84c9-6 12-22 12-36z" fill="#c98a3d"/><path d="M82 42c18 2 20 32 8 42-9-6-12-22-12-36z" fill="#c98a3d"/><ellipse cx="60" cy="60" rx="25" ry="27" fill="#e7b36a"/><ellipse cx="60" cy="79" rx="16" ry="12" fill="#f3d29b"/><ellipse cx="62" cy="90" rx="4.5" ry="6" fill="#e8737f"/><path d="M53 80q7 7 14 0" stroke="#5a3a26" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="60" cy="73" rx="6.5" ry="4.8" fill="#2b1d14"/>${eyes}`
};
const needsCredit = img => img && !/^(cc0|cc[- ]zero|public domain|pd\b)/i.test(img.license);
function picHtml(p, big){
  if (p.img) return `<img src="images/tiere/${encodeURIComponent(p.img.file)}" alt="${esc(LABEL[p.animal])}" loading="lazy">` +
    (big && needsCredit(p.img) ? `<a class="cr" href="${esc(p.img.source)}" target="_blank" rel="noopener">${esc(p.img.author.slice(0, 40))} · ${esc(p.img.license)}</a>` : '');
  return `<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-40" width="200" height="120" fill="#f6d7dc"/>${DRAW[p.animal]}</svg>`;
}

/* ---------- Anzeige ---------- */
function monthList(){
  const s = parse(S.settings.start), out = [];
  const last = [key(today()).slice(0,7), S.settings.start.slice(0,7)].sort().pop();
  const d = new Date(s.getFullYear(), s.getMonth(), 1);
  while (key(d).slice(0,7) <= last){ out.push(key(d).slice(0,7)); d.setMonth(d.getMonth()+1); }
  return out;
}
function shuffle(a){ for (let i = a.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
function render(){
  const tk = key(today()), e = earned(), r = redeemed(), start = S.settings.start;
  $('sBal').textContent = fmtMin(e - r); $('sEarn').textContent = fmtMin(e); $('sRed').textContent = fmtMin(r);
  const waiting = tk >= start ? monthList().flatMap(m => daysOf(m)).filter(k => k <= tk && k >= start && !opened(k)).length : 0;
  $('sHint').textContent = tk < start ? `Das erste Türchen öffnet sich am ${fmtDate(start)}.` : waiting ? `${waiting} ${waiting === 1 ? 'Türchen wartet' : 'Türchen warten'} noch auf dich` : 'Alle Türchen bis heute sind offen';
  $('sub').textContent = `Heute ist der ${fmtDate(tk)}. Minuten verfallen nie.`;
  const ms = monthList(); if (!sel || !ms.includes(sel)) sel = ms.includes(tk.slice(0,7)) ? tk.slice(0,7) : ms[0];
  const cur = ms.includes(tk.slice(0,7)) ? tk.slice(0,7) : ms[ms.length-1], past = ms.filter(m => m < cur).reverse(), mName = m => `${MN[+m.slice(5)-1]} ${m.slice(0,4)}`;
  const inPast = past.includes(sel);
  $('months').innerHTML = (ms.includes(cur) ? `<button data-m="${cur}" aria-pressed="${sel === cur}">${mName(cur)}</button>` : '') +
    (past.length ? `<button class="folder" id="folder" aria-expanded="${pastOpen}" aria-pressed="${inPast}">${inPast ? mName(sel) : 'Vergangene Monate'} <span aria-hidden="true">${pastOpen ? '▴' : '▾'}</span></button>` : '');
  $('past').hidden = !pastOpen || !past.length;
  $('past').innerHTML = past.map(m => `<button data-m="${m}" aria-pressed="${m === sel}">${mName(m)}</button>`).join('');
  const [y, mo] = sel.split('-').map(Number), c = cfgFor(sel);
  $('mTitle').textContent = `${MN[mo-1]} ${y}`;
  $('mInfo').textContent = c.mode === 'fix' ? `${c.min} Min pro Türchen` : `${Math.min(c.min,c.max)} bis ${Math.max(c.min,c.max)} Min pro Türchen`;
  $('grid').innerHTML = shuffle(daysOf(sel).filter(k => k >= start)).map(k => {
    const d = parse(k), o = opened(k), locked = k > tk || k < start, n = d.getDate();
    if (o) return `<button class="door open" data-k="${k}" aria-label="${n}. ${MN[mo-1]}, ${o.minutes} Minuten">${picHtml(pictureFor(k))}<b>${n}</b><em>+${o.minutes} Min</em></button>`;
    return `<button class="door${locked ? ' locked' : ''}${k === tk && !locked ? ' today' : ''}" data-k="${k}" ${locked ? 'aria-disabled="true"' : ''} aria-label="${n}. ${MN[mo-1]}${locked ? ', noch zu' : ', öffnen'}"><b>${n}</b><i></i></button>`;
  }).join('');
  $('hist').innerHTML = S.redemptions.length ? [...S.redemptions].sort((a,b) => b.day.localeCompare(a.day) || b.id - a.id).map(x =>
    `<li><span class="m">${esc(x.minutes)} Min</span><span>${esc(fmtDate(x.day))}</span><span class="n">${esc(x.note)}</span><button class="ghost" data-del="${esc(x.id)}">Löschen</button></li>`).join('')
    : '<li><span class="n">Noch nichts eingelöst. Das Guthaben wartet.</span></li>';
}
function daysOf(m){ const [y, mo] = m.split('-').map(Number), n = new Date(y, mo, 0).getDate(); return Array.from({length:n}, (_, i) => `${m}-${pad(i+1)}`); }

async function reload(){ S = await api.load(); render(); }
function fail(e){ console.error(e); toast('Das hat nicht geklappt. Bitte nochmal versuchen.'); }
let toastT; function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 4000); }

/* ---------- Dialoge ---------- */
const open = id => { $(id).classList.add('on'); if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => $(id).querySelector('input,button')?.focus(), 30); };
const close = o => { o.classList.remove('on'); if (o.id === 'doorOv') render(); };
document.querySelectorAll('.ov').forEach(o => o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) close(o); }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.ov.on').forEach(close); });

function showDoor(k, fresh){
  const p = pictureFor(k), o = opened(k), d = parse(k);
  $('dPic').innerHTML = picHtml(p, true);
  $('dH').textContent = `${d.getDate()}. ${MN[d.getMonth()]}`;
  $('dMin').textContent = `+${o.minutes} Min Massage`;
  $('dClose').hidden = !admin; $('dClose').textContent = 'Türchen wieder schließen'; $('dClose').dataset.k = k; armed = false;
  $('doorOv').classList.toggle('hiding', !!fresh);
  open('doorOv');
  if (fresh) requestAnimationFrame(() => scratch($('dPic')));
}

/* Rubbelfeld: goldene Schicht über dem Foto, die man mit dem Finger frei rubbelt */
function scratch(box){
  const c = document.createElement('canvas'), r = box.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  c.className = 'scratch'; c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  c.setAttribute('aria-label', 'Rubbelfeld, zum Aufdecken wischen'); c.tabIndex = 0;
  box.appendChild(c);
  const x = c.getContext('2d', {willReadFrequently: true}), W = c.width, H = c.height;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#f7d774'); g.addColorStop(.45, '#e2b13c'); g.addColorStop(.55, '#f9e29a'); g.addColorStop(1, '#c9952a');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffffff55';
  for (let i = 0; i < 70; i++){ const sx = (hash('s'+i) % W), sy = (hash('y'+i) % H), s = (2 + hash('r'+i) % 5) * dpr; x.beginPath(); x.arc(sx, sy, s, 0, 7); x.fill(); }
  x.fillStyle = '#7a4f12'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `600 ${Math.round(W / 12)}px Fredoka, Nunito, sans-serif`; x.fillText('Rubbel mich frei', W/2, H/2);
  x.font = `600 ${Math.round(W / 22)}px Nunito, sans-serif`; x.fillText('mit dem Finger wischen', W/2, H/2 + W/11);
  x.globalCompositeOperation = 'destination-out'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = Math.max(W, H) / 7;
  let last = null, moves = 0, done = false;
  const pt = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
  const finish = () => {
    if (done) return; done = true;
    c.classList.add('gone'); $('doorOv').classList.remove('hiding');
    setTimeout(() => c.remove(), 600);
  };
  const cleared = () => {
    const data = x.getImageData(0, 0, W, H).data; let n = 0, t = 0;
    for (let i = 3; i < data.length; i += 4 * 97){ t++; if (data[i] < 40) n++; }
    return n / t;
  };
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); last = pt(e); x.beginPath(); x.arc(last[0], last[1], x.lineWidth / 2, 0, 7); x.fill(); });
  c.addEventListener('pointermove', e => {
    if (!last || done) return; const p = pt(e);
    x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p;
    if (++moves % 8 === 0 && cleared() > .5) finish();
  });
  const up = () => { last = null; if (!done && cleared() > .5) finish(); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') finish(); });
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) c.addEventListener('click', finish);
}
let armed = false;
$('dClose').onclick = async () => {
  if (!armed){ armed = true; $('dClose').textContent = 'Wirklich schließen? Minuten werden abgezogen'; return; }
  try { await api.closeDoor($('dClose').dataset.k); $('doorOv').classList.remove('on'); await reload(); } catch(err){ fail(err); }
};
let busy = false;
$('grid').onclick = async e => {
  const b = e.target.closest('.door'); if (!b || b.classList.contains('locked') || busy) return;
  const k = b.dataset.k, fresh = !opened(k);
  if (fresh){
    busy = true;
    try { const m = minsOn(parse(k)); await api.openDoor(k, m); S = await api.load(); }
    catch(err){ busy = false; return fail(err); }
    busy = false;
  }
  showDoor(k, fresh);
};
$('months').onclick = e => {
  if (e.target.closest('#folder')){ pastOpen = !pastOpen; render(); return; }
  const b = e.target.closest('[data-m]'); if (b){ sel = b.dataset.m; pastOpen = false; render(); }
};
$('past').onclick = e => { const b = e.target.closest('[data-m]'); if (b){ sel = b.dataset.m; pastOpen = false; render(); } };
let pending = null;
$('hist').onclick = async e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  if (pending !== b){ if (pending) pending.textContent = 'Löschen'; pending = b; b.textContent = 'Wirklich löschen?'; return; }
  pending = null; try { await api.deleteRedemption(b.dataset.del); await reload(); } catch(err){ fail(err); }
};
$('chips').innerHTML = [10,15,20,30,45,60].map(m => `<button type="button" data-v="${m}">${m}</button>`).join('');
$('chips').onclick = e => { const b = e.target.closest('[data-v]'); if (b) $('rMin').value = b.dataset.v; };
$('redBtn').onclick = () => { $('rMin').value = Math.min(20, Math.max(0, earned()-redeemed())) || ''; $('rDate').value = key(today()); $('rNote').value = ''; $('rErr').textContent = ''; open('redOv'); };
$('redForm').onsubmit = async e => {
  e.preventDefault(); const m = Math.round(+$('rMin').value), bal = earned() - redeemed();
  if (!(m > 0)) return $('rErr').textContent = 'Bitte Minuten eingeben.';
  if (m > bal) return $('rErr').textContent = `Es sind nur ${fmtMin(bal)} Guthaben da.`;
  try { await api.addRedemption({day: $('rDate').value || key(today()), minutes: m, note: $('rNote').value.trim() || null}); $('redOv').classList.remove('on'); await reload(); }
  catch(err){ $('rErr').textContent = 'Speichern hat nicht geklappt.'; console.error(err); }
};

/* ---------- Einstellungen ---------- */
let draft = null;
function cfgRow(mk, c){
  const std = mk === 'std';
  return `<div class="cfg" data-mk="${esc(mk)}">${std ? '<strong>Standard</strong>' : `<input type="month" value="${esc(mk)}" aria-label="Monat">`}
    <select aria-label="Art"><option value="fix"${c.mode === 'fix' ? ' selected' : ''}>fest</option><option value="range"${c.mode === 'range' ? ' selected' : ''}>Bereich</option></select>
    <input type="number" min="0" step="5" value="${esc(c.min)}" aria-label="Minuten min"><input type="number" min="0" step="5" value="${esc(c.max)}" aria-label="Minuten max"${c.mode === 'fix' ? ' disabled' : ''}>
    ${std ? '<span></span>' : '<button type="button" aria-label="Monat entfernen">✕<span class="sm"> Monat entfernen</span></button>'}</div>`;
}
function fillAdm(){
  $('aStart').value = draft.start; $('aSim').value = ls.get('mk-sim') || ''; $('aErr').textContent = '';
  $('cfgList').innerHTML = cfgRow('std', draft.std) + Object.keys(draft.months).sort().map(k => cfgRow(k, draft.months[k])).join('');
}
function readCfg(){
  const months = {};
  $('cfgList').querySelectorAll('.cfg').forEach(r => {
    const s = r.querySelector('select'), nums = r.querySelectorAll('input[type=number]');
    const c = {mode: s.value, min: +nums[0].value || 0, max: s.value === 'fix' ? +nums[0].value || 0 : +nums[1].value || 0};
    if (r.dataset.mk === 'std') draft.std = c; else { const m = r.querySelector('input[type=month]').value; if (m) months[m] = c; }
  });
  draft.months = months;
}
$('adminBtn').onclick = () => { draft = structuredClone(S.settings); fillAdm(); open('admOv'); };
$('cfgList').addEventListener('change', e => { readCfg(); if (e.target.tagName === 'SELECT' || e.target.type === 'month') fillAdm(); });
$('cfgList').addEventListener('click', e => { if (e.target.closest('.cfg button')){ e.target.closest('.cfg').remove(); readCfg(); } });
$('addM').onclick = () => {
  readCfg(); const last = [key(today()).slice(0,7), draft.start.slice(0,7), ...Object.keys(draft.months)].sort().pop();
  const d = parse(last + '-01'); if (Object.keys(draft.months).length) d.setMonth(d.getMonth()+1);
  draft.months[key(d).slice(0,7)] = {...draft.std}; fillAdm();
};
$('aSave').onclick = async () => {
  readCfg(); if ($('aStart').value) draft.start = $('aStart').value;
  ls.set('mk-sim', $('aSim').value || null);
  try { await api.saveSettings(draft); $('admOv').classList.remove('on'); await reload(); }
  catch(err){ $('aErr').textContent = 'Speichern hat nicht geklappt.'; console.error(err); }
};
$('galBtn').onclick = () => {
  $('gal').innerHTML = pool.length ? pool.map(p => `<figure><img src="images/tiere/${encodeURIComponent(p.file)}" alt="" loading="lazy"><figcaption>${esc(p.file)}</figcaption></figure>`).join('') : '<p>Noch keine Fotos geladen. Bis dahin gibt es Zeichnungen.</p>';
  open('galOv');
};

/* ---------- Start ---------- */
async function enter(){
  $('login').hidden = true; $('app').hidden = false; $('demo').hidden = !DEMO;
  try { [admin] = await Promise.all([api.isAdmin(), reload()]); $('adminBtn').hidden = !admin; } catch(err){ fail(err); }
}
$('loginForm').onsubmit = async e => {
  e.preventDefault(); $('lErr').textContent = '';
  try { await api.login($('lEmail').value.trim(), $('lPw').value); await enter(); }
  catch(err){ $('lErr').textContent = 'E-Mail oder Passwort stimmt nicht.'; }
};
$('logout').onclick = async () => { await api.logout(); location.reload(); };
(async () => {
  if (!DEMO) db = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true}});
  try { pool = await (await fetch('images/tiere.json', {cache:'no-cache'})).json(); } catch(e){ pool = []; }
  if (await api.session()) enter(); else $('login').hidden = false;
})();
}
