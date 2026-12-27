export type WeaponId =
  | 'knife'
  | 'pistol'
  | 'm4a4'
  | 'akm47'
  | 'awp'
  | 'negev'
  | 'flamethrower';
export type WeaponSlot = 'primary' | 'secondary' | 'melee';
export type KnifeSkinId =
  | 'classic'
  | 'crimson_blade'
  | 'emerald_blade'
  | 'sapphire_blade'
  | 'gold_blade'
  | 'school_scissors'
  | 'diamond_sword';
export type SupplyId = 'helmet' | 'vest' | 'medkit';
export type SkinId = 'standard' | 'desert' | 'emerald' | 'crimson' | 'gold';
export type OutfitId = 'recruit' | 'swat' | 'urban' | 'medic' | 'specops' | 'golden';
export type MapId = 'hills' | 'mirage' | 'minecraft' | 'school';
export type GameMode = 'solo' | 'multiplayer';
export type MpMode = 'zombies' | 'ffa' | '5v5';
export type DeviceMode = 'pc' | 'mobile';
export type TeamId = 'alpha' | 'bravo' | 'none';
export type ZombieKind = 'normal' | 'fast' | 'tank';

export const MAX_PLAYER_HEALTH = 100;
export const MAX_PLAYER_ARMOR = 50;

export interface MpModeSpec {
  id: MpMode;
  name: string;
  shortDesc: string;
  hasZombies: boolean;
}

export const MP_MODES: Record<MpMode, MpModeSpec> = {
  zombies: {
    id: 'zombies',
    name: 'Зомби',
    shortDesc: 'Кооператив против волн зомби',
    hasZombies: true,
  },
  ffa: {
    id: 'ffa',
    name: 'Каждый сам за себя',
    shortDesc: 'PvP без зомби · все против всех',
    hasZombies: false,
  },
  '5v5': {
    id: '5v5',
    name: '5 на 5',
    shortDesc: 'Командный бой без зомби (до 5×5)',
    hasZombies: false,
  },
};

export const MP_MODE_LIST: MpModeSpec[] = [
  MP_MODES.zombies,
  MP_MODES.ffa,
  MP_MODES['5v5'],
];

export interface ZombieVariantSpec {
  id: ZombieKind;
  label: string;
  maxHp: number;
  speed: number;
  damage: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  walkFreq: number;
}

export const ZOMBIE_BASE_SPEED = 2.25;

export const ZOMBIE_VARIANTS: Record<ZombieKind, ZombieVariantSpec> = {
  normal: {
    id: 'normal',
    label: 'Обычный',
    maxHp: 100,
    speed: ZOMBIE_BASE_SPEED,
    damage: 30,
    scaleX: 1.0,
    scaleY: 1.0,
    scaleZ: 1.0,
    walkFreq: 6.5,
  },
  fast: {
    id: 'fast',
    label: 'Быстрый',
    maxHp: 70,
    speed: ZOMBIE_BASE_SPEED * 2,
    damage: 30,
    scaleX: 0.9,
    scaleY: 0.95,
    scaleZ: 0.9,
    walkFreq: 11.5,
  },
  tank: {
    id: 'tank',
    label: 'Громила',
    maxHp: 250,
    speed: ZOMBIE_BASE_SPEED * 0.5,
    damage: 30,
    scaleX: 1.32,
    scaleY: 1.24,
    scaleZ: 1.32,
    walkFreq: 4.0,
  },
};

export function rollZombieKind(): ZombieKind {
  const r = Math.random();
  if (r < 0.45) return 'normal';
  if (r < 0.8) return 'fast';
  return 'tank';
}

export interface MapSpec {
  id: MapId;
  name: string;
  subtitle: string;
  swatch: string;
}

export const MAPS: Record<MapId, MapSpec> = {
  hills: {
    id: 'hills',
    name: 'Холмы и Магазин',
    subtitle: 'Зелёные холмы, лесная тропа и магазин в центре',
    swatch: '#5a9648',
  },
  mirage: {
    id: 'mirage',
    name: 'Мираж (CS2)',
    subtitle: 'Песчаник, пленты A и B, мид и рандомные ящики',
    swatch: '#d6b384',
  },
  minecraft: {
    id: 'minecraft',
    name: 'Майнкрафт',
    subtitle: 'Воксельный мир: блоки травы, дом, башня, озеро и руды',
    swatch: '#5d9b3b',
  },
  school: {
    id: 'school',
    name: 'Школа',
    subtitle: 'Классы, столовая, красные шкафчики и 4 выхода во двор',
    swatch: '#29b6f6',
  },
};

