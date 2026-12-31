import asyncio,sys
from playwright.async_api import async_playwright
BOT="""(q)=>{const S=Corsa.S,D=1/60;let n=0,foto=[];while(!S.finito&&n<60*400){n++;
 if(q!=='fermo'){ if(S.stop<=0&&S.y<=0){const o=S.O.find(o=>!o.preso&&o.x>S.x&&o.x-S.x<S.L.vel*0.34+4); if(o&&(q==='bravo'||Math.random()<0.02))Corsa.salta(); if(q==='bravo'&&S.bonus.some(b=>!b.preso&&b.x>S.x&&b.x-S.x<S.L.vel*.3))Corsa.salta();}
 if(Corsa.vicino()&&Math.random()<(q==='bravo'?0.3:0.05))Corsa.agisci();}
 Corsa.passo(D);} return [q,S.key,'finito',S.finito,'vite',S.vite,'punti',S.punti,'consegne',S.consegne,'inciampi',S.inciampi,'bonus',S.bonus.filter(b=>b.preso).length,'secondi',Math.round(n/60),'ostacoli',S.O.length]}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':828,'height':364}); errs=[]; await pg.route('**/turnup.trovareparti.workers.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"lista":[],"sett":[{"nome":"Gioia","punti":740},{"nome":"Max","punti":712},{"nome":"Beppe","punti":655},{"nome":"Joe","punti":540},{"nome":"Anna","punti":410}],"prec":{}}', headers={'Access-Control-Allow-Origin':'*'})); pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/sfidaoa/www/index.html'); await pg.wait_for_timeout(500); await pg.click('#splash'); await pg.evaluate("prefs.nome='Max'")
        for q in ('bravo','medio','fermo'):
            for l in range(3):
                await pg.evaluate("vai('corsa')"); await pg.click(f'#coLiv .liv >> nth={l}'); await pg.wait_for_function('!!Corsa.S'); print(await pg.evaluate(BOT,q))
        await pg.screenshot(path='co_perso.png')
        # foto in gioco
        await pg.evaluate("vai('corsa')"); await pg.click('#coLiv .liv >> nth=0'); await pg.wait_for_timeout(300)
        async def a(x,f,extra=''):
            await pg.evaluate(f"(()=>{{const S=Corsa.S;S.pausa=true;S.msgT=0;S.x={x};{extra};Corsa.hud();Corsa.disegna()}})()"); await pg.screenshot(path=f)
        await a('S.T[0].px-60','co1.png')
        await a('S.O[0].x-6','co2.png','S.T[0].fase=1;S.T[0].tempo=S.T[0].tot*.7;S.y=80')
        await a('S.T.find(t=>t.tipo==="pasto").dest[1].x-50','co3.png','S.i=S.T.findIndex(t=>t.tipo==="pasto");S.T[S.i].fase=1;S.T[S.i].fatto=1;S.T[S.i].tempo=S.T[S.i].tot*.4;S.y=0;S.vite=2;S.salvo=0')
        await a('S.bonus[1].x-60','co8.png','S.i=Math.max(0,S.T.findIndex(t=>t.px>S.bonus[1].x));S.y=60;S.vite=2')
        await a('S.fine-150','co4.png','S.i=S.T.length;S.vite=2')
        await pg.evaluate("Corsa.S.x=Corsa.S.fine-1;Corsa.S.pausa=false"); await pg.wait_for_timeout(900); await pg.screenshot(path='co5.png')
        await pg.set_viewport_size({'width':360,'height':725}); await pg.evaluate("vai('corsa')"); await pg.wait_for_timeout(200); await pg.screenshot(path='co6.png')
        await pg.click('#coLiv .liv >> nth=0'); await pg.wait_for_timeout(700); await pg.screenshot(path='co7.png')
        await pg.evaluate("indietro()"); print('pausa',await pg.evaluate("Corsa.S.pausa")); await pg.click('#coEsci'); print('uscito',await pg.evaluate("Corsa.S"), errs); await b.close()
asyncio.run(main())
