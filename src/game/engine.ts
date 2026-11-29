import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BiomeType,
  BlockType,
  CameraPOV,
  CampfireState,
  ChestState,
  EquippedArmor,
  FurnaceState,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  InventorySlot,
  ItemId,
  PlayerVitals,
  SeasonType,
  SkinConfig,
  WeatherType,
  WorldConfig,
} from '../types/game';
import { BLOCK_META, CHUNK_HEIGHT, CHUNK_SIZE, ITEM_META, WATER_LEVEL } from './constants';
import { createWorldTextures, AtlasTextures } from './textures';
import {
  blockIndex,
  chunkCoord,
  chunkKey,
  findNearestOcean,
  findNearestRiver,
  findNearestRuin,
  findNearestVillage,
  generateChunkData,
  getBiome,
  getTerrainHeight,
  getVillageAtCell,
  localCoord,
  WORLD_SEED,
} from './worldGen';
import { buildChunkGeometry } from './chunkMesher';
import {
  animateCharacterRig,
  applyArmorToRig,
  applySkinToRig,
  buildCharacterRig,
  CharacterRig,
  createHeldItemMesh,
} from './characterModel';
import { AnimalSystem } from './animalSystem';
import { VillagerSystem } from './villagerSystem';
import { consumeFoodItem, createInitialVitals, stepSurvivalVitals } from './survival';
import { findSmeltingRecipe } from './recipes';
import { soundEngine } from './audio';
import { processCreativeJumpPress, shouldAutoJump } from './movement';
import { createMinecraftItemMesh } from './itemSprites';
import { formatCommandHelp, parseSlashCommand } from './commands';

interface LoadedChunk {
  cx: number;
  cz: number;
  key: string;
  data: Uint8Array;
  group: THREE.Group;
  opaqueMesh: THREE.Mesh | null;
  leavesMesh: THREE.Mesh | null;
  plantsMesh: THREE.Mesh | null;
  waterMesh: THREE.Mesh | null;
  translucentMesh: THREE.Mesh | null;
  fadeProgress: number; // 0 -> 1 smooth fade-in
  dirty: boolean;
}

interface FallingTree {
  group: THREE.Group;
  pivot: THREE.Vector3;
  fallAxis: THREE.Vector3;
  angle: number;
  angVel: number;
  phase: 'falling' | 'grounded';
  groundTimer: number;
  logCount: number;
  logItem: ItemId;
  appleDrop: boolean;
  leafWorldPositions: THREE.Vector3[];
}

interface ItemDrop {
  item: ItemId;
  count: number;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenInteractable: (
    kind: 'crafting_table' | 'furnace' | 'chest' | 'campfire',
    key: string
  ) => void;
  onGameOver: () => void;
  onToast: (msg: string) => void;
  onChatMessage?: (sender: string, text: string, kind: 'chat' | 'system' | 'error') => void;
}

