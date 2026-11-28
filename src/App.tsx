import React, { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArcadeMarqueeArt } from './components/ArcadeMarqueeArt';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TouchControls } from './components/TouchControls';
import { arcadeAudio } from './game/audio';
import { SmoothCriminalEngine } from './game/engine';
import { GamepadStatus, inputManager } from './game/input';
import { LEVELS } from './game/levels';
import { CANVAS_HEIGHT, CANVAS_WIDTH, renderGameScene } from './game/renderer';
import { GameHUDState } from './game/types';

const FINALE_ART_URL = `${import.meta.env.BASE_URL}src/assets/images/finale_showdown_art_1795882618309.jpg`;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SmoothCriminalEngine | null>(null);

  const [hud, setHud] = useState<GameHUDState | null>(null);
  const [muted, setMuted] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [showTouchPad, setShowTouchPad] = useState(false);
  const [showControlsModal, setShowControlsModal] = useState(false);
  const [titleView, setTitleView] = useState<'main' | 'stages'>('main');
  const [gamepadStatus, setGamepadStatus] = useState<GamepadStatus>({
    connected: false,
    name: '',
  });
  const [finaleImgFailed, setFinaleImgFailed] = useState(false);

  // Detect touch device for automatic virtual arcade controls
  useEffect(() => {
    const isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    setShowTouchPad(isTouch);
  }, []);

  // Subscribe to Bluetooth Gamepad connection events
  useEffect(() => {
    return inputManager.subscribeGamepad((status) => {
      setGamepadStatus(status);
    });
  }, []);

  // Initialize Game Engine & 60fps requestAnimationFrame Loop
  useEffect(() => {
    const engine = new SmoothCriminalEngine((nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const input = inputManager.poll();
      engine.update(dt, input);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderGameScene(ctx, engine.getRenderPayload());
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      arcadeAudio.stopMusic();
    };
  }, []);

  const handleToggleMute = () => {
    arcadeAudio.unlock();
    const next = !muted;
    setMuted(next);
    arcadeAudio.setMuted(next);
  };

  const handleStartGame = (levelIdx = 0) => {
    arcadeAudio.unlock();
    engineRef.current?.startNewGame(levelIdx);
  };

  const screen = hud?.screen ?? 'TITLE_MENU';

  return (
    <div className="flex min-h-screen flex-col bg-[#080B14] text-slate-100">
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="flex items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0B101C] px-4 py-3 md:px-6">
        <button
          type="button"
          onClick={() => engineRef.current?.returnToTitle()}
          className="font-arcade text-2xl tracking-wider text-amber-400 transition hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          SMOOTH CRIMINAL ARCADE
        </button>

        <nav className="hidden items-center gap-5 text-xs font-medium text-slate-300 md:flex">
          <button
            type="button"
            onClick={() => setCrtEnabled((v) => !v)}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5 text-amber-400" />
            {crtEnabled ? 'CRT Activo' : 'CRT Apagado'}
          </button>

          <button
            type="button"
            onClick={() => setShowTouchPad((v) => !v)}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5 text-amber-400" />
            {showTouchPad ? 'Ocultar Táctil' : 'Controles Táctiles'}
          </button>

          <button
            type="button"
            onClick={() => setShowControlsModal(true)}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gamepad2 className="h-3.5 w-3.5 text-amber-400" />
            {gamepadStatus.connected ? 'Mando BT Conectado' : 'Mandos Bluetooth'}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-amber-400" />
            )}
            {muted ? 'Sin Sonido' : 'Audio Arcade'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Activar audio' : 'Silenciar audio'}
            className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 md:hidden cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
          </button>
          <button
            type="button"
            onClick={() => setShowControlsModal(true)}
            aria-label="Controles y Mando Bluetooth"
            className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-200 md:hidden cursor-pointer"
          >
            <Gamepad2 className={`h-4 w-4 ${gamepadStatus.connected ? 'text-emerald-400' : 'text-amber-400'}`} />
          </button>
          <PWAInstallButton />
        </div>
      </header>

      {/* Main Arcade Cabinet Frame */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-3 py-3 md:px-6 md:py-5">
        <div className="overflow-hidden rounded-2xl border-4 border-slate-800 bg-[#0D121F] shadow-2xl">
          {/* Classic Coin-Op Arcade HUD Bar */}
          <div className="grid grid-cols-2 gap-2 border-b border-slate-800 bg-[#090D18] px-3 py-2.5 sm:grid-cols-4 md:px-5">
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                1P PUNTUACIÓN
              </div>
              <div className="font-mono-tabular text-sm font-bold text-amber-400 md:text-base">
                {String(hud?.score ?? 0).padStart(7, '0')}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                RÉCORD ARCADE
              </div>
              <div className="font-mono-tabular text-sm font-bold text-slate-100 md:text-base">
                {String(hud?.hiScore ?? 0).padStart(7, '0')}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                NIVEL {hud ? hud.levelIndex + 1 : 1}/8 · {hud?.levelSetting ?? 'URBANO'}
              </div>
              <div className="truncate text-sm font-bold text-slate-100 md:text-base">
                {hud?.levelTitle ?? "Club 30's Cabaret"}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  VIDAS · SOMBRERO
                </div>
                <div className="font-mono-tabular truncate text-[11px] font-bold text-slate-100">
                  {'★'.repeat(Math.max(0, hud?.lives ?? 3))} ·{' '}
                  {hud?.hasHat ? 'Listo' : 'Vuelo'}
                </div>
              </div>

              {(screen === 'PLAYING' || screen === 'PAUSED') && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label="Pausar juego"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700 cursor-pointer"
                >
                  {screen === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>

          {/* Player & Boss Health / Dance Groove Strip (visible during gameplay) */}
          {screen !== 'TITLE_MENU' && screen !== 'VICTORY' && hud && (
            <div className="grid grid-cols-1 gap-3 border-b border-slate-800/80 bg-[#0B101C] px-3 py-2 md:grid-cols-12 md:px-5">
              {/* Player HP & Groove */}
              <div className="flex flex-col gap-1.5 md:col-span-5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-slate-200 whitespace-nowrap">SMOOTH HERO · HP</span>
                  <span className="font-mono-tabular text-[10px] text-slate-300 whitespace-nowrap">
                    {hud.hp}/{hud.maxHp} · RITMO {hud.groove}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 h-2.5 overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-150"
                      style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2.5 overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-150"
                      style={{ width: `${hud.groove}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Wave or Boss / Dual Boss Health */}
              <div className="flex flex-col justify-center md:col-span-7">
                {!hud.bossActive ? (
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>OLEADA ACTUAL: {hud.wave} / {hud.totalWaves}</span>
                    <span className="text-amber-300">Derrota a zombies y gánsteres para retar al jefe</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-red-400">
                        JEFE: {hud.bossName} ({hud.bossTitle})
                        {hud.bossShielded ? ' · ESCUDO ACTIVO' : ' · VULNERABLE'}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-300 whitespace-nowrap">
                        {hud.bossHp}/{hud.bossMaxHp}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded bg-slate-800">
                      <div
                        className="h-full bg-red-600 transition-all duration-150"
                        style={{ width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
                      />
                    </div>

                    {hud.secondBossName && (
                      <>
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-purple-400">
                            SEGUNDO JEFE: {hud.secondBossName}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-slate-300 whitespace-nowrap">
                            {hud.secondBossHp}/{hud.secondBossMaxHp}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded bg-slate-800">
                          <div
                            className="h-full bg-purple-500 transition-all duration-150"
                            style={{
                              width: `${Math.max(
                                0,
                                (hud.secondBossHp / Math.max(1, hud.secondBossMaxHp)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </>
                    )}

                    <div className="text-[11px] text-amber-300">
                      Baile único ({hud.mechanicName}): {hud.mechanicHint}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Arcade Screen Viewport (16:9 CRT Monitor) */}
          <div className="relative aspect-video w-full overflow-hidden bg-[#06080F]">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="h-full w-full object-contain"
            />

            {/* Optional CRT Scanlines & Glass Vignette */}
            {crtEnabled && (
              <div className="crt-scanlines crt-vignette pointer-events-none absolute inset-0 z-10" />
            )}

            {/* TITLE MENU OVERLAY */}
            {screen === 'TITLE_MENU' && (
              <div className="absolute inset-0 z-20 flex flex-col justify-between bg-[#080B14]/92 p-4 md:p-7 overflow-y-auto">
                {titleView === 'main' ? (
                  <div className="grid h-full items-stretch gap-5 lg:grid-cols-12">
                    <div className="relative min-h-[180px] overflow-hidden rounded-xl border border-slate-800 lg:col-span-6">
                      <ArcadeMarqueeArt />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-4">
                        <div className="text-xs font-medium text-amber-300">
                          8 Niveles · Zombies y Gánsteres · Combate con Sombrero
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                      <div>
                        <div className="text-xs font-semibold tracking-wider text-amber-400">
                          EDICIÓN ARCADE CLÁSICA · 1990
                        </div>
                        <h1 className="font-arcade mt-1 text-4xl leading-none tracking-tight text-white md:text-6xl">
                          SMOOTH CRIMINAL
                        </h1>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                          Abre paso a golpe limpio y lanzando tu sombrero fedora por 8 escenarios urbanos y clásicos. Cada jefe exige su propia mecánica de baile hasta el duelo musical final contra El Toro Infernal y El Asesino Sombrío.
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span>Sombrero Boomerang</span>
                          <span aria-hidden="true">·</span>
                          <span>Inclinación 45°</span>
                          <span aria-hidden="true">·</span>
                          <span>Moonwalk</span>
                          <span aria-hidden="true">·</span>
                          <span>Mando Bluetooth</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => handleStartGame(0)}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 font-arcade text-2xl tracking-wider text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] cursor-pointer"
                        >
                          <Play className="h-5 w-5 fill-current" />
                          INICIAR HISTORIA (NIVEL 1)
                        </button>

                        <button
                          type="button"
                          onClick={() => setTitleView('stages')}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-amber-400/60 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Elegir Nivel (1–8)
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-between gap-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <h2 className="font-arcade text-2xl tracking-wide text-amber-400 md:text-3xl">
                          SELECCIÓN DE ESCENARIO (8 NIVELES)
                        </h2>
                        <p className="text-xs text-slate-400">
                          Salta directo a cualquier nivel urbano o clásico y prueba la mecánica de baile de su jefe.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTitleView('main')}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                      >
                        Volver
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {LEVELS.map((lvl, idx) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => handleStartGame(idx)}
                          className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-amber-400/70 hover:bg-slate-800/90 cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-400">
                              <span>NIVEL {lvl.id}</span>
                              <span>{lvl.settingType}</span>
                            </div>
                            <div className="font-arcade mt-0.5 text-xl text-white">
                              {lvl.title}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              Jefe: {lvl.boss.name}
                              {lvl.boss.secondBossName ? ` & ${lvl.boss.secondBossName}` : ''}
                            </div>
                          </div>
                          <div className="mt-2 border-t border-slate-800 pt-1.5 text-[11px] font-medium text-sky-300">
                            {lvl.boss.mechanicName}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STAGE INTRO BANNER */}
            {screen === 'STAGE_INTRO' && hud && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 p-6 text-center">
                <div className="text-xs font-semibold tracking-widest text-amber-400">
                  ESCENARIO {hud.levelIndex + 1} DE 8 · {hud.levelSetting}
                </div>
                <h2 className="font-arcade mt-1 text-5xl tracking-wide text-white md:text-6xl">
                  {hud.levelTitle}
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Jefe: {hud.bossName} — Mecánica: {hud.mechanicName}
                </p>
              </div>
            )}

            {/* BOSS CUTSCENE WARNING */}
            {screen === 'BOSS_CUTSCENE' && hud && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 p-6 text-center">
                <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-red-400">
                  <ShieldAlert className="h-4 w-4" />
                  ¡JEFE DETECTADO!
                </div>
                <h2 className="font-arcade mt-1 text-4xl text-white md:text-6xl">
                  {hud.bossName}
                  {hud.secondBossName ? ` & ${hud.secondBossName}` : ''}
                </h2>
                <p className="mt-2 max-w-xl text-sm text-amber-300">
                  {hud.mechanicName}: {hud.mechanicHint}
                </p>
              </div>
            )}

            {/* PAUSED OVERLAY */}
            {screen === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/80 p-6 text-center backdrop-blur-xs">
                <h2 className="font-arcade text-5xl text-amber-400">PAUSA</h2>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    Continuar
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Menú Principal
                  </button>
                </div>
              </div>
            )}

            {/* STAGE CLEAR OVERLAY */}
            {screen === 'STAGE_CLEAR' && hud && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/85 p-6 text-center">
                <div className="text-xs font-semibold tracking-widest text-emerald-400">
                  NIVEL {hud.levelIndex + 1} COMPLETADO
                </div>
                <h2 className="font-arcade text-5xl text-white">
                  ¡JEFE DERROTADO!
                </h2>
                <p className="font-mono-tabular text-xs text-amber-300">
                  Puntuación acumulada: {hud.score.toLocaleString('es-ES')} pts
                </p>
                <button
                  type="button"
                  onClick={() => engineRef.current?.advanceFromStageClear()}
                  className="rounded-lg bg-amber-500 px-6 py-3 font-arcade text-2xl tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  SIGUIENTE ESCENARIO
                </button>
              </div>
            )}

            {/* GAME OVER OVERLAY */}
            {screen === 'GAME_OVER' && hud && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/88 p-6 text-center">
                <h2 className="font-arcade text-6xl text-red-500">FIN DEL JUEGO</h2>
                <p className="font-mono-tabular text-xs text-slate-300">
                  Puntuación final: {hud.score.toLocaleString('es-ES')} pts · Nivel {hud.levelIndex + 1}/8
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleStartGame(hud.levelIndex)}
                    className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reintentar Nivel {hud.levelIndex + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToTitle()}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Menú Principal
                  </button>
                </div>
              </div>
            )}

            {/* VICTORY CINEMATIC EPILOGUE */}
            {screen === 'VICTORY' && hud && (
              <div className="absolute inset-0 z-20 grid items-center gap-4 bg-[#070A12]/95 p-4 md:grid-cols-12 md:p-6 overflow-y-auto">
                <div className="relative aspect-video overflow-hidden rounded-xl border border-amber-500/40 md:col-span-6">
                  {!finaleImgFailed ? (
                    <img
                      src={FINALE_ART_URL}
                      alt="Duelo final musical contra El Toro Infernal y El Asesino Sombrío"
                      referrerPolicy="no-referrer"
                      onError={() => setFinaleImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ArcadeMarqueeArt />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3">
                    <div className="text-xs font-semibold text-amber-300">
                      Catedral del Eclipse · Victoria Musical
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-3 md:col-span-6">
                  <div className="text-xs font-semibold tracking-widest text-amber-400">
                    HISTORIA COMPLETADA · LOS 8 NIVELES SUPERADOS
                  </div>
                  <h2 className="font-arcade text-4xl leading-none text-white md:text-5xl">
                    ¡EL RITMO VENCIÓ A LA OSCURIDAD!
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Con la inclinación antigravedad, el lanzamiento del sombrero fedora y el clímax musical final, El Toro Infernal y El Asesino Sombrío han caído derrotados.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 border-y border-slate-800 py-2.5 font-mono-tabular text-[11px]">
                    <span className="text-slate-300">
                      Puntuación: <strong className="text-amber-400">{hud.score.toLocaleString('es-ES')}</strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-300">
                      Clímax: <strong className="text-emerald-400">{hud.finaleBeatsHit}/3</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleStartGame(0)}
                      className="rounded-lg bg-amber-500 px-5 py-2.5 font-arcade text-xl tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      JUGAR DE NUEVO
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      Menú Principal
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Ergonomic iPhone / Mobile Virtual Arcade Pad */}
        <TouchControls
          visible={showTouchPad && (screen === 'PLAYING' || screen === 'FINALE_CINEMATIC')}
          hasHat={hud?.hasHat ?? true}
          grooveReady={(hud?.groove ?? 0) >= 100}
        />

        {/* Quiet bottom controls reference line */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>Mover: Flechas / WASD</span>
            <span aria-hidden="true">·</span>
            <span>Golpe: Z</span>
            <span aria-hidden="true">·</span>
            <span>Sombrero: X</span>
            <span aria-hidden="true">·</span>
            <span>45° Lean / Moonwalk: C</span>
            <span aria-hidden="true">·</span>
            <span>Baile / Super: Espacio</span>
          </div>
          <div className="text-slate-300">
            {gamepadStatus.connected
              ? `Mando Bluetooth: ${gamepadStatus.name}`
              : 'Mando Bluetooth compatible (PS4 / PS5 / Xbox / Backbone)'}
          </div>
        </div>
      </main>

      {/* Controls & Bluetooth Gamepad Guide Modal */}
      {showControlsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="controls-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0E1320] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="controls-modal-title" className="font-arcade text-2xl text-amber-400">
                  CONTROLES Y MANDO BLUETOOTH
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {gamepadStatus.connected
                    ? `Conectado: ${gamepadStatus.name}`
                    : 'Empareja tu mando en iOS Ajustes → Bluetooth y pulsa un botón.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowControlsModal(false)}
                aria-label="Cerrar controles"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-300">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Acción</th>
                    <th className="px-3 py-2 font-semibold">Teclado</th>
                    <th className="px-3 py-2 font-semibold">Mando Bluetooth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  <tr>
                    <td className="px-3 py-2 font-medium">Moverse / Thriller</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">Flechas / WASD</td>
                    <td className="px-3 py-2">Stick Izq / Cruceta</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">Combo Golpe / Patada</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">Z o J</td>
                    <td className="px-3 py-2">Cuadrado / X</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">Lanzar Sombrero</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">X o K</td>
                    <td className="px-3 py-2">Círculo / B</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">45° Lean / Moonwalk</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">C o L</td>
                    <td className="px-3 py-2">L1 / R1 / Cruz (A)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">Giro / Pose / Super</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">Espacio / U</td>
                    <td className="px-3 py-2">Triángulo / Y</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">Pausa</td>
                    <td className="px-3 py-2 font-mono-tabular text-[10px]">Enter / Esc</td>
                    <td className="px-3 py-2">Options / Start</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowTouchPad((v) => !v)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {showTouchPad ? 'Ocultar botones táctiles' : 'Mostrar botones táctiles'}
              </button>
              <button
                type="button"
                onClick={() => setShowControlsModal(false)}
                className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
