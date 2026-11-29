import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CampfireState,
  ChatMessage,
  ChestState,
  FurnaceState,
  GameSettings,
  GameState,
  HudSnapshot,
  InventorySlot,
  LayoutProfile,
  SkinConfig,
  TouchButtonConfig,
  TouchControlId,
  WorldConfig,
} from './types/game';
import { DEFAULT_SKIN, DEFAULT_TOUCH_CONTROLS } from './game/constants';
import { createInitialVitals, detect32BitArchitecture } from './game/survival';
import { WORLD_SEED } from './game/worldGen';
import { PixelCraftEngine } from './game/engine';
import { TitleScreen } from './components/TitleScreen';
import { CreateWorldModal } from './components/CreateWorldModal';
import { HudOverlay } from './components/HudOverlay';
import { SkinEditorModal } from './components/SkinEditorModal';
import { SettingsModal } from './components/SettingsModal';
import { CraftingInventoryModal, StationMode } from './components/CraftingInventoryModal';
import { TouchControls } from './components/TouchControls';
import { Palette, Play, RotateCcw, Settings, Sliders } from 'lucide-react';

const SKIN_STORAGE_KEY = 'pixelcraft_skin_v1';
const SETTINGS_STORAGE_KEY = 'pixelcraft_settings_v1';
const PROFILES_STORAGE_KEY = 'pixelcraft_touch_profiles_v2';
const PLAYER_NAME_STORAGE_KEY = 'pixelcraft_player_name_v1';

function loadSavedPlayerName(): string {
  try {
    const raw = localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (raw && raw.trim().length > 0) return raw.slice(0, 18);
  } catch {}
  return 'Explorer';
}

function loadSavedSkin(): SkinConfig {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (raw) return { ...DEFAULT_SKIN, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_SKIN };
}

function loadSavedSettings(): GameSettings {
  const auto32 = detect32BitArchitecture();
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const defaults: GameSettings = {
    quality: auto32 ? 'low' : 'ultra',
    renderDistance: auto32 ? 4 : 8,
    is32BitMode: auto32,
    autoDetected32Bit: auto32,
    showTouchControls: isTouchDevice,
    muted: false,
    volume: 0.6,
    fov: 74,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw), autoDetected32Bit: auto32 };
  } catch {}
  return defaults;
}

