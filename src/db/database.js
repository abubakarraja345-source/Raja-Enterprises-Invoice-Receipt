import Dexie from 'dexie';

export const db = new Dexie('RajaEnterprisesDB');

db.version(1).stores({
  invoices: '++id, &invoiceNumber, documentType, paymentStatus, issueDate, createdAt, updatedAt',
  settings: 'id',
  drafts: 'id, updatedAt',
});

export default db;

export const normalize = (n) => n.trim().toLowerCase();
export async function remember(number, table = db.counters) {
  const key = normalize(number);
  for (let i = key.length - 1; i > 0 && /\d/.test(key[i]); i--) {
    const id = key.slice(0, i),
      value = Number(key.slice(i));
    if (Number.isSafeInteger(value) && value > ((await table.get(id))?.value || 0))
      await table.put({ id, value });
  }
}
db.version(2)
  .stores({
    invoices:
      '++id, &invoiceNumber, &normalized, documentType, paymentStatus, issueDate, createdAt, updatedAt',
    counters: 'id',
  })
  .upgrade(async (tx) => {
    const seen = new Set();
    for (const row of await tx.invoices.toArray()) {
      const normalized = normalize(row.invoiceNumber);
      if (!normalized || seen.has(normalized))
        throw Error(
          'Conflicting legacy invoice numbers. Original data retained. Resolve duplicates in the previous version.',
        );
      seen.add(normalized);
      await tx.invoices.update(row.id, {
        normalized,
        revision: 1,
        ...(row.total === 0 ? { paymentStatus: 'Paid' } : {}),
      });
      await remember(normalized, tx.counters);
    }
  });
