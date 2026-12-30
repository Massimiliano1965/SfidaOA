import asyncio, json, sys
from playwright.async_api import async_playwright
CHECK = r"""(nome) => {
  const out = [];
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const W = innerWidth, H = innerHeight;
  document.querySelectorAll('body *').forEach(el => {
    if (!vis(el) || ['SCRIPT','STYLE','CANVAS','IMG','svg','path','INPUT','SELECT','OPTION','TEXTAREA'].includes(el.tagName)) return;
    let p = el, ok = true; while (p && p !== document.body) { const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden') { ok = false; break; } p = p.parentElement; } if (!ok) return;
    const cs = getComputedStyle(el), txt = (el.innerText || '').trim();
    if (!txt) return;
    const cut = (cs.overflow + cs.overflowX + cs.overflowY).match(/hidden|clip/);
    if (cut && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') out.push(['TAGLIATO', el.id || el.className || el.tagName, txt.slice(0, 70)]);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push(['PUNTINI', el.id || el.className || el.tagName, txt.slice(0, 70)]);
    // testo fuori dallo schermo a destra/sinistra (solo foglie)
    if (!el.children.length) { const r = el.getBoundingClientRect(); if (r.right > W + 2 || r.left < -2) out.push(['FUORI', el.id || el.className || el.tagName, txt.slice(0, 50) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)]); }
  });
  return out;
}"""
async def main():
    W, H = int(sys.argv[1]), int(sys.argv[2]); tag = sys.argv[3]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/turnup.trovareparti.workers.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({"settimana":"2026-12-28","prima":"2026-12-21","sett":{"3":[{"nome":"Massimiliano Previtali","punti":2310},{"nome":"Max","punti":2280},{"nome":"Beppe","punti":1990}]},"prec":{"3":{"nome":"Max","punti":2500}},"lista":[{"nome":"Massimiliano Previtali","punti":2310}]}), headers={'Access-Control-Allow-Origin':'*'}))
        await pg.goto('file:///home/claude/sfidaoa/www/index.html'); await pg.wait_for_timeout(600)
        rep = []
        async def chk(nome):
            await pg.wait_for_timeout(350)
            r = await pg.evaluate(CHECK, nome)
            await pg.screenshot(path=f'audit/{tag}_{nome}.png')
            rep.append((nome, r))
        await chk('splash')
        await pg.click('#splash'); await pg.wait_for_timeout(1500); await chk('menu')
        await pg.evaluate("prefs.tuttiLiv=true; prefs.nome='Massimiliano Previtali'; salvaPrefs()")
        for scr in ['livelli','come','stat','impo','colaz','sino']:
            await pg.evaluate(f"vai('{scr}')"); await chk(scr)
        # colazione: foglio, giro, fine
        await pg.evaluate("vai('colaz')"); await pg.click('#czLiv .liv >> nth=2'); await chk('cz_foglio')
        await pg.click('#czVia'); await chk('cz_giro')
        await pg.evaluate("Colaz && Colaz.fine ? Colaz.fine() : 0")
        # sino: tutte le regole
        await pg.evaluate("vai('sino')"); 
        await pg.evaluate("document.querySelector('#snVia, #snInizio .btn') && document.querySelector('#snVia, #snInizio .btn').click()")
        await pg.wait_for_timeout(400)
        lungo = await pg.evaluate(r"""() => { const t = document.getElementById('snTesto'); if (!t) return 'no'; const reg = ['Stai servendo la cena col carrello aperto: ti chiamano per una consegna in un altro reparto. Vai?','Durante il pranzo un esame chiama: perdi punti se aspetti a fine pasto?','I farmaci speciali si ritirano senza la richiesta del coordinatore?','Caffellatte · Addensante · Zucchero · Fette integrali · Biscotti secchi · Fruttino']; const r = []; reg.forEach(x => { t.textContent = x; if (t.scrollHeight > t.clientHeight + 2) r.push('TAGLIATA: ' + x.slice(0, 40)); }); return r; }""")
        rep.append(('sino_domande', lungo)); await chk('sino_gioco')
        # gioco: mappa
        for vista in ['mappa', 'tre']:
            await pg.evaluate(f"vai('menu'); prefs.vista='{vista}'; vai('livelli')"); await pg.click('#livList .liv >> nth=4'); await pg.wait_for_timeout(2800)
            await pg.evaluate("chiudiSceltaCamera(); G.chiamate.push({nome:'arianna',arg:null,dal:G.min}); EV.biancExtra(); EV.monoExtra(); EV.stupefacenti && EV.stupefacenti(); segnaUI()"); await chk(vista + '_telefono')
            await pg.evaluate("rispondi(); sceltaCamera(CAMERE); aggiornaSceltaCamera(); infoCamera('c27')"); await chk(vista + '_camere')
            await pg.evaluate("chiudiSceltaCamera(); avviaCena(); G.p.loc='atrio'; apriFoglio()"); await chk(vista + '_foglio')
            await pg.evaluate("mostraOv('ovFoglio',false); arrivaFarmacia(); const t=taskAperti('farm')[0]; if(t) apriDividi(t)"); await chk(vista + '_farmacia')
            await pg.evaluate("mostraOv('ovDividi',false); apriPc(null)"); await chk(vista + '_pc')
            await pg.evaluate("mostraOv('ovPc',false); $('bPausa').click()"); await chk(vista + '_pausa')
            await pg.evaluate("$('pReg').click()"); await chk(vista + '_registro')
            await pg.evaluate("mostraOv('ovReg',false); mostraOv('ovPausa',false); G.pausa=false; partiViaggio({rep:'Cardiologia',piano:'Piano 2',durata:8})"); await pg.wait_for_timeout(600); await chk(vista + '_viaggio')
            await pg.evaluate("mostraOv('viaggio',false); G.viaggio=null; G.modKm={B:4000}; G.modRit={C:2}; G.errTesti=['Letto 4: scelta sbagliata']; G.errori=1; fineTurno()"); await pg.wait_for_timeout(1500)
            await pg.click('#fAri'); await chk(vista + '_fine')
        print(json.dumps({'errori': errs, 'rep': rep}, ensure_ascii=False, indent=0))
        await b.close()
asyncio.run(main())
