// Run: node tests/label-understanding.test.cjs
// Rôzne výrobné štítky (texty ako z OCR v tests/fixtures/stitky): Daikin, Vaillant aroTHERM, Attack, Immergas.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '../rs2-app-v2.html'), 'utf8');
const start = html.indexOf('    const LABEL_FIELDS = [');
const end = html.indexOf('    function positionedOcrText(', start);
assert(start >= 0 && end > start);
const scope = vm.createContext({ console, Date, byId: () => null, document: { getElementById: () => null } });
vm.runInContext(html.slice(start, end), scope);
const read = name => fs.readFileSync(path.join(__dirname, 'fixtures/stitky', name), 'utf8');
const ranked = name => scope.rankLabelCandidates(scope.parseLabelCandidates(read(name), 'test', 90));
const expect = {
    'daikin.txt': { manufacturer: 'Daikin', model: 'ERGA06EAV3A', serial: 'J503997', year: '2026', power: '6', fuel: 'R32', charge: '1.5' },
    'vaillant.txt': { manufacturer: 'Vaillant', model: 'aroTHERM VWL 105/5 AS', serial: '21252100100216351610005015N3', year: '2025', power: '9.70', fuel: 'R410A', charge: '3.60' },
    'attack.txt': { manufacturer: 'Attack', model: 'SV 3', serial: '10455', year: '2002', power: '44–50' },
    'immergas.txt': { manufacturer: 'Immergas', model: 'VICTRIX EXA 28 1 ERP', serial: '9038708', power: '23.7', fuel: 'Zemný plyn G20' },
    // Zašumený Tesseract: aspoň to, čo je čitateľné, bez vymýšľania.
    'vaillant-tesseract.txt': { manufacturer: 'Vaillant', model: 'aroTHERM VWL 105/5 AS', serial: '21252100100216351610005015N3', fuel: 'R410A', charge: '3.60' }
};
for (const [file, fields] of Object.entries(expect)) {
    const r = ranked(file);
    for (const [field, value] of Object.entries(fields)) assert.equal(r[field]?.value, value, file + ' → ' + field);
}
// Hmotnosť zariadenia (58.5 kg) sa nesmie zameniť s náplňou chladiva.
assert.notEqual(ranked('daikin.txt').charge?.value, '58.5');
// Pmax (elektrický príkon 7,60 kW) nie je výkon tepelného čerpadla.
assert.notEqual(ranked('vaillant.txt').power?.value, '7.60');
console.log('PASS: Daikin, Vaillant aroTHERM, Attack a Immergas štítky – výrobca, model, S/N, rok, výkon, chladivo, náplň.');
