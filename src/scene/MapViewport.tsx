import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MAP_HALF,
  SHOP_POS,
  getPlayerSpawnPoint,
  groundHeightAt,
  hasShopOnMap,
  resolveWorldObstacles,
} from '../shared/mapConstants';
import {
  type DeviceMode,
  type KnifeSkinId,
  MAX_PLAYER_ARMOR,
  MAX_PLAYER_HEALTH,
  MP_MODES,
  SUPPLIES,
  type GameMode,
  type MapId,
  type MpMode,
  type OutfitId,
  type RemotePlayerSnapshot,
  type ServerTraderSnapshot,
  type SkinId,
  type SupplyId,
  type TeamId,
  type WeaponId,
} from '../shared/mpProtocol';
import { createAmmoCrateSystem } from './ammoCrate';
import { createEnvironmentProps } from './environmentProps';
import { createGrenadeSystem } from './grenadeSystem';
import { createMinecraftMap } from './minecraftMap';
import { createMirageMap } from './mirageMap';
import { MultiplayerClient } from './multiplayerClient';
import { createRemotePlayersSystem } from './remotePlayers';
import { createSchoolMap } from './schoolMap';
import { createShop } from './shop';
import { soundEffects } from './soundEffects';
import { createTerrain } from './terrain';
import { createTraderSystem } from './traderSystem';
import { createWeaponEffects } from './weaponEffects';
import { createWeaponArsenal } from './weaponModels';
import { WEAPONS } from './weaponsData';
import { createZombieSystem } from './zombieSystem';

export type ViewMode = 'fps' | 'orbit';
export type CameraPreset = 'overview' | 'shop' | 'hills' | 'top';
export type LightingMode = 'day' | 'sunset';

export interface PlayerHudState {
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  burning: boolean;
  weaponId: WeaponId;
  weaponName: string;
  ammo: number;
  magSize: number;
  reserveAmmo: number;
  maxReserveAmmo: number;
  grenades: number;
  maxGrenades: number;
  reloading: boolean;
  nearAmmoCrate: boolean;
  traderPresent: boolean;
  nearTrader: boolean;
  traderTimeLeft: number;
}

export interface MultiplayerActionBridge {
  buyWeapon: (weaponId: WeaponId) => void;
  buySupply: (supplyId: SupplyId) => void;
  equipWeapon: (weaponId: WeaponId) => void;
  buySkin: (skinId: SkinId) => void;
  equipSkin: (skinId: SkinId) => void;
  buyOutfit: (outfitId: OutfitId) => void;
  equipOutfit: (outfitId: OutfitId) => void;
  buyKnifeSkin: (knifeSkinId: KnifeSkinId) => void;
  equipKnifeSkin: (knifeSkinId: KnifeSkinId) => void;
  switchRoom: (roomId: string, playerName: string, nextMpMode?: MpMode) => void;
}

export interface SoloActionBridge {
  applySupply: (supplyId: SupplyId) => boolean;
}

interface MapViewportProps {
  gameMode: GameMode;
  mpMode: MpMode;
  mapId: MapId;
  deviceMode: DeviceMode;
  viewMode: ViewMode;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  respawnTrigger: number;
  lightingMode: LightingMode;
  showGrid: boolean;
  muted: boolean;
  equippedWeapon: WeaponId;
  equippedPrimaryWeapon: WeaponId | null;
  unlockedWeapons: WeaponId[];
  equippedSkin: SkinId;
  equippedOutfit: OutfitId;
  equippedKnifeSkin: KnifeSkinId;
  sensitivity: number;
  paused: boolean;
  coins: number;
  roomId: string;
  playerName: string;
  onHudChange: (hud: PlayerHudState) => void;
  onShopSelect: (selected: boolean) => void;
  onPresetSync?: (preset: CameraPreset) => void;
  onZombieKilled: (count?: number) => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onSelectSlot: (slot: 1 | 2 | 3) => void;
  onOpenTrader: () => void;
  onMpStatusChange: (status: 'connecting' | 'connected' | 'reconnecting') => void;
  onMpPlayersChange: (players: RemotePlayerSnapshot[], localPlayerId: string | null) => void;
  onEconomySync: (sync: {
    coins: number;
    kills: number;
    unlockedWeapons: WeaponId[];
    equippedWeapon: WeaponId;
    unlockedSkins: SkinId[];
    equippedSkin: SkinId;
    unlockedOutfits: OutfitId[];
    equippedOutfit: OutfitId;
    unlockedKnifeSkins: KnifeSkinId[];
    equippedKnifeSkin: KnifeSkinId;
  }) => void;
  onMpBridgeReady?: (bridge: MultiplayerActionBridge | null) => void;
  onSoloBridgeReady?: (bridge: SoloActionBridge | null) => void;
}

function getCameraPresets(
  mapId: MapId,
): Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> {
  return {
    overview: { pos: [21, 16.5, 22], target: [0.5, 0.8, 0] },
    shop:
      mapId === 'mirage'
        ? { pos: [8.5, 8.2, 8.5], target: [0.2, 0.8, -2.5] }
        : mapId === 'minecraft'
          ? { pos: [4.5, 7.5, 2.5], target: [-4.0, 1.8, -8.0] }
          : mapId === 'school'
            ? { pos: [-3.5, 11.5, 1.5], target: [-3.5, 1.0, -9.5] }
            : {
                pos: [SHOP_POS.x + 6.2, 4.4, SHOP_POS.z + 7.4],
                target: [SHOP_POS.x, groundHeightAt(SHOP_POS.x, SHOP_POS.z) + 1.5, SHOP_POS.z],
              },
    hills:
      mapId === 'mirage'
        ? { pos: [-19, 12, 6], target: [-9.5, 1.5, -8.5] }
        : mapId === 'minecraft'
          ? { pos: [19, 12, 8], target: [8.0, 1.8, -5.0] }
          : mapId === 'school'
            ? { pos: [17, 13.5, 11], target: [1.5, 1.2, 2.0] }
            : { pos: [-22, 13, 18], target: [-4.5, 2.2, -3.5] },
    top: { pos: [0.5, 36, 0.1], target: [0.5, 0.5, 0] },
  };
}

const EYE_HEIGHT = 1.68;
const WALK_SPEED = 5.4;
const SPRINT_SPEED = 8.4;
const GRAVITY = 18.0;
const JUMP_VELOCITY = 6.2;
const MAX_GRENADES = 3;
const MAX_HEALTH = MAX_PLAYER_HEALTH;

