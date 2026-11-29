import React, { useState } from 'react';
import { GameMode, SeasonType, WorldConfig } from '../types/game';
import { Dices, Globe, Play, ShieldAlert, Sparkles, X } from 'lucide-react';

interface CreateWorldModalProps {
  defaultSeed: number;
  onCreateWorld: (config: WorldConfig) => void;
  onClose: () => void;
}

const SEASONS: { id: SeasonType; label: string; desc: string }[] = [
  { id: 'spring', label: 'Semi', desc: 'Daun segar & sejuk' },
  { id: 'summer', label: 'Panas', desc: 'Cerah & rimbun' },
  { id: 'autumn', label: 'Gugur', desc: 'Daun keemasan' },
  { id: 'winter', label: 'Dingin', desc: 'Salju & es' },
];

export const CreateWorldModal: React.FC<CreateWorldModalProps> = ({
  defaultSeed,
  onCreateWorld,
  onClose,
}) => {
  const [name, setName] = useState('Dunia Baru');
  const [seedInput, setSeedInput] = useState(String(defaultSeed));
  const [gameMode, setGameMode] = useState<GameMode>('survival');
  const [initialSeason, setInitialSeason] = useState<SeasonType>('summer');
  const [cheatsEnabled, setCheatsEnabled] = useState(false);

  const randomizeSeed = () => {
    setSeedInput(String(Math.floor(100000 + Math.random() * 8999999)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSeed = parseInt(seedInput.trim(), 10);
    onCreateWorld({
      name: name.trim() || 'Dunia Baru',
      seed: Number.isFinite(parsedSeed) && parsedSeed !== 0 ? parsedSeed : defaultSeed,
      gameMode,
      cheatsEnabled,
      initialSeason,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-[#23272b] border-2 border-[#5a636d] shadow-2xl p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-stone-600 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide">
              Buat Dunia Baru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup buat dunia"
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nama Dunia */}
        <div className="space-y-1.5">
          <label htmlFor="world-name-input" className="block text-xs font-bold text-stone-300 uppercase tracking-wider">
            Nama Dunia
          </label>
          <input
            id="world-name-input"
            type="text"
            maxLength={28}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dunia Baru"
            className="w-full px-3 py-2 bg-[#121518] border border-stone-500 text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
          />
        </div>

        {/* Mode Game: Survival / Creative */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-stone-300 uppercase tracking-wider">Mode Permainan</div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-mode-option="survival"
              onClick={() => setGameMode('survival')}
              className={`p-3 text-left border-2 cursor-pointer transition-colors ${
                gameMode === 'survival'
                  ? 'bg-emerald-800/50 border-emerald-400 text-white'
                  : 'bg-[#171b1f] border-stone-600 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <div className="text-sm font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-emerald-400" />
                Survival
              </div>
              <div className="text-[11px] text-stone-300 mt-1 leading-snug">
                Kumpulkan sumber daya, craft 3×3, jaga HP, lapar & haus.
              </div>
            </button>

            <button
              type="button"
              data-mode-option="creative"
              onClick={() => setGameMode('creative')}
              className={`p-3 text-left border-2 cursor-pointer transition-colors ${
                gameMode === 'creative'
                  ? 'bg-sky-800/50 border-sky-400 text-white'
                  : 'bg-[#171b1f] border-stone-600 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <div className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-sky-300" />
                Creative
              </div>
              <div className="text-[11px] text-stone-300 mt-1 leading-snug">
                Lompat 2× untuk terbang, ambil item bebas, hancur blok instan.
              </div>
            </button>
          </div>
        </div>

        {/* Musim Awal */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-stone-300 uppercase tracking-wider">Musim Awal</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SEASONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setInitialSeason(s.id)}
                className={`p-2 text-left border cursor-pointer ${
                  initialSeason === s.id
                    ? 'bg-amber-700/45 border-amber-400 text-white'
                    : 'bg-[#171b1f] border-stone-600 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <div className="text-xs font-bold">{s.label}</div>
                <div className="text-[10px] text-stone-400">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Seed Dunia */}
        <div className="space-y-1.5">
          <label htmlFor="world-seed-input" className="block text-xs font-bold text-stone-300 uppercase tracking-wider">
            Seed Dunia
          </label>
          <div className="flex items-center gap-2">
            <input
              id="world-seed-input"
              type="text"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value.replace(/[^0-9-]/g, ''))}
              className="flex-1 px-3 py-2 bg-[#121518] border border-stone-500 text-sm font-mono-num text-emerald-300 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={randomizeSeed}
              title="Acak Seed"
              className="px-3 py-2 bg-stone-700 hover:bg-stone-600 border border-stone-500 text-stone-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Dices className="w-4 h-4 text-amber-300" />
              Acak
            </button>
          </div>
        </div>

        {/* Aktifkan Cheat */}
        <div className="flex items-center justify-between p-3 bg-[#171b1f] border border-stone-600">
          <div>
            <div className="text-sm font-bold text-white">Aktifkan Cheat</div>
            <div className="text-[11px] text-stone-400">
              Izinkan perintah diawali &ldquo;/&rdquo; (/gamemode, /tp, /locate, /give, /time, /season)
            </div>
          </div>
          <button
            type="button"
            data-cheats-toggle="true"
            onClick={() => setCheatsEnabled((v) => !v)}
            className={`px-3.5 py-1.5 text-xs font-mono-num font-bold border-2 cursor-pointer shrink-0 ${
              cheatsEnabled
                ? 'bg-emerald-600 border-emerald-300 text-white'
                : 'bg-stone-800 border-stone-600 text-stone-300'
            }`}
          >
            {cheatsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-600">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-bold bg-stone-700 hover:bg-stone-600 border border-stone-500 text-stone-100 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            data-create-world-submit="true"
            className="px-6 py-2.5 text-sm font-bold bg-[#3c8527] hover:bg-[#499e30] border-2 border-[#6cc349] border-b-4 border-b-[#245217] text-white flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Buat Dunia
          </button>
        </div>
      </form>
    </div>
  );
};
