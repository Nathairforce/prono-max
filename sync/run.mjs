// Synchro automatique de Prono Max (lancée par GitHub Actions toutes les 5 minutes).
// 1. Applique data/patch.json (mis à jour par la tâche Claude : buteurs, Europa League, Conference League…).
// 2. Récupère les matchs, scores en direct et résultats sur football-data.org (5 championnats + Ligue des champions).
// 3. Toutes les 2 h : classements et meilleurs buteurs. Toutes les heures : forme des équipes, archivage des vieux matchs.
// 4. Envoie les rappels 1 h avant les matchs aux joueurs qui n'ont pas fait leur prono.
import admin from 'firebase-admin';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { frName } from './teams.mjs';

const SA = process.env.FIREBASE_SA;
if (!SA) { console.log('Secret FIREBASE_SA manquant : rien à faire.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(SA)) });
const db = admin.firestore();
const { Timestamp } = admin.firestore;
const FD = process.env.FOOTBALL_DATA_TOKEN || '';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const SITE = process.env.SITE_URL || '';
const NOW = Date.now(), H = 3600e3, D = 24 * H;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// Firestore n'accepte pas les tableaux dans des tableaux : même codage que l'appli ({_a:[...]}).
const enc = v => Array.isArray(v) ? v.map(x => Array.isArray(x) ? { _a: enc(x) } : enc(x))
  : (v && typeof v === 'object' && !(v instanceof Timestamp)) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)])) : v;
const dec = v => { if (Array.isArray(v)) return v.map(dec); if (v instanceof Timestamp) return v.toMillis(); if (v && typeof v === 'object') { const ks = Object.keys(v); if (ks.length === 1 && ks[0] === '_a' && Array.isArray(v._a)) return v._a.map(dec); return Object.fromEntries(ks.map(k => [k, dec(v[k])])); } return v; };
const withTime = d => { if (d.kickoff) { const t = new Date(d.kickoff); if (!isNaN(t)) { d.kt = Timestamp.fromDate(t); d.ts = t.getTime(); } } return d; };
const newId = (lg, h, a, iso) => (lg + '-' + h + '-' + a + '-' + String(iso).slice(0, 10)).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ddmmyyyy = t => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); };
const BIG5 = ['L1', 'PL', 'LL', 'SA', 'BL'];
const COMP = { PL: 'PL', PD: 'LL', SA: 'SA', BL1: 'BL', FL1: 'L1', CL: 'LDC' };

// ---------- football-data.org (10 appels/minute max sur l'offre gratuite) ----------
let lastCall = 0;
async function fd(path) {
  if (!FD) return null;
  const wait = 6500 - (Date.now() - lastCall); if (wait > 0) await sleep(wait);
  lastCall = Date.now();
  try {
    const r = await fetch('https://api.football-data.org/v4' + path, { headers: { 'X-Auth-Token': FD } });
    if (!r.ok) { log('football-data', path, r.status); return null; }
    return await r.json();
  } catch (e) { log('football-data erreur', path, e.message); return null; }
}

// ---------- état de la synchro ----------
const stateRef = db.doc('meta/state');
const state = Object.assign({ fdmap: {}, sig: {}, reminded: {}, up: [] }, dec((await stateRef.get()).data() || {}));
let all = null; // tous les matchs (chargés seulement quand il faut)
async function loadAll() {
  if (all) return all;
  const s = await db.collection('matches').get();
  all = new Map(s.docs.map(d => [d.id, { ...dec(d.data()), id: d.id }]));
  return all;
}
const writes = []; // [ref, data, merge]
const put = (path, data, merge = true) => writes.push([db.doc(path), enc(data), merge]);
async function commit() {
  for (let i = 0; i < writes.length; i += 400) {
    const b = db.batch();
    for (const [ref, data, merge] of writes.slice(i, i + 400)) data === null ? b.delete(ref) : b.set(ref, data, { merge });
    await b.commit();
  }
  log('écritures :', writes.length); writes.length = 0;
}
const findMatch = (lg, h, a, ts) => [...all.values()].find(m => m.league === lg && m.home === h && m.away === a && Math.abs((m.ts || Date.parse(m.kickoff)) - ts) < 36 * H);