function detectSoftwareGl(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

// Reusable module-scope math helpers (zero GC inside tick)
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _mouse = new THREE.Vector2();
const _centerNdc = new THREE.Vector2(0, 0);
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _hitTarget = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _throwOrigin = new THREE.Vector3();
const _throwDir = new THREE.Vector3();
const _remoteOrigin = new THREE.Vector3();
const _remoteTarget = new THREE.Vector3();
const _fpsEuler = new THREE.Euler(0, 0, 0, 'YXZ');

export function MapViewport({
  gameMode,
  mpMode,
  mapId,
  deviceMode,
  viewMode,
  cameraPreset,
  cameraTrigger,
  respawnTrigger,
  lightingMode,
  showGrid,
  muted,
  equippedWeapon,
  equippedPrimaryWeapon,
  unlockedWeapons,
  equippedSkin,
  equippedOutfit,
  equippedKnifeSkin,
  sensitivity,
  paused,
  coins,
  roomId,
  playerName,
  onHudChange,
  onShopSelect,
  onPresetSync,
  onZombieKilled,
  onSelectWeapon,
  onSelectSlot,
  onOpenTrader,
  onMpStatusChange,
  onMpPlayersChange,
  onEconomySync,
  onMpBridgeReady,
  onSoloBridgeReady,
}: MapViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const crosshairRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [fpsEngaged, setFpsEngaged] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [awpScoped, setAwpScoped] = useState(false);
  const [resupplyNotice, setResupplyNotice] = useState(false);
  const [respawnNotice, setRespawnNotice] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [playerCount, setPlayerCount] = useState(1);
  const [localTeam, setLocalTeam] = useState<TeamId>('none');
  const [roomFullNotice, setRoomFullNotice] = useState<string | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef({ x: 0, y: 0 });

  const [hud, setHud] = useState<PlayerHudState>({
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    armor: 0,
    maxArmor: MAX_PLAYER_ARMOR,
    burning: false,
    weaponId: equippedWeapon,
    weaponName: WEAPONS[equippedWeapon].name,
    ammo: WEAPONS[equippedWeapon].magSize,
    magSize: WEAPONS[equippedWeapon].magSize,
    reserveAmmo: WEAPONS[equippedWeapon].maxReserve,
    maxReserveAmmo: WEAPONS[equippedWeapon].maxReserve,
    grenades: MAX_GRENADES,
    maxGrenades: MAX_GRENADES,
    reloading: false,
    nearAmmoCrate: false,
    traderPresent: false,
    nearTrader: false,
    traderTimeLeft: 0,
  });

  const deviceModeRef = useRef(deviceMode);
  const viewModeRef = useRef(viewMode);
  const lightingModeRef = useRef(lightingMode);
  const showGridRef = useRef(showGrid);
  const fpsEngagedRef = useRef(fpsEngaged);
  const equippedWeaponRef = useRef(equippedWeapon);
  const unlockedWeaponsRef = useRef(unlockedWeapons);
  const equippedSkinRef = useRef(equippedSkin);
  const equippedOutfitRef = useRef(equippedOutfit);
  const equippedKnifeSkinRef = useRef(equippedKnifeSkin);
  const sensitivityRef = useRef(sensitivity);
  const pausedRef = useRef(paused);
  const roomIdRef = useRef(roomId);
  const playerNameRef = useRef(playerName);

  const onHudChangeRef = useRef(onHudChange);
  const onShopSelectRef = useRef(onShopSelect);
  const onPresetSyncRef = useRef(onPresetSync);
  const onZombieKilledRef = useRef(onZombieKilled);
  const onSelectWeaponRef = useRef(onSelectWeapon);
  const onSelectSlotRef = useRef(onSelectSlot);
  const onOpenTraderRef = useRef(onOpenTrader);
  const onMpStatusChangeRef = useRef(onMpStatusChange);
  const onMpPlayersChangeRef = useRef(onMpPlayersChange);
  const onEconomySyncRef = useRef(onEconomySync);
  const onMpBridgeReadyRef = useRef(onMpBridgeReady);
  const onSoloBridgeReadyRef = useRef(onSoloBridgeReady);

  deviceModeRef.current = deviceMode;
  viewModeRef.current = viewMode;
  lightingModeRef.current = lightingMode;
  showGridRef.current = showGrid;
  fpsEngagedRef.current = fpsEngaged;
  equippedWeaponRef.current = equippedWeapon;
  unlockedWeaponsRef.current = unlockedWeapons;
  equippedSkinRef.current = equippedSkin;
  equippedOutfitRef.current = equippedOutfit;
  equippedKnifeSkinRef.current = equippedKnifeSkin;
  sensitivityRef.current = sensitivity;
  pausedRef.current = paused;
  roomIdRef.current = roomId;
  playerNameRef.current = playerName;

  onHudChangeRef.current = onHudChange;
  onShopSelectRef.current = onShopSelect;
  onPresetSyncRef.current = onPresetSync;
  onZombieKilledRef.current = onZombieKilled;
  onSelectWeaponRef.current = onSelectWeapon;
  onSelectSlotRef.current = onSelectSlot;
  onOpenTraderRef.current = onOpenTrader;
  onMpStatusChangeRef.current = onMpStatusChange;
  onMpPlayersChangeRef.current = onMpPlayersChange;
  onEconomySyncRef.current = onEconomySync;
  onMpBridgeReadyRef.current = onMpBridgeReady;
  onSoloBridgeReadyRef.current = onSoloBridgeReady;

  useEffect(() => {
    soundEffects.muted = muted;
  }, [muted]);

  const sceneBridgeRef = useRef<{
    applyLighting: (mode: LightingMode) => void;
    applyGrid: (visible: boolean) => void;
    applyViewMode: (mode: ViewMode) => void;
    applyDeviceMode: (mode: DeviceMode) => void;
    applyWeapon: (weaponId: WeaponId) => void;
    applySkin: (skinId: SkinId) => void;
    applyOutfit: (outfitId: OutfitId) => void;
    applyKnifeSkin: (knifeSkinId: KnifeSkinId) => void;
    applyPaused: (isPaused: boolean) => void;
    transitionTo: (preset: CameraPreset) => void;
    respawnPlayer: () => void;
    engageFps: () => void;
    setTouchFiring: (firing: boolean) => void;
    triggerJump: () => void;
    triggerReload: () => void;
    triggerGrenade: () => void;
    triggerResupply: () => void;
    triggerTrader: () => void;
    toggleAwpScope: () => void;
  } | null>(null);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 600;
    const height = mount.clientHeight || 600;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.tabIndex = 0;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const daySkyColor = new THREE.Color(
      mapId === 'mirage'
        ? '#ede1cd'
        : mapId === 'minecraft'
          ? '#8fd0ff'
          : mapId === 'school'
            ? '#7dd3fc'
            : '#dce8f2',
    );
    const sunsetSkyColor = new THREE.Color(
      mapId === 'mirage'
        ? '#322436'
        : mapId === 'minecraft'
          ? '#2c2240'
          : mapId === 'school'
            ? '#26243d'
            : '#272b3f',
    );
    scene.background = daySkyColor.clone();
    scene.fog = new THREE.FogExp2(
      daySkyColor.getHex(),
      mapId === 'mirage'
        ? 0.0095
        : mapId === 'minecraft'
          ? 0.0075
          : mapId === 'school'
            ? 0.008
            : 0.0115,
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.05, 200);
    scene.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 7;
    controls.maxDistance = 48;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.enablePan = true;
    controls.panSpeed = 0.85;

    const hemiLight = new THREE.HemisphereLight('#b9dcff', '#526045', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.1);
    keyLight.position.set(18, 26, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 75;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9ec5ff', 0.55);
    rimLight.position.set(-16, 12, -18);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const hasShop = hasShopOnMap(mapId);
    const cameraPresets = getCameraPresets(mapId);
    const terrain = mapId === 'hills' ? createTerrain() : null;
    const props = mapId === 'hills' ? createEnvironmentProps() : null;
    const mirage = mapId === 'mirage' ? createMirageMap(maxAnisotropy) : null;
    const minecraft = mapId === 'minecraft' ? createMinecraftMap(maxAnisotropy) : null;
    const school = mapId === 'school' ? createSchoolMap(maxAnisotropy) : null;
    const mapGridOverlay = terrain
      ? terrain.gridOverlay
      : mirage
        ? mirage.gridOverlay
        : minecraft
          ? minecraft.gridOverlay
          : school!.gridOverlay;
    const mapShootTargets = terrain
      ? [terrain.terrainMesh]
      : mirage
        ? mirage.raycastTargets
        : minecraft
          ? minecraft.raycastTargets
          : school!.raycastTargets;

    const zombiesEnabled = gameMode === 'solo' || mpMode === 'zombies';
    const shop = hasShop ? createShop(isSoftwareGl, maxAnisotropy) : null;
    const ammoCrateSystem = createAmmoCrateSystem(mapId, maxAnisotropy);
    const traderSystem = createTraderSystem(mapId);
    const weaponArsenal = createWeaponArsenal();
    const weaponEffects = createWeaponEffects();
    const grenadeSystem = createGrenadeSystem(mapId);
    const zombieSystem = zombiesEnabled ? createZombieSystem(mapId) : null;
    const remotePlayers =
      gameMode === 'multiplayer' ? createRemotePlayersSystem() : null;

    if (terrain) scene.add(terrain.group);
    if (props) scene.add(props.group);
    if (mirage) scene.add(mirage.group);
    if (minecraft) scene.add(minecraft.group);
    if (school) scene.add(school.group);
    if (shop) scene.add(shop.group);
    scene.add(ammoCrateSystem.group);
    scene.add(traderSystem.group);
    scene.add(weaponEffects.group);
    scene.add(grenadeSystem.group);
    if (zombieSystem) scene.add(zombieSystem.group);
    if (remotePlayers) scene.add(remotePlayers.group);
    camera.add(weaponArsenal.root);

    weaponArsenal.setActiveWeapon(equippedWeaponRef.current);
    weaponArsenal.applySkin(equippedSkinRef.current);
    weaponArsenal.applyOutfit(equippedOutfitRef.current);
    weaponArsenal.applyKnifeSkin(equippedKnifeSkinRef.current);

    const shootTargets: THREE.Object3D[] = [
      ...mapShootTargets,
      ...(shop ? [shop.hitProxy] : []),
      ...ammoCrateSystem.raycastTargets,
      ...(zombieSystem ? zombieSystem.raycastTargets : []),
    ];

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Per-weapon magazine and reserve ammo cache
    const ammoByWeapon: Record<WeaponId, { ammo: number; reserve: number }> = {
      knife: { ammo: 0, reserve: 0 },
      pistol: { ammo: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.maxReserve },
      m4a4: { ammo: WEAPONS.m4a4.magSize, reserve: WEAPONS.m4a4.maxReserve },
      akm47: { ammo: WEAPONS.akm47.magSize, reserve: WEAPONS.akm47.maxReserve },
      awp: { ammo: WEAPONS.awp.magSize, reserve: WEAPONS.awp.maxReserve },
      negev: { ammo: WEAPONS.negev.magSize, reserve: WEAPONS.negev.maxReserve },
      flamethrower: {
        ammo: WEAPONS.flamethrower.magSize,
        reserve: WEAPONS.flamethrower.maxReserve,
      },
    };

    // Player FPS State
    const initialSpawn = getPlayerSpawnPoint(mapId);
    const playerPos = new THREE.Vector3(
      initialSpawn.x,
      groundHeightAt(initialSpawn.x, initialSpawn.z, mapId) + EYE_HEIGHT,
      initialSpawn.z,
    );
    const playerVel = new THREE.Vector3(0, 0, 0);
    let yaw = initialSpawn.yaw;
    let pitch = -0.04;
    let onGround = true;

    let activeWeapon: WeaponId = equippedWeaponRef.current;
    let health = MAX_HEALTH;
    let armor = 0;
    let burning = false;
    let isAwpScoped = false;
    let ammo = ammoByWeapon[activeWeapon].ammo;
    let reserveAmmo = ammoByWeapon[activeWeapon].reserve;
    let grenades = MAX_GRENADES;
    let isReloading = false;
    let reloadTimer = 0;
    let fireCooldown = 0;
    let grenadeCooldown = 0;
    let crosshairSpread = 0;
    let cameraShake = 0;
    let nearAmmoCrate = false;
    let activeNearCrateId: number | null = null;
    let traderPresent = false;
    let nearTrader = false;
    let traderTimeLeft = 0;

    let isFiringHeld = false;
    let isRightDragLooking = false;
    let rightDownPos = { x: 0, y: 0 };
    let pointerLockSupported = true;
    let lastFallbackCursor: { x: number; y: number } | null = null;
    let resupplyTimeoutId = 0;
    let respawnTimeoutId = 0;
    let damageTimeoutId = 0;

    let serverTraderState: ServerTraderSnapshot | null = null;
    let lastPlayerRosterSig = '';
    let netSyncAccum = 0;
    let localTeamVal: TeamId = 'none';
    setLocalTeam('none');
    setRoomFullNotice(null);
    setAwpScoped(false);

    const keys: Record<string, boolean> = {};

    const syncHud = () => {
      const spec = WEAPONS[activeWeapon];
      const next: PlayerHudState = {
        health,
        maxHealth: MAX_HEALTH,
        armor,
        maxArmor: MAX_PLAYER_ARMOR,
        burning,
        weaponId: activeWeapon,
        weaponName: spec.name,
        ammo,
        magSize: spec.magSize,
        reserveAmmo,
        maxReserveAmmo: spec.maxReserve,
        grenades,
        maxGrenades: MAX_GRENADES,
        reloading: isReloading,
        nearAmmoCrate,
        traderPresent,
        nearTrader,
        traderTimeLeft,
      };
      setHud(next);
      onHudChangeRef.current(next);
    };

    const setScoped = (next: boolean) => {
      const allowed =
        next &&
        activeWeapon === 'awp' &&
        viewModeRef.current === 'fps' &&
        !pausedRef.current &&
        !isReloading;
      if (isAwpScoped === allowed) return;
      isAwpScoped = allowed;
      setAwpScoped(allowed);
      if (viewModeRef.current === 'fps') {
        camera.fov = allowed ? 24 : 62;
        camera.updateProjectionMatrix();
        weaponArsenal.root.visible = !allowed;
      }
    };

    const refillAllAmmo = () => {
      (Object.keys(ammoByWeapon) as WeaponId[]).forEach((wId) => {
        ammoByWeapon[wId].ammo = WEAPONS[wId].magSize;
        ammoByWeapon[wId].reserve = WEAPONS[wId].maxReserve;
      });
      ammo = ammoByWeapon[activeWeapon].ammo;
      reserveAmmo = ammoByWeapon[activeWeapon].reserve;
    };

    const startReload = () => {
      const spec = WEAPONS[activeWeapon];
      if (spec.isMelee) {
        soundEffects.unlock();
        weaponArsenal.triggerKnifeSpin();
        soundEffects.playKnifeSpin();
        return;
      }
      if (isReloading || ammo === spec.magSize || reserveAmmo <= 0) return;
      setScoped(false);
      isReloading = true;
      reloadTimer = 0;
      soundEffects.playReload();
      syncHud();
    };

    const spawnPlayerAt = (
      sx: number,
      sy: number,
      sz: number,
      nextYaw?: number,
      resetSupplies = true,
      showNotice = false,
    ) => {
      playerPos.set(sx, sy, sz);
      playerVel.set(0, 0, 0);
      if (typeof nextYaw === 'number') {
        yaw = nextYaw;
      }
      pitch = -0.04;
      onGround = true;
      if (resetSupplies) {
        health = MAX_HEALTH;
        armor = 0;
        burning = false;
        setScoped(false);
        refillAllAmmo();
        grenades = MAX_GRENADES;
        isReloading = false;
        reloadTimer = 0;
      }
      if (showNotice) {
        zombieSystem?.pushAwayFromShop();
        setRespawnNotice(true);
        clearTimeout(respawnTimeoutId);
        respawnTimeoutId = window.setTimeout(() => setRespawnNotice(false), 2400);
      }
      if (viewModeRef.current === 'fps') {
        camera.position.copy(playerPos);
        _fpsEuler.set(pitch, yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_fpsEuler);
      }
      syncHud();
    };

    const spawnPlayer = (resetSupplies = true, nearShop = false) => {
      const sp = getPlayerSpawnPoint(mapId);
      spawnPlayerAt(
        sp.x,
        groundHeightAt(sp.x, sp.z, mapId) + EYE_HEIGHT,
        sp.z,
        sp.yaw,
        resetSupplies,
        nearShop,
      );
    };

    const applyDamageFlash = () => {
      setDamageFlash(true);
      clearTimeout(damageTimeoutId);
      damageTimeoutId = window.setTimeout(() => setDamageFlash(false), 260);
    };

    const applyLocalDamage = (dmg: number) => {
      if (dmg <= 0) return;
      const absorbed = Math.min(armor, dmg);
      armor = Math.max(0, armor - absorbed);
      const remaining = dmg - absorbed;
      health = Math.max(0, health - remaining);
      applyDamageFlash();
      if (health <= 0) {
        spawnPlayer(true, true);
      } else {
        syncHud();
      }
    };

    const applySoloSupply = (supplyId: SupplyId): boolean => {
      const spec = SUPPLIES[supplyId];
      if (!spec) return false;
      if (supplyId === 'helmet' || supplyId === 'vest') {
        if (armor >= MAX_PLAYER_ARMOR) return false;
        armor = Math.min(MAX_PLAYER_ARMOR, armor + spec.amount);
        soundEffects.playHeal();
        syncHud();
        return true;
      }
      if (supplyId === 'medkit') {
        if (health >= MAX_HEALTH) return false;
        health = Math.min(MAX_HEALTH, health + spec.amount);
        soundEffects.playHeal();
        syncHud();
        return true;
      }
      return false;
    };

    onSoloBridgeReadyRef.current?.({
      applySupply: applySoloSupply,
    });

    const publishRosterIfChanged = (players: RemotePlayerSnapshot[], localId: string | null) => {
      setPlayerCount(Math.max(1, players.length));
      const sig = players
        .map((p) => `${p.id}:${p.name}:${p.team}:${p.hp}:${p.armor}:${p.kills}`)
        .join('|');
      if (sig !== lastPlayerRosterSig) {
        lastPlayerRosterSig = sig;
        onMpPlayersChangeRef.current(players, localId);
      }
    };

    let mpClient: MultiplayerClient | null = null;
    if (gameMode === 'multiplayer' && remotePlayers) {
      mpClient = new MultiplayerClient(
        roomIdRef.current,
        playerNameRef.current,
        mapId,
        mpMode,
        {
          onStatusChange: (status) => {
            onMpStatusChangeRef.current(status);
          },
          onWelcome: (msg) => {
            setRoomFullNotice(null);
            localTeamVal = msg.team;
            setLocalTeam(msg.team);
            serverTraderState = msg.trader;
            remotePlayers.syncPlayers(msg.players, msg.playerId);
            zombieSystem?.applyServerSnapshot(msg.zombies);
            ammoCrateSystem.applyServerCrates(msg.crates);
            publishRosterIfChanged(msg.players, msg.playerId);
            const selfSnap = msg.players.find((p) => p.id === msg.playerId);
            if (selfSnap) {
              spawnPlayerAt(selfSnap.x, selfSnap.y, selfSnap.z, selfSnap.yaw, true, false);
            }
            health = msg.hp;
            armor = msg.armor;
            syncHud();
            onEconomySyncRef.current({
              coins: msg.coins,
              kills: msg.kills,
              unlockedWeapons: msg.unlockedWeapons,
              equippedWeapon: msg.equippedWeapon,
              unlockedSkins: msg.unlockedSkins,
              equippedSkin: msg.equippedSkin,
              unlockedOutfits: msg.unlockedOutfits,
              equippedOutfit: msg.equippedOutfit,
              unlockedKnifeSkins: msg.unlockedKnifeSkins,
              equippedKnifeSkin: msg.equippedKnifeSkin,
            });
          },
          onRoomFull: (message) => {
            setRoomFullNotice(message);
          },
          onWorldState: (players, zombies, trader, crates) => {
            serverTraderState = trader;
            remotePlayers.syncPlayers(players, mpClient?.playerId ?? null);
            zombieSystem?.applyServerSnapshot(zombies);
            ammoCrateSystem.applyServerCrates(crates);
            publishRosterIfChanged(players, mpClient?.playerId ?? null);
            const selfSnap = players.find((p) => p.id === mpClient?.playerId);
            if (selfSnap && Boolean(selfSnap.burning) !== burning) {
              burning = Boolean(selfSnap.burning);
              syncHud();
            }
          },
          onFxShot: (msg) => {
            _remoteOrigin.set(msg.ox, msg.oy, msg.oz);
            _remoteTarget.set(msg.tx, msg.ty, msg.tz);
            if (msg.weaponId === 'flamethrower') {
              weaponEffects.spawnFlameJet(_remoteOrigin, _remoteTarget);
              soundEffects.playFlamethrower();
            } else {
              weaponEffects.spawnShot(
                _remoteOrigin,
                _remoteTarget,
                msg.hitWorld,
                msg.hitFlesh,
                msg.weaponId === 'awp',
              );
            }
          },
          onFxGrenade: (msg) => {
            _remoteOrigin.set(msg.ox, msg.oy, msg.oz);
            _remoteTarget.set(msg.dx, msg.dy, msg.dz);
            grenadeSystem.throwGrenade(_remoteOrigin, _remoteTarget);
            soundEffects.playGrenadeThrow();
          },
          onPlayerDamaged: (msg) => {
            if (msg.playerId === mpClient?.playerId) {
              soundEffects.playZombieAttack();
              cameraShake = Math.max(cameraShake, 0.14);
              applyDamageFlash();
              if (msg.respawned) {
                spawnPlayerAt(msg.x, msg.y, msg.z, msg.yaw, true, true);
              } else {
                health = msg.hp;
                armor = msg.armor;
                syncHud();
              }
            }
          },
          onEconomySync: (msg) => {
            if (msg.hp > health || msg.armor > armor) {
              soundEffects.playHeal();
            }
            health = msg.hp;
            armor = msg.armor;
            syncHud();
            onEconomySyncRef.current({
              coins: msg.coins,
              kills: msg.kills,
              unlockedWeapons: msg.unlockedWeapons,
              equippedWeapon: msg.equippedWeapon,
              unlockedSkins: msg.unlockedSkins,
              equippedSkin: msg.equippedSkin,
              unlockedOutfits: msg.unlockedOutfits,
              equippedOutfit: msg.equippedOutfit,
              unlockedKnifeSkins: msg.unlockedKnifeSkins,
              equippedKnifeSkin: msg.equippedKnifeSkin,
            });
          },
          onZombieKilled: () => {
            soundEffects.playZombieDeath();
          },
          onPlayerKilled: (msg) => {
            if (msg.killerId === mpClient?.playerId) {
              soundEffects.playZombieDeath();
            }
          },
        },
      );

      onMpBridgeReadyRef.current?.({
        buyWeapon: (weaponId) => mpClient?.send({ type: 'buy_weapon', weaponId }, true),
        buySupply: (supplyId) => mpClient?.send({ type: 'buy_supply', supplyId }, true),
        equipWeapon: (weaponId) => mpClient?.send({ type: 'equip_weapon', weaponId }, true),
        buySkin: (skinId) => mpClient?.send({ type: 'buy_skin', skinId }, true),
        equipSkin: (skinId) => mpClient?.send({ type: 'equip_skin', skinId }, true),
        buyOutfit: (outfitId) => mpClient?.send({ type: 'buy_outfit', outfitId }, true),
        equipOutfit: (outfitId) => mpClient?.send({ type: 'equip_outfit', outfitId }, true),
        buyKnifeSkin: (knifeSkinId) =>
          mpClient?.send({ type: 'buy_knife_skin', knifeSkinId }, true),
        equipKnifeSkin: (knifeSkinId) =>
          mpClient?.send({ type: 'equip_knife_skin', knifeSkinId }, true),
        switchRoom: (nextRoom, nextName, nextMpMode) => {
          lastPlayerRosterSig = '';
          mpClient?.switchRoom(nextRoom, nextName, mapId, nextMpMode ?? mpMode);
        },
      });
    } else {
      onMpBridgeReadyRef.current?.(null);
    }

    const tryResupplyFromCrate = () => {
      if (activeNearCrateId === null) return;
      const usedId = activeNearCrateId;
      refillAllAmmo();
      grenades = MAX_GRENADES;
      isReloading = false;
      reloadTimer = 0;
      soundEffects.playResupply();
      if (mpClient?.connected) {
        mpClient.send({ type: 'use_crate', crateId: usedId });
      } else {
        ammoCrateSystem.consumeCrate(usedId);
      }
      syncHud();

      setResupplyNotice(true);
      clearTimeout(resupplyTimeoutId);
      resupplyTimeoutId = window.setTimeout(() => setResupplyNotice(false), 1800);
    };

    const tryThrowGrenade = () => {
      if (grenades <= 0 || grenadeCooldown > 0) return;
      _fpsEuler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_fpsEuler);
      camera.position.copy(playerPos);
      camera.updateMatrixWorld(true);

      _throwDir.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      _right.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
      _throwOrigin
        .copy(playerPos)
        .addScaledVector(_throwDir, 0.55)
        .addScaledVector(_right, 0.22);
      _throwOrigin.y -= 0.14;

      if (grenadeSystem.throwGrenade(_throwOrigin, _throwDir)) {
        grenades -= 1;
        grenadeCooldown = 0.45;
        soundEffects.playGrenadeThrow();
        if (mpClient?.connected) {
          mpClient.send({
            type: 'throw_grenade',
            ox: _throwOrigin.x,
            oy: _throwOrigin.y,
            oz: _throwOrigin.z,
            dx: _throwDir.x,
            dy: _throwDir.y,
            dz: _throwDir.z,
          });
        }
        syncHud();
      }
    };

    const fireActiveWeapon = () => {
      if (pausedRef.current || isReloading) return;
      const spec = WEAPONS[activeWeapon];
      const isMelee = Boolean(spec.isMelee);

      if (!isMelee && ammo <= 0) {
        if (reserveAmmo > 0) startReload();
        return;
      }

      const wasScoped = isAwpScoped;
      if (activeWeapon === 'awp' && wasScoped) {
        setScoped(false);
      }

      if (!isMelee) {
        ammo -= 1;
        ammoByWeapon[activeWeapon].ammo = ammo;
      }
      fireCooldown = spec.fireInterval;
      crosshairSpread = Math.min(
        crosshairSpread + (activeWeapon === 'awp' ? 12 : isMelee ? 5 : 7),
        16,
      );

      pitch = THREE.MathUtils.clamp(pitch + spec.recoilPitch, -1.35, 1.35);
      yaw += (Math.random() - 0.5) * (activeWeapon === 'awp' ? 0.004 : isMelee ? 0.002 : 0.008);

      weaponArsenal.triggerShot();
      if (isMelee) {
        soundEffects.playKnifeSlash();
      } else if (activeWeapon === 'awp') {
        soundEffects.playSniperShot();
      } else if (activeWeapon === 'flamethrower') {
        soundEffects.playFlamethrower();
      } else {
        soundEffects.playGunshot();
      }

      _fpsEuler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_fpsEuler);
      camera.position.copy(playerPos);
      camera.updateMatrixWorld(true);

      if (wasScoped) {
        _muzzleWorld.copy(playerPos);
        _muzzleWorld.y -= 0.12;
      } else {
        weaponArsenal.getMuzzleWorldPosition(_muzzleWorld);
      }

      const maxRange = spec.maxRange ?? 75;
      raycaster.setFromCamera(_centerNdc, camera);
      const activeShootTargets =
        remotePlayers && mpMode !== 'zombies'
          ? [...shootTargets, ...remotePlayers.raycastTargets]
          : shootTargets;
      const hits = raycaster.intersectObjects(activeShootTargets, true);
      let hitWorld = false;
      let hitFlesh = false;
      const minDist = isMelee ? 0.1 : 0.4;

      if (hits.length > 0 && hits[0].distance > minDist && hits[0].distance <= maxRange) {
        const hitObj = hits[0].object;
        _hitTarget.copy(hits[0].point);
        hitWorld = true;
        const zIdx = hitObj.userData?.zombieIndex;
        const targetPlayerId = hitObj.userData?.playerId;

        if (typeof zIdx === 'number' && zombieSystem) {
          hitFlesh = true;
          soundEffects.playHitMarker();
          if (mpClient?.connected) {
            zombieSystem.triggerLocalHitFlash(zIdx);
            mpClient.send({
              type: 'hit_zombie',
              zombieId: zIdx,
              isHead: Boolean(hitObj.userData.isHead),
              weaponId: activeWeapon,
            });
          } else {
            const dmg = hitObj.userData.isHead ? spec.headDamage : spec.bodyDamage;
            _rayDir.copy(raycaster.ray.direction);
            const killed = zombieSystem.damageZombie(zIdx, dmg, _rayDir);
            if (killed) {
              soundEffects.playZombieDeath();
              onZombieKilledRef.current(1);
            } else if (spec.burnDps && spec.burnDuration) {
              zombieSystem.applyBurn(zIdx, spec.burnDps, spec.burnDuration);
            }
          }
        } else if (
          typeof targetPlayerId === 'string' &&
          mpClient?.connected &&
          remotePlayers &&
          mpMode !== 'zombies'
        ) {
          const targetTeam = remotePlayers.getPlayerTeam(targetPlayerId);
          const isFriendly =
            mpMode === '5v5' && localTeamVal !== 'none' && targetTeam === localTeamVal;
          if (!isFriendly) {
            hitFlesh = true;
            soundEffects.playHitMarker();
            remotePlayers.triggerHitFlash(targetPlayerId);
            mpClient.send({
              type: 'hit_player',
              targetPlayerId,
              isHead: Boolean(hitObj.userData.isHead),
              weaponId: activeWeapon,
            });
          }
        }
      } else {
        _rayDir.copy(raycaster.ray.direction);
        _hitTarget.copy(camera.position).addScaledVector(_rayDir, maxRange);
      }

      if (!isMelee) {
        if (activeWeapon === 'flamethrower') {
          weaponEffects.spawnFlameJet(_muzzleWorld, _hitTarget);
        } else {
          weaponEffects.spawnShot(
            _muzzleWorld,
            _hitTarget,
            hitWorld,
            hitFlesh,
            activeWeapon === 'awp',
          );
        }

        if (mpClient?.connected) {
          mpClient.send({
            type: 'shoot',
            ox: _muzzleWorld.x,
            oy: _muzzleWorld.y,
            oz: _muzzleWorld.z,
            tx: _hitTarget.x,
            ty: _hitTarget.y,
            tz: _hitTarget.z,
            hitWorld,
            hitFlesh,
            weaponId: activeWeapon,
          });
        }
      }

      syncHud();

      if (!isMelee && ammo === 0 && reserveAmmo > 0) {
        startReload();
      }
    };

    const applyWeapon = (nextWeapon: WeaponId) => {
      if (nextWeapon === activeWeapon) return;
      ammoByWeapon[activeWeapon].ammo = ammo;
      ammoByWeapon[activeWeapon].reserve = reserveAmmo;

      activeWeapon = nextWeapon;
      setScoped(false);
      ammo = ammoByWeapon[activeWeapon].ammo;
      reserveAmmo = ammoByWeapon[activeWeapon].reserve;
      isReloading = false;
      reloadTimer = 0;
      fireCooldown = 0.14;
      isFiringHeld = false;

      weaponArsenal.setActiveWeapon(activeWeapon);
      syncHud();
    };

    const applySkin = (skinId: SkinId) => {
      weaponArsenal.applySkin(skinId);
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    };

    const applyOutfit = (outfitId: OutfitId) => {
      weaponArsenal.applyOutfit(outfitId);
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    };

    const applyKnifeSkin = (knifeSkinId: KnifeSkinId) => {
      weaponArsenal.applyKnifeSkin(knifeSkinId);
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    };

    const clearInputs = () => {
      Object.keys(keys).forEach((k) => {
        keys[k] = false;
      });
      isFiringHeld = false;
      isRightDragLooking = false;
      lastFallbackCursor = null;
      touchLookPointerId = null;
      lastTouchLookPos = null;
      touchMoveRef.current = { x: 0, y: 0 };
      joyPointerIdRef.current = null;
      setKnobOffset({ x: 0, y: 0 });
    };

    const applyPaused = (isPaused: boolean) => {
      if (isPaused) {
        setScoped(false);
        clearInputs();
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock();
        }
      } else {
        lastTime = performance.now();
      }
    };

    // Loop / Rendering State
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let transitioning = false;
    let transitionLastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepFps(dt: number) {
      const isPaused = pausedRef.current;

      if (!isPaused) {
        const arrowLookSpeed = 1.9 * THREE.MathUtils.clamp(sensitivityRef.current, 0.5, 2.0);
        if (keys['ArrowLeft']) yaw += arrowLookSpeed * dt;
        if (keys['ArrowRight']) yaw -= arrowLookSpeed * dt;
        if (keys['ArrowUp'])
          pitch = THREE.MathUtils.clamp(pitch + arrowLookSpeed * 0.7 * dt, -1.35, 1.35);
        if (keys['ArrowDown'])
          pitch = THREE.MathUtils.clamp(pitch - arrowLookSpeed * 0.7 * dt, -1.35, 1.35);

        const inputForward = THREE.MathUtils.clamp(
          (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) + touchMoveRef.current.y,
          -1,
          1,
        );
        const inputRight = THREE.MathUtils.clamp(
          (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + touchMoveRef.current.x,
          -1,
          1,
        );

        _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        _right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

        _moveDir.set(0, 0, 0);
        if (inputForward !== 0) _moveDir.addScaledVector(_forward, inputForward);
        if (inputRight !== 0) _moveDir.addScaledVector(_right, inputRight);
        if (_moveDir.lengthSq() > 0) _moveDir.normalize();

        const isTouchSprinting =
          Math.hypot(touchMoveRef.current.x, touchMoveRef.current.y) > 0.85;
        const maxSpeed =
          keys['ShiftLeft'] || keys['ShiftRight'] || isTouchSprinting
            ? SPRINT_SPEED
            : WALK_SPEED;
        const targetVx = _moveDir.x * maxSpeed;
        const targetVz = _moveDir.z * maxSpeed;

        const accel = onGround ? 14 : 5;
        playerVel.x = THREE.MathUtils.damp(playerVel.x, targetVx, accel, dt);
        playerVel.z = THREE.MathUtils.damp(playerVel.z, targetVz, accel, dt);

        if (keys['Space'] && onGround) {
          playerVel.y = JUMP_VELOCITY;
          onGround = false;
        }

        playerVel.y -= GRAVITY * dt;

        let resolvedX = THREE.MathUtils.clamp(
          playerPos.x + playerVel.x * dt,
          -MAP_HALF + 0.8,
          MAP_HALF - 0.8,
        );
        let resolvedZ = THREE.MathUtils.clamp(
          playerPos.z + playerVel.z * dt,
          -MAP_HALF + 0.8,
          MAP_HALF - 0.8,
        );

        [resolvedX, resolvedZ] = resolveWorldObstacles(resolvedX, resolvedZ, mapId);

        // Trader cylinder collision (when present)
        if (traderSystem.isPresent()) {
          const tdx = resolvedX - traderSystem.position.x;
          const tdz = resolvedZ - traderSystem.position.z;
          const tDist = Math.hypot(tdx, tdz);
          const minTRad = 0.65;
          if (tDist < minTRad && tDist > 0.0001) {
            resolvedX = traderSystem.position.x + (tdx / tDist) * minTRad;
            resolvedZ = traderSystem.position.z + (tdz / tDist) * minTRad;
          }
        }

        playerPos.x = resolvedX;
        playerPos.z = resolvedZ;
        playerPos.y += playerVel.y * dt;

        const groundEyeY = groundHeightAt(playerPos.x, playerPos.z, mapId) + EYE_HEIGHT;
        if (playerPos.y <= groundEyeY) {
          if (mapId === 'minecraft' && onGround && groundEyeY - playerPos.y <= 0.7) {
            playerPos.y = THREE.MathUtils.damp(playerPos.y, groundEyeY, 22, dt);
          } else {
            playerPos.y = groundEyeY;
          }
          playerVel.y = 0;
          onGround = true;
        }
      }

      // Update ammo crate(s) (static on Hills, random respawns on Mirage & Minecraft)
      const crateCheck = ammoCrateSystem.update(
        dt,
        elapsed,
        playerPos,
        Boolean(mpClient?.connected),
      );
      activeNearCrateId = crateCheck.nearCrateId;
      const isNearCrate = activeNearCrateId !== null;
      if (isNearCrate !== nearAmmoCrate) {
        nearAmmoCrate = isNearCrate;
        syncHud();
      }

      // Update traveling weapon trader
      traderSystem.update(
        dt,
        elapsed,
        playerPos,
        (snap) => {
          traderPresent = snap.present;
          nearTrader = snap.inRange;
          traderTimeLeft = snap.timeRemaining;
          syncHud();
        },
        mpClient?.connected ? serverTraderState : null,
      );

      // Camera shake decay
      cameraShake = THREE.MathUtils.damp(cameraShake, 0, 10, dt);
      const shakeX = cameraShake > 0.002 ? (Math.random() - 0.5) * cameraShake : 0;
      const shakeY = cameraShake > 0.002 ? (Math.random() - 0.5) * cameraShake : 0;

      camera.position.set(
        playerPos.x + shakeX,
        playerPos.y + shakeY,
        playerPos.z,
      );
      _fpsEuler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_fpsEuler);

      if (!isPaused) {
        if (fireCooldown > 0) fireCooldown -= dt;
        if (grenadeCooldown > 0) grenadeCooldown -= dt;

        const weaponSpec = WEAPONS[activeWeapon];
        if (
          isFiringHeld &&
          weaponSpec.autoFire &&
          fpsEngagedRef.current &&
          fireCooldown <= 0 &&
          !isReloading
        ) {
          fireActiveWeapon();
        }

        if (isReloading) {
          reloadTimer += dt;
          if (reloadTimer >= weaponSpec.reloadDuration) {
            const needed = weaponSpec.magSize - ammo;
            const transfer = Math.min(needed, reserveAmmo);
            ammo += transfer;
            reserveAmmo -= transfer;
            ammoByWeapon[activeWeapon].ammo = ammo;
            ammoByWeapon[activeWeapon].reserve = reserveAmmo;
            isReloading = false;
            reloadTimer = 0;
            syncHud();
          }
        }

        const horizSpeed = Math.hypot(playerVel.x, playerVel.z);
        const speedNorm = onGround ? THREE.MathUtils.clamp(horizSpeed / SPRINT_SPEED, 0, 1) : 0;
        weaponArsenal.update(
          dt,
          elapsed,
          speedNorm,
          isReloading,
          isReloading ? reloadTimer / weaponSpec.reloadDuration : 0,
        );
      }

      weaponEffects.update(dt);
      remotePlayers?.update(dt, camera.position);

      grenadeSystem.update(dt, playerPos, (ev) => {
        soundEffects.playExplosion();
        if (!mpClient?.connected) {
          if (zombieSystem) {
            const blastKills = zombieSystem.applyBlastDamage(ev.position, 6.5, 100);
            if (blastKills > 0) {
              soundEffects.playZombieDeath();
              onZombieKilledRef.current(blastKills);
            }
          }
          if (ev.damageToPlayer > 0) {
            applyLocalDamage(ev.damageToPlayer);
          }
        }
        if (ev.distanceToPlayer < 16) {
          cameraShake = Math.max(cameraShake, (1 - ev.distanceToPlayer / 16) * 0.24);
        }
      });

      if (zombieSystem) {
        if (mpClient?.connected) {
          zombieSystem.updateRemote(dt, camera.position);
        } else if (!isPaused) {
          zombieSystem.update(
            dt,
            playerPos,
            camera.position,
            (dmg) => {
              soundEffects.playZombieAttack();
              cameraShake = Math.max(cameraShake, 0.14);
              applyLocalDamage(dmg);
            },
            () => {
              soundEffects.playZombieDeath();
              onZombieKilledRef.current(1);
            },
          );
        }
      }

      // Broadcast player transform at ~20 Hz to multiplayer server
      if (mpClient?.connected) {
        netSyncAccum += dt;
        if (netSyncAccum >= 0.05) {
          netSyncAccum = 0;
          mpClient.sendPlayerState(
            playerPos.x,
            playerPos.y,
            playerPos.z,
            yaw,
            pitch,
            activeWeapon,
            equippedSkinRef.current,
            equippedOutfitRef.current,
            equippedKnifeSkinRef.current,
          );
        }
      }

      crosshairSpread = THREE.MathUtils.damp(crosshairSpread, 0, 14, dt);
      if (crosshairRef.current) {
        crosshairRef.current.style.setProperty(
          '--spread',
          `${crosshairSpread.toFixed(1)}px`,
        );
      }
    }

    function fpsTick() {
      if (disposed || viewModeRef.current !== 'fps') return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      elapsed += dt;
      if (!pausedRef.current || mpClient?.connected) {
        stepFps(dt);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(fpsTick);
      } else {
        frameId = requestAnimationFrame(fpsTick);
      }
    }

    function requestOrbitRender() {
      if (disposed || viewModeRef.current !== 'orbit') return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed || viewModeRef.current !== 'orbit') {
          renderBusy = false;
          return;
        }
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min((now - transitionLastTime) / 1000, 0.1);
        transitionLastTime = now;

        if (transitioning) {
          if (isSoftwareGl) {
            camera.position.copy(_desiredPos);
            controls.target.copy(_desiredTarget);
            transitioning = false;
          } else {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, lambda, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, lambda, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, lambda, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, lambda, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, lambda, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, lambda, delta);

            if (
              camera.position.distanceTo(_desiredPos) < 0.04 &&
              controls.target.distanceTo(_desiredTarget) < 0.04
            ) {
              camera.position.copy(_desiredPos);
              controls.target.copy(_desiredTarget);
              transitioning = false;
            } else {
              renderDirty = true;
            }
          }
        }

        const stillMoving = controls.update();
        if (stillMoving && !isSoftwareGl) {
          renderDirty = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed && viewModeRef.current === 'orbit') {
            requestOrbitRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    const applyLighting = (mode: LightingMode) => {
      const isSunset = mode === 'sunset';
      const sky = isSunset ? sunsetSkyColor : daySkyColor;
      (scene.background as THREE.Color).copy(sky);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(sky);
        scene.fog.density = isSunset
          ? 0.014
          : mapId === 'mirage'
            ? 0.0095
            : mapId === 'school'
              ? 0.008
              : 0.0115;
      }

      if (isSunset) {
        hemiLight.color.set('#f5b895');
        hemiLight.groundColor.set('#2c3040');
        hemiLight.intensity = 0.65;
        keyLight.color.set('#ff9b54');
        keyLight.intensity = 2.35;
        keyLight.position.set(-22, 12, 15);
        rimLight.color.set('#6e89d6');
        rimLight.intensity = 0.75;
      } else {
        hemiLight.color.set(
          mapId === 'mirage'
            ? '#ffe8cc'
            : mapId === 'minecraft' || mapId === 'school'
              ? '#cbe9ff'
              : '#b9dcff',
        );
        hemiLight.groundColor.set(
          mapId === 'mirage'
            ? '#8c7253'
            : mapId === 'minecraft'
              ? '#4a6b36'
              : mapId === 'school'
                ? '#476b82'
                : '#526045',
        );
        hemiLight.intensity = 0.88;
        keyLight.color.set('#fff2d6');
        keyLight.intensity =
          mapId === 'mirage'
            ? 2.25
            : mapId === 'minecraft'
              ? 2.2
              : mapId === 'school'
                ? 2.15
                : 2.1;
        keyLight.position.set(18, 26, 16);
        rimLight.color.set('#9ec5ff');
        rimLight.intensity = 0.55;
      }

      shop?.setSunsetMode(isSunset);
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    };

    const applyGrid = (visible: boolean) => {
      mapGridOverlay.visible = visible;
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    };

    const applyViewMode = (mode: ViewMode) => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderBusy = false;
      renderDirty = false;
      isFiringHeld = false;

      if (mode === 'fps') {
        controls.enabled = false;
        isAwpScoped = false;
        setAwpScoped(false);
        weaponArsenal.root.visible = true;
        camera.fov = 62;
        camera.updateProjectionMatrix();
        camera.position.copy(playerPos);
        _fpsEuler.set(pitch, yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_fpsEuler);
        renderer.domElement.style.cursor = 'crosshair';
        renderer.domElement.style.touchAction = 'none';
        if (deviceModeRef.current === 'mobile') {
          setFpsEngaged(true);
          fpsEngagedRef.current = true;
        }
        lastTime = performance.now();
        fpsTick();
      } else {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock();
        }
        isAwpScoped = false;
        setAwpScoped(false);
        setFpsEngaged(false);
        setPointerLocked(false);
        clearInputs();
        weaponArsenal.root.visible = false;
        controls.enabled = true;
        camera.fov = 40;
        camera.updateProjectionMatrix();
        camera.position.set(...cameraPresets.overview.pos);
        controls.target.set(...cameraPresets.overview.target);
        controls.update();
        renderer.domElement.style.cursor = 'grab';
        renderer.domElement.style.touchAction = 'auto';
        requestOrbitRender();
      }
    };

    const applyDeviceMode = (nextDevice: DeviceMode) => {
      clearInputs();
      if (nextDevice === 'mobile') {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock();
        }
        if (viewModeRef.current === 'fps') {
          setFpsEngaged(true);
          fpsEngagedRef.current = true;
        }
      }
    };

    const transitionTo = (preset: CameraPreset) => {
      const spec = cameraPresets[preset];
      _desiredPos.set(...spec.pos);
      _desiredTarget.set(...spec.target);
      transitionLastTime = performance.now();
      transitioning = true;
      requestOrbitRender();
    };

    const engageFps = () => {
      if (viewModeRef.current !== 'fps' || pausedRef.current) return;
      soundEffects.unlock();
      setFpsEngaged(true);
      fpsEngagedRef.current = true;
      if (deviceModeRef.current === 'mobile') return;
      renderer.domElement.focus();
      if (pointerLockSupported && document.pointerLockElement !== renderer.domElement) {
        try {
          const maybePromise = renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              pointerLockSupported = false;
            });
          }
        } catch {
          pointerLockSupported = false;
        }
      }
    };

    sceneBridgeRef.current = {
      applyLighting,
      applyGrid,
      applyViewMode,
      applyDeviceMode,
      applyWeapon,
      applySkin,
      applyOutfit,
      applyKnifeSkin,
      applyPaused,
      transitionTo,
      respawnPlayer: () => spawnPlayer(true),
      engageFps,
      setTouchFiring: (firing) => {
        if (pausedRef.current || viewModeRef.current !== 'fps') {
          isFiringHeld = false;
          return;
        }
        soundEffects.unlock();
        setFpsEngaged(true);
        fpsEngagedRef.current = true;
        isFiringHeld = firing;
        if (firing && fireCooldown <= 0 && !isReloading) {
          fireActiveWeapon();
        }
      },
      triggerJump: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        soundEffects.unlock();
        if (onGround) {
          playerVel.y = JUMP_VELOCITY;
          onGround = false;
        }
      },
      triggerReload: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        soundEffects.unlock();
        startReload();
      },
      triggerGrenade: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        soundEffects.unlock();
        tryThrowGrenade();
      },
      triggerResupply: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        soundEffects.unlock();
        tryResupplyFromCrate();
      },
      triggerTrader: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        if (traderSystem.isPresent() && traderSystem.isInRange()) {
          clearInputs();
          onOpenTraderRef.current();
        }
      },
      toggleAwpScope: () => {
        if (pausedRef.current || viewModeRef.current !== 'fps') return;
        if (activeWeapon === 'awp') {
          setScoped(!isAwpScoped);
        }
      },
    };

    const handleControlsStart = () => {
      transitioning = false;
    };
    const handleControlsChange = () => {
      requestOrbitRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    const onKeyDown = (e: KeyboardEvent) => {
      if (viewModeRef.current !== 'fps' || pausedRef.current) return;
      keys[e.code] = true;
      if (e.code === 'KeyR' && !e.repeat) {
        startReload();
      } else if (e.code === 'KeyG' && !e.repeat) {
        soundEffects.unlock();
        tryThrowGrenade();
      } else if (e.code === 'KeyF' && !e.repeat) {
        soundEffects.unlock();
        tryResupplyFromCrate();
      } else if (e.code === 'KeyE' && !e.repeat) {
        if (traderSystem.isPresent() && traderSystem.isInRange()) {
          clearInputs();
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock();
          }
          onOpenTraderRef.current();
        }
      } else if (e.code === 'Digit1' && !e.repeat) {
        onSelectSlotRef.current(1);
      } else if (e.code === 'Digit2' && !e.repeat) {
        onSelectSlotRef.current(2);
      } else if (e.code === 'Digit3' && !e.repeat) {
        onSelectSlotRef.current(3);
      }
      if (e.code === 'Space' && fpsEngagedRef.current) {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onWindowBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === renderer.domElement;
      setPointerLocked(locked);
      if (locked) {
        setFpsEngaged(true);
        fpsEngagedRef.current = true;
      }
    };
    const onPointerLockError = () => {
      pointerLockSupported = false;
      setPointerLocked(false);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);

    const raycaster = new THREE.Raycaster();
    let lastMoveTime = 0;
    let hovered = false;
    let pointerDownPos = { x: 0, y: 0 };
    let touchLookPointerId: number | null = null;
    let lastTouchLookPos: { x: number; y: number } | null = null;

    const updateMouseNdc = (e: PointerEvent | MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (viewModeRef.current === 'fps' && deviceModeRef.current === 'mobile') {
        if (pausedRef.current) return;
        soundEffects.unlock();
        setFpsEngaged(true);
        fpsEngagedRef.current = true;
        if (touchLookPointerId === null) {
          touchLookPointerId = e.pointerId;
          lastTouchLookPos = { x: e.clientX, y: e.clientY };
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors in synthetic contexts
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (viewModeRef.current === 'fps') {
        if (pausedRef.current) return;
        const sensMul = sensitivityRef.current * (isAwpScoped ? 0.45 : 1);

        if (deviceModeRef.current === 'mobile') {
          if (touchLookPointerId === e.pointerId && lastTouchLookPos) {
            const dx = e.clientX - lastTouchLookPos.x;
            const dy = e.clientY - lastTouchLookPos.y;
            const sens = 0.0052 * sensMul;
            yaw -= dx * sens;
            pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.35, 1.35);
            lastTouchLookPos = { x: e.clientX, y: e.clientY };
          }
          return;
        }

        const locked = document.pointerLockElement === renderer.domElement;
        if (locked) {
          const sens = 0.0023 * sensMul;
          yaw -= e.movementX * sens;
          pitch = THREE.MathUtils.clamp(
            pitch - e.movementY * sens,
            -1.35,
            1.35,
          );
        } else if (fpsEngagedRef.current && (!pointerLockSupported || isRightDragLooking)) {
          if (lastFallbackCursor) {
            const dx = e.clientX - lastFallbackCursor.x;
            const dy = e.clientY - lastFallbackCursor.y;
            const sens = 0.0042 * sensMul;
            yaw -= dx * sens;
            pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.35, 1.35);
          }
          lastFallbackCursor = { x: e.clientX, y: e.clientY };
        }
        return;
      }

      if (!shop) return;
      const now = performance.now();
      if (now - lastMoveTime < 45) return;
      lastMoveTime = now;

      updateMouseNdc(e);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObject(shop.hitProxy, false);
      const isHit = hits.length > 0;
      if (isHit !== hovered) {
        hovered = isHit;
        shop.setHighlight(hovered);
        renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
        requestOrbitRender();
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (touchLookPointerId === e.pointerId) {
        touchLookPointerId = null;
        lastTouchLookPos = null;
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (viewModeRef.current === 'fps') {
        if (pausedRef.current || deviceModeRef.current === 'mobile') return;
        soundEffects.unlock();
        if (e.button === 0) {
          if (!fpsEngagedRef.current) {
            engageFps();
            if (fireCooldown <= 0 && !isReloading) {
              fireActiveWeapon();
            }
            isFiringHeld = true;
          } else {
            if (pointerLockSupported && document.pointerLockElement !== renderer.domElement) {
              engageFps();
            }
            isFiringHeld = true;
            if (fireCooldown <= 0 && !isReloading) {
              fireActiveWeapon();
            }
          }
        } else if (e.button === 2) {
          rightDownPos = { x: e.clientX, y: e.clientY };
          if (
            activeWeapon === 'awp' &&
            document.pointerLockElement === renderer.domElement
          ) {
            setScoped(!isAwpScoped);
          } else {
            isRightDragLooking = true;
            lastFallbackCursor = { x: e.clientX, y: e.clientY };
          }
        }
        return;
      }

      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = (e: MouseEvent) => {
      if (viewModeRef.current === 'fps') {
        if (deviceModeRef.current === 'mobile') return;
        if (e.button === 0) isFiringHeld = false;
        if (e.button === 2) {
          const moved = Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y);
          if (
            moved <= 5 &&
            activeWeapon === 'awp' &&
            document.pointerLockElement !== renderer.domElement
          ) {
            setScoped(!isAwpScoped);
          }
          isRightDragLooking = false;
          lastFallbackCursor = null;
        }
        return;
      }

      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5 || !shop) return;

      updateMouseNdc(e);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObject(shop.hitProxy, false);
      if (hits.length > 0) {
        onShopSelectRef.current(true);
        transitionTo('shop');
        onPresetSyncRef.current?.('shop');
      } else {
        onShopSelectRef.current(false);
      }
    };

    const onPointerLeave = () => {
      lastFallbackCursor = null;
      if (deviceModeRef.current === 'pc') {
        isFiringHeld = false;
      }
      isRightDragLooking = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      if (viewModeRef.current === 'fps') {
        e.preventDefault();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUpOrCancel);
    renderer.domElement.addEventListener('pointercancel', onPointerUpOrCancel);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(100, Math.round(entry.contentRect.width));
      const h = Math.max(100, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (viewModeRef.current === 'orbit') {
        requestOrbitRender();
      }
    });
    resizeObserver.observe(mount);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      if (viewModeRef.current === 'orbit') requestOrbitRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    applyLighting(lightingModeRef.current);
    applyGrid(showGridRef.current);
    syncHud();
    applyViewMode(viewModeRef.current);

    return () => {
      disposed = true;
      onMpBridgeReadyRef.current?.(null);
      onSoloBridgeReadyRef.current?.(null);
      mpClient?.dispose();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearTimeout(resupplyTimeoutId);
      clearTimeout(respawnTimeoutId);
      clearTimeout(damageTimeoutId);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock();
      }
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUpOrCancel);
      renderer.domElement.removeEventListener('pointercancel', onPointerUpOrCancel);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      terrain?.dispose();
      props?.dispose();
      mirage?.dispose();
      minecraft?.dispose();
      school?.dispose();
      shop?.dispose();
      ammoCrateSystem.dispose();
      traderSystem.dispose();
      weaponArsenal.dispose();
      weaponEffects.dispose();
      grenadeSystem.dispose();
      zombieSystem?.dispose();
      remotePlayers?.dispose();
      envRT.dispose();
      renderer.dispose();
      sceneBridgeRef.current = null;
    };
  }, [gameMode, mapId, mpMode]);

  useEffect(() => {
    sceneBridgeRef.current?.applyLighting(lightingMode);
  }, [lightingMode]);

  useEffect(() => {
    sceneBridgeRef.current?.applyGrid(showGrid);
  }, [showGrid]);

  useEffect(() => {
    sceneBridgeRef.current?.applyViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    sceneBridgeRef.current?.applyDeviceMode(deviceMode);
  }, [deviceMode]);

  useEffect(() => {
    sceneBridgeRef.current?.applyWeapon(equippedWeapon);
  }, [equippedWeapon]);

  useEffect(() => {
    sceneBridgeRef.current?.applySkin(equippedSkin);
  }, [equippedSkin]);

  useEffect(() => {
    sceneBridgeRef.current?.applyOutfit(equippedOutfit);
  }, [equippedOutfit]);

  useEffect(() => {
    sceneBridgeRef.current?.applyKnifeSkin(equippedKnifeSkin);
  }, [equippedKnifeSkin]);

  useEffect(() => {
    sceneBridgeRef.current?.applyPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (cameraTrigger > 0 && viewMode === 'orbit') {
      sceneBridgeRef.current?.transitionTo(cameraPreset);
    }
  }, [cameraPreset, cameraTrigger, viewMode]);

  useEffect(() => {
    if (respawnTrigger > 0) {
      sceneBridgeRef.current?.respawnPlayer();
    }
  }, [respawnTrigger]);

  const updateJoystick = (clientX: number, clientY: number) => {
    const maxR = 32;
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const oy = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: ox, y: oy });
    touchMoveRef.current = {
      x: ox / maxR,
      y: -oy / maxR,
    };
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    touchMoveRef.current = { x: 0, y: 0 };
    setKnobOffset({ x: 0, y: 0 });
  };

  const healthPct = Math.round((hud.health / hud.maxHealth) * 100);
  const armorPct = Math.round((hud.armor / hud.maxArmor) * 100);
  const healthBarColor =
    healthPct > 60
      ? 'bg-emerald-500'
      : healthPct > 30
        ? 'bg-amber-500'
        : 'bg-red-500';
  const isMeleeHud = Boolean(WEAPONS[hud.weaponId]?.isMelee);
  const ammoPct = isMeleeHud || hud.magSize <= 0 ? 100 : Math.round((hud.ammo / hud.magSize) * 100);

  return (
    <div className="relative w-full max-w-[600px] aspect-square rounded-xl overflow-hidden border border-slate-300/80 bg-[#dce8f2] shadow-[0_18px_48px_-12px_rgba(15,23,42,0.16)] select-none">
      <div
        ref={containerRef}
        className="w-full h-full outline-none"
        aria-label="Интерактивная 3D карта местности с управлением от первого лица"
      />

      {/* AWP Sniper Scope Overlay */}
      {viewMode === 'fps' && awpScoped && !paused && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="relative w-full h-full">
            {/* Dark outer vignette mask */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at center, transparent 41%, rgba(2,6,23,0.98) 42.5%)',
              }}
            />
            {/* Thin scope crosshairs */}
            <span className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-black/90" />
            <span className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-black/90" />
            <span className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
          </div>
        </div>
      )}

      {/* Brief blast damage vignette */}
      {damageFlash && (
        <div
          className="pointer-events-none absolute inset-0 border-8 border-red-500/65 bg-red-600/15"
          aria-hidden="true"
        />
      )}

      {/* FPS Center Crosshair */}
      {viewMode === 'fps' && !paused && !awpScoped && (
        <div
          ref={crosshairRef}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ ['--spread' as string]: '0px' }}
          aria-hidden="true"
        >
          <div className="relative w-6 h-6">
            <span
              className="absolute left-1/2 top-0 w-[2px] h-2 -translate-x-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: 'translate(-50%, calc(-1 * var(--spread)))' }}
            />
            <span
              className="absolute left-1/2 bottom-0 w-[2px] h-2 -translate-x-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: 'translate(-50%, var(--spread))' }}
            />
            <span
              className="absolute top-1/2 left-0 h-[2px] w-2 -translate-y-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: 'translate(calc(-1 * var(--spread)), -50%)' }}
            />
            <span
              className="absolute top-1/2 right-0 h-[2px] w-2 -translate-y-1/2 bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{ transform: 'translate(var(--spread), -50%)' }}
            />
            <span className="absolute left-1/2 top-1/2 w-1 h-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
          </div>
        </div>
      )}

      {/* Top-Left Coins, Mode/Players, Team & Trader Indicator */}
      {viewMode === 'fps' && (
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950/80 border border-white/15 text-xs font-semibold text-amber-300 font-mono-tabular whitespace-nowrap">
              Монеты: {coins}
            </div>
            <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950/80 border border-white/15 text-xs font-medium text-emerald-300 font-mono-tabular whitespace-nowrap">
              {gameMode === 'multiplayer'
                ? `${MP_MODES[mpMode].name} · ${playerCount} игр.`
                : 'Одиночная'}
            </div>
            {gameMode === 'multiplayer' && mpMode === '5v5' && localTeam !== 'none' && (
              <div
                className={`inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950/85 border text-xs font-semibold whitespace-nowrap ${
                  localTeam === 'alpha'
                    ? 'border-blue-400/50 text-blue-300'
                    : 'border-red-400/50 text-red-300'
                }`}
              >
                {localTeam === 'alpha' ? 'Синие' : 'Красные'}
              </div>
            )}
          </div>
          {hud.traderPresent && (
            <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950/80 border border-amber-400/40 text-[11px] font-medium text-amber-200 whitespace-nowrap w-fit">
              {mapId === 'hills'
                ? 'Торговец у магазина'
                : mapId === 'mirage'
                  ? 'Торговец в центре'
                  : mapId === 'school'
                    ? 'Торговец в холле школы'
                    : 'Торговец на поляне'}{' '}
              · {hud.traderTimeLeft}с
            </div>
          )}
        </div>
      )}

      {/* Top prompt (PC vs Mobile Weapon Quick-Switch) */}
      {viewMode === 'fps' && deviceMode === 'pc' && !fpsEngaged && !paused && (
        <button
          type="button"
          onClick={() => sceneBridgeRef.current?.engageFps()}
          className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-slate-900/85 text-white text-xs font-medium border border-white/15 shadow-sm hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          Нажмите для обзора мышью
        </button>
      )}

      {viewMode === 'fps' && deviceMode === 'pc' && fpsEngaged && !pointerLocked && !paused && (
        <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-medium border border-white/10 whitespace-nowrap">
          M — меню · G — граната
        </div>
      )}

      {viewMode === 'fps' && deviceMode === 'mobile' && !paused && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1 touch-none">
          <button
            type="button"
            disabled={!equippedPrimaryWeapon}
            onClick={() => onSelectSlot(1)}
            className={`min-w-[46px] h-9 px-2 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
              equippedPrimaryWeapon && hud.weaponId === equippedPrimaryWeapon
                ? 'bg-emerald-700 text-white border-emerald-400 cursor-pointer'
                : equippedPrimaryWeapon
                  ? 'bg-slate-950/80 text-slate-200 border-white/20 hover:bg-slate-900 cursor-pointer'
                  : 'bg-slate-950/50 text-slate-500 border-white/10 cursor-not-allowed'
            }`}
          >
            1. {equippedPrimaryWeapon ? WEAPONS[equippedPrimaryWeapon].name.slice(0, 4) : '—'}
          </button>
          <button
            type="button"
            onClick={() => onSelectSlot(2)}
            className={`min-w-[46px] h-9 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              hud.weaponId === 'pistol'
                ? 'bg-emerald-700 text-white border-emerald-400'
                : 'bg-slate-950/80 text-slate-200 border-white/20 hover:bg-slate-900'
            }`}
          >
            2. Пист
          </button>
          <button
            type="button"
            onClick={() => onSelectSlot(3)}
            className={`min-w-[46px] h-9 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              hud.weaponId === 'knife'
                ? 'bg-emerald-700 text-white border-emerald-400'
                : 'bg-slate-950/80 text-slate-200 border-white/20 hover:bg-slate-900'
            }`}
          >
            3. Нож
          </button>
        </div>
      )}

      {/* Mobile Touch Controls (Left Virtual Joystick + Right Action Pad) */}
      {viewMode === 'fps' && deviceMode === 'mobile' && !paused && (
        <>
          {/* Left Virtual Thumbstick */}
          <div
            role="application"
            aria-label="Джойстик движения"
            onPointerDown={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              joyCenterRef.current = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              };
              joyPointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore capture error
              }
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              resetJoystick();
            }}
            onPointerCancel={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              resetJoystick();
            }}
            className="absolute left-3 bottom-[106px] z-20 w-24 h-24 rounded-full bg-slate-950/60 border border-white/25 flex items-center justify-center touch-none cursor-pointer"
          >
            <div
              className="w-10 h-10 rounded-full bg-white/90 border border-slate-900/20 shadow-md pointer-events-none"
              style={{
                transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              }}
            />
          </div>

          {/* Right Action Cluster */}
          <div className="absolute right-3 bottom-[106px] z-20 flex flex-col items-end gap-2 touch-none">
            {(hud.nearTrader || hud.nearAmmoCrate) && (
              <button
                type="button"
                onClick={() =>
                  hud.nearTrader
                    ? sceneBridgeRef.current?.triggerTrader()
                    : sceneBridgeRef.current?.triggerResupply()
                }
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-600 active:bg-amber-500 text-white text-xs font-bold border border-amber-300/60 shadow-md cursor-pointer whitespace-nowrap"
              >
                {hud.nearTrader ? 'Открыть торговца' : 'Пополнить патроны'}
              </button>
            )}

            <div className="flex items-center gap-1.5">
              {hud.weaponId === 'awp' && (
                <button
                  type="button"
                  onClick={() => sceneBridgeRef.current?.toggleAwpScope()}
                  className={`min-w-[44px] h-11 px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    awpScoped
                      ? 'bg-emerald-700 text-white border-emerald-400'
                      : 'bg-slate-950/80 text-white border-white/20'
                  }`}
                >
                  Прицел
                </button>
              )}
              <button
                type="button"
                onClick={() => sceneBridgeRef.current?.triggerReload()}
                className="min-w-[44px] h-11 px-2.5 rounded-xl bg-slate-950/80 active:bg-slate-800 border border-white/20 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                {isMeleeHud ? 'Крут' : 'Прз'}
              </button>
              <button
                type="button"
                onClick={() => sceneBridgeRef.current?.triggerGrenade()}
                className="min-w-[44px] h-11 px-2.5 rounded-xl bg-slate-950/80 active:bg-slate-800 border border-white/20 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap font-mono-tabular"
              >
                Гр·{hud.grenades}
              </button>
              <button
                type="button"
                onClick={() => sceneBridgeRef.current?.triggerJump()}
                className="min-w-[44px] h-11 px-2.5 rounded-xl bg-slate-950/80 active:bg-slate-800 border border-white/20 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Прыг
              </button>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture error
                }
                sceneBridgeRef.current?.setTouchFiring(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                sceneBridgeRef.current?.setTouchFiring(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                sceneBridgeRef.current?.setTouchFiring(false);
              }}
              className="w-16 h-16 rounded-full bg-red-600/90 active:bg-red-500 border-2 border-white/45 text-white text-xs font-bold shadow-lg cursor-pointer flex items-center justify-center select-none"
            >
              ОГОНЬ
            </button>
          </div>
        </>
      )}

      {/* Contextual Interaction Prompt / Resupply / Respawn Toast */}
      {viewMode === 'fps' &&
        (roomFullNotice ||
          respawnNotice ||
          resupplyNotice ||
          (deviceMode === 'pc' && (hud.nearTrader || hud.nearAmmoCrate))) && (
          <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-slate-950/85 text-white text-xs font-medium border border-emerald-400/40 whitespace-nowrap">
            {roomFullNotice
              ? roomFullNotice
              : respawnNotice
                ? hasShopOnMap(mapId) && mpMode === 'zombies'
                  ? 'Вы погибли — возрождение у магазина'
                  : 'Вы погибли — возрождение на точке'
                : resupplyNotice
                  ? 'Боеприпасы и гранаты пополнены'
                  : hud.nearTrader
                    ? 'Нажмите E — лавка торговца оружием'
                    : 'Нажмите F — пополнить боеприпасы и гранаты'}
          </div>
        )}

      {/* In-Viewport Armor, Health & Ammo Bars (FPS Mode) */}
      {viewMode === 'fps' && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
          {/* Armor & Health Bars (Bottom-Left) */}
          <div className="w-44 rounded-lg bg-slate-950/80 border border-white/15 px-3 py-2 text-white space-y-2">
            <div>
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-sky-300">Броня</span>
                <span className="font-mono-tabular font-semibold">
                  {hud.armor} / {hud.maxArmor}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-150"
                  style={{ width: `${armorPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-slate-300">
                  Здоровье{hud.burning ? ' · Огонь!' : ''}
                </span>
                <span className="font-mono-tabular font-semibold">
                  {hud.health} / {hud.maxHealth}
                </span>
              </div>
              <div className="mt-1 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${healthBarColor}`}
                  style={{ width: `${healthPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Weapon Slots + Ammo & Grenades Bar (Bottom-Right) */}
          <div className="w-52 flex flex-col gap-1.5">
            {deviceMode === 'pc' && (
              <div className="grid grid-cols-3 gap-1">
                <div
                  className={`px-1.5 py-1 rounded-md border text-[10px] font-semibold text-center truncate ${
                    equippedPrimaryWeapon && hud.weaponId === equippedPrimaryWeapon
                      ? 'bg-emerald-700/90 border-emerald-400 text-white'
                      : equippedPrimaryWeapon
                        ? 'bg-slate-950/80 border-white/15 text-slate-200'
                        : 'bg-slate-950/55 border-white/10 text-slate-500'
                  }`}
                >
                  1. {equippedPrimaryWeapon ? WEAPONS[equippedPrimaryWeapon].name : 'Пусто'}
                </div>
                <div
                  className={`px-1.5 py-1 rounded-md border text-[10px] font-semibold text-center truncate ${
                    hud.weaponId === 'pistol'
                      ? 'bg-emerald-700/90 border-emerald-400 text-white'
                      : 'bg-slate-950/80 border-white/15 text-slate-200'
                  }`}
                >
                  2. Пистолет
                </div>
                <div
                  className={`px-1.5 py-1 rounded-md border text-[10px] font-semibold text-center truncate ${
                    hud.weaponId === 'knife'
                      ? 'bg-emerald-700/90 border-emerald-400 text-white'
                      : 'bg-slate-950/80 border-white/15 text-slate-200'
                  }`}
                >
                  3. Нож
                </div>
              </div>
            )}

            <div className="rounded-lg bg-slate-950/80 border border-white/15 px-3 py-2 text-white">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-slate-300">
                  [{WEAPONS[hud.weaponId].slotKey}] {hud.weaponName}
                </span>
                <span className="font-mono-tabular font-semibold">
                  {isMeleeHud
                    ? 'Урон 50'
                    : hud.reloading
                      ? 'Перезарядка...'
                      : `${hud.ammo} / ${hud.reserveAmmo}`}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    isMeleeHud ? 'bg-cyan-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${ammoPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Гранаты (G)</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {Array.from({ length: hud.maxGrenades }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`inline-block w-2.5 h-3 rounded-xs border ${
                          idx < hud.grenades
                            ? 'bg-emerald-400 border-emerald-300'
                            : 'bg-slate-800 border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-tabular font-semibold text-slate-100">
                    {hud.grenades}/{hud.maxGrenades}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-white p-6 text-center">
          <p className="text-base font-semibold">Контекст WebGL временно потерян</p>
          <p className="mt-1 text-sm text-slate-300">
            Восстановление 3D-сцены произойдёт автоматически.
          </p>
        </div>
      )}
    </div>
  );
}
