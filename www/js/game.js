'use strict';
/* Sfida OA — Livello 1 (Turno pomeridiano). Made by Max */

/* ===== Preferenze ===== */
const SAVE_KEY = 'sfidaoa_v1';
function caricaPrefs() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
const prefs = Object.assign({ pg: 'massimiliano', vista: 'mappa', muto: false, vibra: true, record: {} }, caricaPrefs());
delete prefs.schede;
prefs.vista = 'mappa';   // a ogni apertura si parte dalla mappa: 3D e schede solo se scelti, e valgono finché l'app resta aperta
const VISTE = ['mappa', 'schede', 'tre'],   // corridoio tolto (il codice resta per un altro gioco)
      NOMI_VISTA = { mappa: 'Mappa', corridoio: 'Corridoio', schede: 'Schede', tre: '3D' };
function vista() { return VISTE.includes(prefs.vista) ? prefs.vista : 'mappa'; }
function salvaPrefs() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(prefs)); } catch (e) { } }

const PG = { massimiliano: 'Max', gioia: 'Joy', giuseppe: 'Joe' };
const POSE = ['fermo', 'cammina_dx_a', 'cammina_dx_b', 'verso_di_noi', 'di_spalle', 'corre', 'spinge_carrello', 'vassoi', 'lenzuola', 'consegna', 'riceve', 'saluta', 'pollice_su', 'orologio', 'cartellina', 'festa', 'servizio', 'cammina_sx', 'tende', 'tiene_pacco', 'cart_cammina', 'cart_porge', 'cart_tiene', 'acqua_carrello',
  'passo_1', 'passo_2', 'passo_3', 'passo_4', 'porta_pacco', 'porta_posta', 'porta_cartella', 'porta_sacchetto'];   // righe 7-8: di lato, guardano a destra
const CW = 140, CH = 120;
const sheets = {};
// un foglio per personaggio (divisa vera: casacca lilla, pantaloni blu, scarpe nere): 4 colonne x 8 righe da 140x120
const FOGLI = Object.assign({}, ASSETS.sheet, ASSETS.npc || {});   // personaggi + la caposala (non si sceglie)
for (const k in FOGLI) {
  const c = document.createElement('canvas'); c.width = 4 * CW; c.height = 8 * CH; c.complete = false; c.nuove = true; sheets[k] = c;
  const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0); c.complete = true; }; im.src = FOGLI[k];
}

