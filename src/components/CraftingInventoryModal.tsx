import React, { useMemo, useState } from 'react';
import {
  ArmorSlotKey,
  CampfireState,
  ChestState,
  EquippedArmor,
  FurnaceState,
  GameMode,
  InventorySlot,
  ItemId,
  SkinConfig,
} from '../types/game';
import { ITEM_META } from '../game/constants';
import { CRAFTING_RECIPES, findSmeltingRecipe, matchCraftingGrid } from '../game/recipes';
import { getItemIconUrl } from '../game/textures';
import { CharacterPreview3D } from './CharacterPreview3D';
import { BookOpen, Flame, Palette, Search, Shield, Sparkles, Trash2, User, X } from 'lucide-react';

export type StationMode =
  | { kind: 'inventory' }
  | { kind: 'crafting_table'; key: string }
  | { kind: 'furnace'; key: string }
  | { kind: 'campfire'; key: string }
  | { kind: 'chest'; key: string };

interface CraftingInventoryModalProps {
  mode: StationMode;
  gameMode: GameMode;
  inventory: InventorySlot[];
  offhand: InventorySlot;
  hotbarIndex: number;
  armor: EquippedArmor;
  skin: SkinConfig;
  playerName: string;
  furnace?: FurnaceState;
  campfire?: CampfireState;
  chest?: ChestState;
  onUpdateInventory: (inv: InventorySlot[], offhand: InventorySlot) => void;
  onUpdateArmor: (armor: EquippedArmor) => void;
  onUpdatePlayerName: (name: string) => void;
  onOpenSkinEditor: () => void;
  onUpdateFurnace?: (f: FurnaceState) => void;
  onUpdateCampfire?: (c: CampfireState) => void;
  onUpdateChest?: (c: ChestState) => void;
  onClose: () => void;
}

const ARMOR_SLOTS_ORDER: { key: ArmorSlotKey; label: string; short: string; hint: string }[] = [
  { key: 'helmet', label: 'Helmet', short: 'H', hint: 'Helm' },
  { key: 'chestplate', label: 'Chestplate', short: 'C', hint: 'Chest' },
  { key: 'leggings', label: 'Leggings', short: 'L', hint: 'Legs' },
  { key: 'boots', label: 'Boots', short: 'B', hint: 'Boots' },
];

type CreativeFilter = 'all' | 'blocks' | 'nature' | 'tools' | 'food' | 'armor';

const CREATIVE_TABS: { id: CreativeFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'blocks', label: 'Blok' },
  { id: 'nature', label: 'Alam' },
  { id: 'tools', label: 'Alat' },
  { id: 'food', label: 'Makanan' },
  { id: 'armor', label: 'Armor' },
];

