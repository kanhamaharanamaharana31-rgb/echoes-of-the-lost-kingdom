import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ProceduralAudioEngine } from './audio';
import {
  addItemToInventory,
  advanceMissionProgress,
  craftRecipe,
  createInitialSave,
  deserializeSave,
  getItemCount,
  MISSIONS,
  REALMS,
  RECIPES,
  SAVE_STORAGE_KEY,
  serializeSave,
  SETTINGS_STORAGE_KEY,
  stepSurvivalMeters,
  useInventoryItem,
} from './catalog';
import { animateEnemyRig, animateExplorerRig } from './characterAnimator';
import { CharacterTexturePack, createCharacterTextures } from './characterTextures';
import { applyDamageToEnemy, createRealmEnemies, stepEnemyAI } from './combatLogic';
import { createEnemyModel, createExplorerModel, EnemyRig, ExplorerRig } from './models';
import {
  createRealmInteractables,
  getWaterSurfaceY,
  groundHeightAt,
  isWaterAt,
  resolveHorizontalCollisions,
} from './terrain';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  ActiveModal,
  EnemySimData,
  GameScreenState,
  GameSettings,
  GraphicsQuality,
  HUDState,
  InteractableState,
  ItemId,
  MinimapBlip,
  RealmId,
  SaveData,
  WeaponType,
  WeatherType,
} from './types';
import { buildRealmWorld, BuiltWorld } from './worldBuilder';

const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  masterVolume: 0.75,
  ambientVolume: 0.65,
  sfxVolume: 0.85,
  muted: false,
  cameraDistance: 6.2,
  showTouchControls: 'auto',
};

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camAnchor = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _skyDay = new THREE.Color(0x8bc6e8);
const _skySunset = new THREE.Color(0xe69463);
const _skyNight = new THREE.Color(0x0b1526);
const _skyMountain = new THREE.Color(0xb8d4e8);
const _skyTemple = new THREE.Color(0xd2b384);
const _skyCave = new THREE.Color(0x0a1322);
const _fogColor = new THREE.Color();

function disposeRigResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      mat?.dispose();
    }
  });
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  r: number;
  g: number;
  b: number;
}

