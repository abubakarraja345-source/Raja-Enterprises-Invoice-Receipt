import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js';

export default function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="no-print fixed bottom-20 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-[#E5C99A] bg-[#FFF8EB] px-3 py-2 text-xs font-medium text-[#7A4A0B] shadow-sm"
      role="status"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — working from saved local data.</span>
    </div>
  );
}