export const MAP_LIST: MapSpec[] = [
  MAPS.hills,
  MAPS.mirage,
  MAPS.minecraft,
  MAPS.school,
];

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortDesc: string;
  slot: WeaponSlot;
  slotKey: string;
  isMelee?: boolean;
  price: number;
  bodyDamage: number;
  headDamage: number;
  fireInterval: number;
  magSize: number;
  maxReserve: number;
  reloadDuration: number;
  autoFire: boolean;
  recoilPitch: number;
  burnDps?: number;
  burnDuration?: number;
  maxRange?: number;
}

export interface KnifeSkinSpec {
  id: KnifeSkinId;
  name: string;
  shortDesc: string;
  price: number;
  swatch: string;
  bladeColor: string;
  handleColor: string;
  modelType: 'knife' | 'diamond_sword' | 'scissors';
  metalness: number;
  roughness: number;
}

export interface SupplySpec {
  id: SupplyId;
  name: string;
  shortDesc: string;
  price: number;
  amount: number;
}

export interface SkinSpec {
  id: SkinId;
  name: string;
  price: number;
  swatch: string;
  primaryColor: string;
  accentColor: string;
  metalColor: string;
  metalness: number;
  roughness: number;
}

export interface OutfitSpec {
  id: OutfitId;
  name: string;
  shortDesc: string;
  price: number;
  jacketColor: string;
  vestColor: string;
  pantsColor: string;
  gloveColor: string;
  visorColor: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m4a4: {
    id: 'm4a4',
    name: 'M4A4',
    shortDesc: 'Штурмовая винтовка · сбалансированная',
    slot: 'primary',
    slotKey: '1',
    price: 12,
    bodyDamage: 25,
    headDamage: 50,
    fireInterval: 0.095,
    magSize: 30,
    maxReserve: 90,
    reloadDuration: 1.15,
    autoFire: true,
    recoilPitch: 0.014,
  },
  akm47: {
    id: 'akm47',
    name: 'АКМ-47',
    shortDesc: 'Калибр 7.62 · высокий урон',
    slot: 'primary',
    slotKey: '1',
    price: 15,
    bodyDamage: 35,
    headDamage: 70,
    fireInterval: 0.125,
    magSize: 30,
    maxReserve: 90,
    reloadDuration: 1.3,
    autoFire: true,
    recoilPitch: 0.022,
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    shortDesc: 'Снайперская винтовка · прицел ПКМ',
    slot: 'primary',
    slotKey: '1',
    price: 25,
    bodyDamage: 240,
    headDamage: 276,
    fireInterval: 1.35,
    magSize: 10,
    maxReserve: 30,
    reloadDuration: 1.85,
    autoFire: false,
    recoilPitch: 0.038,
  },
  negev: {
    id: 'negev',
    name: 'Negev',
    shortDesc: 'Пулемёт на 150 патронов · сверхвысокий темп',
    slot: 'primary',
    slotKey: '1',
    price: 22,
    bodyDamage: 25,
    headDamage: 29,
    fireInterval: 0.068,
    magSize: 150,
    maxReserve: 300,
    reloadDuration: 2.35,
    autoFire: true,
    recoilPitch: 0.009,
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Огнемёт',
    shortDesc: 'Урон 35 + поджигает (10 урона/с)',
    slot: 'primary',
    slotKey: '1',
    price: 20,
    bodyDamage: 35,
    headDamage: 41,
    fireInterval: 0.22,
    magSize: 60,
    maxReserve: 180,
    reloadDuration: 1.6,
    autoFire: true,
    recoilPitch: 0.005,
    burnDps: 10,
    burnDuration: 4.0,
    maxRange: 11.5,
  },
  pistol: {
    id: 'pistol',
    name: 'Пистолет',
    shortDesc: 'Стартовое оружие (слот 2) · быстрая перезарядка',
    slot: 'secondary',
    slotKey: '2',
    price: 0,
    bodyDamage: 34,
    headDamage: 68,
    fireInterval: 0.2,
    magSize: 15,
    maxReserve: 60,
    reloadDuration: 0.75,
    autoFire: false,
    recoilPitch: 0.018,
  },
  knife: {
    id: 'knife',
    name: 'Нож',
    shortDesc: 'Ближний бой (слот 3) · урон 50',
    slot: 'melee',
    slotKey: '3',
    isMelee: true,
    price: 0,
    bodyDamage: 50,
    headDamage: 50,
    fireInterval: 0.42,
    magSize: 0,
    maxReserve: 0,
    reloadDuration: 0,
    autoFire: false,
    recoilPitch: 0.006,
    maxRange: 2.85,
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.m4a4,
  WEAPONS.akm47,
  WEAPONS.awp,
  WEAPONS.negev,
  WEAPONS.flamethrower,
  WEAPONS.pistol,
  WEAPONS.knife,
];

export const PRIMARY_WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.m4a4,
  WEAPONS.akm47,
  WEAPONS.awp,
  WEAPONS.negev,
  WEAPONS.flamethrower,
];

