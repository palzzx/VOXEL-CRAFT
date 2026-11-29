import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EquippedArmor, ItemId, SkinConfig } from '../types/game';
import {
  animateCharacterRig,
  applyArmorToRig,
  applySkinToRig,
  buildCharacterRig,
  CharacterRig,
  createHeldItemMesh,
} from '../game/characterModel';
import { RotateCw, ZoomIn, ZoomOut } from 'lucide-react';

interface CharacterPreview3DProps {
  skin: SkinConfig;
  armor: EquippedArmor;
  heldItem?: ItemId | null;
  offhandItem?: ItemId | null;
  className?: string;
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({
  skin,
  armor,
  heldItem = null,
  offhandItem = null,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const yawRef = useRef(Math.PI + 0.35);
  const pitchRef = useRef(0.08);
  const distRef = useRef(3.65);
  const [zoomPct, setZoomPct] = useState(100);

  const skinRef = useRef(skin);
  const armorRef = useRef(armor);
  const heldRef = useRef(heldItem);
  const offhandRef = useRef(offhandItem);
  skinRef.current = skin;
  armorRef.current = armor;
  heldRef.current = heldItem;
  offhandRef.current = offhandItem;

  const updateZoomState = (dist: number) => {
    const clamped = THREE.MathUtils.clamp(dist, 2.1, 5.2);
    distRef.current = clamped;
    setZoomPct(Math.round((3.65 / clamped) * 100));
  };

  useEffect(() => {
    const mount = mountRef.current;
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

    const w = mount.clientWidth || 240;
    const h = mount.clientHeight || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 30);

    scene.add(new THREE.HemisphereLight(0xcbe8ff, 0x3b4836, 0.95));
    const key = new THREE.DirectionalLight(0xfff4de, 1.85);
    key.position.set(2.4, 4.2, 3.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x9bd0ff, 0.6);
    rim.position.set(-2.5, 2.5, -2.5);
    scene.add(rim);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.78, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x2c3b46, roughness: 0.72 })
    );
    pedestal.position.y = -0.06;
    scene.add(pedestal);

    const rig = buildCharacterRig(skinRef.current);
    applyArmorToRig(rig, armorRef.current);
    const syncHeld = () => {
      while (rig.mainHandHolder.children.length > 0) {
        rig.mainHandHolder.remove(rig.mainHandHolder.children[0]);
      }
      const m = createHeldItemMesh(heldRef.current);
      if (m) rig.mainHandHolder.add(m);

      while (rig.offhandHolder.children.length > 0) {
        rig.offhandHolder.remove(rig.offhandHolder.children[0]);
      }
      const o = createHeldItemMesh(offhandRef.current);
      if (o) rig.offhandHolder.add(o);
    };
    syncHeld();
    scene.add(rig.root);
    rigRef.current = rig;

