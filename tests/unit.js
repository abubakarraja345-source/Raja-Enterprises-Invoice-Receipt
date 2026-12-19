import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as ops from '../src/db/operations.js';
import db from '../src/db/database.js';
import { validateInvoice, validateSettings, validateBackupData } from '../src/utils/validation.js';
import {
  createInitialInvoice,
  formatGBP,
  formatDateUK,
  getTodayISO,
  hasBankDetails,
} from '../src/utils/formatters.js';
import { calculateInvoiceTotals as calc, toPence } from '../src/utils/calculations.js';
import { escapeCSV, importJSONBackup } from '../src/utils/backup.js';
import { DEFAULT_SETTINGS } from '../src/constants/defaults.js';
function sample() {
  const i = createInitialInvoice('RE-000001');
  i.customer.name = 'Example';
  Object.assign(i.items[0], { description: 'Service', quantity: 2.5, unitPrice: 12.5 });
  return i;
}
const fixed = { type: 'fixed', value: 5 };
for (const [name, values, want] of [
  ['basic', {}, { total: 31.25, vatAmount: 0, paymentStatus: 'Unpaid' }],
  ['fixed', { discount: fixed }, { total: 26.25 }],
  ['percent', { discount: { type: 'percentage', value: 10 } }, { discountAmount: 3.13 }],
  ['VAT', { discount: fixed, vat: { enabled: true, rate: 20 } }, { total: 31.5 }],
  ['cash', { paymentMethod: 'Cash', amountReceived: 40 }, { change: 8.75, paymentStatus: 'Paid' }],
  ['card', { paymentMethod: 'Card', amountReceived: 40 }, { change: 0 }],
  ['partial', { amountReceived: 10 }, { balanceDue: 21.25, paymentStatus: 'Partially Paid' }],
  ['paid', { amountReceived: 31.25 }, { paymentStatus: 'Paid' }],
  [
    'cap',
    { discount: { ...fixed, value: 40 } },
    { discountExceeded: true, total: 0, paymentStatus: 'Paid' },
  ],
])
  test(name, () => assert.partialDeepStrictEqual(calc({ ...sample(), ...values }), want));
test('UK formatting and rounding', () => {
  assert.equal(toPence(10.075), 1008);
  assert.equal(formatGBP(31.25), '£31.25');
  assert.equal(formatDateUK('2026-03-01'), '01/03/2026');
  assert.equal(getTodayISO(), new Date().toLocaleDateString('sv-SE'));
});
for (const [name, v] of Object.entries({
  issueDate: '2025-02-29',
  dueDate: '2001-01-01',
  amountReceived: 40,
  paymentMethod: 'Cheque',
  documentType: 'Receipt',
  template: 'unknown',
}))
  test('invalid ' + name, () =>
    assert.equal(validateInvoice({ ...sample(), [name]: v }).isValid, false),
  );
for (const v of [
  { quantity: -1 },
  { unitPrice: '12abc' },
  { quantity: 1e9, unitPrice: 1e9 },
  { unitPrice: 10.075 },
])
  test(JSON.stringify(v), async () => {
    const i = sample();
    Object.assign(i.items[0], v);
    await assert.rejects(ops.saveInvoiceRecord(i));
  });