const $ = id => document.getElementById(id);
function fmtOra(min) { const t = Math.floor((G && G.inizio !== undefined ? G.inizio : 14 * 60 + 30) + min); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
function plur(n, s, p) { return n === 1 ? '1 ' + s : n + ' ' + p; }
function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
function mescola(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ===== Audio (Web Audio, nessun file) ===== */
const Suono = {
  ctx: null, last: {},
  sblocca() {
    try {
      if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C(); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { }
  },
  tono(f, t0, d, tipo, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + 0.03);
  },
  play(n) {
    if (prefs.muto || !this.ctx) return;
    const now = performance.now();
    if (this.last[n] && now - this.last[n] < 250) return;
    this.last[n] = now;
    const t = this.ctx.currentTime;
    try {
      switch (n) {
        case 'presa': this.tono(660, t, 0.09, 'triangle', 0.2); break;
        case 'consegna': this.tono(587, t, 0.09, 'triangle', 0.2); this.tono(880, t + 0.09, 0.14, 'triangle', 0.2); break;
        case 'dieta': this.tono(659, t, 0.3, 'sine', 0.16); this.tono(831, t + 0.06, 0.34, 'sine', 0.13); break;
        case 'ascensore': this.tono(988, t, 0.4, 'sine', 0.2); this.tono(784, t + 0.32, 0.55, 'sine', 0.2); break;
        case 'giro': [523, 659, 784, 1047].forEach((f, i) => this.tono(f, t + i * 0.1, 0.2, 'triangle', 0.17)); break;
        case 'urgenza': for (let i = 0; i < 3; i++) { this.tono(880, t + i * 0.3, 0.13, 'square', 0.07); this.tono(660, t + i * 0.3 + 0.15, 0.13, 'square', 0.07); } break;
        case 'errore': this.tono(196, t, 0.3, 'sawtooth', 0.08); break;
        case 'tocco': this.tono(520, t, 0.05, 'sine', 0.08); break;
        case 'squillo': for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { this.tono(j % 2 ? 1180 : 960, t + i * 0.5 + j * 0.045, 0.05, 'sine', 0.13); } break;   // driiin driiin
        case 'atlParte': for (let i = 0; i < 5; i++) this.tono(1560, t + i * 0.16, 0.08, 'square', 0.05); break;            // pi-pi-pi-pi-pi
        case 'atlArriva': for (let i = 0; i < 6; i++) this.tono(1560, t + i * 0.13, 0.07, 'square', 0.05); this.tono(1040, t + 0.85, 0.22, 'square', 0.06); break;   // pipipipipipi-pà
        case 'atlLibera': this.tono(1040, t, 0.25, 'square', 0.06); break;
      }
    } catch (e) { }
  }
};
const Vibra = {
  last: {},
  go(key, pat) {
    if (!prefs.vibra || !navigator.vibrate) return;
    const n = performance.now();
    if (this.last[key] && n - this.last[key] < 20000) return;
    this.last[key] = n;
    try { navigator.vibrate(pat); } catch (e) { }
  }
};

/* ===== Fumetti accorpati (anti-spam) ===== */
const FB = {
  pend: {}, bolle: [], log: [],
  add(key, n, fmt, loc, opt) {
    opt = opt || {};
    let p = this.pend[key];
    if (!p) p = this.pend[key] = { n: 0, fmt, loc, opt };
    p.n += n; p.loc = loc;
    clearTimeout(p.t);
    p.t = setTimeout(() => this.flush(key), opt.attesa || 2200);
  },
  flush(key) {
    const p = this.pend[key]; if (!p) return;
    delete this.pend[key];
    this.say(p.fmt(p.n), p.loc, p.opt);
    if (p.opt.suono) Suono.play(p.opt.suono);
  },
  flushAll() { Object.keys(this.pend).forEach(k => { clearTimeout(this.pend[k].t); this.flush(k); }); },
  say(text, loc, opt) {
    opt = opt || {};
    this.log.push({ ora: G ? fmtOra(G.min) : '', text });
    const b = { text, loc: loc || null, urg: !!opt.urg, nato: performance.now(), dur: opt.urg ? 2800 : 1900, el: null };
    this.bolle.push(b);
    while (this.bolle.length > 2) {
      let i = this.bolle.findIndex(x => !x.urg); if (i < 0) i = 0;
      const v = this.bolle.splice(i, 1)[0]; if (v.el) v.el.remove();
    }
  },
  reset() { Object.keys(this.pend).forEach(k => clearTimeout(this.pend[k].t)); this.pend = {}; this.bolle.forEach(b => b.el && b.el.remove()); this.bolle = []; this.log = []; }
};

/* ===== Mappa del reparto (coordinate logiche 360 x 560) ===== */
const W = 360, H = 560;
const LOOP = [[180, 460], [72, 460], [72, 112], [288, 112], [288, 460], [180, 460]];
const SEG = []; let LOOPLEN = 0;
for (let i = 0; i < LOOP.length - 1; i++) {
  const a = LOOP[i], b = LOOP[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  SEG.push({ a, b, s0: LOOPLEN, l }); LOOPLEN += l;
}
function norm(s) { return ((s % LOOPLEN) + LOOPLEN) % LOOPLEN; }
function ptAt(s) {
  s = norm(s);
  for (const g of SEG) if (s <= g.s0 + g.l) { const t = (s - g.s0) / g.l; return [g.a[0] + (g.b[0] - g.a[0]) * t, g.a[1] + (g.b[1] - g.a[1]) * t]; }
  return LOOP[0].slice();
}
function proietta(p) {
  let best = null;
  for (const g of SEG) {
    const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1];
    let t = ((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / (g.l * g.l); t = Math.max(0, Math.min(1, t));
    const q = [g.a[0] + dx * t, g.a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || d < best.d) best = { d, s: g.s0 + t * g.l };
  }
  return best.s;
}

const LOC = {}, CAMERE = [];
function addLoc(id, o) { LOC[id] = Object.assign({ id }, o); return LOC[id]; }
function addCam(b1, o) { o.nome = 'Camera ' + b1 + '-' + (b1 + 1); o.corto = b1 + '-' + (b1 + 1); o.letti = [b1, b1 + 1]; o.camera = true; CAMERE.push(addLoc('c' + b1, o)); }
for (let k = 1; k <= 6; k++) { const y = 430 - (k - 0.5) * 50; addCam(2 * k - 1, { rect: [8, y - 23, 42, 46], s: 108 + (460 - y), door: [54, y], lato: 'G' }); }
for (let j = 0; j < 12; j++) { const x = 64 + (j + 0.5) * (232 / 12), b1 = 13 + 2 * j; addCam(b1, { rect: [x - 9, 34, 18, 58], s: 456 + (x - 72), door: [x, 98], lato: b1 <= 25 ? 'G' : 'P' }); }
for (let m = 0; m < 6; m++) { const y = 155 + m * 50; addCam(37 + 2 * m, { rect: [310, y - 23, 42, 46], s: 672 + (y - 112), door: [306, y], lato: 'P' }); }
CAMERE.sort((a, b) => a.letti[0] - b.letti[0]);
addLoc('angG', { nome: 'Angolare gastro', corto: 'Ang. gastro', rect: [86, 124, 54, 38], s: 498, door: [114, 128] });
addLoc('tis', { nome: 'Tisaneria', corto: 'Tisaneria', rect: [146, 124, 68, 38], s: 564, door: [180, 128] });
addLoc('angP', { nome: 'Angolare pneumo', corto: 'Ang. pneumo', rect: [220, 124, 54, 38], s: 630, door: [246, 128] });
addLoc('bian', { nome: 'Magazzino biancheria e pannolini', corto: 'Biancheria', rect: [6, 440, 52, 50], s: 108, door: [62, 472] });    // a sinistra della lobby, con i pannolini
addLoc('mono', { nome: 'Magazzino monouso', corto: 'Monouso', rect: [302, 440, 52, 50], s: 1020, door: [298, 472] });   // a destra della lobby
addLoc('atrio', { nome: 'Atrio e ascensori', corto: 'Atrio', rect: [124, 470, 112, 46], s: 0, door: [208, 488] });
addLoc('atl', { nome: 'ATL', corto: 'ATL', rect: [116, 524, 58, 30], s: 0, door: [146, 522] });
addLoc('pc', { nome: 'Computer', corto: 'Computer', rect: [186, 524, 58, 30], s: 0, door: [214, 522] });
const SERVIZI = ['atrio', 'mono', 'bian', 'tis', 'angG', 'angP', 'pc', 'atl'];
// moduli: un'infermiera (prelievi, LAB, MICRO) e un'OSS (monouso, biancheria) per modulo. A e B gastro, C e D pneumo
const MOD_COL = { A: '#3fc1d6', B: '#6fa8ff', C: '#c39bff', D: '#ff92bd' };
function modDelTask(t) {
  if (t.mod) return t.mod; if (t.letto) return modulo(t.letto);
  if (t.targets && t.targets.size === 1) { const L = LOC[[...t.targets][0]]; if (L && L.camera) return modulo(L.letti[0]); }
  const L = LOC[t.dove]; return L && L.camera ? modulo(L.letti[0]) : null;
}
function modulo(letto) { return letto <= 12 ? 'A' : letto <= 26 ? 'B' : letto <= 36 ? 'C' : 'D'; }
function cameraDelLetto(n) { return CAMERE.find(c => c.letti.includes(n)); }

function costruisciPercorso(inizio, sInizio, versoId) {
  const b = LOC[versoId], pts = inizio.slice();
  let d = norm(b.s - sInizio); const avanti = d <= LOOPLEN / 2, dist = avanti ? d : LOOPLEN - d;
  const vs = [];
  for (let i = 0; i < SEG.length; i++) {
    const dd = avanti ? norm(SEG[i].s0 - sInizio) : norm(sInizio - SEG[i].s0);
    if (dd > 0.5 && dd < dist - 0.5) vs.push([dd, LOOP[i]]);
  }
  vs.sort((x, y) => x[0] - y[0]); vs.forEach(v => pts.push(v[1]));
  pts.push(ptAt(b.s)); pts.push(b.door);
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (l < 0.01) continue; segs.push({ a: pts[i], b: pts[i + 1], l, s0: L }); L += l; }
  return { segs, L, prog: 0, to: versoId };
}
function puntoSu(path, d) {
  for (const g of path.segs) if (d <= g.s0 + g.l) { const t = (d - g.s0) / g.l; return { p: [g.a[0] + (g.b[0] - g.a[0]) * t, g.a[1] + (g.b[1] - g.a[1]) * t], g }; }
  const g = path.segs[path.segs.length - 1]; return { p: g ? g.b.slice() : [0, 0], g };
}

/* ===== Stato di gioco ===== */
let G = null;
const RATE = 360 / 300;
const M_PER_U = 0.35;            // metri reali per unità di mappa (mattino pieno ben fatto con 48 pazienti ≈ 10-11 km)
function km() { return G.dist * M_PER_U / 1000 + (G.kmExtra || 0); }
function fmtKm(k) { return k.toFixed(1).replace('.', ',') + ' km'; }          // minuti di gioco al secondo (turno base 5 minuti)
const VEL = { passo: 420, carrello: 270, corsa: 560 }; // unità mappa per minuto di gioco

// Camere occupate: al livello 1 solo 10 (20 pazienti) per imparare il gioco
const CAMERE_LIV = { 1: 10, 2: 18, 3: 20, 4: 24, 5: 24 };   // camere occupate per livello
function occupata(id) { return !G || !G.occ || G.occ.includes(id); }
function camereOcc() { return CAMERE.filter(c => occupata(c.id)); }
function lettiOcc() { return camereOcc().flatMap(c => c.letti); }
function nOcc() { return camereOcc().length; }
function nuovaPartita(liv) {
  FB.reset(); liv = liv || 1;
  const altri = Object.keys(PG).filter(k => k !== prefs.pg);
  G = {
    min: 0, seq: 0, dist: 0, punti: 0, simpatia: 0, errori: 0, ritardi: 0, riserva: 0, bonusTot: 0,
    pausa: false, finito: false, busy: 0, dopo: null,
    p: { loc: 'atrio', pos: LOC.atrio.door.slice(), path: null, dir: 'dx', flash: 0, flashPose: null },
    inv: { carrello: null, biancheria: 0, monouso: 0, pacchi: [], merce: null, provetta: null, vassoio: null, farmaco: null },
    liv, tasks: [], eventi: liv === 5 ? livello5() : liv === 4 ? livello4() : liv === 3 ? livello3() : liv === 2 ? livello2() : livello1(), gentile: [], npc: null, viaggio: null,
    altri, cena: null, foglioAperto: false, pcAperto: false, chiamate: [],
    badge: { prelieviOk: 0, prelieviTot: 0 }
  };
  if (liv >= 3) { G.inizio = 7 * 60 + 45; G.mattino = true; }   // mattino 7:45–13:45
  G.occ = mescola(CAMERE.map(c => c.id)).slice(0, CAMERE_LIV[liv] || 24);
}

// Colleghi a turno: una volta l'uno, una volta l'altro
// la caposala: dà la richiesta dei farmaci speciali e riceve farmaci speciali e farmaci della farmacia
function dovCaposala() {
  if (!G || G.viaggio) return null;
  if (G.ariGiro) return { pos: G.ariGiro.pos, pose: 'spinge_carrello' };   // indica il carrello
  const st = taskAperti('rep').find(t => t.poi === 'Farmaci speciali' && (t.fase === 0 || t.fase === 2));
  if (st) return { loc: st.fase === 0 ? st.da : st.a, pose: st.fase === 0 ? 'cartellina' : 'tende' };
  const doc = taskAperti('rep').find(t => t.chiama === 'arianna' && t.fase === 0);
  if (doc) return { loc: doc.da, pose: 'cartellina' };
  const fa = taskAperti('rep').find(t => t.verso === 'ritira' && t.cosa === 'Farmaco' && t.fase === 2);
  if (fa) return { loc: fa.a, pose: 'tende' };
  return null;
}
function prossimoCollega() {
  if (G.collega === undefined) G.collega = Math.floor(Math.random() * G.altri.length); else G.collega = (G.collega + 1) % G.altri.length;
  return G.altri[G.collega];
}
function nuovoTask(o) {
  const t = Object.assign({ id: ++G.seq, stato: 'attivo', start: G.min }, o);
  G.tasks.push(t);
  if (o.urg) { Suono.play('urgenza'); Vibra.go(o.tipo + t.id, [200, 100, 200]); FB.say(o.avviso || o.titolo, o.dove, { urg: true }); }
  else if (o.avviso) { Suono.play('tocco'); FB.say(o.avviso, o.dove); }
  segnaUI();
  return t;
}
function taskAperti(tipo) { return G.tasks.filter(t => (t.stato === 'attivo' || t.stato === 'ritardo') && (!tipo || t.tipo === tipo)); }
function chiudiTask(t, bonus) {
  if (t.stato !== 'attivo' && t.stato !== 'ritardo') return false;
  const inTempo = t.stato === 'attivo';
  t.stato = 'fatto'; t.fine = G.min;
  G.punti += inTempo ? 100 : 40;
  if (inTempo && bonus) { G.riserva += bonus; G.bonusTot += bonus; FB.say('Bonus tempo +' + bonus + ' s', null); }
  segnaUI();
  return inTempo;
}
function errore(testo, loc) { (G.errTesti = G.errTesti || []).push(testo); G.errori++; G.punti -= 50; Suono.play('errore'); FB.say(testo, loc, { urg: true }); }

/* ===== Livello 1: Turno pomeridiano 14:30–20:30 ===== */
// Eventi del turno come dati (così il turno si può salvare e riprendere)
const EV = {
  lenzuola: () => { const tutte = camereOcc().map(c => c.id), n = tutte.length; nuovoTask({ tipo: 'lenz', titolo: 'Giro biancheria', dove: 'bian', targets: new Set(tutte), tot: n, scad: 110, bonus: 15, avviso: 'Giro biancheria: tutte le camere' }); },
  carrelliBianc: () => nuovoTask({ tipo: 'merce', titolo: 'Carrelli biancheria', dove: 'atrio', carrelli: [{ n: 'Carrello biancheria', to: 'bian' }, { n: 'Carrello materassi', to: 'bian' }], fatti: 0, scad: 120, avviso: '2 carrelli biancheria in atrio' }),
  farmOMag: () => Math.random() < 0.5 ? arrivaFarmacia() : nuovoTask({ tipo: 'merce', titolo: 'Carrello magazzino', dove: 'atrio', carrelli: [{ n: 'Carrello magazzino', to: 'mono' }], fatti: 0, scad: 150, avviso: 'Carrello magazzino in atrio' }),
  parte: () => { const l = rnd(lettiOcc()); nuovoTask({ tipo: 'parte', titolo: 'Vassoio da parte', dove: 'tis', letto: l, scad: G.min + 35, avviso: 'Letto ' + l + ' rientrato dalla visita' }); },
  prelievo: a => prelievo(a[0], a[1], a[2]),
  merenda: () => nuovoTask({ tipo: 'te', titolo: 'Merenda: tè, caffè, camomilla', dove: 'tis', servite: new Set(), scad: 125, avviso: 'Ore 16:00: merenda' }),
  caffe: () => { G.gentile.push({ tipo: 'caffe', loc: 'tis', fino: 180, fatto: false }); },
  biancExtra: () => { const c = rnd(camereOcc()); nuovoTask({ tipo: 'lenz', titolo: 'Biancheria extra', dove: 'bian', targets: new Set([c.id]), tot: 1, scad: G.min + 35, mod: modulo(c.letti[0]), avviso: 'OSS ' + modulo(c.letti[0]) + ' ti chiede: biancheria in ' + c.corto }); },
  arianna: () => { const [rep, piano] = rnd([['Torre 2', 'Piano 1'], ['Cardiologia', 'Piano 2'], ['Direzione sanitaria', 'Piano 0'], ['Radiologia', 'Piano -1']]);
    nuovoTask({ tipo: 'rep', verso: 'porta', cosa: 'Documenti', rep, piano, da: 'angG', chiama: 'arianna', titolo: 'Documenti caposala', dove: 'angG', fase: 0, scad: G.min + 45, avviso: 'Caposala: documenti urgenti per ' + rep, urg: true }); },
  cardiologia: () => nuovoTask({ tipo: 'rep', verso: 'porta', cosa: 'Farmaco', rep: 'Cardiologia', piano: 'Piano 2', titolo: 'Farmaco in Cardiologia', dove: 'angG', fase: 0, scad: 225, avviso: 'Farmaco da portare in Cardiologia' }),
  // pomeriggio: si va a ritirare la cartella al CAD (centro diabetici) e la si porta all'angolare
  cad: () => { const l = rnd(lettiOcc()), ang = cameraDelLetto(l).lato === 'P' ? 'angP' : 'angG'; nuovoTask({ tipo: 'rep', verso: 'ritira', cosa: 'Cartella', rep: 'CAD', piano: 'Centro diabetici', letto: l, a: ang, titolo: 'Cartella dal CAD', dove: 'atrio', fase: 0, scad: 130, avviso: 'Cartella letto ' + l + ' pronta al CAD' }); },
  ritiroFarmaco: () => nuovoTask({ tipo: 'rep', verso: 'ritira', cosa: 'Farmaco', rep: 'Medicina Interna', piano: 'Piano 5', a: rnd(['angG', 'angP']), titolo: 'Farmaco da Medicina Interna', dove: 'atrio', fase: 0, scad: 245, avviso: 'Farmaco da ritirare in Medicina Interna' }),
  monoExtra: () => { const c = rnd(camereOcc()); nuovoTask({ tipo: 'mono', titolo: 'Monouso extra', dove: 'mono', targets: new Set([c.id]), tot: 1, scad: G.min + 35, mod: modulo(c.letti[0]), avviso: 'OSS ' + modulo(c.letti[0]) + ' ti chiede: monouso in ' + c.corto }); },
  cena: () => avviaCena(),
  sparecchio: () => nuovoTask({ tipo: 'spar', titolo: 'Tè e sparecchio', dove: 'atrio', ritirate: new Set(), scad: 360, avviso: 'Ore 20:00: tè e sparecchio' }),
  rientroVisita: letto => nuovoTask({ tipo: 'parte', titolo: 'Vassoio da parte', dove: 'tis', letto, scad: G.min + 25, avviso: 'Letto ' + letto + ' rientrato dalla visita' }),
  vassoioExtra: letto => {
    G.npc = { who: prossimoCollega(), pose: 'vassoi', fino: 9999 };
    nuovoTask({ tipo: 'extra', titolo: 'Vassoio extra', dove: 'atrio', letto, scad: 315, avviso: PG[G.npc.who] + ' porta il vassoio extra' });
    Suono.play('ascensore');
  }
};
const giornoPari = () => new Date().getDate() % 2 === 0;
Object.assign(EV, {
  colazione: () => { nuovoTask({ tipo: 'te', cosa: 'colazione', titolo: 'Colazione', dove: 'tis', servite: new Set(), scad: 60, avviso: 'Colazione: oggi si parte da ' + (giornoPari() ? 'pneumo (letto 48)' : 'gastro (letto 1)') }); G.gentile.push({ tipo: 'latte', loc: 'tis', fino: 60, fatto: false }); },
  carrelloMattino: () => nuovoTask({ tipo: 'merce', titolo: 'Carrello magazzino', dove: 'atrio', carrelli: [{ n: 'Carrello magazzino', to: 'mono' }], fatti: 0, scad: 130, avviso: 'Carrello magazzino in atrio' }),
  giroMono: () => { const tutte = camereOcc().map(c => c.id), n = tutte.length; nuovoTask({ tipo: 'mono', titolo: 'Giro monouso e pappagalli', dove: 'mono', targets: new Set(tutte), tot: n, scad: 165, bonus: 15, avviso: 'Giro monouso e pappagalli: tutte le camere' }); },
  caffeMattino: () => { G.gentile.push({ tipo: 'caffe', loc: 'tis', fino: 150, fatto: false }); },
  diete: () => nuovoTask({ tipo: 'diete', titolo: 'Diete', dove: 'pc', fase: 0, scad: 165, avviso: 'Ore 10:00: stampa le diete' }),
  cadPorta: () => { const l = rnd(lettiOcc()), da = cameraDelLetto(l).lato === 'P' ? 'angP' : 'angG'; nuovoTask({ tipo: 'rep', verso: 'porta', cosa: 'Cartella', rep: 'CAD', piano: 'Centro diabetici', da, letto: l, titolo: 'Cartella al CAD', dove: da, fase: 0, scad: 175, avviso: 'Cartella letto ' + l + ' da portare al CAD' }); },
  posta: () => nuovoTask({ tipo: 'rep', verso: 'ritira', cosa: 'Posta', rep: 'Posta', piano: 'Piano 4', durata: 5, a: 'atrio', titolo: 'Posta', dove: 'atrio', fase: 0, scad: 235, avviso: 'Ore 11:00: posta al 4° piano' }),
  cartelle4: () => { const da = rnd(['angG', 'angP']); nuovoTask({ tipo: 'rep', verso: 'porta', cosa: 'Cartella', rep: 'Cartelle', piano: 'Piano 4', durata: 5, da, titolo: 'Cartelle al 4° piano', dove: da, fase: 0, scad: 170, avviso: 'Cartelle da portare al 4° piano' }); },
  farmDimissioni: () => nuovoTask({ tipo: 'rep', verso: 'ritira', cosa: 'Farmaco', rep: 'Farmacia', piano: 'Dimissioni', durata: 6, a: rnd(['angG', 'angP']), titolo: 'Farmacia dimissioni', dove: 'atrio', fase: 0, scad: 215, avviso: 'Farmaci per una dimissione da ritirare' }),
  centroStampa: () => nuovoTask({ tipo: 'rep', verso: 'scambio', cosa: 'Apparecchiatura', rep: 'Centro stampa', piano: 'Ritiro GS', durata: 14, da: 'angP', a: 'angG', titolo: 'Centro stampa', dove: 'angP', fase: 0, scad: 290, avviso: 'Centro stampa: porta l\'apparecchiatura, ritira i GS' }),
  stupefacenti: () => nuovoTask({ tipo: 'rep', verso: 'scambio', cosa: 'Richiesta', poi: 'Farmaci speciali', rep: 'Farmacia interna', piano: 'Farmaci speciali', durata: 14, da: 'angG', a: 'angG', titolo: 'Farmaci speciali', dove: 'angG', fase: 0, scad: G.min + 75, avviso: 'Richiesta farmaci speciali in angolare' }),
  acqua: () => nuovoTask({ tipo: 'rep', verso: 'ritira', cosa: 'Acqua', rep: 'Cucina', piano: '32 bottiglie', durata: 16, a: 'tis', titolo: 'Acqua dalla cucina', dove: 'atrio', fase: 0, scad: G.min + 70, avviso: 'Acqua finita: 32 bottiglie da ritirare in cucina' }),
  pranzo: () => avviaCena(),
  atlArriva: () => { const [cosa, urg] = rnd([['Farmaci urgenti dalla farmacia', true], ['Farmaci urgenti dalla farmacia', true], ['Documenti di un paziente trasferito', false]]); nuovoTask({ tipo: 'atl', titolo: 'ATL in arrivo', cosa, a: rnd(['angG', 'angP']), dove: 'atl', fase: 0, scad: G.min + (urg ? 12 : 20), urg, avviso: 'ATL in arrivo: ' + cosa }); },
  ritiroVassoi: () => nuovoTask({ tipo: 'spar', titolo: 'Ritiro vassoi', dove: 'atrio', ritirate: new Set(), scad: 360, avviso: 'Ore 13:15: ritiro vassoi' })
});
// Turno del mattino 7:45–13:45 (minuti dall'inizio)
function livello3(extra) {
  const ev = [[0, 'colazione'], [5, 'carrelloMattino'], [45, 'prelievo', ['angG', 'LAB']], [65, 'giroMono'], [100, 'cadPorta'], [120, 'caffeMattino'],
    [135, 'diete'], [165, 'prelievo', ['angP', 'Anatomia patologica']], [180, 'atlArriva'], [195, 'posta'], [215, 'biancExtra'], [240, 'parte'], [262, 'pranzo'], [330, 'ritiroVassoi']].concat(extra || []);
  return ev.sort((a, b) => a[0] - b[0]).map(([t, nome, arg]) => ({ t, nome, arg }));
}
function livello4() { return livello3([[80, 'atlArriva'], [90, 'cartelle4'], [150, 'farmDimissioni'], [205, 'arianna'], [225, 'centroStampa']]); }
function livello5() { return livello3([[80, 'atlArriva'], [90, 'cartelle4'], [110, 'stupefacenti'], [150, 'farmDimissioni'], [170, 'acqua'], [205, 'arianna'], [225, 'centroStampa']]); }
function livello2() {
  return [[0, 'lenzuola'], [10, 'carrelliBianc'], [25, 'cad'], [40, 'farmOMag'], [60, 'parte'], [75, 'prelievo', ['angP', 'MICRO']], [90, 'merenda'], [120, 'caffe'],
    [140, 'biancExtra'], [160, 'ritiroFarmaco'], [180, 'cardiologia'], [205, 'monoExtra'], [215, 'atlArriva'], [230, 'prelievo', ['angG', 'LAB']], [262, 'cena'], [330, 'sparecchio']]
    .map(([t, nome, arg]) => ({ t, nome, arg }));
}
function livello1() {
  return [[0, 'lenzuola'], [10, 'carrelliBianc'], [30, 'farmOMag'], [60, 'parte'], [75, 'prelievo', ['angP', 'MICRO']], [90, 'merenda'], [120, 'caffe'],
    [140, 'biancExtra'], [160, 'atlArriva'], [180, 'cardiologia'], [200, 'monoExtra'], [230, 'prelievo', ['angG', 'LAB']], [262, 'cena'], [330, 'sparecchio']]
    .map(([t, nome, arg]) => ({ t, nome, arg }));
}
function arrivaFarmacia() {
  const lati = mescola(['G', 'P', rnd(['G', 'P']), rnd(['G', 'P']), rnd(['G', 'P']), rnd(['G', 'P'])]);
  nuovoTask({ tipo: 'farm', titolo: 'Farmacia in atrio', dove: 'atrio', voci: lati.map((l, i) => ({ n: i + 1, lato: l, scelta: null })), diviso: false, scad: 150, avviso: 'Arrivata la farmacia: da dividere' });
}
function prelievo(da, dest, mod) {
  G.badge.prelieviTot++; mod = mod || rnd(da === 'angP' ? ['C', 'D'] : ['A', 'B']);
  nuovoTask({ tipo: 'prel', titolo: 'Prelievo modulo ' + mod, dove: da, dest, mod, fase: 0, scad: G.min + 15, bonus: 20, urg: true, avviso: 'Infermiera ' + mod + ': prelievo modulo ' + mod });
}
function avviaCena() {
  taskAperti('te').forEach(t => {
    const mancano = nOcc() - t.servite.size; t.stato = 'chiuso'; G.punti -= mancano * 5;
    if (G.inv.carrello === 'te') G.inv.carrello = null;
    if (G.parcheggio && G.parcheggio.c === 'te') G.parcheggio = null;
    FB.say((t.cosa === 'colazione' ? 'Colazione chiusa' : 'Merenda chiusa') + (mancano ? ': ' + plur(mancano, 'camera', 'camere') + ' senza' : ''), 'tis');
  });
  const occL = lettiOcc(), letti = mescola(occL.slice());
  // foglio variazioni: ogni giorno diverso. Digiuno e dimesso: si scarta. Trasferito: cambia (il vassoio va al reparto nuovo). In visita: da parte.
  // Cambio dieta: il vassoio sul carrello è sbagliato, si cambia con quello nuovo. Nuovo ingresso: vassoio extra.
  // Trasferito: «Cambia», il vassoio cambia reparto (va al reparto nuovo, qui nessun vassoio sostitutivo)
  const tipi = mescola([['Digiuno', 'scarta'], ['Dimesso', 'scarta'], ['Trasferito in ' + rnd(['Cardiologia', 'Medicina Interna', 'Nefrologia']), 'cambia'], ['In visita', 'parte'], ['Cambio dieta: ' + rnd(['semiliquida', 'senza glutine', 'iposodica', 'leggera']), 'cambia']]).slice(0, 4);
  tipi.unshift(['Digiuno', 'scarta']); tipi.push(['Nuovo ingresso', 'extra']);
  const righe = tipi.map(([tipo, giusta], i) => ({ letto: letti[i], tipo, giusta })).sort((a, b) => a.letto - b.letto);
  const nuovo = righe.find(x => x.giusta === 'extra').letto;
  const sulCarrello = new Set(occL.filter(i => i !== nuovo));
  const daServire = new Set(occL.filter(i => !righe.some(x => x.letto === i && (x.giusta === 'scarta' || x.giusta === 'parte' || /^Trasferito/.test(x.tipo)))));   // chi è in visita lo servi quando rientra
  G.cena = { righe, sulCarrello, daServire, serviti: new Set(), errati: 0, preso: false, finito: false, nuovo };
  nuovoTask({ tipo: 'cena', titolo: G.mattino ? 'Pranzo' : 'Cena', dove: 'atrio', scad: 315, avviso: 'Foglio variazioni ' + (G.mattino ? 'pranzo' : 'cena') + ' pronto' });
}

/* ===== Azioni ===== */
function qui() { return G.p.path ? null : G.p.loc; }
function azioniDisponibili() {
  if (G.busy > 0 || G.viaggio || G.finito) return [];
  const id = qui();
  // La caposala ha visto il carrello in corridoio: si va a riprenderlo con un tocco
  const ari = G.ariGiro && G.parcheggio && G.parcheggio.loc !== id ? [{ l: 'Riprendo subito il carrello', f: () => { const L = G.parcheggio.loc; G.ariGiro = null; vaiA(L); } }] : [];
  if (!id) return ari;
  const A0 = azioniTutte(id);
  if (inPasto()) return ari.concat(A0.filter(a => !/^(Vai in|Porta in|Ritira la posta|Invia provetta|Libera l)/.test(a.l)));
  return ari.concat(A0.filter(a => !a.nascondi));
}
function azioniTutte(id) {
  const A = [], inv = G.inv;
  const lenzServe = taskAperti('lenz').reduce((s, t) => s + t.targets.size, 0) - inv.biancheria;
  const monoServe = taskAperti('mono').reduce((s, t) => s + t.targets.size, 0) - inv.monouso;
  if (id === 'bian' && lenzServe > 0) A.push({ l: 'Prendi biancheria (' + lenzServe + ')', f: () => { inv.biancheria += lenzServe; Suono.play('presa'); FB.say('Presi ' + plur(lenzServe, 'cambio letto', 'cambi letto'), 'bian'); } });
  if (id === 'mono' && monoServe > 0) A.push({ l: 'Prendi monouso (' + monoServe + ')', f: () => { inv.monouso += monoServe; Suono.play('presa'); FB.say('Presi ' + plur(monoServe, 'kit monouso', 'kit monouso'), 'mono'); } });
  taskAperti('merce').forEach(t => {
    if (id === 'atrio' && !inv.carrello && t.fatti < t.carrelli.length) { const c = t.carrelli[t.fatti]; A.push({ l: 'Prendi ' + c.n.toLowerCase(), f: () => { inv.carrello = 'merce'; inv.merce = { t, c, vuoto: false }; t.dove = c.to; Suono.play('presa'); FB.say('Portalo in ' + LOC[c.to].nome.toLowerCase(), c.to); } }); }
  });
  // carrello merenda/colazione o vassoi: lo lasci in corridoio dove sei e lo riprendi dopo
  if ((inv.carrello === 'te' || inv.carrello === 'spar') && !G.parcheggio) A.push({ l: 'Lascia qui il carrello', alt: true, f: () => {
    G.parcheggio = { c: inv.carrello, loc: id, pos: G.p.pos.slice(), dal: G.min }; inv.carrello = null; Suono.play('presa');
    FB.say('Carrello lasciato davanti a ' + LOC[id].nome.toLowerCase(), id);
  } });
  if (G.parcheggio && G.parcheggio.loc === id && !inv.carrello) A.push({ l: 'Riprendi il carrello', f: () => { inv.carrello = G.parcheggio.c; G.parcheggio = null; Suono.play('presa'); } });
  if (id === 'atrio' && inv.carrello === 'merce' && inv.merce && !inv.merce.vuoto) A.push({ l: 'Rimetti il carrello in atrio', alt: true, f: () => { inv.carrello = null; inv.merce.t.dove = 'atrio'; inv.merce = null; Suono.play('presa'); FB.say('Carrello rimesso in atrio', 'atrio'); } });
  taskAperti('farm').forEach(t => { if (id === 'atrio' && !t.diviso) A.push({ l: t.posta ? 'Dividi la posta' : 'Dividi farmaci', f: () => apriDividi(t) }); });
  taskAperti('parte').forEach(t => { if (id === 'tis' && !inv.vassoio) A.push({ l: 'Prendi vassoio letto ' + t.letto, f: () => { inv.vassoio = { letto: t.letto, task: t, extra: !!t.cena }; Suono.play('presa'); } }); });
  taskAperti('prel').forEach(t => {
    if (t.fase === 0 && id === t.dove && !inv.provetta) A.push({ l: 'Ritira provetta', f: () => { inv.provetta = t; t.fase = 1; t.dove = 'pc'; Suono.play('presa'); FB.say('Destinazione: ' + t.dest, null); } });
    if (t.fase === 1 && id === 'pc') A.push({ l: 'Prenota destinazione', f: () => apriPc(t) });
    if (t.fase === 2 && id === 'atl') A.push({ l: 'Invia provetta', f: () => {
      inv.provetta = null; const ok = chiudiTask(t, t.bonus); if (ok) G.badge.prelieviOk++;
      Suono.play('atlParte'); FB.say('Prelievo spedito: ' + t.dest, 'atl');
    } });
  });
  taskAperti('atl').forEach(t => {
    if (t.fase === 0 && id === 'atl') A.push({ l: 'Libera l\'ATL', f: () => {
      t.fase = 1; t.dove = t.a; Suono.play('atlLibera');
      inv.pacchi = inv.pacchi.concat([{ k: 'atl', n: t.cosa, a: t.a, t }]);
      FB.say((t.cosa.startsWith('Farmaci') ? 'Farmaci urgenti: portali' : 'Documenti: portali') + ' in ' + LOC[t.a].nome.toLowerCase(), t.a);
    } });
  });
  taskAperti('te').forEach(t => {
    if (id === 'tis' && !inv.carrello && !G.parcheggio && t.servite.size < nOcc()) A.push({ l: 'Prendi carrello ' + (t.cosa || 'merenda'), f: () => { inv.carrello = 'te'; Suono.play('presa'); } });
  });
  taskAperti('rep').forEach(t => {
    if (t.verso === 'scambio' && t.fase === 2) {
      if (id === t.a) A.push({ l: t.poi ? 'Consegna alla caposala' : 'Lascia i moduli GS', f: () => { inv.farmaco = null; chiudiTask(t, 0); Suono.play('consegna'); FB.say(t.poi ? 'Caposala: farmaci speciali ricevuti, grazie!' : 'Moduli GS in ' + LOC[t.a].nome.toLowerCase(), t.a); } });
      return;
    }
    if (t.verso === 'ritira') {
      if (t.fase === 0 && id === 'atrio') A.push({ l: t.cosa === 'Posta' ? 'Ritira la posta al 4° piano' : 'Vai in ' + t.rep, f: () => partiViaggio(t) });
      if (t.fase === 2 && id === t.a) A.push({ l: t.cosa === 'Acqua' ? 'Sistema le 32 bottiglie' : t.cosa === 'Farmaco' ? 'Consegna i farmaci alla caposala' : 'Lascia ' + t.cosa.toLowerCase(), f: () => { inv.farmaco = null; chiudiTask(t, 0); Suono.play('consegna'); FB.say(t.cosa + ' lasciat' + (/^(Cartella|Acqua)$/.test(t.cosa) ? 'a' : 'o') + ' in ' + LOC[t.a].nome.toLowerCase(), t.a); } });
      return;
    }
    if (t.fase === 0 && id === (t.da || 'angG')) A.push({ l: t.poi === 'Farmaci speciali' ? 'Prendi la richiesta dalla caposala' : t.chiama === 'arianna' ? 'Prendi i documenti dalla caposala' : 'Prendi ' + (t.cosa || 'Farmaco').toLowerCase(), f: () => { t.fase = 1; t.dove = 'atrio'; inv.farmaco = t; Suono.play('presa'); FB.say('Ora all\'ascensore', 'atrio'); } });
    if (t.fase === 1 && id === 'atrio') A.push({ l: 'Porta in ' + (t.rep || 'Cardiologia'), f: () => partiViaggio(t) });
  });
  if (G.cena) {
    const c = G.cena, tc = taskAperti('cena')[0];
    if (tc && id === 'atrio' && !c.preso && !inv.carrello && G.min >= 270) A.push({ l: 'Prendi carrello ' + (G.mattino ? 'pranzo' : 'cena'), f: () => { c.preso = true; inv.carrello = 'cena'; Suono.play('presa'); apriFoglio(); } });
    if (tc && (id === 'atrio' || inv.carrello === 'cena')) A.push({ l: 'Foglio variazioni', alt: true, f: apriFoglio });
    taskAperti('extra').forEach(t => { if (id === 'atrio' && t.dove === 'atrio' && !inv.vassoio) A.push({ l: 'Ritira vassoio letto ' + t.letto, f: () => {
      inv.vassoio = { letto: t.letto, task: t, extra: true }; t.dove = cameraDelLetto(t.letto).id; Suono.play('presa');
      const altri = taskAperti('extra').some(x => x !== t && x.dove === 'atrio');
      if (G.npc) { FB.say('Grazie ' + PG[G.npc.who] + '!', 'atrio'); if (!altri) { G.npc.fino = G.min + 3; G.npc.pose = 'saluta'; } }
    } }); });
  }
  taskAperti('diete').forEach(t => {
    if (t.fase === 0 && id === 'pc') A.push({ l: 'Stampa le diete', f: () => {
      t.fase = 1; t.dove = 'angG'; G.busy += 1.5; Suono.play('dieta');
      inv.pacchi = inv.pacchi.concat(['A', 'B', 'C', 'D'].map(m => ({ k: 'diete' + m, n: 'Diete modulo ' + m, m, a: m < 'C' ? 'angG' : 'angP', t })));
      FB.say('Stampate: verifica con le infermiere', 'pc');
    } });
  });
  taskAperti('spar').forEach(t => {
    if (id === 'atrio' && !inv.carrello && t.ritirate.size < nOcc()) A.push({ l: G.mattino ? 'Prendi carrello vassoi' : 'Prendi carrello sparecchio', nascondi: !!G.parcheggio, f: () => { inv.carrello = 'spar'; Suono.play('presa'); } });
  });
  G.gentile.forEach(g => {
    if (!g.fatto && G.min <= g.fino && id === g.loc) { const latte = g.tipo === 'latte'; A.push({ l: latte ? 'Lascia latte caldo in tisaneria' : 'Prepara caffè per gli infermieri', alt: true, f: () => { g.fatto = true; G.simpatia++; G.punti += 30; Suono.play('dieta'); FB.say(latte ? 'Latte caldo lasciato in tisaneria' : 'Caffè lasciato in tisaneria', 'tis'); } }); }
  });
  return A.slice(0, 3);
}

function cosaManca(id) {
  const loc = LOC[id], inv = G.inv;
  const altro = inv.carrello ? 'Hai in mano un altro carrello: lascialo qui e ' : '';
  for (const t of taskAperti('lenz')) if (t.targets.has(id) && !inv.biancheria) return 'Ti serve la biancheria: prendila in magazzino biancheria';
  for (const t of taskAperti('mono')) if (t.targets.has(id) && !inv.monouso) return 'Ti serve il monouso: prendilo in magazzino monouso';
  for (const t of taskAperti('parte')) if (loc.letti.includes(t.letto) && !inv.vassoio) return 'Il vassoio del letto ' + t.letto + ' è in tisaneria';
  const te = taskAperti('te')[0];
  if (te && occupata(id) && !te.servite.has(id) && inv.carrello !== 'te') {
    if (G.parcheggio && G.parcheggio.c === 'te') return 'Il carrello è davanti a ' + LOC[G.parcheggio.loc].nome.toLowerCase();
    return (altro || '') + (altro ? 'prendi' : 'Prendi') + ' il carrello ' + (te.cosa || 'merenda') + ' in tisaneria';
  }
  const sp = taskAperti('spar')[0];
  if (sp && occupata(id) && !sp.ritirate.has(id) && inv.carrello !== 'spar') {
    if (G.parcheggio && G.parcheggio.c === 'spar') return 'Il carrello è davanti a ' + LOC[G.parcheggio.loc].nome.toLowerCase();
    return (altro || '') + (altro ? 'prendi' : 'Prendi') + ' il carrello vassoi in atrio';
  }
  if (G.cena && inv.carrello !== 'cena' && loc.letti.some(l => G.cena.daServire.has(l) && !G.cena.serviti.has(l))) return 'Prendi il carrello ' + (G.mattino ? 'del pranzo' : 'della cena') + ' in atrio';
  return '';
}
function arrivo(id) {
  const loc = LOC[id], inv = G.inv; let t0 = 0, fp = 'consegna';
  // pacchi
  if (inv.pacchi.length) {
    const qui = inv.pacchi.filter(p => p.a === id);
    if (qui.length) {
      inv.pacchi = inv.pacchi.filter(p => p.a !== id); t0 += 0.3;
      qui.forEach(p => { Suono.play('consegna'); if (p.t && p.t.tipo === 'atl') return; FB.say(p.n + (p.t && p.t.tipo === 'diete' ? ': verificate con ' + (p.m ? 'l\'infermiera ' + p.m : 'l\'infermiera') : ' consegnata'), id); });
      const t = qui[0].t;
      if (t && !inv.pacchi.some(p => p.t === t)) { FB.flushAll(); chiudiTask(t, 0); Suono.play('giro'); FB.say(t.tipo === 'diete' ? 'Diete confermate' : t.posta ? 'Posta consegnata' : t.tipo === 'atl' ? 'Consegna completata' : 'Farmacia consegnata', id); }
    }
  }
  if (loc.camera) {
    // lenzuola / monouso
    [['lenz', 'biancheria', 'cambio letto', 'cambi letto'], ['mono', 'monouso', 'kit monouso', 'kit monouso']].forEach(([tipo, k, s, p]) => {
      taskAperti(tipo).forEach(t => {
        if (inv[k] > 0 && t.targets.has(id)) {
          t.targets.delete(id); inv[k]--; t0 += 0.3; if (k === 'biancheria') fp = 'lenzuola';
          FB.add(tipo, 1, n => 'Consegnati ' + plur(n, s, p), id, { suono: 'consegna' });
          if (t.targets.size === 0) { FB.flush(tipo); chiudiTask(t, t.bonus); Suono.play('giro'); FB.say(t.titolo + ' completato', id); }
        }
      });
    });
    // vassoio singolo
    if (inv.vassoio && loc.letti.includes(inv.vassoio.letto)) {
      const v = inv.vassoio; inv.vassoio = null; t0 += 0.3; fp = 'vassoi';
      if (v.extra && G.cena) { G.cena.serviti.add(v.letto); }
      chiudiTask(v.task, 0); Suono.play('consegna'); FB.say('Vassoio al letto ' + v.letto, id);
      if (v.extra) controllaCena();
    }
    // carrelli
    if (inv.carrello === 'te') {
      const t = taskAperti('te')[0];
      if (t && occupata(id) && !t.servite.has(id) && t.cosa === 'colazione' && t.servite.size === 0) {
        const giusto = loc.lato === (giornoPari() ? 'P' : 'G');
        if (giusto) { G.punti += 20; FB.say('Bravo: oggi si parte da ' + (giornoPari() ? 'pneumo' : 'gastro'), id); } else FB.say('Oggi si partiva da ' + (giornoPari() ? 'pneumo' : 'gastro'), id);
      }
      if (t && occupata(id) && !t.servite.has(id)) { t.servite.add(id); t0 += 0.3; fp = 'servizio'; FB.add('te', 1, n => (t.cosa === 'colazione' ? 'Colazione servita in ' : 'Merenda servita in ') + plur(n, 'camera', 'camere'), id, { suono: 'consegna' }); if (t.servite.size >= nOcc()) { FB.flush('te'); FB.say('Riporta il carrello in tisaneria', 'tis'); } }
    }
    if (inv.carrello === 'cena' && G.cena) {
      const c = G.cena; let n = 0;
      loc.letti.forEach(l => {
        if (!c.sulCarrello.has(l)) return;
        c.sulCarrello.delete(l);
        if (!c.daServire.has(l)) { c.errati++; errore('Vassoio errato: letto ' + l, id); }
        else { c.serviti.add(l); n++; }
      });
      if (n) { t0 += 0.4; fp = 'vassoi'; FB.add('cena', n, k => 'Distribuiti ' + plur(k, 'vassoio', 'vassoi'), id, { suono: 'consegna' }); }
      controllaCena();
    }
    if (inv.carrello === 'spar') {
      const t = taskAperti('spar')[0];
      if (t && occupata(id) && !t.ritirate.has(id)) { t.ritirate.add(id); t0 += 0.3; fp = 'vassoi'; FB.add('spar', 2, n => 'Ritirati ' + plur(n, 'vassoio', 'vassoi'), id, { suono: 'presa' }); if (t.ritirate.size >= nOcc()) { FB.flush('spar'); FB.say('Riporta il carrello in atrio', 'atrio'); } }
    }
  }
  // camera evidenziata ma non hai quello che serve: dillo chiaro invece di non fare niente
  if (loc.camera && t0 === 0) { const m = cosaManca(id); if (m) { FB.say(m, id); Suono.play('tocco'); } }
  if (id === 'atrio' && inv.carrello && inv.carrello !== 'merce' && taskAperti('merce').some(t => t.fatti < t.carrelli.length)) {
    const nome = { te: G.mattino ? 'della colazione' : 'della merenda', cena: G.mattino ? 'del pranzo' : 'della cena', spar: 'dei vassoi' }[inv.carrello] || '';
    FB.say(inv.carrello === 'cena' ? 'Stai servendo il pasto: prima finisci' : 'Mani occupate: lascia qui il carrello ' + nome, 'atrio');
  }
  // carrelli da svuotare
  if (inv.carrello === 'merce' && inv.merce) {
    const m = inv.merce;
    if (!m.vuoto && id === m.c.to) { m.vuoto = true; m.t.dove = 'atrio'; t0 += 1.2; Suono.play('consegna'); FB.say('Svuotato ' + m.c.n.toLowerCase(), id); }
    else if (m.vuoto && id === 'atrio') {
      inv.carrello = null; inv.merce = null; m.t.fatti++;
      if (m.t.fatti >= m.t.carrelli.length) { chiudiTask(m.t, 0); Suono.play('giro'); FB.say(m.t.carrelli.length > 1 ? 'Carrelli svuotati' : 'Carrello svuotato', 'atrio'); }
      else { Suono.play('presa'); FB.say('Vuoto lasciato in atrio', 'atrio'); }
    }
  }
  // riconsegna carrelli
  if (id === 'tis' && inv.carrello === 'te') { const t = taskAperti('te')[0]; if (t && t.servite.size >= nOcc()) { inv.carrello = null; chiudiTask(t, 0); Suono.play('giro'); FB.say(t.cosa === 'colazione' ? 'Colazione completata' : 'Merenda completata', 'tis'); } }
  if (id === 'atrio' && inv.carrello === 'cena' && G.cena && G.cena.finito) { inv.carrello = null; const t = taskAperti('cena')[0]; const pulita = G.cena.errati === 0; if (t) chiudiTask(t, pulita ? 30 : 0); Suono.play('giro'); FB.say(pulita ? (G.mattino ? 'Pranzo perfetto' : 'Cena perfetta') + ': nessun vassoio errato' : (G.mattino ? 'Pranzo completato' : 'Cena completata'), 'atrio');
    const att = G.tasks.filter(x => x.stato === 'attivo' && x.inAttesa).length + (G.chiamate || []).filter(c => c.fuori).length;
    if ((G.chiamate || []).length) { ultimoSquillo = 0; Vibra.go('dopoPasto', [120, 80, 120, 80, 120, 80, 500]); }
    if (att) { FB.say('Pasto finito: ' + (att === 1 ? '1 cosa in attesa ti aspetta' : att + ' cose in attesa ti aspettano'), 'atrio', { urg: true }); } }
  if (id === 'atrio' && inv.carrello === 'spar') { const t = taskAperti('spar')[0]; if (t && t.ritirate.size >= nOcc()) { inv.carrello = null; chiudiTask(t, 0); Suono.play('giro'); FB.say(G.mattino ? 'Vassoi ritirati' : 'Sparecchio completato', 'atrio'); } }
  if (t0 > 0) { G.busy += t0; G.p.flash = 0.7; G.p.flashPose = fp; }
  segnaUI();
}
function controllaCena() {
  const c = G.cena; if (!c || c.finito) return;
  let manca = 0; c.daServire.forEach(l => { if (!c.serviti.has(l)) manca++; });
  if (manca === 0) { c.finito = true; FB.flush('cena'); FB.say('Riporta il carrello in atrio', 'atrio'); }
}

/* ===== Foglio variazioni ===== */
function apriFoglio() { $('fvTit').textContent = 'Foglio variazioni ' + (G.mattino ? 'pranzo' : 'cena');
  const c = G.cena; if (!c) return;
  const puo = G.inv.carrello === 'cena' || (qui() === 'atrio' && !c.preso);
  $('fNota').textContent = puo ? 'Decidi cosa fare per ogni letto.' : 'Per decidere devi essere al carrello cena.';
  const L = $('fList'); L.innerHTML = '';
  c.righe.forEach(r => {
    const d = document.createElement('div'); d.className = 'fr' + (r.scelta ? (r.scelta === r.giusta ? ' chiusa' : ' errata') : '');
    d.innerHTML = '<div class="t">Letto ' + r.letto + ' · ' + r.tipo + '</div>';
    const bb = document.createElement('div'); bb.className = 'bb';
    [['scarta', 'Scarta'], ['parte', 'Da parte'], ['cambia', 'Cambia'], ['extra', 'Extra']].forEach(([k, lab]) => {
      const b = document.createElement('button'); b.textContent = lab;
      if (r.scelta) { if (k === r.giusta) b.className = 'si'; else if (k === r.scelta) b.className = 'no'; }
      else if (puo) b.onclick = () => { sceltaFoglio(r, k); apriFoglio(); };
      bb.appendChild(b);
    });
    d.appendChild(bb); L.appendChild(d);
  });
  G.foglioAperto = true; mostraOv('ovFoglio', true);
}
function sceltaFoglio(r, k) {
  const c = G.cena; r.scelta = k;
  if (k !== r.giusta) errore('Letto ' + r.letto + ': scelta sbagliata', null); else Suono.play('dieta');
  if (r.giusta === 'scarta') { c.sulCarrello.delete(r.letto); FB.add('scarta', 1, n => 'Scartati ' + plur(n, 'vassoio', 'vassoi'), 'atrio'); }
  if (r.giusta === 'extra') G.eventi.push({ t: G.min + 10, nome: 'vassoioExtra', arg: r.letto });
  if (r.giusta === 'cambia' && /^Trasferito/.test(r.tipo)) {
    // il vassoio cambia reparto: lo metti da parte in atrio e, finito il giro del pasto, lo porti al reparto nuovo
    const rep = r.tipo.replace('Trasferito in ', ''), piano = { Cardiologia: 'Piano 2', 'Medicina Interna': 'Piano 5', Nefrologia: 'Piano 1' }[rep] || 'Piano 2';
    c.sulCarrello.delete(r.letto);
    nuovoTask({ tipo: 'rep', verso: 'porta', cosa: 'Vassoio', rep, piano, da: 'atrio', letto: r.letto, titolo: 'Vassoio in ' + rep, dove: 'atrio', fase: 0, scad: G.min + 60, avviso: 'Vassoio letto ' + r.letto + ' da portare in ' + rep });
  }
  else if (r.giusta === 'cambia') { c.sulCarrello.delete(r.letto); FB.say('Vassoio sbagliato tolto: arriva quello nuovo', 'atrio'); G.eventi.push({ t: G.min + 8, nome: 'vassoioExtra', arg: r.letto }); }
  if (r.giusta === 'parte') { c.sulCarrello.delete(r.letto); FB.say('Vassoio letto ' + r.letto + ' messo da parte in tisaneria', 'tis'); G.eventi.push({ t: G.min + 20 + Math.round(Math.random() * 15), nome: 'rientroVisita', arg: r.letto }); }
  G.eventi.sort((a, b) => a.t - b.t);
}

/* ===== Dividi farmacia ===== */
let dividiTask = null;
function apriDividi(t) {
  dividiTask = t; const L = $('dList'); L.innerHTML = '';
  t.voci.forEach(v => {
    const d = document.createElement('div'); d.className = 'fr' + (v.scelta ? (v.scelta === v.lato ? ' chiusa' : ' errata') : '');
    d.innerHTML = '<div class="t"><span class="et ' + v.lato + '">' + v.lato + '</span>' + (t.posta ? 'Busta ' : 'Confezione ') + v.n + '</div>';
    const bb = document.createElement('div'); bb.className = 'bb';
    [['G', 'Gastro'], ['P', 'Pneumo']].forEach(([k, lab]) => {
      const b = document.createElement('button'); b.textContent = lab; b.className = 'r' + k;
      if (v.scelta) { if (k === v.lato) b.className = 'si'; else if (k === v.scelta) b.className = 'no'; }
      else b.onclick = () => { sceltaDividi(v, k); };
      bb.appendChild(b);
    });
    d.appendChild(bb); L.appendChild(d);
  });
  $('dTit').textContent = t.posta ? 'Dividi la posta' : 'Dividi farmacia';
  $('dSub').textContent = 'Guarda la lettera e il colore di ogni ' + (t.posta ? 'busta.' : 'confezione.');
  G.pcAperto = true; mostraOv('ovDividi', true);
}
function sceltaDividi(v, k) {
  const t = dividiTask; v.scelta = k;
  if (k !== v.lato) errore((t.posta ? 'Busta ' : 'Confezione ') + v.lato + ': va in ' + (v.lato === 'G' ? 'gastro' : 'pneumo'), null); else Suono.play('dieta');
  if (t.voci.every(x => x.scelta)) {
    t.diviso = true; mostraOv('ovDividi', false); G.pcAperto = false;
    const g = t.voci.filter(x => x.lato === 'G').length;
    G.inv.pacchi = G.inv.pacchi.concat(t.posta ? [{ k: 'postaG', n: 'Posta gastro', a: 'angG', t }, { k: 'postaP', n: 'Posta pneumo', a: 'angP', t }] : [{ k: 'farmG', n: 'Cesta gastro', a: 'angG', t }, { k: 'farmP', n: 'Cesta pneumo', a: 'angP', t }]);
    FB.say('Divisi: ' + g + ' gastro, ' + (t.voci.length - g) + ' pneumo', 'atrio');
    segnaUI();
  } else apriDividi(t);
}

/* ===== Computer e viaggio in ascensore ===== */
let pcTask = null;
function apriPc(t) { pcTask = t; $('pcNota').textContent = 'Scegli dove spedire la provetta.'; G.pcAperto = true; mostraOv('ovPc', true); }
function sceltaPc(dest) {
  const t = pcTask; mostraOv('ovPc', false); G.pcAperto = false; if (!t) return;
  if (dest !== t.dest) { errore('Destinazione sbagliata', 'pc'); return; }
  t.fase = 2; t.dove = 'atl'; Suono.play('dieta'); FB.say('Prenotato ' + dest + ': ora all\'ATL', 'atl');
  segnaUI();
}
function partiViaggio(t) {
  G.viaggio = { t, inizio: G.min, fine: G.min + (t.durata || 8), who: prossimoCollega() };
  G.inv.farmaco = null; Suono.play('ascensore');
  $('vTit').textContent = (t.rep || 'Cardiologia') + ' · ' + (t.piano || 'Piano 2');
  mostraOv('viaggio', true);
}
function fineViaggio() {
  const v = G.viaggio; G.viaggio = null; mostraOv('viaggio', false);
  if (v.t.cosa === 'Posta') {           // posta: si divide in atrio fra gastro e pneumo
    chiudiTask(v.t, 0);
    const lati = mescola(['G', 'P', 'G', 'P', rnd(['G', 'P']), rnd(['G', 'P'])]);
    nuovoTask({ tipo: 'farm', posta: true, titolo: 'Posta da dividere', dove: 'atrio', voci: lati.map((l, i) => ({ n: i + 1, lato: l, scelta: null })), diviso: false, scad: G.min + 25, avviso: 'Posta ritirata: dividila' });
  } else if (v.t.verso === 'scambio') {
    const t = v.t; t.fase = 2; t.dove = t.a; const prima = t.cosa; t.cosa = t.poi || 'Moduli GS'; G.inv.farmaco = t; Suono.play('presa');
    FB.say(t.poi ? prima + ' consegnata, presi gli ' + t.poi.toLowerCase() : 'Apparecchiatura consegnata, presi i GS', t.a);
  } else if (v.t.verso === 'ritira') {
    const t = v.t; t.fase = 2; t.dove = t.a; G.inv.farmaco = t; Suono.play('presa');
    FB.say(t.cosa + ' ritirat' + (/^(Cartella|Acqua)$/.test(t.cosa) ? 'a' : 'o') + ': portal' + (/^(Cartella|Acqua)$/.test(t.cosa) ? 'a' : 'o') + ' in ' + LOC[t.a].nome.toLowerCase(), t.a);
  } else { chiudiTask(v.t, 0); Suono.play('consegna'); FB.say((v.t.cosa === 'Cartella' ? 'Cartella consegnata a ' : v.t.cosa === 'Vassoio' ? 'Vassoio consegnato a ' : 'Farmaco consegnato a ') + PG[v.who], 'atrio'); }
  G.p.loc = 'atrio'; G.p.pos = LOC.atrio.door.slice();
  G.kmExtra = (G.kmExtra || 0) + 0.4;
  segnaUI();
}

/* ===== Movimento ===== */
function vaiA(id) {
  if (!G || G.finito || G.viaggio || G.pausa) return;
  Suono.sblocca();
  if (G.busy > 0) { G.dopo = id; return; }
  if (!G.p.path && G.p.loc === id) {
    // toccare dove sei già rifà l'arrivo (es. dopo aver ripreso il turno): consegna se c'è qualcosa da consegnare
    const prima = JSON.stringify([G.inv.biancheria, G.inv.monouso, G.inv.carrello, G.inv.pacchi.length, !!G.inv.vassoio, G.punti, G.tasks.filter(t => t.stato === 'fatto').length]);
    arrivo(id);
    if (prima === JSON.stringify([G.inv.biancheria, G.inv.monouso, G.inv.carrello, G.inv.pacchi.length, !!G.inv.vassoio, G.punti, G.tasks.filter(t => t.stato === 'fatto').length]))
      FB.say(giroFatto(id) ? LOC[id].corto + ': già servita' : 'Sei già qui', id);
    segnaUI(); return;
  }
  let inizio, s;
  if (G.p.path || G.p.libero || !G.p.loc) { s = proietta(G.p.pos); inizio = [G.p.pos.slice(), ptAt(s)]; G.p.libero = false; }
  else { const a = LOC[G.p.loc]; s = a.s; inizio = [a.door.slice(), ptAt(a.s)]; }
  G.p.path = costruisciPercorso(inizio, s, id);
  Suono.play('tocco');
  segnaUI();
}
function velocita() {
  if (G.inv.carrello) return VEL.carrello;
  if (taskAperti('prel').length) return VEL.corsa;
  return VEL.passo;
}

/* ===== Ciclo ===== */
let lastT = 0, uiSporca = true, animT = 0;
function segnaUI() { uiSporca = true; }
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now; animT += dt;
  if (!G || !$('gioco').classList.contains('on')) return;
  if (!G.pausa && !G.finito) passo(dt);
  // 3D in pausa: due disegni al secondo bastano, il telefono non scalda per niente
  if ((G.pausa || G.finito) && vista() === 'tre' && T3.ok && !T3.dita.size) {
    if (T3.fermoT && now - T3.fermoT < 500) return;
    T3.fermoT = now;
  } else if (typeof T3 !== 'undefined') T3.fermoT = 0;
  disegna();
  if (uiSporca) { aggiornaUI(); uiSporca = false; }
  aggiornaBolle();
}
// Telefono: squilla finché non rispondi; l'ATL in arrivo suona finché non la liberi
const CHIAMATA = ['prelievo', 'cardiologia', 'cadPorta', 'cartelle4', 'arianna'];
let ultimoSquillo = 0, ultimoAtl = 0;
const ATTESA_PASTO = ['prelievo', 'atl', 'rep'];
function inPasto() { return !!(G && G.cena && G.cena.preso && taskAperti('cena').length); }
function suoniContinui() {
  const ora = performance.now();
  if (G.chiamate && G.chiamate.some(c => !(c.fuori && inPasto())) && ora - ultimoSquillo > 2200) { ultimoSquillo = ora; Suono.play('squillo'); Vibra.go('tel', [250, 120, 250]); }
  if (taskAperti('atl').some(t => t.fase === 0) && ora - ultimoAtl > 1700) { ultimoAtl = ora; Suono.play('atlArriva'); }
}
function chiChiama(c) {
  if (c.nome === 'arianna') return 'Caposala';
  const a = c.arg && c.arg[0];
  if (c.nome === 'prelievo' && c.arg) { if (!c.arg[2]) c.arg[2] = rnd(a === 'angP' ? ['C', 'D'] : ['A', 'B']); return 'Infermiera modulo ' + c.arg[2]; }
  return a && LOC[a] ? LOC[a].nome : 'Angolare';
}
function rispondi() {
  if (!G || !G.chiamate || !G.chiamate.length) return;
  const i = Math.max(0, G.chiamate.findIndex(c => !(c.fuori && inPasto()))), c = G.chiamate.splice(i, 1)[0], n = G.tasks.length, attesa = G.min - c.dal;
  Suono.play('tocco'); EV[c.nome](c.arg);
  const t = G.tasks[n];
  if (t && attesa > 2) t.scad -= Math.round(attesa - 2);   // chi risponde tardi ha meno tempo
  ultimoSquillo = 0; segnaUI();
}
function passo(dt) {
  let rate = RATE;
  if (G.allena) rate *= 0.6;   // allenamento: tempo più lento
  if (G.riserva > 0) { rate = RATE / 2; G.riserva = Math.max(0, G.riserva - dt); }
  if (typeof T3 !== 'undefined' && T3.cammina && T3.joy && T3.joy.act) rate *= JOY_VEL;   // joystick: passo lento e controllabile
  const dm = dt * rate;
  const minPrima = Math.floor(G.min);
  G.min += dm;
  if (Math.floor(G.min) !== minPrima) segnaUI();
  if (G.p.path) $('pk').textContent = fmtKm(km());
  // eventi
  G.eventi.sort((a, b) => a.t - b.t);
  while (G.eventi.length && G.eventi[0].t <= G.min) {
    const e = G.eventi.shift();
    if (CHIAMATA.includes(e.nome)) { (G.chiamate = G.chiamate || []).push({ nome: e.nome, arg: e.arg, dal: G.min, fuori: e.nome !== 'prelievo' }); segnaUI(); }
    else EV[e.nome](e.arg);
  }
  suoniContinui();
  // La caposala passa e vede un carrello lasciato in corridoio da più di 15 minuti (non durante i pasti)
  if (G.parcheggio && !G.parcheggio.visto && !inPasto() && G.min - (G.parcheggio.dal || G.min) > 15) {
    G.parcheggio.visto = true; G.ariGiro = { pos: G.parcheggio.pos.slice(), fino: G.min + 6 };
    G.ariRichiami = (G.ariRichiami || 0) + 1; FB.say('Caposala: quel carrello non può restare in corridoio!', G.parcheggio.loc); Suono.play('tocco');
  }
  if (G.ariGiro && G.min > G.ariGiro.fino) G.ariGiro = null;
  // pranzo/cena col carrello aperto (cuffia e grembiule): niente uscite dal reparto; esami e consegne fuori aspettano senza penalità
  if (inPasto()) {
    G.tasks.forEach(t => { if (t.stato === 'attivo' && ATTESA_PASTO.includes(t.tipo)) { t.scad += dm; t.inAttesa = true; } });
    (G.chiamate || []).forEach(c => { c.dal += dm; });
  } else G.tasks.forEach(t => { t.inAttesa = false; });
  // ritardi
  if (!G.allena) G.tasks.forEach(t => { if (t.stato === 'attivo' && G.min > t.scad) { t.stato = 'ritardo'; (G.ritTitoli = G.ritTitoli || []).push(t.titolo); { const m = modDelTask(t); if (m) { G.modRit = G.modRit || {}; G.modRit[m] = (G.modRit[m] || 0) + 1; } } G.ritardi++; G.punti -= 20; FB.say('In ritardo: ' + t.titolo, t.dove, { urg: true }); Vibra.go('rit' + t.id, [300, 120, 300]); segnaUI(); } });
  // npc
  if (G.npc && G.min > G.npc.fino) { G.npc = null; segnaUI(); }
  // viaggio
  if (G.viaggio) { if (G.min >= G.viaggio.fine) fineViaggio(); }
  // lavoro in corso
  if (G.busy > 0) { G.busy = Math.max(0, G.busy - dm); if (G.busy === 0) { segnaUI(); if (G.dopo) { const d = G.dopo; G.dopo = null; vaiA(d); } } }
  if (G.p.flash > 0) G.p.flash -= dt;
  // movimento
  const P = G.p;
  const joy = typeof passoJoystick === 'function' && passoJoystick(dm);
  if (!joy && P.path && G.busy === 0) {
    const passoU = velocita() * dm; P.path.prog += passoU; G.dist += Math.min(passoU, P.path.L);
    { const dl = LOC[P.path.to]; if (dl && dl.camera) { const m = modulo(dl.letti[0]); G.modKm = G.modKm || {}; G.modKm[m] = (G.modKm[m] || 0) + Math.min(passoU, P.path.L); } }
    if (P.path.prog >= P.path.L) {
      P.pos = LOC[P.path.to].door.slice(); P.loc = P.path.to; P.path = null; arrivo(P.loc);
    } else {
      const r = puntoSu(P.path, P.path.prog); P.pos = r.p;
      if (r.g) { const dx = r.g.b[0] - r.g.a[0], dy = r.g.b[1] - r.g.a[1]; P.dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'dx' : 'sx') : (dy < 0 ? 'su' : 'giu'); }
    }
    if (vista() === 'schede') segnaUI();
  }
  if (G.min >= 360) fineTurno();
}

/* ===== Luce del giorno: alba → mezzogiorno (mattino), pomeriggio → tramonto (pomeriggio) ===== */
const LUCE = [
  // ora, cielo, sole, intensità, altezza del sole 0..1, notte 0..1, calore 0..1
  [5 * 60 + 30, '#1c2347', '#ff9a6a', 0.10, 0.00, 1.0, 0.0],
  [7 * 60 + 20, '#f0a07c', '#ffb07a', 0.36, 0.10, 0.35, 0.8],
  [8 * 60 + 40, '#cfe1f0', '#fff0dc', 0.58, 0.45, 0.0, 0.1],
  [12 * 60, '#dde9f3', '#ffffff', 0.75, 1.00, 0.0, 0.0],
  [16 * 60, '#e3e2d6', '#fff1d6', 0.66, 0.60, 0.0, 0.15],
  [18 * 60 + 30, '#f2c98e', '#ffcf8a', 0.52, 0.30, 0.0, 0.6],
  [19 * 60 + 45, '#e8835a', '#ff8450', 0.32, 0.08, 0.2, 1.0],
  [20 * 60 + 30, '#2e3563', '#7a7fc0', 0.08, 0.00, 0.85, 0.2],
  [21 * 60 + 30, '#161c3a', '#5a5f9a', 0.04, 0.00, 1.0, 0.0]
];
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function oraDelGioco() { return (G && G.inizio !== undefined ? G.inizio : 14 * 60 + 30) + (G ? G.min : 0); }
function luceDelGiorno(t) {
  if (t === undefined) t = oraDelGioco();
  let i = 0; while (i < LUCE.length - 2 && t > LUCE[i + 1][0]) i++;
  const a = LUCE[i], b = LUCE[i + 1], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
  const mix = (x, y) => x + (y - x) * k, mixC = (x, y) => { const p = hexRgb(x), q = hexRgb(y); return [0, 1, 2].map(j => Math.round(mix(p[j], q[j]))); };
  return { cielo: mixC(a[1], b[1]), sole: mixC(a[2], b[2]), int: mix(a[3], b[3]), alt: mix(a[4], b[4]), notte: mix(a[5], b[5]), calore: mix(a[6], b[6]),
    az: Math.max(-1.3, Math.min(1.3, (t - 12 * 60) / (8 * 60) * Math.PI / 2)) };
}
const rgbS = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';

/* ===== Disegno ===== */
const cv = $('mappa'), cx = cv.getContext('2d');
let scala = 1, offX = 0, offY = 0;
function ridimensiona() {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  scala = Math.min(r.width / W, r.height / H);
  offX = (r.width - W * scala) / 2; offY = (r.height - H * scala) / 2;
  cx.setTransform(dpr * scala, 0, 0, dpr * scala, dpr * offX, dpr * offY);
  corr.w = r.width; corr.h = r.height; corr.dpr = dpr; corr.floorY = r.height - 34;
  posizionaAzioni();
}
function posizionaAzioni() {
  const a = $('azioni');
  if (vista() === 'schede') { a.className = ''; a.style.cssText = ''; return; }
  if (vista() === 'corridoio') { a.className = 'alto'; a.style.cssText = 'left:8px;right:8px;top:44px;bottom:auto'; return; }
  if (vista() === 'tre') { a.className = 'alto'; a.style.cssText = 'left:8px;right:64px;top:44px;bottom:auto'; return; }
  a.className = 'cortile';
  a.style.left = (offX + 90 * scala) + 'px'; a.style.width = (180 * scala) + 'px';
  a.style.top = (offY + 174 * scala) + 'px'; a.style.right = 'auto'; a.style.bottom = 'auto';
}
function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
// Giri con il carrello: camera già fatta?
function giroFatto(id) {
  const L = LOC[id]; if (!G || !L || !L.camera) return false;
  const inv = G.inv;
  if (inv.carrello === 'te') { const t = taskAperti('te')[0]; return !!t && t.servite.has(id); }
  if (inv.carrello === 'spar') { const t = taskAperti('spar')[0]; return !!t && t.ritirate.has(id); }
  if (inv.carrello === 'cena' && G.cena) return L.letti.every(l => !G.cena.sulCarrello.has(l));
  return false;
}
function inGiro() { return ['te', 'spar', 'cena'].includes(G && G.inv.carrello); }
function obiettivi() {
  const s = new Map(); // locId -> 'urg' | 'tg'
  taskAperti().forEach(t => {
    const k = t.urg ? 'urg' : 'tg';
    if (t.targets) t.targets.forEach(id => s.set(id, s.get(id) === 'urg' ? 'urg' : k));
    let mostra = !!t.dove;
    if (t.tipo === 'lenz' && G.inv.biancheria > 0) mostra = false;
    if (t.tipo === 'mono' && G.inv.monouso > 0) mostra = false;
    if (t.tipo === 'parte' && G.inv.vassoio && G.inv.vassoio.task === t) mostra = false;
    if (t.tipo === 'farm' && t.diviso) mostra = false;
    if (mostra) s.set(t.dove, s.get(t.dove) === 'urg' ? 'urg' : k);
  });
  if (G.inv.vassoio) { const c = cameraDelLetto(G.inv.vassoio.letto); if (c) s.set(c.id, 'tg'); }
  if (inGiro()) camereOcc().forEach(c => { if (!giroFatto(c.id) && !s.has(c.id)) s.set(c.id, 'tg'); });
  G.inv.pacchi.forEach(p => s.set(p.a, 'tg'));
  return s;
}
function disegna() {
  if (vista() === 'schede') { disegnaStato(); return; }
  if (vista() === 'corridoio') { disegnaCorridoio(); return; }
  if (vista() === 'tre') { disegnaTre(); return; }
  const dpr = window.devicePixelRatio || 1;
  cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#0d2530'; cx.fillRect(0, 0, cv.width, cv.height); cx.restore();
  const ob = obiettivi(), lamp = (Math.sin(animT * 6) + 1) / 2;
  // corridoio
  cx.strokeStyle = '#1e4757'; cx.lineWidth = 30; cx.lineJoin = 'round'; cx.lineCap = 'round';
  cx.beginPath(); LOOP.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke();
  cx.strokeStyle = '#1e4757'; cx.lineWidth = 16; cx.beginPath(); cx.moveTo(180, 460); cx.lineTo(180, 524); cx.stroke();
  // cortile e uffici
  cx.setLineDash([5, 4]); cx.strokeStyle = '#3d6676'; cx.lineWidth = 1; rr(146, 176, 68, 240, 6); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = '#163a48'; rr(92, 176, 46, 240, 6); cx.fill(); rr(222, 176, 46, 240, 6); cx.fill();
  cx.fillStyle = '#5f8492'; cx.font = '600 11px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  [115, 245].forEach(x => { cx.save(); cx.translate(x, 296); cx.rotate(-Math.PI / 2); cx.fillText('Uffici', 0, 0); cx.restore(); });
  cx.fillText('Cortile', 180, 296);
  // carrello lasciato in corridoio
  if (G.parcheggio) { const [px, py] = G.parcheggio.pos; cx.fillStyle = '#d9a441'; rr(px - 8, py - 6, 16, 11, 2); cx.fill(); cx.fillStyle = '#26323a'; cx.beginPath(); cx.arc(px - 5, py + 6, 2, 0, 7); cx.arc(px + 5, py + 6, 2, 0, 7); cx.fill(); }
  // camere
  const c = G.cena;
  CAMERE.forEach(cam => {
    const [x, y, w, h] = cam.rect;
    const vuota = !occupata(cam.id); cx.fillStyle = vuota ? '#22333b' : cam.lato === 'G' ? '#1d4a63' : '#3f3676'; rr(x, y, w, h, 4); cx.fill();
    { const mc = MOD_COL[modulo(cam.letti[0])]; cx.fillStyle = vuota ? mc + '66' : mc; if (cam.rect[1] < 100) cx.fillRect(x + 2, y + h - 4, w - 4, 3); else if (x < 100) cx.fillRect(x + w - 4, y + 3, 3, h - 6); else cx.fillRect(x + 1, y + 3, 3, h - 6); }
    const o = ob.get(cam.id);
    if (o) { cx.lineWidth = 2.5; cx.strokeStyle = o === 'urg' ? '#e8735a' : 'rgba(242,184,75,' + (0.55 + 0.45 * lamp) + ')'; rr(x + 1, y + 1, w - 2, h - 2, 4); cx.stroke(); }
    cx.fillStyle = vuota ? '#5d7078' : '#e8f1f4'; cx.font = '700 10px system-ui';
    if (w > 30) { cx.fillText(cam.letti[0], x + w / 2, y + h / 2 + 10); cx.fillText(cam.letti[1], x + w / 2, y + h / 2 - 9); }
    else { cx.fillText(cam.letti[1], x + w / 2, y + 17); cx.fillText(cam.letti[0], x + w / 2, y + 40); }
    if (giroFatto(cam.id)) { cx.fillStyle = 'rgba(13,37,48,.55)'; rr(x, y, w, h, 4); cx.fill(); }
  });
  // servizi
  SERVIZI.forEach(id => {
    const L = LOC[id], [x, y, w, h] = L.rect;
    cx.fillStyle = id === 'atrio' ? '#2a5263' : (id === 'atl' || id === 'pc') ? '#6b5221' : (id === 'mono' || id === 'bian') ? '#2f4a55' : '#6e3b33';
    rr(x, y, w, h, 5); cx.fill();
    const o = ob.get(id);
    if (o) { cx.lineWidth = 2.5; cx.strokeStyle = o === 'urg' ? 'rgba(232,115,90,' + (0.5 + 0.5 * lamp) + ')' : 'rgba(242,184,75,' + (0.55 + 0.45 * lamp) + ')'; rr(x + 1, y + 1, w - 2, h - 2, 5); cx.stroke(); }
    cx.fillStyle = '#f2ece6'; cx.font = '700 10px system-ui';
    if (id === 'angG' || id === 'angP') { cx.fillText('Angolare', x + w / 2, y + 13); cx.fillText(id === 'angG' ? 'gastro' : 'pneumo', x + w / 2, y + 26); }
    else if (id === 'atrio') { cx.textAlign = 'left'; cx.fillText('Atrio', x + 8, y + 16); cx.font = '600 9px system-ui'; cx.fillText('Ascensori', x + 8, y + 31); cx.textAlign = 'center'; }
    else if (id === 'mono' || id === 'bian') { cx.font = '700 9px system-ui'; if (id === 'bian') { cx.fillText('Biancheria', x + w / 2, y + 17); cx.fillText('Pannolini', x + w / 2, y + 31); } else { cx.fillText('Magaz.', x + w / 2, y + 17); cx.fillText(L.corto, x + w / 2, y + 31); } }
    else cx.fillText(L.corto, x + w / 2, y + h / 2);
  });
  // gentilezza
  G.gentile.forEach(g => { if (!g.fatto && G.min <= g.fino) { const L = LOC[g.loc]; tazza(L.rect[0] + L.rect[2] - 6, L.rect[1] + 6); } });
  // npc
  if (G.npc) sprite(G.npc.who, G.npc.pose, 112, 480, 38, false);
  const ari = dovCaposala();
  if (ari && ari.pos) sprite('arianna', ari.pose, ari.pos[0] - 24, ari.pos[1] + 4, 38, false);
  else if (ari) { const L = LOC[ari.loc]; sprite('arianna', ari.pose, ari.loc === 'angP' ? L.rect[0] + L.rect[2] + 2 : L.rect[0] - 2, L.rect[1] + L.rect[3] - 2, 38, ari.loc === 'angP'); }
  // giocatore
  if (!G.viaggio) { const [pose, flip, bob] = posaGiocatore(); sprite(prefs.pg, pose, G.p.pos[0], G.p.pos[1] + bob, 44, flip); }
  const lu = luceDelGiorno();
  if (lu.calore > 0.05) { cx.fillStyle = 'rgba(255,140,60,' + (lu.calore * 0.16).toFixed(3) + ')'; cx.fillRect(-60, -60, W + 120, H + 120); }
  if (lu.notte > 0.05) { cx.fillStyle = 'rgba(12,16,48,' + (lu.notte * 0.42).toFixed(3) + ')'; cx.fillRect(-60, -60, W + 120, H + 120); }
}
const tazzaIm = new Image(); tazzaIm.src = ASSETS.tazza;
function tazza(x, y) {
  if (tazzaIm.complete && tazzaIm.naturalWidth) { cx.drawImage(tazzaIm, x - 12, y - 10, 24, 20); return; }
  cx.fillStyle = '#f2b84b'; cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.fill();
  cx.fillStyle = '#5a3d10'; cx.fillRect(x - 4, y - 3, 7, 7); cx.strokeStyle = '#5a3d10'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x + 4, y + 0.5, 2.5, -1.4, 1.4); cx.stroke();
}
// pose nuove (di lato): se un personaggio non le ha ancora, usa quelle vecchie
function posaVera(who, pose, flip) {
  const im = sheets[who]; if (!/^(passo|porta)_/.test(pose) || (im && im.nuove)) return [pose, flip];
  if (pose.startsWith('passo')) return ['cammina_dx_a', flip];
  if (pose === 'porta_cartella') return ['cartellina', flip];
  return ['riceve', flip];
}
function framePasso(t) { return 'passo_' + (1 + Math.floor((t === undefined ? animT : t) / 0.15) % 4); }
function portaPer(cosa) { cosa = String(cosa || '').toLowerCase(); return cosa === 'posta' ? 'porta_posta' : cosa === 'cartella' || cosa === 'richiesta' ? 'porta_cartella' : cosa === 'farmaco' ? 'porta_sacchetto' : 'porta_pacco'; }
function sprite(who, pose, x, y, hgt, flip, ctx) {
  ctx = ctx || cx; const im = sheets[who]; if (!im || !im.complete) return;
  [pose, flip] = posaVera(who, pose, flip);
  const i = POSE.indexOf(pose), sx = (i % 4) * CW, sy = Math.floor(i / 4) * CH;
  const w = hgt * CW / CH;
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, sx, sy, CW, CH, -w / 2, -hgt, w, hgt); ctx.restore();
}
function posaGiocatore(lato) {
  const P = G.p, inv = G.inv;
  if (G.finito) return ['festa', false, 0];
  if (P.flash > 0) return [P.flashPose || 'consegna', P.dir === 'sx', 0];
  if (P.path && G.busy === 0) {
    const fase = Math.floor(animT / 0.17) % 2, bob = fase ? -1.2 : 0;
    if (inv.carrello) return ['spinge_carrello', P.dir === 'sx', bob];
    if (inv.biancheria > 0 || inv.monouso > 0) return ['lenzuola', P.dir === 'sx', bob];
    if (inv.vassoio || inv.pacchi.length) return ['vassoi', P.dir === 'sx', bob];
    if (inv.farmaco && inv.farmaco.cosa === 'Acqua') return ['acqua_carrello', P.dir === 'sx', bob];
    if (inv.farmaco) return [portaPer(inv.farmaco.cosa), P.dir === 'sx', bob];
    if (taskAperti('prel').length) return ['corre', P.dir === 'sx', bob];
    if (!lato && P.dir === 'su') return ['di_spalle', false, bob];
    if (!lato && P.dir === 'giu') return ['verso_di_noi', false, bob];
    return [framePasso(), P.dir === 'sx', bob];
  }
  if (inv.carrello) return ['spinge_carrello', P.dir === 'sx', 0];
  if (inv.farmaco && inv.farmaco.cosa === 'Acqua') return ['acqua_carrello', P.dir === 'sx', 0];
  if (G.foglioAperto || G.pcAperto) return ['cartellina', false, 0];
  if (taskAperti().some(t => t.stato === 'ritardo')) return ['orologio', false, 0];
  return ['fermo', false, 0];
}
/* ===== Vista corridoio (di lato) ===== */
const SLOTW = 124, SLOT = [];
Object.values(LOC).map(L => ({ id: L.id, s: norm(proietta(L.door)) })).sort((a, b) => a.s - b.s).forEach((o, i) => { o.x = i * SLOTW; SLOT.push(o); });
const STRIP = SLOT.length * SLOTW;
const corr = { w: 360, h: 560, dpr: 1, floorY: 520, px: 0, lastPx: null, verso: 1 };
function slotDi(id) { return SLOT.find(o => o.id === id); }
function vx(s) {
  s = norm(s); if (s < SLOT[0].s) s += LOOPLEN;
  const n = SLOT.length;
  for (let i = 0; i < n; i++) {
    const a = SLOT[i], b = SLOT[(i + 1) % n], sb = i + 1 < n ? b.s : b.s + LOOPLEN, xb = i + 1 < n ? b.x : STRIP;
    if (s >= a.s && s <= sb) return a.x + (xb - a.x) * (s - a.s) / ((sb - a.s) || 1);
  }
  return 0;
}
function wrapDx(d) { d = ((d % STRIP) + STRIP) % STRIP; return d > STRIP / 2 ? d - STRIP : d; }
function coloreSlot(id) {
  const L = LOC[id];
  if (L.camera) return !occupata(id) ? '#33454d' : L.lato === 'G' ? '#1d6a8a' : '#5a4aa8';
  if (id === 'atrio') return '#7d8f97';
  if (id === 'atl' || id === 'pc') return '#8a6a2a';
  if (id === 'mono' || id === 'bian') return '#45606b';
  return '#8a4a3d';
}
function disegnaCorridoio() {
  const c = cx, W2 = corr.w, Hh = corr.h, fy = corr.floorY, dpr = corr.dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sp = proietta(G.p.pos); const px = vx(sp);
  if (corr.lastPx !== null) { const d = wrapDx(px - corr.lastPx); if (d > 0.3) corr.verso = 1; else if (d < -0.3) corr.verso = -1; }
  corr.lastPx = px; corr.px = px;
  // muro e pavimento
  c.fillStyle = '#123241'; c.fillRect(0, 0, W2, Hh);
  c.fillStyle = '#16404f'; c.fillRect(0, fy - 290, W2, 290);
  c.fillStyle = '#0e2c38'; c.fillRect(0, fy - 92, W2, 7);
  c.fillStyle = '#0f3442'; c.fillRect(0, 44, W2, 34);
  const lu = luceDelGiorno();
  for (let k = -1; k < W2 / 180 + 2; k++) { const x = k * 180 - (((px * 0.9 % 180) + 180) % 180); c.fillStyle = '#0e2c38'; c.fillRect(x - 46, 94, 92, 58); c.fillStyle = rgbS(lu.cielo); c.fillRect(x - 42, 98, 84, 50); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - 1, 98, 2, 50); if (lu.notte > 0.4) { c.fillStyle = 'rgba(255,255,255,.8)'; [[-30, 108], [18, 118], [-6, 130], [30, 104]].forEach(([sx, sy]) => c.fillRect(x + sx, sy, 2, 2)); } }
  for (let k = -1; k < W2 / 180 + 2; k++) { const x = k * 180 - (((px * 0.9 % 180) + 180) % 180) + 90; c.fillStyle = lu.notte > 0.3 ? '#ffe6a8' : '#e9f3d8'; rr(x - 34, 70, 68, 8, 4); c.fill(); c.fillStyle = 'rgba(255,236,190,' + (0.06 + 0.14 * lu.notte).toFixed(3) + ')'; c.beginPath(); c.moveTo(x - 34, 78); c.lineTo(x + 34, 78); c.lineTo(x + 80, fy - 290); c.lineTo(x - 80, fy - 290); c.closePath(); c.fill(); }
  c.fillStyle = '#1b4556'; c.fillRect(0, fy, W2, Hh - fy);
  c.strokeStyle = '#24576a'; c.lineWidth = 1;
  for (let k = -2; k < W2 / 60 + 2; k++) { const x = k * 60 - (((px % 60) + 60) % 60); c.beginPath(); c.moveTo(x, fy); c.lineTo(x - 30, Hh); c.stroke(); }
  // angoli
  SEG.slice(1).forEach(g => { const sx = W2 / 2 + wrapDx(vx(g.s0) - px); if (sx > -30 && sx < W2 + 30) { c.fillStyle = '#0d2530'; c.fillRect(sx - 8, fy - 290, 16, 290); } });
  const ob = obiettivi(), lamp = (Math.sin(animT * 6) + 1) / 2;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  SLOT.forEach(o => {
    const sx = W2 / 2 + wrapDx(o.x - px); if (sx < -70 || sx > W2 + 70) return;
    const L = LOC[o.id], dw = L.camera ? 66 : 80, dh = 196, x0 = sx - dw / 2, y0 = fy - dh;
    c.fillStyle = coloreSlot(o.id); rr(x0, y0, dw, dh, 4); c.fill();
    if (o.id === 'atrio') { c.strokeStyle = '#4c5d64'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, y0 + 4); c.lineTo(sx, fy); c.stroke(); }
    else { c.fillStyle = 'rgba(255,255,255,.12)'; rr(x0 + 12, y0 + 18, dw - 24, 46, 3); c.fill(); c.fillStyle = '#e8f1f4'; c.beginPath(); c.arc(x0 + dw - 12, y0 + 108, 4, 0, 7); c.fill(); }
    if (giroFatto(o.id)) { c.fillStyle = 'rgba(13,37,48,.5)'; rr(x0, y0, dw, dh, 4); c.fill(); }
    const oo = ob.get(o.id);
    if (oo) { c.lineWidth = 4; c.strokeStyle = oo === 'urg' ? 'rgba(232,115,90,' + (0.5 + 0.5 * lamp) + ')' : 'rgba(242,184,75,' + (0.55 + 0.45 * lamp) + ')'; rr(x0 - 3, y0 - 3, dw + 6, dh + 3, 6); c.stroke(); }
    // cartello
    const lab = L.camera ? L.corto : (o.id === 'angG' ? 'Ang. gastro' : o.id === 'angP' ? 'Ang. pneumo' : o.id === 'atrio' ? 'Ascensori' : L.corto);
    c.font = '700 ' + (L.camera ? 18 : 14) + 'px system-ui';
    const tw = Math.max(dw, c.measureText(lab).width + 14);
    c.fillStyle = '#e8f1f4'; rr(sx - tw / 2, y0 - 40, tw, 30, 6); c.fill();
    c.fillStyle = '#0d2530'; c.fillText(lab, sx, y0 - 25);
    if (o.id === 'tis') G.gentile.forEach(g => { if (!g.fatto && G.min <= g.fino) { c.save(); c.scale(1.4, 1.4); tazza((sx + tw / 2) / 1.4, (y0 - 40) / 1.4); c.restore(); } });
  });
  // collega
  if (G.npc) { const sl = slotDi('atrio'), sx = W2 / 2 + wrapDx(sl.x - px) - 70; if (sx > -60 && sx < W2 + 60) sprite(G.npc.who, G.npc.pose, sx, fy + 8, 196, false, c); }
  // giocatore
  if (!G.viaggio) { const [pose, , bob] = posaGiocatore(true); sprite(prefs.pg, pose, W2 / 2, fy + 12 + bob * 2, 224, corr.verso < 0 && pose !== 'fermo' && pose !== 'cartellina' && pose !== 'orologio' && pose !== 'festa', c); }
  // mini-percorso
  const bx = 10, bw = W2 - 20;
  c.fillStyle = '#0b1f28'; rr(bx, 6, bw, 28, 14); c.fill();
  SLOT.forEach(o => { const L = LOC[o.id], x = bx + 10 + (bw - 20) * o.x / STRIP; c.fillStyle = L.camera ? (L.lato === 'G' ? '#2f8db3' : '#7d6bd0') : '#d0806e'; c.fillRect(x - 1.5, 13, 3, 14); const oo = ob.get(o.id); if (oo) { c.fillStyle = oo === 'urg' ? '#e8735a' : '#f2b84b'; c.beginPath(); c.arc(x, 20, 5, 0, 7); c.fill(); } });
  const mx = bx + 10 + (bw - 20) * (((px % STRIP) + STRIP) % STRIP) / STRIP;
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(mx, 20, 7, 0, 7); c.fill(); c.fillStyle = '#a998e0'; c.beginPath(); c.arc(mx, 20, 4.5, 0, 7); c.fill();
}
function tapCorridoio(e) {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (y < 40) {
    const bw = corr.w - 20, t = (x - 20) / (bw - 20) * STRIP;
    let best = null, bd = 1e9; SLOT.forEach(o => { const d = Math.abs(wrapDx(o.x - t)); if (d < bd) { bd = d; best = o; } });
    if (best) vaiA(best.id); return;
  }
  let best = null, bd = 1e9;
  SLOT.forEach(o => { const sx = corr.w / 2 + wrapDx(o.x - corr.px), d = Math.abs(sx - x); if (d < bd) { bd = d; best = o; } });
  if (best && bd < 56 && y > corr.floorY - 250) vaiA(best.id);
}

