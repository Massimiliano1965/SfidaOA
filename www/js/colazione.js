/* ===== Sfida Colazione: si compone la colazione letto per letto =====
   Regole (da Max):
   - Il foglio colazione ha numero letto e ingredienti; prima del giro si segnano digiuni e diabetici.
   - Diabetico: al posto dello zucchero va il dolcificante. Alcuni lo sono solo per qualche giorno (terapia).
   - Mai biscotti e fette biscottate insieme: o uno o l'altro.
   - Giorni pari si parte sempre dal letto 48 (pneumo), dispari dal letto 1 (gastro). Nel livello Facile si fa mezzo giro: pari 48-25, dispari 1-24.
   - Disfagico: bevanda con l'addensante; niente fette né biscotti (crema di biscotti), frutta e fruttino diventano mousse di frutta.
   - Durante il giro: visita saltata (il digiuno fa colazione) e rientro dalla visita (porta la colazione).
*/
const Colaz = (() => {
  const ING = {
    te: ['Tè', '🍵', 'b'], caffe: ['Caffè', '☕', 'b'], latte: ['Latte', '🥛', 'b'], cafflatte: ['Caffellatte', '☕', 'b'], camo: ['Camomilla', '🌼', 'b'], acqua: ['Acqua calda', '💧', 'b'],
    zucchero: ['Zucchero', '<b class="bz"></b>', 'z'], dolcif: ['Dolcificante', '<b class="bz d"></b>', 'z'], limone: ['Limone', '🍋', 'z'],
    fette: ['Fette', '🍞', 'c'], integrali: ['Fette integrali', '🍞', 'c'], biscotti: ['Biscotti', '🍪', 'c'], secchi: ['Biscotti secchi', '🍪', 'c'],
    marmellata: ['Marmellata', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" style="vertical-align:middle"><rect x="5" y="2.5" width="14" height="4" rx="1.2" fill="#e23b3b"/><path d="M7 2.5v4M11 2.5v4M15 2.5v4" stroke="#fff" stroke-width="1.1"/><rect x="4" y="6.5" width="16" height="15" rx="3.5" fill="#c0122e" stroke="#f3dce0" stroke-width="1"/><rect x="6.5" y="10" width="11" height="8" rx="1.5" fill="#fff6ea"/><path d="M12 11.6c-2.1 0-3 1.6-2.4 3.2.5 1.3 1.6 2 2.4 2.6.8-.6 1.9-1.3 2.4-2.6.6-1.6-.3-3.2-2.4-3.2z" fill="#e8283c"/><path d="M10.4 11.9l1.6.8 1.6-.8-.8-.9H11.2z" fill="#2f9e44"/><circle cx="11.2" cy="14" r=".35" fill="#ffd34d"/><circle cx="12.8" cy="14.6" r=".35" fill="#ffd34d"/><circle cx="12" cy="15.8" r=".35" fill="#ffd34d"/><rect x="6" y="8" width="1.6" height="11" rx=".8" fill="#fff" opacity=".35"/></svg>', 'c'], yogurt: ['Yogurt', '🥣', 'x'], addens: ['Addensante', '🥄', 'z'], crema: ['Crema biscotti', '🥣', 'c'], omog: ['Mousse frutta', '🍐', 'x'], frutta: ['Frutta', '🍎', 'x'], fruttino: ['Fruttino', '🧃', 'x'], sacchetto: ['Sacchetto aggiuntivo', '🛍️', 'x']
  };
  const BEV = ['te', 'caffe', 'latte', 'cafflatte', 'camo', 'acqua'];
  const PANE = ['fette', 'integrali'], BISC = ['biscotti', 'secchi'];
  const LIV = {
    facile: { nome: 'Facile', letti: 24, dig: 1, diab: 1, dis: 0, temp: 0, scad: 0, eventi: 1, extra: 0.15 },
    normale: { nome: 'Normale', letti: 48, dig: 5, diab: 4, dis: 2, temp: 2, scad: 0, eventi: 2, extra: 0.3 },
    difficile: { nome: 'Difficile', letti: 48, dig: 7, diab: 5, dis: 3, temp: 3, scad: 2, eventi: 4, extra: 0.45 }
  };
  const VEL = 10;          // 1 secondo reale = 10 secondi di turno
  const INIZIO = 7 * 60 + 30;
  let S = null, timer = 0, toastT = 0, serviti = 0, servitiT = 0;
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const mischia = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let oggi = new Date(); const gg = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  const hhmm = m => { m = Math.floor(m); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  function ordine(L) {
    const o = [rnd(['te', 'te', 'caffe', 'cafflatte', 'cafflatte', 'latte', 'camo', 'acqua', 'caffe'])];
    if (Math.random() < 0.7 && o[0] !== 'acqua') o.push('zucchero');
    if (o[0] === 'te' && Math.random() < 0.35) o.push('limone');
    const r = Math.random();
    if (r < 0.5) { o.push(rnd(PANE)); if (Math.random() < 0.65) o.push('marmellata'); }
    else if (r < 0.9) o.push(rnd(BISC));
    if (Math.random() < L.extra * 0.4) o.push('yogurt');
    if (Math.random() < L.extra * 0.5) o.push(rnd(['frutta', 'fruttino']));
    if (Math.random() < 0.12) o.push('sacchetto');   // preparato in cucina: va solo messo sul vassoio
    return o;
  }

  function nuovo(livKey) {
    oggi = new Date(); const L = LIV[livKey], pari = oggi.getDate() % 2 === 0, da = pari ? 49 - L.letti : 1, letti = [];
    for (let i = da; i < da + L.letti; i++) letti.push({ n: i, ord: ordine(L), dig: false, diab: false, dis: false, temp: null, segno: '', fatto: false, ok: null });
    const pool = mischia(letti.slice());
    pool.slice(0, L.dig).forEach(b => b.dig = true);
    pool.slice(L.dig, L.dig + L.diab).forEach(b => b.diab = true);
    // il foglio è sempre aggiornato: chi è diabetico anche solo per la terapia compare tra i diabetici
    pool.slice(L.dig + L.diab, L.dig + L.diab + L.temp).forEach(b => b.diab = true);
    const k0 = L.dig + L.diab + L.temp; pool.slice(k0, k0 + (L.dis || 0)).forEach(b => b.dis = true);
    letti.forEach(b => { b.digIniz = b.dig; b.diabIniz = b.diab; });
    const giro = letti.map(b => b.n); if (pari) giro.reverse();
    S = { liv: livKey, L, letti, giro, pos: 0, min: INIZIO, punti: 0, err: 0, giusti: 0, errSegni: 0, attesa: [], vassoio: [], eventi: [], fase: 'foglio', pausa: false, qui: giro[0], log: [], pari };
    // eventi durante il giro: a che punto del giro scattano
    const quando = [0.3, 0.55, 0.8, 1.01].slice(0, L.eventi);
    S.eventi = quando.map(q => ({ q, fatto: false }));
  }

  /* ---- interfaccia ---- */
  function costruisciInizio() {
    const L = $('czLiv'); L.innerHTML = '';
    $('czImg').src = ASSETS.vassColaz;
    const rec = prefs.recordColaz || {};
    Object.keys(LIV).forEach((k, i) => {
      const v = LIV[k], b = document.createElement('button'); b.className = 'liv';
      b.innerHTML = '<div class="n">' + (i + 1) + '</div><div><div class="t">' + v.nome + '</div><div class="s">' + (v.letti === 24 ? 'Mezzo giro, ' + (new Date().getDate() % 2 === 0 ? 'letti 48-25' : 'letti 1-24') : '48 letti') + (v.eventi > 2 ? ' · Più chiamate' : '') + (rec[k] ? ' · Record ' + rec[k] : '') + '</div></div>';
      b.onclick = () => { Suono.sblocca(); nuovo(k); mostraFoglio(); };
      L.appendChild(b);
    });
  }
  function fase(id) { ['czInizio', 'czFoglio', 'czGiro', 'czFine'].forEach(f => $(f).style.display = f === id ? 'flex' : 'none'); }

  function mostraFoglio() {
    fase('czFoglio');
    const dig = S.letti.filter(b => b.dig).map(b => b.n), diab = S.letti.filter(b => b.diab).map(b => b.n);
    let h = '<div class="czLista"><div><b>Digiuni:</b> ' + dig.join(', ') + '</div><div><b>Diabetici:</b> ' + diab.join(', ') + '</div>';
    const dis = S.letti.filter(b => b.dis).map(b => b.n); if (dis.length) h += '<div><b>Disfagici:</b> ' + dis.join(', ') + '</div>';
    h += '<div class="mut">Oggi è ' + gg(oggi) + ' · Giorno ' + (S.pari ? 'pari: parti dal letto 48, pneumo' : 'dispari: parti dal letto 1, gastro') + '</div></div>';
    S.lista = h; $('czElenco').innerHTML = h;
    ariFoglio(); disegnaGriglia();
  }
  function ariFoglio() { const el = $('czAri'); if (el && ASSETS.ari) el.innerHTML = '<img src="' + ASSETS.ari.foglio + '" alt=""><div><b>Caposala</b><span>Ecco il foglio di oggi: segna digiuni e diabetici' + (S.L.dis ? ' e disfagici' : '') + '.</span></div>'; }
  function disegnaGriglia() {
    const g = $('czGriglia'); g.innerHTML = '';
    S.letti.forEach(b => {
      const c = document.createElement('button'); c.className = 'czCel ' + ({ D: 'sD', G: 'sG', F: 'sF' }[b.segno] || '');
      c.innerHTML = '<b>' + b.n + '</b><span>' + ({ D: 'Diab', G: 'Dig', F: 'Disf' }[b.segno] || '') + '</span>';
      const giro = S.L.dis ? ['', 'G', 'D', 'F'] : ['', 'G', 'D'];
      c.onclick = () => { b.segno = giro[(giro.indexOf(b.segno) + 1) % giro.length]; Suono.play('tocco'); disegnaGriglia(); };
      g.appendChild(c);
    });
  }
  function iniziaGiro() {
    S.letti.forEach(b => { if ((b.segno === 'G') !== b.dig || (b.segno === 'D') !== (b.diab && !b.dig) || (b.segno === 'F') !== (b.dis && !b.dig)) S.errSegni++; });
    S.fase = 'giro'; S.qui = S.giro[0]; S.vassoio = []; fase('czGiro');
    costruisciTasti(); aggiornaGiro();
    clearInterval(timer); let t0 = performance.now();
    timer = setInterval(() => { const t = performance.now(), dt = (t - t0) / 1000; t0 = t; if (S && S.fase === 'giro' && !S.pausa) { S.min += dt * VEL / 60; $('czOra').textContent = hhmm(S.min); } }, 250);
  }
  function costruisciTasti() {
    const g = $('czTasti'); g.innerHTML = '';
    // righe fisse per gruppo: bevande, zucchero, pane e biscotti, extra (il sacchetto, raro, in fondo a destra)
    const ORD = S.L.dis ? ['te', 'caffe', 'latte', 'cafflatte', 'camo', 'acqua', 'zucchero', 'dolcif', 'limone', 'fette', 'integrali', 'marmellata', 'biscotti', 'secchi', 'crema', 'yogurt', 'frutta', 'fruttino', 'addens', 'omog', 'sacchetto']
      : ['te', 'caffe', 'latte', 'cafflatte', 'camo', 'acqua', 'zucchero', 'dolcif', 'limone', 'fette', 'integrali', 'marmellata', 'biscotti', 'secchi', '', 'yogurt', 'frutta', 'fruttino', '', '', 'sacchetto'];
    ORD.forEach(k => {
      if (!k) { g.appendChild(document.createElement('i')); return; }
      const [nome, ic, cat] = ING[k], b = document.createElement('button'); b.className = 'czT c' + cat; b.dataset.k = k;
      b.innerHTML = '<i>' + ic + '</i>' + nome;
      b.onclick = () => metti(k);
      g.appendChild(b);
    });
  }
  function letto(n) { return S.letti.find(b => b.n === n); }
  function metti(k) {
    if (S.pausa) return;
    const i = S.vassoio.indexOf(k);
    if (i >= 0) S.vassoio.splice(i, 1);
    else {
      if (ING[k][2] === 'b') S.vassoio = S.vassoio.filter(x => ING[x][2] !== 'b');   // una sola bevanda
      S.vassoio.push(k);
    }
    Suono.play('presa'); aggiornaVassoio();
  }
  function aggiornaVassoio() {
    $('czVass').innerHTML = S.vassoio.length ? S.vassoio.map(k => '<span class="czC">' + ING[k][1] + ' ' + ING[k][0] + '</span>').join('') : '<span class="mut">Vassoio vuoto: tocca gli ingredienti</span>';
    document.querySelectorAll('#czTasti .czT').forEach(b => b.classList.toggle('on', S.vassoio.includes(b.dataset.k)));
  }
  function aggiornaGiro() {
    const b = letto(S.qui), inAttesa = S.attesa.find(a => a.n === S.qui);
    $('czOra').textContent = hhmm(S.min); $('czPunti').textContent = S.punti;
    // lista attaccata al carrello: digiuni e diabetici sempre in vista, il letto attuale evidenziato
    const num = x => x.n === S.qui ? '<u>' + x.n + '</u>' : x.n;
    const dig = S.letti.filter(x => x.digIniz).map(num), dia = S.letti.filter(x => x.diabIniz).map(num);
    const dis = S.letti.filter(x => x.dis).map(num);
    $('czStrip').classList.toggle('tre', !!S.L.dis);
    $('czStrip').innerHTML = '<div><b class="g">Digiuni</b> ' + (dig.join(' · ') || '—') + '</div><div><b class="d">Diabetici</b> ' + (dia.join(' · ') || '—') + '</div>' + (S.L.dis ? '<div><b class="f">Disfagici</b> ' + (dis.join(' · ') || '—') + '</div>' : '');
    $('czN').textContent = 'Letto ' + b.n;
    $('czSegni').innerHTML = (b.segno === 'G' ? '<span class="czM g">Digiuno</span>' : '') + (b.segno === 'D' ? '<span class="czM d">Diabetico</span>' : '') + (b.segno === 'F' ? '<span class="czM f">Disfagico</span>' : '') + (inAttesa ? '<span class="czM a">' + inAttesa.perche + '</span>' : '');
    $('czOrd').innerHTML = b.ord.map(k => '<span class="czC">' + ING[k][1] + ' ' + ING[k][0] + '</span>').join('');
    // sicurezza: tutto quello che c'è sul foglio deve vedersi, se non ci sta si rimpicciolisce
    const o = $('czOrd'); o.classList.remove('stretto'); if (o.scrollHeight > o.clientHeight + 1) o.classList.add('stretto');
    const fatti = S.pos, tot = S.giro.length;
    $('czProg').style.width = (100 * Math.min(fatti, tot) / tot) + '%';
    $('czGiroTxt').textContent = S.pos < tot ? 'Giro ' + fatti + '/' + tot : 'Giro finito';
    const pa = $('czAttesa'); pa.innerHTML = '';
    S.attesa.forEach(a => { const c = document.createElement('button'); c.className = 'czA' + (a.n === S.qui ? ' qui' : ''); c.textContent = 'Letto ' + a.n; c.onclick = () => vaiAlLetto(a.n); pa.appendChild(c); });
    if (!S.attesa.length) pa.innerHTML = '<span class="mut">' + (S.pos < tot ? 'Nessuna chiamata' : '') + '</span>';
    const finito = S.pos >= tot && !S.attesa.length;
    $('czServi').style.display = finito ? 'none' : ''; $('czSalta').style.display = finito ? 'none' : '';
    $('czFinisci').style.display = finito ? '' : 'none';
    $('czCard').style.visibility = finito ? 'hidden' : 'visible';
    aggiornaVassoio();
    disegnaAvatar();
  }
  function disegnaAvatar() {
    const c = $('czAv'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    sprite(prefs.pg, S.vassoio.length ? 'servizio' : 'cartellina', c.width / 2, c.height - 2, c.height - 4, false, g);
  }
  function toast(t, err) {
    const el = $('czToast'); el.textContent = t; el.className = err ? 'err on' : 'on';
    clearTimeout(toastT); toastT = setTimeout(() => { el.className = ''; }, err ? 2200 : 1400);
  }
  function contaServito() {   // niente spam: "Serviti 6 letti" a gruppi
    serviti++; clearTimeout(servitiT);
    servitiT = setTimeout(() => { if (serviti) toast(serviti === 1 ? 'Colazione servita' : 'Serviti ' + serviti + ' letti'); serviti = 0; }, 1300);
  }
  function errore(t, p) { S.err++; S.punti -= p; S.log.push(hhmm(S.min) + ' ' + t); Suono.play('errore'); if (prefs.vibra && navigator.vibrate) navigator.vibrate(120); toast(t, true); }

  function atteso(b) {
    let w = b.ord.map(k => k === 'zucchero' && b.diab ? 'dolcif' : k);
    if (b.dis) {   // disfagico: tutto morbido e la bevanda addensata
      const solidi = w.some(k => PANE.includes(k) || BISC.includes(k) || k === 'marmellata');
      w = w.filter(k => !PANE.includes(k) && !BISC.includes(k) && k !== 'marmellata').map(k => k === 'frutta' || k === 'fruttino' ? 'omog' : k);
      if (solidi) w.push('crema');
      if (w.some(k => BEV.includes(k))) w.push('addens');
    }
    return w;
  }
  function confronta(b, v) {
    const want = atteso(b), haP = v.some(k => PANE.includes(k)), haB = v.some(k => BISC.includes(k));
    if (haP && haB) return 'biscotti e fette insieme';
    if (b.diab && v.includes('zucchero')) return 'zucchero a un diabetico';
    if (!b.diab && v.includes('dolcif')) return 'dolcificante a chi non è diabetico';
    if (b.dis && (haP || haB || v.includes('frutta'))) return 'cibo solido a un disfagico';
    if (b.dis && !v.includes('addens')) return 'bevanda senza addensante';
    const manca = want.filter(k => !v.includes(k)), troppo = v.filter(k => !want.includes(k));
    if (manca.length) return 'manca ' + ING[manca[0]][0].toLowerCase();
    if (troppo.length) return 'in più ' + ING[troppo[0]][0].toLowerCase();
    return '';
  }
  function servi() {
    if (S.pausa) return;
    const b = letto(S.qui);
    if (!S.vassoio.length) { toast('Il vassoio è vuoto', true); return; }
    if (b.dig) { errore('Letto ' + b.n + ' è a digiuno' + (b.segno === 'G' ? '!' : ': era nella lista digiuni'), 50); b.fatto = true; avanza(); return; }
    const e = confronta(b, S.vassoio);
    if (e) errore('Letto ' + b.n + ': ' + e, 20);
    else { S.giusti++; S.punti += 10; Suono.play('consegna'); contaServito(); }
    b.fatto = true; b.ok = !e;
    S.attesa = S.attesa.filter(a => a.n !== b.n);
    avanza();
  }
  function salta() {
    if (S.pausa) return;
    const b = letto(S.qui);
    if (b.dig) { S.punti += 5; Suono.play('tocco'); toast('Letto ' + b.n + ': digiuno'); b.fatto = true; }
    else { errore('Letto ' + b.n + ' è rimasto senza colazione', 20); if (!S.attesa.some(a => a.n === b.n)) S.attesa.push({ n: b.n, perche: 'Senza colazione' }); }
    avanza();
  }
  function avanza() {
    S.vassoio = [];
    const tot = S.giro.length;
    // dopo una chiamata fuori giro si riprende dal punto del giro
    if (S.fuori) { S.fuori = false; S.min += distanza(S.qui, S.giro[Math.min(S.pos, tot - 1)]) * 0.12; }
    else { S.pos++; S.min += 0.25; }
    controllaEventi();
    if (S.pos < tot) S.qui = S.giro[S.pos];
    else if (S.attesa.length) { vaiAlLetto(S.attesa[0].n, true); return; }
    aggiornaGiro();
  }
  function distanza(a, b) { return Math.abs(Math.ceil(a / 2) - Math.ceil(b / 2)); }
  function vaiAlLetto(n, auto) {
    if (S.pausa) return;
    if (n === S.qui) return;
    S.min += distanza(S.qui, n) * 0.12; S.qui = n; S.vassoio = []; S.fuori = S.pos < S.giro.length;
    if (!auto) Suono.play('tocco');
    aggiornaGiro();
  }
  function controllaEventi() {
    const tot = S.giro.length, q = S.pos / tot;
    S.eventi.forEach(ev => {
      if (ev.fatto || q < ev.q) return;
      ev.fatto = true;
      const passati = new Set(S.giro.slice(0, S.pos));
      const digP = S.letti.filter(b => b.dig && passati.has(b.n)), dig = S.letti.filter(b => b.dig);
      let b, perche;
      if (digP.length && Math.random() < 0.55) { b = rnd(digP); perche = 'Rientrato dalla visita'; }
      else if (dig.length) { b = rnd(dig); perche = 'Visita saltata'; }
      if (!b) return;
      b.dig = false; b.fatto = false; b.ord = ordine(S.L);
      if (!S.attesa.some(a => a.n === b.n)) S.attesa.push({ n: b.n, perche });
      S.log.push(hhmm(S.min) + ' Letto ' + b.n + ': ' + perche.toLowerCase());
      Suono.play('urgenza'); if (prefs.vibra && navigator.vibrate) navigator.vibrate([90, 60, 90]);
      toast('Letto ' + b.n + ': ' + perche.toLowerCase() + ', porta la colazione');
    });
  }
  function finisci() {
    S.fase = 'fine'; clearInterval(timer);
    // chi doveva mangiare ed è rimasto senza
    const senza = S.letti.filter(b => !b.dig && !b.fatto).length;
    const durata = S.min - INIZIO, bonusT = Math.max(0, Math.round((50 - durata) * 4));
    const tot = Math.max(0, S.punti + bonusT - senza * 20);
    const rec = prefs.recordColaz || {}, nuovoR = tot > (rec[S.liv] || 0);
    if (nuovoR) { rec[S.liv] = tot; prefs.recordColaz = rec; salvaPrefs(); }
    const giudizio = S.err === 0 && durata <= 45 ? 'Colazione da veterano!' : S.err <= 2 ? 'Buon giro' : 'Il carrello ti ha battuto: riprova!';
    $('czRis').innerHTML = '<h2>' + giudizio + '</h2>' +
      '<div class="riga"><span>Durata del giro</span><b>' + Math.round(durata) + ' min</b></div>' +
      '<div class="riga"><span>Colazioni giuste</span><b>' + S.giusti + '</b></div>' +
      '<div class="riga"><span>Errori</span><b>' + S.err + '</b></div>' +
      '<div class="riga"><span>Sbagli sul foglio</span><b>' + S.errSegni + '</b></div>' +
      '<div class="riga"><span>Bonus tempo</span><b>+' + bonusT + '</b></div>' +
      '<div class="riga"><span>Punti</span><b>' + tot + (nuovoR ? ' · Record!' : '') + '</b></div>' +
      (S.log.length ? '<div class="czLog">' + S.log.slice(-8).join('<br>') + '</div>' : '') +
      '<div id="czWeb" class="clMini"></div>' + htmlSfida('colaz', S.liv, tot) +
      (S.err === 0 && S.errSegni === 0 && ASSETS.ari ? '<div class="ariBox"><img src="' + ASSETS.ari.applaude + '" alt=""><div><b>Caposala</b><span>Colazione perfetta, brava squadra!</span></div></div>' : '');
    segnaStat('cz_' + S.liv, tot, S.err === 0 && S.errSegni === 0 ? 1 : 0);
    Suono.play('giro'); fase('czFine'); classificaMini($('czWeb'), S.liv, tot); controllaMedaglie();
  }
  function pausa(on) {
    if (!S || S.fase !== 'giro') return false;
    S.pausa = on; mostraOv('ovCz', on); return true;
  }

  /* ---- collegamenti ---- */
  function apri() { S = null; clearInterval(timer); fase('czInizio'); costruisciInizio(); }
  $('czVia').onclick = () => { Suono.sblocca(); iniziaGiro(); };
  $('czServi').onclick = servi;
  $('czSalta').onclick = salta;
  $('czSvuota').onclick = () => { S.vassoio = []; aggiornaVassoio(); disegnaAvatar(); };
  $('czFinisci').onclick = finisci;
  $('czPausa').onclick = () => pausa(true);
  $('czLista').onclick = () => {
    if (!S) return; Suono.play('tocco');
    const ev = S.log.filter(l => /visita/.test(l));
    $('czListaTxt').innerHTML = S.lista + (ev.length ? '<div class="czLista" style="margin-top:8px"><b>Durante il giro:</b><br>' + ev.join('<br>') + '</div>' : '');
    mostraOv('ovCzL', true);
  };
  $('czListaOk').onclick = () => mostraOv('ovCzL', false);
  $('czRiprendi').onclick = () => pausa(false);
  $('czEsci').onclick = () => { mostraOv('ovCz', false); apri(); };
  $('czAncora').onclick = () => { nuovo(S.liv); mostraFoglio(); };
  $('czMenu').onclick = () => vai('menu');
  document.addEventListener('visibilitychange', () => { if (document.hidden && $('colaz').classList.contains('on')) pausa(true); });
  document.addEventListener('pause', () => { if ($('colaz').classList.contains('on')) pausa(true); }, false);
  // tasto indietro: chiude la pausa, mette in pausa il giro, dal foglio torna alla scelta
  function indietro() {
    if (!$('colaz').classList.contains('on') || !S) return false;
    if ($('ovCzL').classList.contains('on')) { mostraOv('ovCzL', false); return true; }
    if ($('ovCz').classList.contains('on')) { pausa(false); return true; }
    if (S.fase === 'giro') { pausa(true); return true; }
    if (S.fase === 'foglio') { apri(); return true; }
    return false;
  }
  return { apri, indietro, get S() { return S; }, servi, salta, metti, atteso, letto, finisci, vaiAlLetto };
})();
