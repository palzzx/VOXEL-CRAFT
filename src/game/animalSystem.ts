import * as THREE from 'three';
import { AnimalSpecies, ItemId } from '../types/game';
import { WATER_LEVEL } from './constants';
import { getAnimalDrops } from './survival';
import { soundEngine } from './audio';
import { classifyMobStep } from './movement';

export interface WorldAnimal {
  id: number;
  species: AnimalSpecies;
  name: string;
  mesh: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group | null;
  legs: THREE.Object3D[];
  wings: THREE.Object3D[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  tamed: boolean;
  sitting: boolean;
  sleeping: boolean;
  fleeTimer: number;
  hurtFlashTimer: number;
  dead: boolean;
  deathTimer: number; // Counts up to 2.0s while body lies fallen, then spawns drops!
  deathFallDir: number;
  stateTimer: number;
  behavior: 'idle' | 'walk' | 'graze' | 'roll' | 'perch';
  eggTimer: number;
  soundTimer: number;
  homePos: THREE.Vector3;
  phaseOffset: number;
}

const SPECIES_LABELS: Record<AnimalSpecies, string> = {
  cow: 'Cow',
  sheep: 'Sheep',
  chicken: 'Chicken',
  pig: 'Pig',
  horse: 'Horse',
  cat: 'Cat',
  dog: 'Dog',
  fish: 'River Fish',
  bird: 'Songbird',
  butterfly: 'Forest Butterfly',
  bee: 'Honey Bee',
};

const SPECIES_HP: Record<AnimalSpecies, number> = {
  cow: 18,
  sheep: 14,
  chicken: 8,
  pig: 14,
  horse: 24,
  cat: 12,
  dog: 16,
  fish: 6,
  bird: 6,
  butterfly: 4,
  bee: 4,
};

const animalTexCache = new Map<string, THREE.CanvasTexture>();

function makePixelTex(
  key: string,
  size: number,
  painter: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = animalTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  painter(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  animalTexCache.set(key, tex);
  return tex;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function getAnimalTexture(kind: string): THREE.CanvasTexture | null {
  switch (kind) {
    case 'cow_hide':
      return makePixelTex('cow_hide', 32, (ctx, s) => {
        ctx.fillStyle = '#f3efe6';
        ctx.fillRect(0, 0, s, s);
        // Subtle cream shading noise
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const n = hash2d(x, y, 11);
            if (n > 0.72) {
              ctx.fillStyle = '#e6dfd2';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        // Organic Holstein charcoal patches
        ctx.fillStyle = '#26211e';
        const blobs: [number, number, number, number][] = [
          [2, 3, 9, 8],
          [16, 1, 11, 9],
          [8, 16, 12, 10],
          [22, 18, 8, 9],
          [0, 22, 6, 8],
        ];
        for (const [bx, by, bw, bh] of blobs) {
          for (let y = by; y < by + bh; y++) {
            for (let x = bx; x < bx + bw; x++) {
              const dx = (x - (bx + bw * 0.5)) / (bw * 0.52);
              const dy = (y - (by + bh * 0.5)) / (bh * 0.52);
              if (dx * dx + dy * dy + (hash2d(x, y, 3) - 0.5) * 0.38 < 1) {
                ctx.fillRect(x % s, y % s, 1, 1);
              }
            }
          }
        }
      });
    case 'sheep_wool':
      return makePixelTex('sheep_wool', 32, (ctx, s) => {
        ctx.fillStyle = '#f5f2ea';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y += 2) {
          for (let x = 0; x < s; x += 2) {
            const n = hash2d(x, y, 21);
            ctx.fillStyle = n < 0.28 ? '#ded9cc' : n < 0.6 ? '#ebe7dd' : '#fcfaf4';
            ctx.fillRect(x, y, 2, 2);
            if (n > 0.78) {
              ctx.fillStyle = '#d4cec0';
              ctx.fillRect(x + 1, y + 1, 1, 1);
            }
          }
        }
      });
    case 'pig_skin':
      return makePixelTex('pig_skin', 32, (ctx, s) => {
        ctx.fillStyle = '#f0a3aa';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const n = hash2d(x, y, 31);
            if (n < 0.2) {
              ctx.fillStyle = '#e08993';
              ctx.fillRect(x, y, 1, 1);
            } else if (n > 0.84) {
              ctx.fillStyle = '#f7bac0';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    case 'chicken_feather':
      return makePixelTex('chicken_feather', 32, (ctx, s) => {
        ctx.fillStyle = '#faf8f2';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y += 2) {
          for (let x = 0; x < s; x += 2) {
            const n = hash2d(x, y, 41);
            if (n < 0.25) {
              ctx.fillStyle = '#e8e3d6';
              ctx.fillRect(x, y, 2, 1);
            } else if (n > 0.8) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(x, y, 2, 2);
            }
          }
        }
      });
    case 'horse_coat':
      return makePixelTex('horse_coat', 32, (ctx, s) => {
        ctx.fillStyle = '#824623';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const n = hash2d(x, y, 51);
            if (n < 0.24) {
              ctx.fillStyle = '#6b3719';
              ctx.fillRect(x, y, 1, 1);
            } else if (n > 0.8) {
              ctx.fillStyle = '#99572f';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    case 'dog_coat':
      return makePixelTex('dog_coat', 32, (ctx, s) => {
        ctx.fillStyle = '#d49a52';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const n = hash2d(x, y, 61);
            if (n < 0.22) {
              ctx.fillStyle = '#ba803d';
              ctx.fillRect(x, y, 1, 1);
            } else if (n > 0.82) {
              ctx.fillStyle = '#e5b36d';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    case 'cat_tabby':
      return makePixelTex('cat_tabby', 32, (ctx, s) => {
        ctx.fillStyle = '#df8034';
        ctx.fillRect(0, 0, s, s);
        // Classic ginger tabby stripes
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const stripe = ((x + Math.floor(Math.sin(y * 0.35) * 2)) % 6) < 2;
            const n = hash2d(x, y, 71);
            if (stripe && n > 0.15) {
              ctx.fillStyle = '#a84f18';
              ctx.fillRect(x, y, 1, 1);
            } else if (n > 0.85) {
              ctx.fillStyle = '#f09c4d';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    case 'fish_scales':
      return makePixelTex('fish_scales', 32, (ctx, s) => {
        // Olive-teal upper back, silver scales, coral trout stripe
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const band = y / s;
            const n = hash2d(x, y, 81);
            if (band < 0.34) ctx.fillStyle = n > 0.7 ? '#3d634b' : '#4f7a5e';
            else if (band < 0.56) ctx.fillStyle = n > 0.65 ? '#e88868' : '#d66e4f';
            else ctx.fillStyle = n > 0.5 ? '#c7d2d9' : '#aebbc4';
            ctx.fillRect(x, y, 1, 1);
            if (n < 0.08 && band < 0.65) {
              ctx.fillStyle = '#25332b';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    case 'bee_stripes':
      return makePixelTex('bee_stripes', 16, (ctx, s) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            const isDark = Math.floor(x / 3) % 2 === 1;
            const n = hash2d(x, y, 91);
            ctx.fillStyle = isDark
              ? n > 0.75
                ? '#2d2926'
                : '#1c1816'
              : n > 0.7
                ? '#ffd23f'
                : '#e8ad1c';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      });
    case 'butterfly_wing':
      return makePixelTex('butterfly_wing', 32, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const grid = [
          '................................',
          '....BBBBBBBB....................',
          '..BBWWWWWWWWBBB.................',
          '.BBWBBWWWWWWBBBB................',
          '.BWBBOOOOOOOBBBBB...............',
          '.BBOOOOOOOOOOBBBBB..............',
          '.BBOOOOOOBOOOOBBBB..............',
          '.BBOOOOOOBOOOOOBBB..............',
          '.BBOOOOOOOBOOOOBBB..............',
          '.BBWOOOOOOBOOOOOBB..............',
          '..BBOOOOOOOBOOOOBB..............',
          '..BBWOOOOOOBOOOOBB..............',
          '...BBBOOOOOBBOOBBB..............',
          '...BBBBBBBBBBBBBB...............',
          '....BBBBBBBBBBBB................',
          '.....BBBOOOOOBB.................',
          '....BBBOOOOOOOBB................',
          '...BBBOOOOOOOOBB................',
          '..BBWOOOOOBOOOBB................',
          '..BBOOOOOOBOOOBB................',
          '..BBOOOOOOBBOOBB................',
          '..BBWOOOOOOOBBB.................',
          '...BBOOOOOOOBB..................',
          '...BBWOOOOOBBB..................',
          '....BBWBBBBBB...................',
          '.....BBBBBBB....................',
          '................................',
          '................................',
          '................................',
          '................................',
          '................................',
          '................................',
        ];
        const pal: Record<string, string> = {
          B: '#1a1718',
          O: '#f57e16',
          W: '#fff4d6',
        };
        for (let y = 0; y < 32; y++) {
          const row = grid[y] || '';
          for (let x = 0; x < 32; x++) {
            const ch = row[x];
            if (ch && pal[ch]) {
              ctx.fillStyle = pal[ch];
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      });
    default:
      return null;
  }
}

export function createAnimalMesh(species: AnimalSpecies): {
  mesh: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group | null;
  legs: THREE.Object3D[];
  wings: THREE.Object3D[];
} {
  const g = new THREE.Group();
  const headPivot = new THREE.Group();
  let tailPivot: THREE.Group | null = null;
  const legs: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];

  const mat = (color: number, roughness = 0.85, texKey?: string) => {
    const map = texKey ? getAnimalTexture(texKey) : null;
    return new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : color,
      map: map ?? null,
      roughness,
      metalness: 0.02,
    });
  };

  const addDetailedEyes = (
    parent: THREE.Group,
    xOff: number,
    y: number,
    z: number,
    irisHex = 0x161618,
    hasSclera = true,
    eyeScale = 1
  ) => {
    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfafafa });
    const irisMat = new THREE.MeshBasicMaterial({ color: irisHex });
    for (const s of [-1, 1]) {
      if (hasSclera) {
        const sc = new THREE.Mesh(
          new THREE.BoxGeometry(0.08 * eyeScale, 0.055 * eyeScale, 0.025),
          scleraMat
        );
        sc.position.set(s * xOff, y, z);
        parent.add(sc);
      }
      const iris = new THREE.Mesh(
        new THREE.BoxGeometry(0.048 * eyeScale, 0.05 * eyeScale, 0.03),
        irisMat
      );
      iris.position.set(s * (hasSclera ? xOff - s * 0.008 : xOff), y, z - 0.004);
      parent.add(iris);
    }
  };

  const addNostrils = (parent: THREE.Group, xSpread: number, y: number, z: number, color = 0x452229) => {
    const nMat = new THREE.MeshBasicMaterial({ color });
    for (const s of [-1, 1]) {
      const n = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.02), nMat);
      n.position.set(s * xSpread, y, z);
      parent.add(n);
    }
  };

  if (species === 'cow') {
    const hideMat = mat(0xf3efe6, 0.88, 'cow_hide');
    const darkMat = mat(0x282320, 0.88);
    const muzzleMat = mat(0xe8aeb2, 0.82);
    const hoofMat = mat(0x221f1d, 0.72);
    const hornMat = mat(0xe0d6be, 0.55);

    const legH = 0.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.6, 1.12), hideMat);
    body.position.y = legH + 0.3;
    body.castShadow = true;
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.34), hideMat);
    shoulder.position.set(0, legH + 0.33, -0.34);
    shoulder.castShadow = true;
    const udder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.26), mat(0xf0b8c0, 0.8));
    udder.position.set(0, legH - 0.02, 0.24);
    g.add(body, shoulder, udder);

    // Sloped cow neck & textured head
    headPivot.position.set(0, legH + 0.44, -0.54);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.26), hideMat);
    neck.position.set(0, 0.02, -0.06);
    neck.rotation.x = 0.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.42), hideMat);
    head.position.set(0, 0.08, -0.25);
    head.castShadow = true;
    // Broad pinkish dairy muzzle + nostrils
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.19, 0.16), muzzleMat);
    muzzle.position.set(0, -0.04, -0.49);
    headPivot.add(neck, head, muzzle);
    addNostrils(headPivot, 0.09, -0.02, -0.575, 0x5c2e34);
    addDetailedEyes(headPivot, 0.16, 0.14, -0.465, 0x1b1512, true, 1.05);

    // Curved horns & outward ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.07), darkMat);
      ear.position.set(s * 0.28, 0.18, -0.2);
      ear.rotation.z = -s * 0.22;
      const hornBase = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.075), hornMat);
      hornBase.position.set(s * 0.19, 0.32, -0.2);
      hornBase.rotation.z = -s * 0.25;
      const hornTip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.055), darkMat);
      hornTip.position.set(s * 0.22, 0.41, -0.22);
      headPivot.add(ear, hornBase, hornTip);
    }
    g.add(headPivot);

    // Tail with dark tufted tip
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, legH + 0.54, 0.56);
    const tailStem = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.38, 0.065), hideMat);
    tailStem.position.set(0, -0.19, 0.03);
    const tailTuft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.11), darkMat);
    tailTuft.position.set(0, -0.41, 0.04);
    tailPivot.add(tailStem, tailTuft);
    g.add(tailPivot);

    const legCoords: [number, number][] = [
      [-0.21, -0.38],
      [0.21, -0.38],
      [-0.21, 0.38],
      [0.21, 0.38],
    ];
    for (const [lx, lz] of legCoords) {
      const lp = new THREE.Group();
      lp.position.set(lx, legH, lz);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, legH - 0.1, 0.17), hideMat);
      upper.position.y = -(legH - 0.1) * 0.5;
      upper.castShadow = true;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.19), hoofMat);
      hoof.position.y = -legH + 0.05;
      lp.add(upper, hoof);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'sheep') {
    const woolMat = mat(0xf5f2ea, 0.96, 'sheep_wool');
    const faceMat = mat(0xdecab2, 0.85);
    const earMat = mat(0xc7af95, 0.88);
    const hoofMat = mat(0x3a322d, 0.8);

    const legH = 0.44;
    const fleece = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 1.02), woolMat);
    fleece.position.y = legH + 0.31;
    fleece.castShadow = true;
    const neckFleece = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.3), woolMat);
    neckFleece.position.set(0, legH + 0.36, -0.44);
    g.add(fleece, neckFleece);

    headPivot.position.set(0, legH + 0.46, -0.54);
    const crownWool = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.28), woolMat);
    crownWool.position.set(0, 0.24, -0.14);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.36), faceMat);
    face.position.set(0, 0.06, -0.18);
    face.castShadow = true;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), faceMat);
    muzzle.position.set(0, -0.02, -0.39);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), mat(0x6e5549));
    nose.position.set(0, 0.0, -0.465);
    headPivot.add(crownWool, face, muzzle, nose);
    addDetailedEyes(headPivot, 0.13, 0.1, -0.365, 0x1b1815, true, 0.9);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.07), earMat);
      ear.position.set(s * 0.23, 0.12, -0.14);
      ear.rotation.z = -s * 0.4;
      headPivot.add(ear);
    }
    g.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, legH + 0.42, 0.52);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), woolMat);
    tail.position.set(0, -0.05, 0.06);
    tailPivot.add(tail);
    g.add(tailPivot);

    for (const [lx, lz] of [
      [-0.22, -0.32],
      [0.22, -0.32],
      [-0.22, 0.32],
      [0.22, 0.32],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, legH, lz);
      const woolLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), woolMat);
      woolLeg.position.y = -0.08;
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.13, legH - 0.14, 0.13), faceMat);
      lower.position.y = -(legH + 0.02) * 0.5;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.15), hoofMat);
      hoof.position.y = -legH + 0.04;
      lp.add(woolLeg, lower, hoof);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'pig') {
    const skinMat = mat(0xf0a3aa, 0.78, 'pig_skin');
    const snoutMat = mat(0xe87b89, 0.75);
    const hoofMat = mat(0x573b3e, 0.75);

    const legH = 0.32;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.96), skinMat);
    body.position.y = legH + 0.26;
    body.castShadow = true;
    g.add(body);

    headPivot.position.set(0, legH + 0.34, -0.46);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.4), skinMat);
    head.position.set(0, 0.05, -0.18);
    head.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), snoutMat);
    snout.position.set(0, -0.02, -0.42);
    headPivot.add(head, snout);
    addNostrils(headPivot, 0.055, -0.01, -0.495, 0x5c222a);
    addDetailedEyes(headPivot, 0.14, 0.11, -0.385, 0x161616, true, 0.95);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.07), snoutMat);
      ear.position.set(s * 0.19, 0.21, -0.14);
      ear.rotation.z = -s * 0.45;
      ear.rotation.x = 0.25;
      headPivot.add(ear);
    }
    g.add(headPivot);

    // Curly pig tail
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, legH + 0.4, 0.49);
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), snoutMat);
    t1.position.set(0, 0.03, 0.04);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), snoutMat);
    t2.position.set(0.03, 0.07, 0.08);
    tailPivot.add(t1, t2);
    g.add(tailPivot);

    for (const [lx, lz] of [
      [-0.2, -0.3],
      [0.2, -0.3],
      [-0.2, 0.3],
      [0.2, 0.3],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, legH, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, legH - 0.07, 0.16), skinMat);
      leg.position.y = -(legH - 0.07) * 0.5;
      leg.castShadow = true;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.18), hoofMat);
      hoof.position.y = -legH + 0.035;
      lp.add(leg, hoof);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'horse') {
    const coatMat = mat(0x824623, 0.78, 'horse_coat');
    const maneMat = mat(0x211711, 0.88);
    const blazeMat = mat(0xf7f2e8, 0.85);
    const muzzleMat = mat(0x47281a, 0.82);
    const hoofMat = mat(0x26201d, 0.7);

    const legH = 0.74;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 1.38), coatMat);
    body.position.y = legH + 0.31;
    body.castShadow = true;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 0.3), coatMat);
    chest.position.set(0, legH + 0.34, -0.58);
    g.add(body, chest);

    // Arched neck & black mane ridge
    headPivot.position.set(0, legH + 0.56, -0.62);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.58, 0.34), coatMat);
    neck.position.set(0, 0.24, -0.06);
    neck.rotation.x = 0.35;
    neck.castShadow = true;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.12), maneMat);
    mane.position.set(0, 0.28, 0.1);
    mane.rotation.x = 0.35;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.48), coatMat);
    head.position.set(0, 0.44, -0.28);
    head.rotation.x = 0.25;
    head.castShadow = true;
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.36), blazeMat);
    blaze.position.set(0, 0.57, -0.31);
    blaze.rotation.x = 0.25;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.18), muzzleMat);
    muzzle.position.set(0, 0.36, -0.52);
    muzzle.rotation.x = 0.25;
    headPivot.add(neck, mane, head, blaze, muzzle);
    addNostrils(headPivot, 0.065, 0.37, -0.61, 0x1a110d);
    addDetailedEyes(headPivot, 0.145, 0.48, -0.34, 0x1a130e, true, 0.9);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, 0.07), coatMat);
      ear.position.set(s * 0.11, 0.64, -0.14);
      headPivot.add(ear);
    }
    g.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, legH + 0.54, 0.7);
    const tailTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), maneMat);
    tailTop.position.set(0, -0.06, 0.08);
    tailTop.rotation.x = 0.35;
    const tailFlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.11), maneMat);
    tailFlow.position.set(0, -0.34, 0.14);
    tailPivot.add(tailTop, tailFlow);
    g.add(tailPivot);

    for (const [lx, lz, isHind] of [
      [-0.2, -0.48, false],
      [0.2, -0.48, false],
      [-0.2, 0.48, true],
      [0.2, 0.48, true],
    ] as [number, number, boolean][]) {
      const lp = new THREE.Group();
      lp.position.set(lx, legH, lz);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.38, 0.2), coatMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      const cannon = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, legH - 0.46, 0.14),
        isHind ? blazeMat : coatMat
      );
      cannon.position.y = -0.38 - (legH - 0.46) * 0.5;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.17), hoofMat);
      hoof.position.y = -legH + 0.045;
      lp.add(thigh, cannon, hoof);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'chicken') {
    const featherMat = mat(0xfaf8f2, 0.88, 'chicken_feather');
    const wingMat = mat(0xede8dc, 0.88, 'chicken_feather');
    const beakMat = mat(0xf2a924, 0.68);
    const combMat = mat(0xd42c2c, 0.72);
    const legMat = mat(0xe89b1e, 0.75);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.44), featherMat);
    body.position.y = 0.36;
    body.castShadow = true;
    const breast = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.16), featherMat);
    breast.position.set(0, 0.35, -0.2);
    g.add(body, breast);

    // Fanned chicken tail feathers
    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.44, 0.22);
    const tailFan = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.12), wingMat);
    tailFan.position.set(0, 0.08, 0.05);
    tailFan.rotation.x = -0.4;
    tailPivot.add(tailFan);
    g.add(tailPivot);

    headPivot.position.set(0, 0.48, -0.18);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), featherMat);
    head.position.set(0, 0.1, -0.06);
    head.castShadow = true;
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.13), beakMat);
    beak.position.set(0, 0.07, -0.22);
    const wattle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.07), combMat);
    wattle.position.set(0, 0.0, -0.19);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.15), combMat);
    comb.position.set(0, 0.25, -0.06);
    headPivot.add(head, beak, wattle, comb);
    addDetailedEyes(headPivot, 0.09, 0.12, -0.185, 0x161616, true, 0.75);
    g.add(headPivot);

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.32), wingMat);
      wing.position.set(s * 0.21, 0.37, 0.01);
      g.add(wing);
      wings.push(wing);

      const lp = new THREE.Group();
      lp.position.set(s * 0.09, 0.22, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), legMat);
      leg.position.y = -0.1;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.12), legMat);
      foot.position.set(0, -0.205, -0.03);
      lp.add(leg, foot);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'dog') {
    const coatMat = mat(0xd49a52, 0.85, 'dog_coat');
    const creamMat = mat(0xf5e5c4, 0.88);
    const earMat = mat(0x8f5b32, 0.88);
    const collarMat = mat(0xcf2f2f, 0.7);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.66), coatMat);
    body.position.y = 0.39;
    body.castShadow = true;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.22), creamMat);
    chest.position.set(0, 0.38, -0.28);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.07, 0.1), collarMat);
    collar.position.set(0, 0.52, -0.32);
    g.add(body, chest, collar);

    headPivot.position.set(0, 0.52, -0.34);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.28), coatMat);
    head.position.set(0, 0.06, -0.12);
    head.castShadow = true;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.16), creamMat);
    muzzle.position.set(0, 0.0, -0.3);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), mat(0x1a1716, 0.35));
    nose.position.set(0, 0.04, -0.385);
    headPivot.add(head, muzzle, nose);
    addDetailedEyes(headPivot, 0.09, 0.1, -0.265, 0x261a12, true, 0.85);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.09), earMat);
      ear.position.set(s * 0.17, 0.07, -0.12);
      ear.rotation.z = -s * 0.18;
      headPivot.add(ear);
    }
    g.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.48, 0.33);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.34), coatMat);
    tail.position.set(0, 0.09, 0.15);
    tail.rotation.x = 0.52;
    tailPivot.add(tail);
    g.add(tailPivot);

    for (const [lx, lz] of [
      [-0.11, -0.22],
      [0.11, -0.22],
      [-0.11, 0.22],
      [0.11, 0.22],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.25, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.19, 0.105), coatMat);
      leg.position.y = -0.095;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.125), creamMat);
      paw.position.set(0, -0.22, -0.01);
      lp.add(leg, paw);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'cat') {
    const tabbyMat = mat(0xdf8034, 0.85, 'cat_tabby');
    const creamMat = mat(0xfaf0dc, 0.88);
    const pinkMat = mat(0xf2a2ad, 0.78);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.58), tabbyMat);
    body.position.y = 0.34;
    body.castShadow = true;
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.16), creamMat);
    bib.position.set(0, 0.33, -0.24);
    g.add(body, bib);

    headPivot.position.set(0, 0.44, -0.29);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), tabbyMat);
    head.position.set(0, 0.05, -0.1);
    head.castShadow = true;
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), creamMat);
    muzzle.position.set(0, -0.01, -0.23);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.025), pinkMat);
    nose.position.set(0, 0.02, -0.275);
    headPivot.add(head, muzzle, nose);
    addDetailedEyes(headPivot, 0.08, 0.075, -0.225, 0x2e9e44, true, 0.85);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.06), tabbyMat);
      ear.position.set(s * 0.09, 0.21, -0.08);
      const innerEar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.02), pinkMat);
      innerEar.position.set(s * 0.09, 0.2, -0.112);
      headPivot.add(ear, innerEar);
    }
    g.add(headPivot);

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.42, 0.28);
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.22), tabbyMat);
    t1.position.set(0, 0.08, 0.09);
    t1.rotation.x = 0.65;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), creamMat);
    t2.position.set(0, 0.22, 0.18);
    tailPivot.add(t1, t2);
    g.add(tailPivot);

    for (const [lx, lz] of [
      [-0.085, -0.2],
      [0.085, -0.2],
      [-0.085, 0.2],
      [0.085, 0.2],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.22, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.17, 0.085), tabbyMat);
      leg.position.y = -0.085;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.1), creamMat);
      paw.position.set(0, -0.195, -0.01);
      lp.add(leg, paw);
      g.add(lp);
      legs.push(lp);
    }
  } else if (species === 'fish') {
    const scaleMat = mat(0x7aa08e, 0.32, 'fish_scales');
    const finMat = mat(0xd99268, 0.45);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.44), scaleMat);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), scaleMat);
    snout.position.z = -0.26;
    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.18), finMat);
    dorsal.position.set(0, 0.15, 0.02);
    g.add(body, snout, dorsal);

    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.09), finMat);
      pec.position.set(s * 0.1, -0.04, -0.08);
      pec.rotation.z = s * 0.45;
      g.add(pec);
    }

    tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, 0.22);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.16), finMat);
    fin.position.z = 0.08;
    tailPivot.add(fin);
    g.add(tailPivot);
    addDetailedEyes(g, 0.068, 0.03, -0.22, 0x111111, true, 0.7);
  } else if (species === 'bird') {
    const blueMat = mat(0x2c6cb0, 0.72);
    const breastMat = mat(0xd96c38, 0.78);
    const wingMat = mat(0x4b8ad1, 0.75);
    const beakMat = mat(0xf0b22e, 0.6);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.26), blueMat);
    const breast = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.11, 0.18), breastMat);
    breast.position.set(0, -0.035, -0.04);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.15), blueMat);
    head.position.set(0, 0.06, -0.14);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.1), beakMat);
    beak.position.set(0, 0.04, -0.25);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.16), wingMat);
    tail.position.set(0, 0.03, 0.19);
    tail.rotation.x = 0.22;
    g.add(body, breast, head, beak, tail);
    addDetailedEyes(g, 0.065, 0.075, -0.19, 0x111111, true, 0.6);

    const wingGeo = new THREE.BoxGeometry(0.26, 0.025, 0.16);
    for (const s of [-1, 1]) {
      const wp = new THREE.Group();
      wp.position.set(s * 0.085, 0.05, 0);
      const wm = new THREE.Mesh(wingGeo, wingMat);
      wm.position.x = s * 0.13;
      wp.add(wm);
      g.add(wp);
      wings.push(wp);
    }
  } else if (species === 'bee') {
    const beeMat = mat(0xf5c428, 0.78, 'bee_stripes');
    const darkMat = mat(0x211d1b, 0.82);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.25), beeMat);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.1), darkMat);
    head.position.set(0, -0.01, -0.15);
    const stinger = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), darkMat);
    stinger.position.set(0, -0.01, 0.15);
    g.add(body, head, stinger);

    for (const s of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.06), darkMat);
      ant.position.set(s * 0.045, 0.08, -0.2);
      g.add(ant);
    }

    const wingGeo = new THREE.BoxGeometry(0.22, 0.015, 0.16);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xe6f7ff,
      transparent: true,
      opacity: 0.72,
      roughness: 0.3,
    });
    for (const s of [-1, 1]) {
      const wp = new THREE.Group();
      wp.position.set(s * 0.08, 0.08, -0.02);
      const wm = new THREE.Mesh(wingGeo, wingMat);
      wm.position.x = s * 0.11;
      wp.add(wm);
      g.add(wp);
      wings.push(wp);
    }
  } else {
    // Monarch Butterfly with detailed wing sprite texture
    const darkMat = mat(0x211d1c, 0.7);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.2), darkMat);
    g.add(body);
    for (const s of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.07), darkMat);
      ant.position.set(s * 0.025, 0.035, -0.12);
      g.add(ant);
    }

    const wingTex = getAnimalTexture('butterfly_wing');
    const wingMat = new THREE.MeshStandardMaterial({
      color: wingTex ? 0xffffff : 0xf57e16,
      map: wingTex ?? null,
      alphaTest: 0.35,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.5,
    });
    const wingGeo = new THREE.PlaneGeometry(0.32, 0.32);
    wingGeo.rotateX(-Math.PI / 2);

    for (const s of [-1, 1]) {
      const wp = new THREE.Group();
      wp.position.set(s * 0.025, 0.02, 0);
      const wm = new THREE.Mesh(wingGeo, wingMat);
      wm.position.x = s * 0.16;
      if (s === -1) wm.scale.x = -1;
      wp.add(wm);
      g.add(wp);
      wings.push(wp);
    }
  }

  return { mesh: g, headPivot, tailPivot, legs, wings };
}