const sCv = $('statoCv'), sCx = sCv.getContext('2d');
function disegnaStato() {
  sCx.clearRect(0, 0, 152, 184);
  const [pose, flip] = posaGiocatore();
  sprite(prefs.pg, pose, 76, 180, 176, flip, sCx);
}

/* ===== Interfaccia ===== */
function mostraOv(id, on) { $(id).classList.toggle('on', on); if (id === 'ovFoglio' && !on) G && (G.foglioAperto = false); }
function aggiornaUI() {
  const nCh = G.chiamate && G.chiamate.filter(c => !(c.fuori && inPasto())).length; $('tel').style.display = nCh ? 'flex' : 'none'; if (nCh) { const vis = G.chiamate.filter(c => !(c.fuori && inPasto())); $('telChi').textContent = chiChiama(vis[0]) + (vis.length > 1 ? ' · +' + (vis.length - 1) : ''); }
  if (!G) return;
  $('ora').textContent = fmtOra(Math.min(G.min, 360));
  $('riserva').textContent = G.riserva > 0 ? '+' + Math.ceil(G.riserva) + ' s' : '';
  $('pp').textContent = G.punti; $('ps').textContent = G.simpatia; $('pk').textContent = fmtKm(km());
  // inventario
  const inv = G.inv, ch = [];
  if (inv.carrello === 'cena' && G.cena) ch.push('Carrello ' + (G.mattino ? 'pranzo ' : 'cena ') + G.cena.sulCarrello.size);
  if (inv.carrello === 'te') ch.push(G.mattino ? 'Carrello colazione' : 'Carrello merenda');
  if (inv.carrello === 'spar') ch.push(G.mattino ? 'Carrello vassoi' : 'Carrello sparecchio');
  if (inv.carrello === 'merce' && inv.merce) ch.push(inv.merce.vuoto ? 'Carrello vuoto' : inv.merce.c.n);
  if (inv.biancheria) ch.push('Biancheria ' + inv.biancheria);
  if (inv.monouso) ch.push('Monouso ' + inv.monouso);
  if (inv.pacchi.length) ch.push(inv.pacchi.map(p => p.n).join(' · '));
  if (inv.provetta) ch.push('Provetta → ' + inv.provetta.dest);
  if (inv.vassoio) ch.push('Vassoio letto ' + inv.vassoio.letto);
  if (inv.farmaco) ch.push(inv.farmaco.verso === 'ritira' ? inv.farmaco.cosa + ' ' + inv.farmaco.rep : (inv.farmaco.cosa || 'Farmaco') + ' → ' + (inv.farmaco.rep || 'Cardiologia'));
  $('inv').innerHTML = ch.length ? ch.map(c => '<span class="chip">' + c + '</span>').join('') : '<span class="chip vuoto">Mani libere</span>';
  // compiti
  const ap = taskAperti().sort((a, b) => (b.urg ? 1 : 0) - (a.urg ? 1 : 0) || a.scad - b.scad);
  const C = $('compiti'); C.innerHTML = '';
  if (!ap.length) C.innerHTML = '<div class="vuotoTk">Nessun compito. Prossimo alle ' + (G.eventi.length ? fmtOra(G.eventi[0].t) : fmtOra(360)) + '.</div>';
  ap.slice(0, 3).forEach(t => {
    const b = document.createElement('button');
    b.className = 'tk' + (t.urg ? ' urg' : '') + (t.stato === 'ritardo' ? ' rit' : '') + (t.inAttesa && inPasto() ? ' att' : '');
    b.innerHTML = '<i></i><div class="tt"><div class="t1">' + t.titolo + '</div><div class="t2">' + sottotitolo(t) + '</div></div><div class="sc">' + (t.stato === 'ritardo' ? 'Ritardo' : 'Entro ' + fmtOra(t.scad)) + '</div>';
    b.onclick = () => { if (t.tipo === 'cena' && (G.inv.carrello === 'cena' || qui() === 'atrio')) apriFoglio(); else vaiA(destinazioneTask(t)); };
    C.appendChild(b);
  });
  if (ap.length > 3) { const d = document.createElement('div'); d.className = 'vuotoTk'; d.style.padding = '0 4px'; d.textContent = '+ ' + (ap.length - 3) + ' altri compiti'; C.appendChild(d); }
  // azioni
  const A = azioniDisponibili(), AZ = $('azioni'); AZ.innerHTML = '';
  A.forEach(a => { const b = document.createElement('button'); b.className = 'btn' + (a.alt ? ' alt' : ''); b.textContent = a.l; b.onclick = () => { Suono.sblocca(); a.f(); segnaUI(); }; AZ.appendChild(b); });
  if (vista() === 'schede') aggiornaSchede();
}
function destinazioneTask(t) {
  if ((t.tipo === 'te' || t.tipo === 'spar') && G.parcheggio && !G.inv.carrello) return G.parcheggio.loc;
  if (t.tipo === 'farm' && t.diviso && G.inv.pacchi.length) return G.inv.pacchi[0].a;
  if ((t.tipo === 'lenz' && G.inv.biancheria > 0) || (t.tipo === 'mono' && G.inv.monouso > 0)) { const f = [...t.targets][0]; if (f) return f; }
  if (t.tipo === 'parte' && G.inv.vassoio && G.inv.vassoio.task === t) return cameraDelLetto(t.letto).id;
  return t.dove;
}
function sottotitolo(t) {
  if (t.inAttesa && inPasto()) return 'In attesa: stai servendo il pasto';
  switch (t.tipo) {
    case 'lenz': case 'mono': return (t.tot - t.targets.size) + '/' + t.tot + ' · ' + (t.tot === 1 ? [...t.targets].map(id => LOC[id].nome).join('') : 'Camere evidenziate');
    case 'merce': { const m = G.inv.merce && G.inv.merce.t === t ? G.inv.merce : null; return t.fatti + '/' + t.carrelli.length + ' · ' + (m ? (m.vuoto ? 'Riporta il vuoto in atrio' : 'Svuota in ' + LOC[m.c.to].nome.toLowerCase()) : 'Prendilo in atrio'); }
    case 'farm': return t.diviso ? (t.posta ? 'Posta agli angolari' : 'Ceste agli angolari') : 'Dividi tra gastro e pneumo';
    case 'parte': return 'Letto ' + t.letto + ' · Ritira in tisaneria';
    case 'prel': return t.fase === 0 ? LOC[t.dove].nome : t.fase === 1 ? 'Computer: prenota ' + t.dest : 'Invia dall\'ATL';
    case 'te': return t.servite.size < nOcc() ? t.servite.size + '/' + nOcc() + ' camere · ' + (G.parcheggio && G.parcheggio.c === 'te' ? 'Carrello davanti a ' + LOC[G.parcheggio.loc].nome.toLowerCase() : G.inv.carrello === 'te' ? 'Carrello con te' : 'Carrello in tisaneria') : 'Riporta il carrello in tisaneria';
    case 'rep': if (t.verso === 'ritira' || (t.verso === 'scambio' && t.fase === 2)) return t.fase === 0 ? 'Ascensore in atrio' : (t.poi === 'Farmaci speciali' || t.cosa === 'Farmaco') ? 'Porta alla caposala in ' + LOC[t.a].corto.toLowerCase() : 'Porta in ' + LOC[t.a].nome.toLowerCase(); return t.fase === 0 ? 'Prendi in ' + LOC[t.da || 'angG'].nome.toLowerCase() : 'Ascensore in atrio';
    case 'atl': return t.fase === 0 ? 'Suona: vai a liberarla' : t.cosa + ' in ' + LOC[t.a].nome.toLowerCase();
    case 'diete': return t.fase === 0 ? 'Stampa al computer' : 'Una per modulo: A-B gastro, C-D pneumo';
    case 'cena': { const c = G.cena; if (!c) return ''; if (!c.preso) return G.min < 270 ? 'Carrello in atrio alle ' + fmtOra(270) : 'Carrello in atrio'; if (c.finito) return 'Riporta il carrello in atrio'; return c.serviti.size + '/' + c.daServire.size + ' letti · Tocca per il foglio'; }
    case 'extra': return 'Letto ' + t.letto + ' · ' + (G.inv.vassoio && G.inv.vassoio.task === t ? 'Portalo in camera' : 'Ritira in atrio');
    case 'spar': return t.ritirate.size < nOcc() ? t.ritirate.size + '/' + nOcc() + ' camere' : 'Riporta il carrello in atrio';
  }
  return '';
}
function aggiornaSchede() {
  const P = G.p;
  $('st1').textContent = P.path ? 'Verso ' + LOC[P.path.to].nome : (G.viaggio ? 'In ' + (G.viaggio.t.rep || 'Cardiologia') : P.loc ? LOC[P.loc].nome : 'In corridoio');
  $('st2').textContent = G.busy > 0 ? 'Al lavoro…' : (P.path ? '' : 'Tocca una destinazione');
  $('barraI').style.width = P.path ? Math.round(100 * P.path.prog / P.path.L) + '%' : '0%';
  const ob = obiettivi();
  document.querySelectorAll('#schede .ds').forEach(b => {
    const id = b.dataset.id, o = ob.get(id);
    b.classList.toggle('tg', o === 'tg'); b.classList.toggle('urg', o === 'urg');
    b.classList.toggle('qui', !P.path && P.loc === id);
    b.classList.toggle('fatto', giroFatto(id));
  });
}
function costruisciSchede() {
  const S = $('gServizi'), C = $('gCamere'); S.innerHTML = ''; C.innerHTML = '';
  SERVIZI.forEach(id => { const b = document.createElement('button'); b.className = 'ds'; b.dataset.id = id; b.textContent = LOC[id].corto; b.onclick = () => vaiA(id); S.appendChild(b); });
  CAMERE.forEach(c => { const b = document.createElement('button'); b.className = 'ds cam' + (c.lato === 'P' ? ' camP' : '') + (occupata(c.id) ? '' : ' vuota'); b.dataset.id = c.id; b.textContent = c.corto; b.onclick = () => vaiA(c.id); C.appendChild(b); });
}
function aggiornaBolle() {
  const box = $('bolle'), now = performance.now(), st = $('stage').getBoundingClientRect();
  FB.bolle = FB.bolle.filter(b => { if (now - b.nato > b.dur) { if (b.el) b.el.remove(); return false; } return true; });
  FB.bolle.forEach((b, i) => {
    if (!b.el) { b.el = document.createElement('div'); b.el.className = 'bolla' + (b.urg ? ' urg' : ''); b.el.textContent = b.text; box.appendChild(b.el); }
    let x, y;
    if (vista() === 'schede' || !G) { x = st.width / 2; y = st.height - 84 - i * 40; }
    else if (vista() === 'tre' && T3.ok) {
      const bw = b.el.offsetWidth || 200, mz = bw / 2 + 6, L = b.loc && LOC[b.loc];
      const p = L ? schermoDi(L.rect[0] + L.rect[2] / 2, L.rect[1] + L.rect[3] / 2, 2.6) : schermoDi(G.p.pos[0], G.p.pos[1], 2.6);
      x = p.dietro ? st.width / 2 : p.x; y = (p.dietro ? 120 : p.y) - i * 40;
      x = Math.max(mz, Math.min(st.width - mz, x)); y = Math.max(120, Math.min(st.height - 140, y));
    }
    else if (vista() === 'corridoio') {
      const bw = b.el.offsetWidth || 200, mz = bw / 2 + 6, sl = b.loc && slotDi(b.loc);
      x = st.width / 2; y = corr.floorY - 262 - i * 40;
      if (sl) { const sx = st.width / 2 + wrapDx(sl.x - corr.px); if (sx > 0 && sx < st.width) x = sx; }
      x = Math.max(mz, Math.min(st.width - mz, x)); y = Math.max(120, y);
    }
    else {
      let p = b.loc && LOC[b.loc] ? [LOC[b.loc].rect[0] + LOC[b.loc].rect[2] / 2, LOC[b.loc].rect[1]] : [G.p.pos[0], G.p.pos[1] - 44];
      x = offX + p[0] * scala; y = offY + p[1] * scala - 4;
      // non sopra il personaggio
      const px = offX + G.p.pos[0] * scala, py = offY + (G.p.pos[1] - 20) * scala;
      const bw = b.el.offsetWidth || 160;
      if (Math.abs(px - x) < bw / 2 + 24 && Math.abs(py - y) < 44) y = py - 50;
      if (i === 1 && FB.bolle[0].el) y = Math.min(y, parseFloat(FB.bolle[0].el.style.top) - 34 || y);
      const mz = (b.el.offsetWidth || 200) / 2 + 6; x = Math.max(mz, Math.min(st.width - mz, x)); y = Math.max(36, y);
    }
    const sc = $('sceltaCam');   // riquadro camere aperto: i messaggi vanno sotto, non nascosti dietro
    if (sc && sc.style.display === 'flex') {
      const inf = $('scInfo');
      if (orizSchermo() && inf) { const r = inf.getBoundingClientRect(); x = r.left - st.left + r.width / 2; y = r.top - st.top + 40 + i * 44; }   // in orizzontale: dentro il riquadro, al centro
      else { const lim = sc.offsetTop + sc.offsetHeight + 46 + i * 40; if (y < lim) y = lim; }
    }
    b.el.style.left = x + 'px'; b.el.style.top = y + 'px';
    b.el.style.opacity = now - b.nato > b.dur - 300 ? '0.5' : '1';
  });
}
function disegnaViaggio() {
  const v = G && G.viaggio; if (!v) return;
  const c = $('vCv').getContext('2d'); c.clearRect(0, 0, 400, 170);
  // corridoio dell'altro reparto
  c.fillStyle = '#16404f'; c.fillRect(0, 0, 400, 150); c.fillStyle = '#1b4556'; c.fillRect(0, 150, 400, 20);
  c.fillStyle = '#0e2c38'; c.fillRect(0, 118, 400, 5);
  const t = Math.min(1, (G.min - v.inizio) / (v.fine - v.inizio)), pas = Math.floor(performance.now() / 170) % 2;
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
  const XA = 150, XB = 254, cartP = !!(v.t && v.t.cosa === 'Cartella' && v.t.verso === 'porta');                       // dove si incontrano, uno di fronte all'altro
  if (v.t && v.t.verso === 'ritira' && t >= 0.22) {           // ritiro: il collega ti porta il pacco
    const chi = PG[v.who], cosa = v.t.cosa.toLowerCase(), cart = cosa === 'cartella', acq = cosa === 'acqua';
    if (t < 0.6) {
      $('vTxt').textContent = 'Vi venite incontro…';
      const k = (t - 0.22) / 0.38;
      sprite(prefs.pg, framePasso(performance.now() / 1000), lerp(40, XA, k), 166 + (pas ? 0 : -3), 150, false, c);
      if (acq) sprite(v.who, 'acqua_carrello', lerp(370, XB + 20, k), 166 + (pas ? 0 : -3), 150, true, c);
      else sprite(v.who, portaPer(cosa), lerp(370, XB, k), 166 + (pas ? 0 : -3), 150, true, c);
    } else if (t < 0.78) {
      $('vTxt').textContent = chi + ' ti dà ' + (cosa === 'cartella' ? 'la cartella' : cosa === 'posta' ? 'la posta' : cosa === 'acqua' ? 'le 32 bottiglie d\'acqua' : 'la scatola del farmaco');
      sprite(prefs.pg, 'riceve', XA, 166, 150, true, c);
      if (acq) sprite(v.who, 'acqua_carrello', XB + 20, 166, 150, true, c); else sprite(v.who, cart ? 'cartellina' : 'riceve', XB, 166, 150, false, c);
    } else {
      $('vTxt').textContent = (cosa === 'cartella' ? 'Cartella ritirata!' : cosa === 'posta' ? 'Posta ritirata!' : cosa === 'acqua' ? 'Acqua caricata sul carrello!' : 'Farmaco ritirato!');
      if (acq) sprite(prefs.pg, 'acqua_carrello', XA, 166, 150, false, c); else sprite(prefs.pg, portaPer(cosa), XA, 166, 150, false, c);
      sprite(v.who, 'saluta', XB + (acq ? 46 : 0), 166, 150, false, c);
    }
    return;
  }
  if (t < 0.22) {
    $('vTxt').textContent = 'In ascensore…';
    const ap = Math.max(0, (t - 0.08) / 0.14) * 52;
    c.fillStyle = '#0b1f28'; c.fillRect(126, 18, 148, 132);
    sprite(prefs.pg, v.t && v.t.verso === 'ritira' ? 'fermo' : cartP ? 'cartellina' : 'riceve', 200, 166, 150, true, c);
    c.fillStyle = '#8d9aa6'; c.fillRect(126, 18, 74 - ap, 132); c.fillRect(200 + ap, 18, 74 - ap, 132);
    c.strokeStyle = '#4c5d64'; c.lineWidth = 3; c.strokeRect(124, 16, 152, 136);
  } else if (t < 0.6) {
    $('vTxt').textContent = 'Vi venite incontro…';
    const k = (t - 0.22) / 0.38, bob = pas ? -3 : 0;
    sprite(prefs.pg, portaPer(v.t && v.t.cosa), lerp(40, XA, k), 166 + bob, 150, false, c);                         // tu, con il pacco, verso destra
    sprite(v.who, framePasso(performance.now() / 1000), lerp(370, XB, k), 166 + (pas ? 0 : -3), 150, true, c);          // il collega, verso sinistra
  } else if (t < 0.78) {
    $('vTxt').textContent = 'Consegna a ' + PG[v.who];
    sprite(prefs.pg, cartP ? 'cartellina' : 'consegna', XA, 166, 150, false, c);                                         // allunghi il pacco
    sprite(v.who, cartP ? 'cartellina' : 'riceve', XB, 166, 150, false, c);                                                // tende le mani
  } else {
    $('vTxt').textContent = 'Consegnato a ' + PG[v.who] + '!';
    sprite(prefs.pg, 'pollice_su', XA - 6, 166, 150, false, c);
    sprite(v.who, cartP ? 'cartellina' : 'riceve', XB, 166, 150, false, c);                                         // lo tiene, girato verso di te
  }
}
setInterval(() => { if (G && G.viaggio) disegnaViaggio(); }, 60);


