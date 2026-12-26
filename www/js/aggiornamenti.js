/* Sfida OA — aggiornamenti, come TurnUp.
   - window.SFIDA_BUILD: numero della build installata (lo scrive GitHub Actions in js/build.js; sul web non c'è: il web si aggiorna da solo).
   - All'apertura dell'app (solo APK ufficiale): se su GitHub c'è una versione più nuova compare la scheda con le novità
     (da novita.json) e il pulsante «Aggiorna»; se non ci sono novità scritte, una fascetta arancione «Nuova versione disponibile».
   - Impostazioni → Aggiornamenti: versione installata, «Controlla aggiornamenti», «Tutti gli aggiornamenti» (novita.json + storico.json).
   Nello storico e nelle novità non vanno MAI cose segrete (gesti nascosti, sblocchi, ecc.). */
(function () {
  const REPO = 'Massimiliano1965/SfidaOA';
  const APK = 'https://github.com/' + REPO + '/releases/latest/download/SfidaOA.apk';
  const build = () => Number(window.SFIDA_BUILD) || 0;
  const ufficiale = () => build() > 0 && !window.SFIDA_PROVA;
  const es = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let NOV = null, STO = null, ULTIMA = 0;

  function leggi(file) { return fetch(file, { cache: 'no-store' }).then(r => r.json()).catch(() => null); }
  function novita() { return NOV ? Promise.resolve(NOV) : leggi('novita.json').then(j => (NOV = j || { versioni: [] })); }
  function storico() { return STO ? Promise.resolve(STO) : leggi('storico.json').then(j => (STO = j || { giorni: [] })); }

  // Ultima versione: dalla release più recente su GitHub (tag v1.0.N → N); se non risponde, dal novita.json del sito
  function ultimaVersione() {
    return fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { cache: 'no-store' })
      .then(r => r.json()).then(j => { const m = /(\d+)$/.exec((j && j.tag_name) || ''); if (!m) throw 0; return +m[1]; })
      .catch(() => leggi('https://massimiliano1965.github.io/SfidaOA/www/novita.json')
        .then(n => Math.max(0, ...((n && n.versioni) || []).map(v => v.build))));
  }
  function apriEsterno(u) { try { if (window.cordova && window.open) { window.open(u, '_system'); return; } } catch (e) { } location.href = u; }
  window.scaricaAggiornamento = () => apriEsterno(APK);

  const ET = { nuovo: ['Novità', '#B84A08', '#FDEBDD'], miglioramento: ['Miglioramento', '#2A4FA0', '#E4ECFA'], correzione: ['Correzione', '#0A6B43', '#E3F1E9'] };
  function schedeHtml(voci) {
    return voci.map(v => { const e = ET[v.tipo] || ET.nuovo;
      return '<div class="agV"><span class="agE" style="background:' + e[2] + ';color:' + e[1] + '">' + e[0] + '</span><div class="agT">' + es(v.titolo) + '</div><div class="agX">' + es(v.testo) + '</div>'
        + (v.dove ? '<div class="agD">' + es(v.dove) + '</div>' : '') + '</div>'; }).join('');
  }
  function chiudiAvvisi() { ['agScheda', 'agFascia'].forEach(id => { const e = document.getElementById(id); if (e) e.remove(); }); }
  window.ignoraAggiornamento = () => { try { localStorage.setItem('sfidaoa_agg_ignora', String(ULTIMA)); } catch (e) { } chiudiAvvisi(); };

  // Scheda con le novità tra la tua build e l'ultima; senza novità scritte, la fascetta
  function mostraNuova(n) {
    novita().then(nv => {
      const voci = [].concat(...(nv.versioni || []).filter(v => v.build > build() && v.build <= n).map(v => v.voci));
      chiudiAvvisi();
      const d = document.createElement('div');
      if (voci.length) {
        d.id = 'agScheda';
        d.innerHTML = '<div class="agBox"><h2>Nuova versione disponibile</h2><div class="mut" style="font-size:14px;margin-bottom:8px">Versione ' + n + ' · tu hai la ' + build() + '</div>'
          + '<div class="agLista">' + schedeHtml(voci) + '</div>'
          + '<button class="btn pri" onclick="scaricaAggiornamento()">Aggiorna</button><button class="btn" onclick="ignoraAggiornamento()">Più tardi</button></div>';
      } else {
        d.id = 'agFascia';
        d.innerHTML = '<span style="flex:1">Nuova versione disponibile</span><button onclick="scaricaAggiornamento()">Aggiorna</button><button class="x" aria-label="Chiudi" onclick="ignoraAggiornamento()">✕</button>';
      }
      document.body.appendChild(d);
    });
  }
  function stato(msg, nuova) {
    const el = document.getElementById('agStato'), bt = document.getElementById('agScarica');
    if (el) { el.textContent = msg; el.style.color = nuova ? '#E8590C' : ''; }
    if (bt) bt.style.display = nuova ? '' : 'none';
  }
  window.controllaAggiornamenti = function () {
    if (!ufficiale()) { stato('Versione web: si aggiorna da sola.', false); return; }
    stato('Controllo…', false);
    ultimaVersione().then(n => {
      ULTIMA = n;
      if (n > build()) { stato('Nuova versione ' + n + ' (tu hai la ' + build() + ').', true); mostraNuova(n); }
      else stato('Hai già l\'ultima versione: ' + build() + '.', false);
    }).catch(() => stato('Non riesco a controllare adesso. Riprova più tardi.', false));
  };

  // Pagina «Tutti gli aggiornamenti»: prima le novità con le schede, poi la storia giorno per giorno
  window.costruisciAggiornamenti = function () {
    const box = document.getElementById('agTutti'); if (!box) return;
    box.innerHTML = '<div class="mut">Carico…</div>';
    Promise.all([novita(), storico()]).then(([nv, st]) => {
      const mesi = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
      const data = s => { const [a, m, g] = s.split('-'); return (+g) + ' ' + mesi[m - 1] + ' ' + a; };
      let h = (nv.versioni || []).slice(0, 6).map(v => '<div class="agVer">Versione ' + v.build + '</div>' + schedeHtml(v.voci)).join('');
      h += '<h3 class="cmH" style="margin-top:16px">Tutta la storia</h3>';
      h += (st.giorni || []).map(g => '<div class="agG"><b>' + data(g.data) + '</b>' + g.voci.map(x => '<div>· ' + es(x) + '</div>').join('') + '</div>').join('');
      box.innerHTML = h;
    });
  };
  function mostraVersione() {
    const v = document.getElementById('agVers');
    if (v) v.textContent = ufficiale() ? 'Versione installata: ' + build() : build() ? 'Versione di prova: ' + build() : 'Versione web: si aggiorna da sola';
    const c = document.getElementById('agControlla'); if (c) c.style.display = ufficiale() ? '' : 'none';
  }
  window.aggiornaInfoVersione = mostraVersione;

  // All'apertura: controllo silenzioso (una volta per avvio), non disturba se hai già detto «Più tardi» per quella versione
  function controlloAvvio() {
    mostraVersione();
    if (!ufficiale()) return;
    ultimaVersione().then(n => {
      ULTIMA = n; let ign = 0; try { ign = +localStorage.getItem('sfidaoa_agg_ignora') || 0; } catch (e) { }
      if (n > build() && n > ign) mostraNuova(n);
    }).catch(() => { });
  }
  if (window.cordova) document.addEventListener('deviceready', () => setTimeout(controlloAvvio, 2500), false);
  else window.addEventListener('load', () => setTimeout(controlloAvvio, 2500));
})();
