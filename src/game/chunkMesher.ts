import * as THREE from 'three';
import { BiomeType, BlockType, SeasonType } from '../types/game';
import { BLOCK_META, CHUNK_HEIGHT, CHUNK_SIZE, WATER_LEVEL } from './constants';
import { ATLAS_GRID, getBlockTile } from './textures';
import { blockIndex, getBiome, WORLD_SEED } from './worldGen';

export interface ChunkMeshResult {
  opaqueGeometry: THREE.BufferGeometry | null;
  leavesGeometry: THREE.BufferGeometry | null;
  plantsGeometry: THREE.BufferGeometry | null;
  waterGeometry: THREE.BufferGeometry | null;
  translucentGeometry: THREE.BufferGeometry | null;
  specialProps: THREE.Object3D[];
}

function getBiomeSeasonTint(
  biome: BiomeType,
  season: SeasonType,
  kind: 'grass' | 'leaves' | 'plant'
): [number, number, number] {
  let r = 1.0;
  let g = 1.0;
  let b = 1.0;

  if (biome === 'desert' || biome === 'savanna') {
    r = 1.12;
    g = 0.95;
    b = 0.62;
  } else if (biome === 'taiga' || biome === 'tundra') {
    r = 0.82;
    g = 0.98;
    b = 0.94;
  } else if (biome === 'swamp') {
    r = 0.78;
    g = 0.9;
    b = 0.64;
  }

  if (season === 'spring') {
    r *= 1.04;
    g *= 1.08;
    b *= 0.96;
  } else if (season === 'autumn') {
    if (kind === 'leaves') {
      r *= 1.32;
      g *= 0.84;
      b *= 0.56;
    } else {
      r *= 1.15;
      g *= 0.92;
      b *= 0.72;
    }
  } else if (season === 'winter') {
    r *= 0.86;
    g *= 0.98;
    b *= 1.16;
  }

  return [r, g, b];
}

const FACE_DEFS: {
  dir: [number, number, number];
  corners: [number, number, number][];
  uvs: [number, number][];
  faceType: 'top' | 'bottom' | 'side';
  shade: number;
}[] = [
  // +Y top
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'top',
    shade: 1.0,
  },
  // -Y bottom
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'bottom',
    shade: 0.62,
  },
  // +X right
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'side',
    shade: 0.86,
  },
  // -X left
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'side',
    shade: 0.84,
  },
  // +Z front
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'side',
    shade: 0.92,
  },
  // -Z back
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    faceType: 'side',
    shade: 0.8,
  },
];

interface GeoBuffers {
  pos: number[];
  norm: number[];
  uv: number[];
  color: number[];
  idx: number[];
}

function createBuffers(): GeoBuffers {
  return { pos: [], norm: [], uv: [], color: [], idx: [] };
}

