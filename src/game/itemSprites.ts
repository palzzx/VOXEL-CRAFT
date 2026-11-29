import * as THREE from 'three';
import { BlockType, ItemId } from '../types/game';
import { ITEM_META } from './constants';

export interface PixelSpriteSpec {
  grid: readonly string[]; // 16 rows x 16 chars
  palette: Record<string, string>;
  orientation?: 'tool' | 'flat';
  metalness?: number;
  roughness?: number;
}

const TOOL_GRIDS = {
  pickaxe: [
    '................',
    '.....DDDDDD.....',
    '...DDLLLLLLDD...',
    '..DLMMMMMMMLMD..',
    '..DDD...DDMMMD..',
    '........DSSDMMD.',
    '.......DSSD.DMD.',
    '......DSSD..DMD.',
    '.....DSSD...DMD.',
    '....DSSD....DMD.',
    '...DSSD.....DDD.',
    '..DSSD..........',
    '.DSSD...........',
    '.DWD............',
    '..D.............',
    '................',
  ],
  axe: [
    '................',
    '........DDDD....',
    '......DDLLLMDD..',
    '.....DLMMMMMMMD.',
    '.....DMMMMMMMDD.',
    '......DSSDMMMDD.',
    '.....DSSD.DMMDD.',
    '....DSSD...DDD..',
    '...DSSD.........',
    '..DSSD..........',
    '.DSSD...........',
    '.DSSD...........',
    '..DDD...........',
    '................',
    '................',
    '................',
  ],
  sword: [
    '................',
    '............DDDD',
    '...........DLLMD',
    '..........DLLMMD',
    '.........DLLMMD.',
    '........DLLMMD..',
    '.......DLLMMD...',
    '...DD.DLLMMD....',
    '..DGGDLLMMD.....',
    '..DGGGLMMD......',
    '...DGGMMD.......',
    '..DSSGGG........',
    '.DSSDGGGD.......',
    '.DDD.DGD........',
    '......D.........',
    '................',
  ],
  hoe: [
    '................',
    '.......DDDDDDD..',
    '.....DDLLLLLLMD.',
    '.....DMMMMMMMDDD',
    '......DDDSSD.DMD',
    '........DSSD.DDD',
    '.......DSSD.....',
    '......DSSD......',
    '.....DSSD.......',
    '....DSSD........',
    '...DSSD.........',
    '..DSSD..........',
    '.DSSD...........',
    '.DDD............',
    '................',
    '................',
  ],
} as const;

const TIER_PALETTES = {
  wood: {
    D: '#3b2412',
    S: '#8a5a2f',
    W: '#b57b3e',
    M: '#b57b3e',
    L: '#e0ad6e',
    G: '#6e4724',
  },
  stone: {
    D: '#2c2f33',
    S: '#8a5a2f',
    W: '#a6703d',
    M: '#898e94',
    L: '#b8bec4',
    G: '#575b61',
  },
  iron: {
    D: '#2a3038',
    S: '#8a5a2f',
    W: '#a6703d',
    M: '#d5dce3',
    L: '#ffffff',
    G: '#7d8691',
  },
  gold: {
    D: '#4a3508',
    S: '#8a5a2f',
    W: '#a6703d',
    M: '#f7c82d',
    L: '#fff194',
    G: '#b88614',
  },
  diamond: {
    D: '#0f3c47',
    S: '#8a5a2f',
    W: '#a6703d',
    M: '#2fd8ea',
    L: '#aef8ff',
    G: '#1b8ea1',
  },
} as const;

const HELMET_GRID = [
  '................',
  '................',
  '....DDDDDDDD....',
  '...DLLLLLLMMD...',
  '..DLMMMMMMMMMD..',
  '..DMMLLMMMMMMD..',
  '..DMMMMMMMMMMD..',
  '..DMMDDDDDDMMD..',
  '..DMMD....DMMD..',
  '..DMMD....DMMD..',
  '..DDD......DDD..',
  '................',
  '................',
  '................',
  '................',
  '................',
] as const;

const CHESTPLATE_GRID = [
  '................',
  '..DDDD....DDDD..',
  '.DLLLDD..DDLLLD.',
  '.DMMMMDDDDMMMMD.',
  '.DMMLLMMMMLLMMD.',
  '.DMMMMMMMMMMMMD.',
  '.DDDMMMMMMMMDDD.',
  '...DMMMMMMMMD...',
  '...DMMLLLLMMD...',
  '...DMMMMMMMMD...',
  '...DMMMMMMMMD...',
  '...DMMMMMMMMD...',
  '...DDDDDDDDDD...',
  '................',
  '................',
  '................',
] as const;

const LEGGINGS_GRID = [
  '................',
  '...DDDDDDDDDD...',
  '...DLLLLLLMMD...',
  '...DMMMMMMMMD...',
  '...DMMDDDDMMD...',
  '...DMMD..DMMD...',
  '...DMMD..DMMD...',
  '...DLMD..DLMD...',
  '...DMMD..DMMD...',
  '...DMMD..DMMD...',
  '...DMMD..DMMD...',
  '...DMMD..DMMD...',
  '...DMMD..DMMD...',
  '...DDD....DDD...',
  '................',
  '................',
] as const;

const BOOTS_GRID = [
  '................',
  '................',
  '................',
  '................',
  '..DDDD....DDDD..',
  '..DLLD....DLLD..',
  '..DMMD....DMMD..',
  '..DMMD....DMMD..',
  '..DMMD....DMMD..',
  '.DLMMD....DLMMD.',
  '.DMMMD....DMMMD.',
  '.DDDDD....DDDDD.',
  '................',
  '................',
  '................',
  '................',
] as const;