export class PixelCraftEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private isPreviewMode = true;

  private textures!: AtlasTextures;
  private opaqueMat!: THREE.MeshStandardMaterial;
  private leavesMat!: THREE.MeshStandardMaterial;
  private plantsMat!: THREE.MeshStandardMaterial;
  private waterMat!: THREE.ShaderMaterial;
  private translucentMat!: THREE.MeshStandardMaterial;

  // World Metadata & Mode
  public worldName = 'Dunia Baru';
  public worldSeed = WORLD_SEED;
  public gameMode: GameMode = 'survival';
  public cheatsEnabled = false;
  public season: SeasonType = 'summer';
  public isFlying = false;
  private lastJumpPressMs = 0;
  private touchDescendHeld = false;

  // Lighting & Sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private ambientCaveLight!: THREE.AmbientLight;
  private sunMesh!: THREE.Mesh;
  private moonMesh!: THREE.Mesh;
  private starsPoints!: THREE.Points;
  private cloudGroup!: THREE.Group;
  private godRayGroup!: THREE.Group;
  private dynamicLights: THREE.PointLight[] = [];
  private heldPointLight!: THREE.PointLight;
  private torchBlockPositions: { x: number; y: number; z: number; kind: 'torch' | 'lantern' | 'campfire' }[] = [];

  // Weather
  private weather: WeatherType = 'clear';
  private weatherTimer = 95;
  private lightningFlash = 0;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;

  // Chunks
  private chunks = new Map<string, LoadedChunk>();
  private modifiedBlocks = new Map<string, BlockType>();
  private cropTimers = new Map<string, number>();

  // Player
  public gameState: GameState = 'title';
  private playerPos = new THREE.Vector3(0.5, 22, 0.5);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = -0.1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private pov: CameraPOV = 'first';
  private povBlend = 0; // 0=first, 1=third
  private crouching = false;
  private sitting = false;
  private swimming = false;
  private walkPhase = 0;
  private stepDistAccum = 0;
  private landSquash = 0;
  private cameraShake = 0;
  private rightSwingTimer = 0;
  private leftSwingTimer = 0;
  private autoJumpCooldown = 0;

  // Character Rigs (Third Person & First Person Viewmodel)
  private thirdPersonRig!: CharacterRig;
  private fpRigGroup!: THREE.Group;
  private fpRightArm!: THREE.Group;
  private fpLeftArm!: THREE.Group;
  private fpMainHandHolder!: THREE.Group;
  private fpOffhandHolder!: THREE.Group;
  private skinConfig: SkinConfig;

  // Inventory & Survival
  public vitals: PlayerVitals = createInitialVitals();
  public inventory: InventorySlot[] = Array.from({ length: 36 }, () => ({ item: null, count: 0 }));
  public offhand: InventorySlot = { item: 'torch', count: 8 };
  public armor: EquippedArmor = {
    helmet: { item: null, count: 0 },
    chestplate: { item: null, count: 0 },
    leggings: { item: null, count: 0 },
    boots: { item: null, count: 0 },
  };
  public hotbarIndex = 0;
  public furnaces = new Map<string, FurnaceState>();
  public campfires = new Map<string, CampfireState>();
  public chests = new Map<string, ChestState>();

  // World Systems
  private animals!: AnimalSystem;
  private villagers!: VillagerSystem;
  private fallingTrees: FallingTree[] = [];
  private itemDrops: ItemDrop[] = [];
  private particlePool: Particle[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private readonly MAX_PARTICLES = 320;

  // Raycast & Block Break
  private raycaster = new THREE.Raycaster();
  private targetBlock: { x: number; y: number; z: number; nx: number; ny: number; nz: number; type: BlockType } | null = null;
  private targetAnimalId: number | null = null;
  private targetVillagerId: number | null = null;
  private breakKey: string | null = null;
  private breakProgress = 0;
  private breakOverlayMesh!: THREE.Mesh;
  private targetWireframe!: THREE.LineSegments;

  // Input state
  private keys = new Set<string>();
  private mouseLeftHeld = false;
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private touchAttackHeld = false;
  private isPointerLocked = false;
  private isDraggingLook = false;
  private lastPointer = { x: 0, y: 0 };

  // Loop & Timing
  private settings: GameSettings;
  private time = 0;
  private dayTime = 0.32; // Start at vibrant morning golden hour!
  private dayCount = 1;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private frameId = 0;
  private disposed = false;
  private externalPaused = false;

  // Scratch vectors (zero GC in loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _quat = new THREE.Quaternion();
  private readonly _scale = new THREE.Vector3();
  private readonly _sunColor = new THREE.Color();
  private readonly _skyColor = new THREE.Color();
  private readonly _fogColor = new THREE.Color();
  private readonly _camDir = new THREE.Vector3();
  private readonly _rightVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialSkin: SkinConfig,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.skinConfig = { ...initialSkin };
    this.callbacks = callbacks;

    this.initInventoryStarter();
    this.initRendererAndScene();
    this.initSkyAndWeather();
    this.initParticles();
    this.initPlayerModels();
    this.animals = new AnimalSystem(this.scene);
    this.animals.spawnInitialPopulation((x, z) => getTerrainHeight(x, z, this.worldSeed));
    this.villagers = new VillagerSystem(this.scene);

    const spawnY = getTerrainHeight(0, 0, this.worldSeed) + 1.5;
    this.playerPos.set(0.5, spawnY, 0.5);

    // Pre-generate initial nearby chunks around spawn for immediate vista
    this.updateChunks(true);
    this.bindInputEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  private initInventoryStarter() {
    this.inventory = Array.from({ length: 36 }, () => ({ item: null, count: 0 }));
    this.inventory[0] = { item: 'wooden_pickaxe', count: 1 };
    this.inventory[1] = { item: 'wooden_axe', count: 1 };
    this.inventory[2] = { item: 'wooden_hoe', count: 1 };
    this.inventory[3] = { item: 'oak_planks', count: 12 };
    this.inventory[4] = { item: 'apple', count: 4 };
    this.inventory[5] = { item: 'water_bottle', count: 2 };
    this.inventory[6] = { item: 'wheat_seeds', count: 6 };
    this.inventory[7] = { item: 'torch', count: 8 };
    this.offhand = { item: 'torch', count: 8 };
    this.hotbarIndex = 0;
  }

  private initRendererAndScene() {
    this.isSoftwareGl = (() => {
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

    const win = window as unknown as Record<string, unknown>;
    const isApkBuild = Boolean(win.Capacitor || win.cordova || win.AndroidBridge);
    this.isPreviewMode = !isApkBuild;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isPreviewMode && this.settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = !this.isPreviewMode && !this.isSoftwareGl && this.settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.applyQualityToRenderer();

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x78a7ff);
    this.scene.fog = new THREE.Fog(0x78a7ff, 36, this.settings.renderDistance * CHUNK_SIZE * 1.15);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.1, 350);

    // Studio environment map only in full APK build (keeps Preview fast & colors punchy)
    if (!this.isPreviewMode && !this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.textures = createWorldTextures(
      this.isSoftwareGl ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy())
    );

    // Opaque terrain material with wet-rain, caustics, and +30% vivid saturation & contrast
    this.opaqueMat = new THREE.MeshStandardMaterial({
      map: this.textures.map,
      bumpMap: this.isSoftwareGl || this.isPreviewMode ? null : this.textures.bumpMap,
      bumpScale: this.isSoftwareGl || this.isPreviewMode ? 0 : 0.03,
      roughnessMap: this.isSoftwareGl ? null : this.textures.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      vertexColors: true,
    });
    this.opaqueMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWaterLevel = { value: WATER_LEVEL };
      shader.uniforms.uRainWetness = { value: 0 };
      this.opaqueMat.userData.shader = shader;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWaterLevel;
          uniform float uRainWetness;
          varying vec3 vWorldPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 srgbC = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
          float lumaS = dot(srgbC, vec3(0.299, 0.587, 0.114));
          srgbC = mix(vec3(lumaS), srgbC, 1.28);
          srgbC = clamp((srgbC - 0.5) * 1.12 + 0.5, 0.0, 1.0);
          diffuseColor.rgb = pow(srgbC, vec3(2.2));
          if (vWorldPos.y < uWaterLevel + 0.1) {
            float c1 = sin(vWorldPos.x * 2.8 + uTime * 2.4) * cos(vWorldPos.z * 2.8 - uTime * 1.9);
            float c2 = sin((vWorldPos.x + vWorldPos.z) * 3.6 - uTime * 2.9);
            float caustic = smoothstep(0.35, 0.95, (c1 + c2) * 0.5 + 0.35);
            diffuseColor.rgb += vec3(0.14, 0.28, 0.34) * caustic;
          }
          if (uRainWetness > 0.01) {
            diffuseColor.rgb *= mix(1.0, 0.8, uRainWetness);
          }`
        );
    };

    // Leaves material with wind sway + saturated Minecraft sunlit foliage
    this.leavesMat = new THREE.MeshStandardMaterial({
      map: this.textures.map,
      roughness: 0.84,
      metalness: 0.0,
      vertexColors: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    this.leavesMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uSunIntensity = { value: 1 };
      this.leavesMat.userData.shader = shader;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vLeafWorldPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wp = modelMatrix * vec4(transformed, 1.0);
          float sway = sin(uTime * 2.2 + wp.x * 0.7 + wp.z * 0.5) * 0.065;
          float swayZ = cos(uTime * 1.8 + wp.y * 0.8 + wp.z * 0.6) * 0.045;
          transformed.x += sway;
          transformed.z += swayZ;
          vLeafWorldPos = wp.xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSunIntensity;\nvarying vec3 vLeafWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 srgbL = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
          float lumaL = dot(srgbL, vec3(0.299, 0.587, 0.114));
          srgbL = mix(vec3(lumaL), srgbL, 1.28);
          srgbL = clamp((srgbL - 0.5) * 1.10 + 0.5, 0.0, 1.0);
          diffuseColor.rgb = pow(srgbL, vec3(2.2));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(1.02, 1.12, 0.9), uSunIntensity * 0.5);`
        );
    };

    // Plants / Crops material with wind sway & crisp vivid colors
    this.plantsMat = new THREE.MeshStandardMaterial({
      map: this.textures.map,
      roughness: 0.85,
      vertexColors: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    this.plantsMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      this.plantsMat.userData.shader = shader;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float tip = fract(position.y);
          float gust = sin(uTime * 2.4 + position.x * 0.9 + position.z * 0.7) * 0.045 * tip;
          transformed.x += gust;
          transformed.z += gust * 0.6;`
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float lumaP = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = clamp(mix(vec3(lumaP), diffuseColor.rgb, 1.28), 0.0, 1.0);`
      );
    };

    // Clear reflective rippled water shader
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x88ccf8) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff1cf) },
        uFogColor: { value: new THREE.Color(0x9bd2f5) },
        uFogNear: { value: 24 },
        uFogFar: { value: 64 },
        uOpacity: { value: 0.74 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 p = position;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          float wave = sin(wp.x * 1.8 + uTime * 2.3) * 0.035 + cos(wp.z * 2.1 - uTime * 1.9) * 0.035;
          p.y += wave;
          vWave = wave;
          vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSkyColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uOpacity;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 n = normalize(vec3(
            sin(vWorldPos.x * 3.4 + uTime * 2.8) * 0.12,
            1.0,
            cos(vWorldPos.z * 3.2 - uTime * 2.5) * 0.12
          ));
          float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
          vec3 deepWater = vec3(0.08, 0.36, 0.48);
          vec3 shallowTint = vec3(0.16, 0.56, 0.64);
          vec3 base = mix(deepWater, shallowTint, clamp(vWave * 8.0 + 0.5, 0.0, 1.0));
          // Sky & tree canopy green-blue reflection tint
          vec3 refl = mix(uSkyColor, vec3(0.24, 0.5, 0.34), 0.16);
          vec3 col = mix(base, refl, clamp(fresnel * 0.85 + 0.18, 0.0, 0.92));
          // Sun specular shimmer
          vec3 halfV = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(n, halfV), 0.0), 90.0);
          col += uSunColor * spec * 0.9;
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogFactor);
          gl_FragColor = vec4(col, mix(uOpacity, 0.92, fresnel));
        }
      `,
      transparent: true,
      depthWrite: false,
    });

    // Glass & Ice translucent material
    this.translucentMat = new THREE.MeshStandardMaterial({
      map: this.textures.map,
      transparent: true,
      opacity: 0.72,
      roughness: 0.14,
      metalness: 0.08,
      vertexColors: true,
      depthWrite: false,
    });

    // Block target wireframe & crack overlay
    const boxGeo = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    this.targetWireframe = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: 0x101418, transparent: true, opacity: 0.75 })
    );
    this.targetWireframe.visible = false;
    this.scene.add(this.targetWireframe);

    this.breakOverlayMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.01, 1.01, 1.01),
      new THREE.MeshBasicMaterial({
        map: this.textures.crackTextures[0],
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.breakOverlayMesh.visible = false;
    this.scene.add(this.breakOverlayMesh);
  }

  private initSkyAndWeather() {
    this.hemiLight = new THREE.HemisphereLight(0x9ac4ff, 0x6a7852, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientCaveLight = new THREE.AmbientLight(0xdceaff, 0.38);
    this.scene.add(this.ambientCaveLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d8, 1.38);
    this.sunLight.castShadow = !this.isPreviewMode && !this.isSoftwareGl && this.settings.quality !== 'low';
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.025;
    this.updateShadowFrustumSize();
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sun & Moon orbs
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xcfe8ff, fog: false })
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    // Bright night stars
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 155;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xf4f8ff, size: 1.4, fog: false, transparent: true, opacity: 0 })
    );
    this.scene.add(this.starsPoints);

    // Varied 3D voxel clouds across 6 distinct cloud formations
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    for (let i = 0; i < 20; i++) {
      const c = new THREE.Group();
      const shapeType = i % 6;
      const addCloudBox = (w: number, h: number, d: number, px: number, py: number, pz: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cloudMat);
        m.position.set(px, py, pz);
        m.castShadow = !this.isSoftwareGl;
        c.add(m);
      };
      if (shapeType === 0) {
        addCloudBox(18, 2.6, 10, 0, 0, 0);
        addCloudBox(11, 2.4, 7, 2, 1.8, 0.5);
        addCloudBox(6, 1.8, 5, -5, 1.2, -1);
      } else if (shapeType === 1) {
        addCloudBox(24, 2.2, 6, 0, 0, 0);
        addCloudBox(14, 1.8, 5, 4, 0.8, 3);
      } else if (shapeType === 2) {
        addCloudBox(10, 3.2, 10, 0, 0, 0);
        addCloudBox(8, 2.4, 8, -3, 1.4, 3);
        addCloudBox(7, 2.0, 6, 4, 1.0, -3);
      } else if (shapeType === 3) {
        addCloudBox(14, 2.2, 7, -4, 0, -2);
        addCloudBox(14, 2.2, 7, 4, 0, 3);
        addCloudBox(9, 2.6, 6, 0, 1.6, 0.5);
      } else if (shapeType === 4) {
        addCloudBox(9, 2.2, 8, 0, 0, 0);
        addCloudBox(6, 1.6, 5, 7, 0.2, 2);
        addCloudBox(5, 1.6, 5, -6, 0.2, -2);
      } else {
        addCloudBox(16, 2.4, 12, 0, 0, 0);
        addCloudBox(12, 2.4, 8, 0, 2.0, 0);
        addCloudBox(6, 1.8, 5, 1, 3.6, 0);
      }
      c.position.set(((i % 5) - 2) * 34 + (i % 2) * 8, 52 + (i % 4) * 2.2, (Math.floor(i / 5) - 1.5) * 36);
      this.cloudGroup.add(c);
    }
    this.scene.add(this.cloudGroup);

    // Volumetric God Ray Light Shafts (soft feathered sunbeams, morning & evening)
    this.godRayGroup = new THREE.Group();
    const rayGeo = new THREE.PlaneGeometry(11, 48);
    const rayMat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.14 },
        uColor: { value: new THREE.Color(0xffe8a6) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float horiz = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.4, vUv.y);
          float alpha = horiz * vert * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    for (let i = 0; i < 6; i++) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set((i - 2.5) * 12, 24, ((i * 7) % 5 - 2) * 10);
      ray.rotation.y = (i % 3) * 0.45 - 0.3;
      this.godRayGroup.add(ray);
    }
    this.scene.add(this.godRayGroup);

    // Dynamic PointLights pool (held + nearby placed torches/lanterns/campfires)
    this.heldPointLight = new THREE.PointLight(0xffb55a, 0, 14, 1.6);
    this.scene.add(this.heldPointLight);
    const lightPoolCount = this.isSoftwareGl ? 1 : 5;
    for (let i = 0; i < lightPoolCount; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 16, 1.6);
      this.scene.add(pl);
      this.dynamicLights.push(pl);
    }

    // Rain streak particles
    const rainCount = 900;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.rainPositions[i * 3 + 1] = Math.random() * 24;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xaad4f5, size: 0.16, transparent: true, opacity: 0.65 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private updateShadowFrustumSize() {
    const res = this.settings.quality === 'ultra' ? 2048 : this.settings.quality === 'medium' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(res, res);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    const d = this.settings.quality === 'ultra' ? 46 : 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 140;
  }

  private initParticles() {
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particlePool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0xffffff),
        life: 0,
        maxLife: 1,
        size: 0.12,
        gravity: 12,
      });
    }
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      this.MAX_PARTICLES
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this._mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this.particleMesh.setColorAt(i, this._sunColor.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);
  }

  private spawnParticles(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 3.2,
    size = 0.12,
    gravity = 12
  ) {
    let spawned = 0;
    for (let i = 0; i < this.MAX_PARTICLES && spawned < count; i++) {
      const p = this.particlePool[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin).addScaledVector(
          this._v1.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5),
          0.6
        );
        p.vel.set(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * speed * 1.4 + 0.6,
          (Math.random() - 0.5) * speed * 2
        );
        p.color.setHex(colorHex);
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.6;
        p.size = size * (0.7 + Math.random() * 0.6);
        p.gravity = gravity;
        spawned++;
      }
    }
  }

  private initPlayerModels() {
    this.thirdPersonRig = buildCharacterRig(this.skinConfig);
    applyArmorToRig(this.thirdPersonRig, this.armor);
    this.scene.add(this.thirdPersonRig.root);

    // First-person held item viewmodel ONLY (no hands/arms rendered in 1P, compact corner framing)
    this.fpRigGroup = new THREE.Group();
    this.camera.add(this.fpRigGroup);
    this.scene.add(this.camera);

    const fpItemX = THREE.MathUtils.clamp(this.camera.aspect * 0.25, 0.16, 0.34);

    this.fpRightArm = new THREE.Group();
    this.fpRightArm.position.set(fpItemX, -0.27, -0.52);
    this.fpRightArm.rotation.set(0.02, -0.14, 0.04);
    this.fpMainHandHolder = new THREE.Group();
    this.fpMainHandHolder.scale.setScalar(0.56);
    this.fpRightArm.add(this.fpMainHandHolder);

    this.fpLeftArm = new THREE.Group();
    this.fpLeftArm.position.set(-fpItemX, -0.29, -0.54);
    this.fpLeftArm.rotation.set(0.02, 0.14, -0.04);
    this.fpOffhandHolder = new THREE.Group();
    this.fpOffhandHolder.scale.setScalar(0.54);
    this.fpLeftArm.add(this.fpOffhandHolder);

    this.fpRigGroup.add(this.fpRightArm, this.fpLeftArm);
    this.refreshHeldMeshes();
  }

  public refreshHeldMeshes() {
    const mainItem = this.inventory[this.hotbarIndex]?.item ?? null;
    const offItem = this.offhand.item;

    const replaceHolder = (holder: THREE.Group, item: ItemId | null) => {
      while (holder.children.length > 0) holder.remove(holder.children[0]);
      const mesh = createHeldItemMesh(item);
      if (mesh) holder.add(mesh);
    };

    const applyFpHolderPose = (holder: THREE.Group, item: ItemId | null, isRight: boolean) => {
      const s = isRight ? 1 : -1;
      if (!item) {
        holder.position.set(0, 0, 0);
        holder.rotation.set(0, 0, 0);
        return;
      }
      const meta = ITEM_META[item];
      if (item === 'torch' || item === 'lantern') {
        holder.position.set(0, -0.02, -0.04);
        holder.rotation.set(-Math.PI * 0.18, -0.12 * s, 0.06 * s);
        holder.scale.setScalar(0.5);
      } else if (meta?.placeBlock !== undefined) {
        holder.position.set(0, -0.01, -0.02);
        holder.rotation.set(0.08, 0.55 * s, 0);
        holder.scale.setScalar(0.52);
      } else if (meta?.toolCategory && meta.toolCategory !== 'none') {
        holder.position.set(-0.02 * s, 0.02, -0.02);
        holder.rotation.set(-0.2, 0.15 * s, 0.12 * s);
        holder.scale.setScalar(0.6);
      } else {
        holder.position.set(0, 0, -0.02);
        holder.rotation.set(-0.08, 0.12 * s, 0.06 * s);
        holder.scale.setScalar(0.54);
      }
    };

    applyFpHolderPose(this.fpMainHandHolder, mainItem, true);
    applyFpHolderPose(this.fpOffhandHolder, offItem, false);
    replaceHolder(this.fpMainHandHolder, mainItem);
    replaceHolder(this.fpOffhandHolder, offItem);
    replaceHolder(this.thirdPersonRig.mainHandHolder, mainItem);
    replaceHolder(this.thirdPersonRig.offhandHolder, offItem);
  }

  public updateArmor(next: EquippedArmor) {
    this.armor = {
      helmet: { ...next.helmet },
      chestplate: { ...next.chestplate },
      leggings: { ...next.leggings },
      boots: { ...next.boots },
    };
    applyArmorToRig(this.thirdPersonRig, this.armor);
    this.emitHudNow();
  }

  public updateSkin(skin: SkinConfig) {
    this.skinConfig = { ...skin };
    applySkinToRig(this.thirdPersonRig, this.skinConfig);
  }

  public updateSettings(next: GameSettings) {
    const rdChanged = next.renderDistance !== this.settings.renderDistance;
    const qualityChanged = next.quality !== this.settings.quality;
    this.settings = { ...next };

    soundEngine.setMuted(next.muted);
    soundEngine.volume = next.volume;

    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();

    if (qualityChanged) {
      this.applyQualityToRenderer();
      this.updateShadowFrustumSize();
    }
    if (rdChanged || qualityChanged) {
      this.updateChunks(false);
    }
  }

  private applyQualityToRenderer() {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(0.55);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const maxDpr =
      this.settings.quality === 'low' || this.settings.is32BitMode
        ? 1.0
        : this.settings.quality === 'medium'
          ? 1.35
          : Math.min(window.devicePixelRatio, 1.75);
    this.renderer.setPixelRatio(maxDpr);
    this.renderer.shadowMap.enabled = !this.isPreviewMode && this.settings.quality !== 'low';
  }

  public setGameState(state: GameState) {
    this.gameState = state;
    document.body.dataset.state = state;
    if (state !== 'playing') {
      this.keys.clear();
      this.mouseLeftHeld = false;
      this.touchAttackHeld = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.camera.up.set(0, 1, 0);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      soundEngine.unlock();
    }
  }

  public startNewWorld(cfg: WorldConfig) {
    this.worldName = cfg.name.trim() || 'Dunia Baru';
    this.worldSeed = cfg.seed || WORLD_SEED;
    this.gameMode = cfg.gameMode;
    this.cheatsEnabled = cfg.cheatsEnabled;
    this.season = cfg.initialSeason;
    this.isFlying = false;
    this.dayTime = 0.32;
    this.dayCount = 1;
    this.setWeather('clear');

    this.modifiedBlocks.clear();
    this.cropTimers.clear();
    this.furnaces.clear();
    this.campfires.clear();
    this.chests.clear();
    for (const ft of this.fallingTrees) this.scene.remove(ft.group);
    this.fallingTrees = [];
    for (const d of this.itemDrops) this.scene.remove(d.mesh);
    this.itemDrops = [];
    for (const ch of this.chunks.values()) this.disposeChunk(ch);
    this.chunks.clear();

    this.villagers.clearAll();
    this.animals.clearAll?.();
    this.animals.spawnInitialPopulation((x, z) => getTerrainHeight(x, z, this.worldSeed));

    this.vitals = createInitialVitals();
    this.initInventoryStarter();
    if (this.gameMode === 'creative') {
      this.inventory[0] = { item: 'grass', count: 64 };
      this.inventory[1] = { item: 'oak_planks', count: 64 };
      this.inventory[2] = { item: 'stone_bricks', count: 64 };
      this.inventory[3] = { item: 'glass', count: 64 };
      this.inventory[4] = { item: 'diamond_pickaxe', count: 1 };
      this.inventory[5] = { item: 'wooden_sword', count: 1 };
      this.inventory[6] = { item: 'torch', count: 64 };
      this.inventory[7] = { item: 'lantern', count: 64 };
      this.inventory[8] = { item: 'bookshelf', count: 64 };
    }
    this.refreshHeldMeshes();

    const y = getTerrainHeight(0, 0, this.worldSeed) + 1.8;
    this.playerPos.set(0.5, y, 0.5);
    this.playerVel.set(0, 0, 0);
    this.sitting = false;
    this.crouching = false;
    this.updateChunks(true);
    this.setGameState('playing');
    this.emitHudNow();
  }

  public setGameMode(mode: GameMode) {
    this.gameMode = mode;
    if (mode !== 'creative') this.isFlying = false;
    this.emitHudNow();
  }

  public setCheatsEnabled(enabled: boolean) {
    this.cheatsEnabled = enabled;
    this.emitHudNow();
  }

  public setSeason(season: SeasonType) {
    this.season = season;
    this.refreshAllChunkMeshes();
    this.emitHudNow();
  }

  private refreshAllChunkMeshes() {
    for (const ch of this.chunks.values()) {
      ch.dirty = true;
    }
  }

  public executeChatOrCommand(rawInput: string) {
    const parsed = parseSlashCommand(rawInput);
    if (!parsed.isCommand) {
      if (parsed.raw.length > 0) {
        this.callbacks.onChatMessage?.('Kamu', parsed.raw, 'chat');
      }
      return;
    }

    if (!this.cheatsEnabled && parsed.kind !== 'help') {
      this.callbacks.onChatMessage?.(
        'Sistem',
        'Cheat tidak aktif! Nyalakan "Aktifkan Cheat" saat membuat dunia atau di Settings.',
        'error'
      );
      return;
    }

    switch (parsed.kind) {
      case 'help':
        for (const line of formatCommandHelp()) {
          this.callbacks.onChatMessage?.('Sistem', line, 'system');
        }
        break;
      case 'gamemode':
        this.setGameMode(parsed.mode);
        this.callbacks.onChatMessage?.(
          'Sistem',
          `Mode game diubah ke ${parsed.mode === 'creative' ? 'Creative' : 'Survival'}.`,
          'system'
        );
        break;
      case 'time':
        this.dayTime = parsed.dayTime;
        this.callbacks.onChatMessage?.('Sistem', `Waktu diatur ke ${parsed.label}.`, 'system');
        break;
      case 'weather':
        this.setWeather(parsed.weather);
        this.callbacks.onChatMessage?.('Sistem', `Cuaca diatur ke ${parsed.weather}.`, 'system');
        break;
      case 'season':
        this.setSeason(parsed.season);
        this.callbacks.onChatMessage?.('Sistem', `Musim diubah ke ${parsed.season}.`, 'system');
        break;
      case 'give':
        this.addItemToInventory(parsed.item, parsed.count);
        this.callbacks.onChatMessage?.(
          'Sistem',
          `Memberikan ${ITEM_META[parsed.item].name} x${parsed.count}.`,
          'system'
        );
        break;
      case 'tp':
        this.playerPos.set(parsed.x + 0.5, Math.max(2, Math.min(CHUNK_HEIGHT - 2, parsed.y)), parsed.z + 0.5);
        this.playerVel.set(0, 0, 0);
        this.updateChunks(true);
        this.callbacks.onChatMessage?.(
          'Sistem',
          `Teleport ke (${Math.round(parsed.x)}, ${Math.round(parsed.y)}, ${Math.round(parsed.z)}).`,
          'system'
        );
        break;
      case 'locate': {
        if (parsed.target === 'village') {
          const v = findNearestVillage(this.playerPos.x, this.playerPos.z, this.worldSeed);
          if (v) {
            this.callbacks.onChatMessage?.(
              'Sistem',
              `Desa terdekat ditemukan di (${v.cx}, ${v.groundY + 1}, ${v.cz}) — ketik /tp ${v.cx} ${v.groundY + 2} ${v.cz}`,
              'system'
            );
          } else {
            this.callbacks.onChatMessage?.('Sistem', 'Tidak ada desa dalam jangkauan.', 'error');
          }
        } else if (parsed.target === 'ruin') {
          const r = findNearestRuin(this.playerPos.x, this.playerPos.z, this.worldSeed);
          if (r) {
            this.callbacks.onChatMessage?.(
              'Sistem',
              `Reruntuhan terdekat di (${r.cx}, ${r.groundY + 1}, ${r.cz}) — ketik /tp ${r.cx} ${r.groundY + 2} ${r.cz}`,
              'system'
            );
          } else {
            this.callbacks.onChatMessage?.('Sistem', 'Tidak ada reruntuhan dalam jangkauan.', 'error');
          }
        } else if (parsed.target === 'ocean') {
          const oc = findNearestOcean(this.playerPos.x, this.playerPos.z, this.worldSeed);
          if (oc) {
            this.callbacks.onChatMessage?.(
              'Sistem',
              `Lautan luas terdekat di (${oc.x}, ${oc.y}, ${oc.z}) — ketik /tp ${oc.x} ${oc.y} ${oc.z}`,
              'system'
            );
          } else {
            this.callbacks.onChatMessage?.('Sistem', 'Tidak ada lautan dalam jangkauan.', 'error');
          }
        } else {
          const rv = findNearestRiver(this.playerPos.x, this.playerPos.z, this.worldSeed);
          if (rv) {
            this.callbacks.onChatMessage?.(
              'Sistem',
              `Sungai terdekat di (${rv.x}, ${rv.y}, ${rv.z}) — ketik /tp ${rv.x} ${rv.y} ${rv.z}`,
              'system'
            );
          } else {
            this.callbacks.onChatMessage?.('Sistem', 'Tidak ada sungai dalam jangkauan.', 'error');
          }
        }
        break;
      }
      case 'heal':
        this.vitals = createInitialVitals();
        this.callbacks.onChatMessage?.('Sistem', 'HP, Lapar, Haus, dan Stamina dipulihkan penuh.', 'system');
        break;
      case 'clear':
        this.inventory = Array.from({ length: 36 }, () => ({ item: null, count: 0 }));
        this.refreshHeldMeshes();
        this.callbacks.onChatMessage?.('Sistem', 'Inventory dikosongkan.', 'system');
        break;
      case 'error':
        this.callbacks.onChatMessage?.('Sistem', parsed.message, 'error');
        break;
    }
    this.emitHudNow();
  }

  public respawn() {
    this.vitals = createInitialVitals();
    const y = getTerrainHeight(0, 0, this.worldSeed) + 1.8;
    this.playerPos.set(0.5, y, 0.5);
    this.playerVel.set(0, 0, 0);
    this.isFlying = false;
    this.sitting = false;
    this.crouching = false;
    this.setGameState('playing');
  }

  public setExternalPaused(paused: boolean) {
    this.externalPaused = paused;
    if (!paused) {
      this.lastFrameMs = performance.now();
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
  }

  public togglePOV() {
    this.pov = this.pov === 'first' ? 'third' : 'first';
    if (this.isSoftwareGl) {
      this.povBlend = this.pov === 'third' ? 1 : 0;
      this.thirdPersonRig.root.visible = this.pov === 'third';
      this.fpRigGroup.visible = this.pov === 'first';
    }
    this.emitHudNow();
  }

  public toggleCrouch() {
    this.crouching = !this.crouching;
    if (this.crouching) this.sitting = false;
    this.emitHudNow();
  }

  public toggleSit() {
    this.sitting = !this.sitting;
    if (this.sitting) this.crouching = false;
    this.emitHudNow();
  }

  public swapHands() {
    const cur = this.inventory[this.hotbarIndex];
    const tmp = { ...cur };
    this.inventory[this.hotbarIndex] = { ...this.offhand };
    this.offhand = tmp;
    this.refreshHeldMeshes();
    this.emitHudNow();
  }

  public selectHotbar(index: number) {
    this.hotbarIndex = Math.max(0, Math.min(8, index));
    this.refreshHeldMeshes();
    this.emitHudNow();
  }

  public setTouchJoystick(x: number, y: number) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  public setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  public setTouchDescend(active: boolean) {
    this.touchDescendHeld = active;
  }

  public triggerTouchJump() {
    this.sitting = false;
    const res = processCreativeJumpPress({
      nowMs: performance.now(),
      lastJumpPressMs: this.lastJumpPressMs,
      gameMode: this.gameMode,
      isFlying: this.isFlying,
      onGround: this.onGround,
    });
    this.lastJumpPressMs = res.nextLastJumpPressMs;
    if (res.toggled) {
      this.isFlying = res.nextIsFlying;
      if (this.isFlying) {
        this.playerVel.y = res.verticalImpulse;
        this.onGround = false;
      }
      this.emitHudNow();
      return;
    }
    if (this.isFlying) {
      this.playerVel.y = 6.0;
    } else {
      this.jumpBufferTimer = 0.14;
    }
  }

  public setTouchAttack(held: boolean) {
    this.touchAttackHeld = held;
    if (held) this.tryInstantHitOrSwing();
  }

  public triggerOffhandAction() {
    this.useOffhandOrInteract(true);
  }

  public setWeather(w: WeatherType) {
    this.weather = w;
    soundEngine.setRainLoop(w !== 'clear');
  }

  // ---- World Block Access ----

  public getBlock(wx: number, wy: number, wz: number): BlockType {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 0) return BlockType.Bedrock;
    if (iy >= CHUNK_HEIGHT) return BlockType.Air;

    const mKey = `${ix},${iy},${iz}`;
    const mod = this.modifiedBlocks.get(mKey);
    if (mod !== undefined) return mod;

    const cx = chunkCoord(ix);
    const cz = chunkCoord(iz);
    const c = this.chunks.get(chunkKey(cx, cz));
    if (!c) return BlockType.Air;
    return c.data[blockIndex(localCoord(ix), iy, localCoord(iz))] as BlockType;
  }

  public setBlock(wx: number, wy: number, wz: number, type: BlockType) {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy <= 0 || iy >= CHUNK_HEIGHT) return;

    this.modifiedBlocks.set(`${ix},${iy},${iz}`, type);
    const cx = chunkCoord(ix);
    const cz = chunkCoord(iz);
    const lx = localCoord(ix);
    const lz = localCoord(iz);
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) {
      c.data[blockIndex(lx, iy, lz)] = type;
      c.dirty = true;
    }
    // Mark neighbor chunks dirty on chunk borders
    if (lx === 0) this.markChunkDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markChunkDirty(cx + 1, cz);
    if (lz === 0) this.markChunkDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markChunkDirty(cx, cz + 1);
  }

  private markChunkDirty(cx: number, cz: number) {
    const c = this.chunks.get(chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  private updateChunks(buildAllNow: boolean) {
    const pcx = chunkCoord(this.playerPos.x);
    const pcz = chunkCoord(this.playerPos.z);
    const rd = this.isSoftwareGl ? Math.min(2, this.settings.renderDistance) : this.settings.renderDistance;

    // Unload distant chunks to save RAM (32-bit Android optimization)
    for (const [key, ch] of this.chunks.entries()) {
      if (Math.abs(ch.cx - pcx) > rd + 1 || Math.abs(ch.cz - pcz) > rd + 1) {
        this.disposeChunk(ch);
        this.chunks.delete(key);
      }
    }

    // Collect missing chunks sorted closest-first
    const missing: { cx: number; cz: number; dist: number }[] = [];
    for (let dx = -rd; dx <= rd; dx++) {
      for (let dz = -rd; dz <= rd; dz++) {
        if (dx * dx + dz * dz > rd * rd + 1) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        const k = chunkKey(cx, cz);
        if (!this.chunks.has(k)) {
          missing.push({ cx, cz, dist: dx * dx + dz * dz });
        }
      }
    }
    missing.sort((a, b) => a.dist - b.dist);

    const initialBudget = this.isSoftwareGl ? 13 : 49;
    if (this.isSoftwareGl && !buildAllNow && this.chunks.size >= 13 && missing.length > 0 && missing[0].dist > 5) {
      missing.length = 0;
    }
    const budget = buildAllNow ? initialBudget : 1;
    let built = 0;

    // Ensure chunk data exists for closest missing chunks
    for (let i = 0; i < missing.length && built < budget; i++) {
      const { cx, cz } = missing[i];
      const data = generateChunkData(cx, cz, this.worldSeed);
      // Apply any saved player modifications
      const sx = cx * CHUNK_SIZE;
      const sz = cz * CHUNK_SIZE;
      for (const [mKey, mVal] of this.modifiedBlocks.entries()) {
        const [mx, my, mz] = mKey.split(',').map(Number);
        if (mx >= sx && mx < sx + CHUNK_SIZE && mz >= sz && mz < sz + CHUNK_SIZE && my >= 0 && my < CHUNK_HEIGHT) {
          data[blockIndex(mx - sx, my, mz - sz)] = mVal;
        }
      }

      const group = new THREE.Group();
      group.position.set(sx, -1.6, sz);
      this.scene.add(group);

      const chunk: LoadedChunk = {
        cx,
        cz,
        key: chunkKey(cx, cz),
        data,
        group,
        opaqueMesh: null,
        leavesMesh: null,
        plantsMesh: null,
        waterMesh: null,
        translucentMesh: null,
        fadeProgress: buildAllNow ? 1 : 0,
        dirty: true,
      };
      if (buildAllNow) group.position.y = 0;
      this.chunks.set(chunk.key, chunk);
      built++;

      // Spawn village residents when village center chunk loads
      const vgx = Math.floor(sx / 288);
      const vgz = Math.floor(sz / 288);
      const v = getVillageAtCell(vgx, vgz, this.worldSeed);
      if (v && v.cx >= sx && v.cx < sx + CHUNK_SIZE && v.cz >= sz && v.cz < sz + CHUNK_SIZE) {
        this.villagers.spawnVillagersForVillage(v, this.worldSeed, (wx, wz) => this.findGroundHeight(wx, wz));
      }
    }

    // Rebuild dirty chunk meshes (max 2 per frame for smooth framerate)
    let meshed = 0;
    const meshBudget = buildAllNow ? initialBudget : 2;
    for (const ch of this.chunks.values()) {
      if (ch.dirty && meshed < meshBudget) {
        this.rebuildChunkMesh(ch);
        ch.dirty = false;
        meshed++;
      }
    }
    if (meshed > 0) {
      this.refreshTorchLightList();
    }
  }

  private rebuildChunkMesh(ch: LoadedChunk) {
    while (ch.group.children.length > 0) {
      const child = ch.group.children[0];
      ch.group.remove(child);
    }
    ch.opaqueMesh?.geometry.dispose();
    ch.leavesMesh?.geometry.dispose();
    ch.plantsMesh?.geometry.dispose();
    ch.waterMesh?.geometry.dispose();
    ch.translucentMesh?.geometry.dispose();

    const res = buildChunkGeometry(
      ch.cx,
      ch.cz,
      (x, y, z) => this.getBlock(x, y, z),
      ch.data,
      this.season,
      this.worldSeed
    );

    if (res.opaqueGeometry) {
      const m = new THREE.Mesh(res.opaqueGeometry, this.opaqueMat);
      m.castShadow = !this.isSoftwareGl && this.settings.quality !== 'low';
      m.receiveShadow = true;
      ch.opaqueMesh = m;
      ch.group.add(m);
    } else ch.opaqueMesh = null;

    if (res.leavesGeometry) {
      const m = new THREE.Mesh(res.leavesGeometry, this.leavesMat);
      m.castShadow = !this.isSoftwareGl && this.settings.quality !== 'low';
      m.receiveShadow = true;
      ch.leavesMesh = m;
      ch.group.add(m);
    } else ch.leavesMesh = null;

    if (res.plantsGeometry) {
      const m = new THREE.Mesh(res.plantsGeometry, this.plantsMat);
      ch.plantsMesh = m;
      ch.group.add(m);
    } else ch.plantsMesh = null;

    if (res.waterGeometry) {
      const m = new THREE.Mesh(res.waterGeometry, this.waterMat);
      m.renderOrder = 2;
      ch.waterMesh = m;
      ch.group.add(m);
    } else ch.waterMesh = null;

    if (res.translucentGeometry) {
      const m = new THREE.Mesh(res.translucentGeometry, this.translucentMat);
      m.renderOrder = 1;
      ch.translucentMesh = m;
      ch.group.add(m);
    } else ch.translucentMesh = null;

    for (const prop of res.specialProps) {
      prop.position.x -= ch.cx * CHUNK_SIZE;
      prop.position.z -= ch.cz * CHUNK_SIZE;
      ch.group.add(prop);
    }
  }

  private disposeChunk(ch: LoadedChunk) {
    ch.opaqueMesh?.geometry.dispose();
    ch.leavesMesh?.geometry.dispose();
    ch.plantsMesh?.geometry.dispose();
    ch.waterMesh?.geometry.dispose();
    ch.translucentMesh?.geometry.dispose();
    this.scene.remove(ch.group);
  }

  private refreshTorchLightList() {
    const list: { x: number; y: number; z: number; kind: 'torch' | 'lantern' | 'campfire' }[] = [];
    const px = Math.floor(this.playerPos.x);
    const pz = Math.floor(this.playerPos.z);
    for (const ch of this.chunks.values()) {
      const sx = ch.cx * CHUNK_SIZE;
      const sz = ch.cz * CHUNK_SIZE;
      if (Math.abs(sx + 8 - px) > 26 || Math.abs(sz + 8 - pz) > 26) continue;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          for (let y = 2; y < CHUNK_HEIGHT - 1; y++) {
            const b = ch.data[blockIndex(lx, y, lz)] as BlockType;
            if (b === BlockType.Torch) list.push({ x: sx + lx, y, z: sz + lz, kind: 'torch' });
            else if (b === BlockType.Lantern) list.push({ x: sx + lx, y, z: sz + lz, kind: 'lantern' });
            else if (b === BlockType.Campfire) list.push({ x: sx + lx, y, z: sz + lz, kind: 'campfire' });
          }
        }
      }
    }
    this.torchBlockPositions = list;
  }

  // ---- Input Binding ----

  private bindInputEvents() {
    const onKeyDown = (e: KeyboardEvent) => {
      if (this.gameState !== 'playing') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const isRepeat = e.repeat;
      const code = e.code;
      this.keys.add(code);

      if (code === 'Space' && !isRepeat) {
        const res = processCreativeJumpPress({
          nowMs: performance.now(),
          lastJumpPressMs: this.lastJumpPressMs,
          gameMode: this.gameMode,
          isFlying: this.isFlying,
          onGround: this.onGround,
        });
        this.lastJumpPressMs = res.nextLastJumpPressMs;
        if (res.toggled) {
          this.isFlying = res.nextIsFlying;
          if (this.isFlying) {
            this.playerVel.y = res.verticalImpulse;
            this.onGround = false;
          }
          this.emitHudNow();
        } else if (!this.isFlying) {
          this.jumpBufferTimer = 0.14;
        }
      }
      if (code === 'KeyF') this.swapHands();
      if (code === 'KeyV' || code === 'F5') {
        e.preventDefault();
        this.togglePOV();
      }
      if (code === 'KeyC') this.toggleSit();
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        if (!this.isFlying) this.crouching = true;
        this.sitting = false;
      }
      if (code >= 'Digit1' && code <= 'Digit9') {
        this.selectHotbar(parseInt(code.replace('Digit', ''), 10) - 1);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.crouching = false;
      }
      if (e.code === 'Space' && !this.isFlying && this.playerVel.y > 0) {
        this.playerVel.y *= 0.55;
      }
    };

    const canvas = this.renderer.domElement;

    const onMouseDown = (e: MouseEvent) => {
      if (this.gameState !== 'playing') return;
      soundEngine.unlock();
      if (e.button === 0) {
        this.mouseLeftHeld = true;
        this.isDraggingLook = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.tryInstantHitOrSwing();
      } else if (e.button === 2) {
        this.useOffhandOrInteract(false);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.mouseLeftHeld = false;
        this.isDraggingLook = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.gameState !== 'playing') return;
      if (this.isPointerLocked) {
        this.yaw -= e.movementX * 0.0024;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0024, -1.45, 1.45);
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * 0.004;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.45, 1.45);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.gameState !== 'playing') return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectHotbar((this.hotbarIndex + dir + 9) % 9);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChange = () => {
      this.isPointerLocked = document.pointerLockElement === canvas;
    };

    const onBlur = () => {
      this.keys.clear();
      this.mouseLeftHeld = false;
      this.isDraggingLook = false;
      this.touchAttackHeld = false;
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    // Touch look on canvas right side
    let lookTouchId: number | null = null;
    let lastTouchPos = { x: 0, y: 0 };
    const onTouchStart = (e: TouchEvent) => {
      if (this.gameState !== 'playing') return;
      soundEngine.unlock();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (lookTouchId === null) {
          lookTouchId = t.identifier;
          lastTouchPos = { x: t.clientX, y: t.clientY };
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (this.gameState !== 'playing') return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastTouchPos.x;
          const dy = t.clientY - lastTouchPos.y;
          lastTouchPos = { x: t.clientX, y: t.clientY };
          this.yaw -= dx * 0.0048;
          this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0048, -1.45, 1.45);
        }
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) lookTouchId = null;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }

  private cleanupListeners: () => void = () => {};

  public requestPointerLock() {
    if (this.gameState === 'playing' && !this.settings.showTouchControls) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  // ---- Gameplay Interactions ----

  private tryInstantHitOrSwing() {
    this.rightSwingTimer = 0.28;
    soundEngine.playPunchSwing();
    if (this.targetAnimalId !== null) {
      const held = this.inventory[this.hotbarIndex]?.item;
      const dmg = held ? ITEM_META[held]?.attackDamage ?? 2 : 2;
      const res = this.animals.hitAnimal(this.targetAnimalId, dmg, this.playerPos);
      if (res) {
        soundEngine.playMeleeHit();
        this.spawnParticles(
          this.animals.getAnimalById(this.targetAnimalId)?.position ?? this.playerPos,
          10,
          0xd94444,
          3.4,
          0.1
        );
        if (res.killed) {
          this.cameraShake = Math.min(1, this.cameraShake + 0.35);
          this.callbacks.onToast(`${res.animalName} felled — drops appearing shortly!`);
        }
      }
    }
  }

  private useOffhandOrInteract(forceOffhandOnly: boolean) {
    // 1. Check Villagers & Animals first
    if (!forceOffhandOnly && this.targetVillagerId !== null) {
      const res = this.villagers.interactVillager(this.targetVillagerId);
      if (res) {
        if (res.gift) this.addItemToInventory(res.gift.item, res.gift.count);
        this.callbacks.onToast(res.message);
        return;
      }
    }

    if (!forceOffhandOnly && this.targetAnimalId !== null) {
      const mainItem = this.inventory[this.hotbarIndex]?.item ?? null;
      const msg = this.animals.interactAnimal(this.targetAnimalId, mainItem);
      if (msg) {
        if (msg.startsWith('Tamed')) this.consumeInventorySlot(this.hotbarIndex);
        this.callbacks.onToast(msg);
        return;
      }
    }

    if (!forceOffhandOnly && this.targetBlock) {
      const { x, y, z, type } = this.targetBlock;
      const key = `${x},${y},${z}`;
      if (type === BlockType.CraftingTable) {
        this.callbacks.onOpenInteractable('crafting_table', key);
        return;
      }
      if (type === BlockType.Furnace) {
        if (!this.furnaces.has(key)) {
          this.furnaces.set(key, {
            key,
            input: { item: null, count: 0 },
            fuel: { item: null, count: 0 },
            output: { item: null, count: 0 },
            burnProgress: 0,
            burnMax: 1,
            smeltProgress: 0,
          });
        }
        this.callbacks.onOpenInteractable('furnace', key);
        return;
      }
      if (type === BlockType.Chest) {
        if (!this.chests.has(key)) {
          this.chests.set(key, {
            key,
            slots: Array.from({ length: 27 }, () => ({ item: null, count: 0 })),
          });
        }
        this.callbacks.onOpenInteractable('chest', key);
        return;
      }
      if (type === BlockType.Campfire) {
        if (!this.campfires.has(key)) {
          this.campfires.set(key, {
            key,
            slots: Array.from({ length: 4 }, () => ({ input: null, progress: 0, done: null })),
          });
        }
        this.callbacks.onOpenInteractable('campfire', key);
        return;
      }
      if (type === BlockType.Bed) {
        if (this.dayTime < 0.25 || this.dayTime > 0.72) {
          this.dayTime = 0.26;
          this.dayCount += 1;
          this.vitals.hp = Math.min(this.vitals.maxHp, this.vitals.hp + 20);
          this.callbacks.onToast('Slept through the night — Good morning!');
        } else {
          this.callbacks.onToast('You can only sleep at night.');
        }
        return;
      }
      if (type === BlockType.BerryBush) {
        this.addItemToInventory('sweet_berry', 2);
        soundEngine.playPickup();
        this.setBlock(x, y, z, BlockType.TallGrass);
        return;
      }
    }

    // 2. Try Main Hand first (unless forcing Offhand only), then fall back to Offhand
    const tryUseSlot = (slot: InventorySlot | undefined, isOffhand: boolean): boolean => {
      if (!slot || !slot.item || slot.count <= 0) return false;
      const meta = ITEM_META[slot.item];

      // Food / Water consumption
      if (meta.foodHunger || meta.foodThirst || meta.foodHp) {
        const res = consumeFoodItem(this.vitals, slot.item);
        if (res.consumed) {
          this.vitals = res.vitals;
          if (isOffhand) this.leftSwingTimer = 0.4;
          else this.rightSwingTimer = 0.28;
          soundEngine.playEatOrDrink(Boolean(meta.foodThirst && !meta.foodHunger));
          if (isOffhand) {
            this.offhand.count -= 1;
            if (this.offhand.count <= 0) this.offhand = { item: null, count: 0 };
          } else {
            this.consumeInventorySlot(this.hotbarIndex);
          }
          this.refreshHeldMeshes();
          if (res.poisoned) {
            this.callbacks.onToast('Ate raw meat — food poisoning!');
          }
          return true;
        }
      }

      // Hoe -> till Dirt/Grass into Farmland
      if (meta.toolCategory === 'hoe' && this.targetBlock) {
        const { x, y, z, type } = this.targetBlock;
        if (type === BlockType.Grass || type === BlockType.Dirt) {
          const wet = this.hasWaterNear(x, y, z);
          this.setBlock(x, y, z, wet ? BlockType.FarmlandWet : BlockType.Farmland);
          this.rightSwingTimer = 0.25;
          soundEngine.playBlockPlace();
          return true;
        }
      }

      // Plant seeds on Farmland
      if (meta.plantCrop && this.targetBlock) {
        const { x, y, z, type } = this.targetBlock;
        if ((type === BlockType.Farmland || type === BlockType.FarmlandWet) && this.getBlock(x, y + 1, z) === BlockType.Air) {
          const cropBlock =
            meta.plantCrop === 'wheat'
              ? BlockType.Wheat0
              : meta.plantCrop === 'carrot'
                ? BlockType.Carrot0
                : meta.plantCrop === 'potato'
                  ? BlockType.Potato0
                  : BlockType.Beetroot0;
          this.setBlock(x, y + 1, z, cropBlock);
          this.cropTimers.set(`${x},${y + 1},${z}`, 0);
          if (isOffhand) {
            this.offhand.count -= 1;
            if (this.offhand.count <= 0) this.offhand = { item: null, count: 0 };
          } else {
            this.consumeInventorySlot(this.hotbarIndex);
          }
          this.refreshHeldMeshes();
          soundEngine.playBlockPlace();
          return true;
        }
      }

      // Place Block
      if (meta.placeBlock !== undefined && this.targetBlock) {
        const px = this.targetBlock.x + this.targetBlock.nx;
        const py = this.targetBlock.y + this.targetBlock.ny;
        const pz = this.targetBlock.z + this.targetBlock.nz;
        // Don't place solid block directly inside player
        const inPlayer =
          BLOCK_META[meta.placeBlock].solid &&
          Math.abs(px + 0.5 - this.playerPos.x) < 0.72 &&
          Math.abs(pz + 0.5 - this.playerPos.z) < 0.72 &&
          py >= Math.floor(this.playerPos.y) &&
          py <= Math.floor(this.playerPos.y + 1.6);
        if (!inPlayer && this.getBlock(px, py, pz) === BlockType.Air) {
          this.setBlock(px, py, pz, meta.placeBlock);
          if (isOffhand) {
            this.leftSwingTimer = 0.25;
            if (this.gameMode !== 'creative') {
              this.offhand.count -= 1;
              if (this.offhand.count <= 0) this.offhand = { item: null, count: 0 };
            }
          } else {
            this.rightSwingTimer = 0.25;
            if (this.gameMode !== 'creative') {
              this.consumeInventorySlot(this.hotbarIndex);
            }
          }
          this.refreshHeldMeshes();
          this.refreshTorchLightList();
          soundEngine.playBlockPlace();
          return true;
        }
      }

      return false;
    };

    if (!forceOffhandOnly) {
      if (tryUseSlot(this.inventory[this.hotbarIndex], false)) return;
    }
    tryUseSlot(this.offhand, true);
  }

  private hasWaterNear(wx: number, wy: number, wz: number): boolean {
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        if (this.getBlock(wx + dx, wy, wz + dz) === BlockType.Water) return true;
      }
    }
    return false;
  }

  public addItemToInventory(item: ItemId, count: number): number {
    let remaining = count;
    const maxStack = ITEM_META[item].maxStack;

    for (let i = 0; i < this.inventory.length && remaining > 0; i++) {
      const s = this.inventory[i];
      if (s.item === item && s.count < maxStack) {
        const add = Math.min(remaining, maxStack - s.count);
        s.count += add;
        remaining -= add;
      }
    }
    for (let i = 0; i < this.inventory.length && remaining > 0; i++) {
      const s = this.inventory[i];
      if (s.item === null) {
        const add = Math.min(remaining, maxStack);
        this.inventory[i] = { item, count: add };
        remaining -= add;
      }
    }
    this.refreshHeldMeshes();
    this.emitHudNow();
    return remaining;
  }

  private consumeInventorySlot(idx: number) {
    const s = this.inventory[idx];
    if (!s || !s.item) return;
    s.count -= 1;
    if (s.count <= 0) this.inventory[idx] = { item: null, count: 0 };
  }

  private spawnItemDrop(item: ItemId, count: number, pos: THREE.Vector3) {
    const mesh = createMinecraftItemMesh(item, true);
    mesh.position.copy(pos);
    mesh.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    this.scene.add(mesh);

    this.itemDrops.push({
      item,
      count,
      mesh,
      pos: pos.clone(),
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 3.2, (Math.random() - 0.5) * 2.5),
      age: 0,
    });
  }

  // ---- Realistic Falling Tree System ----

  private triggerTreeFallIfChopped(bx: number, by: number, bz: number, cutLogType: BlockType) {
    const isLogType = (b: BlockType) =>
      b === BlockType.OakLog || b === BlockType.BirchLog || b === BlockType.SpruceLog || b === BlockType.AcaciaLog;
    const isLeafType = (b: BlockType) =>
      b === BlockType.OakLeaves || b === BlockType.BirchLeaves || b === BlockType.SpruceLeaves || b === BlockType.AcaciaLeaves;

    let hasAbove = false;
    for (let dx = -1; dx <= 1 && !hasAbove; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (isLogType(this.getBlock(bx + dx, by + 1, bz + dz))) {
          hasAbove = true;
          break;
        }
      }
    }
    if (!hasAbove) return;

    const visited = new Set<string>();
    const logs: THREE.Vector3[] = [];
    const leaves: THREE.Vector3[] = [];
    const queue: [number, number, number][] = [];

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (isLogType(this.getBlock(bx + dx, by + 1, bz + dz))) {
          queue.push([bx + dx, by + 1, bz + dz]);
        }
      }
    }

    while (queue.length > 0 && logs.length < 18) {
      const [x, y, z] = queue.shift()!;
      const k = `${x},${y},${z}`;
      if (visited.has(k)) continue;
      visited.add(k);

      if (isLogType(this.getBlock(x, y, z))) {
        logs.push(new THREE.Vector3(x, y, z));
        for (let dy = 0; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (isLogType(this.getBlock(x + dx, y + dy, z + dz))) {
                queue.push([x + dx, y + dy, z + dz]);
              }
            }
          }
        }
      }
    }

    if (logs.length === 0) return;

    const topLog = logs[logs.length - 1];
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dz = -3; dz <= 3; dz++) {
          const lx = topLog.x + dx;
          const ly = topLog.y + dy;
          const lz = topLog.z + dz;
          if (isLeafType(this.getBlock(lx, ly, lz))) {
            leaves.push(new THREE.Vector3(lx, ly, lz));
          }
        }
      }
    }

    const group = new THREE.Group();
    const pivot = new THREE.Vector3(bx + 0.5, by, bz + 0.5);
    group.position.copy(pivot);

    const barkColor =
      cutLogType === BlockType.BirchLog
        ? 0xe4e0d6
        : cutLogType === BlockType.SpruceLog
          ? 0x452d1a
          : cutLogType === BlockType.AcaciaLog
            ? 0x6e6961
            : 0x6b472a;
    const leafColor =
      cutLogType === BlockType.SpruceLog ? 0x2f6940 : cutLogType === BlockType.AcaciaLog ? 0x7a9e38 : 0x4ca338;
    const barkMat = new THREE.MeshStandardMaterial({ color: barkColor, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.78 });
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);

    for (const lp of logs) {
      this.setBlock(lp.x, lp.y, lp.z, BlockType.Air);
      const m = new THREE.Mesh(blockGeo, barkMat);
      m.position.set(lp.x + 0.5 - pivot.x, lp.y + 0.5 - pivot.y, lp.z + 0.5 - pivot.z);
      m.castShadow = true;
      group.add(m);
    }

    for (const lf of leaves) {
      this.setBlock(lf.x, lf.y, lf.z, BlockType.Air);
      const m = new THREE.Mesh(blockGeo, leafMat);
      m.position.set(lf.x + 0.5 - pivot.x, lf.y + 0.5 - pivot.y, lf.z + 0.5 - pivot.z);
      group.add(m);
    }

    this.scene.add(group);

    const dir = new THREE.Vector3(bx + 0.5 - this.playerPos.x, 0, bz + 0.5 - this.playerPos.z);
    if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
    dir.normalize();
    const fallAxis = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

    const logItem: ItemId =
      cutLogType === BlockType.BirchLog
        ? 'birch_log'
        : cutLogType === BlockType.SpruceLog
          ? 'spruce_log'
          : cutLogType === BlockType.AcaciaLog
            ? 'acacia_log'
            : 'oak_log';

    this.fallingTrees.push({
      group,
      pivot,
      fallAxis,
      angle: 0,
      angVel: 0.4,
      phase: 'falling',
      groundTimer: 0,
      logCount: logs.length,
      logItem,
      appleDrop: cutLogType === BlockType.OakLog && Math.random() > 0.35,
      leafWorldPositions: leaves,
    });
  }

  // ---- Main Simulation Tick ----

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private tick() {
    if (this.disposed) return;
    if (this.externalPaused) {
      this.lastFrameMs = performance.now();
      this.frameId = window.setTimeout(() => this.tick(), 120);
      return;
    }
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.gameState === 'title') {
      this.time += dt;
      this.updateTitleCamera(dt);
      this.updateAtmosphere(dt);
      if (!this.isSoftwareGl || this.chunks.size < 13) {
        this.updateChunks(false);
      }
      this.animals.update(dt, this.time, this.playerPos, false, (x, z) => getTerrainHeight(Math.floor(x), Math.floor(z), this.worldSeed) + 1, () => {});
    } else if (this.gameState === 'playing') {
      this.time += dt;
      this.updateAtmosphere(dt);
      this.updateChunks(false);
      this.updatePlayer(dt);
      this.updateRaycastAndMining(dt);
      this.updateFallingTrees(dt);
      this.updateItemDrops(dt);
      this.updateCropsAndStations(dt);
      this.animals.update(
        dt,
        this.time,
        this.playerPos,
        this.isNight(),
        (x, z, curY) => this.findMobGroundHeight(x, z, curY),
        (item, count, pos) => this.spawnItemDrop(item, count, pos)
      );
      this.villagers.update(
        dt,
        this.time,
        this.playerPos,
        this.isNight(),
        (x, z, curY) => this.findMobGroundHeight(x, z, curY)
      );
      this.updateParticles(dt);
      this.updateCamera(dt);

      // Step survival vitals (invulnerable in Creative mode)
      if (this.gameMode === 'creative') {
        this.vitals.hp = this.vitals.maxHp;
        this.vitals.hunger = this.vitals.maxHunger;
        this.vitals.thirst = this.vitals.maxThirst;
        this.vitals.stamina = this.vitals.maxStamina;
        this.vitals.poisonTimer = 0;
      } else {
        const nearCampfire = this.torchBlockPositions.some(
          (t) =>
            t.kind === 'campfire' &&
            Math.hypot(t.x + 0.5 - this.playerPos.x, t.z + 0.5 - this.playerPos.z) < 6 &&
            Math.abs(t.y - this.playerPos.y) < 4
        );
        const speedH = Math.hypot(this.playerVel.x, this.playerVel.z);
        const currentBiome = getBiome(Math.floor(this.playerPos.x), Math.floor(this.playerPos.z), this.worldSeed);
        this.vitals = stepSurvivalVitals({
          vitals: this.vitals,
          dt,
          sprinting: speedH > 5.4,
          swimming: this.swimming,
          sitting: this.sitting,
          crouching: this.crouching,
          isNight: this.isNight(),
          nearCampfire,
          inRain: this.weather !== 'clear',
          season: this.season,
          biome: currentBiome,
        });

        if (this.vitals.hp <= 0) {
          this.setGameState('gameover');
          this.callbacks.onGameOver();
        }
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.gameState === 'playing') {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.1 || this.isSoftwareGl) {
        this.hudEmitAccum = 0;
        this.emitHudNow();
      }
    }

    this.scheduleNextTick();
  }

  private isNight(): boolean {
    return this.dayTime < 0.23 || this.dayTime > 0.77;
  }

  private updateTitleCamera(dt: number) {
    // Scenic orbital flyover centered inside loaded spawn chunks
    const angle = this.time * 0.06 + 0.65;
    const radius = 14.5;
    const targetX = 3;
    const targetZ = -2;
    const cx = targetX + Math.cos(angle) * radius;
    const cz = targetZ + Math.sin(angle) * radius;
    this.camera.position.set(cx, 25.2 + Math.sin(this.time * 0.25) * 0.6, cz);
    this.camera.lookAt(targetX, 22.8, targetZ);
    this.thirdPersonRig.root.visible = false;
    this.fpRigGroup.visible = false;
    this.targetWireframe.visible = false;
    this.breakOverlayMesh.visible = false;
    // Animate chunks fade-in
    for (const ch of this.chunks.values()) {
      if (ch.fadeProgress < 1) {
        ch.fadeProgress = Math.min(1, ch.fadeProgress + dt * 2.5);
        ch.group.position.y = (1 - ch.fadeProgress) * -1.4;
      }
    }
  }

  private updateAtmosphere(dt: number) {
    // Day cycle (~10 mins full cycle)
    this.dayTime += dt * 0.0018;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.dayCount += 1;
    }

    // Weather transitions
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const r = Math.random();
      if (this.weather === 'clear') {
        this.setWeather(r < 0.65 ? 'rain' : 'storm');
        this.weatherTimer = 35 + Math.random() * 25;
      } else {
        this.setWeather('clear');
        this.weatherTimer = 85 + Math.random() * 45;
      }
    }

    const sunAngle = (this.dayTime - 0.25) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    // Check if player is inside a dark cave (solid roof overhead and below surface)
    const surfY = getTerrainHeight(Math.floor(this.playerPos.x), Math.floor(this.playerPos.z), this.worldSeed);
    let caveDarkness = 0;
    if (this.playerPos.y < surfY - 2.5) {
      let hasRoof = false;
      for (let y = Math.floor(this.playerPos.y + 2); y <= surfY + 1; y++) {
        if (BLOCK_META[this.getBlock(this.playerPos.x, y, this.playerPos.z)].solid) {
          hasRoof = true;
          break;
        }
      }
      if (hasRoof) caveDarkness = THREE.MathUtils.clamp((surfY - this.playerPos.y) / 8, 0, 1);
    }

    const dayFactor = THREE.MathUtils.clamp(sunY * 2.2 + 0.35, 0, 1);
    const goldenHour = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 2.6, 0, 1) * (sunY > -0.25 ? 1 : 0);

    // Vibrant Minecraft Java Sky & Crisp Distance Fog (#78A7FF, zero pale washout)
    const daySky = new THREE.Color(0x78a7ff);
    const sunriseSky = new THREE.Color(0xe68a4d);
    const nightSky = new THREE.Color(0x070d1c);
    const rainSky = new THREE.Color(0x4b5c6e);

    this._skyColor.copy(nightSky).lerp(daySky, dayFactor);
    this._skyColor.lerp(sunriseSky, goldenHour * 0.45);
    if (this.weather !== 'clear') this._skyColor.lerp(rainSky, 0.55);
    if (caveDarkness > 0.1) this._skyColor.lerp(new THREE.Color(0x040507), caveDarkness * 0.94);

    if (this.weather === 'storm' && Math.random() < dt * 0.14) {
      this.lightningFlash = 1.0;
      soundEngine.playThunder();
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
      this._skyColor.lerp(new THREE.Color(0xdcebff), this.lightningFlash * 0.75);
    }

    this.scene.background = this._skyColor;
    const fogFar = this.settings.renderDistance * CHUNK_SIZE * 1.15;
    const fogNear = caveDarkness > 0.3 ? 4 : Math.max(24, fogFar * 0.76);
    (this.scene.fog as THREE.Fog).color.copy(this._skyColor);
    (this.scene.fog as THREE.Fog).near = fogNear;
    (this.scene.fog as THREE.Fog).far = caveDarkness > 0.5 ? 24 : fogFar;

    // Position Sun & Moon relative to player
    const orbitR = 110;
    this.sunMesh.position.set(
      this.playerPos.x + sunX * orbitR,
      this.playerPos.y + sunY * orbitR,
      this.playerPos.z - 28
    );
    this.moonMesh.position.set(
      this.playerPos.x - sunX * orbitR,
      this.playerPos.y - sunY * orbitR,
      this.playerPos.z - 28
    );
    this.sunMesh.visible = sunY > -0.15;
    this.moonMesh.visible = sunY < 0.2;

    // Sun Directional Light & Soft Blue Moonlight (balanced so grass & stone never wash out)
    if (sunY > -0.05) {
      this.sunLight.position.set(
        this.playerPos.x + sunX * 55,
        this.playerPos.y + Math.max(12, sunY * 55),
        this.playerPos.z - 18
      );
      this._sunColor.setHex(0xfff5e0).lerp(new THREE.Color(0xff9b4a), goldenHour * 0.5);
      this.sunLight.color.copy(this._sunColor);
      this.sunLight.intensity = (1.38 * dayFactor + this.lightningFlash * 2.0) * (1 - caveDarkness * 0.95);
    } else {
      // Soft blue moon light at night
      this.sunLight.position.set(
        this.playerPos.x - sunX * 45,
        this.playerPos.y + Math.max(14, -sunY * 45),
        this.playerPos.z - 18
      );
      this.sunLight.color.setHex(0x6e9ee0);
      this.sunLight.intensity = (0.42 + this.lightningFlash * 1.8) * (1 - caveDarkness * 0.95);
    }
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.target.updateMatrixWorld();

    this.hemiLight.intensity = (0.36 + dayFactor * 0.56) * (1 - caveDarkness * 0.92);
    this.hemiLight.color.copy(this._skyColor);
    this.ambientCaveLight.intensity = (0.14 + dayFactor * 0.24) * (1 - caveDarkness * 0.92);

    // Stars & Clouds & God Rays (volumetric light active on APK build, off in Preview for high FPS)
    (this.starsPoints.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp(-sunY * 2.5, 0, 0.95) * (this.weather === 'clear' ? 1 : 0.15);
    this.starsPoints.position.copy(this.playerPos);

    this.cloudGroup.position.x = ((this.time * 1.1) % 80) - 40 + this.playerPos.x * 0.4;
    this.cloudGroup.position.z = this.playerPos.z * 0.4;

    const rayVis =
      !this.isPreviewMode &&
      !this.isSoftwareGl &&
      this.settings.quality !== 'low' &&
      goldenHour > 0.12 &&
      this.weather === 'clear' &&
      caveDarkness < 0.2;
    this.godRayGroup.visible = rayVis;
    if (rayVis) {
      this.godRayGroup.position.set(this.playerPos.x, 12, this.playerPos.z);
      this.godRayGroup.rotation.z = -sunX * 0.45;
      const mat = (this.godRayGroup.children[0] as THREE.Mesh).material as THREE.ShaderMaterial;
      mat.uniforms.uOpacity.value = 0.08 + goldenHour * 0.1;
    }

    // Rain & Wet Glossy Ground
    const raining = this.weather !== 'clear' && caveDarkness < 0.3;
    this.rainPoints.visible = raining;
    if (raining) {
      this.rainPoints.position.set(this.playerPos.x, this.playerPos.y - 6, this.playerPos.z);
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= 22 * dt;
        if (this.rainPositions[i + 1] < -4) this.rainPositions[i + 1] = 20;
      }
      posAttr.needsUpdate = true;
    }

    const wetTarget = this.weather !== 'clear' ? 1 : 0;
    this.opaqueMat.roughness = THREE.MathUtils.damp(this.opaqueMat.roughness, wetTarget ? 0.25 : 0.88, 1.5, dt);
    this.opaqueMat.metalness = THREE.MathUtils.damp(this.opaqueMat.metalness, wetTarget ? 0.16 : 0.04, 1.5, dt);

    // Update shader uniforms
    if (this.opaqueMat.userData.shader) {
      this.opaqueMat.userData.shader.uniforms.uTime.value = this.time;
      this.opaqueMat.userData.shader.uniforms.uRainWetness.value = wetTarget;
    }
    if (this.leavesMat.userData.shader) {
      this.leavesMat.userData.shader.uniforms.uTime.value = this.time;
      this.leavesMat.userData.shader.uniforms.uSunIntensity.value = dayFactor;
    }
    if (this.plantsMat.userData.shader) {
      this.plantsMat.userData.shader.uniforms.uTime.value = this.time;
    }
    this.waterMat.uniforms.uTime.value = this.time;
    this.waterMat.uniforms.uSkyColor.value.copy(this._skyColor);
    this.waterMat.uniforms.uFogColor.value.copy(this._skyColor);
    this.waterMat.uniforms.uFogNear.value = fogNear;
    this.waterMat.uniforms.uFogFar.value = fogFar;
    this.waterMat.uniforms.uSunDir.value.set(sunX, Math.max(0.15, sunY), -0.3).normalize();

    // Dynamic Torch / Lantern Lights (Held + World)
    const mainItem = this.inventory[this.hotbarIndex]?.item;
    const offItem = this.offhand.item;
    const heldKind =
      offItem === 'lantern' || mainItem === 'lantern'
        ? 'lantern'
        : offItem === 'torch' || mainItem === 'torch'
          ? 'torch'
          : null;

    if (heldKind) {
      const flicker = heldKind === 'torch' ? Math.sin(this.time * 18) * 0.25 + Math.cos(this.time * 31) * 0.15 : 0.04;
      this.heldPointLight.position.set(
        this.playerPos.x + flicker * 0.05,
        this.playerPos.y + 1.35,
        this.playerPos.z
      );
      this.heldPointLight.color.setHex(heldKind === 'lantern' ? 0xffe4a0 : 0xffa838);
      this.heldPointLight.intensity = (heldKind === 'lantern' ? 4.4 : 2.8) + flicker;
      this.heldPointLight.distance = heldKind === 'lantern' ? 22 : 14;
    } else {
      this.heldPointLight.intensity = 0;
    }

    // Nearest 5 world light sources
    const sortedLights = [...this.torchBlockPositions].sort(
      (a, b) =>
        Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z) -
        Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z)
    );
    for (let i = 0; i < this.dynamicLights.length; i++) {
      const pl = this.dynamicLights[i];
      const src = sortedLights[i];
      if (src) {
        const flick = src.kind === 'lantern' ? 0.05 : Math.sin(this.time * 15 + i * 3) * 0.35;
        pl.position.set(src.x + 0.5, src.y + 0.85, src.z + 0.5);
        pl.color.setHex(src.kind === 'lantern' ? 0xffe49e : src.kind === 'campfire' ? 0xff7b28 : 0xffaa42);
        pl.intensity = (src.kind === 'lantern' ? 4.2 : src.kind === 'campfire' ? 3.5 : 2.6) + flick;
        pl.distance = src.kind === 'lantern' ? 22 : 15;
      } else {
        pl.intensity = 0;
      }
    }

    // Smooth chunk fade-in
    for (const ch of this.chunks.values()) {
      if (ch.fadeProgress < 1) {
        ch.fadeProgress = Math.min(1, ch.fadeProgress + dt * 2.4);
        ch.group.position.y = (1 - ch.fadeProgress) * -1.4;
      }
    }
  }

  private findGroundHeight(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    for (let y = CHUNK_HEIGHT - 2; y >= 1; y--) {
      const b = this.getBlock(ix, y, iz);
      if (BLOCK_META[b].solid) return y + 1;
    }
    return getTerrainHeight(ix, iz, this.worldSeed) + 1;
  }

  private findMobGroundHeight(x: number, z: number, currentY?: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const maxScanY =
      currentY !== undefined
        ? Math.min(CHUNK_HEIGHT - 3, Math.floor(currentY + 1.15))
        : CHUNK_HEIGHT - 3;
    for (let y = maxScanY; y >= 1; y--) {
      const b = this.getBlock(ix, y, iz);
      if (
        b === BlockType.OakLeaves ||
        b === BlockType.OakLog ||
        b === BlockType.BirchLeaves ||
        b === BlockType.BirchLog ||
        b === BlockType.SpruceLeaves ||
        b === BlockType.SpruceLog ||
        b === BlockType.AcaciaLeaves ||
        b === BlockType.AcaciaLog
      ) {
        continue;
      }
      if (BLOCK_META[b].solid) {
        const above = this.getBlock(ix, y + 1, iz);
        if (!BLOCK_META[above].solid) return y + 1;
      }
    }
    return getTerrainHeight(ix, iz, this.worldSeed) + 1;
  }

  private isSolidAt(x: number, y: number, z: number): boolean {
    const b = this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
    return BLOCK_META[b].solid;
  }

  private collidesBox(x: number, y: number, z: number): boolean {
    const r = 0.28;
    const h = this.crouching ? 1.4 : 1.75;
    for (const dx of [-r, r]) {
      for (const dz of [-r, r]) {
        for (const dy of [0.05, 0.85, h]) {
          if (this.isSolidAt(x + dx, y + dy, z + dz)) return true;
        }
      }
    }
    return false;
  }

  private updatePlayer(dt: number) {
    this.autoJumpCooldown = Math.max(0, this.autoJumpCooldown - dt);

    // Movement input
    let fwd = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    fwd += -this.touchMove.y;
    strafe += this.touchMove.x;

    const inputLen = Math.hypot(fwd, strafe);
    if (inputLen > 0.05) {
      this.sitting = false; // Moving automatically stands up from sitting
      if (inputLen > 1) {
        fwd /= inputLen;
        strafe /= inputLen;
      }
    }

    const sprinting =
      (this.keys.has('ControlLeft') || this.touchSprint) &&
      !this.crouching &&
      !this.sitting &&
      this.vitals.stamina > 4 &&
      fwd > 0.2;

    const headInWater =
      this.getBlock(this.playerPos.x, this.playerPos.y + 0.5, this.playerPos.z) === BlockType.Water;
    this.swimming = headInWater;

    const moveSpeed = this.sitting
      ? 0
      : this.isFlying
        ? sprinting
          ? 11.5
          : 7.8
        : this.crouching
          ? 2.4
          : sprinting
            ? 6.8
            : this.swimming
              ? 3.5
              : 4.5;

    this._camDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._rightVec.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const targetVx = (this._camDir.x * fwd + this._rightVec.x * strafe) * moveSpeed;
    const targetVz = (this._camDir.z * fwd + this._rightVec.z * strafe) * moveSpeed;

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 14, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 14, dt);

    // Jump, Creative Flight & Swim
    if (this.onGround) this.coyoteTimer = 0.1;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.isFlying) {
      let flyVy = 0;
      if (this.keys.has('Space')) flyVy += 6.2;
      if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchDescendHeld) flyVy -= 6.2;
      this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, flyVy, 12, dt);
    } else if (this.swimming) {
      this.playerVel.y -= 9 * dt;
      if (this.keys.has('Space') || this.jumpBufferTimer > 0) {
        this.playerVel.y = 4.2;
      } else {
        this.playerVel.y = Math.max(-2.5, this.playerVel.y * 0.92);
      }
    } else {
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.sitting) {
        this.playerVel.y = 7.8;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        soundEngine.playStep('grass');
      }
      this.playerVel.y -= 21 * dt;
    }

    // X & Z movement with Crouch Ledge Edge-Guard + Minecraft Auto-Jump for 1-block steps
    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const hasSupport = (tx: number, tz: number) =>
      this.isSolidAt(tx, this.playerPos.y - 0.15, tz) ||
      this.isSolidAt(tx, this.playerPos.y - 0.65, tz);

    let hitStepObstacle = false;
    let stepBlockedAtX = false;
    let stepBlockedAtZ = false;

    if (!this.collidesBox(nextX, this.playerPos.y, this.playerPos.z)) {
      if (!this.crouching || !this.onGround || hasSupport(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
      } else {
        this.playerVel.x = 0;
      }
    } else {
      stepBlockedAtX = true;
      hitStepObstacle = true;
      this.playerVel.x = 0;
    }

    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    if (!this.collidesBox(this.playerPos.x, this.playerPos.y, nextZ)) {
      if (!this.crouching || !this.onGround || hasSupport(this.playerPos.x, nextZ)) {
        this.playerPos.z = nextZ;
      } else {
        this.playerVel.z = 0;
      }
    } else {
      stepBlockedAtZ = true;
      hitStepObstacle = true;
      this.playerVel.z = 0;
    }

    if (hitStepObstacle) {
      const checkX = stepBlockedAtX ? nextX : this.playerPos.x;
      const checkZ = stepBlockedAtZ ? nextZ : this.playerPos.z;
      const canAuto = shouldAutoJump({
        onGround: this.onGround,
        crouching: this.crouching,
        sitting: this.sitting,
        swimming: this.swimming,
        hasMovementInput: inputLen > 0.05,
        cooldownActive: this.autoJumpCooldown > 0,
        collidesAtCurrentY: true,
        collidesAtStepUpY: this.collidesBox(checkX, this.playerPos.y + 1.05, checkZ),
        headroomBlockedAbovePlayer: this.collidesBox(this.playerPos.x, this.playerPos.y + 1.05, this.playerPos.z),
      });
      if (canAuto) {
        this.playerVel.y = 7.8;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.autoJumpCooldown = 0.22;
        soundEngine.playStep('grass');
      }
    }

    // Y movement & landing
    const wasOnGround = this.onGround;
    const prevVy = this.playerVel.y;
    const nextY = this.playerPos.y + this.playerVel.y * dt;
    if (!this.collidesBox(this.playerPos.x, nextY, this.playerPos.z)) {
      this.playerPos.y = nextY;
      this.onGround = false;
    } else {
      if (this.playerVel.y < 0) {
        this.playerPos.y = Math.floor(this.playerPos.y) + 0.001;
        // Double check no overlap
        while (this.collidesBox(this.playerPos.x, this.playerPos.y, this.playerPos.z)) {
          this.playerPos.y += 0.05;
        }
        this.onGround = true;
        if (this.isFlying) this.isFlying = false;
        if (!wasOnGround && prevVy < -6) {
          this.landSquash = THREE.MathUtils.clamp(-prevVy / 14, 0.2, 1);
          soundEngine.playStep(this.swimming ? 'water' : 'grass');
          if (prevVy < -14 && this.gameMode !== 'creative') {
            const def =
              (this.armor.helmet.item ? ITEM_META[this.armor.helmet.item]?.armorDefense ?? 0 : 0) +
              (this.armor.chestplate.item ? ITEM_META[this.armor.chestplate.item]?.armorDefense ?? 0 : 0) +
              (this.armor.leggings.item ? ITEM_META[this.armor.leggings.item]?.armorDefense ?? 0 : 0) +
              (this.armor.boots.item ? ITEM_META[this.armor.boots.item]?.armorDefense ?? 0 : 0);
            const rawDmg = (-prevVy - 13) * 3;
            const dmg = Math.max(1, Math.round(rawDmg * (1 - Math.min(0.6, def * 0.025))));
            this.vitals.hp = Math.max(0, this.vitals.hp - dmg);
          }
        }
      }
      this.playerVel.y = 0;
    }

    // Step sounds & walk phase synced to distance traveled
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if ((this.onGround || this.swimming) && hSpeed > 0.2) {
      this.walkPhase += hSpeed * dt * 2.2;
      this.stepDistAccum += hSpeed * dt;
      if (this.stepDistAccum > 0.95) {
        this.stepDistAccum = 0;
        const underfoot = this.getBlock(this.playerPos.x, this.playerPos.y - 0.2, this.playerPos.z);
        const surf = this.swimming
          ? 'water'
          : underfoot === BlockType.OakLog ||
              underfoot === BlockType.OakPlanks ||
              underfoot === BlockType.CraftingTable ||
              underfoot === BlockType.Chest
            ? 'wood'
            : underfoot === BlockType.Sand ||
                underfoot === BlockType.Farmland ||
                underfoot === BlockType.FarmlandWet
              ? 'sand'
              : underfoot === BlockType.Stone ||
                  underfoot === BlockType.Cobblestone ||
                  underfoot === BlockType.CoalOre ||
                  underfoot === BlockType.IronOre ||
                  underfoot === BlockType.Furnace
                ? 'stone'
                : 'grass';
        soundEngine.playStep(surf);
      }
    }

    this.landSquash = THREE.MathUtils.damp(this.landSquash, 0, 12, dt);
    this.rightSwingTimer = Math.max(0, this.rightSwingTimer - dt);
    this.leftSwingTimer = Math.max(0, this.leftSwingTimer - dt);

    // Animate Third-Person Rig
    this.thirdPersonRig.root.position.copy(this.playerPos);
    this.thirdPersonRig.root.rotation.y = this.yaw;
    animateCharacterRig(
      this.thirdPersonRig,
      {
        time: this.time,
        walkPhase: this.walkPhase,
        speedNorm: hSpeed / 4.5,
        sprinting,
        crouching: this.crouching,
        sitting: this.sitting,
        swimming: this.swimming,
        inAir: !this.onGround && !this.swimming,
        verticalVel: this.playerVel.y,
        landSquash: this.landSquash,
        rightSwing: this.rightSwingTimer > 0 ? this.rightSwingTimer / 0.28 : 0,
        leftSwing: this.leftSwingTimer > 0 ? this.leftSwingTimer / 0.4 : 0,
      },
      dt
    );
  }

  private updateRaycastAndMining(dt: number) {
    const eyePos = this._v1.set(
      this.playerPos.x,
      this.playerPos.y + (this.sitting ? 1.05 : this.crouching ? 1.28 : 1.62),
      this.playerPos.z
    );
    const lookDir = this._v2
      .set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
      .normalize();

    // 1. Check Villagers & Animals first within 4.2m
    this.raycaster.set(eyePos, lookDir);
    this.raycaster.far = 4.2;
    this.targetVillagerId = null;
    const villagerMeshes = this.villagers.villagers
      .filter((v) => v.mesh.position.distanceToSquared(eyePos) < 25)
      .map((v) => v.mesh);
    const vHits = villagerMeshes.length > 0 ? this.raycaster.intersectObjects(villagerMeshes, true) : [];
    if (vHits.length > 0) {
      this.targetVillagerId = vHits[0].object.userData.villagerId ?? null;
    }

    this.targetAnimalId = null;
    if (this.targetVillagerId === null) {
      const animalMeshes = this.animals.animals
        .filter((a) => !a.dead && a.mesh.position.distanceToSquared(eyePos) < 25)
        .map((a) => a.mesh);
      const hits = animalMeshes.length > 0 ? this.raycaster.intersectObjects(animalMeshes, true) : [];
      if (hits.length > 0) {
        this.targetAnimalId = hits[0].object.userData.animalId ?? null;
      }
    }

    // 2. Voxel DDA raycast up to 5.0m
    this.targetBlock = null;
    const step = 0.05;
    let prevX = Math.floor(eyePos.x);
    let prevY = Math.floor(eyePos.y);
    let prevZ = Math.floor(eyePos.z);

    for (let d = 0.1; d <= 5.0; d += step) {
      const rx = Math.floor(eyePos.x + lookDir.x * d);
      const ry = Math.floor(eyePos.y + lookDir.y * d);
      const rz = Math.floor(eyePos.z + lookDir.z * d);
      if (rx !== prevX || ry !== prevY || rz !== prevZ) {
        const b = this.getBlock(rx, ry, rz);
        if (b !== BlockType.Air && b !== BlockType.Water) {
          this.targetBlock = {
            x: rx,
            y: ry,
            z: rz,
            nx: prevX - rx,
            ny: prevY - ry,
            nz: prevZ - rz,
            type: b,
          };
          break;
        }
        prevX = rx;
        prevY = ry;
        prevZ = rz;
      }
    }

    const mainHeld = this.inventory[this.hotbarIndex]?.item ?? null;
    const holdingTorch = mainHeld === 'torch' || this.offhand.item === 'torch';
    const isTargetTorchOrPlant =
      this.targetBlock !== null &&
      (this.targetBlock.type === BlockType.Torch ||
        this.targetBlock.type === BlockType.Lantern ||
        Boolean(BLOCK_META[this.targetBlock.type].isPlant));

    if (
      this.targetBlock &&
      !this.targetAnimalId &&
      this.pov === 'first' &&
      !holdingTorch &&
      !isTargetTorchOrPlant
    ) {
      this.targetWireframe.visible = true;
      this.targetWireframe.position.set(
        this.targetBlock.x + 0.5,
        this.targetBlock.y + 0.5,
        this.targetBlock.z + 0.5
      );
    } else {
      this.targetWireframe.visible = false;
    }

    // Mining progress when left mouse or touch attack held
    const miningActive =
      (this.mouseLeftHeld || this.touchAttackHeld) &&
      this.targetBlock &&
      !this.targetAnimalId &&
      !this.targetVillagerId;
    if (miningActive && this.targetBlock) {
      const key = `${this.targetBlock.x},${this.targetBlock.y},${this.targetBlock.z}`;
      if (this.breakKey !== key) {
        this.breakKey = key;
        this.breakProgress = 0;
      }
      const bMeta = BLOCK_META[this.targetBlock.type];
      if (this.gameMode === 'creative' && this.targetBlock.type !== BlockType.Bedrock) {
        this.breakProgress = 1;
        this.rightSwingTimer = 0.2;
      } else {
        const held = this.inventory[this.hotbarIndex]?.item;
        const tMeta = held ? ITEM_META[held] : null;
        let speedMult = 1.0;
        if (tMeta && tMeta.toolCategory === bMeta.preferredTool) {
          speedMult = 1.6 + (tMeta.toolTier ?? 1) * 1.1;
        } else if (
          bMeta.minTier > 0 &&
          (!tMeta || tMeta.toolCategory !== bMeta.preferredTool || (tMeta.toolTier ?? 0) < bMeta.minTier)
        ) {
          speedMult = 0.25;
        }
        this.breakProgress += (dt * speedMult) / Math.max(0.08, bMeta.hardness);
      }
      if (this.rightSwingTimer <= 0.02) {
        this.rightSwingTimer = 0.26;
        soundEngine.playBlockHit(bMeta.preferredTool === 'axe');
        this.spawnParticles(
          this._v1.set(this.targetBlock.x + 0.5, this.targetBlock.y + 0.5, this.targetBlock.z + 0.5),
          4,
          0x8f7a5e,
          2.2,
          0.08
        );
      }

      const stage = Math.min(9, Math.floor(this.breakProgress * 10));
      (this.breakOverlayMesh.material as THREE.MeshBasicMaterial).map = this.textures.crackTextures[stage];
      (this.breakOverlayMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
      this.breakOverlayMesh.position.set(
        this.targetBlock.x + 0.5,
        this.targetBlock.y + 0.5,
        this.targetBlock.z + 0.5
      );
      this.breakOverlayMesh.visible = true;

      if (this.breakProgress >= 1) {
        this.completeBlockBreak(this.targetBlock);
        this.breakProgress = 0;
        this.breakKey = null;
        this.breakOverlayMesh.visible = false;
      }
    } else {
      this.breakProgress = 0;
      this.breakKey = null;
      this.breakOverlayMesh.visible = false;
    }
  }

  private completeBlockBreak(tb: { x: number; y: number; z: number; type: BlockType }) {
    const bMeta = BLOCK_META[tb.type];
    const breakKind =
      bMeta.preferredTool === 'pickaxe' ? 'stone' : bMeta.preferredTool === 'axe' ? 'wood' : 'grass';
    soundEngine.playBlockBreak(breakKind);
    this.spawnParticles(
      new THREE.Vector3(tb.x + 0.5, tb.y + 0.5, tb.z + 0.5),
      14,
      tb.type === BlockType.OakLeaves ||
        tb.type === BlockType.BirchLeaves ||
        tb.type === BlockType.SpruceLeaves ||
        tb.type === BlockType.AcaciaLeaves
        ? 0x4ca338
        : 0x8b6f4e,
      3.5,
      0.11
    );

    this.setBlock(tb.x, tb.y, tb.z, BlockType.Air);

    if (
      tb.type === BlockType.OakLog ||
      tb.type === BlockType.BirchLog ||
      tb.type === BlockType.SpruceLog ||
      tb.type === BlockType.AcaciaLog
    ) {
      this.triggerTreeFallIfChopped(tb.x, tb.y, tb.z, tb.type);
    }

    if (this.gameMode !== 'creative') {
      if ((tb.type === BlockType.OakLeaves || tb.type === BlockType.BirchLeaves) && Math.random() < 0.22) {
        this.spawnItemDrop('apple', 1, new THREE.Vector3(tb.x + 0.5, tb.y + 0.4, tb.z + 0.5));
      }

      if (bMeta.dropItem) {
        const held = this.inventory[this.hotbarIndex]?.item;
        const tMeta = held ? ITEM_META[held] : null;
        const tier = tMeta && tMeta.toolCategory === bMeta.preferredTool ? tMeta.toolTier ?? 0 : 0;
        if (bMeta.minTier === 0 || tier >= bMeta.minTier) {
          this.spawnItemDrop(
            bMeta.dropItem,
            bMeta.dropCount ?? 1,
            new THREE.Vector3(tb.x + 0.5, tb.y + 0.5, tb.z + 0.5)
          );
        }
      }
    }

    if (tb.type === BlockType.Torch || tb.type === BlockType.Lantern || tb.type === BlockType.Campfire) {
      this.refreshTorchLightList();
    }
  }

  private updateFallingTrees(dt: number) {
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const ft = this.fallingTrees[i];
      if (ft.phase === 'falling') {
        ft.angVel += 2.8 * dt;
        ft.angle += ft.angVel * dt;
        if (ft.angle >= Math.PI * 0.48) {
          ft.angle = Math.PI * 0.48;
          ft.phase = 'grounded';
          ft.groundTimer = 0;
          soundEngine.playTreeCrash();
          this.cameraShake = Math.min(1, this.cameraShake + 0.55);
          this.spawnParticles(ft.pivot.clone().add(new THREE.Vector3(2, 0.5, 0)), 24, 0x9b8b72, 4.5, 0.16, 6);
        }
        ft.group.setRotationFromAxisAngle(ft.fallAxis, ft.angle);
      } else {
        // Wait 1 full second on the ground before scattering into collectible wood blocks & falling leaves!
        ft.groundTimer += dt;
        if (ft.groundTimer >= 1.0) {
          for (let l = 0; l < Math.min(6, ft.logCount); l++) {
            this.spawnItemDrop(
              ft.logItem,
              1,
              ft.pivot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.8, (Math.random() - 0.5) * 3))
            );
          }
          if (ft.appleDrop) {
            this.spawnItemDrop(
              'apple',
              1,
              ft.pivot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 1.0, (Math.random() - 0.5) * 3))
            );
          }
          // Falling pixel leaf particles
          for (let p = 0; p < Math.min(12, ft.leafWorldPositions.length); p++) {
            this.spawnParticles(
              ft.pivot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 1.2, (Math.random() - 0.5) * 4)),
              3,
              0x4ca338,
              2.4,
              0.15,
              3
            );
          }
          this.scene.remove(ft.group);
          this.fallingTrees.splice(i, 1);
        }
      }
    }
  }

  private updateItemDrops(dt: number) {
    for (let i = this.itemDrops.length - 1; i >= 0; i--) {
      const d = this.itemDrops[i];
      d.age += dt;
      d.vel.y -= 14 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const gy = this.findGroundHeight(d.pos.x, d.pos.z) + 0.22;
      if (d.pos.y <= gy) {
        d.pos.y = gy;
        d.vel.set(0, 0, 0);
      }
      d.mesh.position.set(d.pos.x, d.pos.y + Math.sin(this.time * 3 + i) * 0.08, d.pos.z);
      d.mesh.rotation.y += dt * 1.8;

      if (d.age > 0.45 && d.pos.distanceTo(this.playerPos) < 2.2) {
        const leftover = this.addItemToInventory(d.item, d.count);
        if (leftover < d.count) {
          soundEngine.playPickup();
          if (leftover === 0) {
            this.scene.remove(d.mesh);
            d.mesh.traverse((obj) => {
              const m = (obj as THREE.Mesh).material;
              if (Array.isArray(m)) m.forEach((x) => x.dispose());
              else m?.dispose?.();
            });
            this.itemDrops.splice(i, 1);
          } else {
            d.count = leftover;
          }
        }
      }
    }
  }

  private updateCropsAndStations(dt: number) {
    // Advance crop growth in daylight
    if (!this.isNight()) {
      for (const [k, t] of this.cropTimers.entries()) {
        const nextT = t + dt;
        this.cropTimers.set(k, nextT);
        if (nextT >= 18) {
          this.cropTimers.set(k, 0);
          const [x, y, z] = k.split(',').map(Number);
          const b = this.getBlock(x, y, z);
          const nextMap: Partial<Record<BlockType, BlockType>> = {
            [BlockType.Wheat0]: BlockType.Wheat1,
            [BlockType.Wheat1]: BlockType.Wheat2,
            [BlockType.Wheat2]: BlockType.Wheat3,
            [BlockType.Carrot0]: BlockType.Carrot1,
            [BlockType.Carrot1]: BlockType.Carrot2,
            [BlockType.Potato0]: BlockType.Potato1,
            [BlockType.Potato1]: BlockType.Potato2,
            [BlockType.Beetroot0]: BlockType.Beetroot1,
            [BlockType.Beetroot1]: BlockType.Beetroot2,
          };
          const nb = nextMap[b];
          if (nb !== undefined) this.setBlock(x, y, z, nb);
          else this.cropTimers.delete(k);
        }
      }
    }

    // Furnace smelting tick
    for (const f of this.furnaces.values()) {
      const recipe = findSmeltingRecipe(f.input.item);
      if (recipe && f.input.count > 0) {
        if (f.burnProgress <= 0 && f.fuel.item && f.fuel.count > 0) {
          const ft = ITEM_META[f.fuel.item]?.fuelTime ?? 0;
          if (ft > 0) {
            f.burnMax = ft;
            f.burnProgress = ft;
            f.fuel.count -= 1;
            if (f.fuel.count <= 0) f.fuel = { item: null, count: 0 };
          }
        }
        if (f.burnProgress > 0) {
          f.burnProgress = Math.max(0, f.burnProgress - dt);
          f.smeltProgress += dt / recipe.duration;
          if (Math.random() < dt * 2.5) soundEngine.playFireCrackle();
          if (f.smeltProgress >= 1) {
            f.smeltProgress = 0;
            if (f.output.item === null || f.output.item === recipe.output) {
              f.output = { item: recipe.output, count: f.output.count + 1 };
              f.input.count -= 1;
              if (f.input.count <= 0) f.input = { item: null, count: 0 };
            }
          }
        }
      } else {
        if (f.burnProgress > 0) f.burnProgress = Math.max(0, f.burnProgress - dt);
        f.smeltProgress = 0;
      }
    }

    // Campfire 4-slot cooking tick
    for (const c of this.campfires.values()) {
      for (const slot of c.slots) {
        if (slot.input && !slot.done) {
          const recipe = findSmeltingRecipe(slot.input);
          if (recipe) {
            slot.progress += dt / 5.0;
            if (slot.progress >= 1) {
              slot.done = recipe.output;
              slot.input = null;
              slot.progress = 0;
            }
          }
        }
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this._mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, this._mat4);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (1 - p.life / p.maxLife);
      this._scale.set(s, s, s);
      this._mat4.compose(p.pos, this._quat, this._scale);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    const targetBlend = this.pov === 'third' ? 1 : 0;
    this.povBlend = THREE.MathUtils.damp(this.povBlend, targetBlend, 12, dt);

    const eyeHeight = this.sitting ? 1.05 : this.crouching ? 1.28 : 1.62;
    const headPos = this._v1.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);

    this.thirdPersonRig.root.visible = this.povBlend > 0.15;
    this.fpRigGroup.visible = this.povBlend <= 0.15;

    // Camera shake decay
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    const shakeAmt = this.cameraShake * this.cameraShake * 0.09;

    const lookDir = this._v2
      .set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
      .normalize();

    if (this.povBlend > 0.05) {
      // Third-person over-shoulder camera with wall collision pull-in
      const desiredDist = 3.8 * this.povBlend;
      const rightOff = 0.65 * this.povBlend;
      let camDist = desiredDist;
      for (let d = 0.4; d <= desiredDist; d += 0.25) {
        const cx = headPos.x - lookDir.x * d + Math.cos(this.yaw) * rightOff;
        const cy = headPos.y - lookDir.y * d + 0.35;
        const cz = headPos.z - lookDir.z * d - Math.sin(this.yaw) * rightOff;
        if (this.isSolidAt(cx, cy, cz)) {
          camDist = Math.max(0.4, d - 0.3);
          break;
        }
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(
        headPos.x - lookDir.x * camDist + Math.cos(this.yaw) * rightOff + (Math.random() - 0.5) * shakeAmt,
        headPos.y - lookDir.y * camDist + 0.35 * this.povBlend + (Math.random() - 0.5) * shakeAmt,
        headPos.z - lookDir.z * camDist - Math.sin(this.yaw) * rightOff
      );
      this.camera.lookAt(
        headPos.x + lookDir.x * 12,
        headPos.y + lookDir.y * 12,
        headPos.z + lookDir.z * 12
      );
    } else {
      // First-person camera + subtle walk bob + compact held-item-only swing (no hands)
      const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      const bobY = this.onGround && hSpeed > 0.3 ? Math.sin(this.walkPhase * 2) * 0.03 : 0;
      this.camera.position.set(
        headPos.x + (Math.random() - 0.5) * shakeAmt,
        headPos.y + bobY + (Math.random() - 0.5) * shakeAmt,
        headPos.z
      );
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

      const rSwing = this.rightSwingTimer > 0 ? Math.sin((this.rightSwingTimer / 0.28) * Math.PI) : 0;
      const lSwing = this.leftSwingTimer > 0 ? Math.sin((this.leftSwingTimer / 0.4) * Math.PI) : 0;
      const isNarrow = this.camera.aspect < 0.85;
      const fpScale = isNarrow ? 0.78 : 1.0;
      const fpItemX = THREE.MathUtils.clamp(this.camera.aspect * 0.25, 0.14, 0.34);
      const fpBaseY = isNarrow ? -0.30 : -0.27;
      this.fpRightArm.scale.setScalar(fpScale);
      this.fpLeftArm.scale.setScalar(fpScale);
      this.fpRightArm.position.set(fpItemX, fpBaseY + bobY * 0.4 + rSwing * 0.06, -0.52 - rSwing * 0.12);
      this.fpRightArm.rotation.set(0.02 - rSwing * 0.78, -0.14, 0.04);
      this.fpLeftArm.position.set(-fpItemX, fpBaseY - 0.02 + bobY * 0.4 + lSwing * 0.1, -0.54 - lSwing * 0.1);
      this.fpLeftArm.rotation.set(0.02 + lSwing * 0.45, 0.14, -0.04);
    }
  }

  public emitHudNow() {
    let targetName: string | null = null;
    if (this.targetBlock) targetName = BLOCK_META[this.targetBlock.type].name;
    let animalName: string | null = null;
    if (this.targetAnimalId !== null) {
      animalName = this.animals.getAnimalById(this.targetAnimalId)?.name ?? null;
    }

    const targetVillager =
      this.targetVillagerId !== null ? this.villagers.getVillagerById(this.targetVillagerId) : undefined;

    let prompt: string | null = null;
    if (targetVillager) {
      prompt = `Klik Kanan: Sapa ${targetVillager.name} (${targetVillager.professionLabel})`;
    } else if (animalName) prompt = `Click: Hit · Right-Click: Pet / Feed`;
    else if (this.targetBlock && BLOCK_META[this.targetBlock.type].isInteractive) {
      prompt = `Right-Click: Open ${BLOCK_META[this.targetBlock.type].name}`;
    } else if (this.targetBlock?.type === BlockType.BerryBush) {
      prompt = `Right-Click: Pick Sweet Berries`;
    }

    const currentBiome: BiomeType = getBiome(
      Math.floor(this.playerPos.x),
      Math.floor(this.playerPos.z),
      this.worldSeed
    );

    this.callbacks.onHudUpdate({
      vitals: { ...this.vitals },
      pov: this.pov,
      gameMode: this.gameMode,
      cheatsEnabled: this.cheatsEnabled,
      worldName: this.worldName,
      seed: this.worldSeed,
      isFlying: this.isFlying,
      season: this.season,
      biome: currentBiome,
      crouching: this.crouching,
      sitting: this.sitting,
      swimming: this.swimming,
      dayTime: this.dayTime,
      dayCount: this.dayCount,
      weather: this.weather,
      hotbarIndex: this.hotbarIndex,
      inventory: this.inventory.map((s) => ({ ...s })),
      offhand: { ...this.offhand },
      armor: {
        helmet: { ...this.armor.helmet },
        chestplate: { ...this.armor.chestplate },
        leggings: { ...this.armor.leggings },
        boots: { ...this.armor.boots },
      },
      targetBlockName: targetName,
      targetAnimalName: animalName,
      breakProgress: this.breakProgress,
      activePrompt: prompt,
      loadedChunks: this.chunks.size,
      fps: this.currentFps,
      coords: {
        x: Math.floor(this.playerPos.x),
        y: Math.floor(this.playerPos.y),
        z: Math.floor(this.playerPos.z),
      },
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    soundEngine.setRainLoop(false);
    for (const ch of this.chunks.values()) this.disposeChunk(ch);
    this.chunks.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
