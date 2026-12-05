const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const company = 'SK5875000000004034450550';
const personal = 'SK1309000000000425320325';
const third = 'SK6709000000005178463398';
for (const file of ['rs2-app-v2.html', 'rs2-app.html']) {
  const html = fs.readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
  const nodes = new Map();
  const get = id => nodes.get(id) || (nodes.set(id, {value:'',checked:false,style:{}}), nodes.get(id));
  const qr = {};
  const scope = vm.createContext({document: {getElementById:get}, qr, reportNo:'RS-2026-123'});
  const start = html.indexOf('    function selectedPaymentIban(');
  vm.runInContext(html.slice(start, html.indexOf('    function initQR()', start)), scope);
  for (const input of ['', 'invalid', company, personal, third]) {
    get('inp-payment-account').value = input;
    const expected = [personal, third].includes(input) ? input : company;
    assert.equal(scope.selectedPaymentIban(), expected);
    assert.equal(scope.selectedPaymentIban(input), expected);
    // Restoring an archived report must retain the third account.
    scope.result = {paymentAccount:input};
    scope.set = (id,value)=>{ get(id).value=value; };
    const restore = html.match(/set\('inp-payment-account', selectedPaymentIban\(result\.paymentAccount \|\| ''\)\);/);
    assert(restore, 'Archive restoration uses the same account validation');
    vm.runInContext(restore[0], scope);
    assert.equal(get('inp-payment-account').value, expected);
  }
  assert(html.includes(`<option value="${third}">Účet 3 – SK67 0900 0000 0051 7846 3398</option>`));
  assert(html.includes("paymentAccount: document.getElementById('inp-payment-account').value"));
  const from = html.indexOf("        const vat = document.getElementById('inp-vat-payer').checked;");
  const until = html.indexOf("        document.getElementById('out-pay-amount').textContent", from);
  for (const iban of [company, personal, third]) {
    get('inp-payment-account').value = iban;
    get('inp-price').value = '80';
    get('inp-vat-payer').checked = true;
    get('inp-invoice').value = '2026/123';
    scope.status = 'ok';
    vm.runInContext('{'+html.slice(from, until)+'}', scope);
    const payload = qr.value.split('\n');
    assert.equal(payload[6], iban, 'QR destination matches selected account');
    assert.equal(payload[7], 'EUR98.40');
    assert.equal(payload[9], '2026123');
    assert.equal(get('out-pay-iban').textContent, iban.match(/.{1,4}/g).join(' '));
    if (iban === third) {
      assert.equal(payload[5], 'Spektra Install s.r.o.');
      assert.equal(payload[10], 'RS-2026-123');
    }
    if (file === 'rs2-app-v2.html' && iban === personal) {
      assert.equal(payload[5], 'Pavol Pastorek');
      assert.equal(payload[10], '');
    }
  }
}
console.log('PASS: all three accounts, archive restoration, displayed IBAN and QR recipient/destination/amount/VS.');
