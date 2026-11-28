import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="inline-flex items-center gap-2 rounded border border-amber-400/50 bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-4 w-4" />
        Instalar App
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/60 hover:text-amber-300 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="h-4 w-4 text-amber-400" />
        {isIOS ? 'Instalar en iPhone' : 'Instalar PWA'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0E1320] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="font-arcade text-2xl tracking-wide text-amber-400">
                  INSTALAR EN IPHONE (PWA)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Juega a pantalla completa sin barras de Safari y sin conexión.
                </p>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <Share className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <span>
                  1. Abre este juego en <strong>Safari</strong> y toca el botón <strong>Compartir</strong> en la barra inferior.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <PlusSquare className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <span>
                  2. Desliza y pulsa <strong>Añadir a pantalla de inicio</strong> (<em>Add to Home Screen</em>).
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <span>
                  3. Inicia <strong>SmoothBeat</strong> desde tu pantalla de inicio. Conecta un mando PS4/PS5/Xbox por Bluetooth si deseas jugar con gamepad.
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
