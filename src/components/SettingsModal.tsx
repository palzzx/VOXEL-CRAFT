import React, { useState } from 'react';
import {
  GameMode,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  RenderDistance,
  SeasonType,
} from '../types/game';
import { Bug, Sliders, Smartphone, Volume2, X } from 'lucide-react';

interface SettingsModalProps {
  settings: GameSettings;
  hud?: HudSnapshot;
  isPlaying?: boolean;
  onChange: (next: GameSettings) => void;
  onChangeGameMode?: (mode: GameMode) => void;
  onToggleCheats?: (enabled: boolean) => void;
  onChangeSeason?: (season: SeasonType) => void;
  onOpenLayoutEditor: () => void;
  onToggleCrouch?: () => void;
  onToggleSit?: () => void;
  onSwapHands?: () => void;
  onClose: () => void;
}

const SEASON_LABELS: Record<SeasonType, string> = {
  spring: 'Semi',
  summer: 'Panas',
  autumn: 'Gugur',
  winter: 'Dingin',
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  hud,
  isPlaying,
  onChange,
  onChangeGameMode,
  onToggleCheats,
  onChangeSeason,
  onOpenLayoutEditor,
  onToggleCrouch,
  onToggleSit,
  onSwapHands,
  onClose,
}) => {
  const [showDebug, setShowDebug] = useState(false);
  const setQuality = (quality: GraphicsQuality) => {
    const rd: RenderDistance =
      quality === 'low'
        ? 4
        : quality === 'medium'
          ? (Math.max(4, settings.renderDistance) as RenderDistance)
          : settings.renderDistance;
    onChange({
      ...settings,
      quality,
      renderDistance: quality === 'low' ? 4 : rd,
      is32BitMode: quality === 'low' ? true : settings.autoDetected32Bit ? true : settings.is32BitMode,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl bg-[#161e24] border-2 border-stone-600 shadow-2xl p-5 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-stone-700 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-xl font-bold text-stone-100">Game Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* World Mode, Cheats & Season (when playing) */}
        {isPlaying && hud && (
          <div className="p-3 bg-[#12181d] border border-stone-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-stone-300">Mode Permainan</div>
                <div className="text-[11px] text-stone-400">
                  {hud.gameMode === 'creative'
                    ? 'Creative: Terbang 2× lompat & katalog bebas'
                    : 'Survival: Kelola HP, Lapar, Haus & Crafting'}
                </div>
              </div>
              {onChangeGameMode && (
                <div className="inline-flex border border-stone-600">
                  <button
                    type="button"
                    onClick={() => onChangeGameMode('survival')}
                    className={`px-3 py-1 text-xs font-bold cursor-pointer ${
                      hud.gameMode === 'survival' ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    Survival
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeGameMode('creative')}
                    className={`px-3 py-1 text-xs font-bold cursor-pointer ${
                      hud.gameMode === 'creative' ? 'bg-sky-600 text-white' : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    Creative
                  </button>
                </div>
              )}
            </div>

            {onToggleCheats && (
              <div className="flex items-center justify-between pt-2 border-t border-stone-700/70">
                <div>
                  <div className="text-xs font-semibold text-stone-300">Aktifkan Cheat (&ldquo;/&rdquo; Command)</div>
                  <div className="text-[11px] text-stone-400">Izinkan /tp, /locate, /give, /time, /season</div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCheats(!hud.cheatsEnabled)}
                  className={`px-3 py-1 text-xs font-mono-num font-bold border cursor-pointer ${
                    hud.cheatsEnabled
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-300'
                  }`}
                >
                  {hud.cheatsEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            )}

            {onChangeSeason && (
              <div className="pt-2 border-t border-stone-700/70">
                <div className="text-xs font-semibold text-stone-300 mb-1.5">Musim Dunia</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['spring', 'summer', 'autumn', 'winter'] as SeasonType[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onChangeSeason(s)}
                      className={`py-1.5 text-xs font-bold border cursor-pointer ${
                        hud.season === s
                          ? 'bg-amber-600 border-amber-400 text-white'
                          : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {SEASON_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Graphics Preset */}
        <div>
          <div className="text-xs font-semibold text-stone-300 mb-2">
            Graphics Quality (Vibrant Visuals)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'low', title: 'LOW (32-bit)', sub: '4 Chunks · Light Shaders' },
                { id: 'medium', title: 'MEDIUM', sub: 'Balanced Shadows & Fog' },
                { id: 'ultra', title: 'ULTRA', sub: 'Full God Rays & Caustics' },
              ] as { id: GraphicsQuality; title: string; sub: string }[]
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuality(q.id)}
                className={`p-2.5 text-left border cursor-pointer transition-colors ${
                  settings.quality === q.id
                    ? 'bg-emerald-700/40 border-emerald-400 text-white'
                    : 'bg-[#1c262e] border-stone-700 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <div className="text-xs font-bold">{q.title}</div>
                <div className="text-[10px] text-stone-400 mt-0.5">{q.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Render Distance */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-stone-300">Render Distance (16×16 Chunks)</span>
            <span className="text-xs font-mono-num text-emerald-300 font-bold">
              {settings.renderDistance} Chunks
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { val: 2, label: '2 Chunks', desc: 'Lightest' },
                { val: 4, label: '4 Chunks', desc: 'Standard' },
                { val: 8, label: '8 Chunks', desc: 'Far' },
                { val: 12, label: '12 Chunks', desc: 'ULTRA' },
              ] as { val: RenderDistance; label: string; desc: string }[]
            ).map((r) => (
              <button
                key={r.val}
                type="button"
                onClick={() => onChange({ ...settings, renderDistance: r.val })}
                className={`p-2 text-center border cursor-pointer ${
                  settings.renderDistance === r.val
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#1c262e] border-stone-700 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <div className="text-xs font-bold">{r.label}</div>
                <div className="text-[10px] opacity-80">{r.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 32-bit ARM Optimization Mode */}
        <div className="flex items-center justify-between p-3 bg-[#12181d] border border-stone-700">
          <div>
            <div className="text-sm font-semibold text-stone-100">
              32-Bit Android Mode (armeabi-v7a)
            </div>
            <div className="text-xs text-stone-400">
              Caps pixel ratio & streams chunks smoothly for 32-bit RAM budgets
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...settings, is32BitMode: !settings.is32BitMode })}
            className={`px-3.5 py-1.5 text-xs font-mono-num font-bold border cursor-pointer ${
              settings.is32BitMode
                ? 'bg-amber-600 border-amber-400 text-white'
                : 'bg-stone-800 border-stone-600 text-stone-300'
            }`}
          >
            {settings.is32BitMode ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Audio Volume */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-sky-300" />
              Master Volume
            </span>
            <span className="text-xs font-mono-num text-stone-300">
              {settings.muted ? 'Muted' : `${Math.round(settings.volume * 100)}%`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) =>
                onChange({ ...settings, volume: parseFloat(e.target.value), muted: false })
              }
              aria-label="Master Volume"
              className="flex-1 accent-emerald-500 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChange({ ...settings, muted: !settings.muted })}
              className="px-3 py-1 text-xs font-semibold bg-stone-800 border border-stone-600 text-stone-200 cursor-pointer"
            >
              {settings.muted ? 'Unmute' : 'Mute'}
            </button>
          </div>
        </div>

        {/* Mobile Touch Controls & Layout Customizer */}
        <div className="p-3 bg-[#12181d] border border-stone-700 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="text-sm font-semibold text-stone-100">On-Screen Touch Controls</div>
                <div className="text-xs text-stone-400">
                  Virtual joystick & mobile buttons with custom layout profiles
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChange({ ...settings, showTouchControls: !settings.showTouchControls })
              }
              className={`px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                settings.showTouchControls
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-stone-800 border-stone-600 text-stone-300'
              }`}
            >
              {settings.showTouchControls ? 'Shown' : 'Hidden'}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenLayoutEditor}
            className="w-full py-2 text-xs font-bold bg-[#1f2c36] hover:bg-[#2a3b47] text-amber-200 border border-amber-500/50 cursor-pointer"
          >
            Customize Touch Button Positions, Size, Opacity & Profiles
          </button>
        </div>

        {/* Relocated Gameplay Actions */}
        {isPlaying && (
          <div className="p-3 bg-[#12181d] border border-stone-700 space-y-2">
            <div className="text-xs font-semibold text-stone-300">Player Posture & Quick Actions</div>
            <div className="grid grid-cols-3 gap-2">
              {onToggleCrouch && (
                <button
                  type="button"
                  onClick={onToggleCrouch}
                  className={`py-2 text-xs font-bold border cursor-pointer ${
                    hud?.crouching
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  Crouch: {hud?.crouching ? 'ON' : 'OFF'}
                </button>
              )}
              {onToggleSit && (
                <button
                  type="button"
                  onClick={onToggleSit}
                  className={`py-2 text-xs font-bold border cursor-pointer ${
                    hud?.sitting
                      ? 'bg-amber-600 border-amber-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-200 hover:bg-stone-700'
                  }`}
                >
                  Sit: {hud?.sitting ? 'ON' : 'OFF'}
                </button>
              )}
              {onSwapHands && (
                <button
                  type="button"
                  onClick={onSwapHands}
                  className="py-2 text-xs font-bold bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 cursor-pointer"
                >
                  Swap Hands (F)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Debug Menu */}
        <div className="p-3 bg-[#12181d] border border-stone-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bug className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-semibold text-stone-100">Debug Menu</span>
            </div>
            <button
              type="button"
              onClick={() => setShowDebug((v) => !v)}
              className="px-3 py-1 text-xs font-bold bg-stone-800 hover:bg-stone-700 border border-stone-600 text-sky-300 cursor-pointer"
            >
              {showDebug ? 'Hide Debug' : 'Open Debug'}
            </button>
          </div>

          {showDebug && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-700 text-xs font-mono-num text-stone-300">
              <div>
                Coords:{' '}
                <span className="text-emerald-300 font-bold">
                  {hud ? `${hud.coords.x}, ${hud.coords.y}, ${hud.coords.z}` : '0, 22, 0'}
                </span>
              </div>
              <div>
                FPS: <span className="text-emerald-300 font-bold">{hud?.fps ?? 60}</span>
              </div>
              <div>
                Biome: <span className="text-amber-300 font-bold capitalize">{hud?.biome ?? 'plains'}</span>
              </div>
              <div>
                Musim: <span className="text-amber-300 font-bold">{hud ? SEASON_LABELS[hud.season] : 'Panas'}</span>
              </div>
              <div>
                Chunks: <span className="text-sky-300 font-bold">{hud?.loadedChunks ?? 0}</span>
              </div>
              <div>
                Seed: <span className="text-sky-300 font-bold">{hud?.seed ?? 0}</span>
              </div>
              <div>
                Weather: <span className="text-sky-300 font-bold capitalize">{hud?.weather ?? 'clear'}</span>
              </div>
              <div>
                Mode: <span className="text-emerald-300 font-bold capitalize">{hud?.gameMode ?? 'survival'}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-stone-700">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