test('bank details', () => {
  const s = structuredClone(DEFAULT_SETTINGS);
  assert(!hasBankDetails(s.bankInformation));
  s.bankInformation.sortCode = '------';
  assert(!validateSettings(s).isValid);
  Object.assign(s.bankInformation, {
    sortCode: '00-10-02',
    accountNumber: '00012345',
    accountHolder: 'Sample',
  });
  assert(hasBankDetails(s.bankInformation) && validateSettings(s).isValid);
});
test('CSV', () => {
  for (const v of ['+1', '  =formula', '-1', '@text', '\ttext', '\rtext'])
    assert(escapeCSV(v).includes("'"));
  assert.equal(escapeCSV('12.50'), '12.50');
});
test('transactional lifecycle', async () => {
  const results = await Promise.allSettled([
    ops.saveInvoiceRecord(sample()),
    ops.saveInvoiceRecord({ ...sample(), invoiceNumber: ' re-000001 ' }),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const [saved] = await ops.getAllInvoices();
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.companyInformation.businessName = 'Changed';
  await ops.saveSettings(settings);
  const updated = await ops.saveInvoiceRecord({
    ...saved,
    amountReceived: 40,
    paymentMethod: 'Cash',
  });
  assert.equal(updated.id, saved.id);
  assert.deepEqual(updated.businessSnapshot, saved.businessSnapshot);
  assert.equal(ops.computeDashboardStats([updated]).totalReceived, 31.25);
  await assert.rejects(ops.saveInvoiceRecord(saved));
  const dup = await ops.duplicateInvoiceById(updated.id);
  assert.notEqual(dup.id, updated.id);
  assert.equal(dup.businessSnapshot.companyInformation.businessName, 'Changed');
  await ops.deleteInvoiceById(dup.id);
  await assert.rejects(ops.saveInvoiceRecord(dup));
  assert.equal(await ops.generateNextInvoiceNumber(), 'RE-000003');
  await ops.saveDraft(updated);
  const p = {
    appName: 'RajaEnterprisesInvoiceGenerator',
    schemaVersion: 2,
    settings,
    exportedAt: new Date().toISOString(),
    invoices: [updated],
    counters: await db.counters.toArray(),
  };
  assert(validateBackupData(p).valid);
  assert(validateBackupData({ ...p, schemaVersion: 1 }).valid);
  for (const changes of [
    { schemaVersion: 3 },
    { invoices: [{ ...updated, total: -1 }] },
    { invoices: [{ ...updated, items: [null] }] },
    { settings: {} },
  ]) {
    await assert.rejects(importJSONBackup(new Blob([JSON.stringify({ ...p, ...changes })])));
    assert.deepEqual(await ops.getInvoiceById(saved.id), updated);
  }
  await ops.clearAllLocalData();
  await ops.saveDraft(sample());
  await importJSONBackup(new Blob([JSON.stringify(p)]));
  assert.equal(await ops.getDraft(), undefined);
  assert.equal(await ops.generateNextInvoiceNumber(), 'RE-000003');
  assert.equal((await ops.getAllInvoices()).length, 1);
  await ops.clearAllLocalData();
  assert.equal(await db.invoices.count(), 0);
  db.close();
});

test('v1 collision aborts without deleting data, corrected upgrade restores high-water mark', async () => {
  await db.delete();
  const old = new Dexie('RajaEnterprisesDB');
  old
    .version(1)
    .stores({
      invoices: '++id,&invoiceNumber,documentType,paymentStatus,issueDate,createdAt,updatedAt',
      settings: 'id',
      drafts: 'id,updatedAt',
    });
  await old.invoices.bulkAdd([{ invoiceNumber: 'RE-000077' }, { invoiceNumber: ' re-000077 ' }]);
  old.close();
  await assert.rejects(db.open(), /Conflicting legacy/);
  await old.open();
  assert.equal(await old.invoices.count(), 2);
  await old.invoices.update(2, { invoiceNumber: 'RE-000078' });
  old.close();
  await db.open();
  assert.equal(await ops.generateNextInvoiceNumber(), 'RE-000079');
  db.close();
});

test('invalid backup identity, versions and image sources', () => {
  const data = {
    appName: 'RajaEnterprisesInvoiceGenerator',
    exportedAt: new Date().toISOString(),
    settings: DEFAULT_SETTINGS,
    invoices: [],
    schemaVersion: 1,
  };
  for (const patch of [
    { appName: 'foreign' },
    { schemaVersion: undefined },
    { schemaVersion: 2 },
    { settings: { ...DEFAULT_SETTINGS, logo: 'https://example.invalid/logo.png' } },
    { settings: { ...DEFAULT_SETTINGS, signature: 'data:image/svg+xml,<svg/>' } },
  ])
    assert(!validateBackupData({ ...data, ...patch }).valid);
});
test('local day across UK daylight saving midnight', (t) => {
  const prior = process.env.TZ;
  try {
    process.env.TZ = 'Europe/London';
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-07-01T23:10:00Z') });
    assert.equal(getTodayISO(), '2026-07-02');
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});