    const resizeObserver = new ResizeObserver(() => {
      if (!mount || disposed) return;
      const cw = mount.clientWidth || 240;
      const ch = mount.clientHeight || 220;
      if (cw < 10 || ch < 10) return;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch, false);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(mount);

    let frameId = 0;
    let timerId = 0;
    let disposed = false;
    let simTime = 0;
    let lastMs = performance.now();

    const afterDraw = (done: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        timerId = window.setTimeout(done, 48);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(done, 48);
        }
      };
      timerId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastMs) / 1000));
      lastMs = now;
      simTime += dt;

      // Continuous idle breathing + gentle arm/head motion while inventory is open
      animateCharacterRig(
        rig,
        {
          time: simTime,
          walkPhase: 0,
          speedNorm: 0,
          sprinting: false,
          crouching: false,
          sitting: false,
          swimming: false,
          inAir: false,
          verticalVel: 0,
          landSquash: 0,
          rightSwing: 0,
          leftSwing: 0,
        },
        dt
      );
      // Subtle idle arm sway around shoulders
      rig.leftArmPivot.rotation.x += Math.sin(simTime * 1.9) * 0.045;
      rig.rightArmPivot.rotation.x -= Math.sin(simTime * 1.9) * 0.045;

      rig.root.rotation.y = yawRef.current;

      const d = distRef.current;
      const p = pitchRef.current;
      camera.position.set(
        0,
        1.04 + Math.sin(p) * d * 0.65,
        Math.cos(p) * d
      );
      camera.lookAt(0, 1.01, 0);

      renderer.render(scene, camera);

      const scheduleNext = () => {
        if (!disposed) frameId = requestAnimationFrame(tick);
      };
      if (isSoftwareGl) afterDraw(scheduleNext);
      else scheduleNext();
    };

    frameId = requestAnimationFrame(tick);

    // Interactive 360 drag + wheel zoom + multi-touch pinch zoom
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;

    const getPinchDist = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      return Math.hypot(dx, dy);
    };

    const onDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      if (activePointers.size >= 2) {
        lastPinchDist = getPinchDist();
      }
    };

    const onMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size >= 2) {
        const pd = getPinchDist();
        if (pd !== null && lastPinchDist !== null) {
          const delta = lastPinchDist - pd;
          updateZoomState(distRef.current + delta * 0.012);
        }
        lastPinchDist = pd;
      } else {
        yawRef.current += dx * 0.016;
        pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + dy * 0.008, -0.35, 0.55);
      }
    };

    const onUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      updateZoomState(distRef.current + e.deltaY * 0.0028);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('wheel', onWheel);
      rigRef.current = null;
      renderer.dispose();
      if (dom.parentNode === mount) mount.removeChild(dom);
    };
  }, []);

  // React cleanly to live skin, armor, or held item updates
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    applySkinToRig(rig, skin);
  }, [skin]);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    applyArmorToRig(rig, armor);
  }, [armor]);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    while (rig.mainHandHolder.children.length > 0) {
      rig.mainHandHolder.remove(rig.mainHandHolder.children[0]);
    }
    const m = createHeldItemMesh(heldItem);
    if (m) rig.mainHandHolder.add(m);

    while (rig.offhandHolder.children.length > 0) {
      rig.offhandHolder.remove(rig.offhandHolder.children[0]);
    }
    const o = createHeldItemMesh(offhandItem);
    if (o) rig.offhandHolder.add(o);
  }, [heldItem, offhandItem]);

  return (
    <div
      className={`relative flex flex-col bg-gradient-to-b from-[#1e313d] via-[#15222b] to-[#0f181f] border border-stone-600/90 overflow-hidden select-none ${className}`}
    >
      {/* Top micro zoom/rotate controls */}
      <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={() => updateZoomState(distRef.current - 0.35)}
          aria-label="Zoom in character"
          title="Zoom In"
          className="w-6 h-6 bg-stone-900/80 hover:bg-stone-700 border border-stone-600 text-stone-200 flex items-center justify-center cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => updateZoomState(distRef.current + 0.35)}
          aria-label="Zoom out character"
          title="Zoom Out"
          className="w-6 h-6 bg-stone-900/80 hover:bg-stone-700 border border-stone-600 text-stone-200 flex items-center justify-center cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            yawRef.current += Math.PI / 2;
          }}
          aria-label="Rotate character 90 degrees"
          title="Rotate 90°"
          className="w-6 h-6 bg-stone-900/80 hover:bg-stone-700 border border-stone-600 text-amber-300 flex items-center justify-center cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Interactive 3D Character Canvas */}
      <div
        ref={mountRef}
        data-testid="inventory-character-preview"
        className="w-full flex-1 min-h-[160px] lg:min-h-[220px] cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D character preview — drag to rotate 360°, scroll or pinch to zoom"
      />

      <div className="px-2 py-1 bg-[#0c1318]/85 border-t border-stone-700/80 flex items-center justify-between text-[10px] text-stone-400">
        <span>Drag 360° · Pinch/Wheel Zoom</span>
        <span className="font-mono-num text-stone-300">{zoomPct}%</span>
      </div>
    </div>
  );
};