export const KNIFE_SKINS: Record<KnifeSkinId, KnifeSkinSpec> = {
  classic: {
    id: 'classic',
    name: 'Стальной нож',
    shortDesc: 'Классический серый клинок · урон 50',
    price: 0,
    swatch: '#94a3b8',
    bladeColor: '#cbd5e1',
    handleColor: '#1e293b',
    modelType: 'knife',
    metalness: 0.85,
    roughness: 0.24,
  },
  crimson_blade: {
    id: 'crimson_blade',
    name: 'Алый клинок',
    shortDesc: 'Красный тактический нож · урон 50',
    price: 10,
    swatch: '#dc2626',
    bladeColor: '#dc2626',
    handleColor: '#18181b',
    modelType: 'knife',
    metalness: 0.72,
    roughness: 0.28,
  },
  emerald_blade: {
    id: 'emerald_blade',
    name: 'Изумрудный нож',
    shortDesc: 'Зелёный глянцевый клинок · урон 50',
    price: 15,
    swatch: '#10b981',
    bladeColor: '#10b981',
    handleColor: '#064e3b',
    modelType: 'knife',
    metalness: 0.72,
    roughness: 0.25,
  },
  sapphire_blade: {
    id: 'sapphire_blade',
    name: 'Сапфировый клинок',
    shortDesc: 'Синий анодированный нож · урон 50',
    price: 20,
    swatch: '#2563eb',
    bladeColor: '#3b82f6',
    handleColor: '#0f172a',
    modelType: 'knife',
    metalness: 0.78,
    roughness: 0.22,
  },
  gold_blade: {
    id: 'gold_blade',
    name: 'Золотой нож',
    shortDesc: 'Зеркальное золото · урон 50',
    price: 35,
    swatch: '#eab308',
    bladeColor: '#facc15',
    handleColor: '#451a03',
    modelType: 'knife',
    metalness: 0.92,
    roughness: 0.18,
  },
  school_scissors: {
    id: 'school_scissors',
    name: 'Школьные ножницы',
    shortDesc: 'Два стальных лезвия и красные кольца · урон 50',
    price: 25,
    swatch: '#ef4444',
    bladeColor: '#e2e8f0',
    handleColor: '#ef4444',
    modelType: 'scissors',
    metalness: 0.88,
    roughness: 0.22,
  },
  diamond_sword: {
    id: 'diamond_sword',
    name: 'Алмазный меч (Майнкрафт)',
    shortDesc: 'Пиксельный алмазный меч · урон 50',
    price: 40,
    swatch: '#22d3ee',
    bladeColor: '#22d3ee',
    handleColor: '#78350f',
    modelType: 'diamond_sword',
    metalness: 0.35,
    roughness: 0.42,
  },
};

export const KNIFE_SKIN_LIST: KnifeSkinSpec[] = [
  KNIFE_SKINS.classic,
  KNIFE_SKINS.crimson_blade,
  KNIFE_SKINS.emerald_blade,
  KNIFE_SKINS.sapphire_blade,
  KNIFE_SKINS.gold_blade,
  KNIFE_SKINS.school_scissors,
  KNIFE_SKINS.diamond_sword,
];

export const SUPPLIES: Record<SupplyId, SupplySpec> = {
  helmet: {
    id: 'helmet',
    name: 'Каска',
    shortDesc: 'Добавляет +10 ед. к шкале брони',
    price: 8,
    amount: 10,
  },
  vest: {
    id: 'vest',
    name: 'Бронежилет',
    shortDesc: 'Добавляет +40 ед. к шкале брони',
    price: 18,
    amount: 40,
  },
  medkit: {
    id: 'medkit',
    name: 'Аптечка',
    shortDesc: 'Восстанавливает +30 HP здоровья',
    price: 10,
    amount: 30,
  },
};