const ARMOR_PALETTES = {
  leather: { D: '#3d1f0d', M: '#9c562c', L: '#c77a48' },
  iron: { D: '#2c3138', M: '#d2dae2', L: '#ffffff' },
  gold: { D: '#4a3508', M: '#f5c627', L: '#fff194' },
  diamond: { D: '#0e3e4a', M: '#33ddf0', L: '#b0f9ff' },
} as const;

const FLAT_SPRITES: Partial<Record<ItemId, PixelSpriteSpec>> = {
  stick: {
    orientation: 'tool',
    grid: [
      '................',
      '.............DD.',
      '............DLMD',
      '...........DLMD.',
      '..........DLMD..',
      '.........DLMD...',
      '........DLMD....',
      '.......DLMD.....',
      '......DLMD......',
      '.....DLMD.......',
      '....DLMD........',
      '...DLMD.........',
      '..DLMD..........',
      '.DLMD...........',
      '.DDD............',
      '................',
    ],
    palette: { D: '#382210', M: '#7d522a', L: '#a36f3b' },
  },
  coal: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '....DMMMMMMD....',
      '...DMLLMMMMMD...',
      '..DMLMMMMMMMMD..',
      '..DMMMMSSMMMMD..',
      '..DMMSSSSSSMMD..',
      '..DMMSSMMMMSSD..',
      '...DMMSSSSSSD...',
      '....DSSSSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#111317', M: '#252830', L: '#454b57', S: '#1b1d22' },
  },
  raw_copper: {
    grid: [
      '................',
      '................',
      '.....DDDDD......',
      '....DLLMMMD.....',
      '...DLMMGGGMD....',
      '..DMMMGGGGMMD...',
      '..DMLLMMMMGMD...',
      '..DMMGGGGMMMD...',
      '...DMMGGMMMD....',
      '....DMMMMMD.....',
      '.....DDDDD......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#472210', M: '#de7835', L: '#ffad6b', G: '#4a9e7e' },
  },
  raw_iron: {
    grid: [
      '................',
      '................',
      '.....DDDDD......',
      '....DLLMMMD.....',
      '...DLMMSSMMD....',
      '..DMMMSLLMMMD...',
      '..DMLLMMMMMMD...',
      '..DMMSSMMMMMD...',
      '...DMSSMMMMD....',
      '....DMMMMMD.....',
      '.....DDDDD......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#45352a', M: '#c9a68b', L: '#f2e0d0', S: '#8c7260' },
  },
  raw_gold: {
    grid: [
      '................',
      '................',
      '.....DDDDD......',
      '....DLLMMMD.....',
      '...DLMMSSMMD....',
      '..DMMMSLLMMMD...',
      '..DMLLMMMMMMD...',
      '..DMMSSMMMMMD...',
      '...DMSSMMMMD....',
      '....DMMMMMD.....',
      '.....DDDDD......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#543c08', M: '#f2c12e', L: '#fff299', S: '#b58416' },
  },
  copper_ingot: {
    metalness: 0.55,
    roughness: 0.35,
    grid: [
      '................',
      '................',
      '................',
      '.....DDDDDDD....',
      '....DLLLLLLMD...',
      '...DLMMMMMMMSD..',
      '..DLMMMMMMSSSD..',
      '..DMMMMMMSSSSD..',
      '..DMMMMSSSSSD...',
      '..DSSSSSSSSSD...',
      '...DDDDDDDDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4a210c', L: '#ffa66b', M: '#e07234', S: '#a64d1d' },
  },
  iron_ingot: {
    metalness: 0.65,
    roughness: 0.28,
    grid: [
      '................',
      '................',
      '................',
      '.....DDDDDDD....',
      '....DLLLLLLMD...',
      '...DLMMMMMMMSD..',
      '..DLMMMMMMSSSD..',
      '..DMMMMMMSSSSD..',
      '..DMMMMSSSSSD...',
      '..DSSSSSSSSSD...',
      '...DDDDDDDDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#2c3138', L: '#ffffff', M: '#d5dce3', S: '#8f98a3' },
  },
  gold_ingot: {
    metalness: 0.65,
    roughness: 0.28,
    grid: [
      '................',
      '................',
      '................',
      '.....DDDDDDD....',
      '....DLLLLLLMD...',
      '...DLMMMMMMMSD..',
      '..DLMMMMMMSSSD..',
      '..DMMMMMMSSSSD..',
      '..DMMMMSSSSSD...',
      '..DSSSSSSSSSD...',
      '...DDDDDDDDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4f3807', L: '#fff394', M: '#f7c82d', S: '#ba8914' },
  },
  iron_nugget: {
    metalness: 0.6,
    roughness: 0.3,
    grid: [
      '................',
      '................',
      '................',
      '................',
      '......DDDD......',
      '.....DLLMMD.....',
      '....DLMMMMMD....',
      '....DMMMMSMD....',
      '....DMMSSSMD....',
      '.....DSSSSMD....',
      '......DDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#2c3138', L: '#ffffff', M: '#cbd3db', S: '#88919c' },
  },
  diamond: {
    metalness: 0.35,
    roughness: 0.2,
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '...DDLLLLLLDD...',
      '..DLLLMMMMMSSD..',
      '..DLLMMMMMMSSD..',
      '..DLMMMMMMMMMD..',
      '..DMMMMMMMSSSD..',
      '...DMMMMMSSSD...',
      '....DMMMSSSD....',
      '.....DMSSSD.....',
      '......DDDD......',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#0d404d', L: '#b3faff', M: '#33e0f2', S: '#189eb0' },
  },
  torch: {
    grid: [
      '................',
      '.......FF.......',
      '......FYYF......',
      '......FYYF......',
      '......FOOF......',
      '.......CC.......',
      '......DCCD......',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DDDD......',
      '................',
    ],
    palette: { F: '#ff951c', Y: '#fff394', O: '#ff6600', C: '#26211e', D: '#382210', S: '#7d522a' },
  },
  lantern: {
    grid: [
      '................',
      '......DDDD......',
      '......D..D......',
      '.....DDDDDD.....',
      '....DMMMMMMD....',
      '...DDDDDDDDDD...',
      '...DMYYYYYYMD...',
      '...DMYWWWWYMD...',
      '...DMYWWWWYMD...',
      '...DMYYYYYYMD...',
      '...DMYYYYYYMD...',
      '...DDDDDDDDDD...',
      '....DDDDDDDD....',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#1f242b', M: '#46505e', Y: '#ffcf48', W: '#fff6b8' },
  },
  apple: {
    grid: [
      '................',
      '.......DD.......',
      '........DGG.....',
      '.....DDDDGG.....',
      '...DDRRRRDD.....',
      '..DRRLLRRRRRD...',
      '..DRLLRRRRRRRD..',
      '..DRRRRRRRRRSD..',
      '..DRRRRRRRRRSD..',
      '..DRRRRRRRRSSSD.',
      '...DRRRRRSSSSD..',
      '...DRRRRSSSSD...',
      '....DRRRSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
    ],
    palette: { D: '#3d0c0c', G: '#4db538', R: '#de2a2a', L: '#ff8a8a', S: '#9c1616' },
  },
  sweet_berry: {
    grid: [
      '................',
      '......GGGG......',
      '.....GGLLGG.....',
      '...DDDDGGDDDD...',
      '..DRLRRDDRLRRD..',
      '..DRRRRDDRRRRD..',
      '...DDDD..DDDD...',
      '....DDRRRRDDD...',
      '...DRLRRRRRRD...',
      '...DRRRRRRRSD...',
      '....DRRRSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#3b0714', G: '#3f8f2d', L: '#63c44b', R: '#c91e46', S: '#85102b' },
  },
  bread: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '...DDLLLLLLDD...',
      '..DLLMMMMMMMMD..',
      '..DLMMLLMMLLMD..',
      '.DMMMMMMMMMMSMD.',
      '.DMMSSSSMMSSSMD.',
      '.DSSSSSSSSSSSD..',
      '..DSSSSSSSSSD...',
      '...DDDDDDDDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4a2b0d', L: '#f2c474', M: '#d4943f', S: '#9e621c' },
  },
  carrot: {
    orientation: 'tool',
    grid: [
      '................',
      '..........GG....',
      '.........GGGG...',
      '........GGDGG...',
      '.......DDDGGG...',
      '......DOLLOD....',
      '.....DOOOOOD....',
      '....DOOSOOOD....',
      '...DOOOOOOD.....',
      '..DOOSOOOD......',
      '..DOOOOOD.......',
      '..DOOODD........',
      '..DODD..........',
      '..DD............',
      '................',
      '................',
    ],
    palette: { G: '#42a832', D: '#5c2c08', O: '#f27c1d', L: '#ffa852', S: '#bd530f' },
  },
  potato: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '...DDLLLLMMDD...',
      '..DLLMMMMSSMMD..',
      '..DLMMMMMSSMMD..',
      '..DMMMMSSMMMMD..',
      '...DMMMMMMMMD...',
      '....DMMMMMMD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4f3a18', L: '#ebd08f', M: '#cfb06b', S: '#9c7e41' },
  },
  baked_potato: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '...DDLLLLMMDD...',
      '..DLLBBBBSSMMD..',
      '..DLBBBBBYBMMD..',
      '..DMMMMBBBBMMD..',
      '...DMMMMMMMMD...',
      '....DMMMMMMD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#3d250d', L: '#d99e4e', M: '#b57831', S: '#855019', B: '#f2d974', Y: '#fff4a8' },
  },
  beetroot: {
    grid: [
      '................',
      '.....GG..GG.....',
      '....GGGGGGGG....',
      '.....GGDDGG.....',
      '....DDRRRRDD....',
      '...DRLRRRRRRD...',
      '...DRRRRRRRSD...',
      '...DRRRRRRRSD...',
      '....DRRRSSSD....',
      '.....DRSSSD.....',
      '......DRSD......',
      '.......DD.......',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { G: '#43a334', D: '#38091a', R: '#9e1f45', L: '#cf4870', S: '#69102b' },
  },
  wheat: {
    grid: [
      '................',
      '.......DD.......',
      '......DLLD......',
      '.....DLMMMD.....',
      '....DLMMMMMD....',
      '....DMMSSMMD....',
      '.....DMSSMD.....',
      '....DLMMMMMD....',
      '....DMMSSMMD....',
      '.....DMSSMD.....',
      '......DSSD......',
      '......DSSD......',
      '......DSSD......',
      '......DDDD......',
      '................',
      '................',
    ],
    palette: { D: '#574312', L: '#ffe678', M: '#e3bd42', S: '#b58e24' },
  },
  wheat_seeds: {
    grid: [
      '................',
      '................',
      '....DDD.........',
      '...DLLMD...DDD..',
      '...DMMMD..DLLMD.',
      '....DDD...DMMMD.',
      '...........DDD..',
      '..DDD...........',
      '.DLLMD....DDD...',
      '.DMMMD...DLLMD..',
      '..DDD....DMMMD..',
      '..........DDD...',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#244a14', L: '#9be05c', M: '#62ad32' },
  },
  beetroot_seeds: {
    grid: [
      '................',
      '................',
      '....DDD.........',
      '...DRRMD...DDD..',
      '...DRRRD..DRRMD.',
      '....DDD...DRRRD.',
      '...........DDD..',
      '..DDD...........',
      '.DRRMD....DDD...',
      '.DRRRD...DRRMD..',
      '..DDD....DRRRD..',
      '..........DDD...',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#382210', R: '#8a5934', M: '#b87e4b' },
  },
  water_bottle: {
    grid: [
      '................',
      '......DDDD......',
      '......DSSD......',
      '......DDDD......',
      '.....DGGGGD.....',
      '.....DGWWGD.....',
      '....DGGGGGGD....',
      '...DGWWWWWWGD...',
      '...DGWWBBWWGD...',
      '...DGWBBBBWGD...',
      '...DGWBBBBWGD...',
      '...DGWBBBBWGD...',
      '...DGWWWWWWGD...',
      '....DDDDDDDD....',
      '................',
      '................',
    ],
    palette: { D: '#2c3d4f', S: '#855830', G: '#b8e4fa', W: '#69bdf5', B: '#2a86de' },
  },
  egg: {
    grid: [
      '................',
      '......DDDD......',
      '.....DLLLLD.....',
      '....DLLMMMMLD...',
      '....DLMMMMMMD...',
      '...DLMMMMMMMSD..',
      '...DMMMMMMMMMSD.',
      '...DMMMMMMMMMSD.',
      '...DMMMMMMSSSD..',
      '....DMMMMSSSD...',
      '.....DSSSSSD....',
      '......DDDDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#574e3d', L: '#fffcf0', M: '#ede3c7', S: '#cfc19f' },
  },
  feather: {
    orientation: 'tool',
    grid: [
      '................',
      '..........DDDD..',
      '.........DLLLMD.',
      '........DLLLLMD.',
      '.......DLLLSSMD.',
      '......DLLSSSMD..',
      '.....DLLSSSMD...',
      '....DLLSSSMD....',
      '...DLLSSSMD.....',
      '...DLSSSMD......',
      '..DSSSSMD.......',
      '..DSSDMD........',
      '.DSSD...........',
      '.DDD............',
      '................',
      '................',
    ],
    palette: { D: '#4a525c', L: '#ffffff', M: '#dce2e8', S: '#aeb6bf' },
  },
  leather: {
    grid: [
      '................',
      '................',
      '...DDDD..DDDD...',
      '..DLLMMDDMMSSD..',
      '..DMMMMMMMMSSD..',
      '...DMMMMMMSSD...',
      '...DMMMMMMSSD...',
      '..DMMMMMMMMSSD..',
      '..DMMSSSSSSSSD..',
      '...DDDDDDDDDD...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#3d1c0a', L: '#c97240', M: '#9e5126', S: '#703516' },
  },
  raw_beef: {
    grid: [
      '................',
      '................',
      '....DDDDDDDD....',
      '...DRRRRRRFFD...',
      '..DRFFRRRRFFRD..',
      '..DRRRRRRRRRSD..',
      '..DRRRFFRRSSSD..',
      '...DRRRRRSSSD...',
      '....DSSSSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4a1111', R: '#d13636', F: '#ffd4d4', S: '#9c2020' },
  },
  steak: {
    grid: [
      '................',
      '................',
      '....DDDDDDDD....',
      '...DMMMMMMMMD...',
      '..DMLMMMMMMLMD..',
      '..DMMMMMMMMSSD..',
      '..DMMMSSSSSSSD..',
      '...DMMSSSSSSD...',
      '....DSSSSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#2b1207', L: '#c97848', M: '#8c4722', S: '#5e2b11' },
  },
  raw_pork: {
    grid: [
      '................',
      '................',
      '....DDDDDDDD....',
      '...DPPPPPPPFD...',
      '..DPFFPPPPFFPD..',
      '..DPPPPPPPPPSD..',
      '..DPPPFFPPSSSD..',
      '...DPPPPPSSSD...',
      '....DSSSSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#571e29', P: '#f28095', F: '#ffdce3', S: '#c7586d' },
  },
  cooked_pork: {
    grid: [
      '................',
      '................',
      '....DDDDDDDD....',
      '...DMMMMMMMMD...',
      '..DMLLMMMMLLMD..',
      '..DMMMMMMMMSSD..',
      '..DMMMSSSSSSSD..',
      '...DMMSSSSSSD...',
      '....DSSSSSSD....',
      '.....DDDDDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#42200e', L: '#ebad78', M: '#bd7642', S: '#8a4c22' },
  },
  raw_chicken: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '....DPPPPPPDD...',
      '...DPPPPPPPPFD..',
      '...DPPPPPPPFFD..',
      '....DSSSSPPFFW..',
      '.....DDDDSSWW...',
      '.........DDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#613838', P: '#f5bcbc', F: '#ffdcdc', S: '#cfa0a0', W: '#fffcf2' },
  },
  cooked_chicken: {
    grid: [
      '................',
      '................',
      '.....DDDDDD.....',
      '....DMMMMMMDD...',
      '...DMLMMMMMMMD..',
      '...DMMMMMMMSSD..',
      '....DSSSSSSMMW..',
      '.....DDDDSSWW...',
      '.........DDD....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#47250b', L: '#e6a04c', M: '#bf7328', S: '#8a4c14', W: '#fffcf2' },
  },
  raw_mutton: {
    grid: [
      '................',
      '................',
      '....DDDDDDD.....',
      '...DRRRRRRFD....',
      '..DRFFRRRRFFW...',
      '..DRRRRRRSSW....',
      '...DRRRSSSW.....',
      '....DSSSSW......',
      '.....DDDD.......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#4f121b', R: '#db4057', F: '#ffe0e5', S: '#a62639', W: '#fffcf2' },
  },
  cooked_mutton: {
    grid: [
      '................',
      '................',
      '....DDDDDDD.....',
      '...DMMMMMMFD....',
      '..DMLLMMMMFFW...',
      '..DMMMMMMSSW....',
      '...DMMMSSSW.....',
      '....DSSSSW......',
      '.....DDDD.......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { D: '#331507', L: '#bd6d3e', M: '#8f4721', F: '#e8c499', S: '#612b10', W: '#fffcf2' },
  },
};

export function getItemSpriteSpec(item: ItemId): PixelSpriteSpec | null {
  const toolSpecMap: Partial<
    Record<ItemId, { grid: readonly string[]; palette: Record<string, string>; metal?: number }>
  > = {
    wooden_pickaxe: { grid: TOOL_GRIDS.pickaxe, palette: TIER_PALETTES.wood },
    stone_pickaxe: { grid: TOOL_GRIDS.pickaxe, palette: TIER_PALETTES.stone },
    iron_pickaxe: { grid: TOOL_GRIDS.pickaxe, palette: TIER_PALETTES.iron, metal: 0.55 },
    gold_pickaxe: { grid: TOOL_GRIDS.pickaxe, palette: TIER_PALETTES.gold, metal: 0.6 },
    diamond_pickaxe: { grid: TOOL_GRIDS.pickaxe, palette: TIER_PALETTES.diamond, metal: 0.45 },
    wooden_axe: { grid: TOOL_GRIDS.axe, palette: TIER_PALETTES.wood },
    wooden_sword: { grid: TOOL_GRIDS.sword, palette: TIER_PALETTES.wood },
    wooden_hoe: { grid: TOOL_GRIDS.hoe, palette: TIER_PALETTES.wood },
    stone_hoe: { grid: TOOL_GRIDS.hoe, palette: TIER_PALETTES.stone },
  };
  const tool = toolSpecMap[item];
  if (tool) {
    return {
      grid: tool.grid,
      palette: tool.palette,
      orientation: 'tool',
      metalness: tool.metal ?? 0.1,
      roughness: tool.metal ? 0.3 : 0.72,
    };
  }

  const armorMatch = item.match(/^(leather|iron|gold|diamond)_(helmet|chestplate|leggings|boots)$/);
  if (armorMatch) {
    const [, tier, slot] = armorMatch as [
      string,
      keyof typeof ARMOR_PALETTES,
      'helmet' | 'chestplate' | 'leggings' | 'boots',
    ];
    const grid =
      slot === 'helmet'
        ? HELMET_GRID
        : slot === 'chestplate'
          ? CHESTPLATE_GRID
          : slot === 'leggings'
            ? LEGGINGS_GRID
            : BOOTS_GRID;
    return {
      grid,
      palette: ARMOR_PALETTES[tier],
      orientation: 'flat',
      metalness: tier === 'leather' ? 0.08 : 0.58,
      roughness: tier === 'leather' ? 0.75 : 0.3,
    };
  }

  return FLAT_SPRITES[item] ?? null;
}

export interface BlockItemVisual {
  top: string;
  front: string;
  side: string;
  accent?: string;
  kind: 'block' | 'grass' | 'log' | 'planks' | 'table' | 'furnace' | 'chest' | 'bed' | 'campfire';
}

export function getBlockItemVisual(item: ItemId): BlockItemVisual | null {
  switch (item) {
    case 'grass':
      return { top: '#57ba3c', front: '#7d5438', side: '#66432b', accent: '#57ba3c', kind: 'grass' };
    case 'dirt':
      return { top: '#875c3e', front: '#754e34', side: '#61402a', accent: '#523420', kind: 'block' };
    case 'stone':
      return { top: '#94999e', front: '#7f848a', side: '#6c7075', accent: '#62666b', kind: 'block' };
    case 'cobblestone':
      return { top: '#9aa0a6', front: '#7a7f85', side: '#63686e', accent: '#484c52', kind: 'block' };
    case 'sand':
      return { top: '#f0dfaa', front: '#e0cf96', side: '#cbb880', accent: '#d1be84', kind: 'block' };
    case 'oak_log':
      return { top: '#c99b62', front: '#6e492a', side: '#54371f', accent: '#402814', kind: 'log' };
    case 'oak_leaves':
      return { top: '#4eb535', front: '#399124', side: '#2b731a', accent: '#1e5411', kind: 'block' };
    case 'oak_planks':
      return { top: '#cf9e5d', front: '#ba8748', side: '#a17239', accent: '#7a5223', kind: 'planks' };
    case 'crafting_table':
      return { top: '#c48d4f', front: '#946130', side: '#784c23', accent: '#472a11', kind: 'table' };
    case 'furnace':
      return { top: '#868b91', front: '#6b7075', side: '#585c61', accent: '#ff8a24', kind: 'furnace' };
    case 'chest':
      return { top: '#c2883e', front: '#a87231', side: '#8a5b24', accent: '#e3e8ee', kind: 'chest' };
    case 'bed':
      return { top: '#de3c3c', front: '#f5f2eb', side: '#8f5e32', accent: '#b82525', kind: 'bed' };
    case 'campfire':
      return { top: '#ff9524', front: '#6b4422', side: '#4f3116', accent: '#ffe169', kind: 'campfire' };
    case 'wool':
      return { top: '#f7f7f7', front: '#e6e8eb', side: '#cfd4d9', accent: '#ffffff', kind: 'block' };
    case 'sandstone':
      return { top: '#ecdba0', front: '#dcc686', side: '#c9b272', accent: '#b89f60', kind: 'block' };
    case 'stone_bricks':
      return { top: '#8b9096', front: '#777c82', side: '#666b70', accent: '#484c52', kind: 'block' };
    case 'bricks':
      return { top: '#a85140', front: '#944232', side: '#7d3629', accent: '#c9bfb2', kind: 'block' };
    case 'glass':
      return { top: '#c4f0ff', front: '#9ee2fa', side: '#83d1ed', accent: '#ffffff', kind: 'block' };
    case 'snow_block':
      return { top: '#ffffff', front: '#edf5fa', side: '#dce9f2', accent: '#ffffff', kind: 'block' };
    case 'ice':
      return { top: '#a5dbff', front: '#84c5f7', side: '#6bb2eb', accent: '#e0f4ff', kind: 'block' };
    case 'bookshelf':
      return { top: '#cf9e5d', front: '#824334', side: '#a17239', accent: '#e3c862', kind: 'planks' };
    case 'birch_log':
      return { top: '#d6c198', front: '#ebe8df', side: '#d9d5cb', accent: '#2b2b2b', kind: 'log' };
    case 'birch_leaves':
      return { top: '#78b856', front: '#5f9e3e', side: '#4b822f', accent: '#396622', kind: 'block' };
    case 'spruce_log':
      return { top: '#946c43', front: '#452c18', side: '#362111', accent: '#241509', kind: 'log' };
    case 'spruce_leaves':
      return { top: '#3c7a49', front: '#2c6137', side: '#214c2a', accent: '#16381d', kind: 'block' };
    case 'acacia_log':
      return { top: '#c4663b', front: '#6c655c', side: '#575149', accent: '#3d3933', kind: 'log' };
    case 'acacia_leaves':
      return { top: '#7aa838', front: '#628a29', side: '#4f701f', accent: '#3a5415', kind: 'block' };
    case 'cactus':
      return { top: '#57a83e', front: '#448f2e', side: '#357322', accent: '#1f4a13', kind: 'block' };
    default:
      return null;
  }
}

export function renderItemIconDataUrl(item: ItemId): string | null {
  if (typeof document === 'undefined') return null;
  const spec = getItemSpriteSpec(item);
  const block = getBlockItemVisual(item);
  if (!spec && !block) return null;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  if (spec) {
    for (let y = 0; y < 16; y++) {
      const row = spec.grid[y] || '';
      for (let x = 0; x < 16; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        const hex = spec.palette[ch];
        if (!hex) continue;
        ctx.fillStyle = hex;
        ctx.fillRect(x * 2, y * 2, 2, 2);
      }
    }
    return c.toDataURL();
  }

  if (block) {
    // Crisp Minecraft-style isometric voxel block icon on 32x32 canvas
    const poly = (pts: [number, number][], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    const topPts: [number, number][] = [
      [16, 3],
      [28, 9],
      [16, 15],
      [4, 9],
    ];
    const leftPts: [number, number][] = [
      [4, 9],
      [16, 15],
      [16, 29],
      [4, 23],
    ];
    const rightPts: [number, number][] = [
      [16, 15],
      [28, 9],
      [28, 23],
      [16, 29],
    ];

    poly(topPts, block.top);
    poly(leftPts, block.front);
    poly(rightPts, block.side);

    if (block.kind === 'grass' && block.accent) {
      poly(
        [
          [4, 9],
          [16, 15],
          [16, 19],
          [12, 17],
          [9, 17],
          [4, 13],
        ],
        block.accent
      );
      poly(
        [
          [16, 15],
          [28, 9],
          [28, 13],
          [22, 16],
          [19, 18],
          [16, 19],
        ],
        '#469c30'
      );
    } else if (block.kind === 'planks' && block.accent) {
      ctx.strokeStyle = block.accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, 14);
      ctx.lineTo(16, 20);
      ctx.lineTo(28, 14);
      ctx.moveTo(4, 19);
      ctx.lineTo(16, 25);
      ctx.lineTo(28, 19);
      ctx.stroke();
    } else if (block.kind === 'log' && block.accent) {
      poly(
        [
          [16, 6],
          [23, 9],
          [16, 12],
          [9, 9],
        ],
        '#b07d46'
      );
      ctx.fillStyle = block.accent;
      ctx.fillRect(7, 13, 2, 10);
      ctx.fillRect(12, 16, 2, 10);
      ctx.fillRect(20, 15, 2, 10);
    } else if (block.kind === 'table' && block.accent) {
      ctx.strokeStyle = block.accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, 5);
      ctx.lineTo(24, 11);
      ctx.moveTo(8, 7);
      ctx.lineTo(20, 13);
      ctx.moveTo(8, 11);
      ctx.lineTo(20, 5);
      ctx.moveTo(12, 13);
      ctx.lineTo(24, 7);
      ctx.stroke();
      ctx.fillStyle = block.accent;
      ctx.fillRect(7, 16, 5, 5);
      ctx.fillRect(20, 16, 4, 6);
    } else if (block.kind === 'furnace' && block.accent) {
      ctx.fillStyle = '#2d3033';
      ctx.fillRect(7, 16, 6, 4);
      ctx.fillStyle = block.accent;
      ctx.fillRect(7, 22, 6, 4);
    } else if (block.kind === 'chest' && block.accent) {
      ctx.strokeStyle = '#4a2e10';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, 14);
      ctx.lineTo(16, 20);
      ctx.lineTo(28, 14);
      ctx.stroke();
      ctx.fillStyle = block.accent;
      ctx.fillRect(9, 15, 3, 4);
    } else if (block.kind === 'bed') {
      poly(
        [
          [16, 4],
          [22, 7],
          [16, 10],
          [10, 7],
        ],
        '#ffffff'
      );
    } else if (block.kind === 'campfire' && block.accent) {
      ctx.fillStyle = block.top;
      ctx.fillRect(12, 5, 8, 9);
      ctx.fillStyle = block.accent;
      ctx.fillRect(14, 7, 4, 6);
    } else if (block.accent) {
      ctx.fillStyle = block.accent;
      ctx.fillRect(7, 15, 3, 3);
      ctx.fillRect(11, 20, 3, 3);
      ctx.fillRect(20, 15, 3, 3);
    }

    // Crisp outer cube edge outline
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, 3);
    ctx.lineTo(28, 9);
    ctx.lineTo(28, 23);
    ctx.lineTo(16, 29);
    ctx.lineTo(4, 23);
    ctx.lineTo(4, 9);
    ctx.closePath();
    ctx.stroke();
    return c.toDataURL();
  }

  return null;
}

