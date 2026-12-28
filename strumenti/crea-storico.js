// Rifà www/storico.json dalla storia di Git (titoli dei commit, giorno per giorno).
// Uso: node strumenti/crea-storico.js   (prima di ogni push)
// RISERVATO: cose che non devono MAI comparire (gesti nascosti, sblocchi, segreti, firme, prove tecniche).
const { execSync } = require('child_process'), fs = require('fs'), path = require('path');
const RISERVATO = /tocch|segret|sblocc|riservat|nascost|chiave|keystore|password|firma|secret|bot\b|prova tecnica|apk di prova|merge|workflow|actions|build\.yml|pages|sw\.js|cache|arianna|silvia|stupefac/i;
const log = execSync('git log --date=short --pretty=format:%ad%x09%s', { cwd: path.join(__dirname, '..') }).toString().trim().split('\n');
const giorni = {};
log.forEach(r => {
  const [data, ...t] = r.split('\t'); const s = t.join('\t').trim();
  if (!s || RISERVATO.test(s)) return;
  s.split(/;\s+/).forEach(p => { p = p.trim(); if (!p || RISERVATO.test(p)) return; p = p[0].toUpperCase() + p.slice(1); (giorni[data] = giorni[data] || []).includes(p) || giorni[data].push(p); });
});
const out = { creato: new Date().toISOString().slice(0, 10), giorni: Object.keys(giorni).sort().reverse().map(d => ({ data: d, voci: giorni[d] })) };
fs.writeFileSync(path.join(__dirname, '..', 'www', 'storico.json'), JSON.stringify(out, null, 1));
console.log('storico.json:', out.giorni.length, 'giorni,', out.giorni.reduce((n, g) => n + g.voci.length, 0), 'voci');
