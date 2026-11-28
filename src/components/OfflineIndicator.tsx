import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-950/90 px-3 py-2 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-sm">
      <WifiOff className="h-4 w-4 text-amber-400" />
      <span>Modo Offline · Caché PWA activa</span>
    </div>
  );
};