const voxelGeometryCache = new Map<ItemId, THREE.BufferGeometry>();

function buildExtrudedVoxelGeometry(spec: PixelSpriteSpec): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pxSize = 0.028; // 16 * 0.028 = 0.448 units full tool length
  const depth = 0.036;
  const col = new THREE.Color();

  // Offset so handle sits at (0,0,0) for tools or center sits at (0,0.16,0) for flat items
  const isTool = spec.orientation === 'tool';
  const originX = isTool ? 2.5 : 8.0;
  const originY = isTool ? 13.5 : 13.0;

  let vCount = 0;

  const pushFace = (
    verts: [number, number, number][],
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number
  ) => {
    for (const [vx, vy, vz] of verts) {
      positions.push(vx, vy, vz);
      normals.push(nx, ny, nz);
      colors.push(r, g, b);
    }
    indices.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
    vCount += 4;
  };

  const isOpaque = (x: number, y: number) => {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return false;
    const ch = spec.grid[y]?.[x];
    return Boolean(ch && ch !== '.' && spec.palette[ch]);
  };

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = spec.grid[y]?.[x];
      if (!ch || ch === '.') continue;
      const hex = spec.palette[ch];
      if (!hex) continue;
      col.set(hex);

      const x0 = (x - originX) * pxSize;
      const x1 = x0 + pxSize;
      const y1 = (originY - y) * pxSize;
      const y0 = y1 - pxSize;
      const z0 = -depth * 0.5;
      const z1 = depth * 0.5;

      // Front (+Z) & Back (-Z) always visible
      pushFace(
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        0,
        0,
        1,
        col.r,
        col.g,
        col.b
      );
      pushFace(
        [
          [x1, y0, z0],
          [x0, y0, z0],
          [x0, y1, z0],
          [x1, y1, z0],
        ],
        0,
        0,
        -1,
        col.r * 0.92,
        col.g * 0.92,
        col.b * 0.92
      );

      // Exposed outer rim edges
      if (!isOpaque(x - 1, y)) {
        pushFace(
          [
            [x0, y0, z0],
            [x0, y0, z1],
            [x0, y1, z1],
            [x0, y1, z0],
          ],
          -1,
          0,
          0,
          col.r * 0.85,
          col.g * 0.85,
          col.b * 0.85
        );
      }
      if (!isOpaque(x + 1, y)) {
        pushFace(
          [
            [x1, y0, z1],
            [x1, y0, z0],
            [x1, y1, z0],
            [x1, y1, z1],
          ],
          1,
          0,
          0,
          col.r * 0.85,
          col.g * 0.85,
          col.b * 0.85
        );
      }
      if (!isOpaque(x, y - 1)) {
        pushFace(
          [
            [x0, y1, z1],
            [x1, y1, z1],
            [x1, y1, z0],
            [x0, y1, z0],
          ],
          0,
          1,
          0,
          col.r * 0.96,
          col.g * 0.96,
          col.b * 0.96
        );
      }
      if (!isOpaque(x, y + 1)) {
        pushFace(
          [
            [x0, y0, z0],
            [x1, y0, z0],
            [x1, y0, z1],
            [x0, y0, z1],
          ],
          0,
          -1,
          0,
          col.r * 0.78,
          col.g * 0.78,
          col.b * 0.78
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

export function getItemVoxelGeometry(item: ItemId): THREE.BufferGeometry | null {
  const cached = voxelGeometryCache.get(item);
  if (cached) return cached;
  const spec = getItemSpriteSpec(item);
  if (!spec) return null;
  const geo = buildExtrudedVoxelGeometry(spec);
  voxelGeometryCache.set(item, geo);
  return geo;
}

function buildMiniBlockMesh(visual: BlockItemVisual, size: number): THREE.Group {
  const g = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: visual.top, roughness: 0.78 });
  const frontMat = new THREE.MeshStandardMaterial({ color: visual.front, roughness: 0.8 });
  const sideMat = new THREE.MeshStandardMaterial({ color: visual.side, roughness: 0.82 });
  // BoxGeometry faces: +X, -X, +Y, -Y, +Z, -Z
  const mats = [sideMat, sideMat, topMat, sideMat, frontMat, frontMat];
  const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats);
  cube.position.y = size * 0.5;
  g.add(cube);

  if (visual.kind === 'grass' && visual.accent) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.02, size * 0.24, size * 1.02),
      new THREE.MeshStandardMaterial({ color: visual.accent, roughness: 0.76 })
    );
    cap.position.y = size * 0.89;
    g.add(cap);
  } else if (visual.kind === 'chest' && visual.accent) {
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.22, size * 0.28, size * 0.1),
      new THREE.MeshStandardMaterial({ color: visual.accent, metalness: 0.5, roughness: 0.3 })
    );
    latch.position.set(0, size * 0.62, -size * 0.5);
    g.add(latch);
  } else if (visual.kind === 'furnace' && visual.accent) {
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.48, size * 0.3, size * 0.08),
      new THREE.MeshBasicMaterial({ color: visual.accent })
    );
    mouth.position.set(0, size * 0.32, -size * 0.5);
    g.add(mouth);
  } else if (visual.kind === 'table' && visual.accent) {
    const gridCap = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.72, 0.015, size * 0.72),
      new THREE.MeshStandardMaterial({ color: visual.accent, roughness: 0.85 })
    );
    gridCap.position.y = size + 0.004;
    g.add(gridCap);
  } else if (visual.kind === 'bed') {
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.78, size * 0.16, size * 0.32),
      new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.85 })
    );
    pillow.position.set(0, size * 1.05, size * 0.25);
    g.add(pillow);
  } else if (visual.kind === 'planks' && visual.accent) {
    const seamMat = new THREE.MeshStandardMaterial({ color: visual.accent, roughness: 0.88 });
    for (const ry of [0.28, 0.72]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.06, size * 1.02), seamMat);
      seam.position.y = size * ry;
      g.add(seam);
    }
  } else if (visual.kind === 'log' && visual.accent) {
    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.65, 0.014, size * 0.65),
      new THREE.MeshStandardMaterial({ color: '#b07d46', roughness: 0.85 })
    );
    ring.position.y = size + 0.004;
    g.add(ring);
  }
  return g;
}