function loadSavedProfiles(): { profiles: LayoutProfile[]; active: string } {
  const defaultProfile: LayoutProfile = {
    name: 'Default',
    controls: JSON.parse(JSON.stringify(DEFAULT_TOUCH_CONTROLS)),
  };
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        return { profiles: parsed.profiles, active: parsed.active || parsed.profiles[0].name };
      }
    }
  } catch {}
  return { profiles: [defaultProfile], active: 'Default' };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PixelCraftEngine | null>(null);
  const nextChatIdRef = useRef(1);

  const [skin, setSkin] = useState<SkinConfig>(loadSavedSkin);
  const [playerName, setPlayerName] = useState<string>(loadSavedPlayerName);
  const [settings, setSettings] = useState<GameSettings>(loadSavedSettings);
  const [profileStore, setProfileStore] = useState(loadSavedProfiles);
  const [touchControls, setTouchControls] = useState<Record<TouchControlId, TouchButtonConfig>>(() => {
    const p = profileStore.profiles.find((x) => x.name === profileStore.active) ?? profileStore.profiles[0];
    return JSON.parse(JSON.stringify(p.controls));
  });

  const [gameState, setGameState] = useState<GameState>('title');
  const [showCreateWorld, setShowCreateWorld] = useState(false);
  const [showSkinModal, setShowSkinModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [stationMode, setStationMode] = useState<StationMode | null>(null);
  const [editingLayout, setEditingLayout] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const returnToInventoryRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    vitals: createInitialVitals(),
    pov: 'first',
    gameMode: 'survival',
    cheatsEnabled: false,
    worldName: 'Dunia Baru',
    seed: WORLD_SEED,
    isFlying: false,
    season: 'summer',
    biome: 'plains',
    crouching: false,
    sitting: false,
    swimming: false,
    dayTime: 0.32,
    dayCount: 1,
    weather: 'clear',
    hotbarIndex: 0,
    inventory: Array.from({ length: 36 }, () => ({ item: null, count: 0 })),
    offhand: { item: 'torch', count: 8 },
    armor: {
      helmet: { item: null, count: 0 },
      chestplate: { item: null, count: 0 },
      leggings: { item: null, count: 0 },
      boots: { item: null, count: 0 },
    },
    targetBlockName: null,
    targetAnimalName: null,
    breakProgress: 0,
    activePrompt: null,
    loadedChunks: 0,
    fps: 60,
    coords: { x: 0, y: 22, z: 0 },
  }));

  const toastTimerRef = useRef<number>(0);
  const showToastMsg = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const appendChatMessage = useCallback(
    (sender: string, text: string, kind: 'chat' | 'system' | 'error') => {
      const id = nextChatIdRef.current++;
      setChatMessages((prev) => [...prev.slice(-39), { id, sender, text, kind }]);
    },
    []
  );

  // Sync game state to body dataset for automated verification & focus safety
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Initialize Three.js Engine ONCE
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new PixelCraftEngine(el, settings, skin, {
      onHudUpdate: (snap) => setHud(snap),
      onOpenInteractable: (kind, key) => {
        setStationMode({ kind, key });
        engine.setGameState('paused');
        setGameState('paused');
      },
      onGameOver: () => {
        setGameState('gameover');
      },
      onToast: showToastMsg,
      onChatMessage: appendChatMessage,
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setGameState('playing');
      setGameState('playing');
    } else {
      engine.setGameState('title');
      setGameState('title');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Avoid dual-WebGL contention when 3D character previews (SkinEditor or Inventory) are active
  useEffect(() => {
    engineRef.current?.setExternalPaused(showSkinModal || stationMode?.kind === 'inventory');
  }, [showSkinModal, stationMode]);

  // Global keyboard shortcuts (E Inventory, / or T Chat/Command, Escape/P Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.code === 'Escape' && chatOpen) {
          e.preventDefault();
          setChatOpen(false);
        }
        return;
      }

      if ((e.key === '/' || e.code === 'Slash' || e.code === 'KeyT') && gameState === 'playing' && !stationMode && !showSkinModal && !showSettingsModal) {
        e.preventDefault();
        setChatOpen(true);
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        return;
      }

      if (e.code === 'KeyE') {
        if (chatOpen) return;
        if (gameState === 'playing') {
          e.preventDefault();
          setStationMode({ kind: 'inventory' });
          engineRef.current?.setGameState('paused');
          setGameState('paused');
        } else if (stationMode) {
          e.preventDefault();
          setStationMode(null);
          engineRef.current?.setGameState('playing');
          setGameState('playing');
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (chatOpen) {
          setChatOpen(false);
        } else if (showCreateWorld) {
          setShowCreateWorld(false);
        } else if (stationMode) {
          setStationMode(null);
          engineRef.current?.setGameState('playing');
          setGameState('playing');
        } else if (showSkinModal) {
          setShowSkinModal(false);
        } else if (showSettingsModal) {
          setShowSettingsModal(false);
        } else if (editingLayout) {
          setEditingLayout(false);
        } else if (gameState === 'playing') {
          engineRef.current?.setGameState('paused');
          setGameState('paused');
        } else if (gameState === 'paused') {
          engineRef.current?.setGameState('playing');
          setGameState('playing');
        }
      } else if (e.code === 'KeyM' && gameState === 'playing' && !chatOpen) {
        const next = { ...settings, muted: !settings.muted };
        setSettings(next);
        engineRef.current?.updateSettings(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, stationMode, showSkinModal, showSettingsModal, showCreateWorld, editingLayout, settings, chatOpen]);

  const handleStartGame = useCallback(() => {
    (document.activeElement as HTMLElement)?.blur?.();
    setShowCreateWorld(false);
    setShowSkinModal(false);
    setShowSettingsModal(false);
    setStationMode(null);
    setChatOpen(false);
    engineRef.current?.setGameState('playing');
    setGameState('playing');
    engineRef.current?.emitHudNow();
  }, []);

  const handleCreateWorld = useCallback((cfg: WorldConfig) => {
    (document.activeElement as HTMLElement)?.blur?.();
    setShowCreateWorld(false);
    setShowSkinModal(false);
    setShowSettingsModal(false);
    setStationMode(null);
    setChatOpen(false);
    setChatMessages([]);
    engineRef.current?.startNewWorld(cfg);
    setGameState('playing');
    showToastMsg(`Dunia "${cfg.name}" (${cfg.gameMode === 'creative' ? 'Creative' : 'Survival'}) dimulai!`);
  }, [showToastMsg]);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const handleApplyLiveSkin = (nextSkin: SkinConfig) => {
    setSkin(nextSkin);
    engineRef.current?.updateSkin(nextSkin);
    try {
      localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(nextSkin));
    } catch {}
  };

  const handleUpdatePlayerName = (name: string) => {
    const next = name.slice(0, 18);
    setPlayerName(next);
    try {
      localStorage.setItem(PLAYER_NAME_STORAGE_KEY, next);
    } catch {}
  };

  const handleSaveSkin = (nextSkin: SkinConfig) => {
    handleApplyLiveSkin(nextSkin);
    setShowSkinModal(false);
    if (returnToInventoryRef.current) {
      returnToInventoryRef.current = false;
      setStationMode({ kind: 'inventory' });
      engineRef.current?.setGameState('paused');
      setGameState('paused');
    } else if (gameState === 'paused' && !stationMode && !showSettingsModal && !editingLayout) {
      engineRef.current?.setGameState('playing');
      setGameState('playing');
    }
    showToastMsg('Character skin updated!');
  };

  const handleSaveProfile = (name: string, controls: Record<TouchControlId, TouchButtonConfig>) => {
    const filtered = profileStore.profiles.filter((p) => p.name !== name);
    const nextProfiles = [...filtered, { name, controls: JSON.parse(JSON.stringify(controls)) }];
    const store = { profiles: nextProfiles, active: name };
    setProfileStore(store);
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(store));
    } catch {}
    showToastMsg(`Saved touch profile "${name}"`);
  };

  const handleLoadProfile = (name: string) => {
    const found = profileStore.profiles.find((p) => p.name === name);
    if (!found) return;
    setTouchControls(JSON.parse(JSON.stringify(found.controls)));
    const store = { ...profileStore, active: name };
    setProfileStore(store);
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(store));
    } catch {}
    showToastMsg(`Loaded profile "${name}"`);
  };

  const handleDeleteProfile = (name: string) => {
    if (profileStore.profiles.length <= 1) return;
    const nextProfiles = profileStore.profiles.filter((p) => p.name !== name);
    const nextActive = nextProfiles[0].name;
    setProfileStore({ profiles: nextProfiles, active: nextActive });
    setTouchControls(JSON.parse(JSON.stringify(nextProfiles[0].controls)));
    try {
      localStorage.setItem(
        PROFILES_STORAGE_KEY,
        JSON.stringify({ profiles: nextProfiles, active: nextActive })
      );
    } catch {}
  };

  const activeFurnace: FurnaceState | undefined =
    stationMode?.kind === 'furnace' ? engineRef.current?.furnaces.get(stationMode.key) : undefined;
  const activeCampfire: CampfireState | undefined =
    stationMode?.kind === 'campfire' ? engineRef.current?.campfires.get(stationMode.key) : undefined;
  const activeChest: ChestState | undefined =
    stationMode?.kind === 'chest' ? engineRef.current?.chests.get(stationMode.key) : undefined;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0d1418]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full"
        onClick={() => {
          if (gameState === 'playing' && !stationMode && !showSkinModal && !showSettingsModal && !chatOpen) {
            engineRef.current?.requestPointerLock();
          }
        }}
      />

      {/* Title Screen */}
      {gameState === 'title' && (
        <TitleScreen
          quality={settings.quality}
          is32BitMode={settings.is32BitMode}
          onChangeQuality={(q) =>
            handleUpdateSettings({
              ...settings,
              quality: q,
              renderDistance: q === 'low' ? 4 : settings.renderDistance,
              is32BitMode: q === 'low' ? true : settings.autoDetected32Bit,
            })
          }
          onOpenCreateWorld={() => setShowCreateWorld(true)}
          onStartQuick={handleStartGame}
          onOpenSkin={() => setShowSkinModal(true)}
          onOpenSettings={() => setShowSettingsModal(true)}
        />
      )}

      {/* Create New World Modal */}
      {showCreateWorld && (
        <CreateWorldModal
          defaultSeed={WORLD_SEED}
          onCreateWorld={handleCreateWorld}
          onClose={() => setShowCreateWorld(false)}
        />
      )}

      {/* Playing HUD */}
      {gameState === 'playing' && (
        <HudOverlay
          hud={hud}
          chatOpen={chatOpen}
          chatMessages={chatMessages}
          onToggleChat={(open) => setChatOpen(open)}
          onSendChatCommand={(text) => engineRef.current?.executeChatOrCommand(text)}
          onSelectHotbar={(idx) => engineRef.current?.selectHotbar(idx)}
          onOffhandAction={() => engineRef.current?.swapHands()}
          onTogglePov={() => engineRef.current?.togglePOV()}
          onOpenCraft={() => {
            setChatOpen(false);
            setStationMode({ kind: 'inventory' });
            engineRef.current?.setGameState('paused');
            setGameState('paused');
          }}
          onOpenSkin={() => {
            setChatOpen(false);
            engineRef.current?.setGameState('paused');
            setGameState('paused');
            setShowSkinModal(true);
          }}
          onOpenSettings={() => {
            setChatOpen(false);
            engineRef.current?.setGameState('paused');
            setGameState('paused');
            setShowSettingsModal(true);
          }}
        />
      )}

      {/* Customizable Mobile Touch Controls */}
      {(gameState === 'playing' || editingLayout) && (
        <TouchControls
          visible={settings.showTouchControls}
          editingLayout={editingLayout}
          controls={touchControls}
          profiles={profileStore.profiles}
          activeProfileName={profileStore.active}
          crouching={hud.crouching}
          sitting={hud.sitting}
          isFlying={hud.isFlying}
          onJoystickMove={(x, y) => engineRef.current?.setTouchJoystick(x, y)}
          onJump={() => engineRef.current?.triggerTouchJump()}
          onDescend={(h) => engineRef.current?.setTouchDescend(h)}
          onSprint={(h) => engineRef.current?.setTouchSprint(h)}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onSit={() => engineRef.current?.toggleSit()}
          onSwap={() => engineRef.current?.swapHands()}
          onPov={() => engineRef.current?.togglePOV()}
          onCraft={() => {
            setStationMode({ kind: 'inventory' });
            engineRef.current?.setGameState('paused');
            setGameState('paused');
          }}
          onSkin={() => {
            engineRef.current?.setGameState('paused');
            setGameState('paused');
            setShowSkinModal(true);
          }}
          onAttack={(h) => engineRef.current?.setTouchAttack(h)}
          onOffhand={() => engineRef.current?.triggerOffhandAction()}
          onUpdateControls={setTouchControls}
          onSaveProfile={handleSaveProfile}
          onLoadProfile={handleLoadProfile}
          onDeleteProfile={handleDeleteProfile}
          onCloseEditor={() => setEditingLayout(false)}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' &&
        !stationMode &&
        !showSkinModal &&
        !showSettingsModal &&
        !editingLayout && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-sm bg-[#161e24] border-2 border-stone-500 p-6 shadow-2xl space-y-3 text-center">
              <h2 className="font-display text-2xl font-bold text-stone-100 mb-4">Game Paused</h2>

              <button
                type="button"
                onClick={handleStartGame}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Lanjutkan Main
              </button>

              <button
                type="button"
                onClick={() => setShowSkinModal(true)}
                className="w-full py-2.5 bg-[#1e2830] hover:bg-[#283540] text-stone-100 font-semibold border border-stone-600 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Palette className="w-4 h-4 text-amber-300" />
                Edit Skin
              </button>

              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="w-full py-2.5 bg-[#1e2830] hover:bg-[#283540] text-stone-100 font-semibold border border-stone-600 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-sky-300" />
                Pengaturan &amp; Mode
              </button>

              <button
                type="button"
                onClick={() => setEditingLayout(true)}
                className="w-full py-2.5 bg-[#1e2830] hover:bg-[#283540] text-amber-200 font-semibold border border-stone-600 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sliders className="w-4 h-4" />
                Atur Tombol Sentuh
              </button>

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setGameState('title');
                  setGameState('title');
                }}
                className="w-full py-2 text-xs text-stone-400 hover:text-white cursor-pointer pt-2"
              >
                Kembali ke Menu Utama
              </button>
            </div>
          </div>
        )}

      {/* Game Over Modal */}
      {gameState === 'gameover' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm bg-[#1b1517] border-2 border-rose-700 p-6 shadow-2xl text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-rose-400">You Perished</h2>
            <p className="text-sm text-stone-300">
              Survived {hud.dayCount} {hud.dayCount === 1 ? 'Day' : 'Days'} in the voxel wilderness.
            </p>
            <button
              type="button"
              data-start="true"
              onClick={() => {
                engineRef.current?.respawn();
                setGameState('playing');
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Respawn
            </button>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.setGameState('title');
                setGameState('title');
              }}
              className="w-full py-2 text-xs text-stone-400 hover:text-white cursor-pointer"
            >
              Back to Title
            </button>
          </div>
        </div>
      )}

      {/* Crafting / Inventory / Creative Catalog / Furnace / Campfire / Chest */}
      {stationMode && engineRef.current && (
        <CraftingInventoryModal
          mode={stationMode}
          gameMode={hud.gameMode}
          inventory={engineRef.current.inventory}
          offhand={engineRef.current.offhand}
          hotbarIndex={engineRef.current.hotbarIndex}
          armor={hud.armor}
          skin={skin}
          playerName={playerName}
          furnace={activeFurnace}
          campfire={activeCampfire}
          chest={activeChest}
          onUpdateInventory={(inv: InventorySlot[], off: InventorySlot) => {
            if (!engineRef.current) return;
            engineRef.current.inventory = inv;
            engineRef.current.offhand = off;
            engineRef.current.refreshHeldMeshes();
            engineRef.current.emitHudNow();
          }}
          onUpdateArmor={(nextArmor) => {
            engineRef.current?.updateArmor(nextArmor);
          }}
          onUpdatePlayerName={handleUpdatePlayerName}
          onOpenSkinEditor={() => {
            returnToInventoryRef.current = true;
            setStationMode(null);
            setShowSkinModal(true);
          }}
          onUpdateFurnace={(f) => {
            engineRef.current?.furnaces.set(f.key, f);
          }}
          onUpdateCampfire={(c) => {
            engineRef.current?.campfires.set(c.key, c);
          }}
          onUpdateChest={(c) => {
            engineRef.current?.chests.set(c.key, c);
          }}
          onClose={() => {
            returnToInventoryRef.current = false;
            setStationMode(null);
            engineRef.current?.setGameState('playing');
            setGameState('playing');
          }}
        />
      )}

      {/* Skin Editor */}
      {showSkinModal && (
        <SkinEditorModal
          skin={skin}
          onApplyLive={handleApplyLiveSkin}
          onSave={handleSaveSkin}
          onClose={() => {
            setShowSkinModal(false);
            if (returnToInventoryRef.current) {
              returnToInventoryRef.current = false;
              setStationMode({ kind: 'inventory' });
              engineRef.current?.setGameState('paused');
              setGameState('paused');
            } else if (gameState === 'paused' && !stationMode && !showSettingsModal && !editingLayout) {
              engineRef.current?.setGameState('playing');
              setGameState('playing');
            }
          }}
        />
      )}

      {/* Settings & Debug Menu */}
      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          hud={hud}
          isPlaying={gameState !== 'title'}
          onChange={handleUpdateSettings}
          onChangeGameMode={(m) => engineRef.current?.setGameMode(m)}
          onToggleCheats={(en) => engineRef.current?.setCheatsEnabled(en)}
          onChangeSeason={(s) => engineRef.current?.setSeason(s)}
          onOpenLayoutEditor={() => {
            setShowSettingsModal(false);
            setEditingLayout(true);
          }}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onToggleSit={() => engineRef.current?.toggleSit()}
          onSwapHands={() => engineRef.current?.swapHands()}
          onClose={() => {
            setShowSettingsModal(false);
            if (gameState === 'paused' && !stationMode && !showSkinModal && !editingLayout) {
              engineRef.current?.setGameState('playing');
              setGameState('playing');
            }
          }}
        />
      )}

      {/* Subtle Toast Banner */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 bg-[#12191e]/95 border border-amber-400/60 text-amber-200 text-xs font-semibold shadow-lg pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
