import { useMemo } from 'react';
import { calculateInvoiceTotals } from '../../utils/calculations.js';
import { buildBusinessSnapshot } from '../../utils/formatters.js';
import ClassicCorporateTemplate from './ClassicCorporateTemplate.jsx';
import ModernMinimalTemplate from './ModernMinimalTemplate.jsx';
import ElegantBusinessTemplate from './ElegantBusinessTemplate.jsx';

export default function InvoiceDocument({ invoice, settings, id = 'invoice-print-area' }) {
  const totals = useMemo(() => calculateInvoiceTotals(invoice || {}), [invoice]);

  const snapshot = useMemo(() => {
    if (invoice?.businessSnapshot?.companyInformation) {
      return invoice.businessSnapshot;
    }
    return buildBusinessSnapshot(settings);
  }, [invoice, settings]);

  const template = invoice?.template || 'classic';

  return (
    <div id={id} className="inline-block">
      {template === 'minimal' ? (
        <ModernMinimalTemplate invoice={invoice} totals={totals} snapshot={snapshot} />
      ) : template === 'elegant' ? (
        <ElegantBusinessTemplate invoice={invoice} totals={totals} snapshot={snapshot} />
      ) : (
        <ClassicCorporateTemplate invoice={invoice} totals={totals} snapshot={snapshot} />
      )}
    </div>
  );
}