/* ===== Salvataggio del turno (Riprendi turno) ===== */
const TURNO_KEY = 'sfidaoa_turno_v1', SET_TASK = ['targets', 'servite', 'ritirate'], SET_CENA = ['sulCarrello', 'daServire', 'serviti'];
function salvaTurno() {
  if (!G || G.finito) return;
  try {
    const tid = t => t ? t.id : null, inv = G.inv;
    const dati = {
      v: 1, quando: Date.now(), pg: prefs.pg,
      g: { min: G.min, seq: G.seq, dist: G.dist, kmExtra: G.kmExtra || 0, punti: G.punti, simpatia: G.simpatia, errori: G.errori, ritardi: G.ritardi, modKm: G.modKm || {}, modRit: G.modRit || {}, riserva: G.riserva, bonusTot: G.bonusTot, busy: G.busy, altri: G.altri, collega: G.collega, occ: G.occ, liv: G.liv, inizio: G.inizio, mattino: G.mattino, badge: G.badge, gentile: G.gentile, npc: G.npc, eventi: G.eventi, chiamate: G.chiamate || [], parcheggio: G.parcheggio || null, allena: !!G.allena, errTesti: G.errTesti || [], ritTitoli: G.ritTitoli || [], ariRichiami: G.ariRichiami || 0 },
      p: { loc: G.p.loc, pos: G.p.pos, dir: G.p.dir, libero: !!G.p.libero, verso: G.p.path ? G.p.path.to : null },
      tasks: G.tasks.map(t => { const o = Object.assign({}, t); SET_TASK.forEach(k => { if (t[k] instanceof Set) o[k] = { set: [...t[k]] }; }); return o; }),
      cena: G.cena ? Object.assign({}, G.cena, Object.fromEntries(SET_CENA.map(k => [k, [...G.cena[k]]]))) : null,
      inv: { carrello: inv.carrello, biancheria: inv.biancheria, monouso: inv.monouso,
        pacchi: inv.pacchi.map(p => ({ k: p.k, n: p.n, a: p.a, t: tid(p.t) })),
        merce: inv.merce ? { t: tid(inv.merce.t), vuoto: inv.merce.vuoto } : null,
        provetta: tid(inv.provetta), farmaco: tid(inv.farmaco),
        vassoio: inv.vassoio ? { letto: inv.vassoio.letto, t: tid(inv.vassoio.task), extra: !!inv.vassoio.extra } : null },
      viaggio: G.viaggio ? { t: tid(G.viaggio.t), inizio: G.viaggio.inizio, fine: G.viaggio.fine, who: G.viaggio.who } : null,
      log: FB.log.slice(-80)
    };
    localStorage.setItem(TURNO_KEY, JSON.stringify(dati));
  } catch (e) { }
}
function turnoSalvato() { try { const d = JSON.parse(localStorage.getItem(TURNO_KEY)); return d && d.v === 1 ? d : null; } catch (e) { return null; } }
function cancellaTurno() { try { localStorage.removeItem(TURNO_KEY); } catch (e) { } }
function riprendiTurno() {
  const d = turnoSalvato(); if (!d) return;
  Suono.sblocca();
  prefs.pg = d.pg || prefs.pg;
  nuovaPartita();
  Object.assign(G, d.g);
  if (!d.g.occ) G.occ = null;   // turni salvati prima: tutte le camere occupate
  const byId = {};
  G.tasks = d.tasks.map(o => { const t = Object.assign({}, o); SET_TASK.forEach(k => { if (o[k] && o[k].set) t[k] = new Set(o[k].set); }); byId[t.id] = t; return t; });
  if (d.cena) { G.cena = Object.assign({}, d.cena); SET_CENA.forEach(k => { G.cena[k] = new Set(d.cena[k]); }); }
  const T = id => id ? byId[id] || null : null, iv = d.inv;
  G.inv = { carrello: iv.carrello, biancheria: iv.biancheria, monouso: iv.monouso,
    pacchi: iv.pacchi.map(p => ({ k: p.k, n: p.n, a: p.a, t: T(p.t) })),
    merce: iv.merce && T(iv.merce.t) ? { t: T(iv.merce.t), c: T(iv.merce.t).carrelli[T(iv.merce.t).fatti], vuoto: iv.merce.vuoto } : null,
    provetta: T(iv.provetta), farmaco: T(iv.farmaco),
    vassoio: iv.vassoio ? { letto: iv.vassoio.letto, task: T(iv.vassoio.t), extra: iv.vassoio.extra } : null };
  if (G.inv.carrello === 'merce' && !G.inv.merce) G.inv.carrello = null;
  G.viaggio = d.viaggio && T(d.viaggio.t) ? { t: T(d.viaggio.t), inizio: d.viaggio.inizio, fine: d.viaggio.fine, who: d.viaggio.who } : null;
  const P = G.p, dove = d.p.verso ? null : d.p.loc;
  if (dove && LOC[dove]) { P.loc = dove; P.pos = LOC[dove].door.slice(); } else { P.loc = null; P.pos = d.p.pos; P.libero = true; }
  P.dir = d.p.dir || 'dx'; P.path = null;
  FB.log = d.log || [];
  costruisciSchede(); ['ovPausa', 'ovReg', 'ovFoglio', 'ovPc', 'ovDividi', 'viaggio'].forEach(o => mostraOv(o, false));
  vai('gioco');
  if (G.viaggio) mostraOv('viaggio', true);
  G.pausa = true; mostraOv('ovPausa', true);
  segnaUI();
}
setInterval(() => { if (G && !G.finito && $('gioco').classList.contains('on')) salvaTurno(); }, 4000);
document.addEventListener('pause', salvaTurno, false);
document.addEventListener('visibilitychange', () => { if (document.hidden) salvaTurno(); });
function aggiornaRiprendi() {
  const d = turnoSalvato(), b = $('bRiprendi');
  if (!d) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  b.textContent = 'Riprendi turno · ' + fmtOra(Math.min(d.g.min, 360));
}