// ---------- 0. admin ----------
if (ADMIN_EMAIL && state.admin !== ADMIN_EMAIL) {
  try { const u = await admin.auth().getUserByEmail(ADMIN_EMAIL); put('admins/' + u.uid, { email: ADMIN_EMAIL }, false); state.admin = ADMIN_EMAIL; log('admin :', ADMIN_EMAIL); }
  catch (e) { log("Admin pas encore trouvé (connecte-toi une fois sur le site avec", ADMIN_EMAIL, ')'); }
}

// ---------- 1. patch de la tâche Claude ----------
let full = NOW - (state.lastFull || 0) > H;
const PATCH = new URL('../data/patch.json', import.meta.url);
if (existsSync(PATCH)) {
  const raw = readFileSync(PATCH, 'utf8'); const hash = createHash('sha1').update(raw).digest('hex');
  if (hash !== state.patchHash) {
    const p = JSON.parse(raw); await loadAll(); full = true;
    for (const m of p.matches || []) {
      const ts = Date.parse(m.kickoff);
      const ex = (m.id && all.get(m.id)) || (m.league && m.home && m.away && !isNaN(ts) ? findMatch(m.league, m.home, m.away, ts) : null);
      const id = ex ? ex.id : (m.id || newId(m.league, m.home, m.away, m.kickoff));
      const data = withTime({ ...(ex ? {} : { hs: null, as: null }), ...m, id });
      put('matches/' + id, data); all.set(id, { ...(ex || {}), ...dec(data) });
    }
    for (const [k, v] of Object.entries(p.info || {})) put('info/' + k, v, false);
    if (p.formBase) put('meta/formBase', p.formBase, false);
    if (p.formEU) put('meta/formEU', p.formEU, false);
    state.patchHash = hash; log('patch appliqué :', (p.matches || []).length, 'matchs,', Object.keys(p.info || {}).length, 'infos');
  }
}

// ---------- 2. matchs et scores (football-data) ----------
let finishedNow = false;
if (FD) {
  const day = t => new Date(t).toISOString().slice(0, 10);
  const r = await fd(`/matches?competitions=${Object.keys(COMP).join(',')}&dateFrom=${day(NOW - 2 * D)}&dateTo=${day(NOW + 7 * D)}`);
  const list = r?.matches || [];
  if (list.some(m => !state.fdmap[m.id])) await loadAll();
  for (const m of list) {
    const lg = COMP[m.competition?.code]; if (!lg) continue;
    const home = frName(m.homeTeam), away = frName(m.awayTeam), ts = Date.parse(m.utcDate);
    let id = state.fdmap[m.id];
    let isNew = false;
    if (!id) { const ex = findMatch(lg, home, away, ts); id = ex ? ex.id : newId(lg, home, away, m.utcDate); isNew = !ex; state.fdmap[m.id] = id; }
    const stage = m.stage && m.stage !== 'REGULAR_SEASON' && m.stage !== 'LEAGUE_STAGE' ? ({ PLAYOFFS: 'Barrages', LAST_16: '8e', QUARTER_FINALS: '1/4', SEMI_FINALS: '1/2', FINAL: 'Finale' })[m.stage] : null;
    const upd = { id, fdid: m.id, kickoff: m.utcDate, md: stage || (m.matchday ? 'J' + m.matchday : '') };
    if (isNew) Object.assign(upd, { league: lg, home, away, hs: null, as: null });
    const sc = m.score || {}, cur = sc.regularTime || sc.fullTime || {};
    if (m.status === 'IN_PLAY' || m.status === 'PAUSED') { upd.lh = sc.fullTime?.home ?? 0; upd.la = sc.fullTime?.away ?? 0; }
    if (m.status === 'FINISHED' && Number.isInteger(cur.home) && Number.isInteger(cur.away)) { upd.hs = cur.home; upd.as = cur.away; upd.lh = cur.home; upd.la = cur.away; }
    const sig = [upd.kickoff, upd.md, upd.lh, upd.la, upd.hs, upd.as].join('|');
    if (isNew || state.sig[id] !== sig) {
      if (upd.hs !== undefined && !/\|\d+\|\d+$/.test(state.sig[id] || '')) finishedNow = true;
      state.sig[id] = sig; put('matches/' + id, withTime(upd));
      if (all) all.set(id, { ...(all.get(id) || {}), ...upd, ts });
    }
  }
  log('football-data :', list.length, 'matchs');
}

