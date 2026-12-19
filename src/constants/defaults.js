export const DEFAULT_COMPANY_INFO = {
  businessName: 'Raja Enterprises',
  proprietorName: 'Sohail Aurangzeb',
  address: '25 Queen Mary Avenue',
  city: 'Glasgow',
  postcode: 'G42 8DS',
  country: 'United Kingdom',
  phone: '',
  email: '',
  companyNumber: '',
  vatNumber: '',
};

// Sensitive banking details are intentionally blank by default and stored only locally.
export const DEFAULT_BANK_INFO = {
  bankName: 'Bank of Scotland',
  accountHolder: '',
  accountNumber: '',
  sortCode: '',
  paymentInstructions: 'Please quote the invoice number as your payment reference.',
};

export const DEFAULT_INVOICE_PREFERENCES = {
  defaultCurrency: 'GBP',
  invoicePrefix: 'RE-',
  defaultPaymentTerms: 'Payment due within 14 days of issue date.',
  defaultThankYou: 'Thank you for your business with Raja Enterprises.',
  defaultTemplate: 'classic',
  showBankDetailsByDefault: true,
};

export const DEFAULT_SETTINGS = {
  id: 'default',
  companyInformation: { ...DEFAULT_COMPANY_INFO },
  bankInformation: { ...DEFAULT_BANK_INFO },
  logo: null,
  signature: null,
  currency: 'GBP',
  invoicePreferences: { ...DEFAULT_INVOICE_PREFERENCES },
  updatedAt: new Date().toISOString(),
};

export const PAYMENT_METHODS = ['Bank Transfer', 'Cash', 'Card', 'Other'];

export const DOCUMENT_TYPES = ['Invoice', 'Receipt'];

export const PAYMENT_STATUSES = ['Paid', 'Partially Paid', 'Unpaid'];

export const INVOICE_TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic Corporate',
    description: 'Deep forest green accents, clear layout, bank details at foot.',
  },
  {
    id: 'minimal',
    name: 'Modern Minimal',
    description: 'Large crisp typography, monochrome styling, generous whitespace.',
  },
  {
    id: 'elegant',
    name: 'Elegant Business',
    description: 'Subtle green frame, organized billing blocks, highlighted total.',
  },
];

export const DEFAULT_MONOLITH_SVG_DATA_URI = (() => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
    <rect width="120" height="120" rx="16" fill="#183C30"/>
    <rect x="8" y="8" width="104" height="104" rx="11" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="2"/>
    <text x="60" y="72" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, 'Times New Roman', serif" font-size="48" font-weight="700" letter-spacing="-1">RE</text>
    <line x1="34" y1="86" x2="86" y2="86" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
})();

export const LOCAL_STORAGE_KEYS = {
  sidebarCollapsed: 're_sidebar_collapsed',
  lastActivePage: 're_last_page',
  dismissedStorageNotice: 're_dismissed_storage_notice',
};
