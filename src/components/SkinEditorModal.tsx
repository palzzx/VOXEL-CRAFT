import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GenderType, HairStyle, OutfitStyle, SkinConfig } from '../types/game';
import { applySkinToRig, buildCharacterRig, CharacterRig } from '../game/characterModel';
import { SKIN_PRESETS } from '../game/constants';
import { generateSkinPngDataUrl, importMinecraftSkinFile } from '../game/minecraftSkin';
import { Check, Download, RotateCw, Upload, X } from 'lucide-react';

interface SkinEditorModalProps {
  skin: SkinConfig;
  onApplyLive?: (next: SkinConfig) => void;
  onSave: (next: SkinConfig) => void;
  onClose: () => void;
}

const SKIN_TONES = ['#f6d2b8', '#e2b28b', '#c68b59', '#8d5524', '#5c3820'];
const HAIR_COLORS = ['#1d1816', '#3a2618', '#8c5327', '#d9a441', '#b83227', '#dfe4ea'];
const EYE_COLORS = ['#2c6b9e', '#3b7a38', '#52341e', '#6f42c1', '#343a40'];
const OUTFIT_COLORS = ['#2d6a4f', '#275dad', '#a83232', '#c97b28', '#4a5568', '#7b3fa0', '#d6d3cd'];

