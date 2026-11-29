import React, { useEffect, useState } from 'react';
import { GraphicsQuality } from '../types/game';
import { Globe, Palette, Play, Settings } from 'lucide-react';

interface TitleScreenProps {
  quality: GraphicsQuality;
  is32BitMode: boolean;
  onChangeQuality: (q: GraphicsQuality) => void;
  onOpenCreateWorld: () => void;
  onStartQuick: () => void;
  onOpenSkin: () => void;
  onOpenSettings: () => void;
}

const SPLASH_TEXTS = [
  'Sungai & Lautan Luas!',
  'Desa & Villager Unik!',
  'Mode Survival & Creative!',
  '4 Musim & Bioma Luas!',
  'Reruntuhan Misterius!',
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  quality,
  is32BitMode,
  onChangeQuality,
  onOpenCreateWorld,
  onStartQuick,
  onOpenSkin,
  onOpenSettings,
}) => {
  const [splashIdx] = useState(() => Math.floor(Math.random() * SPLASH_TEXTS.length));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (document.activeElement?.tagName === 'BUTTON' || document.activeElement?.tagName === 'INPUT') return;
        e.preventDefault();
        onStartQuick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartQuick]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 md:p-8 overflow-y-auto pointer-events-none"
      style={{
        background: 'linear-gradient(180deg, rgba(10,16,22,0.58) 0%, rgba(10,16,22,0.34) 48%, rgba(10,16,22,0.68) 100%)',
      }}
    >
      {/* Top Info Strip */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="text-[11px] sm:text-xs font-mono-num tracking-wider text-amber-200/90 hud-text-shadow">
          PIXEL CRAFT · VOXEL EDITION
        </div>
        {is32BitMode && (
          <div className="px-2 py-0.5 bg-[#141c22]/90 border border-amber-400/50 text-amber-300 text-[10px] sm:text-xs font-mono-num font-bold">
            32-BIT
          </div>
        )}
      </div>

      {/* Authentic Centered Minecraft-Inspired Title & Stacked Stone-Bevel Menu */}
      <div className="w-full max-w-[360px] sm:max-w-[420px] mx-auto my-auto flex flex-col items-center pointer-events-auto py-3">
        <div className="relative w-full flex flex-col items-center mb-4 sm:mb-5">
          <svg
            viewBox="0 0 420 104"
            className="w-full max-w-[360px] sm:max-w-[410px] h-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
            aria-label="PIXEL CRAFT"
          >
            <defs>
              <linearGradient id="mcStoneTitle" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f5f5f4" />
                <stop offset="52%" stopColor="#d6d3d1" />
                <stop offset="100%" stopColor="#78716c" />
              </linearGradient>
            </defs>
            <g transform="translate(8, 12)">
              <polygon points="32,4 60,18 32,32 4,18" fill="#5dbb43" stroke="#182218" strokeWidth="3" />
              <polygon points="4,18 32,32 32,68 4,54" fill="#825838" stroke="#182218" strokeWidth="3" />
              <polygon points="60,18 32,32 32,68 60,54" fill="#634027" stroke="#182218" strokeWidth="3" />
              <polygon points="4,18 32,32 32,42 4,28" fill="#469630" />
              <polygon points="60,18 32,32 32,42 60,28" fill="#3a7b25" />
            </g>
            <text
              x="82"
              y="62"
              fill="url(#mcStoneTitle)"
              stroke="#1f1b18"
              strokeWidth="8"
              paintOrder="stroke fill"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="800"
              fontSize="45"
              letterSpacing="2"
            >
              PIXEL CRAFT
            </text>
            <text
              x="85"
              y="86"
              fill="#a7f3d0"
              stroke="#12181c"
              strokeWidth="3"
              paintOrder="stroke fill"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="12"
              letterSpacing="3"
            >
              SURVIVAL &amp; CREATIVE WORLD
            </text>
          </svg>

          {/* Animated Yellow Minecraft Splash Text */}
          <div
            className="text-xs sm:text-sm font-display font-extrabold text-yellow-300 hud-text-shadow -mt-1 sm:-mt-2 self-end mr-2 sm:mr-4 animate-pulse"
            style={{ transform: 'rotate(-7deg)' }}
          >
            {SPLASH_TEXTS[splashIdx]}
          </div>
        </div>

        {/* Stacked Minecraft Stone-Bevel Buttons */}
        <div className="w-full space-y-2.5">
          <button
            type="button"
            data-create-world="true"
            onClick={onOpenCreateWorld}
            className="w-full py-3 px-4 bg-[#3c8527] hover:bg-[#499e30] active:translate-y-0.5 text-white font-display font-bold text-sm sm:text-base tracking-wide border-2 border-[#6cc349] border-b-4 border-b-[#245217] shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Globe className="w-4 h-4 shrink-0" />
            Buat Dunia Baru
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onStartQuick}
            className="w-full py-2.5 px-4 bg-[#5c6268] hover:bg-[#6e767d] active:translate-y-0.5 text-white font-display font-bold text-sm sm:text-base tracking-wide border-2 border-[#8c949c] border-b-4 border-b-[#32363a] shadow-md flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            Main Cepat (Survival)
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenSkin}
              className="py-2.5 px-3 bg-[#4b5157] hover:bg-[#5c636b] text-stone-100 font-bold text-xs sm:text-sm border-2 border-[#7b838c] border-b-4 border-b-[#292d31] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Palette className="w-4 h-4 text-amber-300 shrink-0" />
              Pilih Skin
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2.5 px-3 bg-[#4b5157] hover:bg-[#5c636b] text-stone-100 font-bold text-xs sm:text-sm border-2 border-[#7b838c] border-b-4 border-b-[#292d31] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Settings className="w-4 h-4 text-sky-300 shrink-0" />
              Pengaturan
            </button>
          </div>
        </div>

        {/* Compact Graphics Quality Bar */}
        <div className="mt-4 w-full flex flex-col items-center">
          <div className="text-[10px] uppercase tracking-wider text-stone-300 mb-1 font-bold hud-text-shadow">
            Kualitas Grafik
          </div>
          <div className="w-full grid grid-cols-3 bg-[#1c2024]/95 border border-stone-500 p-0.5 gap-0.5">
            {(
              [
                { id: 'low', label: 'LOW' },
                { id: 'medium', label: 'MEDIUM' },
                { id: 'ultra', label: 'ULTRA' },
              ] as { id: GraphicsQuality; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeQuality(opt.id)}
                className={`py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  quality === opt.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-stone-300 hover:bg-stone-700/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Responsive Control Hint Footer */}
      <div className="text-[10px] sm:text-xs text-stone-200/85 font-mono-num text-center hud-text-shadow shrink-0 leading-relaxed">
        WASD Gerak · Space Lompat (2× Terbang di Creative) · / Chat &amp; Command · E Inventory · V POV
      </div>
    </div>
  );
};
