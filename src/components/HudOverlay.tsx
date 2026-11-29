import React, { useEffect, useRef, useState } from 'react';
import { BiomeType, ChatMessage, HudSnapshot, SeasonType } from '../types/game';
import { ITEM_META } from '../game/constants';
import { getItemIconUrl } from '../game/textures';
import {
  ArrowLeftRight,
  Backpack,
  CloudRain,
  Droplets,
  Eye,
  Heart,
  MessageSquare,
  Moon,
  Palette,
  Send,
  Settings,
  Sun,
  Utensils,
  X,
  Zap,
} from 'lucide-react';

interface HudOverlayProps {
  hud: HudSnapshot;
  chatOpen: boolean;
  chatMessages: ChatMessage[];
  onToggleChat: (open: boolean) => void;
  onSendChatCommand: (text: string) => void;
  onSelectHotbar: (idx: number) => void;
  onOffhandAction: () => void;
  onTogglePov: () => void;
  onOpenCraft: () => void;
  onOpenSkin: () => void;
  onOpenSettings: () => void;
}

const BIOME_LABELS: Record<BiomeType, string> = {
  plains: 'Padang',
  forest: 'Hutan',
  taiga: 'Taiga',
  desert: 'Gurun',
  savanna: 'Sabana',
  mountains: 'Pegunungan',
  swamp: 'Rawa',
  tundra: 'Tundra',
  river: 'Sungai',
  ocean: 'Lautan',
};

const SEASON_LABELS: Record<SeasonType, string> = {
  spring: 'Semi',
  summer: 'Panas',
  autumn: 'Gugur',
  winter: 'Dingin',
};

