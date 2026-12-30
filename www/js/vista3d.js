'use strict';
/* Sfida OA — Vista 3D (prova). Stessa logica del gioco: cambia solo come si vede e come ci si muove.
   Palette ispirata alla divisa: lilla, viola e blu su fondo notte. */

const C3 = {
  cielo: 0xdde4ea, terreno: 0x7d858e,
  corr1: '#d5d8dc', corr2: '#cdd1d6',
  pavG: 0xd9d6cf, pavP: 0xd6d8dc, muro: 0xf3f3f0, capG: 0x8fb4d9, capP: 0xa998e0,
  letto: 0xffffff, coperte: [0xc9dbea, 0xd8d0f0, 0xc9dbea, 0xe6e9ee],
  tis: 0xd9dadc, ang: 0xd4d7db, mag: 0xc8ccd2, atrio: 0xbfc5cc, atl: 0xd0d3d8,
  uffici: 0xeceae4, prato: 0x34a847, lilla: '#a998e0', testo: '#2f3540'
};
const T3 = {
  ok: false, fallito: false, renderer: null, scene: null, cam: null, ray: null, ptr: null,
  hit: [], pavimenti: {}, etichette: {}, tex: {}, player: null, ombra: null, npc: null, tazza: null,
  frecce: [], coriandoli: [], ultimoFlash: 0, carrelliAtrio: [],
  yaw: 0.3, pitch: 1.0, dist: 44, tx: 0, tz: 0, segui: true, camPos: null,
  dita: new Map(), gesto: null,
  joy: { x: 0, y: 0, act: false }, ultimo: null, cammina: false, dir: 'giu'
};
const K3 = 0.1;
const SX3 = 1.8;   // il lato alto (camere 13-36) è lungo il doppio: si allarga in orizzontale per non schiacciare le camere
function w3(x, y) { return [(x - 180) * K3 * SX3, (y - 300) * K3]; }
const DIST_MIN = 9, DIST_MAX = 110;
const JOY_VEL = 0.12;   // col joystick il tempo del turno scorre più piano: si cammina lenti e precisi, ma il tempo per metro resta quello del cammino automatico
// distanza per vedere tutto il reparto: sul telefono in verticale serve stare più lontani
function distPanorama() { const st = document.getElementById('stage'); return st && st.clientWidth < st.clientHeight * 1.1 ? 92 : 62; }

/* ===== Materiali e forme arrotondate ===== */
function vetro() { if (!T3.vetro) T3.vetro = new THREE.MeshStandardMaterial({ color: 0xa9c7dc, roughness: 0.12, metalness: 0.2, emissive: 0xffd98a, emissiveIntensity: 0 }); return T3.vetro; }
const MAT = {}, GEO = {};
function mat(col, extra) {
  const k = col + (extra ? JSON.stringify(extra) : '');
  if (!MAT[k]) MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.7, metalness: 0.03 }, extra || {}));
  return MAT[k];
}
function formaArr(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2; r = Math.max(0.001, Math.min(r, w / 2, d / 2));
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function geoArr(w, h, d, r) {
  const k = [w, h, d, r].map(v => v.toFixed(2)).join('|'); if (GEO[k]) return GEO[k];
  const b = Math.max(0.005, Math.min(r, h / 2.2, w / 2.2, d / 2.2));
  const g = new THREE.ExtrudeGeometry(formaArr(Math.max(0.01, w - 2 * b), Math.max(0.01, d - 2 * b), Math.max(0.001, r - b)), { depth: Math.max(0.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0); GEO[k] = g; return g;
}
function pezzo(w, h, d, r, col, x, y, z, ombre) {
  const m = new THREE.Mesh(geoArr(w, h, d, r), typeof col === 'number' ? mat(col) : col);
  m.position.set(x, y, z); if (ombre !== false) { m.castShadow = true; m.receiveShadow = true; }
  T3.scene.add(m); return m;
}
function cil(rt, rb, h, col, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), typeof col === 'number' ? mat(col) : col);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; T3.scene.add(m); return m;
}
function sfera(r, col, x, y, z, sy) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat(col));
  m.position.set(x, y, z); if (sy) m.scale.y = sy; m.castShadow = true; T3.scene.add(m); return m;
}

/* ===== Testi e personaggi ===== */
function rrC(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function etichetta(testo, larg, bordo, colTesto) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; rrC(g, 6, 6, 244, 84, 22); g.fill();
  g.lineWidth = 7; g.strokeStyle = bordo || C3.lilla; rrC(g, 6, 6, 244, 84, 22); g.stroke();
  g.fillStyle = colTesto || C3.testo; g.font = '800 42px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(testo, 128, 50);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, sizeAttenuation: false }));
  const h = 0.042 * (larg / 2); s.scale.set(h * 256 / 96, h, 1); s.renderOrder = 5; T3.scene.add(s); return s;
}
function texPosa(who, pose, flip) {
  const k = who + '|' + pose + '|' + (flip ? 1 : 0);
  if (T3.tex[k]) return T3.tex[k];
  const im = sheets[who]; if (!im || !im.complete) return null;
  [pose, flip] = posaVera(who, pose, flip);
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'), i = POSE.indexOf(pose);
  if (flip) { g.translate(CW, 0); g.scale(-1, 1); }
  g.drawImage(im, (i % 4) * CW, Math.floor(i / 4) * CH, CW, CH, 0, 0, CW, CH);
  const t = new THREE.CanvasTexture(c); T3.tex[k] = t; return t;
}
function nuovoPersonaggio(alt) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08 }));
  s.center.set(0.5, 0.02); s.scale.set(alt * CW / CH, alt, 1); T3.scene.add(s); return s;
}
function ombra(r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: 0x2a2f36, transparent: true, opacity: 0.3, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; T3.scene.add(m); return m;
}

