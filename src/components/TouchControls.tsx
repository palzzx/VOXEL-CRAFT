import React, { useRef, useState } from 'react';
import { LayoutProfile, TouchButtonConfig, TouchControlId } from '../types/game';
import { DEFAULT_TOUCH_CONTROLS } from '../game/constants';
import { ArrowDown, ArrowUp, Check, PackagePlus, Pickaxe, RotateCcw, Save, Trash2 } from 'lucide-react';

const ACTIVE_TOUCH_IDS: TouchControlId[] = ['joystick', 'jump', 'attack', 'offhand'];

interface TouchControlsProps {
  visible: boolean;
  editingLayout: boolean;
  controls: Record<TouchControlId, TouchButtonConfig>;
  profiles: LayoutProfile[];
  activeProfileName: string;
  crouching: boolean;
  sitting: boolean;
  isFlying?: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onJump: () => void;
  onDescend?: (held: boolean) => void;
  onSprint: (held: boolean) => void;
  onCrouch: () => void;
  onSit: () => void;
  onSwap: () => void;
  onPov: () => void;
  onCraft: () => void;
  onSkin: () => void;
  onAttack: (held: boolean) => void;
  onOffhand: () => void;
  onUpdateControls: (next: Record<TouchControlId, TouchButtonConfig>) => void;
  onSaveProfile: (name: string, controls: Record<TouchControlId, TouchButtonConfig>) => void;
  onLoadProfile: (name: string) => void;
  onDeleteProfile: (name: string) => void;
  onCloseEditor: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  editingLayout,
  controls,
  profiles,
  activeProfileName,
  isFlying,
  onJoystickMove,
  onJump,
  onDescend,
  onSprint,
  onCrouch,
  onSit,
  onSwap,
  onPov,
  onCraft,
  onSkin,
  onAttack,
  onOffhand,
  onUpdateControls,
  onSaveProfile,
  onLoadProfile,
  onDeleteProfile,
  onCloseEditor,
}) => {
  const [selectedId, setSelectedId] = useState<TouchControlId>('jump');
  const [profileNameInput, setProfileNameInput] = useState(activeProfileName || 'Custom 1');
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{ id: TouchControlId; startX: number; startY: number; origX: number; origY: number } | null>(null);

  if (!visible && !editingLayout) return null;

  const selectedCfg = controls[selectedId];

  const handleControlPointerDown = (e: React.PointerEvent, id: TouchControlId) => {
    if (editingLayout) {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedId(id);
      dragStateRef.current = {
        id,
        startX: e.clientX,
        startY: e.clientY,
        origX: controls[id].xPct,
        origY: controls[id].yPct,
      };
      return;
    }

    e.stopPropagation();
    if (id === 'joystick') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateJoystickFromEvent(e.clientX, e.clientY);
    } else if (id === 'jump') onJump();
    else if (id === 'sprint') onSprint(true);
    else if (id === 'crouch') onCrouch();
    else if (id === 'sit') onSit();
    else if (id === 'swap') onSwap();
    else if (id === 'pov') onPov();
    else if (id === 'craft') onCraft();
    else if (id === 'skin') onSkin();
    else if (id === 'attack') onAttack(true);
    else if (id === 'offhand') onOffhand();
  };

  const updateJoystickFromEvent = (cx: number, cy: number) => {
    const origin = joyOriginRef.current;
    if (!origin) return;
    const maxR = 40;
    let dx = cx - origin.x;
    let dy = cy - origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const handleControlPointerMove = (e: React.PointerEvent, id: TouchControlId) => {
    if (editingLayout && dragStateRef.current && dragStateRef.current.id === id) {
      const dxPct = ((e.clientX - dragStateRef.current.startX) / window.innerWidth) * 100;
      const dyPct = ((e.clientY - dragStateRef.current.startY) / window.innerHeight) * 100;
      const nx = Math.max(5, Math.min(95, dragStateRef.current.origX + dxPct));
      const ny = Math.max(8, Math.min(92, dragStateRef.current.origY + dyPct));
      onUpdateControls({
        ...controls,
        [id]: { ...controls[id], xPct: Math.round(nx * 10) / 10, yPct: Math.round(ny * 10) / 10 },
      });
      return;
    }
    if (!editingLayout && id === 'joystick' && joyOriginRef.current) {
      updateJoystickFromEvent(e.clientX, e.clientY);
    }
  };

  const handleControlPointerUp = (id: TouchControlId) => {
    if (editingLayout) {
      dragStateRef.current = null;
      return;
    }
    if (id === 'joystick') {
      joyOriginRef.current = null;
      setJoyKnob({ x: 0, y: 0 });
      onJoystickMove(0, 0);
    } else if (id === 'sprint') onSprint(false);
    else if (id === 'attack') onAttack(false);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none">
      {/* Custom Layout Editor Top Bar */}
      {editingLayout && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-2xl bg-[#141c22]/96 border-2 border-amber-400 p-3 pointer-events-auto shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between border-b border-stone-700 pb-2">
            <span className="font-display text-sm font-bold text-amber-300">
              Touch Layout Customizer — Drag any button to move
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const reset: Record<TouchControlId, TouchButtonConfig> = {} as Record<TouchControlId, TouchButtonConfig>;
                  (Object.keys(DEFAULT_TOUCH_CONTROLS) as TouchControlId[]).forEach((k) => {
                    reset[k] = { ...DEFAULT_TOUCH_CONTROLS[k] };
                  });
                  onUpdateControls(reset);
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={onCloseEditor}
                className="flex items-center gap-1 px-3 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Done
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs">
            <div className="font-semibold text-stone-200">
              Selected: <span className="text-emerald-300">{selectedCfg.label}</span>
            </div>
            <label className="flex items-center gap-2 text-stone-300">
              <span>Size</span>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.05}
                value={selectedCfg.scale}
                onChange={(e) =>
                  onUpdateControls({
                    ...controls,
                    [selectedId]: { ...selectedCfg, scale: parseFloat(e.target.value) },
                  })
                }
                className="flex-1 accent-emerald-500"
              />
              <span className="font-mono-num w-9">{selectedCfg.scale.toFixed(1)}×</span>
            </label>
            <label className="flex items-center gap-2 text-stone-300">
              <span>Opacity</span>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={selectedCfg.opacity}
                onChange={(e) =>
                  onUpdateControls({
                    ...controls,
                    [selectedId]: { ...selectedCfg, opacity: parseFloat(e.target.value) },
                  })
                }
                className="flex-1 accent-amber-400"
              />
              <span className="font-mono-num w-9">{Math.round(selectedCfg.opacity * 100)}%</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-700">
            <input
              type="text"
              value={profileNameInput}
              onChange={(e) => setProfileNameInput(e.target.value)}
              placeholder="Profile name"
              aria-label="Layout profile name"
              className="px-2.5 py-1 text-xs bg-[#0d1317] border border-stone-600 text-stone-100 w-32"
            />
            <button
              type="button"
              onClick={() => {
                if (profileNameInput.trim()) {
                  onSaveProfile(profileNameInput.trim(), controls);
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-sky-700 hover:bg-sky-600 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Profile
            </button>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              {profiles.map((p) => (
                <div key={p.name} className="inline-flex items-center border border-stone-600 bg-stone-800">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileNameInput(p.name);
                      onLoadProfile(p.name);
                    }}
                    className={`px-2 py-1 text-xs cursor-pointer ${
                      activeProfileName === p.name ? 'text-emerald-300 font-bold' : 'text-stone-200'
                    }`}
                  >
                    {p.name}
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete profile ${p.name}`}
                      onClick={() => onDeleteProfile(p.name)}
                      className="px-1.5 py-1 text-stone-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Render Bottom-Left Joystick & Bottom-Right Round Action Buttons (NO backdrop-blur over WebGL) */}
      {ACTIVE_TOUCH_IDS.map((id) => {
        const cfg = controls[id] || DEFAULT_TOUCH_CONTROLS[id];
        const isSelected = editingLayout && selectedId === cfg.id;

        if (cfg.id === 'joystick') {
          return (
            <div
              key={cfg.id}
              onPointerDown={(e) => handleControlPointerDown(e, cfg.id)}
              onPointerMove={(e) => handleControlPointerMove(e, cfg.id)}
              onPointerUp={() => handleControlPointerUp(cfg.id)}
              onPointerCancel={() => handleControlPointerUp(cfg.id)}
              style={{
                left: `${cfg.xPct}%`,
                top: `${cfg.yPct}%`,
                opacity: cfg.opacity,
                transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              }}
              className={`fixed pointer-events-auto w-28 h-28 rounded-full bg-black/55 border-2 flex items-center justify-center touch-none ${
                isSelected ? 'border-amber-400' : 'border-white/35'
              }`}
              aria-label="Move Joystick"
            >
              <div
                className="w-11 h-11 rounded-full bg-white/80 border-2 border-black/60 shadow-md"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          );
        }

        const isJump = cfg.id === 'jump';
        const icon =
          cfg.id === 'jump' ? (
            <ArrowUp className="w-7 h-7" />
          ) : cfg.id === 'attack' ? (
            <Pickaxe className="w-5 h-5" />
          ) : (
            <PackagePlus className="w-5 h-5" />
          );
        const ariaLabel =
          cfg.id === 'jump' ? 'Jump' : cfg.id === 'attack' ? 'Mine' : 'Place Block';

        return (
          <button
            key={cfg.id}
            type="button"
            aria-label={ariaLabel}
            title={ariaLabel}
            onPointerDown={(e) => handleControlPointerDown(e, cfg.id)}
            onPointerMove={(e) => handleControlPointerMove(e, cfg.id)}
            onPointerUp={() => handleControlPointerUp(cfg.id)}
            onPointerCancel={() => handleControlPointerUp(cfg.id)}
            style={{
              left: `${cfg.xPct}%`,
              top: `${cfg.yPct}%`,
              opacity: cfg.opacity,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
            }}
            className={`fixed pointer-events-auto rounded-full flex flex-col items-center justify-center border-2 touch-none cursor-pointer select-none ${
              isJump ? 'w-[70px] h-[70px]' : 'w-[54px] h-[54px]'
            } ${
              isSelected
                ? 'border-amber-400 bg-amber-900/70 text-amber-200'
                : 'border-white/35 bg-black/55 text-white active:bg-white/25'
            }`}
          >
            {icon}
            <span className="text-[9px] font-bold leading-none mt-0.5">
              {cfg.id === 'jump' ? 'Jump' : cfg.id === 'attack' ? 'Mine' : 'Place'}
            </span>
          </button>
        );
      })}

      {/* Creative Flight Descend button when flying */}
      {isFlying && !editingLayout && onDescend && (
        <button
          type="button"
          aria-label="Turun"
          title="Turun (Shift)"
          onPointerDown={(e) => {
            e.stopPropagation();
            onDescend(true);
          }}
          onPointerUp={() => onDescend(false)}
          onPointerCancel={() => onDescend(false)}
          onPointerLeave={() => onDescend(false)}
          style={{
            left: `${Math.max(10, (controls.attack?.xPct ?? 74) - 10)}%`,
            top: `${Math.max(20, (controls.offhand?.yPct ?? 62))}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed pointer-events-auto w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center border-2 border-sky-300/60 bg-sky-950/75 text-sky-100 touch-none cursor-pointer select-none"
        >
          <ArrowDown className="w-5 h-5" />
          <span className="text-[9px] font-bold leading-none mt-0.5">Turun</span>
        </button>
      )}
    </div>
  );
};
