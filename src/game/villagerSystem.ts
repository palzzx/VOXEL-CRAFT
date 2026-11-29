import * as THREE from 'three';
import { ItemId } from '../types/game';
import { hash2D, VillageDescriptor } from './worldGen';
import { soundEngine } from './audio';

export type VillagerProfession =
  | 'farmer'
  | 'blacksmith'
  | 'librarian'
  | 'shepherd'
  | 'cleric'
  | 'guard'
  | 'butcher';

export type VillagerGarment = 'robe' | 'apron' | 'tunic' | 'cape_vest';
export type VillagerHat = 'straw' | 'goggles' | 'glasses' | 'hood' | 'cap' | 'helmet';
export type VillagerActivity =
  | 'tend_farm'
  | 'forge_work'
  | 'read_books'
  | 'patrol'
  | 'shop_keep'
  | 'chat_well'
  | 'sleep_indoors';

export interface VillagerEntity {
  id: number;
  name: string;
  profession: VillagerProfession;
  professionLabel: string;
  garment: VillagerGarment;
  hat: VillagerHat;
  tunicColor: string;
  trimColor: string;
  hatColor: string;
  skinColor: string;
  activity: VillagerActivity;
  activityLabel: string;
  homePos: THREE.Vector3;
  position: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  pauseTimer: number;
  actionTimer: number;
  greetCooldown: number;
  mesh: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

const PROFESSION_SPECS: Record<
  VillagerProfession,
  {
    label: string;
    garments: VillagerGarment[];
    hats: VillagerHat[];
    tunics: string[];
    trims: string[];
    hatsColors: string[];
    gift: { item: ItemId; count: number };
    activities: { act: VillagerActivity; label: string }[];
  }
> = {
  farmer: {
    label: 'Petani',
    garments: ['tunic', 'apron'],
    hats: ['straw', 'cap'],
    tunics: ['#6b4c2a', '#5f7334', '#7a5a32'],
    trims: ['#c9a959', '#9ab858'],
    hatsColors: ['#e0c058', '#d2a840'],
    gift: { item: 'bread', count: 2 },
    activities: [
      { act: 'tend_farm', label: 'Merawat Kebun' },
      { act: 'chat_well', label: 'Berbincang di Sumur' },
    ],
  },
  blacksmith: {
    label: 'Pandai Besi',
    garments: ['apron', 'tunic'],
    hats: ['goggles', 'cap'],
    tunics: ['#3d424a', '#4f443d', '#2f343b'],
    trims: ['#23262b', '#7a5230'],
    hatsColors: ['#3b3f47', '#8c5d32'],
    gift: { item: 'iron_ingot', count: 1 },
    activities: [
      { act: 'forge_work', label: 'Menempa Besi' },
      { act: 'chat_well', label: 'Istirahat di Sumur' },
    ],
  },
  librarian: {
    label: 'Pustakawan',
    garments: ['robe', 'cape_vest'],
    hats: ['glasses', 'cap'],
    tunics: ['#8f2c2c', '#2a5a78', '#52346e'],
    trims: ['#e6c872', '#f2ead8'],
    hatsColors: ['#8c2b2b', '#d9d0b8'],
    gift: { item: 'apple', count: 2 },
    activities: [
      { act: 'read_books', label: 'Membaca & Mencatat' },
      { act: 'chat_well', label: 'Berdiskusi di Sumur' },
    ],
  },
  shepherd: {
    label: 'Penggembala',
    garments: ['tunic', 'cape_vest'],
    hats: ['cap', 'straw'],
    tunics: ['#a87d4f', '#567846', '#7b634a'],
    trims: ['#ebe6dc', '#c9b495'],
    hatsColors: ['#6e4d2e', '#d6c098'],
    gift: { item: 'wool', count: 2 },
    activities: [
      { act: 'patrol', label: 'Menjaga Ternak' },
      { act: 'shop_keep', label: 'Menata Wol' },
    ],
  },
  cleric: {
    label: 'Tabib Desa',
    garments: ['robe', 'cape_vest'],
    hats: ['hood', 'glasses'],
    tunics: ['#5f2b7a', '#2e4e7a', '#6b285c'],
    trims: ['#f0c94a', '#a8e0e8'],
    hatsColors: ['#4d2266', '#284369'],
    gift: { item: 'water_bottle', count: 1 },
    activities: [
      { act: 'shop_keep', label: 'Meracik Ramuan' },
      { act: 'chat_well', label: 'Berkeliling Desa' },
    ],
  },
  guard: {
    label: 'Penjaga Desa',
    garments: ['cape_vest', 'tunic'],
    hats: ['helmet', 'cap'],
    tunics: ['#4e5b6e', '#5a4332', '#394f42'],
    trims: ['#b8c2cc', '#c99c38'],
    hatsColors: ['#8c959e', '#6d757d'],
    gift: { item: 'torch', count: 3 },
    activities: [
      { act: 'patrol', label: 'Patroli Keamanan' },
      { act: 'chat_well', label: 'Mengawasi Gerbang' },
    ],
  },
  butcher: {
    label: 'Penjual Daging',
    garments: ['apron', 'tunic'],
    hats: ['cap', 'goggles'],
    tunics: ['#7a3b2e', '#594238', '#6b4d38'],
    trims: ['#ececec', '#d9b59c'],
    hatsColors: ['#4d3328', '#8a342a'],
    gift: { item: 'steak', count: 1 },
    activities: [
      { act: 'shop_keep', label: 'Memanggang Daging' },
      { act: 'chat_well', label: 'Menawarkan Dagangan' },
    ],
  },
};

const VILLAGER_NAMES = ['Budi', 'Sari', 'Raka', 'Dina', 'Wayan', 'Nisa', 'Tono', 'Laras', 'Bagas', 'Kania'];
const SKIN_TONES = ['#e6b894', '#d1986c', '#f0cbb0', '#b57b52', '#c78c61'];

export class VillagerSystem {
  private scene: THREE.Scene;
  public villagers: VillagerEntity[] = [];
  private spawnedVillages = new Set<string>();
  private nextId = 1;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public clearAll() {
    for (const v of this.villagers) {
      this.scene.remove(v.mesh);
    }
    this.villagers = [];
    this.spawnedVillages.clear();
  }