function toGeometry(b: GeoBuffers): THREE.BufferGeometry | null {
  if (b.idx.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.color, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

function pushTileUVs(uvArr: number[], tileId: number, uvs: [number, number][]) {
  const tx = tileId % ATLAS_GRID;
  const ty = Math.floor(tileId / ATLAS_GRID);
  const step = 1 / ATLAS_GRID;
  const pad = 0.0018;
  const u0 = tx * step + pad;
  const u1 = (tx + 1) * step - pad;
  const v1 = 1 - ty * step - pad;
  const v0 = 1 - (ty + 1) * step + pad;

  for (const [u, v] of uvs) {
    uvArr.push(u > 0.5 ? u1 : u0, v > 0.5 ? v1 : v0);
  }
}

export function buildChunkGeometry(
  cx: number,
  cz: number,
  getBlockWorld: (wx: number, wy: number, wz: number) => BlockType,
  chunkData: Uint8Array,
  season: SeasonType = 'summer',
  seed: number = WORLD_SEED
): ChunkMeshResult {
  const opaque = createBuffers();
  const leaves = createBuffers();
  const plants = createBuffers();
  const water = createBuffers();
  const translucent = createBuffers();
  const specialProps: THREE.Object3D[] = [];

  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;

  const isOpaqueSolid = (wx: number, wy: number, wz: number): boolean => {
    if (wy < 0) return true;
    if (wy >= CHUNK_HEIGHT) return false;
    const b = getBlockWorld(wx, wy, wz);
    return b !== BlockType.Air && !BLOCK_META[b].transparent;
  };

  for (let y = 0; y < CHUNK_HEIGHT; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = startZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        const b = chunkData[blockIndex(lx, y, lz)] as BlockType;
        if (b === BlockType.Air) continue;

        if (b === BlockType.Torch || b === BlockType.Lantern || b === BlockType.Campfire) {
          specialProps.push(createSpecialBlockMesh(b, wx, y, wz));
          continue;
        }

        if (b === BlockType.Water) {
          const above = getBlockWorld(wx, y + 1, wz);
          if (above !== BlockType.Water) {
            const vStart = water.pos.length / 3;
            const wyTop = y + 0.88;
            water.pos.push(
              lx, wyTop, lz + 1,
              lx + 1, wyTop, lz + 1,
              lx + 1, wyTop, lz,
              lx, wyTop, lz
            );
            for (let i = 0; i < 4; i++) {
              water.norm.push(0, 1, 0);
              water.color.push(0.2, 0.65, 0.85);
            }
            water.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
            water.idx.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
          }
          continue;
        }

        const biome = getBiome(wx, wz, seed);

        if (BLOCK_META[b].isPlant) {
          const tile = getBlockTile(b, 'side');
          const isFlower = b === BlockType.FlowerRed || b === BlockType.FlowerYellow;
          const isGrass = b === BlockType.TallGrass;
          const pad = isFlower ? 0.22 : isGrass ? 0.14 : 0.16;
          const height = isFlower ? 0.52 : isGrass ? 0.56 : 0.68;
          const tint = isGrass ? getBiomeSeasonTint(biome, season, 'plant') : [1, 1, 1];
          const planes: { corners: [number, number, number][]; norm: [number, number, number] }[] = [
            {
              corners: [
                [lx + pad, y, lz + pad],
                [lx + 1 - pad, y, lz + 1 - pad],
                [lx + 1 - pad, y + height, lz + 1 - pad],
                [lx + pad, y + height, lz + pad],
              ],
              norm: [0.65, 0.4, -0.65],
            },
            {
              corners: [
                [lx + pad, y, lz + 1 - pad],
                [lx + 1 - pad, y, lz + pad],
                [lx + 1 - pad, y + height, lz + pad],
                [lx + pad, y + height, lz + 1 - pad],
              ],
              norm: [0.65, 0.4, 0.65],
            },
          ];
          for (const plane of planes) {
            const vStart = plants.pos.length / 3;
            for (let c = 0; c < 4; c++) {
              plants.pos.push(plane.corners[c][0], plane.corners[c][1], plane.corners[c][2]);
              plants.norm.push(plane.norm[0], plane.norm[1], plane.norm[2]);
              const tipBoost = c >= 2 ? 1.04 : 0.84;
              plants.color.push(tipBoost * tint[0], tipBoost * tint[1], tipBoost * tint[2]);
            }
            pushTileUVs(plants.uv, tile, [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ]);
            plants.idx.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
          }
          continue;
        }

        const isLeaves =
          b === BlockType.OakLeaves ||
          b === BlockType.BirchLeaves ||
          b === BlockType.SpruceLeaves ||
          b === BlockType.AcaciaLeaves;
        const isGlassOrIce = b === BlockType.Glass || b === BlockType.Ice;
        const target = isLeaves ? leaves : isGlassOrIce ? translucent : opaque;
        const blockHeightScale =
          b === BlockType.Bed
            ? 0.56
            : b === BlockType.Farmland || b === BlockType.FarmlandWet || b === BlockType.GrassPath
              ? 0.94
              : 1.0;

        for (const face of FACE_DEFS) {
          const nx = wx + face.dir[0];
          const ny = y + face.dir[1];
          const nz = wz + face.dir[2];
          const neighbor = ny < 0 ? BlockType.Bedrock : ny >= CHUNK_HEIGHT ? BlockType.Air : getBlockWorld(nx, ny, nz);

          if (isGlassOrIce) {
            if (neighbor === b || (neighbor !== BlockType.Air && !BLOCK_META[neighbor].transparent)) continue;
          } else {
            if (neighbor !== BlockType.Air && !BLOCK_META[neighbor].transparent) continue;
          }

          const tile = getBlockTile(b, face.faceType);
          const vStart = target.pos.length / 3;

          for (let ci = 0; ci < 4; ci++) {
            const c = face.corners[ci];
            const py = c[1] > 0.5 ? y + blockHeightScale : y;
            target.pos.push(lx + c[0], py, lz + c[2]);
            target.norm.push(face.dir[0], face.dir[1], face.dir[2]);

            let ao = 1.0;
            if (!isLeaves && !isGlassOrIce && face.dir[1] >= 0) {
              const sx = c[0] === 0 ? -1 : 1;
              const sz = c[2] === 0 ? -1 : 1;
              const checkY = face.dir[1] > 0 ? y + 1 : y + (c[1] > 0.5 ? 1 : 0);
              let occ = 0;
              if (isOpaqueSolid(wx + sx, checkY, wz)) occ++;
              if (isOpaqueSolid(wx, checkY, wz + sz)) occ++;
              if (isOpaqueSolid(wx + sx, checkY, wz + sz)) occ++;
              ao = 1.0 - occ * 0.13;
            }
            const shade = face.shade * ao;
            if (isLeaves) {
              const tint = ((wx * 13 + y * 7 + wz * 17) & 3) * 0.04;
              const st = b === BlockType.SpruceLeaves ? [0.95, 1.0, 0.98] : getBiomeSeasonTint(biome, season, 'leaves');
              target.color.push(
                shade * (0.94 + tint) * st[0],
                shade * (1.03 + tint) * st[1],
                shade * 0.9 * st[2]
              );
            } else if (b === BlockType.Grass && face.faceType === 'top') {
              const gt = getBiomeSeasonTint(biome, season, 'grass');
              target.color.push(shade * gt[0], shade * gt[1], shade * gt[2]);
            } else if (y < WATER_LEVEL && (b === BlockType.Sand || b === BlockType.Stone || b === BlockType.Mud)) {
              const depthShade = Math.max(0.55, 1.0 - (WATER_LEVEL - y) * 0.03);
              target.color.push(shade * 0.85 * depthShade, shade * 0.96 * depthShade, shade * 1.04 * depthShade);
            } else {
              target.color.push(shade, shade, shade);
            }
          }

          pushTileUVs(target.uv, tile, face.uvs);
          target.idx.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
        }
      }
    }
  }

  return {
    opaqueGeometry: toGeometry(opaque),
    leavesGeometry: toGeometry(leaves),
    plantsGeometry: toGeometry(plants),
    waterGeometry: toGeometry(water),
    translucentGeometry: toGeometry(translucent),
    specialProps,
  };
}