export function createMinecraftItemMesh(item: ItemId, forDrop = false): THREE.Group {
  const g = new THREE.Group();

  // Torch & Lantern keep dedicated 3D voxel geometry
  if (item === 'torch') {
    const stick = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.38, 0.075),
      new THREE.MeshStandardMaterial({ color: 0x6f4b28, roughness: 0.9 })
    );
    stick.position.y = 0.19;
    const coal = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.07, 0.085),
      new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.85 })
    );
    coal.position.y = 0.4;
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.11, 0.085),
      new THREE.MeshBasicMaterial({ color: 0xffcf54 })
    );
    flame.position.y = 0.48;
    g.add(stick, coal, flame);
    if (forDrop) g.scale.setScalar(0.7);
    return g;
  }

  if (item === 'lantern') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2f3640, metalness: 0.7, roughness: 0.35 })
    );
    frame.position.y = 0.14;
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.2, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xffe896 })
    );
    glow.position.y = 0.14;
    g.add(frame, glow);
    return g;
  }

  // Block items render as mini 3D textured/layered blocks
  const blockVis = getBlockItemVisual(item);
  if (blockVis) {
    const mini = buildMiniBlockMesh(blockVis, forDrop ? 0.28 : 0.26);
    if (!forDrop) {
      mini.position.y = 0.02;
      mini.rotation.set(0.14, -Math.PI * 0.24, 0.06);
    }
    return mini;
  }

  // Extruded 3D pixel-art Minecraft sprite for all tools, food, ingots, armor & resources!
  const spec = getItemSpriteSpec(item);
  const geo = getItemVoxelGeometry(item);
  if (spec && geo) {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: spec.roughness ?? 0.6,
      metalness: spec.metalness ?? 0.08,
    });
    const mesh = new THREE.Mesh(geo, mat);
    if (forDrop) {
      mesh.scale.setScalar(0.85);
      mesh.position.y = 0.16;
    } else if (spec.orientation === 'tool') {
      // Face the wide 16x16 pixel silhouette 3/4 toward the camera with handle upright and head angled forward-inward
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = -Math.PI * 0.24;
      mesh.rotation.z = Math.PI / 4;
      mesh.position.set(0, 0.04, 0);
      mesh.scale.setScalar(1.28);
    } else {
      // Flat items (apple, steak, ingot, water bottle, seeds, armor) face 3/4 toward the camera clearly
      mesh.rotation.y = -Math.PI * 0.16;
      mesh.position.set(0, 0.08, 0);
      mesh.scale.setScalar(1.08);
    }
    g.add(mesh);
    return g;
  }

  // Fallback mini cube
  const color = ITEM_META[item]?.placeBlock === BlockType.Cobblestone ? 0x80868c : 0x9aa0a6;
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72 })
  );
  fallback.position.y = 0.14;
  g.add(fallback);
  return g;
}