/* ===== Avvio ===== */
// Il motore 3D (600 KB) si carica solo la prima volta che si apre la vista 3D: si parte sempre dalla mappa
function caricaMotore3() {
  if (window.THREE || T3.carico || T3.fallito) return;
  T3.carico = true;
  const s = document.createElement('script'); s.src = 'js/three.min.js';
  s.onload = () => { T3.carico = false; };
  s.onerror = () => { T3.carico = false; T3.fallito = true; };
  document.head.appendChild(s);
}
function initTre() {
  if (T3.ok) return true;
  if (T3.fallito || !window.THREE) return false;
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { T3.fallito = true; return false; }
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  r.setClearColor(C3.cielo, 1);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.shadowMap.autoUpdate = false; T3.ombreT = 0;   // le ombre si ricalcolano solo quando serve (vedi aggiornaOmbre): sono più di metà del lavoro
  $('tre').appendChild(r.domElement);
  T3.renderer = r;
  // Android può togliere la grafica 3D quando l'app va in secondo piano: al ritorno si ricostruisce
  r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); T3.perso = true; }, false);
  r.domElement.addEventListener('webglcontextrestored', () => riavviaTre(), false);
  T3.scene = new THREE.Scene();
  T3.scene.fog = new THREE.Fog(C3.cielo, 150, 420);
  T3.cam = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
  T3.ray = new THREE.Raycaster(); T3.ptr = new THREE.Vector2();
  T3.emi = new THREE.HemisphereLight(0xffffff, 0x8c949c, 0.68); T3.scene.add(T3.emi);
  T3.interna = new THREE.AmbientLight(0xffe2b0, 0); T3.scene.add(T3.interna);
  const sole = new THREE.DirectionalLight(0xfffaf0, 0.62);
  sole.position.set(-14, 30, 18); sole.castShadow = true;
  sole.shadow.mapSize.set(2048, 2048);
  Object.assign(sole.shadow.camera, { left: -26, right: 26, top: 34, bottom: -34, near: 1, far: 80 });
  sole.shadow.bias = -0.0006;
  T3.scene.add(sole); T3.scene.add(sole.target); T3.sole = sole;
  // disco del sole e stelle
  T3.disco = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  T3.scene.add(T3.disco);
  { const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = 0.08 + Math.random() * 1.2, r = 380; pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    T3.stelle = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    T3.scene.add(T3.stelle); }
  costruisciReparto();
  attivaInputTre(r.domElement);
  T3.tx = 0; T3.tz = -1; T3.dist = distPanorama(); T3.segui = false;
  T3.ok = true;
  return true;
}

