import { Home, FilePlus2, FolderOpen, Settings } from 'lucide-react';
import { DEFAULT_MONOLITH_SVG_DATA_URI } from '../../constants/defaults.js';
import PWAInstallButton from '../pwa/PWAInstallButton.jsx';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'create', label: 'Create Invoice', shortLabel: 'Create', icon: FilePlus2 },
  { id: 'saved', label: 'Saved Invoices', shortLabel: 'Saved', icon: FolderOpen },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export default function AppShell({ activePage, onNavigate, settings, children }) {
  const businessName = settings?.companyInformation?.businessName || 'Raja Enterprises';
  const city = settings?.companyInformation?.city || 'Glasgow';
  const logoSrc = settings?.logo || DEFAULT_MONOLITH_SVG_DATA_URI;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F7F8F7] text-[#222222]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:flex-col md:w-[248px] md:shrink-0 bg-white border-r border-[#E2E6E3] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#ECEFEA] flex items-center gap-3">
          <img
            src={logoSrc}
            alt={`${businessName} logo`}
            className="w-9 h-9 rounded object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[15px] font-bold tracking-tight text-[#183C30] truncate">
              {businessName}
            </div>
            <div className="text-[11px] text-[#666E6A] truncate">
              Invoice &amp; Receipt
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#183C30] text-white'
                    : 'text-[#424946] hover:bg-[#F1F4F2] hover:text-[#183C30]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#ECEFEA] space-y-3">
          <PWAInstallButton />
          <div className="text-[11px] text-[#737B77] leading-relaxed">
            <div>{city} · Local browser storage</div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="no-print md:hidden sticky top-0 z-30 h-14 px-4 bg-white border-b border-[#E2E6E3] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <img
            src={logoSrc}
            alt={`${businessName} logo`}
            className="w-8 h-8 rounded object-contain shrink-0"
          />
          <span className="text-[15px] font-bold tracking-tight text-[#183C30] truncate whitespace-nowrap">
            {businessName}
          </span>
        </button>
        <PWAInstallButton compact />
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-0">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E6E3] grid grid-cols-4 h-16 px-1"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] rounded-md transition-colors cursor-pointer ${
                active ? 'text-[#183C30]' : 'text-[#666E6A] hover:text-[#222222]'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-[19px] h-[19px] shrink-0" />
              <span className={`text-[11px] whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
