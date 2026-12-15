'use strict';
/* Sfida OA — Vista 3D (prova). Usa la stessa logica del gioco: cambia solo come si vede e come ci si muove. */

const T3 = {
  ok: false, fallito: false, renderer: null, scene: null, cam: null, ray: null, ptr: null,
  hit: [], pavimenti: {}, etichette: {}, tex: {}, player: null, ombra: null, npc: null, tazza: null,
  yaw: 0, zoom: 0, camPos: null, drag: null, joy: { x: 0, y: 0, act: false }, ultimo: null, cammina: false, dir: 'giu'
};
const K3 = 0.1;                       // unità 3D per unità di mappa
function w3(x, y) { return [(x - 180) * K3, (y - 300) * K3]; }
const ZOOM3 = [{ d: 8, h: 11 }, { d: 5, h: 5.5 }, { d: 12, h: 24 }];
const NOMI_ZOOM = ['Vista normale', 'Vista vicina', 'Vista panoramica'];

function testoTex(testo, sfondo, bordo, colTesto, w, h, font) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = sfondo; rrC(g, 4, 4, w - 8, h - 8, 18); g.fill();
  if (bordo) { g.lineWidth = 6; g.strokeStyle = bordo; rrC(g, 4, 4, w - 8, h - 8, 18); g.stroke(); }
  g.fillStyle = colTesto; g.font = font || '700 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(testo, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function rrC(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function etichetta(testo, larg, sfondo, colTesto) {
  const tex = testoTex(testo, sfondo || '#e8f1f4', null, colTesto || '#0d2530', 256, 96);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false }));
  const h = 0.048 * (larg / 2); s.scale.set(h * 256 / 96, h, 1); s.renderOrder = 5; return s;
}
function texPosa(who, pose, flip) {
  const k = who + '|' + pose + '|' + (flip ? 1 : 0);
  if (T3.tex[k]) return T3.tex[k];
  const im = sheets[who]; if (!im || !im.complete) return null;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'), i = POSE.indexOf(pose);
  if (flip) { g.translate(CW, 0); g.scale(-1, 1); }
  g.drawImage(im, (i % 4) * CW, Math.floor(i / 4) * CH, CW, CH, 0, 0, CW, CH);
  const t = new THREE.CanvasTexture(c); T3.tex[k] = t; return t;
}
function nuovoPersonaggio(alt) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08 }));
  s.center.set(0.5, 0.02); s.scale.set(alt * CW / CH, alt, 1);
  return s;
}
function ombra(r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
}

function initTre() {
  if (T3.ok) return true;
  if (T3.fallito || !window.THREE) return false;
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { T3.fallito = true; return false; }
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  r.setClearColor(0x0b1f28, 1);
  $('tre').appendChild(r.domElement);
  T3.renderer = r;
  const sc = new THREE.Scene(); T3.scene = sc;
  sc.fog = new THREE.Fog(0x0b1f28, 30, 70);
  T3.cam = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  T3.ray = new THREE.Raycaster(); T3.ptr = new THREE.Vector2();
  sc.add(new THREE.HemisphereLight(0xe6f0ff, 0x16303a, 0.95));
  const sole = new THREE.DirectionalLight(0xffffff, 0.55); sole.position.set(10, 30, 18); sc.add(sole);
  costruisciReparto();
  attivaInputTre(r.domElement);
  T3.ok = true;
  return true;
}

