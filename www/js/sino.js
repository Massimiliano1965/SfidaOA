/* ===== Vassoio Giusto? — gioco veloce Sì / No =====
   60 secondi: davanti alla camera con il vassoio in mano, va bene o no?
   Domande sul vassoio (colazione) e sulle regole del reparto, tutte dal lavoro vero di Max.
*/
const Sino = (() => {
  const DURATA = 60;
  const BEV = ['Tè', 'Caffè', 'Caffellatte', 'Latte', 'Camomilla'];
  const SOLIDO = ['Fette', 'Fette integrali', 'Biscotti', 'Biscotti secchi'];
  // regole fisse: [domanda, risposta giusta, perché]
  const REGOLE = [
    ['Stai servendo la cena col carrello aperto: ti chiamano per una consegna in un altro reparto. Vai?', false, 'Durante i pasti non si esce dal reparto'],
    ['Letto in visita: il vassoio va messo da parte in tisaneria?', true, 'Si tiene da parte finché rientra'],
    ['Paziente trasferito: il vassoio si scarta?', false, 'Il vassoio cambia reparto: lo porti nel nuovo'],
    ['L\'ATL porta una sacca dal SIMT da ricevere?', false, 'Le sacche al SIMT le inviamo, non le riceviamo'],
    ['La posta si ritira alle 11 al 4° piano?', true, 'Ogni mattina alle 11'],
    ['Paziente dimesso: il vassoio si scarta?', true, 'Nessuno lo mangerebbe'],
    ['Biscotti e fette biscottate sullo stesso vassoio?', false, 'O biscotti o fette, mai insieme'],
    ['Giorno pari: la colazione parte dal letto 1?', false, 'Giorni pari si parte dall\'ultimo letto'],
    ['Giorno dispari: la colazione parte dal letto 1?', true, 'Dispari dal letto 1, pari dall\'ultimo'],
    ['Le diete stampate si confermano con le infermiere?', true, 'Una per modulo, con l\'infermiera del modulo'],
    ['I farmaci speciali si ritirano senza la richiesta del coordinatore?', false, 'Prima la richiesta dal coordinatore'],
    ['Nuovo ingresso dopo la stampa: serve un vassoio extra?', true, 'Si chiede il vassoio in più'],
    ['Alle 20 si porta tè o camomilla e si sparecchia?', true, 'Tè, camomilla e ritiro vassoi'],
    ['Durante il pranzo un esame chiama: perdi punti se aspetti a fine pasto?', false, 'Gli esami aspettano senza penalità']
  ];
  let S = null, timer = 0, toastT = 0;
  const rnd = a => a[Math.floor(Math.random() * a.length)];

  function vassoio() {
    const v = [rnd(BEV)];
    if (Math.random() < 0.7) v.push('Zucchero');
    if (Math.random() < 0.8) v.push(rnd(SOLIDO));
    if (Math.random() < 0.25) v.push(rnd(['Yogurt', 'Frutta', 'Fruttino']));
    return v;
  }
  // domanda sul vassoio: paziente con una condizione e un vassoio, giusto o sbagliato
  // livello: sale ogni 5 risposte giuste di fila (1-4). 1: vassoi semplici; 2: + disfagici e regole; 3: sbagli sottili; 4: 5 secondi per rispondere
  const livello = () => Math.min(4, 1 + Math.floor(S.giuste / 5));
  function domandaVassoio() {
    const lv = livello(), letto = 1 + Math.floor(Math.random() * 48), tipo = rnd(lv === 1 ? ['normale', 'normale', 'diabetico', 'digiuno'] : ['normale', 'normale', 'diabetico', 'digiuno', 'disfagico']);
    let v = vassoio(), ok = true, perche = '';
    const sbaglia = Math.random() < 0.5;
    if (tipo === 'normale' && sbaglia && lv >= 3 && Math.random() < 0.5) {   // sbaglio sottile: biscotti secchi con fette integrali
      v = v.filter(x => !SOLIDO.includes(x)); v.push('Fette integrali', 'Biscotti secchi'); ok = false; perche = 'O biscotti o fette, anche se integrali o secchi';
    } else if (tipo === 'normale') {
      if (sbaglia) { if (Math.random() < 0.5) { v = v.filter(x => !SOLIDO.includes(x)); v.push('Fette', 'Biscotti'); perche = 'O biscotti o fette, mai insieme'; } else { v = v.filter(x => x !== 'Zucchero'); v.push('Dolcificante'); perche = 'Il dolcificante solo ai diabetici'; } ok = false; }
    } else if (tipo === 'diabetico') {
      v = v.filter(x => x !== 'Zucchero'); v.splice(1, 0, sbaglia ? 'Zucchero' : 'Dolcificante');
      ok = !sbaglia; perche = sbaglia ? 'Al diabetico va il dolcificante' : '';
    } else if (tipo === 'digiuno') {
      ok = false; perche = 'A digiuno: niente colazione';
    } else {
      v = v.filter(x => !SOLIDO.includes(x) && x !== 'Frutta' && x !== 'Fruttino');
      if (sbaglia) { if (Math.random() < 0.5) { v.splice(1, 0, 'Addensante'); v.push(rnd(SOLIDO)); } else perche = 'Bevanda senza addensante'; if (!perche) perche = 'Al disfagico niente cibo solido'; }
      else { v.splice(1, 0, 'Addensante'); if (Math.random() < 0.6) v.push('Crema biscotti'); }
      ok = !sbaglia;
    }
    const tag = { normale: '', diabetico: 'Diabetico', digiuno: 'Digiuno', disfagico: 'Disfagico' }[tipo];
    return { letto, tag, testo: v.join(' · '), ok, perche };
  }
  function prossima() {
    const lv = livello(); S.lv = lv; S.tQ = lv >= 4 ? 5 : 0;
    if (lv >= 2 && Math.random() < (lv >= 3 ? 0.4 : 0.25)) { const r = rnd(REGOLE); S.q = { regola: true, testo: r[0], ok: r[1], perche: r[2] }; }
    else S.q = domandaVassoio();
    disegna();
  }
  function disegna() {
    const q = S.q;
    $('snOra').textContent = Math.max(0, Math.ceil(S.resto)) + ' s'; $('snPunti').textContent = S.punti;
    $('snSerie').textContent = 'Livello ' + S.lv + (S.serie >= 3 ? ' · Serie ' + S.serie : '');
    if (q.regola) { $('snTesta').innerHTML = '<b>Regola del reparto</b>'; $('snTesto').textContent = q.testo; $('snDom').textContent = ''; }
    else {
      $('snTesta').innerHTML = '<b>Letto ' + q.letto + '</b>' + (q.tag ? '<span class="czM ' + ({ Diabetico: 'd', Digiuno: 'g', Disfagico: 'f' }[q.tag]) + '">' + q.tag + '</span>' : '');
      $('snTesto').textContent = q.testo; $('snDom').textContent = 'Il vassoio va bene?';
    }
    adatta();
    scena(q.regola ? null : q.letto);
  }
  // il testo deve stare sempre tutto nel riquadro: parte grande e si rimpicciolisce solo se serve
  function adatta() {
    const t = $('snTesto'); let fs = 22; t.style.fontSize = fs + 'px';
    while (fs > 13 && t.scrollHeight > t.clientHeight + 1) { fs--; t.style.fontSize = fs + 'px'; }
  }
  window.addEventListener('resize', () => { if (S && S.q && $('snGioco').style.display !== 'none') adatta(); });
  // scena: porta della camera e il personaggio col vassoio in mano
  function scena(letto) {
    const c = $('snCv'), g = c.getContext('2d'), W = c.width, H = c.height, fy = H - 18;
    g.fillStyle = '#16404f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b4556'; g.fillRect(0, fy, W, H - fy);
    g.fillStyle = '#0e2c38'; g.fillRect(0, fy - 70, W, 5);
    const dx = W * 0.62, dw = 96, dh = H - 70;
    g.fillStyle = letto ? (letto <= 26 ? '#2f6f8f' : '#5c4f9e') : '#4b3b3b'; g.fillRect(dx, fy - dh, dw, dh);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(dx + 14, fy - dh + 18, dw - 28, 48);
    g.fillStyle = '#e8f1f4'; g.beginPath(); g.arc(dx + dw - 14, fy - dh / 2, 4, 0, 7); g.fill();
    const lab = letto ? (letto % 2 ? letto + '-' + (letto + 1) : (letto - 1) + '-' + letto) : 'Reparto';
    g.font = '700 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e8f1f4'; g.fillRect(dx + dw / 2 - 44, fy - dh - 34, 88, 28); g.fillStyle = '#0d2530'; g.fillText(lab, dx + dw / 2, fy - dh - 20);
    sprite(prefs.pg, letto ? 'servizio' : 'cartellina', W * 0.3, fy + 6, H - 20, false, g);
  }
  function rispondi(si, scaduto) {
    if (!S || S.finito) return;
    if (scaduto) S.q.perche = 'Tempo scaduto · ' + (S.q.perche || (S.q.ok ? 'andava bene' : 'non andava bene'));
    const giusto = si === S.q.ok;
    if (giusto) { S.serie++; S.giuste++; S.serieMax = Math.max(S.serieMax || 0, S.serie); S.punti += 10 * S.lv + (S.serie >= 3 ? 5 : 0); if (livello() > S.lv) setTimeout(() => toast('Livello ' + livello() + (livello() === 4 ? ': 5 secondi per rispondere' : '')), 950); Suono.play('consegna'); toast(S.serie >= 3 ? 'Giusto · Serie ' + S.serie : 'Giusto'); }
    else { S.serie = 0; S.sbagliate++; S.errori.push({ q: S.q.regola ? S.q.testo : 'Letto ' + S.q.letto + (S.q.tag ? ' (' + S.q.tag + ')' : '') + ': ' + S.q.testo, ok: S.q.ok, perche: S.q.perche }); S.punti = Math.max(0, S.punti - 5); Suono.play('errore'); if (prefs.vibra && navigator.vibrate) navigator.vibrate(100); toast('Sbagliato: ' + (S.q.perche || (S.q.ok ? 'andava bene' : 'non andava bene')), true); }
    prossima();
  }
  function toast(t, err) { const el = $('snToast'); el.textContent = t; el.className = err ? 'err on' : 'on'; clearTimeout(toastT); toastT = setTimeout(() => { el.className = ''; }, err ? 2000 : 900); }
  function inizia() {
    Suono.sblocca(); S = { resto: DURATA, punti: 0, serie: 0, serieMax: 0, giuste: 0, sbagliate: 0, finito: false, errori: [], lv: 1, tQ: 0 };
    $('snGioco').style.display = 'flex'; $('snFine').style.display = 'none';
    prossima(); clearInterval(timer); let t0 = performance.now();
    timer = setInterval(() => {
      const t = performance.now(), dt = (t - t0) / 1000; if (!S.pausa) S.resto -= dt; t0 = t;
      if (S.tQ > 0) { S.tQ -= dt; if (S.tQ <= 0) { S.tQ = 0; rispondi(!S.q.ok, true); } }
      if (S.lv >= 4 && S.tQ > 0) $('snSerie').textContent = 'Livello 4 · ' + Math.ceil(S.tQ) + ' s' + (S.serie >= 3 ? ' · Serie ' + S.serie : '');
      $('snOra').textContent = Math.max(0, Math.ceil(S.resto)) + ' s';
      if (S.resto <= 0) fine();
    }, 200);
  }
  function fine() {
    clearInterval(timer); S.finito = true; Suono.play('giro');
    const rec = prefs.recordSino || 0, nuovo = S.punti > rec; if (nuovo) { prefs.recordSino = S.punti; salvaPrefs(); }
    $('snGioco').style.display = 'none'; $('snFine').style.display = 'flex';
    $('snRis').innerHTML = '<span>Punti</span><b>' + S.punti + (nuovo ? ' · Record' : '') + '</b><span>Giuste</span><b>' + S.giuste + '</b><span>Sbagliate</span><b>' + S.sbagliate + '</b><span>Record</span><b>' + Math.max(rec, S.punti) + '</b>';
    $('snErr').innerHTML = S.errori.length ? '<div class="mut" style="font-size:14px">Da ripassare</div>' + S.errori.map(e => '<div class="snE"><div>' + e.q + '</div><b class="' + (e.ok ? 'si' : 'no') + '">' + (e.ok ? 'Sì' : 'No') + '</b>' + (e.perche ? '<span>' + e.perche + '</span>' : '') + '</div>').join('') : '';
    segnaStat('sino', S.punti, S.giuste); prefs.stat.sino.serie = Math.max(prefs.stat.sino.serie || 0, S.serieMax || 0); salvaPrefs();
    classificaMini($('snWeb'), 'sino', S.punti); $('snSfida').innerHTML = htmlSfida('sino', 'x', S.punti); controllaMedaglie();
  }
  function apri() { $('snRec').textContent = prefs.recordSino ? 'Record ' + prefs.recordSino : ''; $('snGioco').style.display = 'none'; $('snFine').style.display = 'none'; $('snInizio').style.display = 'flex'; }
  function esci() { clearInterval(timer); S = null; }
  $('snVia').onclick = () => { $('snInizio').style.display = 'none'; inizia(); };
  $('snAncora').onclick = inizia;
  $('snSi').onclick = () => rispondi(true);
  $('snNo').onclick = () => rispondi(false);
  return { apri, esci, get S() { return S; }, rispondi };
})();