function createSpecialBlockMesh(type: BlockType, wx: number, wy: number, wz: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(wx + 0.5, wy, wz + 0.5);
  g.userData = { blockKey: `${wx},${wy},${wz}`, blockType: type };

  if (type === BlockType.Torch) {
    const stick = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.62, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x6f4b28, roughness: 0.9 })
    );
    stick.position.y = 0.31;
    stick.castShadow = true;

    const coal = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.8 })
    );
    coal.position.y = 0.63;

    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.18, 0.13),
      new THREE.MeshBasicMaterial({ color: 0xffc64d })
    );
    flame.position.y = 0.74;
    flame.name = 'flame';
    g.add(stick, coal, flame);
  } else if (type === BlockType.Lantern) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x2e343d, metalness: 0.75, roughness: 0.35 })
    );
    base.position.y = 0.04;

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.4, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xffe48f })
    );
    core.position.y = 0.28;
    core.name = 'flame';

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.1, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x2e343d, metalness: 0.75, roughness: 0.35 })
    );
    cap.position.y = 0.52;
    g.add(base, core, cap);
  } else if (type === BlockType.Campfire) {
    const logMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });
    const log1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.2), logMat);
    log1.position.set(0, 0.09, 0.16);
    log1.rotation.y = 0.25;
    const log2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.2), logMat);
    log2.position.set(0, 0.09, -0.16);
    log2.rotation.y = -0.25;
    const log3 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.84), logMat);
    log3.position.set(0.14, 0.2, 0);
    const log4 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.84), logMat);
    log4.position.set(-0.14, 0.2, 0);

    const embers = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f })
    );
    embers.position.y = 0.06;

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.52, 4),
      new THREE.MeshBasicMaterial({ color: 0xffb338 })
    );
    flame.position.y = 0.36;
    flame.name = 'flame';
    g.add(log1, log2, log3, log4, embers, flame);
  }

  return g;
}
