const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync(require('node:path').join(__dirname, '../rs2-app-v2.html'), 'utf8');
const scope = vm.createContext({console, Date});
vm.runInContext(html.slice(html.indexOf('    const LABEL_FIELDS = ['), html.indexOf('    const FIELD_LABELS =')), scope);
const address = 'Koncový zákazník: Jana Testová, Testovacia 12, 01501 Rajec';
let result = scope.parseCustomerPhotoText(address + '\nTelefón: +421 900 123 456\nE-mail: jana.test @ example . sk\nServisný technik\nTelefón: 0900 999 999\nEmail: technik@example.sk');
assert.equal(result.value.name, 'Jana Testová');
assert.equal(result.value.city, '015 01 Rajec');
assert.equal(result.value.phone, '+421 900 123 456');
assert.equal(result.value.email, 'jana.test@example.sk');
assert.equal(result.conflict, false);
result = scope.parseCustomerPhotoText(address + ', Tel.: 0900 123 456, E-mail: jana@example.sk');
assert.equal(result.value.name, 'Jana Testová');
assert.equal(result.value.city, '015 01 Rajec');
assert.equal(result.value.phone, '0900 123 456');
assert.equal(result.value.email, 'jana@example.sk');
result = scope.parseCustomerPhotoText(address + '\nTelefón:\n0900123456\nE-mail:\njana@example.sk');
assert.equal(result.value.phone, '0900123456');
assert.equal(result.value.email, 'jana@example.sk');
assert.equal(result.value.city, '015 01 Rajec');
result = scope.parseCustomerPhotoText(address + '\n0900 123 456\njana@example.sk');
assert.equal(result.value.phone, '0900 123 456');
assert.equal(result.value.email, 'jana@example.sk');
assert.equal(result.value.city, '015 01 Rajec');
result = scope.parseCustomerPhotoText('Zákazník: Jana Testová\nTel: 0900123456\nEmail: jana@example.sk');
assert.equal(result.value.phone, '0900123456', 'Contacts survive a missing postal address');
assert.equal(result.value.email, 'jana@example.sk');
for (const boundary of ['Montážnik', 'Servisný technik', 'Montážna firma', 'Dodávateľ', 'Technik', 'Zákazník: Iný zákazník']) {
  result = scope.parseCustomerPhotoText(address + '\n' + boundary + '\nTel: 0900999999\nEmail: technik@example.sk');
  // A separately labelled second customer can be a new candidate; never attach its contacts to Jana.
  if (!boundary.startsWith('Zákazník')) {
    assert.equal(result.value.phone, undefined, boundary);
    assert.equal(result.value.email, undefined, boundary);
  }
}
assert.equal(scope.parseCustomerPhotoText('Montážnik\nTel: 0900999999\nEmail: technik@example.sk').value, null);
result = scope.parseCustomerPhotoText(address + '\nTel: 12345\nEmail: chyba@');
assert.equal(result.value.phone, undefined);
assert.equal(result.value.email, undefined);
result = scope.parseCustomerPhotoText(address + '\n[Čítanie 2]\n' + address + '\nTel: 0900123456\nEmail: jana@example.sk');
assert.equal(result.value.phone, '0900123456', 'A later OCR pass supplies missing contacts');
assert.equal(result.conflict, false, 'Missing values do not create a conflict');
result = scope.parseCustomerPhotoText(address + '\nTel: 0900123456\n[Čítanie 2]\n' + address + '\nTel: 0900123457');
assert.equal(result.conflict, true);
assert(result.conflicts.includes('phone'));
assert(!result.conflicts.includes('name'));
assert.equal(result.alternatives[1].phone, '0900123457');

// Exercise the review and confirmation path, including protection of existing data.
class Element {
  constructor() { this.value = ''; this.children = []; this.listeners = {}; this.classList = {add(){},remove(){}}; }
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  setAttribute() {}
  addEventListener(type, cb) { this.listeners[type] = cb; }
}
const elements = new Map();
const get = id => elements.get(id) || (elements.set(id, new Element()), elements.get(id));
scope.document = {getElementById:get, createElement:()=>new Element(), createTextNode:text=>text};
scope.setTimeout = cb => cb();
vm.runInContext('lastLabelOcrText = ' + JSON.stringify(address + '\nTel: 0900123456\nEmail: jana@example.sk'), scope);
get('inp-phone').value = '0900777777';
vm.runInContext(html.slice(html.indexOf('    function showCustomerPhotoResults()'), html.indexOf('    function showLabelResults(')), scope);
vm.runInContext('showCustomerPhotoResults()', scope);
for (const row of get('customer-photo-review').children) {
  for (const child of row.children || []) {
    if (child.id) elements.set(child.id, child);
    for (const nested of child.children || []) if (nested.id) elements.set(nested.id, nested);
  }
}
assert.equal(get('scan-value-customer-phone').value, '0900123456');
assert.equal(get('scan-use-customer-phone').checked, false, 'Existing phone requires explicit selection');
assert.equal(get('scan-use-customer-email').checked, true);
scope.render=()=>{}; scope.saveDraft=()=>{}; scope.closeLabelScanModal=()=>{}; scope.applyDeviceData=()=>[];
vm.runInContext(html.slice(html.indexOf('    function setFieldFromOcr('), html.indexOf('    function applyDeviceData(')), scope);
vm.runInContext(html.slice(html.indexOf('    function confirmLabelData()'), html.indexOf('    function parsePastedLabelText()')), scope);
vm.runInContext('confirmLabelData()', scope);
assert.equal(get('inp-phone').value, '0900777777');
assert.equal(get('inp-email').value, 'jana@example.sk');
get('scan-use-customer-phone').checked = true;
vm.runInContext('confirmLabelData()', scope);
assert.equal(get('inp-phone').value, '0900123456');
console.log('PASS: customer phone/email extraction, bounded blocks, OCR conflicts and confirmed form transfer.');
