import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 md:max-w-sm z-40 flex items-center gap-2.5 rounded-xl bg-[#9A4A06] text-white px-4 py-2.5 text-sm font-medium shadow-md"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Sin conexión — Mostrando datos guardados en caché.</span>
    </div>
  );
}