export class AnimalSystem {
  public animals: WorldAnimal[] = [];
  private nextId = 1;
  private parentGroup: THREE.Group;

  constructor(scene: THREE.Scene) {
    this.parentGroup = new THREE.Group();
    scene.add(this.parentGroup);
  }

  public clear() {
    for (const a of this.animals) {
      this.parentGroup.remove(a.mesh);
    }
    this.animals = [];
  }

  public clearAll() {
    this.clear();
  }

  public spawnInitialPopulation(getTerrainHeight: (x: number, z: number) => number) {
    this.clear();

    const landSpawns: { species: AnimalSpecies; x: number; z: number }[] = [
      { species: 'cow', x: 8, z: -8 },
      { species: 'cow', x: 11, z: -6 },
      { species: 'sheep', x: -9, z: -7 },
      { species: 'sheep', x: -12, z: -9 },
      { species: 'chicken', x: 5, z: -12 },
      { species: 'chicken', x: 7, z: -14 },
      { species: 'pig', x: -7, z: 9 },
      { species: 'pig', x: -10, z: 11 },
      { species: 'horse', x: -16, z: -16 },
      { species: 'dog', x: -4, z: -4 },
      { species: 'cat', x: 4, z: -4 },
      { species: 'bird', x: 6, z: -10 },
      { species: 'bird', x: -12, z: 6 },
      { species: 'butterfly', x: 10, z: 8 },
      { species: 'butterfly', x: -6, z: 14 },
      { species: 'bee', x: 12, z: -12 },
      { species: 'bee', x: -14, z: 4 },
    ];

    for (const s of landSpawns) {
      const y = getTerrainHeight(s.x, s.z) + 1;
      const flyOffset =
        s.species === 'bird' ? 6 : s.species === 'butterfly' || s.species === 'bee' ? 1.8 : 0;
      this.spawnAnimal(s.species, new THREE.Vector3(s.x + 0.5, y + flyOffset, s.z + 0.5));
    }

    // School of fish in the scenic lake (~x:28, z:6)
    for (let i = 0; i < 6; i++) {
      this.spawnAnimal(
        'fish',
        new THREE.Vector3(26 + (i % 3) * 2.5, WATER_LEVEL - 1.2, 4 + Math.floor(i / 3) * 2.5)
      );
    }
  }