function box(w, h, d, col, op) {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75, transparent: op !== undefined, opacity: op === undefined ? 1 : op });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
}
function costruisciReparto() {
  const sc = T3.scene;
  // terreno attorno
  const base = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), new THREE.MeshStandardMaterial({ color: 0x0f2a35, roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.02; sc.add(base);
  // corridoio a ferro di cavallo
  const cTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#2a5566'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  SEG.forEach(gs => {
    const [ax, az] = w3(gs.a[0], gs.a[1]), [bx, bz] = w3(gs.b[0], gs.b[1]);
    const len = Math.hypot(bx - ax, bz - az) + 3, tex = cTex.clone(); tex.needsUpdate = true; tex.repeat.set(len / 1.5, 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bz - az, bx - ax);
    m.position.set((ax + bx) / 2, 0.01, (az + bz) / 2); sc.add(m);
  });
  { const [x, z] = w3(180, 492); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.4), new THREE.MeshStandardMaterial({ color: 0x2a5566 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); sc.add(m); }
  // cortile e uffici
  { const [x, z] = w3(180, 296); const m = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 24), new THREE.MeshStandardMaterial({ color: 0x3b5560, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); sc.add(m);
    const e = etichetta('Cortile', 1.8, 'rgba(13,37,48,.85)', '#cfe0e6'); e.position.set(x, 0.6, z); sc.add(e); }
  [115, 245].forEach(ux => { const [x, z] = w3(ux, 296); const b = box(4.4, 1.6, 23.6, 0x1c4252); b.position.set(x, 0.8, z); sc.add(b); const e = etichetta('Uffici', 1.6, 'rgba(13,37,48,.85)', '#cfe0e6'); e.position.set(x, 2.1, z); sc.add(e); });
  // camere e servizi
  Object.values(LOC).forEach(L => {
    const [rx, ry, rw, rh] = L.rect, [cx, cz] = w3(rx + rw / 2, ry + rh / 2), W = rw * K3, D = rh * K3;
    let col = 0x2a5263;
    if (L.camera) col = L.lato === 'G' ? 0x1d6a8a : 0x5a4aa8;
    else if (L.id === 'atl' || L.id === 'pc') col = 0x8a6a2a;
    else if (L.id === 'mono' || L.id === 'bian') col = 0x45606b;
    else if (L.id !== 'atrio') col = 0x8a4a3d;
    const fm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, emissive: 0x000000 });
    const pav = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, D - 0.12), fm);
    pav.rotation.x = -Math.PI / 2; pav.position.set(cx, 0.03, cz); T3.scene.add(pav);
    T3.pavimenti[L.id] = fm;
    if (L.camera) {
      const mur = 0x9fb6c0, h = 1.1, op = 0.45;
      [[W, 0.08, 0, -D / 2], [W, 0.08, 0, D / 2], [0.08, D, -W / 2, 0], [0.08, D, W / 2, 0]].forEach(([a, b, ox, oz]) => { const m = box(a, h, b, mur, op); m.position.set(cx + ox, h / 2, cz + oz); sc.add(m); });
      const lungo = D > W, n = 2;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, bw = lungo ? Math.min(W * 0.62, 1.1) : W * 0.32, bd = lungo ? D * 0.3 : Math.min(D * 0.62, 1.1);
        const bx = lungo ? cx : cx - W / 2 + W * t, bz = lungo ? cz - D / 2 + D * t : cz;
        const letto = box(bw, 0.42, bd, 0xe8eef2); letto.position.set(bx, 0.24, bz); sc.add(letto);
        const cop = box(bw * 1.02, 0.1, bd * 0.55, L.lato === 'G' ? 0x7fb8d0 : 0xb3a8e6); cop.position.set(bx, 0.48, bz + (lungo ? 0 : bd * 0.18)); sc.add(cop);
      }
      const e = etichetta(L.corto, 1.5); e.position.set(cx, 1.75, cz); sc.add(e); T3.etichette[L.id] = e;
    } else {
      const alto = L.id === 'atrio' ? 0.25 : 1.0;
      const b = box(W - 0.4, alto, D - 0.4, col); b.position.set(cx, alto / 2, cz); sc.add(b);
      if (L.id === 'atrio') { [-1, 1].forEach(sx => { const p = box(1.1, 2.4, 0.15, 0x9aa9b0); p.position.set(cx - 3.2 + sx * 0.58, 1.2, cz + D / 2 - 0.3); sc.add(p); }); }
      const nome = L.id === 'angG' ? 'Ang. gastro' : L.id === 'angP' ? 'Ang. pneumo' : L.id === 'atrio' ? 'Atrio · Ascensori' : L.id === 'mono' ? 'Monouso' : L.id === 'bian' ? 'Biancheria' : L.corto;
      const e = etichetta(nome, L.id === 'atrio' ? 2.6 : 2.0); e.position.set(cx, 2.3, cz); sc.add(e); T3.etichette[L.id] = e;
    }
    const hb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 2.6, D + 0.4), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.set(cx, 1.3, cz); hb.userData.id = L.id; sc.add(hb); T3.hit.push(hb);
  });
  // personaggi
  T3.player = nuovoPersonaggio(2.0); sc.add(T3.player);
  T3.ombra = ombra(0.45); sc.add(T3.ombra);
  T3.npc = nuovoPersonaggio(1.9); T3.npc.visible = false; sc.add(T3.npc);
  T3.npcOmbra = ombra(0.42); T3.npcOmbra.visible = false; sc.add(T3.npcOmbra);
  // tazza gentilezza
  const ct = document.createElement('canvas'); ct.width = ct.height = 64; const g = ct.getContext('2d');
  g.fillStyle = '#f2b84b'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#5a3d10'; g.fillRect(19, 22, 22, 22); g.strokeStyle = '#5a3d10'; g.lineWidth = 4; g.beginPath(); g.arc(43, 33, 7, -1.4, 1.4); g.stroke();
  T3.tazza = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ct), depthTest: false })); T3.tazza.scale.set(0.9, 0.9, 1); T3.tazza.renderOrder = 6;
  { const [x, z] = w3(180, 120); T3.tazza.position.set(x + 1.6, 3.0, z); } T3.tazza.visible = false; sc.add(T3.tazza);
}