export const CraftingInventoryModal: React.FC<CraftingInventoryModalProps> = ({
  mode,
  gameMode,
  inventory,
  offhand,
  hotbarIndex,
  armor,
  skin,
  playerName,
  furnace,
  campfire,
  chest,
  onUpdateInventory,
  onUpdateArmor,
  onUpdatePlayerName,
  onOpenSkinEditor,
  onUpdateFurnace,
  onUpdateCampfire,
  onUpdateChest,
  onClose,
}) => {
  const isTable = mode.kind === 'crafting_table';
  const isInventory = mode.kind === 'inventory';
  const isCreativeInv = isInventory && gameMode === 'creative';
  const gridSize = isTable ? 3 : 2;
  const [craftGrid, setCraftGrid] = useState<InventorySlot[]>(
    () => Array.from({ length: gridSize * gridSize }, () => ({ item: null, count: 0 }))
  );
  const [cursor, setCursor] = useState<InventorySlot>({ item: null, count: 0 });
  const [showRecipes, setShowRecipes] = useState(isTable);
  const [armorNotice, setArmorNotice] = useState<string | null>(null);
  const [invTab, setInvTab] = useState<'creative' | 'craft'>(isCreativeInv ? 'creative' : 'craft');
  const [creativeCategory, setCreativeCategory] = useState<CreativeFilter>('all');
  const [creativeSearch, setCreativeSearch] = useState('');

  const allCatalogItems = useMemo(() => {
    const q = creativeSearch.trim().toLowerCase();
    return Object.values(ITEM_META).filter((meta) => {
      if (creativeCategory !== 'all' && meta.creativeCategory !== creativeCategory) return false;
      if (q && !meta.name.toLowerCase().includes(q) && !meta.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [creativeCategory, creativeSearch]);

  const matchedRecipe = useMemo(() => {
    const matrix: (ItemId | null)[][] = [];
    for (let r = 0; r < gridSize; r++) {
      const row: (ItemId | null)[] = [];
      for (let c = 0; c < gridSize; c++) {
        row.push(craftGrid[r * gridSize + c].item);
      }
      matrix.push(row);
    }
    return matchCraftingGrid(matrix, isTable);
  }, [craftGrid, gridSize, isTable]);

  const flushWorkItemsToInventory = () => {
    const nextInv = inventory.map((s) => ({ ...s }));
    const returnItem = (slot: InventorySlot) => {
      if (!slot.item || slot.count <= 0) return;
      for (let i = 0; i < nextInv.length; i++) {
        if (nextInv[i].item === slot.item && nextInv[i].count < ITEM_META[slot.item].maxStack) {
          const add = Math.min(slot.count, ITEM_META[slot.item].maxStack - nextInv[i].count);
          nextInv[i].count += add;
          slot.count -= add;
        }
      }
      for (let i = 0; i < nextInv.length && slot.count > 0; i++) {
        if (!nextInv[i].item) {
          nextInv[i] = { item: slot.item, count: slot.count };
          slot.count = 0;
        }
      }
    };
    craftGrid.forEach((g) => returnItem({ ...g }));
    if (cursor.item) returnItem({ ...cursor });
    setCraftGrid(Array.from({ length: gridSize * gridSize }, () => ({ item: null, count: 0 })));
    setCursor({ item: null, count: 0 });
    onUpdateInventory(nextInv, offhand);
  };

  const handleClose = () => {
    flushWorkItemsToInventory();
    onClose();
  };

  const handleCreativePick = (itemId: ItemId, directToHotbar: boolean) => {
    const max = ITEM_META[itemId].maxStack;
    if (directToHotbar) {
      const next = inventory.map((s) => ({ ...s }));
      const targetIdx = next.findIndex((s, i) => i < 9 && !s.item);
      if (targetIdx >= 0) {
        next[targetIdx] = { item: itemId, count: max };
      } else {
        next[hotbarIndex] = { item: itemId, count: max };
      }
      onUpdateInventory(next, offhand);
      return;
    }
    setCursor({ item: itemId, count: max });
  };

  const handleArmorSlotClick = (slotKey: ArmorSlotKey) => {
    setArmorNotice(null);
    const current = armor[slotKey];
    if (!cursor.item) {
      if (!current.item) return;
      setCursor({ ...current });
      onUpdateArmor({
        ...armor,
        [slotKey]: { item: null, count: 0 },
      });
      return;
    }

    const meta = ITEM_META[cursor.item];
    if (meta?.armorSlot !== slotKey) {
      setArmorNotice(`Only ${slotKey} armor fits here!`);
      return;
    }

    const nextArmor: EquippedArmor = {
      ...armor,
      [slotKey]: { item: cursor.item, count: 1 },
    };
    onUpdateArmor(nextArmor);
    if (current.item) {
      setCursor({ ...current });
    } else if (cursor.count > 1) {
      setCursor({ item: cursor.item, count: cursor.count - 1 });
    } else {
      setCursor({ item: null, count: 0 });
    }
  };

  const interactSlot = (
    slot: InventorySlot,
    setter: (next: InventorySlot) => void,
    rightClick: boolean
  ) => {
    setArmorNotice(null);
    if (!cursor.item) {
      if (!slot.item) return;
      if (rightClick && slot.count > 1) {
        const take = Math.ceil(slot.count / 2);
        setCursor({ item: slot.item, count: take });
        setter({ item: slot.item, count: slot.count - take });
      } else {
        setCursor({ ...slot });
        setter({ item: null, count: 0 });
      }
      return;
    }

    if (!slot.item) {
      if (rightClick) {
        setter({ item: cursor.item, count: 1 });
        if (cursor.count - 1 <= 0) setCursor({ item: null, count: 0 });
        else setCursor({ item: cursor.item, count: cursor.count - 1 });
      } else {
        setter({ ...cursor });
        setCursor({ item: null, count: 0 });
      }
    } else if (slot.item === cursor.item) {
      const max = ITEM_META[slot.item].maxStack;
      const move = rightClick ? 1 : Math.min(cursor.count, max - slot.count);
      if (move > 0 && slot.count + move <= max) {
        setter({ item: slot.item, count: slot.count + move });
        if (cursor.count - move <= 0) setCursor({ item: null, count: 0 });
        else setCursor({ item: cursor.item, count: cursor.count - move });
      }
    } else {
      const prev = { ...slot };
      setter({ ...cursor });
      setCursor(prev);
    }
  };

  const craftOutputClick = () => {
    if (!matchedRecipe) return;
    const outItem = matchedRecipe.output.item;
    const outCount = matchedRecipe.output.count;
    const max = ITEM_META[outItem].maxStack;

    if (cursor.item && (cursor.item !== outItem || cursor.count + outCount > max)) {
      return;
    }

    const nextGrid = craftGrid.map((s) => {
      if (!s.item) return s;
      const rem = s.count - 1;
      return rem <= 0 ? { item: null, count: 0 } : { item: s.item, count: rem };
    });
    setCraftGrid(nextGrid);
    setCursor({
      item: outItem,
      count: (cursor.item ? cursor.count : 0) + outCount,
    });
  };

  const totalDefense = ARMOR_SLOTS_ORDER.reduce((sum, s) => {
    const it = armor[s.key].item;
    return sum + (it ? ITEM_META[it]?.armorDefense ?? 0 : 0);
  }, 0);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 md:p-5"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w-full max-w-6xl bg-[#1a2228] border-2 border-stone-500 shadow-2xl flex flex-col lg:flex-row max-h-[94vh] overflow-y-auto lg:overflow-hidden">
        {/* Left Sidebar in Inventory Mode */}
        {isInventory && (
          <div className="lg:w-[320px] shrink-0 bg-[#12191f] border-b lg:border-b-0 lg:border-r border-stone-700 p-2.5 lg:p-3 flex flex-col justify-between gap-2 lg:overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-700/80 pb-1">
              <span className="font-display text-xs font-bold text-amber-300 tracking-wide uppercase">
                Character &amp; Armor
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                <Shield className="w-3.5 h-3.5" />
                Def {totalDefense}
              </span>
            </div>

            <div className="flex items-stretch gap-2.5 h-[196px] lg:h-auto lg:flex-1 lg:min-h-[240px]">
              <div
                className="flex flex-col justify-between gap-1.5 shrink-0"
                aria-label="Armor equipment slots"
              >
                {ARMOR_SLOTS_ORDER.map((a) => {
                  const slot = armor[a.key];
                  return (
                    <button
                      key={a.key}
                      type="button"
                      data-armor-slot={a.key}
                      onClick={() => handleArmorSlotClick(a.key)}
                      title={
                        slot.item
                          ? `${a.label}: ${ITEM_META[slot.item].name} (click to unequip/swap)`
                          : `${a.label} slot (empty)`
                      }
                      aria-label={
                        slot.item
                          ? `${a.label} slot: ${ITEM_META[slot.item].name}`
                          : `${a.label} slot empty`
                      }
                      className="relative w-11 h-11 lg:w-12 lg:h-12 bg-[#202a33] hover:bg-[#2c3a46] border border-stone-500 flex flex-col items-center justify-center cursor-pointer"
                    >
                      {slot.item ? (
                        <img
                          src={getItemIconUrl(slot.item)}
                          alt={ITEM_META[slot.item].name}
                          className="w-8 h-8 pixelated pointer-events-none"
                        />
                      ) : (
                        <>
                          <span className="text-xs font-bold text-stone-500 leading-none">
                            {a.short}
                          </span>
                          <span className="text-[9px] text-stone-500 mt-0.5 leading-none">
                            {a.hint}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              <CharacterPreview3D
                skin={skin}
                armor={armor}
                heldItem={inventory[hotbarIndex]?.item ?? null}
                offhandItem={offhand.item}
                className="flex-1 min-w-0"
              />
            </div>

            {armorNotice && (
              <div className="text-[11px] font-semibold text-amber-300 bg-amber-950/50 border border-amber-700/60 px-2 py-1">
                {armorNotice}
              </div>
            )}

            <div className="pt-1 border-t border-stone-700/80 space-y-2">
              <div className="flex items-center gap-1.5 bg-[#0f151a] border border-stone-600 px-2 py-1">
                <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <input
                  type="text"
                  value={playerName}
                  maxLength={18}
                  aria-label="Player Name"
                  placeholder="Player Name"
                  onChange={(e) => onUpdatePlayerName(e.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-stone-100 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  flushWorkItemsToInventory();
                  onOpenSkinEditor();
                }}
                className="w-full py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                Edit Skin
              </button>
            </div>
          </div>
        )}

        {/* Recipe Book Sidebar */}
        {(isInventory || isTable) && showRecipes && invTab === 'craft' && (
          <div className="lg:w-60 shrink-0 bg-[#12181d] border-b lg:border-b-0 lg:border-r border-stone-700 p-3 overflow-y-auto max-h-48 lg:max-h-none">
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-stone-700">
              <span className="font-display text-sm font-bold text-amber-300 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                Recipe Book
              </span>
              <span className="text-[10px] text-stone-400">Guide Only</span>
            </div>
            <div className="space-y-2">
              {CRAFTING_RECIPES.filter((r) => isTable || !r.requiresTable).map((r) => (
                <div key={r.id} className="p-2 bg-[#1a2228] border border-stone-700/80">
                  <div className="flex items-center gap-2 mb-1">
                    <img
                      src={getItemIconUrl(r.output.item)}
                      alt={r.name}
                      className="w-5 h-5 pixelated"
                    />
                    <span className="text-xs font-semibold text-stone-100">{r.name}</span>
                  </div>
                  <div className="text-[10px] text-stone-400 mb-1.5">{r.hint}</div>
                  <div
                    className="inline-grid gap-0.5 bg-[#0e1418] p-1 border border-stone-700"
                    style={{ gridTemplateColumns: `repeat(${r.pattern[0].length}, 18px)` }}
                  >
                    {r.pattern.flat().map((cell, i) => (
                      <div
                        key={i}
                        className="w-[18px] h-[18px] bg-[#1e272e] border border-stone-700/60 flex items-center justify-center"
                      >
                        {cell && (
                          <img
                            src={getItemIconUrl(cell)}
                            alt={ITEM_META[cell].name}
                            title={ITEM_META[cell].name}
                            className="w-3.5 h-3.5 pixelated"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main Panel */}
        <div className="flex-1 min-w-0 p-3 md:p-4 lg:overflow-y-auto flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700 pb-2">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="font-display text-base md:text-lg font-bold text-stone-100">
                {mode.kind === 'crafting_table'
                  ? 'Crafting Table (3×3)'
                  : mode.kind === 'furnace'
                    ? 'Stone Furnace'
                    : mode.kind === 'campfire'
                      ? 'Campfire Grill (4 Slots)'
                      : mode.kind === 'chest'
                        ? 'Wooden Chest'
                        : isCreativeInv
                          ? 'Inventory Creative'
                          : 'Inventory & Crafting (2×2)'}
              </h2>

              {isCreativeInv && (
                <div className="inline-flex border border-stone-600">
                  <button
                    type="button"
                    data-testid="tab-creative-catalog"
                    onClick={() => setInvTab('creative')}
                    className={`px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      invTab === 'creative' ? 'bg-sky-600 text-white' : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Katalog Creative
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvTab('craft')}
                    className={`px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      invTab === 'craft' ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    Crafting &amp; Tas
                  </button>
                </div>
              )}

              {(isInventory || isTable) && invTab === 'craft' && (
                <button
                  type="button"
                  onClick={() => setShowRecipes((v) => !v)}
                  className="px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-600 cursor-pointer"
                >
                  {showRecipes ? 'Hide Recipes' : 'Recipe Book'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close inventory"
              className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cursor Item Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#12181d] px-3 py-1.5 border border-stone-700">
            <span className="text-stone-400">
              {invTab === 'creative'
                ? 'Klik item untuk langsung ambil ke Hotbar · Klik kanan untuk pegang di kursor'
                : 'Left-Click: Move stack · Right-Click: Split / Place 1 item'}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                {cursor.item ? (
                  <>
                    <img src={getItemIconUrl(cursor.item)} alt="" className="w-4 h-4 pixelated" />
                    Holding: {ITEM_META[cursor.item].name} ×{cursor.count}
                  </>
                ) : (
                  'Hand: Empty'
                )}
              </span>
              {cursor.item && isCreativeInv && (
                <button
                  type="button"
                  onClick={() => setCursor({ item: null, count: 0 })}
                  title="Buang item kursor"
                  className="p-1 text-rose-300 hover:bg-rose-900/40 border border-rose-700/60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* CREATIVE ITEM CATALOG */}
          {isCreativeInv && invTab === 'creative' && (
            <div
              data-testid="creative-catalog-panel"
              className="bg-[#141b20] border border-stone-700 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {CREATIVE_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCreativeCategory(t.id)}
                      className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                        creativeCategory === t.id
                          ? 'bg-sky-600 border-sky-300 text-white'
                          : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 bg-[#0e1418] border border-stone-600 px-2 py-1">
                  <Search className="w-3.5 h-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={creativeSearch}
                    onChange={(e) => setCreativeSearch(e.target.value)}
                    placeholder="Cari item..."
                    aria-label="Cari item creative"
                    className="bg-transparent text-xs text-white focus:outline-none w-28 sm:w-40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-11 gap-1.5 max-h-56 overflow-y-auto p-1 bg-[#0f151a] border border-stone-700/80">
                {allCatalogItems.map((meta) => (
                  <button
                    key={meta.id}
                    type="button"
                    data-creative-item={meta.id}
                    title={`${meta.name} (Klik: taruh di Hotbar · Klik kanan: pegang)`}
                    aria-label={`Ambil ${meta.name}`}
                    onClick={() => handleCreativePick(meta.id, true)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleCreativePick(meta.id, false);
                    }}
                    className="relative w-10 h-10 bg-[#202a33] hover:bg-[#2f4252] border border-stone-600 hover:border-sky-400 flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={getItemIconUrl(meta.id)}
                      alt={meta.name}
                      className="w-7 h-7 pixelated pointer-events-none"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Crafting Work Area */}
          {(isInventory || isTable) && invTab === 'craft' && (
            <div className="flex flex-wrap items-center justify-center gap-5 bg-[#141b20] border border-stone-700/80 p-3">
              <div>
                <div className="text-[11px] text-stone-400 mb-1.5 font-semibold">
                  Crafting Grid ({gridSize}×{gridSize})
                </div>
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${gridSize}, 48px)` }}
                >
                  {craftGrid.map((slot, idx) => (
                    <SlotCell
                      key={idx}
                      slot={slot}
                      label={`Crafting slot ${idx + 1}`}
                      onClick={(right) => {
                        const next = [...craftGrid];
                        interactSlot(
                          slot,
                          (updated) => {
                            next[idx] = updated;
                            setCraftGrid(next);
                          },
                          right
                        );
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="text-2xl text-stone-400 font-bold">→</div>

              <div>
                <div className="text-[11px] text-stone-400 mb-1.5 font-semibold">Result</div>
                <button
                  type="button"
                  onClick={craftOutputClick}
                  disabled={!matchedRecipe}
                  aria-label={
                    matchedRecipe
                      ? `Craft ${matchedRecipe.name}`
                      : 'No matching crafting pattern'
                  }
                  className={`relative w-14 h-14 border-2 flex items-center justify-center ${
                    matchedRecipe
                      ? 'bg-emerald-900/50 border-emerald-400 hover:bg-emerald-800/60 cursor-pointer'
                      : 'bg-[#1a2228] border-stone-700 cursor-not-allowed'
                  }`}
                >
                  {matchedRecipe && (
                    <>
                      <img
                        src={getItemIconUrl(matchedRecipe.output.item)}
                        alt={matchedRecipe.name}
                        className="w-9 h-9 pixelated"
                      />
                      {matchedRecipe.output.count > 1 && (
                        <span className="absolute bottom-0.5 right-1 text-xs font-mono-num font-bold text-white hud-text-shadow">
                          {matchedRecipe.output.count}
                        </span>
                      )}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Furnace UI */}
          {mode.kind === 'furnace' && furnace && onUpdateFurnace && (
            <div className="flex items-center justify-center gap-6 py-4 bg-[#141b20] border border-stone-700 p-4">
              <div className="flex flex-col items-center gap-2">
                <div className="text-[11px] text-stone-300">Ore / Raw Food</div>
                <SlotCell
                  slot={furnace.input}
                  label="Furnace input"
                  onClick={(right) =>
                    interactSlot(
                      furnace.input,
                      (updated) => onUpdateFurnace({ ...furnace, input: updated }),
                      right
                    )
                  }
                />
                <div className="flex items-center gap-1 text-xs text-orange-400">
                  <Flame className="w-4 h-4" />
                  <span>{furnace.burnProgress > 0 ? 'Burning' : 'No Fuel'}</span>
                </div>
                <div className="text-[11px] text-stone-300">Fuel (Coal/Wood)</div>
                <SlotCell
                  slot={furnace.fuel}
                  label="Furnace fuel"
                  onClick={(right) =>
                    interactSlot(
                      furnace.fuel,
                      (updated) => onUpdateFurnace({ ...furnace, fuel: updated }),
                      right
                    )
                  }
                />
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className="w-28 h-3 bg-stone-900 border border-stone-700 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 transition-all"
                    style={{ width: `${Math.round(furnace.smeltProgress * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-mono-num text-stone-300">
                  {Math.round(furnace.smeltProgress * 100)}%
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <div className="text-[11px] text-stone-300">Smelted Output</div>
                <SlotCell
                  slot={furnace.output}
                  label="Furnace output"
                  onClick={(right) =>
                    interactSlot(
                      furnace.output,
                      (updated) => onUpdateFurnace({ ...furnace, output: updated }),
                      right
                    )
                  }
                />
              </div>
            </div>
          )}

          {/* Campfire 4-slot grill UI */}
          {mode.kind === 'campfire' && campfire && onUpdateCampfire && (
            <div className="bg-[#141b20] border border-stone-700 p-4">
              <div className="text-xs text-amber-200 mb-3">
                Place up to 4 raw foods (Raw Beef, Pork, Chicken, Mutton, Potato) to cook simultaneously:
              </div>
              <div className="grid grid-cols-4 gap-3 max-w-sm mx-auto">
                {campfire.slots.map((s, idx) => {
                  const displaySlot: InventorySlot = s.done
                    ? { item: s.done, count: 1 }
                    : s.input
                      ? { item: s.input, count: 1 }
                      : { item: null, count: 0 };
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1">
                      <SlotCell
                        slot={displaySlot}
                        label={`Campfire slot ${idx + 1}`}
                        onClick={() => {
                          const next = { ...campfire, slots: campfire.slots.map((x) => ({ ...x })) };
                          if (s.done && !cursor.item) {
                            setCursor({ item: s.done, count: 1 });
                            next.slots[idx] = { input: null, progress: 0, done: null };
                            onUpdateCampfire(next);
                          } else if (!s.input && !s.done && cursor.item && findSmeltingRecipe(cursor.item)) {
                            next.slots[idx] = { input: cursor.item, progress: 0, done: null };
                            if (cursor.count - 1 <= 0) setCursor({ item: null, count: 0 });
                            else setCursor({ item: cursor.item, count: cursor.count - 1 });
                            onUpdateCampfire(next);
                          }
                        }}
                      />
                      <div className="w-12 h-1.5 bg-stone-900 border border-stone-700">
                        <div
                          className={`h-full ${s.done ? 'bg-emerald-400' : 'bg-orange-400'}`}
                          style={{ width: `${s.done ? 100 : Math.round(s.progress * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chest 27-slot storage UI */}
          {mode.kind === 'chest' && chest && onUpdateChest && (
            <div className="bg-[#141b20] border border-stone-700 p-3">
              <div className="text-xs text-stone-300 mb-2">Chest Storage (27 Slots)</div>
              <div className="grid grid-cols-9 gap-1">
                {chest.slots.map((slot, idx) => (
                  <SlotCell
                    key={idx}
                    slot={slot}
                    label={`Chest slot ${idx + 1}`}
                    onClick={(right) => {
                      const next = chest.slots.map((x) => ({ ...x }));
                      interactSlot(
                        slot,
                        (updated) => {
                          next[idx] = updated;
                          onUpdateChest({ ...chest, slots: next });
                        },
                        right
                      );
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Player Inventory (27 Bag + 9 Hotbar + Offhand) */}
          <div className="space-y-3">
            {invTab === 'craft' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-300">Backpack (27 Slots)</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-amber-300 font-semibold">Offhand (Left Hand):</span>
                    <SlotCell
                      slot={offhand}
                      label="Offhand slot"
                      onClick={(right) =>
                        interactSlot(offhand, (updated) => onUpdateInventory(inventory, updated), right)
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-9 gap-1">
                  {inventory.slice(9, 36).map((slot, i) => {
                    const idx = i + 9;
                    return (
                      <SlotCell
                        key={idx}
                        slot={slot}
                        label={`Inventory slot ${idx}`}
                        onClick={(right) => {
                          const next = inventory.map((s) => ({ ...s }));
                          interactSlot(
                            slot,
                            (updated) => {
                              next[idx] = updated;
                              onUpdateInventory(next, offhand);
                            },
                            right
                          );
                        }}
                      />
                    );
                  })}
                </div>
              </>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-stone-300">Hotbar (1–9)</span>
              {invTab === 'creative' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-amber-300 font-semibold">Offhand:</span>
                  <SlotCell
                    slot={offhand}
                    label="Offhand slot"
                    onClick={(right) =>
                      interactSlot(offhand, (updated) => onUpdateInventory(inventory, updated), right)
                    }
                  />
                </div>
              )}
            </div>
            <div className="grid grid-cols-9 gap-1">
              {inventory.slice(0, 9).map((slot, idx) => (
                <SlotCell
                  key={idx}
                  slot={slot}
                  label={`Hotbar slot ${idx + 1}`}
                  onClick={(right) => {
                    const next = inventory.map((s) => ({ ...s }));
                    interactSlot(
                      slot,
                      (updated) => {
                        next[idx] = updated;
                        onUpdateInventory(next, offhand);
                      },
                      right
                    );
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SlotCell: React.FC<{
  slot: InventorySlot;
  label: string;
  onClick: (rightClick: boolean) => void;
}> = ({ slot, label, onClick }) => (
  <button
    type="button"
    aria-label={slot.item ? `${label}: ${ITEM_META[slot.item].name} x${slot.count}` : label}
    title={slot.item ? `${ITEM_META[slot.item].name} (${slot.count})` : 'Empty slot'}
    onClick={() => onClick(false)}
    onContextMenu={(e) => {
      e.preventDefault();
      onClick(true);
    }}
    className="relative w-9 h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 bg-[#232d35] hover:bg-[#2f3c46] border border-stone-600 flex items-center justify-center cursor-pointer"
  >
    {slot.item && (
      <>
        <img
          src={getItemIconUrl(slot.item)}
          alt={ITEM_META[slot.item].name}
          className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 pixelated pointer-events-none"
        />
        {slot.count > 1 && (
          <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-num font-bold text-white hud-text-shadow pointer-events-none">
            {slot.count}
          </span>
        )}
      </>
    )}
  </button>
);