  public spawnAnimal(species: AnimalSpecies, pos: THREE.Vector3): WorldAnimal {
    const built = createAnimalMesh(species);
    built.mesh.position.copy(pos);
    const id = this.nextId++;
    built.mesh.userData = { animalId: id };
    built.mesh.traverse((child) => {
      child.userData = { animalId: id };
    });

    const animal: WorldAnimal = {
      id,
      species,
      name: SPECIES_LABELS[species],
      mesh: built.mesh,
      headPivot: built.headPivot,
      tailPivot: built.tailPivot,
      legs: built.legs,
      wings: built.wings,
      position: pos.clone(),
      velocity: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: SPECIES_HP[species],
      maxHp: SPECIES_HP[species],
      tamed: false,
      sitting: false,
      sleeping: false,
      fleeTimer: 0,
      hurtFlashTimer: 0,
      dead: false,
      deathTimer: 0,
      deathFallDir: Math.random() > 0.5 ? 1 : -1,
      stateTimer: 1 + Math.random() * 3,
      behavior: 'idle',
      eggTimer: 22 + Math.random() * 25,
      soundTimer: 4 + Math.random() * 10,
      homePos: pos.clone(),
      phaseOffset: Math.random() * Math.PI * 2,
    };

    this.parentGroup.add(built.mesh);
    this.animals.push(animal);
    return animal;
  }

