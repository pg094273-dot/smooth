import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { inputManager } from '../game/input';
import { arcadeAudio } from '../game/audio';

interface TouchControlsProps {
  visible: boolean;
  hasHat: boolean;
  grooveReady: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  hasHat,
  grooveReady,
}) => {
  if (!visible) return null;

  const bindBtn = (
    key: 'up' | 'down' | 'left' | 'right' | 'attack' | 'hat' | 'lean' | 'dance'
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      arcadeAudio.unlock();
      inputManager.setTouchButton(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      inputManager.setTouchButton(key, false);
    },
    onPointerLeave: () => inputManager.setTouchButton(key, false),
    onPointerCancel: () => inputManager.setTouchButton(key, false),
  });

  return (
    <div
      className="mt-2 flex select-none items-center justify-between gap-3 px-2 pb-1 touch-none"
      aria-label="Controles táctiles arcade"
    >
      {/* Left Thumb Zone: Arcade D-Pad */}
      <div className="grid h-36 w-36 grid-cols-3 grid-rows-3 gap-1 rounded-2xl border border-slate-800 bg-slate-950/90 p-2 shadow-inner">
        <div />
        <button
          type="button"
          aria-label="Arriba"
          {...bindBtn('up')}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 active:scale-95 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />

        <button
          type="button"
          aria-label="Izquierda"
          {...bindBtn('left')}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 active:scale-95 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex items-center justify-center rounded-md bg-slate-900/90">
          <div className="h-3 w-3 rounded-full bg-slate-700" />
        </div>
        <button
          type="button"
          aria-label="Derecha"
          {...bindBtn('right')}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 active:scale-95 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div />
        <button
          type="button"
          aria-label="Abajo"
          {...bindBtn('down')}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 active:scale-95 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <div />
      </div>

      {/* Right Thumb Zone: 4 Tactile Arcade Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          {...bindBtn('attack')}
          className="flex h-14 w-20 flex-col items-center justify-center rounded-xl border-2 border-red-400/70 bg-red-600 text-white shadow-[0_4px_0_#7f1d1d] active:translate-y-1 active:shadow-none"
        >
          <span className="font-arcade text-lg leading-none tracking-wider">GOLPE</span>
          <span className="text-[10px] font-semibold opacity-80">Z / □</span>
        </button>

        <button
          type="button"
          {...bindBtn('hat')}
          className={`flex h-14 w-20 flex-col items-center justify-center rounded-xl border-2 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none ${
            hasHat
              ? 'border-slate-200 bg-slate-100 text-slate-950'
              : 'border-slate-700 bg-slate-800 text-slate-400'
          }`}
        >
          <span className="font-arcade text-lg leading-none tracking-wider">SOMBRERO</span>
          <span className="text-[10px] font-semibold opacity-75">X / ○</span>
        </button>

        <button
          type="button"
          {...bindBtn('lean')}
          className="flex h-14 w-20 flex-col items-center justify-center rounded-xl border-2 border-sky-400/70 bg-sky-600 text-white shadow-[0_4px_0_#0c4a6e] active:translate-y-1 active:shadow-none"
        >
          <span className="font-arcade text-lg leading-none tracking-wider">45° LEAN</span>
          <span className="text-[10px] font-semibold opacity-80">C / L1</span>
        </button>

        <button
          type="button"
          {...bindBtn('dance')}
          className={`flex h-14 w-20 flex-col items-center justify-center rounded-xl border-2 shadow-[0_4px_0_#854d0e] active:translate-y-1 active:shadow-none ${
            grooveReady
              ? 'border-yellow-200 bg-amber-400 text-slate-950'
              : 'border-amber-400/70 bg-amber-500 text-slate-950'
          }`}
        >
          <span className="font-arcade text-lg leading-none tracking-wider">
            {grooveReady ? 'SUPER' : 'BAILE'}
          </span>
          <span className="text-[10px] font-semibold opacity-80">SPC / △</span>
        </button>
      </div>
    </div>
  );
};