/* ===== Fine turno ===== */
// consiglio pratico della caposala sul turno appena finito (si legge toccandola)
function consiglioCaposala(incompleti, stelle, tantiKm) {
  const e = (G.errTesti || []).join(' '), r = G.ritTitoli || [];
  if (/scelta sbagliata|vassoi/i.test(e)) return 'Prima di partire col carrello guarda il foglio variazioni letto per letto: digiuni e dimessi si scartano, chi è in visita va da parte.';
  if (/Destinazione sbagliata/.test(e)) return 'Al computer leggi bene la richiesta prima di prenotare: LAB, MICRO, SIMT o Anatomia patologica.';
  if (/va in (gastro|pneumo)/.test(e)) return 'Farmacia e posta: guarda la lettera, G va in gastro e P in pneumo.';
  if (/disfagic|addensante|solido/i.test(e)) return 'Ai disfagici tutto morbido e con l\'addensante, niente cibo solido.';
  if (G.ariRichiami) return 'Il carrello non lasciarlo in corridoio più di un quarto d\'ora: riportalo al suo posto prima di fare altro.';
  if (r.length) return 'Guarda le scadenze nella lista: fai prima quello che scade prima. Oggi in ritardo: ' + [...new Set(r)].slice(0, 2).join(', ') + '.';
  if (incompleti) return 'Ti è rimasto qualcosa da fare: ogni tanto apri la lista dei compiti e controlla cosa manca.';
  if (G.errori) return 'Qualche errore oggi: prima di consegnare controlla sempre camera e letto.';
  if (tantiKm) return 'Hai camminato tanto: prendi biancheria e monouso per tutte le camere in un giro solo, così risparmi strada.';
  return stelle === 3 ? 'Turno perfetto. Prova il livello dopo, o la Sfida Colazione.' : 'Buon passo: la prossima volta prova a chiudere prima i giri lunghi.';
}
function rigaModuli() {   // in quale modulo hai fatto più strada e più ritardi
  const km = G.modKm || {}, rit = G.modRit || {}, r = [], max = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
  const mk = max(km); if (mk && km[mk] > 0) r.push(['Più strada', 'Modulo ' + mk + ' · ' + fmtKm(km[mk] * M_PER_U / 1000)]);
  const mr = max(rit); if (mr) r.push(['Più ritardi', 'Modulo ' + mr + ' · ' + rit[mr]]);
  return r;
}
function fineTurno() {
  if (G.finito) return; G.finito = true; FB.flushAll(); cancellaTurno();
  const incompleti = taskAperti().length;
  G.punti -= incompleti * 50;
  let stelle = 0;
  if (incompleti === 0 && G.errori === 0 && G.ritardi === 0) stelle = 3;
  else if (incompleti === 0 && G.errori + G.ritardi <= 2) stelle = 2;
  else if (incompleti <= 2) stelle = 1;
  $('fOp').style.display = stelle === 3 && !G.allena ? '' : 'none';
  const badge = [];
  if (G.simpatia > 0) badge.push('Collega d\'oro');
  if (G.badge.prelieviTot && G.badge.prelieviOk === G.badge.prelieviTot) badge.push('Prelievi puntuali');
  if (G.cena && G.cena.finito && G.errori === 0) badge.push('Zero vassoi errati');
  if (stelle === 3) badge.push('Turno perfetto');
  const k = km();
  const fk = 0.6 + 0.4 * nOcc() / 24;
  if (k <= 11.5 * fk && incompleti === 0) badge.push('Passo da veterano');
  const giudizio = k <= 11.5 * fk ? 'Passo da veterano' : k <= 13.5 * fk ? 'Nella media' : 'Ti sei perso come un neoassunto!';
  const rk = 'l' + (G.liv || 1), rec = prefs.record[rk] || 0; const nuovo = !G.allena && G.punti > rec;
  if (nuovo) prefs.record[rk] = G.punti;
  if (!G.allena) {   // le mie statistiche
    prefs.stat = prefs.stat || {}; const st = prefs.stat[rk] = prefs.stat[rk] || { n: 0, best: 0, km: 0, puliti: 0 };
    st.n++; st.best = Math.max(st.best || 0, G.punti); st.km += k; if (incompleti === 0 && G.errori === 0 && G.ritardi === 0) st.puliti++;
  }
  salvaPrefs();
  if (ASSETS.ari) {
    const [img, frase] = stelle === 3 ? ['applaude', 'Ottimo turno, grazie!'] : stelle === 2 ? ['pollice', 'Buon lavoro, grazie!']
      : ['fianchi', G.ritardi > 0 ? 'Oggi qualche ritardo: domani andrà meglio.' : incompleti > 0 ? 'Qualcosa è rimasto da fare: domani andrà meglio.' : 'Troppi errori oggi: domani più attenzione.'];
    const cons = consiglioCaposala(incompleti, stelle, k > 13.5 * fk);
    $('fAri').innerHTML = '<img src="' + ASSETS.ari[img] + '" alt=""><div><b>Caposala</b><span>' + frase + '</span><i class="ariTocca">Toccami per un consiglio</i></div>';
    $('fAri').onclick = () => { const sp = $('fAri').querySelector('span'), i = $('fAri').querySelector('i'); if (i) { sp.textContent = cons; i.remove(); Suono.play('tocco'); } };
  }
  $('fTit').textContent = G.allena ? 'Fine allenamento' : stelle === 3 ? 'Turno perfetto!' : 'Fine turno · ' + fmtOra(360);
  $('fClass').style.display = G.allena ? 'none' : ''; $('fAllena').style.display = G.allena ? '' : 'none';
  $('fStelle').textContent = '★'.repeat(stelle) + '☆'.repeat(3 - stelle);
  $('fRis').innerHTML = [['Punti', G.punti + (nuovo ? ' · Record' : '')], ['Errori', G.errori], ['Ritardi', G.ritardi], ['Compiti non finiti', incompleti], ['Simpatia', G.simpatia], ['Km percorsi', fmtKm(k)], ['Bonus tempo', G.bonusTot + ' s']].concat(rigaModuli()).map(r => '<span>' + r[0] + '</span><b>' + r[1] + '</b>').join('');
  vistaCl = 'tel'; mostraClassifica(G.liv || 1, null); $('fNome').value = prefs.nome || ''; $('fSalva').disabled = false; $('fSalva').textContent = 'Salva';
  G.salvato = false; nomeFisso(); if (!G.allena && prefs.nome) salvaRisultato(prefs.nome);
  $('fSfida').innerHTML = G.allena ? '' : htmlSfida('turno', G.liv || 1, G.punti);
  controllaMedaglie();
  $('fBadge').innerHTML = '<div class="mut" style="font-size:16px;margin:4px 0 8px">' + giudizio + '</div>' + badge.map(b => '<span class="badge">' + b + '</span>').join('');
  Suono.play('giro');
  setTimeout(() => vai('fine', true), 900);
}