  public getAnimalById(id: number): WorldAnimal | undefined {
    return this.animals.find((a) => a.id === id);
  }

  public hitAnimal(
    id: number,
    damage: number,
    attackerPos: THREE.Vector3
  ): { killed: boolean; animalName: string } | null {
    const a = this.getAnimalById(id);
    if (!a || a.dead) return null;

    a.hp = Math.max(0, a.hp - damage);
    a.hurtFlashTimer = 0.25;
    a.sitting = false;
    a.sleeping = false;
    soundEngine.playAnimalSound(a.species, true);

    // Knockback away from player
    const away = a.position.clone().sub(attackerPos);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    away.normalize();
    a.velocity.x = away.x * 5.2;
    a.velocity.z = away.z * 5.2;
    a.velocity.y = 3.2;

    if (a.hp <= 0) {
      // Realistic fallen body for 2 seconds before turning into drops!
      a.dead = true;
      a.deathTimer = 0;
      return { killed: true, animalName: a.name };
    } else {
      a.fleeTimer = 4.5;
      a.yaw = Math.atan2(-away.x, -away.z);
      return { killed: false, animalName: a.name };
    }
  }

  public interactAnimal(id: number, heldItem: ItemId | null): string | null {
    const a = this.getAnimalById(id);
    if (!a || a.dead) return null;

    if (a.species === 'cat' || a.species === 'dog') {
      if (!a.tamed && (heldItem === 'raw_beef' || heldItem === 'steak' || heldItem === 'raw_chicken' || heldItem === 'raw_pork')) {
        a.tamed = true;
        a.sitting = false;
        soundEngine.playAnimalSound(a.species, false);
        return `Tamed ${a.name}! It will follow you.`;
      }
      if (a.tamed) {
        if (a.sitting) {
          a.sitting = false;
          a.sleeping = false;
          return `${a.name} is following you`;
        } else {
          a.sitting = true;
          return `${a.name} is sitting`;
        }
      }
    }

    soundEngine.playAnimalSound(a.species, false);
    return `Petted ${a.name}`;
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    isNight: boolean,
    getGroundY: (x: number, z: number, currentY?: number) => number,
    onSpawnDrop: (item: ItemId, count: number, pos: THREE.Vector3) => void
  ) {
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];