export const SkinEditorModal: React.FC<SkinEditorModalProps> = ({
  skin,
  onApplyLive,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<SkinConfig>({ ...skin });
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const yawRef = useRef(Math.PI + 0.35);
  const requestRenderRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mount = previewRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || 320, mount.clientHeight || 380);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, (mount.clientWidth || 320) / (mount.clientHeight || 380), 0.1, 30);
    camera.position.set(0, 1.1, 3.2);
    camera.lookAt(0, 0.95, 0);

    scene.add(new THREE.HemisphereLight(0xbbe4ff, 0x3b4836, 0.9));
    const key = new THREE.DirectionalLight(0xfff1d6, 1.8);
    key.position.set(2.5, 4, 3);
    scene.add(key);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.85, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x32424d, roughness: 0.7 })
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const rig = buildCharacterRig(draft);
    rig.root.rotation.y = yawRef.current;
    scene.add(rig.root);
    rigRef.current = rig;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (done: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(done, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(done, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        rig.root.rotation.y = yawRef.current;
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    applySkinToRig(rig, draft, () => requestRender());
    requestRender();

    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawRef.current += (e.clientX - lastX) * 0.015;
      lastX = e.clientX;
      requestRender();
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
      if (dom.parentNode === mount) mount.removeChild(dom);
    };
  }, []);

  useEffect(() => {
    if (rigRef.current) {
      applySkinToRig(rigRef.current, draft, () => requestRenderRef.current());
      requestRenderRef.current();
    }
  }, [draft]);

  const updateDraft = (next: SkinConfig) => {
    setDraft(next);
    onApplyLive?.(next);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportStatus(null);
    try {
      const res = await importMinecraftSkinFile(file);
      const next: SkinConfig = {
        ...draft,
        presetId: 'custom',
        customSkinDataUrl: res.dataUrl,
      };
      updateDraft(next);
      setImportStatus(`Skin ${res.width}x${res.height} diterapkan & disimpan!`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal import skin PNG');
    }
  };

  const handleDownloadTemplate = () => {
    const url = draft.customSkinDataUrl || generateSkinPngDataUrl(draft);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pixelcraft-skin-template-64x64.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const rotateBy = (rad: number) => {
    yawRef.current += rad;
    requestRenderRef.current();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl bg-[#161e24] border-2 border-stone-600 shadow-2xl flex flex-col md:flex-row overflow-hidden max-h-[92vh]">
        {/* Left: Interactive 360 3D Preview */}
        <div className="md:w-[340px] bg-gradient-to-b from-[#20323e] to-[#11191f] flex flex-col items-center justify-between p-4 border-b md:border-b-0 md:border-r border-stone-700">
          <div className="w-full flex items-center justify-between">
            <span className="font-display font-bold text-amber-300 tracking-wide text-sm">
              3D SKIN PREVIEW
            </span>
            <button
              type="button"
              onClick={() => rotateBy(Math.PI / 2)}
              className="flex items-center gap-1 px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 border border-stone-600 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate 90°
            </button>
          </div>

          <div
            ref={previewRef}
            className="w-full h-[260px] md:h-[340px] cursor-grab active:cursor-grabbing"
            aria-label="3D character preview canvas — drag to rotate 360 degrees"
          />

          <p className="text-xs text-stone-400">Drag character to rotate 360°</p>
        </div>

        {/* Right: Skin Customization Controls */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between border-b border-stone-700 pb-3">
            <h2 className="font-display text-xl font-bold text-stone-100">Edit Character Skin</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close skin editor"
              className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3 Default Skins + Import/Download Template PNG */}
          <div className="p-3 bg-[#11181e] border border-stone-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-300">Default Skins</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'steve', label: 'Steve' },
                    { id: 'alex', label: 'Alex' },
                    { id: 'pixelcraft', label: 'PIXEL CRAFT' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setImportError(null);
                      setImportStatus(null);
                      updateDraft({ ...SKIN_PRESETS[p.id] });
                    }}
                    className={`px-3 py-1 text-xs font-bold border cursor-pointer ${
                      !draft.customSkinDataUrl && (draft.presetId ?? 'pixelcraft') === p.id
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-stone-800 border-stone-600 text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-700/80">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,.png"
                aria-label="Upload Minecraft PNG Skin"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Skin (PNG 64×64 / 64×32)
              </button>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-600 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Template Skin
              </button>
            </div>

            {importStatus && (
              <div className="text-xs font-semibold text-emerald-300">{importStatus}</div>
            )}
            {importError && (
              <div className="text-xs font-semibold text-rose-400">{importError}</div>
            )}
          </div>

          {/* Gender */}
          <div>
            <div className="text-xs font-semibold text-stone-300 mb-1.5">Character Body</div>
            <div className="flex gap-2">
              {(['male', 'female'] as GenderType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', gender: g })}
                  className={`px-4 py-1.5 text-xs font-semibold capitalize cursor-pointer border ${
                    draft.gender === g
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {g === 'male' ? 'Male' : 'Female'}
                </button>
              ))}
            </div>
          </div>

          {/* Hair Style */}
          <div>
            <div className="text-xs font-semibold text-stone-300 mb-1.5">Hair Style</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'short', label: 'Short' },
                  { id: 'long', label: 'Long' },
                  { id: 'mohawk', label: 'Mohawk' },
                ] as { id: HairStyle; label: string }[]
              ).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', hairStyle: h.id })}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer border ${
                    draft.hairStyle === h.id
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          {/* Outfit Style */}
          <div>
            <div className="text-xs font-semibold text-stone-300 mb-1.5">Outfit Style</div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'tshirt', label: 'T-Shirt' },
                  { id: 'hoodie', label: 'Hoodie' },
                  { id: 'armor', label: 'Armor' },
                ] as { id: OutfitStyle; label: string }[]
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', outfitStyle: o.id })}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer border ${
                    draft.outfitStyle === o.id
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-stone-800 border-stone-600 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color Swatches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SwatchRow
              label="Skin Tone"
              colors={SKIN_TONES}
              value={draft.skinColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', skinColor: c })}
            />
            <SwatchRow
              label="Hair Color"
              colors={HAIR_COLORS}
              value={draft.hairColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', hairColor: c })}
            />
            <SwatchRow
              label="Eye Color"
              colors={EYE_COLORS}
              value={draft.eyeColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', eyeColor: c })}
            />
            <SwatchRow
              label="Shirt / Armor Color"
              colors={OUTFIT_COLORS}
              value={draft.shirtColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', shirtColor: c })}
            />
            <SwatchRow
              label="Pants Color"
              colors={OUTFIT_COLORS}
              value={draft.pantsColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', pantsColor: c })}
            />
            <SwatchRow
              label="Shoes Color"
              colors={['#2b221e', '#1a1c20', '#6d452a', '#d8dce0', '#a83232']}
              value={draft.shoesColor}
              onChange={(c) => updateDraft({ ...draft, customSkinDataUrl: null, presetId: 'pixelcraft', shoesColor: c })}
            />
          </div>

          {/* Footer Save/Cancel */}
          <div className="flex justify-end gap-3 pt-3 border-t border-stone-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(draft)}
              className="flex items-center gap-1.5 px-5 py-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Save Skin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SwatchRow: React.FC<{
  label: string;
  colors: string[];
  value: string;
  onChange: (c: string) => void;
}> = ({ label, colors, value, onChange }) => (
  <div>
    <div className="text-xs font-semibold text-stone-300 mb-1.5">{label}</div>
    <div className="flex flex-wrap gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-label={`${label} ${c}`}
          style={{ backgroundColor: c }}
          className={`w-7 h-7 border-2 cursor-pointer transition-transform ${
            value.toLowerCase() === c.toLowerCase()
              ? 'border-white scale-110'
              : 'border-stone-700 hover:scale-105'
          }`}
        />
      ))}
    </div>
  </div>
);