/* ===== Schermate e navigazione ===== */
const pila = [];
function vai(id, sostituisci) {
  if (id !== 'gioco') orizzontale(false);
  if (id === 'corsa' && typeof Corsa !== 'undefined') Corsa.apri();
  if (id !== 'corsa' && typeof Corsa !== 'undefined') Corsa.esci();
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  if (sostituisci && pila.length) pila[pila.length - 1] = id; else pila.push(id);
  if (id === 'menu') { costruisciMenuPg(); pila.length = 1; pila[0] = 'menu'; aggiornaRiprendi(); costruisciViste('visteMenu', true); }
  if (id === 'scelta') costruisciScelta();
  if (id === 'livelli') costruisciLivelli();
  if (id === 'menu') { mostraSfidaIn(); menuClassifica(); }
  if (id === 'stat') costruisciStatistiche();
  if (id === 'pose') costruisciPose();
  if (id === 'sino' && typeof Sino !== 'undefined') Sino.apri();
  if (id !== 'sino' && typeof Sino !== 'undefined') Sino.esci();
  if (id === 'impo') aggiornaSw();
  if (id === 'come') costruisciViste('visteCome', false);
  if (id === 'agg' && window.costruisciAggiornamenti) costruisciAggiornamenti();
  if (id === 'impo' && window.aggiornaInfoVersione) aggiornaInfoVersione();
  if (id === 'colaz' && typeof Colaz !== 'undefined') Colaz.apri();
  if (id === 'gioco') { ridimensiona(); applicaVista(); }
}
function indietro() {
  if ($('sceltaCam') && $('sceltaCam').style.display === 'flex') { chiudiSceltaCamera(); return; }
  if (document.getElementById('agScheda') || document.getElementById('agFascia')) { if (window.ignoraAggiornamento) ignoraAggiornamento(); return; }
  if (typeof Colaz !== 'undefined' && Colaz.indietro()) return;
  if (typeof Corsa !== 'undefined' && Corsa.indietro()) return;
  if (G && $('gioco').classList.contains('on')) {
    if ($('ovReg').classList.contains('on')) { mostraOv('ovReg', false); return; }
    if ($('ovFoglio').classList.contains('on')) { mostraOv('ovFoglio', false); FB.flush('scarta'); return; }
    if ($('ovDividi').classList.contains('on')) { mostraOv('ovDividi', false); G.pcAperto = false; return; }
    if ($('ovPc').classList.contains('on')) { mostraOv('ovPc', false); G.pcAperto = false; return; }
    if ($('ovPausa').classList.contains('on')) { riprendi(); return; }
    if (!G.finito) { pausa(); return; }
  }
  if (pila.length > 1) { pila.pop(); vai(pila.pop()); return; }
  if (navigator.app && navigator.app.exitApp) navigator.app.exitApp();
}
document.addEventListener('backbutton', e => { e.preventDefault(); indietro(); }, false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') indietro(); });
function pausa() { if (!G || G.finito) return; G.pausa = true; mostraOv('ovPausa', true); }
function riprendi() { G.pausa = false; mostraOv('ovPausa', false); }
document.addEventListener('pause', pausa, false);
document.addEventListener('visibilitychange', () => { if (document.hidden && G && $('gioco').classList.contains('on')) pausa(); });

function costruisciMenuPg() {
  const box = $('menuPg'); box.innerHTML = '';
  Object.keys(PG).forEach(k => {
    const b = document.createElement('button'); b.className = 'mpg' + (k === prefs.pg ? ' sel' : '');
    b.innerHTML = '<img src="avatar-' + k + '.webp" alt="">' + PG[k];
    b.onclick = () => { if (prefs.pg === k) return; prefs.pg = k; salvaPrefs(); Suono.sblocca(); Suono.play('tocco'); costruisciMenuPg(); };
    box.appendChild(b);
  });
}
function costruisciScelta() {
  const box = $('pgs'); box.innerHTML = '';
  Object.keys(PG).forEach(k => {
    const b = document.createElement('button'); b.className = 'pg' + (prefs.pg === k ? ' sel' : '');
    b.innerHTML = '<img src="avatar-' + k + '.webp" alt="">' + PG[k];
    b.onclick = () => { prefs.pg = k; Suono.sblocca(); Suono.play('tocco'); costruisciScelta(); };
    box.appendChild(b);
  });
}
const NOMI_LIV = ['Pomeriggio tranquillo', 'Pomeriggio pieno', 'Turno mattutino', 'Mattino pieno', 'Master'];
// schermata di controllo delle pose: 5 tocchi sul titolo delle statistiche
(() => { let n = 0, t0 = 0; const el = $('statTit'); if (el) el.addEventListener('click', () => { const t = Date.now(); n = t - t0 < 1500 ? n + 1 : 1; t0 = t; if (n >= 5) { n = 0; vai('pose'); } }); })();
function costruisciPose() {
  const box = $('poseBox'); box.innerHTML = '';
  Object.keys(sheets).forEach(who => {
    const im = sheets[who], col = 6, cw = 56, ch = 86, rig = Math.ceil(POSE.length / col);
    const tit = document.createElement('div'); tit.style.cssText = 'font-weight:800;font-size:17px'; tit.textContent = PG[who] + (im.nuove ? '' : ' · camminata e consegne nuove: mancano'); box.appendChild(tit);
    const c = document.createElement('canvas'); c.width = col * cw * 2; c.height = rig * ch * 2; c.style.cssText = 'width:100%;background:#2a5566;border-radius:12px';
    const g = c.getContext('2d'); g.scale(2, 2); g.font = '7.5px system-ui'; g.textAlign = 'center'; g.fillStyle = '#cfe3ea';
    POSE.forEach((p, i) => {
      const x = (i % col) * cw + cw / 2, y = Math.floor(i / col) * ch;
      const nuova = /^(passo|porta)_/.test(p);
      if (nuova && !im.nuove) { g.fillStyle = '#e8735a'; g.fillText('manca', x, y + 40); }
      else { const j = POSE.indexOf(p); g.drawImage(im, (j % 4) * CW, Math.floor(j / 4) * CH, CW, CH, x - 43, y + 2, 86, 74); }
      const fuori = false;
      g.fillStyle = fuori ? '#e8735a' : '#cfe3ea'; g.fillText(fuori ? 'non usata' : p.replace(/_/g, ' '), x, y + ch - 3);
    });
    box.appendChild(c);
  });
}
function costruisciStatistiche() {
  const box = $('statList'); box.innerHTML = '';
  const prese = prefs.medaglie || {}, md = document.createElement('div'); md.className = 'statCard';
  md.innerHTML = '<div class="statTit">Medaglie · ' + MEDAGLIE.filter(m => prese[m[0]]).length + ' di ' + MEDAGLIE.length + '</div><div class="medGr">' +
    MEDAGLIE.map(m => '<div class="med' + (prese[m[0]] ? '' : ' off') + '">' + ICONA_MED(!!prese[m[0]]) + '<b>' + m[1] + '</b><span>' + m[2] + '</span></div>').join('') + '</div>';
  box.appendChild(md);
  NOMI_LIV.forEach((nome, i) => {
    const st = (prefs.stat || {})['l' + (i + 1)], d = document.createElement('div'); d.className = 'statCard';
    d.innerHTML = '<div class="statTit"><b>' + (i + 1) + '</b>' + nome + '</div>' + (st && st.n
      ? '<div class="statGr"><span>Turni giocati</span><i>' + st.n + '</i><span>Punteggio migliore</span><i>' + st.best + '</i><span>Km fatti</span><i>' + fmtKm(st.km) + '</i><span>Senza errori</span><i>' + st.puliti + '</i></div>'
      : '<div class="mut" style="font-size:14px">Non ancora giocato</div>');
    box.appendChild(d);
  });
  const extra = [['Sfida Colazione · Facile', 'cz_facile'], ['Sfida Colazione · Normale', 'cz_normale'], ['Sfida Colazione · Difficile', 'cz_difficile'], ['Vassoio Giusto?', 'sino']];
  extra.forEach(([nome, k]) => {
    const st = (prefs.stat || {})[k], d = document.createElement('div'); d.className = 'statCard';
    d.innerHTML = '<div class="statTit"><b class="' + (k === 'sino' ? 'v' : 'c') + '">' + (k === 'sino' ? '?' : 'C') + '</b>' + nome + '</div>' + (st && st.n
      ? '<div class="statGr"><span>Partite</span><i>' + st.n + '</i><span>Punteggio migliore</span><i>' + st.best + '</i><span>' + (k === 'sino' ? 'Risposte giuste' : 'Giri senza errori') + '</span><i>' + st.puliti + '</i></div>'
      : '<div class="mut" style="font-size:14px">Non ancora giocato</div>');
    box.appendChild(d);
  });
}
const MEDAGLIE = [
  ['primo', 'Primo Turno', 'Finisci un turno', st => tot(st, 'n') >= 1],
  ['pulito', 'Turno Pulito', 'Un turno senza errori né ritardi', st => tot(st, 'puliti') >= 1],
  ['dieci', 'Dieci Puliti', '10 turni senza errori', st => tot(st, 'puliti') >= 10],
  ['km', '100 Km', '100 km percorsi in reparto', st => tot(st, 'km') >= 100],
  ['master', 'Master', 'Finisci il livello Master', st => !!(st.l5 && st.l5.n)],
  ['masterp', 'Master Pulito', 'Il Master senza errori', st => !!(st.l5 && st.l5.puliti)],
  ['colaz', 'Colazione da Veterano', 'Un giro di colazione senza errori', st => ['cz_facile', 'cz_normale', 'cz_difficile'].some(k => st[k] && st[k].puliti)],
  ['colazd', 'Colazione Difficile', 'Il Difficile senza errori', st => !!(st.cz_difficile && st.cz_difficile.puliti)],
  ['serie', 'Serie da 10', '10 risposte giuste di fila a Vassoio Giusto?', st => !!(st.sino && st.sino.serie >= 10)],
  ['sino', 'Occhio Esperto', '200 punti a Vassoio Giusto?', st => !!(st.sino && st.sino.best >= 200)],
  ['re', 'Primo della Settimana', 'Primo in classifica tra colleghi a fine settimana', st => !!st.vintoSett]
];
function tot(st, c) { let n = 0; for (let i = 1; i <= 5; i++) { const x = st['l' + i]; if (x) n += x[c] || 0; } return n; }
function controllaMedaglie() {
  const st = prefs.stat || {}, prese = prefs.medaglie = prefs.medaglie || {}; const nuove = [];
  MEDAGLIE.forEach(m => { if (!prese[m[0]] && m[3](st)) { prese[m[0]] = Date.now(); nuove.push(m[1]); } });
  if (nuove.length) { salvaPrefs(); setTimeout(() => { Suono.play('giro'); mostraMedaglia(nuove); }, 900); }
}
function mostraMedaglia(nomi) {
  let el = $('medToast'); if (!el) { el = document.createElement('div'); el.id = 'medToast'; document.body.appendChild(el); }
  el.innerHTML = ICONA_MED(true) + '<div><div style="font-size:13px;opacity:.8">Nuova medaglia</div><b>' + nomi.join(' · ') + '</b></div>'; el.className = 'on';
  clearTimeout(el._t); el._t = setTimeout(() => { el.className = ''; }, 3500);
}
const ICONA_MED = on => '<svg viewBox="0 0 40 48" width="34" height="40"><path d="M12 2h6l4 14h-6zM28 2h-6l-4 14h6z" fill="' + (on ? '#7d6bd0' : '#3a4a52') + '"/><circle cx="20" cy="30" r="14" fill="' + (on ? '#f2c230' : '#3a4a52') + '" stroke="' + (on ? '#b8891a' : '#2b3940') + '" stroke-width="3"/><path d="M20 22l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z" fill="' + (on ? '#fff6d0' : '#4b5a62') + '"/></svg>';
function segnaStat(k, punti, puliti) { prefs.stat = prefs.stat || {}; const st = prefs.stat[k] = prefs.stat[k] || { n: 0, best: 0, puliti: 0 }; st.n++; st.best = Math.max(st.best, punti); st.puliti += puliti; salvaPrefs(); }
function costruisciLivelli() {
  const L = $('livList'); L.innerHTML = '';
  const h = document.createElement('h2'); h.style.userSelect = 'none'; h.textContent = prefs.tuttiLiv ? 'Livelli · Tutti aperti' : 'Livelli'; L.appendChild(h);
  let tocchi = 0, tt = 0;   // 5 tocchi rapidi sul titolo: apre tutti i livelli
  h.onclick = () => { clearTimeout(tt); tt = setTimeout(() => { tocchi = 0; }, 900); if (++tocchi < 5) return; tocchi = 0; prefs.tuttiLiv = !prefs.tuttiLiv; salvaPrefs(); Suono.sblocca(); Suono.play(prefs.tuttiLiv ? 'giro' : 'tocco'); costruisciLivelli(); };
  // [numero, titolo, descrizione, pronto (già giocabile)]
  const liv = [['1', 'Pomeriggio tranquillo', '14:30–20:30 · 10 camere', true], ['2', 'Pomeriggio pieno', '18 camere · CAD e farmaci da ritirare', true], ['3', 'Turno mattutino', '7:45–13:45 · Colazione, diete, posta, CAD', true], ['4', 'Mattino pieno', '24 camere · Cartelle, dimissioni, centro stampa', true], ['5', 'Master', 'Tutto il reparto · Farmaci speciali e acqua dalla cucina', true]];
  liv.forEach(([n, t, s, pronto], i) => {
    const aperto = i === 0 || prefs.tuttiLiv || (prefs.record['l' + i] || 0) > 0, ok = aperto && pronto;
    const b = document.createElement('button'); b.className = 'liv' + (ok ? '' : ' lock');
    const rec = prefs.record['l' + n];
    b.innerHTML = '<div class="n">' + n + '</div><div><div class="t">' + t + '</div><div class="s">' + (ok ? s + (rec ? ' · Record ' + rec : '') : aperto ? 'In arrivo' : 'Bloccato') + '</div></div>';
    if (ok) b.onclick = () => avviaGioco(+n);
    L.appendChild(b);
  });
  const al = document.createElement('div'); al.className = 'riga allena';
  al.innerHTML = '<div><div>Allenamento</div><div class="mut" style="font-size:13px">Tempo più lento, niente ritardi. Non conta per record e classifica</div></div><div class="sw' + (prefs.allena ? ' on' : '') + '"></div>';
  al.onclick = () => { prefs.allena = !prefs.allena; salvaPrefs(); Suono.sblocca(); Suono.play('tocco'); costruisciLivelli(); };
  L.appendChild(al);
}
function avviaGioco(liv) { Suono.sblocca(); cancellaTurno(); nuovaPartita(liv); G.allena = !!prefs.allena; costruisciSchede(); ['ovPausa', 'ovReg', 'ovFoglio', 'ovPc', 'ovDividi', 'viaggio'].forEach(o => mostraOv(o, false)); vai('gioco'); FB.say(G.mattino ? 'Turno del mattino: buon lavoro!' : G.liv === 2 ? 'Pomeriggio pieno: 18 camere' : 'Turno pomeridiano: buon lavoro!', 'atrio'); if (G.allena) FB.say('Allenamento: tempo più lento, niente ritardi', 'atrio'); segnaUI(); }
function applicaVista() {
  const v = vista();
  $('schede').classList.toggle('on', v === 'schede'); cv.style.display = (v === 'schede' || v === 'tre') ? 'none' : 'block';
  ['tre', 'mini3', 'joy3', 'zoom3', 'centra3'].forEach(id => { $(id).style.display = v === 'tre' ? '' : 'none'; });
  $('bVista').innerHTML = {
    mappa: '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
    corridoio: '<svg viewBox="0 0 24 24"><path d="M2 20h20"/><rect x="4" y="7" width="5" height="13"/><rect x="15" y="7" width="5" height="13"/><path d="M11 20V11"/></svg>',
    schede: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>',
    tre: '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>'
  }[v];
  $('bMuto').innerHTML = prefs.muto
    ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/></svg>';
  if (v === 'mappa' || v === 'corridoio') ridimensiona(); else posizionaAzioni();
  $('gioco').classList.toggle('v3', v === 'tre');
  orizzontale(v === 'tre' && $('gioco').classList.contains('on'));
  if (v === 'tre' && typeof ridimensionaTre === 'function') ridimensionaTre();
  { const sc = $('sceltaCam'); if (sc && sc.style.display === 'flex') { sceltaCamera(scLista); aggiornaSceltaCamera(); } }
  segnaUI();
}
// 3D in orizzontale a schermo intero (solo telefono/tablet); le altre viste restano in verticale
let orizOn = null;
function orizzontale(on) {
  if (!matchMedia('(pointer:coarse)').matches || on === orizOn) return;
  orizOn = on;
  try {
    const de = document.documentElement;
    if (on && !document.fullscreenElement && de.requestFullscreen) de.requestFullscreen().catch(() => { });
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { });
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock(on ? 'landscape' : 'portrait').catch(() => { });
  } catch (e) { }
}
window.addEventListener('resize', () => { if (G && vista() === 'tre' && typeof ridimensionaTre === 'function') setTimeout(ridimensionaTre, 120); });
function costruisciViste(boxId, scegli) {
  const box = $(boxId); box.innerHTML = '';
  VISTE.forEach(v => {
    const b = document.createElement('button'); b.className = 'vi' + (scegli && vista() === v ? ' sel' : '');
    b.innerHTML = (THUMB[v] ? '<img src="' + THUMB[v] + '" alt="">' : '') + NOMI_VISTA[v];
    if (scegli) b.onclick = () => { prefs.vista = v; salvaPrefs(); Suono.sblocca(); Suono.play('tocco'); costruisciViste(boxId, true); };
    else b.style.pointerEvents = 'none';
    box.appendChild(b);
  });
}
function aggiornaSw() {
  costruisciViste('viste', true);
  document.querySelectorAll('.sw').forEach(s => { const k = s.dataset.k; s.classList.toggle('on', k === 'suoni' ? !prefs.muto : !!prefs[k]); });
}
document.querySelectorAll('.riga').forEach(r => r.querySelector('.sw') && r.addEventListener('click', () => {
  const k = r.querySelector('.sw').dataset.k;
  if (k === 'suoni') prefs.muto = !prefs.muto; else prefs[k] = !prefs[k];
  salvaPrefs(); aggiornaSw(); Suono.sblocca(); Suono.play('tocco');
  if (k === 'vibra' && prefs.vibra && navigator.vibrate) try { navigator.vibrate(60); } catch (e) { }
}));
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Suono.sblocca(); vai(b.dataset.go); }));
$('pgOk').onclick = () => { salvaPrefs(); vai('menu'); };
$('telOk').onclick = rispondi;
// Classifica sul telefono: chi gioca scrive il nome a fine turno, i migliori 10 per livello
const CL_WEB = 'https://turnup.trovareparti.workers.dev/api/sfida/classifica';
let vistaCl = 'tel', clWeb = null, clMio = null;
function righeCl(L, eMio) { return L.slice(0, 10).map((r, i) => '<div class="clRiga' + (eMio(r) ? ' io' : '') + '"><b>' + (i + 1) + '</b><span>' + String(r.nome).replace(/</g, '') + '</span><i>' + r.punti + '</i></div>').join(''); }
function mostraClassifica(liv, mio) {
  if (mio) clMio = mio;
  document.querySelectorAll('#fClass [data-cl]').forEach(b => b.classList.toggle('sel', b.dataset.cl === vistaCl));
  const tit = '<div class="mut" style="font-size:14px">Livello ' + liv + (vistaCl === 'web' ? ' · Di sempre' : vistaCl === 'sett' ? ' · Questa settimana (riparte il lunedì)' : ' · Sul telefono') + '</div>';
  if (vistaCl === 'tel') {
    const L = (prefs.classifica || {})['l' + liv] || [];
    $('fLista').innerHTML = tit + (L.length ? righeCl(L, r => r === mio) : '<div class="mut" style="font-size:14px">Ancora vuota: scrivi il tuo nome e salva</div>');
    return;
  }
  const disegna = d => {
    if (!d) { $('fLista').innerHTML = tit + '<div class="mut" style="font-size:14px">Serve internet per vedere la classifica dei colleghi</div>'; return; }
    const nm = (prefs.nome || '').toLowerCase();
    let h = d.lista.length ? righeCl(d.lista, r => nm && r.nome.toLowerCase() === nm) : '<div class="mut" style="font-size:14px">Ancora vuota: sii il primo</div>';
    const i = nm ? d.lista.findIndex(r => r.nome.toLowerCase() === nm) : -1;
    if (i >= 10) h += '<div class="clRiga io"><b>' + (i + 1) + '</b><span>' + d.lista[i].nome.replace(/</g, '') + '</span><i>' + d.lista[i].punti + '</i></div>';
    $('fLista').innerHTML = tit + h;
  };
  const ch = vistaCl + liv;
  if (clWeb && clWeb[ch]) { disegna(clWeb[ch]); return; }
  $('fLista').innerHTML = tit + '<div class="mut" style="font-size:14px">Caricamento…</div>';
  const vv = vistaCl;
  fetch(CL_WEB + '?liv=' + liv + (vv === 'sett' ? '&sett=1' : ''), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(d => { if (d && d.lista) { clWeb = clWeb || {}; clWeb[vv + liv] = d; } if (vistaCl === vv) disegna(d && d.lista ? d : null); });
}
document.querySelectorAll('#fClass [data-cl]').forEach(b => b.onclick = () => { vistaCl = b.dataset.cl; Suono.play('tocco'); mostraClassifica(G ? G.liv || 1 : 1, clMio); });
function nomeFisso() {   // nome fisso per la classifica: chiesto una volta sola
  const fx = !!prefs.nome;
  $('fNomeRiga').style.display = fx ? 'none' : 'flex'; $('fFisso').style.display = fx ? 'flex' : 'none';
  if (fx) $('fFissoNome').textContent = prefs.nome;
}
$('fCambia').onclick = () => { $('fNomeRiga').style.display = 'flex'; $('fFisso').style.display = 'none'; $('fNome').value = prefs.nome || ''; $('fSalva').disabled = false; $('fSalva').textContent = 'Salva'; $('fNome').focus(); };
$('fSalva').onclick = () => salvaRisultato($('fNome').value.trim().slice(0, 14));
function salvaRisultato(nome) {
  if (!nome || !G) { $('fNome').focus(); return; }
  const cambio = prefs.nome && nome !== prefs.nome;
  if (G.salvato && !cambio) return; G.salvato = true;
  const k = 'l' + (G.liv || 1); prefs.classifica = prefs.classifica || {}; const L = prefs.classifica[k] = prefs.classifica[k] || [];
  const r = { nome, punti: G.punti, pg: prefs.pg, data: Date.now() }; L.push(r); L.sort((a, b) => b.punti - a.punti); L.splice(10);
  prefs.nome = nome; salvaPrefs(); Suono.play('giro');
  $('fSalva').disabled = true; $('fSalva').textContent = 'Salvato'; mostraClassifica(G.liv || 1, r);
  // anche nella classifica tra colleghi (se c'è internet)
  const liv = G.liv || 1; prefs.ultimoCl = liv; salvaPrefs();
  fetch(CL_WEB, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liv, nome, punti: r.punti, pg: prefs.pg }) })
    .then(x => x.ok ? x.json() : null).catch(() => null)
    .then(d => { if (d && d.lista) { clWeb = { ['web' + liv]: { lista: d.lista }, ['sett' + liv]: { lista: d.sett || [] } }; if (vistaCl !== 'tel') mostraClassifica(liv, r); } else FB.say('Senza internet: salvato solo sul telefono', null); });
  nomeFisso();
}
/* classifica tra colleghi per Sfida Colazione (6, 7, 8) e Vassoio Giusto? (9) */
const LIV_WEB = { facile: 6, normale: 7, difficile: 8, sino: 9, corsa_pomeriggio: 10, corsa_mattino: 11, corsa_master: 12 };
function classificaMini(box, chiave, punti) {
  const liv = LIV_WEB[chiave]; if (!liv || !box) return; prefs.ultimoCl = liv;
  const nm = (prefs.nome || '').toLowerCase();
  const disegna = d => {
    if (!d) { box.innerHTML = '<div class="mut" style="font-size:14px">Classifica tra colleghi: serve internet</div>'; return; }
    const i = nm ? d.lista.findIndex(x => x.nome.toLowerCase() === nm) : -1;
    box.innerHTML = '<div class="mut" style="font-size:14px">Questa settimana tra colleghi</div>' + (d.lista.length ? righeCl(d.lista.slice(0, 5), x => nm && x.nome.toLowerCase() === nm) : '<div class="mut" style="font-size:14px">Ancora vuota</div>') +
      (i >= 5 ? '<div class="clRiga io"><b>' + (i + 1) + '</b><span>' + d.lista[i].nome.replace(/</g, '') + '</span><i>' + d.lista[i].punti + '</i></div>' : '');
  };
  if (!prefs.nome) {   // prima volta: chiede il nome
    box.innerHTML = '<div class="mut" style="font-size:14px">Scrivi il tuo nome per la classifica tra colleghi</div><div style="display:flex;gap:8px"><input maxlength="14" placeholder="Il tuo nome" autocomplete="off" class="cmNome"><button class="btn" style="flex:0 0 110px;font-size:17px">Salva</button></div>';
    box.querySelector('button').onclick = () => { const n = box.querySelector('input').value.trim().slice(0, 14); if (!n) return; prefs.nome = n; salvaPrefs(); classificaMini(box, chiave, punti); };
    return;
  }
  box.innerHTML = '<div class="mut" style="font-size:14px">Tra colleghi · Caricamento…</div>';
  fetch(CL_WEB, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liv, nome: prefs.nome, punti, pg: prefs.pg }) })
    .then(x => x.ok ? x.json() : null).catch(() => null).then(d => disegna(d && d.lista ? { lista: d.sett || d.lista } : null));
}