/* ===== Costruzione del reparto ===== */
function pavimento(w, d, col, x, z, y, mapTex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mapTex ? new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0, z); m.receiveShadow = true; T3.scene.add(m); return m;
}
function texPiastrelle(c1, c2) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = c1; g.fillRect(0, 0, 64, 64); g.fillStyle = c2; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
  g.strokeStyle = 'rgba(120,128,140,.18)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, 63, 63);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function letto(x, z, ang, colCoperta) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang;
  const add = m => { m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const tel = add(new THREE.Mesh(geoArr(0.86, 0.32, 1.9, 0.06), mat(0xb9bec5, { metalness: 0.35, roughness: 0.4 }))); tel.position.set(0, 0.16, 0);
  [-0.38, 0.38].forEach(sx => [-0.85, 0.85].forEach(sz => { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), mat(0x6b7178))); p.position.set(sx, 0.08, sz); }));
  const m1 = add(new THREE.Mesh(geoArr(0.8, 0.16, 1.82, 0.07), mat(C3.letto))); m1.position.set(0, 0.48, 0);
  const tes = add(new THREE.Mesh(geoArr(0.9, 0.62, 0.1, 0.05), mat(0xe9e6df))); tes.position.set(0, 0.18, -0.95);
  const cus = add(new THREE.Mesh(geoArr(0.56, 0.12, 0.32, 0.06), mat(0xffffff))); cus.position.set(0, 0.64, -0.68);
  const cop = add(new THREE.Mesh(geoArr(0.84, 0.1, 1.12, 0.05), mat(colCoperta))); cop.position.set(0, 0.6, 0.32);
  [-0.45, 0.45].forEach(sx => { const sp = add(new THREE.Mesh(geoArr(0.04, 0.16, 0.8, 0.02), mat(0xd3d7dc, { metalness: 0.4, roughness: 0.35 }))); sp.position.set(sx, 0.62, -0.25); });
  T3.scene.add(g); return g;
}
function costruisciReparto() {
  const sc = T3.scene;
  pavimento(100 * SX3, 110, C3.terreno, 0, 0, -0.03);
  costruisciPaesaggio();
  const tc = texPiastrelle(C3.corr1, C3.corr2);
  SEG.forEach(gs => {
    const [ax, az] = w3(gs.a[0], gs.a[1]), [bx, bz] = w3(gs.b[0], gs.b[1]), len = Math.hypot(bx - ax, bz - az) + 3;
    const t = tc.clone(); t.needsUpdate = true; t.repeat.set(len / 1.2, 2.5);
    const m = pavimento(len, 3, 0, (ax + bx) / 2, (az + bz) / 2, 0.005, t); m.rotation.z = -Math.atan2(bz - az, bx - ax);
    // strisce guida lilla lungo il corridoio
    const s = new THREE.Mesh(new THREE.PlaneGeometry(len - 3, 0.06), new THREE.MeshBasicMaterial({ color: 0x9a8ad6, transparent: true, opacity: 0.7 }));
    s.rotation.x = -Math.PI / 2; s.rotation.z = m.rotation.z; s.position.set((ax + bx) / 2, 0.012, (az + bz) / 2); sc.add(s);
  });
  { const [x, z] = w3(180, 492), t = tc.clone(); t.needsUpdate = true; t.repeat.set(1.3, 5); pavimento(1.6, 6.4, 0, x, z, 0.008, t); }
  // cortile
  { const [x, z] = w3(180, 296);
    pavimento(6.8 * SX3, 24, C3.prato, x, z, 0.01);
    pavimento(1.2, 23, 0xcfc6b4, x, z, 0.02);
    [-7, 0, 7].forEach(dz => { pezzo(1.5, 0.14, 0.45, 0.06, 0xa47c55, x - 1.6, 0.42, z + dz); pezzo(1.5, 0.4, 0.1, 0.04, 0xa47c55, x - 1.6, 0.42, z + dz - 0.22); cil(0.04, 0.04, 0.42, 0x5b6168, x - 2.2, 0, z + dz); cil(0.04, 0.04, 0.42, 0x5b6168, x - 1.0, 0, z + dz); });
    [-10, -4, 3.5, 9.5].forEach((dz, i) => { const ax = x + (i % 2 ? 1.9 : 1.6) * SX3; cil(0.13, 0.18, 1.0, 0x6b5a4a, ax, 0, z + dz); sfera(0.95, C3.prato, ax, 1.75, z + dz, 0.85); });
    const colF = [0xf0c419, 0xffffff, 0xd94f70, 0xa998e0];
    for (let i = 0; i < 24; i++) { const f = sfera(0.09, colF[i % 4], x + (-3 + Math.random() * 6) * SX3, 0.1, z - 11.5 + Math.random() * 23); f.castShadow = false; }
    etichetta('Cortile', 1.5).position.set(x, 0.6, z);
  }
  // uffici
  [115, 245].forEach(ux => {
    const [x, z] = w3(ux, 296);
    pezzo(4.4 * SX3, 1.5, 23.6, 0.2, C3.uffici, x, 0, z);
    pezzo(4.7 * SX3, 0.2, 23.9, 0.1, 0x9aa1a9, x, 1.5, z);
    for (let k = -4; k <= 4; k++) { const fx = ux < 180 ? x + 2.22 * SX3 : x - 2.22 * SX3; pezzo(0.06, 0.6, 1.4, 0.03, vetro(), fx, 0.55, z + k * 2.6, false); }
    const e = etichetta('Uffici', 1.4); e.position.set(x, 2.3, z);
  });
  // camere e servizi
  Object.values(LOC).forEach(L => {
    const [rx, ry, rw, rh] = L.rect, [cx, cz] = w3(rx + rw / 2, ry + rh / 2), W = rw * K3 * SX3, D = rh * K3;
    if (L.camera) costruisciCamera(L, cx, cz, W, D);
    else costruisciServizio(L, cx, cz, W, D);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 2.6, D + 0.4), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.set(cx, 1.3, cz); hb.userData.id = L.id; sc.add(hb); T3.hit.push(hb);
  });
  T3.player = nuovoPersonaggio(2.1); T3.ombra = ombra(0.42);
  T3.npc = nuovoPersonaggio(2.0); T3.npc.visible = false; T3.npcOmbra = ombra(0.4); T3.npcOmbra.visible = false;
  const fg = new THREE.ConeGeometry(0.42, 0.85, 20);
  for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xffb000, roughness: 0.4, emissive: 0x553300 })); f.rotation.x = Math.PI; f.visible = false; f.castShadow = true; sc.add(f); T3.frecce.push(f); }
  const ct = document.createElement('canvas'); ct.width = ct.height = 64; const g = ct.getContext('2d');
  g.fillStyle = '#f2b84b'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#5a3d10'; g.fillRect(19, 22, 22, 22); g.strokeStyle = '#5a3d10'; g.lineWidth = 4; g.beginPath(); g.arc(43, 33, 7, -1.4, 1.4); g.stroke(); const tq = new Image(); tq.onload = () => { g.clearRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); g.drawImage(tq, 6, 12, 52, 43); if (T3.tazza) T3.tazza.material.map.needsUpdate = true; }; tq.src = ASSETS.tazza;
  T3.tazza = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ct), depthTest: false, sizeAttenuation: false })); T3.tazza.scale.set(0.05, 0.05, 1); T3.tazza.renderOrder = 6;
  { const [x, z] = w3(180, 120); T3.tazza.position.set(x + 1.2, 2.6, z); } T3.tazza.visible = false; sc.add(T3.tazza);
  // carrelli veri: quello in mano, quello lasciato in corridoio, quelli fermi al loro posto
  T3.cv = {}; ['mano', 'fermo', 'posto'].forEach(k => { T3.cv[k] = { pasti: carrelloPasti(), caffe: carrelloCaffe(), merce: carrello(0xe4e7ea) }; Object.values(T3.cv[k]).forEach(m => m.visible = false); });
  for (let i = 0; i < 3; i++) { const c = carrello(i === 2 ? 0xd0d5db : 0xe4e7ea); const [x, z] = w3(150 + i * 14, 500); c.position.set(x, 0, z); c.visible = false; T3.carrelliAtrio.push(c); }
}
// Carrello dei pasti (pranzo, cena, colazione, ritiro vassoi): armadio giallo alto come una persona
function carrelloPasti() {
  const g = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const giallo = mat(0xf5c42c, { roughness: 0.5, metalness: 0.05, emissive: 0x3a2a00 }), scuro = mat(0xc99a1c, { roughness: 0.5 }), acciaio = mat(0xc4cad1, { metalness: 0.25, roughness: 0.35 });
  add(new THREE.Mesh(geoArr(1.15, 1.62, 0.72, 0.06), giallo), 0, 0.2, 0);                       // armadio
  add(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.75), scuro), 0, 1.84, 0);              // tetto
  [-0.29, 0.29].forEach(x => add(new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.45, 0.02), mat(0xf7d55a, { roughness: 0.4 })), x, 0.28, 0.37));   // ante
  [-0.04, 0.04].forEach(x => add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.04), acciaio), x, 0.95, 0.39));                             // maniglie
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), acciaio), -0.63, 1.2, 0).rotation.x = Math.PI / 2;                    // barra di spinta
  [-0.45, 0.45].forEach(x => [-0.26, 0.26].forEach(z => add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14), mat(0x2c3036)), x, 0.09, z).rotation.x = Math.PI / 2));
  T3.scene.add(g); return g;
}
// Carrello della merenda: basso, in metallo, all'altezza della vita, con il bollitore d'alluminio da 5 litri
function carrelloCaffe() {
  const g = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const acciaio = mat(0xc4cad1, { metalness: 0.25, roughness: 0.35 }), allu = mat(0xe6eaee, { metalness: 0.3, roughness: 0.25 });
  [0.32, 0.86].forEach(y => add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.58), acciaio), 0, y, 0));                                     // due ripiani
  [-0.48, 0.48].forEach(x => [-0.27, 0.27].forEach(z => add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8), acciaio), x, 0.5, z)));
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), acciaio), -0.56, 0.98, 0).rotation.x = Math.PI / 2;                    // maniglia
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 20), allu), 0.18, 1.08, 0);                                                  // bollitore 5 litri
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 20), allu), 0.18, 1.3, 0);                                                   // coperchio
  add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0x2c3036)), 0.18, 1.35, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8), mat(0x2c3036)), 0.18, 0.95, 0.19).rotation.x = Math.PI / 2;           // rubinetto
  [[-0.25, -0.12], [-0.25, 0.12], [-0.05, -0.12], [-0.05, 0.12]].forEach(([x, z]) => add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 12), mat(0xffffff)), x, 0.93, z));   // tazze
  [-0.42, 0.42].forEach(x => [-0.24, 0.24].forEach(z => add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), mat(0x2c3036)), x, 0.06, z).rotation.x = Math.PI / 2));
  T3.scene.add(g); return g;
}
function tipoCarrello(c) { return c === 'cena' || c === 'spar' || (c === 'te' && G.mattino) ? 'pasti' : c === 'te' ? 'caffe' : 'merce'; }
function carrello(col) {
  const g = new THREE.Group();
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  add(new THREE.Mesh(geoArr(1.0, 1.0, 0.7, 0.08), mat(col, { metalness: 0.4, roughness: 0.35 })), 0, 0.18, 0);
  [-0.4, 0.4].forEach(x => [-0.28, 0.28].forEach(z => add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), mat(0x2c3036)), x, 0.08, z)));
  add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 16, Math.PI), mat(0x9aa1a9, { metalness: 0.5, roughness: 0.3 })), 0, 1.18, -0.36);
  T3.scene.add(g); return g;
}
function costruisciCamera(L, cx, cz, W, D) {
  const G_ = L.lato === 'G', cap = G_ ? C3.capG : C3.capP;
  const pav = new THREE.MeshStandardMaterial({ color: G_ ? C3.pavG : C3.pavP, roughness: 0.85, emissive: 0x000000 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), pav); p.rotation.x = -Math.PI / 2; p.position.set(cx, 0.02, cz); p.receiveShadow = true; T3.scene.add(p);
  T3.pavimenti[L.id] = pav;
  const [dx, dz] = w3(L.door[0], L.door[1]);
  const vx = dx - cx, vz = dz - cz, orizz = Math.abs(vx / W) > Math.abs(vz / D);
  const corr = orizz ? (vx > 0 ? 'E' : 'O') : (vz > 0 ? 'S' : 'N');
  const h = 1.15, t = 0.12, porta = 0.95;
  ['N', 'S', 'E', 'O'].forEach(lato => {
    const orizzLato = lato === 'N' || lato === 'S', lungo = orizzLato ? W : D;
    const px = lato === 'E' ? cx + W / 2 : lato === 'O' ? cx - W / 2 : cx, pz = lato === 'S' ? cz + D / 2 : lato === 'N' ? cz - D / 2 : cz;
    const fai = (len, off) => {
      if (len <= 0.05) return;
      const lw = orizzLato ? len : t, ld = orizzLato ? t : len, ox = orizzLato ? off : 0, oz = orizzLato ? 0 : off;
      pezzo(lw, h, ld, 0.05, C3.muro, px + ox, 0, pz + oz);
      pezzo(lw + 0.04, 0.08, ld + 0.04, 0.03, cap, px + ox, h, pz + oz);
    };
    if (lato === corr) { const s = (lungo - porta) / 2; fai(s, -(porta / 2 + s / 2)); fai(s, porta / 2 + s / 2); }
    else fai(lungo, 0);
  });
  const opp = { N: 'S', S: 'N', E: 'O', O: 'E' }[corr];
  { const o2 = opp === 'N' || opp === 'S', lungo = o2 ? W : D, fw = Math.min(1.2, lungo * 0.5);
    const px = opp === 'E' ? cx + W / 2 : opp === 'O' ? cx - W / 2 : cx, pz = opp === 'S' ? cz + D / 2 : opp === 'N' ? cz - D / 2 : cz;
    pezzo(o2 ? fw : 0.14, 0.5, o2 ? 0.14 : fw, 0.04, vetro(), px, 0.55, pz, false); }
  // Letti: mai i piedi verso la porta. I due letti sono paralleli, piedi verso la parete laterale.
  // Letto dispari verso la finestra, pari verso la porta. Stanza 1-2: porta a sinistra dei degenti,
  // stanza 3-4: a destra, poi si alterna.
  const Dv = { E: [1, 0], O: [-1, 0], S: [0, 1], N: [0, -1] }[corr];       // verso la porta
  const n = [-Dv[0], -Dv[1]];                                             // verso la finestra
  const perp = (corr === 'N' || corr === 'S') ? W : D, prof = (corr === 'N' || corr === 'S') ? D : W;
  const stanza = (L.letti[0] + 1) / 2;
  const F = stanza % 2 ? [-Dv[1], Dv[0]] : [Dv[1], -Dv[0]];             // piedi: porta a sinistra (dispari) o a destra (pari)
  const lung = Math.min(1.9, perp - 0.3), sc = lung / 1.9, k = lung / 2 - perp / 2 + 0.1;
  L.letti.forEach((num, i) => {
    const off = (num % 2 ? 1 : -1) * Math.min(prof / 4, 1.2);            // dispari verso la finestra, pari verso la porta
    const bx = cx + F[0] * k + n[0] * off, bz = cz + F[1] * k + n[1] * off;
    const b = letto(bx, bz, Math.atan2(F[0], F[1]), C3.coperte[(num + i) % 4]);
    b.scale.set(Math.min(1, (prof / 2 - 0.2) / 0.9), 1, sc);
  });
  const e = etichetta(L.corto, 1.45, G_ ? '#8fb4d9' : '#a998e0', '#2f3540'); e.position.set(cx, 2.0, cz); T3.etichette[L.id] = e;
}
function costruisciServizio(L, cx, cz, W, D) {
  const colori = { tis: C3.tis, angG: C3.ang, angP: C3.ang, mono: C3.mag, bian: C3.mag, atrio: C3.atrio, atl: C3.atl, pc: C3.atl };
  const pav = new THREE.MeshStandardMaterial({ color: colori[L.id] || C3.atrio, roughness: 0.85, emissive: 0x000000 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), pav); p.rotation.x = -Math.PI / 2; p.position.set(cx, 0.02, cz); p.receiveShadow = true; T3.scene.add(p);
  T3.pavimenti[L.id] = pav;
  const nome = { angG: 'Ang. gastro', angP: 'Ang. pneumo', atrio: 'Atrio · Ascensori', mono: 'Monouso', bian: 'Biancheria', tis: 'Tisaneria', atl: 'ATL', pc: 'Computer' }[L.id];
  if (L.id === 'tis') {
    pezzo(W - 1.0, 0.9, 0.6, 0.06, C3.muro, cx, 0, cz - D / 2 + 0.5);
    pezzo(W - 0.9, 0.08, 0.7, 0.04, 0x8b9096, cx, 0.9, cz - D / 2 + 0.5);
    cil(0.16, 0.2, 0.36, 0xd3d7dc, cx - 1.4, 0.98, cz - D / 2 + 0.5); sfera(0.08, 0x2c3036, cx - 1.4, 1.38, cz - D / 2 + 0.5);
    [-0.4, 0, 0.4].forEach((o, i) => cil(0.08, 0.07, 0.16, [0xffffff, 0xffffff, 0xe9e6df][i], cx + 0.6 + o, 0.98, cz - D / 2 + 0.5));
    pezzo(0.9, 1.8, 0.7, 0.1, 0xf4f5f6, cx + W / 2 - 0.8, 0, cz - D / 2 + 0.5);
  } else if (L.id === 'angG' || L.id === 'angP') {
    pezzo(W - 1.2, 0.78, 0.7, 0.08, C3.muro, cx, 0, cz - 0.6);
    pezzo(W - 1.1, 0.07, 0.8, 0.04, 0xc8a77e, cx, 0.78, cz - 0.6);
    pezzo(0.7, 0.45, 0.06, 0.03, mat(0x2c3036, { emissive: 0x2a4a6a, emissiveIntensity: 0.4 }), cx - 0.4, 0.95, cz - 0.8); cil(0.03, 0.03, 0.12, 0x2c3036, cx - 0.4, 0.85, cz - 0.78);
    cil(0.24, 0.24, 0.08, 0x3e454d, cx + 0.5, 0.45, cz - 0.05); cil(0.03, 0.03, 0.45, 0x5b6168, cx + 0.5, 0, cz - 0.05);
  } else if (L.id === 'mono' || L.id === 'bian') {
    [-1, 1].forEach(s => {
      const sx = cx + s * (W / 2 - 0.55);
      pezzo(0.7, 2.0, D - 0.8, 0.04, mat(0xaab1b9, { metalness: 0.45, roughness: 0.4 }), sx, 0, cz);
      [0.45, 1.05, 1.65].forEach((y, k) => { for (let i = 0; i < 3; i++) pezzo(0.5, 0.38, 0.9, 0.08, L.id === 'bian' ? [0xffffff, 0xeef1f4, 0xdfe8f0][(i + k) % 3] : [0xc9a26b, 0xbf955c, 0xd4b07c][(i + k) % 3], sx, y, cz - 1.2 + i * 1.2); });
    });
  } else if (L.id === 'atrio') {
    [-1, 1].forEach(s => {
      const ex = cx - 3.0 + s * 1.3;
      pezzo(1.15, 2.5, 0.3, 0.05, 0x8b9096, ex, 0, cz + D / 2 - 0.35);
      pezzo(0.52, 2.2, 0.05, 0.02, mat(0xc9c8de, { metalness: 0.6, roughness: 0.25 }), ex - 0.27, 0.1, cz + D / 2 - 0.55, false);
      pezzo(0.52, 2.2, 0.05, 0.02, mat(0xc9c8de, { metalness: 0.6, roughness: 0.25 }), ex + 0.27, 0.1, cz + D / 2 - 0.55, false);
      sfera(0.06, 0xffb000, ex + 0.75, 1.2, cz + D / 2 - 0.5);
    });
    cil(0.3, 0.38, 0.6, 0xf4f5f6, cx + 3.6, 0, cz + 0.8); sfera(0.55, C3.prato, cx + 3.6, 1.1, cz + 0.8, 1.2);
  } else if (L.id === 'atl') {
    pezzo(0.9, 1.6, 0.6, 0.12, 0xe9ebee, cx, 0, cz + 0.2);
    cil(0.12, 0.12, 2.2, mat(0xcfe3ee, { transparent: true, opacity: 0.55 }), cx, 1.6, cz + 0.2, 16);
    pezzo(0.5, 0.25, 0.08, 0.04, 0x2c3036, cx, 1.05, cz - 0.12);
  } else if (L.id === 'pc') {
    pezzo(1.6, 0.75, 0.8, 0.08, 0xc8a77e, cx, 0, cz + 0.2);
    pezzo(0.9, 0.55, 0.06, 0.03, mat(0x2c3036, { emissive: 0x2a4a6a, emissiveIntensity: 0.45 }), cx, 0.9, cz + 0.45); cil(0.04, 0.04, 0.15, 0x2c3036, cx, 0.75, cz + 0.45);
    pezzo(0.55, 0.03, 0.2, 0.02, 0xd3d7dc, cx, 0.76, cz + 0.05);
  }
  const e = etichetta(nome, L.id === 'atrio' ? 2.2 : 1.7); e.position.set(cx, L.id === 'atrio' ? 3.1 : 2.4, cz); T3.etichette[L.id] = e;
}