      // Hurt red emissive flash
      if (a.hurtFlashTimer > 0) {
        a.hurtFlashTimer = Math.max(0, a.hurtFlashTimer - dt);
        a.mesh.traverse((c) => {
          const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m && m.emissive) {
            m.emissive.setHex(a.hurtFlashTimer > 0 ? 0xcc2222 : 0x000000);
          }
        });
      }

      // Death state: fall sideways onto ground, stay 2 seconds, then drop items!
      if (a.dead) {
        a.deathTimer += dt;
        const fallT = Math.min(1, a.deathTimer / 0.35);
        a.mesh.rotation.z = fallT * (Math.PI / 2) * a.deathFallDir;
        const gy = getGroundY(a.position.x, a.position.z);
        a.position.y = THREE.MathUtils.lerp(a.position.y, gy + 0.15, Math.min(1, dt * 10));
        a.mesh.position.copy(a.position);

        if (a.deathTimer >= 2.0) {
          const drops = getAnimalDrops(a.species);
          for (const d of drops) {
            onSpawnDrop(d.item, d.count, a.position.clone().add(new THREE.Vector3(0, 0.4, 0)));
          }
          this.parentGroup.remove(a.mesh);
          this.animals.splice(i, 1);
        }
        continue;
      }

      // Periodic ambient animal sounds when close to player
      const distToPlayer = a.position.distanceTo(playerPos);
      a.soundTimer -= dt;
      if (a.soundTimer <= 0) {
        a.soundTimer = 4 + Math.random() * 8;
        if (distToPlayer < 24) soundEngine.playAnimalSound(a.species, false);
      }

      // Chicken lays eggs occasionally!
      if (a.species === 'chicken') {
        a.eggTimer -= dt;
        if (a.eggTimer <= 0) {
          a.eggTimer = 35 + Math.random() * 25;
          if (distToPlayer < 32) {
            onSpawnDrop('egg', 1, a.position.clone().add(new THREE.Vector3(0, 0.3, 0)));
          }
        }
      }

      // Flying species (bird, butterfly, bee)
      if (a.species === 'bird' || a.species === 'butterfly' || a.species === 'bee') {
        const flap = Math.sin(time * (a.species === 'bird' ? 14 : 26) + a.phaseOffset);
        if (a.wings[0]) a.wings[0].rotation.z = flap * 0.7;
        if (a.wings[1]) a.wings[1].rotation.z = -flap * 0.7;

        const r = a.species === 'bird' ? 10 : 4;
        const spd = a.species === 'bird' ? 0.55 : 0.9;
        const angle = time * spd + a.phaseOffset;
        const tx = a.homePos.x + Math.cos(angle) * r;
        const tz = a.homePos.z + Math.sin(angle) * r;
        const ground = getGroundY(tx, tz);
        const targetY =
          a.species === 'bird'
            ? Math.max(ground + 5, a.homePos.y + Math.sin(time * 1.4 + a.phaseOffset) * 1.5)
            : ground + 1.4 + Math.sin(time * 3.1 + a.phaseOffset) * 0.45;

        const dx = tx - a.position.x;
        const dz = tz - a.position.z;
        a.yaw = Math.atan2(-dx, -dz);
        a.position.x += dx * Math.min(1, dt * 2.5);
        a.position.z += dz * Math.min(1, dt * 2.5);
        a.position.y += (targetY - a.position.y) * Math.min(1, dt * 3);
        a.mesh.position.copy(a.position);
        a.mesh.rotation.y = a.yaw;
        continue;
      }

      // Swimming fish
      if (a.species === 'fish') {
        const angle = time * 0.8 + a.phaseOffset;
        const tx = a.homePos.x + Math.cos(angle) * 3.2;
        const tz = a.homePos.z + Math.sin(angle * 1.3) * 2.5;
        const dx = tx - a.position.x;
        const dz = tz - a.position.z;
        a.yaw = Math.atan2(-dx, -dz);
        a.position.x += dx * Math.min(1, dt * 2);
        a.position.z += dz * Math.min(1, dt * 2);
        a.position.y = WATER_LEVEL - 1.1 + Math.sin(time * 2 + a.phaseOffset) * 0.2;
        a.mesh.position.copy(a.position);
        a.mesh.rotation.y = a.yaw;
        if (a.tailPivot) a.tailPivot.rotation.y = Math.sin(time * 11 + a.phaseOffset) * 0.45;
        continue;
      }

      // Tamed Cat / Dog behavior
      if (a.tamed) {
        a.sleeping = isNight && a.sitting;
        if (a.sitting) {
          a.mesh.position.y = getGroundY(a.position.x, a.position.z) - 0.08;
          if (a.tailPivot) a.tailPivot.rotation.y = Math.sin(time * 4) * 0.25;
          continue;
        }
        if (distToPlayer > 3.5) {
          const toP = playerPos.clone().sub(a.position);
          toP.y = 0;
          toP.normalize();
          a.yaw = Math.atan2(-toP.x, -toP.z);
          const spd = distToPlayer > 8 ? 5.2 : 3.2;
          a.velocity.x = toP.x * spd;
          a.velocity.z = toP.z * spd;
          a.behavior = 'walk';
        } else {
          a.velocity.x *= 0.8;
          a.velocity.z *= 0.8;
          a.behavior = 'idle';
        }
      } else {
        // Wild peaceful animals AI
        if (a.fleeTimer > 0) {
          a.fleeTimer = Math.max(0, a.fleeTimer - dt);
          const spd = a.species === 'horse' ? 6.5 : 4.0;
          a.velocity.x = -Math.sin(a.yaw) * spd;
          a.velocity.z = -Math.cos(a.yaw) * spd;
          a.behavior = 'walk';
        } else {
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.4) {
              a.behavior = 'idle';
              a.stateTimer = 2 + Math.random() * 3;
            } else if (roll < 0.72) {
              a.behavior = 'walk';
              a.yaw += (Math.random() - 0.5) * 2.4;
              // Gently steer back toward home area if too far
              if (a.position.distanceTo(a.homePos) > 26) {
                const back = a.homePos.clone().sub(a.position);
                a.yaw = Math.atan2(-back.x, -back.z);
              }
              a.stateTimer = 2.5 + Math.random() * 3.5;
            } else if (a.species === 'pig' && roll < 0.85) {
              a.behavior = 'roll';
              a.stateTimer = 2.0;
            } else {
              a.behavior = 'graze';
              a.stateTimer = 2.5 + Math.random() * 2;
            }
          }

          if (a.behavior === 'walk') {
            const spd = a.species === 'chicken' ? 2.2 : a.species === 'horse' ? 2.6 : 1.35;
            a.velocity.x = -Math.sin(a.yaw) * spd;
            a.velocity.z = -Math.cos(a.yaw) * spd;
          } else {
            a.velocity.x *= 0.82;
            a.velocity.z *= 0.82;
          }
        }
      }

      // Gravity & Grounding (max 1-block step-up; never climb 2+ blocks or tree tops)
      const nextX = a.position.x + a.velocity.x * dt;
      const nextZ = a.position.z + a.velocity.z * dt;
      const gyAhead = getGroundY(nextX, nextZ, a.position.y);
      const stepRes = classifyMobStep(a.position.y, gyAhead);

      if (stepRes === 'blocked' || (gyAhead < WATER_LEVEL - 0.5 && a.fleeTimer <= 0)) {
        // Blocked by 2+ block cliff, tree trunk, or deep lake: turn away cleanly
        a.velocity.x = 0;
        a.velocity.z = 0;
        a.yaw += Math.PI * 0.72;
      } else {
        a.position.x = nextX;
        a.position.z = nextZ;
      }

      a.velocity.y -= 18 * dt;
      a.position.y += a.velocity.y * dt;
      const finalGround = getGroundY(a.position.x, a.position.z, a.position.y);
      const groundStep = classifyMobStep(a.position.y, finalGround);
      if (groundStep === 'blocked') {
        // Never warp up 2+ blocks onto leaves/roofs
        const safeGround = getGroundY(a.position.x, a.position.z, a.position.y - 0.1);
        if (a.position.y <= safeGround && safeGround - a.position.y <= 1.05) {
          a.position.y = safeGround;
          a.velocity.y = 0;
        }
      } else if (a.position.y <= finalGround) {
        a.position.y = finalGround;
        a.velocity.y = 0;
      }

      a.mesh.position.copy(a.position);
      a.mesh.rotation.y = a.yaw;

      // Species-specific limb & head animations
      const moveSpeed = Math.hypot(a.velocity.x, a.velocity.z);
      if (moveSpeed > 0.2) {
        const freq = a.species === 'chicken' ? 14 : 8;
        const swing = Math.sin(time * freq + a.phaseOffset) * 0.55;
        a.legs.forEach((l, idx) => {
          l.rotation.x = idx % 2 === 0 ? swing : -swing;
        });
        a.headPivot.rotation.x = THREE.MathUtils.damp(a.headPivot.rotation.x, 0, 8, dt);
        a.mesh.rotation.z = THREE.MathUtils.damp(a.mesh.rotation.z, 0, 8, dt);
      } else {
        a.legs.forEach((l) => {
          l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 10, dt);
        });
        if (a.behavior === 'graze') {
          const peck = a.species === 'chicken' ? Math.abs(Math.sin(time * 9)) * 0.45 : Math.sin(time * 2.5) * 0.12;
          a.headPivot.rotation.x = THREE.MathUtils.damp(a.headPivot.rotation.x, -0.55 - peck, 8, dt);
        } else {
          a.headPivot.rotation.x = THREE.MathUtils.damp(a.headPivot.rotation.x, 0, 8, dt);
        }
        if (a.behavior === 'roll' && a.species === 'pig') {
          a.mesh.rotation.z = Math.sin(time * 6) * 0.7;
        } else {
          a.mesh.rotation.z = THREE.MathUtils.damp(a.mesh.rotation.z, 0, 8, dt);
        }
      }

      if (a.tailPivot) {
        a.tailPivot.rotation.z = Math.sin(time * 4 + a.phaseOffset) * 0.25;
      }
    }
  }
}