// ---------- 3. classements et buteurs (toutes les 2 h, ou dès qu'un match se termine) ----------
if (FD && (NOW - (state.lastStand || 0) > 2 * H || finishedNow)) {
  for (const [code, lg] of Object.entries(COMP)) {
    const st = await fd(`/competitions/${code}/standings`);
    const tb = (st?.standings || []).find(s => s.type === 'TOTAL' && (lg !== 'LDC' || (s.table || []).length >= 30));
    if (!tb?.table?.length) continue;
    const rows = tb.table.map(t => ({ t: frName(t.team), pj: t.playedGames, g: t.won, n: t.draw, p: t.lost, bp: t.goalsFor, bc: t.goalsAgainst, pts: t.points }));
    if (lg === 'LDC') { const j = Math.max(...rows.map(x => x.pj)); put('info/LDC', { rows, cup: true, at: `Phase de ligue après la ${j}e journée (sur 8) · mis à jour le ${ddmmyyyy(NOW)}` }); }
    else {
      const data = { rows, at: `Classement au ${ddmmyyyy(NOW)}. Source : football-data.org` };
      const sc = await fd(`/competitions/${code}/scorers?limit=10`);
      if (sc?.scorers?.length) { data.sc = sc.scorers.map(s => ({ p: s.player?.name || '?', t: frName(s.team), b: s.goals ?? 0 })); data.scat = `Buteurs au ${ddmmyyyy(NOW)}. Source : football-data.org`; }
      put('info/' + lg, data);
    }
  }
  state.lastStand = NOW; log('classements mis à jour');
}