/* ===== Paesaggio: colline bergamasche e Città Alta ===== */
function collina(rx, ry, rz, col, x, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(col, { roughness: 0.95 }));
  m.scale.set(rx, ry, rz); m.position.set(x, -0.05, z); T3.scene.add(m); return m;
}
function edificio(w, h, d, x, y, z, col, tetto) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col)); b.position.set(x, y + h / 2, z); T3.scene.add(b);
  if (tetto !== false) { const t = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.35 + 0.6, 4), mat(0xb5653d)); t.rotation.y = Math.PI / 4; t.position.set(x, y + h + (h * 0.35 + 0.6) / 2, z); T3.scene.add(t); }
  return b;
}
function torre(w, h, x, y, z, col, cima) {
  edificio(w, h, w, x, y, z, col, false);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * 1.15, 0.5, w * 1.15), mat(0xcdb892)); m.position.set(x, y + h + 0.25, z); T3.scene.add(m);
  if (cima) { const t = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, w * 1.4, 4), mat(0xb5653d)); t.rotation.y = Math.PI / 4; t.position.set(x, y + h + 0.5 + w * 0.7, z); T3.scene.add(t); }
}
function cupola(r, x, y, z, col, tamburo) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, tamburo, 20), mat(0xd9c6a5)); t.position.set(x, y + tamburo / 2, z); T3.scene.add(t);
  const c = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(col)); c.position.set(x, y + tamburo, z); T3.scene.add(c);
  const l = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.22, r * 0.8, 10), mat(0xd9c6a5)); l.position.set(x, y + tamburo + r + r * 0.3, z); T3.scene.add(l);
}
function costruisciPaesaggio() {
  // prato e alberi attorno all'ospedale
  pavimento(400, 400, 0x9db88e, 0, 0, -0.06);
  // Prealpi lontane
  [[-160, -230, 70, 34, 40], [-60, -250, 80, 42, 45], [60, -245, 75, 38, 40], [170, -220, 70, 30, 40]].forEach(([x, z, rx, ry, rz]) => collina(rx, ry, rz, 0x9fb0c4, x, z));
  // colline bergamasche
  [[-120, -150, 60, 16, 30], [110, -150, 55, 14, 28], [-160, -40, 30, 10, 60], [165, -30, 30, 9, 60], [-90, 120, 45, 8, 25], [100, 125, 50, 9, 25]].forEach(([x, z, rx, ry, rz]) => collina(rx, ry, rz, 0x34a847, x, z));
  // colle di Città Alta
  const CX = 18, CZ = -160, base = 20;
  collina(55, base, 30, 0x34a847, CX, CZ);
  // mura venete
  const mura = new THREE.Mesh(new THREE.CylinderGeometry(30, 32, 4, 48, 1, true), mat(0xcdb892, { side: THREE.DoubleSide }));
  mura.scale.set(1, 1, 0.5); mura.position.set(CX, base - 1.2, CZ + 2); T3.scene.add(mura);
  const piano = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 0.6, 48), mat(0xbfa98a)); piano.scale.set(1, 1, 0.5); piano.position.set(CX, base + 0.5, CZ + 2); T3.scene.add(piano);
  // case
  const y0 = base + 0.8, colCase = [0xe6d3b3, 0xdcc49f, 0xeadcc2, 0xd8b98f, 0xf0e2c8];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 26;
    const x = CX + Math.cos(a) * rr, z = CZ + 2 + Math.sin(a) * rr * 0.48;
    if (Math.abs(x - CX) < 9 && Math.abs(z - CZ) < 6) continue;
    edificio(2 + Math.random() * 2.5, 2 + Math.random() * 3.5, 2 + Math.random() * 2.5, x, y0, z, colCase[i % 5]);
  }
  // monumenti: Campanone, Duomo, Santa Maria Maggiore e Cappella Colleoni, Torre del Gombito, Rocca
  torre(2.4, 16, CX - 2, y0, CZ + 1, 0xd3bf98, true);
  cupola(4.2, CX + 5, y0, CZ - 1, 0x9fb7ae, 6);
  torre(1.8, 12, CX + 10, y0, CZ - 2, 0xd9c6a5, true);
  cupola(2.4, CX + 8.5, y0, CZ + 3, 0xd6d6d0, 4.5);
  edificio(7, 6, 4, CX + 9, y0, CZ - 0.5, 0xe3d2b0);
  torre(1.5, 14, CX - 8, y0, CZ + 2, 0xc9b58f, false);
  const rocca = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 6, 20), mat(0xcdb892)); rocca.position.set(CX + 22, y0 + 3, CZ + 3); T3.scene.add(rocca);
  torre(1.6, 9, CX + 22, y0 + 6, CZ + 3, 0xcdb892, false);
  const e = etichetta('Città Alta', 1.6, '#a998e0'); e.position.set(CX, base + 22, CZ);
  // alberi attorno al parcheggio
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, x = Math.cos(a) * 42, z = Math.sin(a) * 50;
    cil(0.2, 0.28, 1.6, 0x7a5a3e, x, 0, z); sfera(1.4, 0x34a847, x, 2.6, z, 0.9);
  }
}

