import { GameMode, ItemId, SeasonType, WeatherType } from '../types/game';
import { ITEM_META } from './constants';

export type ParsedCommand =
  | { isCommand: false; raw: string }
  | { isCommand: true; kind: 'help' }
  | { isCommand: true; kind: 'gamemode'; mode: GameMode }
  | { isCommand: true; kind: 'time'; dayTime: number; label: string }
  | { isCommand: true; kind: 'weather'; weather: WeatherType }
  | { isCommand: true; kind: 'season'; season: SeasonType }
  | { isCommand: true; kind: 'give'; item: ItemId; count: number }
  | { isCommand: true; kind: 'tp'; x: number; y: number; z: number }
  | { isCommand: true; kind: 'locate'; target: 'village' | 'ruin' | 'ocean' | 'river' }
  | { isCommand: true; kind: 'heal' }
  | { isCommand: true; kind: 'clear' }
  | { isCommand: true; kind: 'error'; message: string };

const ITEM_ALIASES: Record<string, ItemId> = {
  planks: 'oak_planks',
  wood: 'oak_log',
  log: 'oak_log',
  sword: 'wooden_sword',
  pickaxe: 'iron_pickaxe',
  axe: 'wooden_axe',
  hoe: 'wooden_hoe',
  steak: 'steak',
  beef: 'raw_beef',
  water: 'water_bottle',
  berries: 'sweet_berry',
  seeds: 'wheat_seeds',
};

export function resolveCommandItem(rawName: string): ItemId | null {
  const norm = rawName.trim().toLowerCase().replace(/^minecraft:/, '').replace(/-/g, '_');
  if (norm in ITEM_META) return norm as ItemId;
  if (norm in ITEM_ALIASES) return ITEM_ALIASES[norm];
  return null;
}

