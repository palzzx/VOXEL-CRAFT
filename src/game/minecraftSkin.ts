import * as THREE from 'three';
import { SkinConfig } from '../types/game';

export interface MinecraftSkinRegion {
  ox: number;
  oy: number;
  w: number;
  h: number;
  d: number;
}

export const MC_SKIN_REGIONS: Record<
  'head' | 'hat' | 'torso' | 'rightArm' | 'leftArm' | 'rightLeg' | 'leftLeg',
  MinecraftSkinRegion
> = {
  head: { ox: 0, oy: 0, w: 8, h: 8, d: 8 },
  hat: { ox: 32, oy: 0, w: 8, h: 8, d: 8 },
  torso: { ox: 16, oy: 16, w: 8, h: 12, d: 4 },
  rightArm: { ox: 40, oy: 16, w: 4, h: 12, d: 4 },
  leftArm: { ox: 32, oy: 48, w: 4, h: 12, d: 4 },
  rightLeg: { ox: 0, oy: 16, w: 4, h: 12, d: 4 },
  leftLeg: { ox: 16, oy: 48, w: 4, h: 12, d: 4 },
};

export function isValidMinecraftSkinSize(width: number, height: number): boolean {
  return width === 64 && (height === 64 || height === 32);
}

/**
 * Computes exact Minecraft 6-face pixel rectangles mapped onto Three.js BoxGeometry
 * face order: [+X (left side), -X (right side), +Y (top), -Y (bottom), +Z (back), -Z (front)].
 * Our CharacterRig faces -Z, so -Z is Front (face/chest) and +Z is Back.
 */
export function computeMinecraftBoxUVs(
  region: MinecraftSkinRegion,
  texW = 64,
  texH = 64
): number[] {
  const { ox, oy, w, h, d } = region;

  const rect = (px: number, py: number, rw: number, rh: number): [number, number, number, number] => {
    const eps = 0.05;
    const u0 = (px + eps) / texW;
    const u1 = (px + rw - eps) / texW;
    const v1 = 1 - (py + eps) / texH;
    const v0 = 1 - (py + rh - eps) / texH;
    return [u0, v0, u1, v1];
  };

  // Three.js BoxGeometry faces: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
  const faces: [number, number, number, number][] = [
    rect(ox + d + w, oy + d, d, h), // +X = character Left side
    rect(ox, oy + d, d, h), // -X = character Right side
    rect(ox + d, oy, w, d), // +Y = Top
    rect(ox + d + w, oy, w, d), // -Y = Bottom
    rect(ox + d + w + d, oy + d, w, h), // +Z = Back
    rect(ox + d, oy + d, w, h), // -Z = Front
  ];

  const uvs: number[] = [];
  for (const [u0, v0, u1, v1] of faces) {
    // BoxGeometry vertex UV order per face: TL, TR, BL, BR
    uvs.push(u0, v1, u1, v1, u0, v0, u1, v0);
  }
  return uvs;
}

export function applyMinecraftBoxUVs(
  geometry: THREE.BoxGeometry,
  region: MinecraftSkinRegion
): THREE.BoxGeometry {
  const uvs = computeMinecraftBoxUVs(region);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

/**
 * Generates a valid 64x64 Minecraft skin PNG data URL from a SkinConfig preset or template.
 */
export function generateSkinPngDataUrl(skin: SkinConfig): string {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  const fillBox = (
    region: MinecraftSkinRegion,
    frontHex: string,
    sideHex: string,
    topHex: string
  ) => {
    const { ox, oy, w, h, d } = region;
    ctx.fillStyle = topHex;
    ctx.fillRect(ox + d, oy, w, d);
    ctx.fillRect(ox + d + w, oy, w, d);

    ctx.fillStyle = sideHex;
    ctx.fillRect(ox, oy + d, d, h);
    ctx.fillRect(ox + d + w, oy + d, d, h);
    ctx.fillRect(ox + d + w + d, oy + d, w, h);

    ctx.fillStyle = frontHex;
    ctx.fillRect(ox + d, oy + d, w, h);
  };

  // Head
  fillBox(MC_SKIN_REGIONS.head, skin.skinColor, skin.skinColor, skin.hairColor);
  // Hair cap on front forehead + back + sides
  ctx.fillStyle = skin.hairColor;
  ctx.fillRect(8, 8, 8, 2);
  ctx.fillRect(0, 8, 8, 3);
  ctx.fillRect(16, 8, 8, 3);
  ctx.fillRect(24, 8, 8, 7);
  // Eyes on head front (x=8..16, y=8..16)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(9, 12, 1, 1);
  ctx.fillRect(14, 12, 1, 1);
  ctx.fillStyle = skin.eyeColor;
  ctx.fillRect(10, 12, 1, 1);
  ctx.fillRect(13, 12, 1, 1);
  // Subtle mouth
  ctx.fillStyle = '#8b5a42';
  ctx.fillRect(11, 14, 2, 1);

  // Torso
  fillBox(MC_SKIN_REGIONS.torso, skin.shirtColor, skin.shirtColor, skin.shirtColor);
  // Collar skin notch
  ctx.fillStyle = skin.skinColor;
  ctx.fillRect(23, 20, 2, 1);

  // Arms (top sleeve + lower skin)
  for (const armReg of [MC_SKIN_REGIONS.rightArm, MC_SKIN_REGIONS.leftArm]) {
    fillBox(armReg, skin.skinColor, skin.skinColor, skin.shirtColor);
    ctx.fillStyle = skin.shirtColor;
    ctx.fillRect(armReg.ox, armReg.oy + 4, 16, 6);
  }

  // Legs (pants + bottom shoes)
  for (const legReg of [MC_SKIN_REGIONS.rightLeg, MC_SKIN_REGIONS.leftLeg]) {
    fillBox(legReg, skin.pantsColor, skin.pantsColor, skin.pantsColor);
    ctx.fillStyle = skin.shoesColor;
    ctx.fillRect(legReg.ox, legReg.oy + 13, 16, 3);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Loads a user-selected PNG File, validates 64x64 or 64x32 dimensions,
 * upgrades legacy 64x32 skins to standard 64x64 layout, and returns a PNG data URL.
 */
export function importMinecraftSkinFile(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    if (!file.type.includes('png') && !file.name.toLowerCase().endsWith('.png')) {
      reject(new Error('Format file harus PNG (.png)'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file skin'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Gambar PNG tidak valid'));
      img.onload = () => {
        if (!isValidMinecraftSkinSize(img.width, img.height)) {
          reject(
            new Error(
              `Ukuran skin harus 64x64 atau 64x32 pixel (terdeteksi ${img.width}x${img.height})`
            )
          );
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(img, 0, 0);

        // Upgrade legacy 64x32 skins by mirroring Right Arm/Leg into Left Arm/Leg slots
        if (img.height === 32) {
          // Right Leg (0,16, 16x16) -> Left Leg (16,48)
          ctx.drawImage(canvas, 0, 16, 16, 16, 16, 48, 16, 16);
          // Right Arm (40,16, 16x16) -> Left Arm (32,48)
          ctx.drawImage(canvas, 40, 16, 16, 16, 32, 48, 16, 16);
        }

        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: img.width,
          height: img.height,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
