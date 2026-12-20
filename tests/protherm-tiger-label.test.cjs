// Run: node tests/protherm-tiger-label.test.cjs
// Protherm servisná nálepka bez slova „Protherm“: model + čiarový kód + S/N.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '../rs2-app-v2.html'), 'utf8');
const start = html.indexOf('    const LABEL_FIELDS = [');
const end = html.indexOf('    function candidateSourceFamily(', start);
assert(start >= 0 && end > start);
const scope = vm.createContext({ console, Date, byId: () => null, document: { getElementById: () => null } });
vm.runInContext(html.slice(start, end), scope);
const best = (text, field) => scope.parseLabelCandidates(text, 'test', 90)
    .filter(c => c.field === field).sort((a, b) => b.strength - a.strength)[0]?.value;

for (const text of [
    'Tiger Condens20/26 KKZ42-CS/1 (N-INT)\n21263500100252251610006401N7',
    'Tiger Condens 20/26 KKZ42-CS/1 (N-INT)\n2126350010025225161000640 1N7'
]) {
    assert.equal(best(text, 'manufacturer'), 'Protherm', 'výrobca z radu Tiger Condens');
    assert.equal(best(text, 'model'), 'Tiger Condens 20/26 KKZ42-CS/1 (N-INT)');
    assert.equal(best(text, 'serial'), '21263500100252251610006401N7', 'S/N bez medzier, bez opravy znakov');
    assert.equal(best(text, 'year'), '2026');
    assert.equal(best(text, 'power'), '20');
}
assert.equal(best('Panther Condens 25 KKO-A (H-CZ/SK)\n21102100100080353100005008N1', 'model'), 'Panther Condens 25 KKO-A (H-CZ/SK)');
// Bez veľkosti/typového kódu Protherm nevyvodzujeme (napr. Puma ako značka obuvi).
assert.equal(best('Puma 20 shoe', 'manufacturer'), undefined);
// Iná výslovná značka má prednosť.
assert.equal(best('Vaillant\nTiger Condens 20/26 KKZ42-CS/1', 'manufacturer'), 'Vaillant');
// Samotný čiarový kód so S/N Vaillant Group.
const codes = scope.barcodeCandidates(['21263500100252251610006401N7']);
assert(codes.some(c => c.field === 'serial' && c.value === '21263500100252251610006401N7' && c.strength >= 100));
assert(codes.some(c => c.field === 'year' && c.value === '2026'));
console.log('PASS: Protherm Tiger/Panther servisná nálepka a čiarový kód S/N.');