// ---------- 4. toutes les heures : forme, matchs à venir, archivage ----------
if (full) {
  await loadAll();
  const fb = dec((await db.doc('meta/formBase').get()).data() || {});
  const fe = dec((await db.doc('meta/formEU').get()).data() || {});
  const arcSnap = await db.collection('archive').get();
  const arc = new Map(arcSnap.docs.map(d => [d.id, dec(d.data()).ms || []]));
  const every = [...[...arc.values()].flat(), ...all.values()].filter(m => m && Number.isInteger(m.hs) && Number.isInteger(m.as)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const pts = (m, home) => (home ? m.hs - m.as : m.as - m.hs) > 0 ? 3 : m.hs === m.as ? 1 : 0;
  // Forme en championnat (5 derniers, avec l'adversaire) pour les 5 grands championnats.
  const form = {};
  for (const [t, l] of Object.entries(fb)) form[t] = Array.isArray(l) ? l.slice() : [];
  for (const m of every) if (BIG5.includes(m.league)) {
    (form[m.home] = form[m.home] || []).push([pts(m, true), m.away]);
    (form[m.away] = form[m.away] || []).push([pts(m, false), m.home]);
  }
  for (const t of Object.keys(form)) form[t] = form[t].slice(-5);
  put('info/form', form, false);
  // Forme européenne pour les clubs hors des 5 championnats.
  const eu = {};
  for (const [t, s] of Object.entries(fe)) eu[t] = String(s || '').split('');
  for (const m of every) if (!BIG5.includes(m.league)) for (const [t, h] of [[m.home, true], [m.away, false]]) if (!form[t]) (eu[t] = eu[t] || []).push(['L', 'D', '', 'W'][pts(m, h)]);
  const letters = t => form[t] ? form[t].map(x => x[0] === 3 ? 'W' : x[0] === 1 ? 'D' : 'L').join('') : (eu[t] || []).slice(-5).join('');
  const up = [];
  for (const m of all.values()) {
    const ts = m.ts || Date.parse(m.kickoff);
    if (ts > NOW) {
      const fh = letters(m.home), fa = letters(m.away);
      if (fh !== (m.fh || '') || fa !== (m.fa || '')) put('matches/' + m.id, { fh, fa });
      if (ts < NOW + 30 * H) up.push({ id: m.id, ts, h: m.home, a: m.away });
    }
  }
  state.up = up;
  // Archivage : les matchs terminés depuis plus de 4 jours partent dans archive/AAAA-MM (moins de lectures pour l'appli).
  const old = [...all.values()].filter(m => Number.isInteger(m.hs) && (m.ts || 0) < NOW - 4 * D);
  const byMonth = {};
  for (const m of old) { const k = new Date(m.ts).toISOString().slice(0, 7); (byMonth[k] = byMonth[k] || []).push(m); }
  for (const [k, ms] of Object.entries(byMonth)) {
    const cur = (arc.get(k) || []).filter(x => !ms.some(m => m.id === x.id));
    const slim = ms.map(m => { const { kt, ...rest } = m; return rest; });
    put('archive/' + k, { ms: [...cur, ...slim] }, false);
    for (const m of ms) { put('matches/' + m.id, null); delete state.sig[m.id]; }
  }
  if (old.length) log('archivés :', old.length);
  // Nettoyage de la table de correspondance football-data.
  for (const [k, v] of Object.entries(state.fdmap)) if (old.some(m => m.id === v)) delete state.fdmap[k];
  state.lastFull = NOW;
}

// ---------- 5. rappels 1 h avant les matchs ----------
const soon = (state.up || []).filter(m => m.ts > NOW + 50 * 60e3 && m.ts <= NOW + 65 * 60e3 && !state.reminded[m.id]);
if (soon.length) {
  const [tok, pk] = await Promise.all([db.collection('tokens').get(), db.collection('picks').get()]);
  const picks = Object.fromEntries(pk.docs.map(d => [d.id, d.data()]));
  const TXT = {
    fr: (n, x) => n > 1 ? `${n} matchs commencent dans 1 h sans ton prono (dont ${x}) !` : `${x} commence dans 1 h et tu n'as pas fait ton prono !`,
    en: (n, x) => n > 1 ? `${n} matches kick off in 1 h without your prediction (incl. ${x})!` : `${x} kicks off in 1 h and you haven't predicted it!`,
    es: (n, x) => n > 1 ? `¡${n} partidos empiezan en 1 h sin tu pronóstico (entre ellos ${x})!` : `¡${x} empieza en 1 h y no has hecho tu pronóstico!`,
    it: (n, x) => n > 1 ? `${n} partite iniziano tra 1 h senza il tuo pronostico (tra cui ${x})!` : `${x} inizia tra 1 h e non hai fatto il pronostico!`,
    de: (n, x) => n > 1 ? `${n} Spiele beginnen in 1 Std. ohne deinen Tipp (u. a. ${x})!` : `${x} beginnt in 1 Std. und du hast noch nicht getippt!`,
    pt: (n, x) => n > 1 ? `${n} jogos começam daqui a 1 h sem o teu prognóstico (incluindo ${x})!` : `${x} começa daqui a 1 h e ainda não fizeste o prognóstico!`,
  };
  let sent = 0;
  for (const d of tok.docs) {
    const { t, lang } = d.data(); if (!t) continue;
    const miss = soon.filter(m => !picks[d.id]?.p?.[m.id]);
    if (!miss.length) continue;
    const f = TXT[lang] || TXT.fr;
    try {
      await admin.messaging().send({ token: t, notification: { title: '⏰ Prono Max', body: f(miss.length, miss[0].h + ' – ' + miss[0].a) }, webpush: { fcmOptions: SITE ? { link: SITE + '#matchs' } : undefined } });
      sent++;
    } catch (e) { if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(e.code || '')) put('tokens/' + d.id, null); }
  }
  for (const m of soon) state.reminded[m.id] = NOW;
  log('rappels envoyés :', sent);
}
for (const [k, v] of Object.entries(state.reminded)) if (NOW - v > 3 * D) delete state.reminded[k];

put('meta/state', state, false);
await commit();
log('ok');