export const SUPPLY_LIST: SupplySpec[] = [
  SUPPLIES.helmet,
  SUPPLIES.vest,
  SUPPLIES.medkit,
];

export const SKINS: Record<SkinId, SkinSpec> = {
  standard: {
    id: 'standard',
    name: 'Стандарт',
    price: 0,
    swatch: '#2c313a',
    primaryColor: '#2c313a',
    accentColor: '#7a705a',
    metalColor: '#1f252e',
    metalness: 0.74,
    roughness: 0.36,
  },
  desert: {
    id: 'desert',
    name: 'Песчаный шторм',
    price: 10,
    swatch: '#c29b61',
    primaryColor: '#b9935a',
    accentColor: '#6d573a',
    metalColor: '#4a3d2c',
    metalness: 0.35,
    roughness: 0.58,
  },
  emerald: {
    id: 'emerald',
    name: 'Изумрудный лес',
    price: 20,
    swatch: '#15803d',
    primaryColor: '#166534',
    accentColor: '#34d399',
    metalColor: '#1e293b',
    metalness: 0.65,
    roughness: 0.32,
  },
  crimson: {
    id: 'crimson',
    name: 'Багровый закат',
    price: 35,
    swatch: '#b91c1c',
    primaryColor: '#991b1b',
    accentColor: '#f87171',
    metalColor: '#18181b',
    metalness: 0.78,
    roughness: 0.28,
  },
  gold: {
    id: 'gold',
    name: 'Золотой слиток',
    price: 50,
    swatch: '#eab308',
    primaryColor: '#d4a017',
    accentColor: '#fef08a',
    metalColor: '#926c15',
    metalness: 0.92,
    roughness: 0.2,
  },
};

export const SKIN_LIST: SkinSpec[] = [
  SKINS.standard,
  SKINS.desert,
  SKINS.emerald,
  SKINS.crimson,
  SKINS.gold,
];

export const OUTFITS: Record<OutfitId, OutfitSpec> = {
  recruit: {
    id: 'recruit',
    name: 'Форма курсанта',
    shortDesc: 'Стандартный тактический комплект',
    price: 0,
    jacketColor: '#4b5563',
    vestColor: '#1e293b',
    pantsColor: '#1f2937',
    gloveColor: '#111827',
    visorColor: '#94a3b8',
  },
  swat: {
    id: 'swat',
    name: 'Штурмовик SWAT',
    shortDesc: 'Синяя форма и тяжёлая разгрузка',
    price: 15,
    jacketColor: '#1d4ed8',
    vestColor: '#0f172a',
    pantsColor: '#1e293b',
    gloveColor: '#090d16',
    visorColor: '#38bdf8',
  },
  urban: {
    id: 'urban',
    name: 'Городской камуфляж',
    shortDesc: 'Светло-серый китель и стальной визор',
    price: 25,
    jacketColor: '#94a3b8',
    vestColor: '#334155',
    pantsColor: '#475569',
    gloveColor: '#1e293b',
    visorColor: '#e2e8f0',
  },
  medic: {
    id: 'medic',
    name: 'Полевой медик',
    shortDesc: 'Белая куртка с алыми перчатками',
    price: 30,
    jacketColor: '#e2e8f0',
    vestColor: '#0f766e',
    pantsColor: '#1e293b',
    gloveColor: '#b91c1c',
    visorColor: '#f87171',
  },
  specops: {
    id: 'specops',
    name: 'Спецназ «Тень»',
    shortDesc: 'Чёрный костюм с алой окантовкой',
    price: 45,
    jacketColor: '#18181b',
    vestColor: '#27272a',
    pantsColor: '#09090b',
    gloveColor: '#7f1d1d',
    visorColor: '#ef4444',
  },
  golden: {
    id: 'golden',
    name: 'Элитный коммандос',
    shortDesc: 'Графитовый костюм с золотой бронёй',
    price: 65,
    jacketColor: '#292524',
    vestColor: '#ca8a04',
    pantsColor: '#1c1917',
    gloveColor: '#a16207',
    visorColor: '#fde047',
  },
};