/* ===== Input: tocco, spostamento, pinch, rotazione, joystick ===== */
function attivaInputTre(el) {
  const D = T3.dita;
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    D.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
    if (D.size === 2) T3.gesto = misuraDue();
  });
  el.addEventListener('pointermove', e => {
    const d = D.get(e.pointerId); if (!d) return;
    const px = d.x, py = d.y; d.x = e.clientX; d.y = e.clientY;
    if (D.size === 1) {
      if (Math.hypot(d.x - d.x0, d.y - d.y0) < 9 && !d.mosso) return;
      d.mosso = true; T3.segui = false;
      const k = T3.dist * 0.0021, ddx = d.x - px, ddy = d.y - py;
      const rx = Math.cos(T3.yaw), rz = -Math.sin(T3.yaw), fx = -Math.sin(T3.yaw), fz = -Math.cos(T3.yaw);
      T3.tx -= (rx * ddx - fx * ddy) * k; T3.tz -= (rz * ddx - fz * ddy) * k;
      limitaVista();
    } else if (D.size === 2 && T3.gesto) {
      D.forEach(v => v.mosso = true);
      const n = misuraDue();
      T3.dist = Math.max(DIST_MIN, Math.min(DIST_MAX, T3.dist * T3.gesto.d / Math.max(10, n.d)));
      T3.yaw += n.a - T3.gesto.a;
      T3.pitch = Math.max(0.28, Math.min(1.35, T3.pitch + (n.cy - T3.gesto.cy) * 0.004));
      T3.gesto = n;
    }
  });
  const su = e => {
    const d = D.get(e.pointerId); D.delete(e.pointerId);
    if (D.size < 2) T3.gesto = null;
    if (!d || d.mosso || D.size > 0 || !G) return;
    if (performance.now() - d.t > 600) return;
    const r = el.getBoundingClientRect();
    T3.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    T3.ray.setFromCamera(T3.ptr, T3.cam);
    const h = T3.ray.intersectObjects(T3.hit, false);
    if (h.length) { const L = LOC[h[0].object.userData.id];
      if (L && L.camera && L.rect[1] < 100) { sceltaCamera(CAMERE, L); return; }
      T3.segui = true; vaiA(L ? L.id : h[0].object.userData.id); }
  };
  el.addEventListener('pointerup', su);
  el.addEventListener('pointercancel', e => { D.delete(e.pointerId); T3.gesto = null; });
  el.addEventListener('wheel', e => { e.preventDefault(); T3.dist = Math.max(DIST_MIN, Math.min(DIST_MAX, T3.dist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: false });
  const zona = $('joy3'), pomo = $('joy3p'); let pid = null;
  const muovi = e => {
    const r = zona.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.38;
    let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    pomo.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; T3.joy.x = dx / R; T3.joy.y = dy / R;
  };
  zona.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; zona.setPointerCapture(pid); T3.joy.act = true; T3.segui = true; Suono.sblocca(); muovi(e); });
  zona.addEventListener('pointermove', e => { if (e.pointerId === pid) muovi(e); });
  const fine = e => { if (e.pointerId !== pid) return; pid = null; T3.joy.act = false; T3.joy.x = T3.joy.y = 0; pomo.style.transform = ''; rilasciaJoy(); };
  zona.addEventListener('pointerup', fine); zona.addEventListener('pointercancel', fine);
  $('zoom3').onclick = () => { T3.dist = T3.dist > 30 ? 16 : T3.dist > 12 ? 9.5 : distPanorama(); Suono.play('tocco'); };
  $('centra3').onclick = () => { T3.segui = true; Suono.play('tocco'); };
}
function misuraDue() {
  const v = [...T3.dita.values()], a = v[0], b = v[1];
  return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), cy: (a.y + b.y) / 2 };
}
function limitaVista() { T3.tx = Math.max(-22, Math.min(22, T3.tx)); T3.tz = Math.max(-30, Math.min(30, T3.tz)); }