interface EnergyBolt {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HUDState) => void;
  private onSettingsUpdate: (settings: GameSettings) => void;

  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private charTextures: CharacterTexturePack;
  public audio: ProceduralAudioEngine;

  // Lighting
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // World & Actors
  private world: BuiltWorld | null = null;
  private explorer: ExplorerRig;
  private enemyEntries: { sim: EnemySimData; rig: EnemyRig }[] = [];
  private interactables: InteractableState[] = [];

  // Pooled Particle Burst Ring Buffer (120 instances)
  private particleMesh: THREE.InstancedMesh;
  private particlePool: PooledParticle[] = [];
  private particleCursor = 0;

  // Energy Bolts
  private bolts: EnergyBolt[] = [];
  private boltGeo: THREE.SphereGeometry;
  private boltMat: THREE.MeshBasicMaterial;

  // State
  private settings: GameSettings;
  private save: SaveData;
  private screenState: GameScreenState = 'title';
  private activeModal: ActiveModal = 'none';
  private outcome: 'victory' | 'defeat' | null = null;

  // Player Physics & Animation State
  private vy = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 1;
  private squashY = 1;
  private landTimer = 0;
  private turnRate = 0;
  private walkDistance = 0;
  private footstepDistAccum = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private playerInvulnTimer = 0;
  private camYaw = 0;
  private camPitch = 0.18;
  private camCurrentPos = new THREE.Vector3(0, 3.2, 18);
  private camCurrentLook = new THREE.Vector3(0, 1.6, 8);
  private weather: WeatherType = 'clear';
  private weatherTimer = 28;
  private thunderTimer = 9;
  private lightningFlash = 0;
  private bannerNotification: HUDState['bannerNotification'] = null;
  private bannerTimer = 0;
  private lockedNotice: string | null = null;
  private lockedNoticeTimer = 0;
  private targetEnemyId: string | null = null;
  private targetEnemyTimer = 0;

  // Input State
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprinting = false;
  private touchBlocking = false;
  private isCrouching = false;
  private isSwimming = false;
  private isClimbing = false;

  // Loop
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudThrottleTimer = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HUDState) => void,
    onSettingsUpdate: (settings: GameSettings) => void,
    autostart = false
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onSettingsUpdate = onSettingsUpdate;

    // Load persisted settings & save
    this.settings = this.loadSettings();
    const existingSave = deserializeSave(localStorage.getItem(SAVE_STORAGE_KEY));
    this.save = existingSave ?? createInitialSave();

    // Detect Software WebGL (SwiftShader / llvmpipe / WARP)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8bc6e8);
    this.scene.fog = new THREE.FogExp2(0x8bc6e8, 0.013);

    // Mandatory studio environment reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      60,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      240
    );

    // Three-point warm/cool outdoor rig (single shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0x9bd4ff, 0x3b4d2b, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.keyLight.position.set(28, 42, 24);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 130;
    const d = 42;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8ab8ff, 0.45);
    this.rimLight.position.set(-24, 18, -28);
    this.scene.add(this.rimLight);

    // Procedural Textures & Audio
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.charTextures = createCharacterTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.audio = new ProceduralAudioEngine(this.settings);

    // Explorer Model
    this.explorer = createExplorerModel(
      this.textures.contactShadowMap,
      this.charTextures,
      this.settings.graphicsQuality
    );
    this.scene.add(this.explorer.root);

    // Pooled Particle Ring Buffer
    const pGeo = new THREE.IcosahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 120);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 120; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.boltGeo = new THREE.SphereGeometry(0.24, 10, 8);
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });

    // Build initial realm
    this.loadRealm(this.save.currentRealm, false);
    this.applyGraphicsQuality(this.settings.graphicsQuality, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (autostart) {
      this.startNewOrContinue(Boolean(existingSave), true);
    } else {
      // Position title camera immediately overlooking Mystery Forest ruins & waterfall
      this.camera.position.set(17, 9.2, 16);
      this.camera.lookAt(0, 2.2, -14);
      this.setScreenState('title');
    }

    this.onSettingsUpdate({ ...this.settings });
    this.pushHud(true);

    this.lastTime = performance.now();
    this.tick();
  }

  private loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { ...DEFAULT_SETTINGS };
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const prevQuality = this.settings.graphicsQuality;
    this.settings = { ...this.settings, ...partial };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    this.audio.applySettings(this.settings);
    if (partial.graphicsQuality && partial.graphicsQuality !== prevQuality) {
      this.applyGraphicsQuality(partial.graphicsQuality, true);
    }
    this.onSettingsUpdate({ ...this.settings });
  }

  private applyGraphicsQuality(quality: GraphicsQuality, rebuildWorld: boolean): void {
    if (!this.isSoftwareGl) {
      const pr =
        quality === 'low'
          ? 1
          : quality === 'medium'
            ? Math.min(window.devicePixelRatio, 1.35)
            : Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(pr);
      this.renderer.shadowMap.enabled = quality !== 'low';
      const sRes = quality === 'ultra' ? 2048 : quality === 'high' ? 1024 : 512;
      if (this.keyLight.shadow.mapSize.width !== sRes) {
        this.keyLight.shadow.mapSize.set(sRes, sRes);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }
    if (rebuildWorld) {
      const prevPos = this.explorer.root.position.clone();
      const prevYaw = this.explorer.root.rotation.y;
      this.scene.remove(this.explorer.root);
      disposeRigResources(this.explorer.root);
      this.explorer = createExplorerModel(
        this.textures.contactShadowMap,
        this.charTextures,
        quality
      );
      this.scene.add(this.explorer.root);
      this.loadRealm(this.save.currentRealm, false);
      if (this.screenState === 'playing') {
        this.explorer.root.position.copy(prevPos);
        this.explorer.root.rotation.y = prevYaw;
      }
    }
  }

  public hasExistingSave(): boolean {
    return Boolean(deserializeSave(localStorage.getItem(SAVE_STORAGE_KEY)));
  }

  public startNewOrContinue(loadSaved: boolean, silentAuto = false): void {
    if (!silentAuto) this.audio.unlock();
    if (loadSaved) {
      const loaded = deserializeSave(localStorage.getItem(SAVE_STORAGE_KEY));
      if (loaded) {
        this.save = loaded;
      }
    } else {
      this.save = createInitialSave();
      this.saveProgress();
    }
    this.outcome = null;
    this.loadRealm(this.save.currentRealm, false);
    this.camYaw = 0;
    this.setScreenState('playing');
    this.activeModal = 'none';
    this.showBanner(
      REALMS[this.save.currentRealm].name,
      MISSIONS[this.save.activeMissionIndex]?.objectiveLabel ?? 'Explore the realm',
      'realm'
    );
    this.pushHud(true);
  }

  public resetProgress(): void {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    this.save = createInitialSave();
    this.outcome = null;
    this.loadRealm('forest', true);
    this.pushHud(true);
  }

  public saveProgress(): void {
    this.save.playerPos = [
      this.explorer.root.position.x,
      this.explorer.root.position.y,
      this.explorer.root.position.z,
    ];
    this.save.playerYaw = this.explorer.root.rotation.y;
    localStorage.setItem(SAVE_STORAGE_KEY, serializeSave(this.save));
    this.showBanner('Journey Saved', 'Progress stored safely to local storage.', 'discovery');
  }

  public setScreenState(state: GameScreenState): void {
    this.screenState = state;
    document.body.dataset.state = state;
    if (state !== 'playing') {
      document.exitPointerLock?.();
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    }
    this.pushHud(true);
  }

  public setModal(modal: ActiveModal): void {
    if (this.screenState === 'title' && modal !== 'settings' && modal !== 'none') return;
    this.activeModal = modal;
    if (modal !== 'none') {
      document.exitPointerLock?.();
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    }
    this.pushHud(true);
  }

  public travelToRealm(realm: RealmId): void {
    if (!this.save.unlockedRealms.includes(realm)) {
      this.showLockedNotice(`Locked: ${REALMS[realm].unlockRequirement}`);
      return;
    }
    this.save.currentRealm = realm;
    const sp = REALMS[realm].spawnPos;
    this.save.playerPos = [sp[0], groundHeightAt(realm, sp[0], sp[2]), sp[2]];
    this.save.playerYaw = REALMS[realm].spawnYaw;
    this.loadRealm(realm, true);
    this.activeModal = 'none';
    this.setScreenState('playing');
    this.audio.setRealm(realm);
    this.showBanner(REALMS[realm].name, REALMS[realm].subtitle, 'realm');
    this.saveProgress();
  }

  private loadRealm(realm: RealmId, useSpawnPos: boolean): void {
    // Cleanup previous world & enemies
    if (this.world) {
      this.scene.remove(this.world.root);
      this.world.dispose();
      this.world = null;
    }
    this.enemyEntries.forEach((e) => {
      this.scene.remove(e.rig.root);
      disposeRigResources(e.rig.root);
    });
    this.enemyEntries = [];
    this.bolts.forEach((b) => this.scene.remove(b.mesh));
    this.bolts = [];

    this.interactables = createRealmInteractables(realm, this.save.collectedIds);
    this.world = buildRealmWorld(
      realm,
      this.settings.graphicsQuality,
      this.textures,
      this.interactables,
      this.save.puzzleNodesLit,
      this.save.puzzleSolved,
      this.isSoftwareGl
    );
    this.scene.add(this.world.root);
    this.weather = this.world.weatherType;
    this.audio.setRealm(realm);

    // Position player on safe ground
    const spawn = REALMS[realm].spawnPos;
    const px = useSpawnPos ? spawn[0] : this.save.playerPos[0];
    const pz = useSpawnPos ? spawn[2] : this.save.playerPos[2];
    const py = groundHeightAt(realm, px, pz);
    this.explorer.root.position.set(px, py, pz);
    this.explorer.root.rotation.y = useSpawnPos ? REALMS[realm].spawnYaw : this.save.playerYaw;
    this.camYaw = 0;
    this.vy = 0;
    this.grounded = true;

    // Snap camera south of explorer facing north (-Z) toward shrine & landmarks
    this.camCurrentLook.set(px, py + 1.6, pz - 1.5);
    this.camCurrentPos.set(
      px + Math.sin(this.camYaw) * this.settings.cameraDistance,
      py + 2.8,
      pz + Math.cos(this.camYaw) * this.settings.cameraDistance
    );
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    // Spawn realm enemies
    const enemies = createRealmEnemies(realm, this.save.defeatedBossIds);
    enemies.forEach((sim) => {
      const rig = createEnemyModel(
        sim.type,
        sim.isBoss,
        this.textures.contactShadowMap,
        this.charTextures,
        this.settings.graphicsQuality
      );
      rig.root.position.set(sim.x, sim.y, sim.z);
      rig.root.rotation.y = sim.yaw;
      this.scene.add(rig.root);
      this.enemyEntries.push({ sim, rig });
    });
  }

  // UI Commands
  public craftItem(recipeId: string): { ok: boolean; message: string } {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, message: 'Unknown recipe.' };
    const res = craftRecipe(this.save.inventory, recipe);
    if (!res.success) return { ok: false, message: 'Missing required resources.' };
    this.save.inventory = res.inventory;
    this.save.stats.itemsCrafted += 1;
    this.audio.playCraft();
    this.saveProgress();
    this.pushHud(true);
    return { ok: true, message: `Crafted ${recipe.name}!` };
  }

  public useItem(itemId: ItemId): { ok: boolean; message: string } {
    const res = useInventoryItem(this.save, itemId);
    if (!res.used) return { ok: false, message: res.message };
    this.save = res.save;
    this.audio.playPickup();
    this.pushHud(true);
    return { ok: true, message: res.message };
  }

  public selectWeapon(weapon: WeaponType): void {
    if (weapon === 'energy_staff' && !this.isEnergyUnlocked()) {
      this.showLockedNotice('Complete Mission 2 (Abandoned Camp) to unlock the Energy Staff.');
      return;
    }
    this.save.equippedWeapon = weapon;
    this.pushHud(true);
  }

  private isEnergyUnlocked(): boolean {
    return this.save.completedMissions.includes('m2_lost_forest');
  }

  // Mobile / Touch Input Hooks
  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public addCameraLookDelta(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.15, 1.05);
  }

  public triggerTouchAction(action: 'jump' | 'attack' | 'dodge' | 'interact'): void {
    this.audio.unlock();
    if (action === 'jump') this.jumpBufferTimer = 0.14;
    else if (action === 'attack') this.performAttack();
    else if (action === 'dodge') this.performDodge();
    else if (action === 'interact') this.performInteract();
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprinting = active;
  }

  public setTouchBlock(active: boolean): void {
    this.touchBlocking = active;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.isDraggingLook = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprinting = false;
    this.touchBlocking = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.screenState !== 'playing' || this.activeModal !== 'none') return;
    const nextDist = THREE.MathUtils.clamp(this.settings.cameraDistance + e.deltaY * 0.004, 3.8, 10.5);
    this.updateSettings({ cameraDistance: nextDist });
  };

  private handleMouseDown = (e: MouseEvent) => {
    this.audio.unlock();
    if (this.screenState !== 'playing' || this.activeModal !== 'none') return;
    if (e.button === 0) {
      this.mouseLeftDown = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.performAttack();
    } else if (e.button === 2) {
      this.mouseRightDown = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseLeftDown = false;
    if (e.button === 2) this.mouseRightDown = false;
    if (!this.mouseLeftDown && !this.mouseRightDown) {
      this.isDraggingLook = false;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.screenState !== 'playing' || this.activeModal !== 'none') return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * 0.0032;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028, -0.15, 1.05);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.15, 1.05);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      this.screenState === 'playing'
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);

    // Title screen Start handshake
    if (this.screenState === 'title') {
      if ((code === 'Enter' || code === 'Space') && this.activeModal === 'none') {
        e.preventDefault();
        this.startNewOrContinue(this.hasExistingSave());
      } else if (code === 'Escape' && this.activeModal !== 'none') {
        this.setModal('none');
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.activeModal !== 'none') {
        this.setModal('none');
      } else if (this.screenState === 'playing') {
        this.setScreenState('paused');
      } else if (this.screenState === 'paused') {
        this.setScreenState('playing');
      }
      return;
    }

    if (this.screenState !== 'playing') return;

    if (code === 'KeyI') {
      this.setModal(this.activeModal === 'inventory' ? 'none' : 'inventory');
    } else if (code === 'KeyM') {
      this.setModal(this.activeModal === 'map' ? 'none' : 'map');
    } else if (code === 'KeyJ') {
      this.setModal(this.activeModal === 'missions' ? 'none' : 'missions');
    } else if (this.activeModal === 'none') {
      if (code === 'Space') {
        this.jumpBufferTimer = 0.14;
      } else if (code === 'KeyE') {
        this.performInteract();
      } else if (code === 'KeyQ') {
        this.performDodge();
      } else if (code === 'KeyC') {
        this.isCrouching = !this.isCrouching;
      } else if (code === 'KeyF') {
        this.performAttack();
      } else if (code === 'Digit1') {
        this.selectWeapon('blade');
      } else if (code === 'Digit2') {
        this.selectWeapon('energy_staff');
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.delete(code);
    // Variable jump cut
    if (code === 'Space' && this.vy > 2.5) {
      this.vy *= 0.45;
    }
  };

  private performDodge(): void {
    if (this.dodgeCooldown > 0 || this.save.stamina < 18 || this.screenState !== 'playing') return;
    this.save.stamina = Math.max(0, this.save.stamina - 18);
    this.dodgeTimer = 0.34;
    this.dodgeCooldown = 0.72;
    this.playerInvulnTimer = 0.38;
    const yaw = this.explorer.root.rotation.y;
    this.dodgeDirX = Math.sin(yaw);
    this.dodgeDirZ = Math.cos(yaw);
    this.audio.playDodge();
    this.spawnParticles(
      this.explorer.root.position.x,
      this.explorer.root.position.y + 0.5,
      this.explorer.root.position.z,
      8,
      0xdbeafe
    );
  }

  private performAttack(): void {
    if (this.attackCooldown > 0 || this.screenState !== 'playing' || this.activeModal !== 'none') return;
    if (this.save.stamina < 10) return;

    this.save.stamina = Math.max(0, this.save.stamina - 10);
    this.attackCooldown = this.save.equippedWeapon === 'energy_staff' ? 0.42 : 0.36;
    this.attackAnimTimer = 0.28;

    const px = this.explorer.root.position.x;
    const py = this.explorer.root.position.y;
    const pz = this.explorer.root.position.z;
    const yaw = this.explorer.root.rotation.y;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);

    if (this.save.equippedWeapon === 'energy_staff' && this.isEnergyUnlocked()) {
      this.audio.playEnergyCast();
      const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
      mesh.position.set(px + fwdX * 0.8, py + 1.25, pz + fwdZ * 0.8);
      this.scene.add(mesh);
      this.bolts.push({
        mesh,
        x: mesh.position.x,
        y: mesh.position.y,
        z: mesh.position.z,
        vx: fwdX * 22,
        vy: 0,
        vz: fwdZ * 22,
        life: 1.35,
      });
      return;
    }

    this.audio.playSlash();
    let hitAny = false;
    for (const entry of this.enemyEntries) {
      const e = entry.sim;
      if (e.aiState === 'ko') continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      const dist = Math.hypot(dx, dz);
      const reach = e.isBoss ? 3.5 : 2.9;
      if (dist <= reach) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot > 0.1 || dist < 1.5) {
          this.handleEnemyHit(entry, 28, fwdX, fwdZ);
          hitAny = true;
        }
      }
    }
    if (hitAny) {
      this.hitstopTimer = 0.045;
      this.trauma = Math.min(1, this.trauma + 0.32);
    }
  }

  private handleEnemyHit(
    entry: { sim: EnemySimData; rig: EnemyRig },
    damage: number,
    dirX: number,
    dirZ: number
  ): void {
    const e = entry.sim;
    const res = applyDamageToEnemy(e, damage, dirX, dirZ, 5.0);
    this.targetEnemyId = e.id;
    this.targetEnemyTimer = 5.0;
    this.audio.playHitEnemy(res.killed);
    this.spawnParticles(e.x, e.y + 1.2, e.z, res.killed ? 22 : 12, res.killed ? 0xfbbf24 : 0x5eead4);

    if (res.killed) {
      this.save.stats.enemiesDefeated += 1;
      this.hitstopTimer = 0.065;
      this.trauma = Math.min(1, this.trauma + 0.45);
      if (e.rewardItem) {
        this.save.inventory = addItemToInventory(this.save.inventory, e.rewardItem, 1);
      }
      if (e.isBoss && !this.save.defeatedBossIds.includes(e.id)) {
        this.save.defeatedBossIds.push(e.id);
      }
      if (e.id === 'mb_alpha') {
        this.completeMissionStep('m4_frozen_pass', 1);
      } else if (e.id === 'tp_boss') {
        this.completeMissionStep('m5_temple_guardian', 1);
      }
      this.saveProgress();
    }
  }

  private findNearestInteractable(): InteractableState | null {
    const px = this.explorer.root.position.x;
    const pz = this.explorer.root.position.z;
    let best: InteractableState | null = null;
    let bestDist = 3.6;

    for (const item of this.interactables) {
      if (item.collected && item.kind !== 'realm_portal') continue;
      if (item.kind === 'puzzle_pedestal' && item.puzzleIndex !== undefined && this.save.puzzleNodesLit.includes(item.puzzleIndex)) {
        continue;
      }
      const d = Math.hypot(item.x - px, item.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  private performInteract(): void {
    const item = this.findNearestInteractable();
    if (!item || this.screenState !== 'playing') return;

    if (item.kind === 'realm_portal' && item.targetRealm) {
      this.travelToRealm(item.targetRealm);
      return;
    }

    if (item.kind === 'puzzle_pedestal' && item.puzzleIndex !== undefined) {
      if (!this.save.puzzleNodesLit.includes(item.puzzleIndex)) {
        this.save.puzzleNodesLit = [...this.save.puzzleNodesLit, item.puzzleIndex];
        this.audio.playPuzzleRune();
        this.spawnParticles(item.x, item.y + 2.0, item.z, 18, 0x34d399);
        const orb = this.world?.puzzleCrystalMeshes[item.puzzleIndex];
        if (orb) {
          const mat = orb.material as THREE.MeshStandardMaterial;
          mat.color.setHex(0x34d399);
          mat.emissive.setHex(0x10b981);
        }
        this.completeMissionStep('m6_lost_treasure', 1);

        if (this.save.puzzleNodesLit.length >= 3 && !this.save.puzzleSolved) {
          this.save.puzzleSolved = true;
          this.showBanner('Vault Unsealed!', 'The Secret Treasure Chamber door to the north has opened.', 'discovery');
          if (this.world?.templeVaultDoor) {
            this.world.templeVaultDoor.position.y += 5.2;
          }
          // Remove door box collider
          if (this.world) {
            this.world.boxes = this.world.boxes.filter((b) => b.minZ > -36 || b.maxZ < -38);
          }
        }
        this.saveProgress();
        this.pushHud(true);
      }
      return;
    }

    if (item.kind === 'kingdom_altar') {
      const wardenAlive = this.enemyEntries.some((e) => e.sim.id === 'cv_boss' && e.sim.aiState !== 'ko');
      if (wardenAlive) {
        this.showLockedNotice('Defeat the Kingdom Warden before awakening the Crown Altar!');
        return;
      }
      item.collected = true;
      this.save.collectedIds.push(item.id);
      this.audio.playMissionComplete();
      this.spawnParticles(item.x, item.y + 2.5, item.z, 36, 0xfde047);
      this.completeMissionStep('m7_forgotten_kingdom', 1);
      this.outcome = 'victory';
      this.saveProgress();
      this.setScreenState('gameover');
      return;
    }

    if (item.kind === 'treasure_chest' && item.requiresKey) {
      if (getItemCount(this.save.inventory, 'treasure_key') <= 0) {
        this.showLockedNotice('Requires a Kingdom Vault Key (craft from Relic Fragment + 2 Crystals).');
        return;
      }
    }

    item.collected = true;
    this.save.collectedIds.push(item.id);
    const mesh = this.world?.interactableMeshes.get(item.id);
    if (mesh) mesh.visible = false;

    this.audio.playPickup();
    this.spawnParticles(item.x, item.y + 1.0, item.z, 14, 0xfbbf24);

    if (item.itemId) {
      this.save.inventory = addItemToInventory(this.save.inventory, item.itemId, item.quantity ?? 1);
      this.save.stats.resourcesCollected += item.quantity ?? 1;
    }
    if (item.kind === 'treasure_chest') {
      this.save.stats.treasuresOpened += 1;
    }
    if (item.kind === 'water_source') {
      this.save.thirst = Math.min(100, this.save.thirst + 30);
    }

    // Story Mission Hooks
    if (item.kind === 'ancient_map') {
      this.completeMissionStep('m1_discovery', 1);
      this.showBanner('Ancient Map Claimed', 'Follow the trail west to find the Abandoned Explorer Camp.', 'discovery');
    } else if (item.kind === 'camp_journal') {
      this.completeMissionStep('m2_lost_forest', 1);
      this.showBanner('Abandoned Camp Found', 'Ancient Energy Staff unlocked! Press [2] to equip.', 'discovery');
    } else if (item.kind === 'ancient_stone') {
      this.completeMissionStep('m3_three_stones', 1);
    } else if (item.id === 't_vault_chest') {
      this.completeMissionStep('m6_lost_treasure', 1);
    } else {
      this.showBanner('Collected', item.label, 'discovery');
    }

    this.saveProgress();
    this.pushHud(true);
  }

  private completeMissionStep(missionId: Parameters<typeof advanceMissionProgress>[1], inc: number): void {
    const res = advanceMissionProgress(this.save, missionId, inc);
    this.save = res.save;
    if (res.completedNow) {
      this.audio.playMissionComplete();
      this.showBanner(
        `Mission ${res.mission.number} Complete: ${res.mission.title}`,
        res.unlockedRealm
          ? `Unlocked ${REALMS[res.unlockedRealm].name}! Open World Map [M] or enter the portal.`
          : res.mission.rewardText,
        'mission'
      );
    }
  }

  private showBanner(
    title: string,
    subtitle: string,
    kind: NonNullable<HUDState['bannerNotification']>['kind']
  ): void {
    this.bannerNotification = { title, subtitle, kind };
    this.bannerTimer = 4.6;
    this.pushHud(true);
  }

  private showLockedNotice(msg: string): void {
    this.lockedNotice = msg;
    this.lockedNoticeTimer = 3.2;
    this.pushHud(true);
  }

  private spawnParticles(x: number, y: number, z: number, count: number, hexColor: number): void {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.0 + Math.random() * 4.2;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = 0.65 + Math.random() * 0.7;
      p.r = _color.r;
      p.g = _color.g;
      p.b = _color.b;
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05); // Clamped frame delta
    this.elapsed += dt;

    this.stepAtmosphere(dt);

    if (this.screenState === 'title') {
      this.stepTitleFlyover(dt);
    } else if (this.screenState === 'playing' && this.activeModal === 'none') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.stepGameplay(dt);
      }
      this.stepCameraFollow(dt);
    }

    this.stepParticlesAndBolts(dt);
    this.world?.update(this.elapsed, dt, this.weather, this.camera.position);

    // Keep shadow frustum centered on player
    this.keyLight.target.position.copy(this.explorer.root.position);
    this.keyLight.position.set(
      this.explorer.root.position.x + 26,
      this.explorer.root.position.y + 40,
      this.explorer.root.position.z + 22
    );

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerNotification = null;
    }
    if (this.lockedNoticeTimer > 0) {
      this.lockedNoticeTimer -= dt;
      if (this.lockedNoticeTimer <= 0) this.lockedNotice = null;
    }
    if (this.targetEnemyTimer > 0) {
      this.targetEnemyTimer -= dt;
      if (this.targetEnemyTimer <= 0) this.targetEnemyId = null;
    }

    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;
      this.pushHud(false);
    }

    this.justPressed.clear();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepTitleFlyover(dt: number): void {
    // Live World Camera Tour circling the Mystery Forest shrine, ruins & waterfall
    const angle = this.elapsed * 0.14;
    const rx = Math.sin(angle) * 24;
    const rz = Math.cos(angle) * 24 - 8;
    _camDesired.set(rx, 9.5 + Math.sin(this.elapsed * 0.35) * 1.4, rz);
    const k = 1 - Math.exp(-3.5 * dt);
    this.camera.position.lerp(_camDesired, k);
    _v1.set(0, 2.2, -12);
    this.camera.lookAt(_v1);

    // Subtle idle breathing & weight shift on protagonist & guardians
    animateExplorerRig(
      this.explorer,
      {
        elapsed: this.elapsed,
        walkDistance: 0,
        speed: 0,
        isSprinting: false,
        isGrounded: true,
        vy: 0,
        isCrouching: false,
        isSwimming: false,
        isClimbing: false,
        isBlocking: false,
        torchActive: this.save.torchActive,
        dodgeTimer: 0,
        attackAnimTimer: 0,
        turnRate: 0,
        squashY: 1,
        landTimer: 0,
      },
      dt
    );
    for (let i = 0; i < this.enemyEntries.length; i++) {
      const entry = this.enemyEntries[i];
      animateEnemyRig(entry.rig, entry.sim, i, this.elapsed, dt);
    }
  }

  private stepAtmosphere(dt: number): void {
    // Advance Day & Night cycle (full cycle ~ 6 minutes)
    if (this.screenState === 'playing') {
      this.save.timeOfDay = (this.save.timeOfDay + dt / 360) % 1;
    }

    // Dynamic weather transitions
    if (this.save.currentRealm === 'forest' && this.screenState === 'playing') {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 35 + Math.random() * 35;
        const r = Math.random();
        this.weather = r < 0.5 ? 'clear' : r < 0.8 ? 'rain' : 'storm';
      }
      if (this.weather === 'storm') {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 8 + Math.random() * 10;
          this.lightningFlash = 1.0;
          this.audio.playThunder();
        }
      }
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
    }

    const realm = this.save.currentRealm;
    if (realm === 'cave') {
      this.scene.background = _skyCave;
      (this.scene.fog as THREE.FogExp2).color.copy(_skyCave);
      (this.scene.fog as THREE.FogExp2).density = 0.022;
      this.keyLight.intensity = 0.85;
      this.hemiLight.intensity = 0.55;
      return;
    }

    // Compute Sun Elevation from timeOfDay (0=midnight, 0.25=dawn, 0.5=noon, 0.75=dusk)
    const sunAngle = (this.save.timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle); // -1 .. +1
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.2) / 0.8, 0, 1);
    const sunsetFactor = Math.max(0, 1 - Math.abs(sunElev) * 3.5);

    if (realm === 'mountains') {
      _fogColor.copy(_skyNight).lerp(_skyMountain, dayFactor);
    } else if (realm === 'temple') {
      _fogColor.copy(_skyNight).lerp(_skyTemple, dayFactor);
    } else {
      _fogColor.copy(_skyNight).lerp(_skyDay, dayFactor).lerp(_skySunset, sunsetFactor * 0.55);
    }

    if (this.lightningFlash > 0) {
      _fogColor.lerp(new THREE.Color(0xdbeafe), this.lightningFlash * 0.65);
    }

    this.scene.background = _fogColor;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_fogColor);
    fog.density =
      realm === 'mountains'
        ? 0.017
        : this.weather === 'storm'
          ? 0.019
          : this.weather === 'rain'
            ? 0.015
            : 0.011;

    this.keyLight.intensity =
      (0.3 + dayFactor * 1.65) * (this.weather === 'storm' ? 0.65 : 1.0) +
      this.lightningFlash * 2.5;
    this.keyLight.color.setHex(sunsetFactor > 0.35 ? 0xffb37a : 0xfff3db);
    this.hemiLight.intensity = 0.38 + dayFactor * 0.48;
  }

  private stepGameplay(dt: number): void {
    this.save.stats.playTimeSeconds += dt;
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.playerInvulnTimer > 0) this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

    // Weapon & Torch visuals on explorer
    this.explorer.bladeMesh.visible = this.save.equippedWeapon === 'blade';
    this.explorer.staffMesh.visible = this.save.equippedWeapon === 'energy_staff';
    this.explorer.torchGroup.visible = this.save.torchActive;
    const isBlocking =
      (this.mouseRightDown || this.touchBlocking) && this.dodgeTimer <= 0 && !this.isSwimming;
    this.explorer.shieldMesh.visible = isBlocking;

    // Input Movement Vector relative to camera yaw
    let inX = this.touchMoveX;
    let inZ = this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;

    const inMag = Math.hypot(inX, inZ);
    const hasMove = inMag > 0.08;
    if (inMag > 1) {
      inX /= inMag;
      inZ /= inMag;
    }

    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprinting) &&
      hasMove &&
      !this.isCrouching &&
      !isBlocking &&
      this.save.stamina > 2;

    const sprintSpeed = this.save.survivalKitEquipped ? 10.6 : 9.8;
    const walkSpeed = this.isCrouching ? 3.5 : isBlocking ? 3.8 : 6.4;
    const moveSpeed = wantsSprint ? sprintSpeed : walkSpeed;

    // Survival & Stamina step
    this.save = stepSurvivalMeters(this.save, dt, wantsSprint);
    if (wantsSprint) {
      const drain = this.save.survivalKitEquipped ? 11 : 15;
      this.save.stamina = Math.max(0, this.save.stamina - drain * dt);
    } else if (this.dodgeTimer <= 0) {
      this.save.stamina = Math.min(this.save.maxStamina, this.save.stamina + 18 * dt);
    }

    const px = this.explorer.root.position.x;
    const pz = this.explorer.root.position.z;
    let py = this.explorer.root.position.y;

    let moveWorldX = 0;
    let moveWorldZ = 0;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      moveWorldX = this.dodgeDirX * 13.5;
      moveWorldZ = this.dodgeDirZ * 13.5;
      this.turnRate = THREE.MathUtils.damp(this.turnRate, 0, 12, dt);
    } else if (hasMove) {
      // Camera looks along (-sin(camYaw), -cos(camYaw)); right is (cos(camYaw), -sin(camYaw))
      // W gives inZ = -1 (forward), S gives inZ = +1 (backward), D gives inX = +1 (right)
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const fwdFactor = -inZ;
      moveWorldX = (-sinY * fwdFactor + cosY * inX) * moveSpeed;
      moveWorldZ = (-cosY * fwdFactor - sinY * inX) * moveSpeed;

      const targetYaw = Math.atan2(moveWorldX, moveWorldZ);
      let diff = targetYaw - this.explorer.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const stepYaw = diff * Math.min(1, dt * 14);
      this.explorer.root.rotation.y += stepYaw;
      this.turnRate = THREE.MathUtils.damp(this.turnRate, stepYaw / Math.max(dt, 0.005), 10, dt);
    } else {
      this.turnRate = THREE.MathUtils.damp(this.turnRate, 0, 12, dt);
    }

    const nextRawX = px + moveWorldX * dt;
    const nextRawZ = pz + moveWorldZ * dt;
    const resolved = resolveHorizontalCollisions(
      nextRawX,
      nextRawZ,
      0.48,
      this.world?.cylinders ?? [],
      this.world?.boxes ?? []
    );

    const nextGroundY = groundHeightAt(this.save.currentRealm, resolved.x, resolved.z);
    const heightDelta = nextGroundY - py;
    // Detect climbing steep terrain/steps
    this.isClimbing = hasMove && this.grounded && heightDelta > 0.08 && heightDelta < 0.75;

    this.save.stats.distanceTraveled += Math.hypot(resolved.x - px, resolved.z - pz);

    // Water & Swimming check
    const waterY = getWaterSurfaceY(this.save.currentRealm);
    const inWater = isWaterAt(this.save.currentRealm, resolved.x, resolved.z);
    this.isSwimming = inWater && nextGroundY < waterY - 0.35;

    // Coyote time & Jump physics
    if (this.grounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && (this.coyoteTimer > 0 || this.isSwimming) && this.save.stamina >= 8) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.vy = this.isSwimming ? 7.2 : 9.4;
      this.save.stamina = Math.max(0, this.save.stamina - 8);
      this.squashY = 1.18;
      this.audio.playJump();
    }

    if (this.isSwimming && py <= waterY - 0.65 && this.vy <= 0) {
      // Float / swim surface
      py = THREE.MathUtils.damp(py, waterY - 0.55, 10, dt);
      this.vy = 0;
      this.grounded = true;
    } else {
      this.vy -= 23.5 * dt; // Crisp gravity
      py += this.vy * dt;
      if (py <= nextGroundY) {
        if (!this.grounded && this.vy < -5) {
          this.squashY = 0.78;
          this.landTimer = 0.16;
          this.audio.playLand();
        }
        py = nextGroundY;
        this.vy = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    }

    this.explorer.root.position.set(resolved.x, py, resolved.z);

    // Explorer Articulated Animation (synced to distance traveled)
    const speedMag = Math.hypot(moveWorldX, moveWorldZ);
    this.walkDistance += speedMag * dt;
    this.footstepDistAccum += speedMag * dt;
    if (this.grounded && speedMag > 0.5 && this.footstepDistAccum > (wantsSprint ? 1.85 : 2.2)) {
      this.footstepDistAccum = 0;
      const surf = this.isSwimming
        ? 'water'
        : this.save.currentRealm === 'mountains'
          ? 'snow'
          : this.save.currentRealm === 'temple'
            ? 'stone'
            : 'grass';
      this.audio.playFootstep(surf);
    }

    this.squashY = THREE.MathUtils.damp(this.squashY, 1.0, 14, dt);
    animateExplorerRig(
      this.explorer,
      {
        elapsed: this.elapsed,
        walkDistance: this.walkDistance,
        speed: speedMag,
        isSprinting: wantsSprint,
        isGrounded: this.grounded,
        vy: this.vy,
        isCrouching: this.isCrouching,
        isSwimming: this.isSwimming,
        isClimbing: this.isClimbing,
        isBlocking,
        torchActive: this.save.torchActive,
        dodgeTimer: this.dodgeTimer,
        attackAnimTimer: this.attackAnimTimer,
        turnRate: this.turnRate,
        squashY: this.squashY,
        landTimer: this.landTimer,
      },
      dt
    );

    // Contact shadow elevation
    this.explorer.contactShadow.position.y = Math.max(0.02, nextGroundY - py + 0.02);

    // Step Enemies AI & Combat
    const allSims = this.enemyEntries.map((e) => e.sim);
    for (let i = this.enemyEntries.length - 1; i >= 0; i--) {
      const entry = this.enemyEntries[i];
      const e = entry.sim;
      const rig = entry.rig;

      const aiRes = stepEnemyAI(
        e,
        allSims,
        resolved.x,
        resolved.z,
        isBlocking,
        this.dodgeTimer > 0 || this.playerInvulnTimer > 0,
        dt,
        this.world?.cylinders ?? [],
        this.world?.boxes ?? []
      );

      if (aiRes.playerDamaged > 0) {
        if (isBlocking) {
          this.audio.playBlock();
          this.spawnParticles(resolved.x, py + 1.1, resolved.z, 10, 0x38bdf8);
        } else {
          this.audio.playPlayerHurt();
          this.trauma = Math.min(1, this.trauma + 0.45);
          this.hitstopTimer = 0.04;
          this.spawnParticles(resolved.x, py + 1.1, resolved.z, 12, 0xef4444);
        }
        this.save.health = Math.max(0, this.save.health - aiRes.playerDamaged);
        this.playerInvulnTimer = 0.45;
        this.targetEnemyId = e.id;
        this.targetEnemyTimer = 5.0;
      }

      // Visual sync & damped skeletal animation for EnemyRig
      rig.root.position.set(e.x, e.y, e.z);
      let yawDiff = e.yaw - rig.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      rig.root.rotation.y += yawDiff * Math.min(1, dt * 12);

      const shouldRemove = animateEnemyRig(rig, e, i, this.elapsed, dt);
      if (shouldRemove) {
        this.scene.remove(rig.root);
        disposeRigResources(rig.root);
        this.enemyEntries.splice(i, 1);
        continue;
      }
    }

    // Check Defeat
    if (this.save.health <= 0 && this.screenState === 'playing') {
      this.save.health = 0;
      this.outcome = 'defeat';
      this.audio.playDefeat();
      this.setScreenState('gameover');
      return;
    }

    // Ambient spatial audio (waterfall proximity)
    const wfDist =
      this.save.currentRealm === 'forest'
        ? Math.hypot(resolved.x, resolved.z + 32)
        : 50;
    this.audio.updateAmbient(dt, wfDist, true);
  }

  private stepCameraFollow(dt: number): void {
    const px = this.explorer.root.position.x;
    const py = this.explorer.root.position.y;
    const pz = this.explorer.root.position.z;

    _camAnchor.set(px, py + 1.55, pz);
    const dist = this.settings.cameraDistance;
    const horiz = Math.cos(this.camPitch) * dist;
    const vert = Math.sin(this.camPitch) * dist + 0.65;

    _camDesired.set(
      px + Math.sin(this.camYaw) * horiz,
      py + 1.55 + vert,
      pz + Math.cos(this.camYaw) * horiz
    );

    // Camera wall collision pull-in
    if (this.world && this.world.raycastMeshes.length > 0) {
      _camDir.subVectors(_camDesired, _camAnchor);
      const maxD = _camDir.length();
      if (maxD > 0.1) {
        _camDir.divideScalar(maxD);
        _raycaster.set(_camAnchor, _camDir);
        _raycaster.near = 0.2;
        _raycaster.far = maxD;
        const hits = _raycaster.intersectObjects(this.world.raycastMeshes, false);
        if (hits.length > 0 && hits[0].distance < maxD) {
          const safeD = Math.max(1.5, hits[0].distance - 0.35);
          _camDesired.copy(_camAnchor).addScaledVector(_camDir, safeD);
        }
      }
    }

    // Keep camera above terrain
    const camGround = groundHeightAt(this.save.currentRealm, _camDesired.x, _camDesired.z) + 0.65;
    if (_camDesired.y < camGround) _camDesired.y = camGround;

    const k = 1 - Math.exp(-12 * dt);
    this.camCurrentPos.lerp(_camDesired, k);
    this.camCurrentLook.lerp(_camAnchor, 1 - Math.exp(-16 * dt));

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    // Decaying trauma * trauma shake
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 0.22;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }
  }

  private stepParticlesAndBolts(dt: number): void {
    // Update Energy Bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);
      let remove = b.life <= 0;

      for (const entry of this.enemyEntries) {
        if (entry.sim.aiState === 'ko') continue;
        const d = Math.hypot(entry.sim.x - b.x, entry.sim.z - b.z);
        if (d < (entry.sim.isBoss ? 1.5 : 1.0)) {
          const spd = Math.hypot(b.vx, b.vz) || 1;
          this.handleEnemyHit(entry, 34, b.vx / spd, b.vz / spd);
          remove = true;
          break;
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }

    // Update Pooled Particles
    let anyChanged = false;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * ratio);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _color.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, _color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private pushHud(_force: boolean): void {
    const activeMission = MISSIONS[this.save.activeMissionIndex] ?? MISSIONS[MISSIONS.length - 1];
    const nearby = this.findNearestInteractable();
    const blips: MinimapBlip[] = [];

    for (const entry of this.enemyEntries) {
      if (entry.sim.aiState === 'ko') continue;
      blips.push({
        x: entry.sim.x,
        z: entry.sim.z,
        kind: entry.sim.isBoss ? 'boss' : 'enemy',
        label: entry.sim.name,
      });
    }
    for (const item of this.interactables) {
      if (item.collected && item.kind !== 'realm_portal') continue;
      blips.push({
        x: item.x,
        z: item.z,
        kind:
          item.kind === 'realm_portal'
            ? 'portal'
            : item.kind === 'treasure_chest'
              ? 'treasure'
              : 'interactable',
        label: item.label,
      });
    }

    const targetEntry = this.targetEnemyId
      ? this.enemyEntries.find((e) => e.sim.id === this.targetEnemyId && e.sim.aiState !== 'ko')
      : undefined;

    this.onHudUpdate({
      screenState: this.screenState,
      activeModal: this.activeModal,
      realm: this.save.currentRealm,
      unlockedRealms: [...this.save.unlockedRealms],
      health: Math.round(this.save.health),
      maxHealth: this.save.maxHealth,
      stamina: Math.round(this.save.stamina),
      maxStamina: this.save.maxStamina,
      hunger: Math.round(this.save.hunger),
      thirst: Math.round(this.save.thirst),
      equippedWeapon: this.save.equippedWeapon,
      energyUnlocked: this.isEnergyUnlocked(),
      torchActive: this.save.torchActive,
      isSwimming: this.isSwimming,
      isClimbing: this.isClimbing,
      isCrouching: this.isCrouching,
      isBlocking: this.mouseRightDown || this.touchBlocking,
      playerX: this.explorer.root.position.x,
      playerY: this.explorer.root.position.y,
      playerZ: this.explorer.root.position.z,
      playerYaw: this.explorer.root.rotation.y,
      timeOfDay: this.save.timeOfDay,
      weather: this.weather,
      activeMission,
      activeMissionProgress: this.save.missionProgress[activeMission.id] ?? 0,
      completedMissions: [...this.save.completedMissions],
      inventory: this.save.inventory.map((s) => ({ ...s })),
      nearbyPrompt: nearby
        ? {
            id: nearby.id,
            label: nearby.label,
            actionText:
              nearby.kind === 'realm_portal'
                ? 'Travel'
                : nearby.kind === 'water_source'
                  ? 'Collect Water'
                  : 'Interact',
          }
        : null,
      lockedNotice: this.lockedNotice,
      bannerNotification: this.bannerNotification,
      targetEnemy: targetEntry
        ? {
            name: targetEntry.sim.name,
            hp: Math.ceil(targetEntry.sim.hp),
            maxHp: targetEntry.sim.maxHp,
            isBoss: targetEntry.sim.isBoss,
          }
        : null,
      minimapBlips: blips,
      stats: { ...this.save.stats },
      outcome: this.outcome,
      puzzleNodesLit: [...this.save.puzzleNodesLit],
      puzzleSolved: this.save.puzzleSolved,
      gameCompleted: this.save.gameCompleted,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('wheel', this.handleWheel);

    this.world?.dispose();
    disposeRigResources(this.explorer.root);
    this.enemyEntries.forEach((e) => disposeRigResources(e.rig.root));
    this.textures.dispose();
    this.charTextures.dispose();
    this.audio.dispose();
    this.boltGeo.dispose();
    this.boltMat.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
