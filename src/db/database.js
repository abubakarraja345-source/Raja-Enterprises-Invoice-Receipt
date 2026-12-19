import Dexie from 'dexie';

export const db = new Dexie('RajaEnterprisesDB');

db.version(1).stores({
  invoices: '++id, &invoiceNumber, documentType, paymentStatus, issueDate, createdAt, updatedAt',
  settings: 'id',
  drafts: 'id, updatedAt',
});

export default db;
