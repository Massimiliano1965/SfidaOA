/* ===== Corsa di Reparto =====
   Idea di Max: un percorso di lato, da inizio a fine turno, con i compiti da fare lungo la strada.
   Il personaggio corre da solo. Tocco sullo schermo = salto; pulsante verde = prendi / consegna.
   Tre vite = tre provette. Si perde una provetta se il tempo del compito scade o se si passa oltre senza farlo:
   si riparte da poco prima di quel compito. Inciampare negli ostacoli fa perdere tempo.
*/
const Corsa = (() => {
  const LIV = {
    pomeriggio: { nome: 'Pomeriggio', sotto: '14:30-20:30 · Circa 2 minuti', da: 870, vel: 185, compiti: 15, margine: 3.4, fin: 95, ost: 1, bel: 1 },
    mattino: { nome: 'Mattino', sotto: '7:45-13:45 · Circa 3 minuti e mezzo, più veloce', da: 465, vel: 225, compiti: 22, margine: 2.6, fin: 95, ost: 1.5, bel: 1.5 },
    master: { nome: 'Master', sotto: '14:30-20:30 · Circa 4 minuti e mezzo, niente respiro', da: 870, vel: 270, compiti: 30, margine: 1.9, fin: 100, ost: 2, bel: 2 }
  };
  const TIPI = {
    prov: { nome: 'Provetta', ic: '🧪', da: 'Angolare', prendi: 'Prendi provetta', dai: 'Spedisci', n: 1, col: '#e8735a' },
    te: { nome: 'Tè', ic: '🍵', da: 'Tisaneria', prendi: 'Prendi il tè', dai: 'Servi il tè', n: 3, col: '#5b9f4a' },
    caffe: { nome: 'Caffè', ic: '☕', da: 'Tisaneria', prendi: 'Prendi il caffè', dai: 'Servi il caffè', n: 2, col: '#8a5a2b' },
    bian: { nome: 'Biancheria', ic: '🧺', da: 'Biancheria', prendi: 'Prendi biancheria', dai: 'Consegna', n: 2, col: '#6f5fb8' },
    posta: { nome: 'Posta', ic: '✉️', da: 'Atrio', prendi: 'Prendi la posta', dai: 'Lascia posta', n: 2, col: '#3f7fb0', a: ['Gastro', 'Pneumo'] },
    farm: { nome: 'Farmaci', ic: '💊', da: 'Atrio', prendi: 'Prendi i farmaci', dai: 'Consegna', n: 1, col: '#c2553f', a: ['Caposala'] },
    pasto: { nome: 'Pranzo', ic: '🍽️', da: 'Atrio', prendi: 'Prendi il carrello', dai: 'Servi', n: 4, col: '#8a5a2b', carrello: true }
  };
  const H = 360, SUOLO = 312, ALT = 138, G1 = 1500, SALTO = 545;   // misure del mondo: altezza 360, il resto segue lo schermo
  /* ---- scenografia: immagini di Max, ritagliate con strumenti/scenografia-corsa.py ---- */
  const FOGLIO = {traguardo:[0,0,308,519],porta_pomeriggio:[312,0,230,420],porta_mattino:[546,0,231,420],porta_master:[781,0,230,420],atl:[0,523,266,411],pianta:[270,523,195,334],fin_pomeriggio:[469,523,244,309],fin_mattino:[717,523,231,309],fin_master:[0,938,244,309],secchio:[248,938,182,262],sedia:[434,938,256,243],carrello:[694,938,250,237],bagnato:[0,1251,237,194],panca:[241,1251,501,156],scatola:[746,1251,170,156]};
  const GIRO = { pomeriggio: { largo: 1010.9, campate: [305.6, 811.1] }, mattino: { largo: 1013.3, campate: [308.1, 817.8] }, master: { largo: 1521.1, campate: [306.9, 814.4, 1322.0] } };   // ogni quanto il corridoio si ripete e dove sta il centro di ogni parete tra due colonne
  const IMG = {};
  function carica(f) { return IMG[f] = IMG[f] || new Promise(ok => { const i = new Image(); i.onload = () => { IMG['_' + f] = i; ok(); }; i.onerror = () => { IMG[f] = null; ok(); }; i.src = 'corsa/' + f + '.webp'; }); }
  function fig(n, x, y, h, w) {   // figura appoggiata in basso, centrata su x
    const m = FOGLIO[n], i = IMG._oggetti; if (!i) return; w = w || h * m[2] / m[3]; c.drawImage(i, m[0], m[1], m[2], m[3], x - w / 2, y - h, w, h);
  }
  let S = null, raf = 0, t0 = 0, W = 640, k = 1, cv = null, c = null;
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

  /* ---- percorso ---- */
  function percorso(key) {
    const L = LIV[key], v = L.vel, T = [], O = []; let x = 520, ult = '';
    const ost = (a, b, n) => {   // ostacoli tra a e b, lontani dai punti dove si prende e si consegna
      a += L.fin + v * 0.75; b -= L.fin + v * 0.75; if (b <= a) return;
      n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); n = Math.max(1, Math.min(n, Math.floor((b - a) / (v * 1.2)))); const passo = (b - a) / n;
      for (let i = 0; i < n; i++) O.push({ x: a + passo * (i + 0.36 + Math.random() * 0.28), t: rnd(['bagnato', 'scatola', 'carrello', 'sedia', 'secchio']), preso: false });
    };
    for (let i = 0; i < L.compiti; i++) {
      let tp; do tp = rnd(Object.keys(TIPI)); while (tp === ult || tp === 'pasto' || (tp === 'posta' && T.filter(q => q.tipo === 'posta').length > 1)); ult = tp;
      if (i === 0) { tp = 'prov'; ult = tp; }
      if (i === Math.round(L.compiti * 0.62)) { tp = 'pasto'; ult = tp; }   // pranzo o cena, una volta per turno, verso la fine come nella realtà
      const t = { tipo: tp, px: x, dest: [], fatto: 0, fase: 0, tempo: 0, tot: 0 }; let y = x;
      for (let j = 0; j < TIPI[tp].n; j++) { const d = v * (tp === 'pasto' ? 2 : tp === 'prov' || tp === 'farm' ? 4.2 : 2.9 + Math.random() * 0.6); if (tp !== 'pasto') ost(y, y + d, L.ost * (tp === 'prov' || tp === 'farm' ? 1.5 : 1)); y += d; t.dest.push({ x: y }); }
      t.tot = (y - x) / v + L.margine * (tp === 'pasto' ? 0.75 : 1); T.push(t);
      const pausa = v * 2.9; ost(y, y + pausa, L.ost); x = y + pausa;
    }
    const fine = x + 60, pari = new Date().getDate() % 2 === 0;
    const punti = []; T.forEach(t => { punti.push(t.px); t.dest.forEach(d => punti.push(d.x)); });
    T.forEach(t => t.dest.forEach((d, j) => { let n = 1 + Math.floor(d.x / fine * 24); n = Math.max(1, Math.min(24, n)); if (pari) n = 25 - n; d.lab = t.tipo === 'prov' ? 'ATL' : TIPI[t.tipo].a ? TIPI[t.tipo].a[j] : (n * 2 - 1) + '-' + n * 2; }));
    // provetta da prendere al volo: tre per turno, lontane da ostacoli e consegne (mai mentre spingi il carrello)
    const bonus = []; const pasto = T.find(t => t.tipo === 'pasto'), libero = b => !O.some(o => Math.abs(o.x - b) < v * 0.95) && !punti.some(q => Math.abs(q - b) < L.fin + v * 0.45) && !(b > pasto.px && b < pasto.dest[3].x);
    for (const [da, a] of [[0.2, 0.36], [0.44, 0.6], [0.76, 0.93]]) {   // tre lungo la strada
      let b = 0; for (let j = 0; j < 300 && !b; j++) { const q = fine * (da + Math.random() * (a - da)); if (libero(q)) b = q; }
      if (!b) { const k = O.findIndex(o => o.x > fine * da && o.x < fine * a && !(o.x > pasto.px && o.x < pasto.dest[3].x)); if (k >= 0) { b = O[k].x; O.splice(k, 1); } }
      if (b) bonus.push({ x: b, preso: false });
    }
    const piante = []; T.forEach(t => [{ x: t.px, lab: '' }, ...t.dest].forEach(d => { if (d.lab !== 'ATL' && Math.random() < 0.4) { const p = d.x + 80; if (!O.some(o => Math.abs(o.x - p) < 90)) piante.push(p); } }));
    return { T, O, fine, bonus, piante };
  }

  /* ---- partita ---- */
  function inizia(key) {
    Suono.sblocca(); orizzontale(true); const giro1 = ++attesa;
    Promise.all([carica('oggetti'), carica(key)]).then(() => { if (giro1 === attesa && $('corsa').classList.contains('on')) avvia(key); });
  }
  let attesa = 0;
  function avvia(key) {
    const p = percorso(key), L = LIV[key];
    S = { key, L, T: p.T, O: p.O, fine: p.fine, bonus: p.bonus, piante: p.piante, x: 60, y: 0, vy: 0, i: 0, vite: 3, punti: 0, consegne: 0, inciampi: 0, lento: 0, salvo: 0, flash: 0, stop: 0, msg: '', msgT: 0, pausa: false, finito: false, an: 0, salta: 0 };
    prefs.corsaLiv = key; salvaPrefs();
    ['coInizio', 'coFine', 'coPausa'].forEach(i => $(i).style.display = 'none'); $('coGioco').style.display = 'block';
    misura(); hud(); dire('Via!', 1.2);
    cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(giro);
  }
  function dire(t, s, err) { S.msg = t; S.msgT = s || 1; S.msgErr = !!err; }
  const compito = () => S.T[S.i];
  const punto = t => t.fase === 0 ? t.px : t.dest[t.fatto].x;
  const nomeT = t => t.tipo === 'pasto' && S.key !== 'mattino' ? 'Cena' : TIPI[t.tipo].nome;
  const dove = d => /^\d/.test(d.lab) ? 'Camera ' + d.lab : d.lab;
  const spinge = () => { const t = compito(); return !!(t && t.fase > 0 && TIPI[t.tipo].carrello); };
  const vicino = () => { const t = compito(); return t && Math.abs(S.x - punto(t)) <= S.L.fin; };
  function salta() { if (!S || S.pausa || S.finito || S.stop > 0 || spinge()) return; S.salta = 0.13; }
  function agisci() {
    if (!S || S.pausa || S.finito || S.stop > 0 || !vicino()) return;
    const t = compito(), k0 = TIPI[t.tipo];
    if (t.fase === 0) { t.fase = 1; t.tempo = t.tot; Suono.play('presa'); }
    else {
      t.fatto++; S.consegne++; S.punti += 20; S.flash = 0.28;
      if (t.fatto >= t.dest.length) { const b = Math.round(t.tempo * 5); S.punti += b; S.i++; Suono.play(t.tipo === 'prov' ? 'atlParte' : 'consegna'); dire(nomeT(t) + ' · +' + (20 + b), 1); }
      else Suono.play('dieta');
    }
    if (prefs.vibra && navigator.vibrate) navigator.vibrate(12);
    hud();
  }
  function perdiVita(perche) {
    S.vite--; S.stop = 1.5; Suono.play('errore'); if (prefs.vibra && navigator.vibrate) navigator.vibrate([120, 60, 120]);
    dire(perche, 1.5, true); hud();
  }
  function riparti() {   // da poco prima del compito non riuscito
    if (S.vite <= 0) { fine(false); return; }
    const t = compito(); t.fase = 0; S.punti = Math.max(0, S.punti - 20 * t.fatto); S.consegne -= t.fatto; t.fatto = 0; t.tempo = 0;
    S.x = t.px - S.L.fin - S.L.vel * 1.1; S.y = 0; S.vy = 0; S.lento = 0; S.salvo = 1; S.O.forEach(o => { if (o.x > S.x) o.preso = false; }); hud();
  }
  function passo(dt) {
    S.msgT = Math.max(0, S.msgT - dt); S.flash = Math.max(0, S.flash - dt);
    if (S.stop > 0) { S.stop -= dt; if (S.stop <= 0) riparti(); return; }
    S.an += dt; S.lento = Math.max(0, S.lento - dt); S.salvo = Math.max(0, S.salvo - dt); S.salta = Math.max(0, S.salta - dt);
    if (S.salta > 0 && S.y <= 0) { S.vy = SALTO; S.y = 0.01; S.salta = 0; Suono.play('tocco'); }
    if (S.y > 0) { S.y += S.vy * dt; S.vy -= G1 * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; } }
    S.x += S.L.vel * (S.lento > 0 ? 0.3 : 1) * dt;
    if (S.salvo <= 0) for (const o of S.O) if (!o.preso && Math.abs(o.x - S.x) < (o.t === 'bagnato' ? 24 : 27) && S.y < (o.t === 'bagnato' ? 14 : 30)) {
      o.preso = true; S.lento = 1.15; S.salvo = 1.5; S.inciampi++; S.punti = Math.max(0, S.punti - 5); Suono.play('atlLibera'); dire(o.t === 'bagnato' ? 'Pavimento bagnato!' : 'Attento!', 0.9, true); break;
    }
    const b = S.y > 30 && S.bonus.find(q => !q.preso && Math.abs(q.x - S.x) < 30); if (b) { b.preso = true; Suono.play('giro'); if (S.vite < 3) { S.vite++; dire('Una provetta in più!', 1.1); } else { S.punti += 40; dire('Provetta · +40', 1.1); } hud(); }
    const t = compito();
    if (t) {
      if (t.fase > 0) { t.tempo -= dt; if (t.tempo <= 0) { t.tempo = 0; perdiVita('Tempo scaduto: ' + nomeT(t).toLowerCase()); return; } }
      if (S.x > punto(t) + S.L.fin) perdiVita(t.fase === 0 ? 'Hai dimenticato: ' + nomeT(t).toLowerCase() : 'Saltato: ' + dove(t.dest[t.fatto]));
    }
    if (S.x >= S.fine) fine(true);
  }
  function giro(t) {
    if (!S || S.finito) return;
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
    if (!S.pausa) { passo(dt); if (!S || S.finito) return; disegna(); hudVivo(); }
    raf = requestAnimationFrame(giro);
  }
  function fine(ok) {
    S.finito = true; cancelAnimationFrame(raf);
    if (ok) S.punti += S.vite * 50;
    const rc = prefs.recordCorsa = prefs.recordCorsa || {}, nuovo = S.punti > (rc[S.key] || 0); if (nuovo) rc[S.key] = S.punti; salvaPrefs();
    Suono.play(ok ? 'giro' : 'errore');
    $('coGioco').style.display = 'none'; $('coFine').style.display = 'flex';
    $('coTit').textContent = ok ? 'Fine Turno!' : 'Turno Finito Prima';
    $('coSott').textContent = ok ? (S.vite === 3 ? 'Tutte e tre le provette salve: perfetto' : S.vite === 1 ? 'Ce l\'hai fatta con una provetta sola' : 'Ce l\'hai fatta con due provette') : 'Sei arrivato alle ' + hhmm(ora()) + ', al ' + Math.round(S.x / S.fine * 100) + '% del turno';
    $('coRis').innerHTML = '<span>Punti</span><b>' + S.punti + (nuovo ? ' · Record' : '') + '</b><span>Consegne</span><b>' + S.consegne + '</b><span>Inciampi</span><b>' + S.inciampi + '</b><span>Record</span><b>' + (rc[S.key] || 0) + '</b>';
    classificaMini($('coWeb'), 'corsa_' + S.key, S.punti);
    const f = $('coFig').getContext('2d'); f.clearRect(0, 0, 200, 170); sprite(prefs.pg, ok ? 'festa' : 'orologio', 100, 168, 160, false, f);
  }
  const ora = () => S.L.da + 360 * Math.min(1, Math.max(0, (S.x - 60) / (S.fine - 60)));

  /* ---- schermo ---- */
  function misura() {
    cv = $('coCv'); c = cv.getContext('2d'); const b = $('corsa').getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    k = Math.min(b.height / H, b.width / 520); W = b.width / k;   // in verticale si vede comunque abbastanza strada
    cv.width = Math.round(b.width * d); cv.height = Math.round(H * k * d); cv.style.height = H * k + 'px'; cv.style.top = Math.round((b.height - H * k) / 2) + 'px'; cv.sc = k * d;
  }
  function hud() {
    const p = '<svg viewBox="0 0 14 30" width="14" height="30"><path d="M3 6v17a4 4 0 0 0 8 0V6z" fill="#e8f1f4" fill-opacity=".18" stroke="#e8f1f4" stroke-width="1.3"/>[LIQ]<rect x="1.5" y="1" width="11" height="6" rx="1.6" fill="[TAP]"/></svg>';
    $('coVite').innerHTML = [0, 1, 2].map(i => p.replace('[LIQ]', i < S.vite ? '<path d="M3.8 12v11a3.2 3.2 0 0 0 6.4 0V12z" fill="#c8323c"/>' : '').replace('[TAP]', i < S.vite ? '#a998e0' : '#4b626c')).join('');
    $('coPunti').textContent = S.punti;
    const t = compito();
    $('coComp').textContent = !t ? 'Corri a Fine Turno' : t.fase === 0 ? TIPI[t.tipo].prendi : nomeT(t) + ' → ' + dove(t.dest[t.fatto]) + (t.dest.length > 1 ? ' · ' + (t.fatto + 1) + '/' + t.dest.length : '');
    hudVivo();
  }
  function hudVivo() {
    const t = compito(), z = $('coAz'), v = !!vicino() && S.stop <= 0, r = t && t.fase > 0 ? t.tempo / t.tot : 1;
    $('coOra').textContent = hhmm(ora());
    $('coTempo').style.width = Math.round(r * 100) + '%'; $('coTempo').style.background = r < 0.25 ? '#e8735a' : r < 0.5 ? '#f2b84b' : '#34a847';
    $('coStrada').style.width = Math.min(100, S.x / S.fine * 100) + '%';
    z.classList.toggle('on', v); const l = !t ? 'Corri!' : t.fase === 0 ? 'Prendi' : TIPI[t.tipo].dai; if (z.textContent !== l) z.textContent = l;
    if ($('coPunti').textContent !== String(S.punti)) $('coPunti').textContent = S.punti;
  }
  function tondo(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cartello(x, lab, col) { c.font = '700 15px system-ui,sans-serif'; const w = Math.max(64, c.measureText(lab).width + 18); c.fillStyle = col || '#1b4556'; tondo(x - w / 2, SUOLO - 200, w, 24, 6); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab, x, SUOLO - 187.5); }
  function porta(x) { fig('porta_' + S.key, x, SUOLO + 4, 176); }
  function atl(x) {   // sportello della posta pneumatica, col tubo fino al soffitto
    const m = FOGLIO.atl, i = IMG._oggetti, q = 0.36, y = SUOLO - 52; if (!i) return;
    c.drawImage(i, m[0], m[1] + 4, m[2], 120, x - m[2] * q / 2, 0, m[2] * q, y - m[3] * q + 6); fig('atl', x, y, m[3] * q);
    c.fillStyle = '#7fe0a0'; c.font = '700 16px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ATL', x - 13, y - 57);
  }
  const ALTI = { bagnato: 48, scatola: 40, carrello: 50, sedia: 54, secchio: 52 };
  function ostacolo(o) { if (S.key === 'master') { const g = c.createRadialGradient(o.x, SUOLO - 10, 4, o.x, SUOLO - 10, 46); g.addColorStop(0, 'rgba(255,226,160,.5)'); g.addColorStop(1, 'rgba(255,226,160,0)'); c.fillStyle = g; c.fillRect(o.x - 46, SUOLO - 56, 92, 92); } if (o.t !== 'bagnato') { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(o.x, SUOLO + 11, 27, 4, 0, 0, 7); c.fill(); } fig(o.t, o.x, SUOLO + 13, ALTI[o.t]); }
  function finestra(x, buio) {
    const n = 'fin_' + S.key, y = 199, h = 128; fig(n, x, y, h);
    if (buio) { c.fillStyle = buio; c.fillRect(x - 38, y - h + 11, 76, h - 23); }
  }
  function luce() {   // fuori la luce segue le ore del turno
    const o = ora() / 60;
    if (S.key === 'pomeriggio') return 'rgba(18,24,66,' + (0.74 * Math.min(1, Math.max(0, (o - 16) / 2.6))).toFixed(2) + ')';
    if (S.key === 'mattino') return 'rgba(150,208,245,' + (0.5 * Math.min(1, Math.max(0, (o - 7.75) / 2))).toFixed(2) + ')';
    return '';
  }
  function segno(x, ic, col, vivo) {   // fumetto sul punto dove prendere o consegnare
    const y = SUOLO - 226 + (vivo ? Math.sin(S.an * 6) * 4 : 0);
    if (vivo) { c.fillStyle = Math.abs(S.x - x) <= S.L.fin ? 'rgba(52,168,71,.55)' : 'rgba(52,168,71,.25)'; c.beginPath(); c.ellipse(x, SUOLO + 9, S.L.fin, 9, 0, 0, 7); c.fill(); }
    c.fillStyle = vivo ? '#fff' : 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill(); c.strokeStyle = vivo ? '#34a847' : col; c.lineWidth = 3; c.stroke();
    c.font = '22px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#26323a'; c.fillText(ic, x, y + 1);
  }
  function traguardo(x, t1, t2) { const q = 0.43, m = FOGLIO.traguardo, w = m[2] * q; fig('traguardo', x + w / 2 - 4, SUOLO + 12, m[3] * q); const cx = x + w / 2 + 1, y = SUOLO + 12 - m[3] * q + 29; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 16px system-ui,sans-serif'; c.fillText(t1, cx, y - 8); c.font = '600 14px system-ui,sans-serif'; c.fillText(t2, cx, y + 10); }
  function disegna() {
    c.setTransform(cv.sc, 0, 0, cv.sc, 0, 0); const px = W * 0.27, cam = S.x - px, vede = (x, m) => x > cam - m && x < cam + W + m;
    // corridoio che si ripete, finestre al centro delle pareti
    const G = GIRO[S.key], muro = IMG['_' + S.key], primo = Math.floor(cam / G.largo) * G.largo, occ = [60, S.fine]; S.T.forEach(t => { occ.push(t.px); t.dest.forEach(d => occ.push(d.x)); });
    c.fillStyle = '#20333c'; c.fillRect(0, 0, W, H);
    if (muro) for (let x = primo; x < cam + W; x += G.largo) c.drawImage(muro, x - cam, 0, G.largo + 0.6, H);
    c.save(); c.translate(-cam, 0); const lu = luce();
    for (let x = primo; x < cam + W + 80; x += G.largo) for (const q of G.campate) for (const z of [-72, 72]) { const f = x + q + z; if (vede(f, 60) && !occ.some(o => Math.abs(o - f) < 108)) finestra(f, lu); }
    S.piante.forEach(x => { if (vede(x, 50)) fig('pianta', x, SUOLO + 5, 84); });
    S.T.forEach((t, i) => {
      const T0 = TIPI[t.tipo], ora1 = i === S.i;
      if (vede(t.px, 120)) { porta(t.px); cartello(t.px, T0.da, T0.col); if (i >= S.i && t.fase === 0) segno(t.px, T0.ic, T0.col, ora1); }
      t.dest.forEach((d, j) => { if (!vede(d.x, 120)) return; if (t.tipo === 'prov') atl(d.x); else { porta(d.x); cartello(d.x, d.lab); } const f = i < S.i || j < t.fatto; if (!f) segno(d.x, T0.ic, T0.col, ora1 && t.fase > 0 && j === t.fatto); else { c.fillStyle = '#34a847'; c.font = '800 26px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeText('✓', d.x, SUOLO - 218); c.fillText('✓', d.x, SUOLO - 218); } });
    });
    if (vede(60, 200)) traguardo(60, 'Inizio Turno', hhmm(S.L.da)); if (vede(S.fine, 200)) traguardo(S.fine, 'Fine Turno', hhmm(S.L.da + 360));
    S.O.forEach(o => { if (vede(o.x, 60)) ostacolo(o); });
    for (const bo of S.bonus) if (!bo.preso && vede(bo.x, 60)) {
      const x = bo.x, y = SUOLO - 132 + Math.sin(S.an * 4) * 5; c.fillStyle = 'rgba(169,152,224,.35)'; c.beginPath(); c.arc(x, y, 27, 0, 7); c.fill();
      c.fillStyle = '#fff'; tondo(x - 8, y - 14, 16, 34, 8); c.fill(); c.fillStyle = '#c8323c'; tondo(x - 5.5, y - 2, 11, 19, 5.5); c.fill(); c.fillStyle = '#a998e0'; tondo(x - 10, y - 21, 20, 10, 3); c.fill();
    }
    // personaggio
    const o = Math.max(0.35, 1 - S.y / 160); c.fillStyle = 'rgba(0,0,0,' + (0.22 * o).toFixed(2) + ')'; c.beginPath(); c.ellipse(S.x, SUOLO + 10, 26 * o, 5, 0, 0, 7); c.fill();
    const pose = S.stop > 0 ? 'orologio' : spinge() ? 'spinge_carrello' : S.flash > 0 && S.y <= 0 ? 'consegna' : S.y > 0 ? 'corre' : framePasso(S.an * (S.lento > 0 ? 0.6 : 1.5));
    if (!(S.salvo > 0 && S.stop <= 0 && Math.floor(S.an * 12) % 2)) sprite(prefs.pg, pose, S.x + (spinge() ? 24 : 0), SUOLO + 12 - S.y - (spinge() ? Math.abs(Math.sin(S.an * 9)) * 2 : 0), ALT, false, c);
    const t = compito(); if (t && t.fase > 0 && S.stop <= 0 && !spinge()) { c.font = '26px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#26323a'; c.fillText(TIPI[t.tipo].ic, S.x + 27, SUOLO - 48 - S.y); }
    c.restore();
    if (S.msgT > 0) { c.font = '800 24px system-ui,sans-serif'; const w = c.measureText(S.msg).width + 36, a1 = Math.min(1, S.msgT * 4); c.globalAlpha = a1; c.fillStyle = S.msgErr ? '#c2553f' : '#34a847'; tondo(W / 2 - w / 2, 92, w, 44, 12); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(S.msg, W / 2, 115); c.globalAlpha = 1; }
  }

  /* ---- comandi ---- */
  function pausa(si) { if (!S || S.finito) return; S.pausa = si; $('coPausa').style.display = si ? 'flex' : 'none'; t0 = performance.now(); }
  function apri() {
    esci(); orizzontale(false); carica('oggetti'); ['coGioco', 'coFine', 'coPausa'].forEach(i => $(i).style.display = 'none'); $('coInizio').style.display = 'flex';
    const L = $('coLiv'), rc = prefs.recordCorsa || {}; L.innerHTML = '';
    Object.keys(LIV).forEach((key, i) => { const b = document.createElement('button'); b.className = 'liv'; b.innerHTML = '<div class="n">' + (i + 1) + '</div><div><div class="t">' + LIV[key].nome + '</div><div class="s">' + LIV[key].sotto + (rc[key] ? ' · Record ' + rc[key] : '') + '</div></div>'; b.onclick = () => inizia(key); L.appendChild(b); });
  }
  function esci() { attesa++; cancelAnimationFrame(raf); S = null; }
  function indietro() {
    if (!$('corsa').classList.contains('on')) return false;
    if (S && !S.finito) { pausa(!S.pausa); return true; }
    if ($('coFine').style.display !== 'none') { apri(); return true; }
    return false;
  }
  $('coGioco').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); salta(); });
  $('coAz').addEventListener('pointerdown', e => { e.preventDefault(); agisci(); });
  $('coBp').onclick = () => pausa(true); $('coRipr').onclick = () => { orizzontale(true); pausa(false); }; $('coEsci').onclick = apri;
  $('coAnc').onclick = () => inizia(prefs.corsaLiv || 'pomeriggio'); $('coAltri').onclick = apri;
  window.addEventListener('resize', () => { if (S && !S.finito) { misura(); disegna(); } });
  document.addEventListener('keydown', e => { if (!S || S.finito) return; if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); salta(); } if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); agisci(); } });
  document.addEventListener('pause', () => pausa(true), false);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
  return { apri, esci, indietro, salta, agisci, vicino, get S() { return S; }, passo, disegna, hud };
})();