/* ===== Input: tocco, trascinamento, joystick, zoom ===== */
function attivaInputTre(el) {
  el.addEventListener('pointerdown', e => { T3.drag = { x: e.clientX, y: e.clientY, mosso: false }; });
  el.addEventListener('pointermove', e => {
    if (!T3.drag) return;
    const dx = e.clientX - T3.drag.x;
    if (Math.abs(dx) > 8 || T3.drag.mosso) { T3.drag.mosso = true; T3.yaw -= dx * 0.008; T3.drag.x = e.clientX; }
  });
  const su = e => {
    if (!T3.drag) return; const d = T3.drag; T3.drag = null;
    if (d.mosso || !G) return;
    const r = el.getBoundingClientRect();
    T3.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    T3.ray.setFromCamera(T3.ptr, T3.cam);
    const h = T3.ray.intersectObjects(T3.hit, false);
    if (h.length) vaiA(h[0].object.userData.id);
  };
  el.addEventListener('pointerup', su); el.addEventListener('pointercancel', () => { T3.drag = null; });
  const zona = $('joy3'), pomo = $('joy3p'); let pid = null;
  const muovi = e => {
    const r = zona.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.38;
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    pomo.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; T3.joy.x = dx / R; T3.joy.y = dy / R;
  };
  zona.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; zona.setPointerCapture(pid); T3.joy.act = true; Suono.sblocca(); muovi(e); });
  zona.addEventListener('pointermove', e => { if (e.pointerId === pid) muovi(e); });
  const fine = e => { if (e.pointerId !== pid) return; pid = null; T3.joy.act = false; T3.joy.x = T3.joy.y = 0; pomo.style.transform = ''; rilasciaJoy(); };
  zona.addEventListener('pointerup', fine); zona.addEventListener('pointercancel', fine);
  $('zoom3').onclick = () => { T3.zoom = (T3.zoom + 1) % 3; FB.say(NOMI_ZOOM[T3.zoom], null); Suono.play('tocco'); };
}
function segmentoDi(s) { s = norm(s); for (const g of SEG) if (s <= g.s0 + g.l) return g; return SEG[SEG.length - 1]; }
function passoJoystick(dm) {
  if (!T3.joy.act || vista() !== 'tre' || !G || G.busy > 0 || G.viaggio) { T3.cammina = false; return false; }
  const mag = Math.hypot(T3.joy.x, T3.joy.y);
  if (mag < 0.18) { T3.cammina = false; return true; }
  // direzione del joystick nel mondo (su = lontano dalla telecamera)
  const fx = -Math.sin(T3.yaw), fz = -Math.cos(T3.yaw), rx = Math.cos(T3.yaw), rz = -Math.sin(T3.yaw);
  const wx = rx * T3.joy.x - fx * T3.joy.y, wz = rz * T3.joy.x - fz * T3.joy.y;
  const P = G.p; let s = P.path || !P.loc ? proietta(P.pos) : LOC[P.loc].s;
  // agli angoli sceglie il tratto più allineato
  let best = 0;
  [segmentoDi(s - 1), segmentoDi(s + 1)].forEach(g => { const a = (wx * (g.b[0] - g.a[0]) + wz * (g.b[1] - g.a[1])) / g.l; if (Math.abs(a) > Math.abs(best)) best = a; });
  if (Math.abs(best) < 0.25) { T3.cammina = false; return true; }
  const ds = Math.sign(best) * Math.min(1, mag) * velocita() * dm;
  s = norm(s + ds);
  P.path = null; P.loc = null; P.libero = true; G.dist += Math.abs(ds);
  P.pos = ptAt(s); T3.cammina = true;
  const g = segmentoDi(s), tx = (g.b[0] - g.a[0]) * Math.sign(ds), ty = (g.b[1] - g.a[1]) * Math.sign(ds);
  P.dir = Math.abs(tx) >= Math.abs(ty) ? (tx >= 0 ? 'dx' : 'sx') : (ty < 0 ? 'su' : 'giu');
  $('pk').textContent = fmtKm(km());
  return true;
}
function rilasciaJoy() {
  if (!G || !G.p.libero || G.p.path) return;
  const s = proietta(G.p.pos); let best = null, bd = 1e9;
  Object.values(LOC).forEach(L => { let d = Math.abs(norm(proietta(L.door) - s)); d = Math.min(d, LOOPLEN - d); if (d < bd) { bd = d; best = L; } });
  if (best && bd < 26) vaiA(best.id);
}