/* ===== Sfida a un collega: link su WhatsApp, chi lo apre gioca per battere il punteggio ===== */
const SFIDA_URL = 'https://massimiliano1965.github.io/SfidaOA/';
const NOMI_GIOCO = { turno: l => 'nel livello ' + l + ' (' + NOMI_LIV[l - 1] + ')', colaz: l => 'nella Sfida Colazione (' + l + ')', sino: () => 'a Vassoio Giusto?' };
let sfidaIn = null, sfidaAttiva = null;
try {
  const q = new URLSearchParams(location.search).get('sfida');
  if (q) { const [g, l, p, ...n] = q.split('|'); if (NOMI_GIOCO[g] && +p >= 0) sfidaIn = { g, l: g === 'turno' ? Math.min(5, Math.max(1, +l || 1)) : l, p: +p, nome: n.join('|').replace(/[<>&]/g, '').slice(0, 14) || 'Un collega' }; }
} catch (e) { }
function sfidaCollega(g, l, punti) {
  const chi = prefs.nome || 'Un collega';
  const link = SFIDA_URL + '?sfida=' + encodeURIComponent([g, l, punti, chi].join('|'));
  const testo = chi + ' ti sfida a Sfida OA: ' + punti + ' punti ' + NOMI_GIOCO[g](l) + '. Riesci a fare meglio? ' + link;
  const wa = 'https://wa.me/?text=' + encodeURIComponent(testo);
  if (window.cordova) window.open(wa, '_system'); else window.open(wa, '_blank');
}
function htmlSfida(g, l, punti) {
  let h = '';
  if (sfidaAttiva && sfidaAttiva.g === g && String(sfidaAttiva.l) === String(l)) {
    const d = punti - sfidaAttiva.p;
    h += '<div class="sfEsito ' + (d > 0 ? 'si' : 'no') + '">' + (d > 0 ? 'Hai battuto ' + sfidaAttiva.nome + ' di ' + d + ' punti!' : sfidaAttiva.nome + ' resta davanti: ' + sfidaAttiva.p + ' punti contro ' + punti) + '</div>';
    sfidaAttiva = null;
  }
  return h + '<button class="btn sfBtn" data-sf="' + g + '|' + l + '|' + punti + '">Sfida un Collega</button>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-sf]'); if (!b) return; const [g, l, p] = b.dataset.sf.split('|'); Suono.play('tocco'); sfidaCollega(g, l, +p); });