export const OUTFIT_LIST: OutfitSpec[] = [
  OUTFITS.recruit,
  OUTFITS.swat,
  OUTFITS.urban,
  OUTFITS.medic,
  OUTFITS.specops,
  OUTFITS.golden,
];

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  color: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponId: WeaponId;
  skinId: SkinId;
  outfitId: OutfitId;
  knifeSkinId: KnifeSkinId;
  hp: number;
  armor: number;
  burning?: boolean;
  alive: boolean;
  kills: number;
}

export interface ServerZombieSnapshot {
  id: number;
  kind: ZombieKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  active: boolean;
  dying: boolean;
  attackAnim: number;
  hitFlash: boolean;
  burning?: boolean;
}

export interface ServerTraderSnapshot {
  present: boolean;
  timeRemaining: number;
}

export interface ServerCrateSnapshot {
  id: number;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export type ClientToServerMessage =
  | { type: 'join'; roomId: string; name: string; mapId: MapId; mpMode: MpMode }
  | {
      type: 'state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      weaponId: WeaponId;
      skinId: SkinId;
      outfitId: OutfitId;
      knifeSkinId: KnifeSkinId;
    }
  | {
      type: 'shoot';
      ox: number;
      oy: number;
      oz: number;
      tx: number;
      ty: number;
      tz: number;
      hitWorld: boolean;
      hitFlesh: boolean;
      weaponId: WeaponId;
    }
  | {
      type: 'hit_zombie';
      zombieId: number;
      isHead: boolean;
      weaponId: WeaponId;
    }
  | {
      type: 'hit_player';
      targetPlayerId: string;
      isHead: boolean;
      weaponId: WeaponId;
    }
  | {
      type: 'throw_grenade';
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | { type: 'use_crate'; crateId: number }
  | { type: 'buy_weapon'; weaponId: WeaponId }
  | { type: 'buy_supply'; supplyId: SupplyId }
  | { type: 'buy_skin'; skinId: SkinId }
  | { type: 'equip_weapon'; weaponId: WeaponId }
  | { type: 'equip_skin'; skinId: SkinId }
  | { type: 'buy_outfit'; outfitId: OutfitId }
  | { type: 'equip_outfit'; outfitId: OutfitId }
  | { type: 'buy_knife_skin'; knifeSkinId: KnifeSkinId }
  | { type: 'equip_knife_skin'; knifeSkinId: KnifeSkinId };

export type ServerToClientMessage =
  | {
      type: 'welcome';
      playerId: string;
      roomId: string;
      mapId: MapId;
      mpMode: MpMode;
      team: TeamId;
      name: string;
      color: string;
      hp: number;
      armor: number;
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
      players: RemotePlayerSnapshot[];
      zombies: ServerZombieSnapshot[];
      trader: ServerTraderSnapshot;
      crates: ServerCrateSnapshot[];
    }
  | {
      type: 'room_full';
      message: string;
    }
  | {
      type: 'world_state';
      players: RemotePlayerSnapshot[];
      zombies: ServerZombieSnapshot[];
      trader: ServerTraderSnapshot;
      crates: ServerCrateSnapshot[];
    }
  | {
      type: 'fx_shot';
      playerId: string;
      ox: number;
      oy: number;
      oz: number;
      tx: number;
      ty: number;
      tz: number;
      hitWorld: boolean;
      hitFlesh: boolean;
      weaponId?: WeaponId;
    }
  | {
      type: 'fx_grenade';
      playerId: string;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | {
      type: 'player_damaged';
      playerId: string;
      hp: number;
      armor: number;
      respawned: boolean;
      x: number;
      y: number;
      z: number;
      yaw?: number;
    }
  | {
      type: 'economy_sync';
      coins: number;
      kills: number;
      hp: number;
      armor: number;
      unlockedWeapons: WeaponId[];
      equippedWeapon: WeaponId;
      unlockedSkins: SkinId[];
      equippedSkin: SkinId;
      unlockedOutfits: OutfitId[];
      equippedOutfit: OutfitId;
      unlockedKnifeSkins: KnifeSkinId[];
      equippedKnifeSkin: KnifeSkinId;
    }
  | {
      type: 'zombie_killed';
      zombieId: number;
      killerId: string;
      killerName: string;
    }
  | {
      type: 'player_killed';
      victimId: string;
      victimName: string;
      killerId: string;
      killerName: string;
    };