  public spawnVillagersForVillage(
    v: VillageDescriptor,
    seed: number,
    getGroundY: (x: number, z: number) => number
  ) {
    const key = `${v.cx},${v.cz}`;
    if (this.spawnedVillages.has(key)) return;
    this.spawnedVillages.add(key);

    const profs: VillagerProfession[] = [
      'farmer',
      'blacksmith',
      'librarian',
      'shepherd',
      'cleric',
      'guard',
      'butcher',
    ];
    const count = 4 + (Math.abs(v.cx + v.cz) % 3); // 4..6 varied villagers per village

    for (let i = 0; i < count; i++) {
      const h = hash2D(v.cx + i * 17, v.cz - i * 29, seed + 5500);
      const prof = profs[(i + Math.floor(h * profs.length)) % profs.length];
      const spec = PROFESSION_SPECS[prof];

      const garment = spec.garments[i % spec.garments.length];
      const hat = spec.hats[(i + Math.floor(h * 10)) % spec.hats.length];
      const tunicColor = spec.tunics[i % spec.tunics.length];
      const trimColor = spec.trims[i % spec.trims.length];
      const hatColor = spec.hatsColors[i % spec.hatsColors.length];
      const skinColor = SKIN_TONES[(i + Math.abs(v.cx)) % SKIN_TONES.length];
      const name = VILLAGER_NAMES[(i * 3 + Math.abs(v.cz)) % VILLAGER_NAMES.length];

      const angle = (i / count) * Math.PI * 2 + 0.4;
      const dist = 4.5 + (i % 3) * 3.2;
      const sx = v.cx + Math.cos(angle) * dist;
      const sz = v.cz + Math.sin(angle) * dist;
      const sy = getGroundY(sx, sz);

      const id = this.nextId++;
      const built = this.buildVillagerMesh(id, prof, garment, hat, tunicColor, trimColor, hatColor, skinColor);
      built.mesh.position.set(sx, sy, sz);
      this.scene.add(built.mesh);

      const actInfo = spec.activities[0];
      this.villagers.push({
        id,
        name,
        profession: prof,
        professionLabel: spec.label,
        garment,
        hat,
        tunicColor,
        trimColor,
        hatColor,
        skinColor,
        activity: actInfo.act,
        activityLabel: actInfo.label,
        homePos: new THREE.Vector3(v.cx + 0.5, sy, v.cz + 0.5),
        position: new THREE.Vector3(sx, sy, sz),
        targetPos: new THREE.Vector3(sx, sy, sz),
        yaw: angle,
        walkPhase: i * 1.4,
        pauseTimer: 0.8 + i * 0.5,
        actionTimer: 2 + i,
        greetCooldown: 0,
        ...built,
      });
    }
  }