/* ===== Disegno ===== */
function ridimensionaTre() {
  if (!T3.ok) return;
  const r = $('stage').getBoundingClientRect();
  T3.renderer.setSize(r.width, r.height); T3.cam.aspect = r.width / Math.max(1, r.height); T3.cam.updateProjectionMatrix();
}
function disegnaTre() {
  if (!initTre()) { prefs.vista = 'mappa'; applicaVista(); FB.say('3D non disponibile su questo telefono', null, { urg: true }); return; }
  const r = $('stage').getBoundingClientRect();
  if (T3.renderer.domElement.width !== Math.round(r.width * T3.renderer.getPixelRatio())) ridimensionaTre();
  const P = G.p, [px, pz] = w3(P.pos[0], P.pos[1]);
  // posa e direzione rispetto alla telecamera
  let mx = 0, mz = 0;
  if (T3.ultimo) { mx = px - T3.ultimo[0]; mz = pz - T3.ultimo[1]; }
  T3.ultimo = [px, pz];
  if (Math.hypot(mx, mz) > 0.002) {
    const rx = Math.cos(T3.yaw), rz = -Math.sin(T3.yaw), fx = -Math.sin(T3.yaw), fz = -Math.cos(T3.yaw);
    const sx = mx * rx + mz * rz, sf = mx * fx + mz * fz;
    T3.dir = Math.abs(sx) >= Math.abs(sf) ? (sx >= 0 ? 'dx' : 'sx') : (sf > 0 ? 'su' : 'giu');
  }
  const salva = P.dir; P.dir = T3.dir;
  let [pose, flip, bob] = posaGiocatore(false);
  if (T3.cammina && !P.path) {
    const fase = Math.floor(animT / 0.17) % 2; bob = fase ? -1.2 : 0;
    if (G.inv.carrello) { pose = 'spinge_carrello'; flip = T3.dir === 'sx'; }
    else if (T3.dir === 'su') { pose = 'di_spalle'; flip = false; }
    else if (T3.dir === 'giu') { pose = 'verso_di_noi'; flip = false; }
    else { pose = fase ? 'cammina_dx_a' : 'cammina_dx_b'; flip = T3.dir === 'sx'; }
  }
  P.dir = salva;
  const t = texPosa(prefs.pg, pose, flip);
  if (t && T3.player.material.map !== t) { T3.player.material.map = t; T3.player.material.needsUpdate = true; }
  T3.player.visible = T3.ombra.visible = !G.viaggio;
  T3.player.position.set(px, -bob * 0.012, pz); T3.ombra.position.set(px, 0.02, pz);
  // collega
  if (G.npc) {
    const [nx, nz] = w3(112, 482), tn = texPosa(G.npc.who, G.npc.pose, false);
    if (tn && T3.npc.material.map !== tn) { T3.npc.material.map = tn; T3.npc.material.needsUpdate = true; }
    T3.npc.position.set(nx, 0, nz); T3.npcOmbra.position.set(nx, 0.02, nz); T3.npc.visible = T3.npcOmbra.visible = true;
  } else T3.npc.visible = T3.npcOmbra.visible = false;
  // obiettivi lampeggianti
  const ob = obiettivi(), lamp = (Math.sin(animT * 6) + 1) / 2;
  Object.keys(T3.pavimenti).forEach(id => {
    const m = T3.pavimenti[id], o = ob.get(id);
    if (o) { m.emissive.setHex(o === 'urg' ? 0xe8735a : 0xf2b84b); m.emissiveIntensity = 0.12 + 0.3 * lamp; }
    else if (m.emissiveIntensity) { m.emissive.setHex(0); m.emissiveIntensity = 0; }
  });
  if (G.cena && G.inv.carrello === 'cena') CAMERE.forEach(c => { const e = T3.etichette[c.id]; if (e) e.material.opacity = c.letti.every(l => !G.cena.sulCarrello.has(l)) ? 0.35 : 1; });
  else CAMERE.forEach(c => { const e = T3.etichette[c.id]; if (e && e.material.opacity !== 1) e.material.opacity = 1; });
  T3.tazza.visible = G.gentile.some(g => !g.fatto && G.min <= g.fino);
  // telecamera che segue
  const z = ZOOM3[T3.zoom], tx = px + Math.sin(T3.yaw) * z.d, tz = pz + Math.cos(T3.yaw) * z.d;
  if (!T3.camPos) T3.camPos = new THREE.Vector3(tx, z.h, tz);
  const k = Math.min(1, 0.12);
  T3.camPos.x += (tx - T3.camPos.x) * k; T3.camPos.y += (z.h - T3.camPos.y) * k; T3.camPos.z += (tz - T3.camPos.z) * k;
  T3.cam.position.copy(T3.camPos); T3.cam.lookAt(px, 0.9, pz);
  T3.renderer.render(T3.scene, T3.cam);
  disegnaMini3();
}
function schermoDi(x, y, alt) {
  const [wx, wz] = w3(x, y), v = new THREE.Vector3(wx, alt, wz).project(T3.cam), r = $('stage').getBoundingClientRect();
  return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, dietro: v.z > 1 };
}
const mCv = $('mini3'), mCx = mCv.getContext('2d');
function disegnaMini3() {
  const r = mCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (mCv.width !== Math.round(r.width * dpr)) { mCv.width = Math.round(r.width * dpr); mCv.height = Math.round(r.height * dpr); }
  const c = mCx, w = r.width; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, r.height);
  const ob = obiettivi();
  c.fillStyle = 'rgba(11,31,40,.85)'; rrC(c, 0, 0, w, 28, 14); c.fill();
  SLOT.forEach(o => { const L = LOC[o.id], x = 10 + (w - 20) * o.x / STRIP; c.fillStyle = L.camera ? (L.lato === 'G' ? '#2f8db3' : '#7d6bd0') : '#d0806e'; c.fillRect(x - 1.5, 7, 3, 14); const oo = ob.get(o.id); if (oo) { c.fillStyle = oo === 'urg' ? '#e8735a' : '#f2b84b'; c.beginPath(); c.arc(x, 14, 5, 0, 7); c.fill(); } });
  const px = vx(proietta(G.p.pos)), mx = 10 + (w - 20) * (((px % STRIP) + STRIP) % STRIP) / STRIP;
  c.fillStyle = '#fff'; c.beginPath(); c.arc(mx, 14, 7, 0, 7); c.fill(); c.fillStyle = '#a998e0'; c.beginPath(); c.arc(mx, 14, 4.5, 0, 7); c.fill();
}
mCv.addEventListener('pointerdown', e => {
  if (!G) return;
  const r = mCv.getBoundingClientRect(), t = (e.clientX - r.left - 10) / (r.width - 20) * STRIP;
  let best = null, bd = 1e9; SLOT.forEach(o => { const d = Math.abs(wrapDx(o.x - t)); if (d < bd) { bd = d; best = o; } });
  if (best) vaiA(best.id);
});