export function parseSlashCommand(rawInput: string): ParsedCommand {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/')) {
    return { isCommand: false, raw: trimmed };
  }

  const parts = trimmed.slice(1).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { isCommand: true, kind: 'error', message: 'Perintah kosong. Ketik /help untuk daftar command.' };
  }

  const cmd = parts[0].toLowerCase();

  if (cmd === 'help' || cmd === '?') {
    return { isCommand: true, kind: 'help' };
  }

  if (cmd === 'gamemode' || cmd === 'gm') {
    const arg = (parts[1] || '').toLowerCase();
    if (arg === 'survival' || arg === 's' || arg === '0') {
      return { isCommand: true, kind: 'gamemode', mode: 'survival' };
    }
    if (arg === 'creative' || arg === 'c' || arg === '1') {
      return { isCommand: true, kind: 'gamemode', mode: 'creative' };
    }
    return { isCommand: true, kind: 'error', message: 'Gunakan: /gamemode <survival|creative>' };
  }

  if (cmd === 'time') {
    const sub = (parts[1] || '').toLowerCase();
    const val = (parts[2] || (sub !== 'set' ? sub : '')).toLowerCase();
    if (!val) {
      return { isCommand: true, kind: 'error', message: 'Gunakan: /time set <day|noon|sunset|night|midnight>' };
    }
    if (val === 'day' || val === 'morning') return { isCommand: true, kind: 'time', dayTime: 0.28, label: 'Pagi / Siang' };
    if (val === 'noon') return { isCommand: true, kind: 'time', dayTime: 0.5, label: 'Tengah Hari' };
    if (val === 'sunset' || val === 'dusk') return { isCommand: true, kind: 'time', dayTime: 0.74, label: 'Sore' };
    if (val === 'night') return { isCommand: true, kind: 'time', dayTime: 0.85, label: 'Malam' };
    if (val === 'midnight') return { isCommand: true, kind: 'time', dayTime: 0.0, label: 'Tengah Malam' };
    const n = Number(val);
    if (Number.isFinite(n)) {
      const normalized = n > 1 ? ((n % 24000) / 24000 + 0.25) % 1 : ((n % 1) + 1) % 1;
      return { isCommand: true, kind: 'time', dayTime: normalized, label: String(val) };
    }
    return { isCommand: true, kind: 'error', message: 'Waktu tidak valid: day, noon, sunset, night, midnight.' };
  }

  if (cmd === 'weather') {
    const w = (parts[1] || '').toLowerCase();
    if (w === 'clear' || w === 'sun') return { isCommand: true, kind: 'weather', weather: 'clear' };
    if (w === 'rain') return { isCommand: true, kind: 'weather', weather: 'rain' };
    if (w === 'storm' || w === 'thunder') return { isCommand: true, kind: 'weather', weather: 'storm' };
    return { isCommand: true, kind: 'error', message: 'Gunakan: /weather <clear|rain|storm>' };
  }

  if (cmd === 'season') {
    const s = (parts[1] || '').toLowerCase();
    if (s === 'spring' || s === 'summer' || s === 'autumn' || s === 'winter') {
      return { isCommand: true, kind: 'season', season: s };
    }
    return { isCommand: true, kind: 'error', message: 'Gunakan: /season <spring|summer|autumn|winter>' };
  }

  if (cmd === 'give') {
    const itemArg = parts[1];
    if (!itemArg) {
      return { isCommand: true, kind: 'error', message: 'Gunakan: /give <item> [jumlah]' };
    }
    const item = resolveCommandItem(itemArg);
    if (!item) {
      return { isCommand: true, kind: 'error', message: `Item "${itemArg}" tidak ditemukan.` };
    }
    const rawCount = parts[2] ? parseInt(parts[2], 10) : 1;
    const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(64, rawCount)) : 1;
    return { isCommand: true, kind: 'give', item, count };
  }

  if (cmd === 'tp' || cmd === 'teleport') {
    if (parts.length < 4) {
      return { isCommand: true, kind: 'error', message: 'Gunakan: /tp <x> <y> <z>' };
    }
    const x = Number(parts[1]);
    const y = Number(parts[2]);
    const z = Number(parts[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      return { isCommand: true, kind: 'error', message: 'Koordinat /tp harus berupa angka.' };
    }
    return { isCommand: true, kind: 'tp', x, y, z };
  }

  if (cmd === 'locate') {
    const target = (parts[1] || '').toLowerCase();
    if (target === 'village' || target === 'desa') {
      return { isCommand: true, kind: 'locate', target: 'village' };
    }
    if (target === 'ruin' || target === 'ruins' || target === 'reruntuhan') {
      return { isCommand: true, kind: 'locate', target: 'ruin' };
    }
    if (target === 'ocean' || target === 'sea' || target === 'laut') {
      return { isCommand: true, kind: 'locate', target: 'ocean' };
    }
    if (target === 'river' || target === 'sungai') {
      return { isCommand: true, kind: 'locate', target: 'river' };
    }
    return { isCommand: true, kind: 'error', message: 'Gunakan: /locate <village|ruin|river|ocean>' };
  }

  if (cmd === 'heal') {
    return { isCommand: true, kind: 'heal' };
  }

  if (cmd === 'clear') {
    return { isCommand: true, kind: 'clear' };
  }

  return {
    isCommand: true,
    kind: 'error',
    message: `Command "/${cmd}" tidak dikenal. Ketik /help.`,
  };
}

export function formatCommandHelp(): string[] {
  return [
    'Daftar Command (harus diawali "/"):',
    '/gamemode <survival|creative> - Ubah mode game',
    '/time set <day|noon|sunset|night> - Atur waktu',
    '/weather <clear|rain|storm> - Ubah cuaca',
    '/season <spring|summer|autumn|winter> - Ubah musim',
    '/locate <village|ruin|river|ocean> - Cari desa, reruntuhan, sungai, atau laut',
    '/tp <x> <y> <z> - Teleport ke koordinat',
    '/give <item> [jumlah] - Ambil item (contoh: /give diamond 16)',
    '/heal | /clear - Pulihkan status / bersihkan tas',
  ];
}