/* ===== Classifica nel menu: primi 3 della settimana e premio al primo della settimana scorsa ===== */
const NOMI_CL = [, 'Pomeriggio Tranquillo', 'Pomeriggio Pieno', 'Turno Mattutino', 'Mattino Pieno', 'Master', 'Colazione Facile', 'Colazione Normale', 'Colazione Difficile', 'Vassoio Giusto?', 'Corsa · Pomeriggio', 'Corsa · Mattino', 'Corsa · Master'];
let menuDati = null, menuOra = 0, menuGioco = 0;
function menuClassifica(ridisegna) {
  const box = $('menuCl'); if (!box) return;
  const disegna = () => {
    const d = menuDati; if (!d) { box.style.display = 'none'; return; }
    const giochi = Object.keys(d.sett).map(Number).sort((a, b) => a - b);
    if (!giochi.length) { box.style.display = ''; box.innerHTML = '<div class="mut" style="font-size:14px">Classifica della settimana: ancora vuota, sii il primo</div>'; return; }
    if (!giochi.includes(menuGioco)) menuGioco = giochi.includes(prefs.ultimoCl) ? prefs.ultimoCl : giochi[0];
    const nm = (prefs.nome || '').toLowerCase(), v = d.prec[menuGioco];
    box.style.display = '';
    box.innerHTML = '<div class="mcTesta">' + (giochi.length > 1 ? '<button class="mcF" data-d="-1">‹</button>' : '') + '<div><div class="mut" style="font-size:13px">Primi della settimana</div><b>' + NOMI_CL[menuGioco] + '</b></div>' + (giochi.length > 1 ? '<button class="mcF" data-d="1">›</button>' : '') + '</div>'
      + righeCl(d.sett[menuGioco].slice(0, 3), r => nm && r.nome.toLowerCase() === nm)
      + (v ? '<div class="mut" style="font-size:13px">Settimana scorsa: primo ' + String(v.nome).replace(/</g, '') + ' con ' + v.punti + '</div>' : '');
    box.querySelectorAll('.mcF').forEach(b => b.onclick = () => { const i = giochi.indexOf(menuGioco); menuGioco = giochi[(i + Number(b.dataset.d) + giochi.length) % giochi.length]; Suono.play('tocco'); disegna(); });
  };
  if (menuDati && Date.now() - menuOra < 120000) { disegna(); return; }
  fetch(CL_WEB + '?menu=1', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null).then(d => {
    if (d && d.sett) { menuDati = d; menuOra = Date.now(); premioSettimana(d); }
    disegna();
  });
}
function premioSettimana(d) {   // se a fine settimana eri primo in un gioco, medaglia (una volta per settimana e gioco)
  const nm = (prefs.nome || '').toLowerCase(); if (!nm) return;
  prefs.premi = prefs.premi || {}; const vinti = [];
  Object.keys(d.prec).forEach(l => { const k = d.prima + ':' + l; if (d.prec[l].nome.toLowerCase() === nm && !prefs.premi[k]) { prefs.premi[k] = 1; vinti.push(NOMI_CL[l]); } });
  if (!vinti.length) return;
  prefs.stat = prefs.stat || {}; prefs.stat.vintoSett = (prefs.stat.vintoSett || 0) + vinti.length; salvaPrefs();
  setTimeout(() => { Suono.play('giro'); mostraMedaglia(['Primo della settimana: ' + vinti.join(', ')]); controllaMedaglie(); }, 600);
}
function mostraSfidaIn() {
  const box = $('sfidaIn'); if (!box) return;
  if (!sfidaIn) { box.style.display = 'none'; return; }
  box.style.display = 'flex';
  box.innerHTML = '<div><b>' + sfidaIn.nome + ' ti sfida!</b></div><div class="mut" style="font-size:15px">' + sfidaIn.p + ' punti ' + NOMI_GIOCO[sfidaIn.g](sfidaIn.l) + '</div><div style="display:flex;gap:8px"><button class="btn" id="sfNo" style="flex:1">Più Tardi</button><button class="btn ok" id="sfSi" style="flex:1">Accetta</button></div>';
  $('sfNo').onclick = () => { sfidaIn = null; mostraSfidaIn(); };
  $('sfSi').onclick = () => {
    Suono.sblocca(); sfidaAttiva = sfidaIn; sfidaIn = null; mostraSfidaIn();
    if (sfidaAttiva.g === 'turno') avviaGioco(sfidaAttiva.l);
    else if (sfidaAttiva.g === 'sino') { vai('sino'); $('snVia').click(); }
    else { vai('colaz'); const i = ['facile', 'normale', 'difficile'].indexOf(sfidaAttiva.l); const b = document.querySelectorAll('#czLiv .liv')[Math.max(0, i)]; if (b) b.click(); }
  };
}
$('inv').onclick = () => { if ($('gioco').classList.contains('v3')) { $('sotto').classList.toggle('aperto'); Suono.play('tocco'); } };
$('bVista').onclick = () => { let i = (VISTE.indexOf(vista()) + 1) % VISTE.length; if (VISTE[i] === 'tre' && typeof T3 !== 'undefined' && T3.fallito) i = 0; prefs.vista = VISTE[i]; salvaPrefs(); applicaVista(); FB.say('Vista: ' + NOMI_VISTA[vista()], null); };
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { Suono.sblocca(); indietro(); }));
$('bMuto').onclick = () => { prefs.muto = !prefs.muto; salvaPrefs(); Suono.sblocca(); applicaVista(); };
$('bPausa').onclick = pausa;
$('pRiprendi').onclick = riprendi;
$('pEsci').onclick = () => { salvaTurno(); mostraOv('ovPausa', false); G = null; vai('menu'); };
$('bRiprendi').onclick = riprendiTurno;
$('pReg').onclick = () => { $('regList').innerHTML = FB.log.slice().reverse().map(r => '<div><b>' + r.ora + '</b>' + r.text + '</div>').join('') || '<div>Ancora niente.</div>'; mostraOv('ovReg', true); };
$('regChiudi').onclick = () => mostraOv('ovReg', false);
$('fChiudi').onclick = () => { mostraOv('ovFoglio', false); FB.flush('scarta'); segnaUI(); };
$('dChiudi').onclick = () => { mostraOv('ovDividi', false); G.pcAperto = false; };
$('pcChiudi').onclick = () => { mostraOv('ovPc', false); G.pcAperto = false; };
document.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => sceltaPc(b.dataset.dest));
$('fRigioca').onclick = () => { pila.pop(); avviaGioco(G && G.liv); };
$('fMenu').onclick = () => vai('menu');

cv.addEventListener('pointerdown', e => {
  if (!G) return;
  if (vista() === 'corridoio') { tapCorridoio(e); return; }
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - offX) / scala, y = (e.clientY - r.top - offY) / scala;
  let best = null, bd = 1e9;
  Object.values(LOC).forEach(L => {
    const [rx, ry, rw, rh] = L.rect;
    const dx = Math.max(rx - x, 0, x - (rx + rw)), dy = Math.max(ry - y, 0, y - (ry + rh)), d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; best = L; }
  });
  if (!(best && bd < 14)) return;
  // camere in alto (13-36) strette: un tocco sulla fila apre lo zoom con le 12 camere grandi
  if (best.camera && best.rect[1] < 100) { sceltaCamera(CAMERE, best); return; }
  chiudiSceltaCamera(); vaiA(best.id);
});
let scLista = null, scScelta = null, scTimer = 0;
// riquadro di tutte le camere: resta aperto mentre scegli e cammini; si chiude con la ✕ o il tasto indietro
// tocco = vai lì · tocco lungo = cosa serve in quella camera, senza andarci
function orizSchermo() { return matchMedia('(orientation:landscape) and (max-height:560px)').matches; }
function gruppiCamere() {
  const alto = CAMERE.filter(c => c.rect[1] < 100).sort((a, b) => a.rect[0] - b.rect[0]);
  const lati = CAMERE.filter(c => c.rect[1] >= 100), sx = lati.filter(c => c.letti[0] <= 12).sort((a, b) => a.letti[0] - b.letti[0]), dx = lati.filter(c => c.letti[0] > 12).sort((a, b) => a.letti[0] - b.letti[0]);
  return [['Camere 13-36', alto], ['Camere 1-12', sx], ['Camere 37-48', dx]];
}
function sceltaCamera(lista, toccata) {
  const box = $('sceltaCam'), giaAperto = box.style.display === 'flex';
  scLista = lista; if (!giaAperto) scScelta = null;
  box.innerHTML = '<div class="scTesta"><div class="scT">Camere</div><button class="scF">Solo da fare</button><button class="scF scR">Resta aperto</button><button class="scX">✕</button></div>';
  box.querySelector('.scX').onclick = ev => { ev.stopPropagation(); chiudiSceltaCamera(); };
  const filtro = box.querySelector('.scF'), segnaFiltro = () => { filtro.classList.toggle('on', !!prefs.soloFare); box.classList.toggle('solo', !!prefs.soloFare); };
  filtro.onclick = ev => { ev.stopPropagation(); prefs.soloFare = !prefs.soloFare; salvaPrefs(); segnaFiltro(); Suono.play('tocco'); }; segnaFiltro();
  // di partenza il riquadro si chiude appena scegli la camera; con «Resta aperto» no (comodo nei giri)
  const resta = box.querySelector('.scR'); resta.classList.toggle('on', !!prefs.camereAperte);
  resta.onclick = ev => { ev.stopPropagation(); prefs.camereAperte = !prefs.camereAperte; salvaPrefs(); resta.classList.toggle('on', prefs.camereAperte); Suono.play('tocco'); };
  // come in reparto: dalla lobby 1-2 in basso a sinistra, sali fino a 11-12, angolo 13, in alto fino alla 36, a destra 37-48 fino in fondo
  const [[, alto], [, sx], [, dx]] = gruppiCamere(), g = document.createElement('div'); g.className = 'scMappa'; box.appendChild(g);
  const bottone = (L, r, c) => {
    const b = document.createElement('button'); b.className = 'scB'; b.dataset.id = L.id; b.style.gridRow = r; b.style.gridColumn = c; b.style.setProperty('--mod', MOD_COL[modulo(L.letti[0])]);
    b.innerHTML = '<b>' + Math.max(...L.letti) + '</b><b>' + Math.min(...L.letti) + '</b>';
    let tLungo = 0, lungo = false;
    b.addEventListener('pointerdown', () => { lungo = false; clearTimeout(tLungo); tLungo = setTimeout(() => { lungo = true; infoCamera(L.id); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => b.addEventListener(e, () => clearTimeout(tLungo)));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.onclick = ev => { ev.stopPropagation(); if (lungo) { lungo = false; return; } scScelta = L.id; Suono.play('tocco'); if (prefs.vibra && navigator.vibrate) navigator.vibrate(12); vaiA(L.id); dopoScelta(); };
    g.appendChild(b);
  };
  if (orizSchermo()) {   // telefono in orizzontale (3D): una fila sola in alto, tutto in una schermata senza scorrere
    g.classList.add('oriz');
    alto.forEach((L, i) => bottone(L, 1, 2 + i));
    sx.slice().reverse().forEach((L, i) => bottone(L, 2 + i, 1));
    dx.forEach((L, i) => bottone(L, 2 + i, 14));
  } else {
    alto.forEach((L, i) => bottone(L, 1 + Math.floor(i / 6), 1 + i % 6));
    sx.slice().reverse().forEach((L, i) => bottone(L, 3 + i, 1));   // 11-12 in alto, 1-2 in basso vicino alla lobby
    dx.forEach((L, i) => bottone(L, 3 + i, 6));
  }
  // in basso, come in reparto: biancheria a sinistra, atrio con ATL e computer, monouso a destra
  const servizio = (id, testo, r, c) => {
    const b = document.createElement('button'); b.className = 'scB S'; b.dataset.id = id; b.style.gridRow = r; b.style.gridColumn = c; b.innerHTML = '<span>' + testo + '</span>';
    b.onclick = ev => { ev.stopPropagation(); scScelta = id; Suono.play('tocco'); if (prefs.vibra && navigator.vibrate) navigator.vibrate(12); vaiA(id); dopoScelta(); };
    g.appendChild(b);
  };
  if (orizSchermo()) { servizio('bian', 'Biancheria', 7, '2/4'); servizio('atl', 'ATL', 7, '5/7'); servizio('atrio', 'Atrio', 7, '7/9'); servizio('pc', 'Computer', 7, '9/11'); servizio('mono', 'Monouso', 7, '12/14'); }
  else { servizio('bian', 'Biancheria', 9, '1/3'); servizio('atrio', 'Atrio', 9, '3/5'); servizio('mono', 'Monouso', 9, '5/7'); }
  const info = document.createElement('div'); info.className = 'scInfo'; info.id = 'scInfo'; info.style.cssText = orizSchermo() ? 'grid-row:2/7;grid-column:2/14' : 'grid-row:3/9;grid-column:2/6';
  info.innerHTML = '<span>Tocca: vai alla camera</span><span>Tieni premuto: cosa serve</span><span class="scMod">' + ['A 1-12', 'B 13-26', 'C 27-36', 'D 37-48'].map(x => '<i style="color:' + MOD_COL[x[0]] + '">' + x + '</i>').join(' · ') + '</span>'; g.appendChild(info);
  box.style.display = 'flex'; if (!giaAperto) Suono.play('tocco');
  aggiornaSceltaCamera();
  clearInterval(scTimer); scTimer = setInterval(() => { if (box.style.display !== 'flex' || !G) { clearInterval(scTimer); return; } aggiornaSceltaCamera(); }, 600);
}
function cosaServe(id) {
  const L = LOC[id]; if (!occupata(id)) return 'Camera vuota';
  const v = [], letti = L.letti;
  taskAperti().forEach(t => {
    if (t.tipo === 'lenz') { if (t.targets.has(id)) v.push('Biancheria da cambiare'); return; }
    if (t.tipo === 'mono') { if (t.targets.has(id)) v.push('Monouso e pappagalli'); return; }
    if (t.tipo === 'te') { if (!t.servite.has(id)) v.push((t.cosa === 'colazione' ? 'Colazione' : 'Merenda') + ' da servire'); return; }
    if (t.tipo === 'spar') { if (!t.ritirate.has(id)) v.push('Vassoi da ritirare'); return; }
    if (t.tipo === 'parte') { if (letti.includes(t.letto)) v.push('Vassoio del letto ' + t.letto + ' da portare'); return; }
    if (t.dove === id || (t.targets && t.targets.has(id))) v.push(t.titolo);
  });
  if (G.cena && G.cena.preso && G.cena.sulCarrello) letti.forEach(l => { if (G.cena.sulCarrello.has(l)) v.push('Vassoio del letto ' + l); });
  if (G.inv.vassoio && letti.includes(G.inv.vassoio.letto)) v.push('Hai in mano il suo vassoio');
  return v.length ? [...new Set(v)].join(' · ') : 'Niente da fare adesso';
}
function infoCamera(id) {
  const el = $('scInfo'); if (!el) return; const L = LOC[id];
  el.innerHTML = '<b>' + L.corto + ' · Modulo ' + modulo(L.letti[0]) + '</b><span>' + cosaServe(id) + '</span>'; el.classList.add('on');
  if (prefs.vibra && navigator.vibrate) navigator.vibrate(30); Suono.play('tocco');
}
function aggiornaSceltaCamera() {
  if (!scLista || !G) return; const ob = obiettivi(), qui = G.p.loc;
  document.querySelectorAll('#sceltaCam .scB').forEach(b => {
    const L = LOC[b.dataset.id];
    if (!L.camera) { b.className = 'scB S' + (ob.has(L.id) ? ' ob' : '') + (L.id === scScelta ? ' qui' : '') + (L.id === qui && !G.p.path ? ' io' : ''); return; }
    b.className = 'scB ' + L.lato + (ob.has(L.id) ? ' ob' : '') + (giroFatto(L.id) || !occupata(L.id) ? ' spento' : '') + (L.id === scScelta || (!scScelta && L.id === qui) ? ' qui' : '') + (L.id === qui && !G.p.path ? ' io' : '');
  });
}
function dopoScelta() { if (prefs.camereAperte) aggiornaSceltaCamera(); else chiudiSceltaCamera(); }
function chiudiSceltaCamera() { const b = $('sceltaCam'); if (b) b.style.display = 'none'; clearInterval(scTimer); scScelta = null; }
window.addEventListener('resize', () => { if ($('gioco').classList.contains('on')) { const sc = $('sceltaCam'); if (sc && sc.style.display === 'flex' && !!sc.querySelector('.scMappa.oriz') !== orizSchermo()) { sceltaCamera(scLista); aggiornaSceltaCamera(); } ridimensiona(); if (typeof ridimensionaTre === 'function') ridimensionaTre(); } });

/* ===== Installazione come app (web) ===== */
let promptInstalla = null;
const standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
if (!window.cordova && location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalla = e; $('bInstalla').style.display = 'block'; });
window.addEventListener('appinstalled', () => { $('bInstalla').style.display = 'none'; });
if (!window.cordova && iOS && !standalone) $('bInstalla').style.display = 'block';
$('bInstalla').onclick = () => {
  if (promptInstalla) { promptInstalla.prompt(); promptInstalla.userChoice.finally(() => { promptInstalla = null; $('bInstalla').style.display = 'none'; }); }
  else if (iOS) $('ovIos').classList.add('on');
};
$('iosOk').onclick = () => $('ovIos').classList.remove('on');

/* ===== Avvio ===== */
let avviato = false;
function nascondiSplashNativo() { try { if (navigator.splashscreen) navigator.splashscreen.hide(); } catch (e) { } }
function esciDalloSplash(ms) { setTimeout(() => { if ($('splash').classList.contains('on')) vai('menu'); }, ms); }
function avvio() {
  if (avviato) return; avviato = true;
  nascondiSplashNativo();
  $('splash').addEventListener('click', () => { Suono.sblocca(); vai('menu'); });
  esciDalloSplash(1800);
  requestAnimationFrame(tick);
}
// Ritorno all'app (telefonata, altra app): niente blocchi sullo splash
document.addEventListener('resume', () => { nascondiSplashNativo(); esciDalloSplash(600); lastT = performance.now(); if (typeof T3 !== 'undefined' && T3.perso) riavviaTre(); }, false);
window.addEventListener('pageshow', () => esciDalloSplash(1800));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { nascondiSplashNativo(); esciDalloSplash(1800); lastT = performance.now(); } });
if (window.cordova) { document.addEventListener('deviceready', avvio, false); setTimeout(avvio, 3000); } else avvio();
// numero di versione sotto la firma dello splash
(function () { const v = document.getElementById('splVer'); if (v) v.textContent = window.SFIDA_BUILD ? 'Versione ' + window.SFIDA_BUILD : 'Versione web'; })();
// logo della squadra: quello di Natale dall'8 dicembre al 6 gennaio, poi quello di sempre
(function () {
  const d = new Date(), m = d.getMonth() + 1, g = d.getDate();
  if ((m === 12 && g >= 8) || (m === 1 && g <= 6)) document.querySelectorAll('img[src="operators.webp"]').forEach(i => { i.src = 'operators-natale.webp'; });
})();
// pulsante «Camere»: il riquadro si apre solo da qui (o toccando la fila stretta in alto)
$('bCamere').onclick = ev => { ev.stopPropagation(); if (!G || G.finito) return; if ($('sceltaCam').style.display === 'flex') { chiudiSceltaCamera(); Suono.play('tocco'); } else sceltaCamera(CAMERE); };