  private buildVillagerMesh(
    id: number,
    prof: VillagerProfession,
    garment: VillagerGarment,
    hat: VillagerHat,
    tunicColor: string,
    trimColor: string,
    hatColor: string,
    skinColor: string
  ) {
    const mesh = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.78 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: tunicColor, roughness: 0.84 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.72 });
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#3b332c', roughness: 0.88 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.6 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: 0.45, roughness: 0.35 });

    // Torso (varies by garment shape)
    const torsoH = garment === 'robe' ? 0.82 : 0.68;
    const torsoW = garment === 'robe' ? 0.48 : 0.44;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, 0.28), tunicMat);
    torso.position.y = garment === 'robe' ? 0.84 : 0.92;
    torso.castShadow = true;
    mesh.add(torso);

    if (garment === 'apron') {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.04), trimMat);
      apron.position.set(0, 0.84, 0.15);
      mesh.add(apron);
    } else if (garment === 'robe') {
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.31), trimMat);
      sash.position.set(0, 0.96, 0);
      mesh.add(sash);
    } else if (garment === 'cape_vest') {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.06), trimMat);
      cape.position.set(0, 0.9, -0.16);
      mesh.add(cape);
    } else {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.3), trimMat);
      belt.position.set(0, 0.72, 0);
      mesh.add(belt);
    }

    // Head + Villager nose + eyes + varied hat
    const head = new THREE.Group();
    head.position.set(0, 1.32, 0);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), skinMat);
    skull.position.y = 0.21;
    skull.castShadow = true;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.1), skinMat);
    nose.position.set(0, 0.15, 0.22);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.03), darkMat);
    brow.position.set(0, 0.28, 0.195);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), new THREE.MeshBasicMaterial({ color: 0x356b42 }));
    eyeL.position.set(-0.08, 0.23, 0.195);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    head.add(skull, nose, brow, eyeL, eyeR);

    if (hat === 'straw') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), hatMat);
      brim.position.y = 0.42;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.4), hatMat);
      crown.position.y = 0.5;
      head.add(brim, crown);
    } else if (hat === 'helmet') {
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.22, 0.43), metalMat);
      helm.position.y = 0.36;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.06), metalMat);
      visor.position.set(0, 0.26, 0.2);
      head.add(helm, visor);
    } else if (hat === 'hood') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.45, 0.44), hatMat);
      hood.position.set(0, 0.23, -0.02);
      head.add(hood);
    } else if (hat === 'goggles') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.07, 0.41), darkMat);
      band.position.y = 0.32;
      const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.05), metalMat);
      lensL.position.set(-0.09, 0.32, 0.2);
      const lensR = lensL.clone();
      lensR.position.x = 0.09;
      head.add(band, lensL, lensR);
    } else if (hat === 'glasses') {
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.03), new THREE.MeshBasicMaterial({ color: 0xe8c858 }));
      frameL.position.set(-0.08, 0.23, 0.2);
      const frameR = frameL.clone();
      frameR.position.x = 0.08;
      head.add(frameL, frameR);
    } else {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), hatMat);
      cap.position.y = 0.41;
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.16), hatMat);
      bill.position.set(0, 0.36, 0.22);
      head.add(cap, bill);
    }
    mesh.add(head);

    // Arms & Profession Hand Prop
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.3, 1.22, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.15), tunicMat);
    lArmMesh.position.y = -0.24;
    leftArm.add(lArmMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.3, 1.22, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.15), tunicMat);
    rArmMesh.position.y = -0.24;
    rightArm.add(rArmMesh);

    if (prof === 'blacksmith' || prof === 'guard') {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), new THREE.MeshStandardMaterial({ color: '#6b4728' }));
      handle.position.set(0, -0.45, 0.14);
      handle.rotation.x = Math.PI * 0.35;
      const headTool = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), metalMat);
      headTool.position.set(0, -0.42, 0.3);
      rightArm.add(handle, headTool);
    } else if (prof === 'librarian') {
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: '#8f2e2e' }));
      book.position.set(0, -0.45, 0.12);
      rightArm.add(book);
    } else if (prof === 'farmer') {
      const wheat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), new THREE.MeshStandardMaterial({ color: '#e6c048' }));
      wheat.position.set(0, -0.45, 0.12);
      rightArm.add(wheat);
    }

    mesh.add(leftArm, rightArm);

    // Legs
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.11, 0.58, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.2), pantsMat);
    lLegMesh.position.y = -0.29;
    leftLeg.add(lLegMesh);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.11, 0.58, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.2), pantsMat);
    rLegMesh.position.y = -0.29;
    rightLeg.add(rLegMesh);
    mesh.add(leftLeg, rightLeg);

    mesh.traverse((o) => {
      o.userData.villagerId = id;
    });

    return { mesh, head, leftArm, rightArm, leftLeg, rightLeg };
  }

  public getVillagerById(id: number): VillagerEntity | undefined {
    return this.villagers.find((v) => v.id === id);
  }

  public interactVillager(id: number): { message: string; gift?: { item: ItemId; count: number } } | null {
    const v = this.getVillagerById(id);
    if (!v) return null;
    soundEngine.playVillagerSound('greet');
    const spec = PROFESSION_SPECS[v.profession];
    if (v.greetCooldown <= 0) {
      v.greetCooldown = 25;
      return {
        message: `${v.name} (${v.professionLabel} - ${v.activityLabel}): "Ini hadiah untukmu!"`,
        gift: spec.gift,
      };
    }
    return {
      message: `${v.name} (${v.professionLabel}): sedang ${v.activityLabel.toLowerCase()}.`,
    };
  }

  public update(
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    isNight: boolean,
    getGroundY: (x: number, z: number, curY?: number) => number
  ) {
    for (const v of this.villagers) {
      if (v.greetCooldown > 0) v.greetCooldown = Math.max(0, v.greetCooldown - dt);
      v.actionTimer -= dt;

      if (v.actionTimer <= 0) {
        v.actionTimer = 8 + Math.random() * 10;
        const spec = PROFESSION_SPECS[v.profession];
        if (isNight && v.profession !== 'guard') {
          v.activity = 'sleep_indoors';
          v.activityLabel = 'Beristirahat Malam';
        } else {
          const pick = spec.activities[Math.floor(Math.random() * spec.activities.length)];
          v.activity = pick.act;
          v.activityLabel = pick.label;
        }
      }

      if (v.pauseTimer > 0) {
        v.pauseTimer -= dt;
        const distPlayer = v.position.distanceTo(playerPos);
        if (distPlayer < 4.5) {
          const lookYaw = Math.atan2(playerPos.x - v.position.x, playerPos.z - v.position.z);
          v.yaw = lookYaw;
        }
        if (v.pauseTimer <= 0) {
          const radius = v.profession === 'guard' ? 16 : 11;
          const ang = Math.random() * Math.PI * 2;
          const dist = 2 + Math.random() * radius;
          v.targetPos.set(v.homePos.x + Math.cos(ang) * dist, v.position.y, v.homePos.z + Math.sin(ang) * dist);
        }
      } else {
        const dx = v.targetPos.x - v.position.x;
        const dz = v.targetPos.z - v.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) {
          v.pauseTimer = 2.0 + Math.random() * 3.5;
        } else {
          const speed = v.profession === 'guard' ? 1.85 : 1.35;
          const nx = v.position.x + (dx / dist) * speed * dt;
          const nz = v.position.z + (dz / dist) * speed * dt;
          const gy = getGroundY(nx, nz, v.position.y);
          if (Math.abs(gy - v.position.y) <= 1.25) {
            v.position.set(nx, gy, nz);
            v.yaw = Math.atan2(dx, dz);
            v.walkPhase += speed * dt * 3.8;
          } else {
            v.pauseTimer = 1.2;
          }
        }
      }

      const moving = v.pauseTimer <= 0;
      const swing = moving ? Math.sin(v.walkPhase) * 0.55 : 0;
      v.leftLeg.rotation.x = swing;
      v.rightLeg.rotation.x = -swing;

      if (v.activity === 'forge_work' && !moving) {
        v.rightArm.rotation.x = -0.6 + Math.sin(time * 7) * 0.5;
      } else if (v.activity === 'read_books' && !moving) {
        v.rightArm.rotation.x = -0.75;
        v.head.rotation.x = 0.25;
      } else {
        v.rightArm.rotation.x = -swing * 0.7;
        v.head.rotation.x = Math.sin(time * 1.4 + v.id) * 0.04;
      }
      v.leftArm.rotation.x = swing * 0.7;

      v.mesh.position.copy(v.position);
      v.mesh.rotation.y = v.yaw;
    }
  }
}