const QUICK_COMMANDS = [
  '/help',
  '/locate village',
  '/locate river',
  '/locate ocean',
  '/gamemode creative',
  '/time set day',
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  chatOpen,
  chatMessages,
  onToggleChat,
  onSendChatCommand,
  onSelectHotbar,
  onOffhandAction,
  onTogglePov,
  onOpenCraft,
  onOpenSkin,
  onOpenSettings,
}) => {
  const { vitals } = hud;
  const isNight = hud.dayTime < 0.23 || hud.dayTime > 0.77;
  const activeMain = hud.inventory[hud.hotbarIndex];
  const activeMainName = activeMain?.item ? ITEM_META[activeMain.item].name : 'Empty';

  const [chatInput, setChatInput] = useState('');
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => chatInputRef.current?.focus(), 20);
    }
  }, [chatOpen]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatOpen]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) {
      onToggleChat(false);
      return;
    }
    onSendChatCommand(trimmed);
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-3.5">
      {/* Top Row: Compact Left HUD + Aligned Round Top-Right Action Buttons (NO backdrop-blur) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left HUD */}
        <div
          className="border border-white/25 rounded-lg px-2 py-1.5 sm:px-2.5 sm:py-2 shadow-lg w-auto max-w-[162px] sm:max-w-[260px]"
          style={{ backgroundColor: 'rgba(10, 14, 18, 0.72)' }}
        >
          <div className="text-[10px] sm:text-[11px] font-semibold text-white leading-tight flex items-center gap-1.5">
            {hud.weather !== 'clear' ? (
              <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : isNight ? (
              <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span className="truncate">
              Day {hud.dayCount} - {isNight ? 'Malam' : 'Siang'}
            </span>
          </div>

          <div className="text-[10px] sm:text-[11px] font-mono-num text-emerald-300 leading-tight mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>FPS {hud.fps}</span>
            <span className="text-stone-400">·</span>
            <span className="text-amber-200 truncate">
              {BIOME_LABELS[hud.biome]} · {SEASON_LABELS[hud.season]}
            </span>
          </div>

          {hud.gameMode === 'creative' && (
            <div
              data-testid="creative-mode-badge"
              className="mt-1 text-[9px] sm:text-[10px] font-bold text-sky-300 leading-none"
            >
              Kreatif{hud.isFlying ? ' · Terbang' : ''}
            </div>
          )}

          {/* Single-row Vitals in Survival mode */}
          {hud.gameMode === 'survival' && (
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mt-1.5">
              <CompactVital
                icon={<Heart className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-400 fill-rose-400 shrink-0" />}
                value={vitals.hp}
                max={vitals.maxHp}
                barColor="bg-rose-500"
                label="HP"
              />
              <CompactVital
                icon={<Utensils className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-400 shrink-0" />}
                value={vitals.hunger}
                max={vitals.maxHunger}
                barColor="bg-amber-400"
                label="Lapar"
              />
              <CompactVital
                icon={<Droplets className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-400 shrink-0" />}
                value={vitals.thirst}
                max={vitals.maxThirst}
                barColor="bg-sky-400"
                label="Haus"
              />
              <CompactVital
                icon={<Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400 shrink-0" />}
                value={vitals.stamina}
                max={vitals.maxStamina}
                barColor="bg-emerald-400"
                label="Stamina"
              />
            </div>
          )}
        </div>

        {/* Top-Right Controls: Equal-sized round buttons fitting cleanly on portrait & landscape */}
        <div className="flex items-center gap-1.5 sm:gap-[10px] pointer-events-auto shrink-0 flex-wrap justify-end">
          <HudRoundButton
            label="Chat"
            onClick={() => onToggleChat(!chatOpen)}
            title="Chat & Command (/)"
          >
            <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-300" />
          </HudRoundButton>

          <HudRoundButton
            label={`POV ${hud.pov === 'first' ? '1P' : '3P'}`}
            onClick={onTogglePov}
            title="Switch POV (V)"
          >
            <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300" />
            <span className="sr-only">{hud.pov === 'first' ? '1P' : '3P'}</span>
          </HudRoundButton>

          <HudRoundButton
            label="Craft"
            onClick={onOpenCraft}
            title="Inventory & Craft (E)"
          >
            <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
          </HudRoundButton>

          <HudRoundButton
            label="Skin"
            onClick={onOpenSkin}
            title="Edit Skin"
          >
            <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300" />
          </HudRoundButton>

          <HudRoundButton
            label="Offhand"
            onClick={onOffhandAction}
            title={`Offhand: ${hud.offhand.item ? ITEM_META[hud.offhand.item].name : 'Empty'} (F to Swap)`}
          >
            {hud.offhand.item ? (
              <img
                src={getItemIconUrl(hud.offhand.item)}
                alt={ITEM_META[hud.offhand.item].name}
                className="w-4 h-4 sm:w-5 sm:h-5 pixelated"
              />
            ) : (
              <ArrowLeftRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-200" />
            )}
          </HudRoundButton>

          <HudRoundButton
            label="Settings"
            onClick={onOpenSettings}
            title="Settings & Debug (Esc)"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-100" />
          </HudRoundButton>
        </div>
      </div>

      {/* Center: Clean thin '+' crosshair ONLY (no block text, no black box) */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
        <div className="relative w-4 h-4 flex items-center justify-center">
          <div className="w-3.5 h-[1.5px] bg-white/90 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
          <div className="w-[1.5px] h-3.5 bg-white/90 absolute drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" />
        </div>
      </div>

      {/* Chat & '/' Command Console Drawer */}
      {chatOpen && (
        <div
          data-testid="chat-console"
          className="fixed left-2 right-2 sm:left-4 sm:right-auto bottom-24 sm:bottom-24 z-30 w-auto sm:w-[440px] border border-stone-500 shadow-2xl pointer-events-auto flex flex-col"
          style={{ backgroundColor: 'rgba(12, 16, 20, 0.92)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-stone-700 text-xs">
            <span className="font-bold text-amber-300">
              Chat &amp; Command (&ldquo;/&rdquo;) · Cheat: {hud.cheatsEnabled ? 'ON' : 'OFF'}
            </span>
            <button
              type="button"
              onClick={() => onToggleChat(false)}
              aria-label="Tutup Chat"
              className="p-0.5 text-stone-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={chatScrollRef}
            className="max-h-40 overflow-y-auto px-3 py-2 space-y-1 text-xs font-mono-num"
          >
            {chatMessages.length === 0 ? (
              <div className="text-stone-400">
                Ketik pesan atau command diawali <span className="text-emerald-300">/</span> (contoh: /help)
              </div>
            ) : (
              chatMessages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.kind === 'error'
                      ? 'text-rose-300'
                      : m.kind === 'system'
                        ? 'text-emerald-300'
                        : 'text-stone-100'
                  }
                >
                  <span className="text-stone-400">[{m.sender}]</span> {m.text}
                </div>
              ))
            )}
          </div>

          {/* Quick Slash Chips */}
          <div className="px-2.5 py-1.5 border-t border-stone-700/80 flex flex-wrap gap-1">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => {
                  setChatInput(cmd);
                  chatInputRef.current?.focus();
                }}
                className="px-1.5 py-0.5 text-[10px] font-mono-num bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-600 cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} className="flex items-center border-t border-stone-600">
            <input
              ref={chatInputRef}
              type="text"
              data-testid="chat-command-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ketik chat atau /command..."
              className="flex-1 bg-transparent px-3 py-2 text-xs font-mono-num text-white focus:outline-none"
            />
            <button
              type="submit"
              data-testid="chat-command-submit"
              aria-label="Kirim"
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer flex items-center gap-1 text-xs font-bold"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Bottom-Center: Selected Block/Item Name + Equal-Sized 9-Slot Hotbar (NO backdrop-blur) */}
      <div className="flex flex-col items-center gap-1 pb-0.5">
        <div
          className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white hud-text-shadow"
          style={{ backgroundColor: 'rgba(10, 14, 18, 0.65)' }}
        >
          {activeMainName}
          {hud.offhand.item ? ` · L: ${ITEM_META[hud.offhand.item].name}` : ''}
        </div>

        <div
          className="flex items-center justify-center gap-1 border border-white/25 rounded-lg p-1 shadow-xl pointer-events-auto max-w-[calc(100vw-12px)]"
          style={{ backgroundColor: 'rgba(10, 14, 18, 0.72)' }}
        >
          {hud.inventory.slice(0, 9).map((slot, idx) => {
            const selected = idx === hud.hotbarIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectHotbar(idx)}
                aria-label={`Hotbar slot ${idx + 1}${slot.item ? `: ${ITEM_META[slot.item].name}` : ''}`}
                className={`relative w-[34px] h-[34px] sm:w-10 sm:h-10 md:w-11 md:h-11 rounded flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                  selected
                    ? 'bg-emerald-500/45 border-2 border-emerald-300'
                    : 'bg-black/45 border border-white/20 hover:bg-white/15'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-mono-num text-white/65 leading-none">
                  {idx + 1}
                </span>
                {slot.item && (
                  <>
                    <img
                      src={getItemIconUrl(slot.item)}
                      alt={ITEM_META[slot.item].name}
                      className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 pixelated"
                    />
                    {slot.count > 1 && (
                      <span className="absolute bottom-0 right-1 text-[9px] sm:text-[10px] font-mono-num font-bold text-white hud-text-shadow leading-tight">
                        {slot.count}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const CompactVital: React.FC<{
  icon: React.ReactNode;
  value: number;
  max: number;
  barColor: string;
  label: string;
}> = ({ icon, value, max, barColor, label }) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-0" title={label}>
      <div className="flex items-center justify-center gap-0.5 sm:gap-1">
        {icon}
        <span data-testid={`vital-${label.toLowerCase()}`} className="text-[9px] sm:text-[10px] font-mono-num font-bold text-white leading-none">
          {Math.round(value)}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden border border-white/15">
        <div className={`h-full ${barColor} transition-all duration-150`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const HudRoundButton: React.FC<{
  label: string;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, title, onClick, children }) => (
  <button
    type="button"
    tabIndex={-1}
    aria-label={label}
    title={title}
    onClick={(e) => {
      e.currentTarget.blur();
      onClick();
    }}
    style={{ backgroundColor: 'rgba(10, 14, 18, 0.68)' }}
    className="w-[28px] h-[28px] sm:w-9 sm:h-9 rounded-full hover:bg-black/80 border border-white/30 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
  >
    {children}
  </button>
);