function segmentoDi(s) { s = norm(s); for (const g of SEG) if (s <= g.s0 + g.l) return g; return SEG[SEG.length - 1]; }
function passoJoystick(dm) {
  if (!T3.joy.act || vista() !== 'tre' || !G || G.busy > 0 || G.viaggio) { T3.cammina = false; return false; }
  const mag = Math.hypot(T3.joy.x, T3.joy.y);
  if (mag < 0.18) { T3.cammina = false; return true; }
  const fx = -Math.sin(T3.yaw), fz = -Math.cos(T3.yaw), rx = Math.cos(T3.yaw), rz = -Math.sin(T3.yaw);
  const wx = rx * T3.joy.x - fx * T3.joy.y, wz = rz * T3.joy.x - fz * T3.joy.y;
  const P = G.p; let s = P.path || !P.loc ? proietta(P.pos) : LOC[P.loc].s;
  let best = 0;
  [segmentoDi(s - 1), segmentoDi(s + 1)].forEach(g => { const a = (wx * (g.b[0] - g.a[0]) + wz * (g.b[1] - g.a[1])) / g.l; if (Math.abs(a) > Math.abs(best)) best = a; });
  if (Math.abs(best) < 0.25) { T3.cammina = false; return true; }
  // joystick: più lento del cammino automatico e progressivo (poca spinta = passo lento); sui lati allargati la stessa velocità a vista
  const gq = segmentoDi(s), orizz = Math.abs(gq.b[0] - gq.a[0]) > Math.abs(gq.b[1] - gq.a[1]);
  const spinta = Math.min(1, mag), ds = Math.sign(best) * spinta * spinta * velocita() * dm / (orizz ? SX3 : 1);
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
  T3.fermoT = 0; T3.renderer.setSize(r.width, r.height); T3.cam.aspect = r.width / Math.max(1, r.height); T3.cam.updateProjectionMatrix();
}
function riavviaTre() {
  try { if (T3.renderer) { T3.renderer.domElement.remove(); T3.renderer.dispose(); } } catch (e) { }
  Object.keys(MAT).forEach(k => delete MAT[k]); Object.keys(GEO).forEach(k => delete GEO[k]);
  Object.assign(T3, { ok: false, perso: false, renderer: null, scene: null, hit: [], pavimenti: {}, etichette: {}, tex: {}, frecce: [], coriandoli: [], carrelliAtrio: [], camPos: null, ultimo: null });
}
function aggiornaLuce3() {
  const lu = luceDelGiorno(), k = lu.notte;
  const cielo = new THREE.Color(rgbS(lu.cielo));
  T3.renderer.setClearColor(cielo, 1); T3.scene.fog.color.copy(cielo);
  // sole: da est (mattino) a ovest (sera), alto a mezzogiorno
  const el = 0.12 + lu.alt * 1.15, az = lu.az;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.6 + 0.4).normalize();
  T3.sole.position.copy(dir.clone().multiplyScalar(40)); T3.sole.target.position.set(0, 0, 0);
  T3.sole.color.setRGB(lu.sole[0] / 255, lu.sole[1] / 255, lu.sole[2] / 255); T3.sole.intensity = 0.15 + lu.int * 0.75;
  T3.emi.intensity = 0.35 + 0.35 * (1 - k); T3.emi.color.copy(cielo).lerp(new THREE.Color(0xffffff), 0.6);
  T3.interna.intensity = 0.42 * k;                                    // luci del reparto accese di sera
  vetro().emissiveIntensity = 0.85 * k;
  const dd = new THREE.Vector3(Math.sin(az) * Math.cos(Math.max(0.02, el - 0.1)), Math.sin(Math.max(0.02, el - 0.1)), -Math.cos(az) * Math.cos(el));
  T3.disco.position.copy(dd.normalize().multiplyScalar(360)); T3.disco.material.color.setRGB(lu.sole[0] / 255, lu.sole[1] / 255, Math.min(1, lu.sole[2] / 255 + 0.1));
  T3.disco.visible = k < 0.8; T3.stelle.material.opacity = Math.max(0, (k - 0.3) / 0.7);
}
function mostraCarrelli(px, pz, mx, mz) {
  const nascondi = k => Object.values(T3.cv[k]).forEach(m => m.visible = false);
  ['mano', 'fermo', 'posto'].forEach(nascondi);
  // in mano: davanti al personaggio, nella direzione in cui cammina
  const c = G.inv.carrello;
  if (c && !G.viaggio) {
    if (Math.hypot(mx, mz) > 0.002) T3.vdir = [mx / Math.hypot(mx, mz), mz / Math.hypot(mx, mz)];
    const [vx, vz] = T3.vdir || [1, 0], m = T3.cv.mano[tipoCarrello(c)];
    m.visible = true; m.position.set(px + vx * 0.95, 0, pz + vz * 0.95); m.rotation.y = Math.atan2(-vz, vx);
  }
  // lasciato in corridoio
  if (G.parcheggio) { const [x, z] = w3(G.parcheggio.pos[0], G.parcheggio.pos[1]), m = T3.cv.fermo[tipoCarrello(G.parcheggio.c)]; m.visible = true; m.position.set(x, 0, z + 0.6); m.rotation.y = 0; }
  // fermo al suo posto: merenda/colazione in tisaneria, pasto in atrio
  const te = taskAperti('te')[0];
  if (te && c !== 'te' && !(G.parcheggio && G.parcheggio.c === 'te')) { const [x, z] = w3(LOC.tis.door[0], LOC.tis.door[1]), m = T3.cv.posto[G.mattino ? 'pasti' : 'caffe']; m.visible = true; m.position.set(x + 2, 0, z - 0.4); m.rotation.y = 0; }
  else if (G.cena && !G.cena.preso && G.min >= 270 && c !== 'cena') { const [x, z] = w3(LOC.atrio.door[0], LOC.atrio.door[1]), m = T3.cv.posto.pasti; m.visible = true; m.position.set(x + 2.2, 0, z + 0.6); m.rotation.y = 0; }
}
// Ombre: 4 volte al secondo; 15 mentre si spinge un carrello, così la sua ombra non resta indietro
function aggiornaOmbre(simuove) {
  const ora = performance.now(), ogni = simuove && G.inv.carrello ? 66 : 250;
  if (T3.ombreT && ora - T3.ombreT < ogni) return;
  T3.ombreT = ora; T3.renderer.shadowMap.needsUpdate = true;
}
function disegnaTre() {
  if (T3.perso) return;
  if (!window.THREE && !T3.fallito) { caricaMotore3(); return; }
  if (!initTre()) { prefs.vista = 'mappa'; applicaVista(); FB.say('3D non disponibile su questo telefono', null, { urg: true }); return; }
  const r = $('stage').getBoundingClientRect();
  if (T3.renderer.domElement.width !== Math.round(r.width * T3.renderer.getPixelRatio())) ridimensionaTre();
  const P = G.p, [px, pz] = w3(P.pos[0], P.pos[1]);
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
  if (pose === 'spinge_carrello') { pose = 'fermo'; flip = false; }   // nel 3D il carrello è vero, il disegno col carrello non serve
  if (T3.cammina && !P.path) {
    const fase = Math.floor(animT / 0.17) % 2; bob = fase ? -1.2 : 0;
    if (T3.dir === 'su') { pose = 'di_spalle'; flip = false; }
    else if (T3.dir === 'su') { pose = 'di_spalle'; flip = false; }
    else if (T3.dir === 'giu') { pose = 'verso_di_noi'; flip = false; }
    else { pose = framePasso(); flip = T3.dir === 'sx'; }
  }
  P.dir = salva;
  const t = texPosa(prefs.pg, pose, flip);
  if (t && T3.player.material.map !== t) { T3.player.material.map = t; T3.player.material.needsUpdate = true; }
  if (P.flash > 0.6 && T3.ultimoFlash <= 0.6) coriandoli(px, pz);
  T3.ultimoFlash = P.flash;
  aggiornaCoriandoli();
  T3.player.visible = T3.ombra.visible = !G.viaggio;
  const salto = P.flash > 0 ? Math.sin(Math.min(1, (0.7 - P.flash) / 0.35) * Math.PI) * 0.35 : 0;
  T3.player.position.set(px, -bob * 0.03 + salto, pz); T3.ombra.position.set(px, 0.03, pz);
  if (G.npc) {
    const [nx, nz] = w3(112, 482), tn = texPosa(G.npc.who, G.npc.pose, false);
    if (tn && T3.npc.material.map !== tn) { T3.npc.material.map = tn; T3.npc.material.needsUpdate = true; }
    T3.npc.position.set(nx, 0, nz); T3.npcOmbra.position.set(nx, 0.03, nz); T3.npc.visible = T3.npcOmbra.visible = true;
  } else T3.npc.visible = T3.npcOmbra.visible = false;
  const ari = typeof dovCaposala === 'function' ? dovCaposala() : null;
  if (ari) {
    if (!T3.ari) { T3.ari = nuovoPersonaggio(2.0); T3.ariOmbra = ombra(0.4); }
    const L = LOC[ari.loc], [ax, az] = ari.pos ? w3(ari.pos[0] - 18, ari.pos[1]) : w3(ari.loc === 'angP' ? L.rect[0] + L.rect[2] + 4 : L.rect[0] - 4, L.rect[1] + L.rect[3]), ta = texPosa('arianna', ari.pose, ari.loc === 'angP');
    if (ta && T3.ari.material.map !== ta) { T3.ari.material.map = ta; T3.ari.material.needsUpdate = true; }
    T3.ari.position.set(ax, 0, az); T3.ariOmbra.position.set(ax, 0.03, az); T3.ari.visible = T3.ariOmbra.visible = true;
  } else if (T3.ari) T3.ari.visible = T3.ariOmbra.visible = false;
  const nCarr = taskAperti('merce').reduce((n, tk) => n + tk.carrelli.length - tk.fatti - (G.inv.merce && G.inv.merce.t === tk ? 1 : 0), 0)
    + (G.cena && !G.cena.preso && G.min >= 270 ? 1 : 0);
  T3.carrelliAtrio.forEach((c, i) => { c.visible = i < nCarr - (G.cena && !G.cena.preso && G.min >= 270 ? 1 : 0); });
  mostraCarrelli(px, pz, mx, mz);
  const ob = obiettivi(), lamp = (Math.sin(animT * 6) + 1) / 2;
  let fi = 0;
  ob.forEach((o, id) => {
    const f = T3.frecce[fi++]; if (!f) return; const L = LOC[id], [fx, fz] = w3(L.rect[0] + L.rect[2] / 2, L.rect[1] + L.rect[3] / 2);
    f.visible = true; f.position.set(fx, 2.9 + Math.abs(Math.sin(animT * 4 + fi)) * 0.6, fz); f.rotation.y = animT * 2;
    f.material.color.setHex(o === 'urg' ? 0xff4d6d : 0xffb000);
  });
  for (; fi < T3.frecce.length; fi++) T3.frecce[fi].visible = false;
  Object.keys(T3.pavimenti).forEach(id => {
    const m = T3.pavimenti[id], o = ob.get(id);
    if (o) { m.emissive.setHex(o === 'urg' ? 0xe8735a : 0xf2b84b); m.emissiveIntensity = 0.15 + 0.3 * lamp; }
    else if (m.emissiveIntensity) { m.emissive.setHex(0); m.emissiveIntensity = 0; }
  });
  CAMERE.forEach(c => { const e = T3.etichette[c.id]; if (e) { const op = giroFatto(c.id) ? 0.35 : 1; if (e.material.opacity !== op) e.material.opacity = op; } });
  T3.tazza.visible = G.gentile.some(g => !g.fatto && G.min <= g.fino);
  if (T3.segui) { T3.tx += (px - T3.tx) * 0.08; T3.tz += (pz - T3.tz) * 0.08; }
  const cp = Math.cos(T3.pitch), sp = Math.sin(T3.pitch);
  const cx = T3.tx + Math.sin(T3.yaw) * cp * T3.dist, cy = sp * T3.dist, cz = T3.tz + Math.cos(T3.yaw) * cp * T3.dist;
  if (!T3.camPos) T3.camPos = new THREE.Vector3(cx, cy, cz);
  T3.camPos.x += (cx - T3.camPos.x) * 0.2; T3.camPos.y += (cy - T3.camPos.y) * 0.2; T3.camPos.z += (cz - T3.camPos.z) * 0.2;
  T3.cam.position.copy(T3.camPos); T3.cam.lookAt(T3.tx, 0.6, T3.tz);
  aggiornaLuce3();
  aggiornaOmbre(Math.hypot(mx, mz) > 0.002);
  T3.renderer.render(T3.scene, T3.cam);
  disegnaMini3();
}
const CORI = [0xa998e0, 0xffb000, 0x8fb4d9, 0xffffff, 0xf0c419, 0x7d6bd0];
function coriandoli(x, z) {
  if (!T3.cg) T3.cg = new THREE.PlaneGeometry(0.16, 0.1);
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(T3.cg, new THREE.MeshBasicMaterial({ color: CORI[i % CORI.length], side: THREE.DoubleSide, transparent: true }));
    m.position.set(x, 1.8, z); T3.scene.add(m);
    const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 2.2;
    T3.coriandoli.push({ m, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 3 + Math.random() * 2.5, t: 0 });
  }
}
function aggiornaCoriandoli() {
  const dt = 1 / 60;
  T3.coriandoli = T3.coriandoli.filter(c => {
    c.t += dt; c.vy -= 9 * dt; c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt;
    c.m.rotation.x += 0.2; c.m.rotation.y += 0.15; c.m.material.opacity = Math.max(0, 1 - c.t / 1.2);
    if (c.t > 1.2 || c.m.position.y < 0) { T3.scene.remove(c.m); c.m.material.dispose(); return false; }
    return true;
  });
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
  if (best) { T3.segui = true; vaiA(best.id); }
});
