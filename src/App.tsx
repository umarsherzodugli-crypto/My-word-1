import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crosshair,
  Eye,
  Grid,
  Home,
  Menu,
  Moon,
  Mountain,
  RotateCcw,
  Store,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameMenuModal, type MenuTab } from './components/GameMenuModal';
import { HomeScreen } from './components/HomeScreen';
import { TraderModal } from './components/TraderModal';
import {
  type CameraPreset,
  type LightingMode,
  MapViewport,
  type MultiplayerActionBridge,
  type PlayerHudState,
  type SoloActionBridge,
  type ViewMode,
} from './scene/MapViewport';
import { SHOP_POS } from './shared/mapConstants';
import {
  type DeviceMode,
  type GameMode,
  KNIFE_SKINS,
  type KnifeSkinId,
  MAPS,
  MAX_PLAYER_ARMOR,
  MAX_PLAYER_HEALTH,
  type MapId,
  type MpMode,
  OUTFITS,
  type OutfitId,
  PRIMARY_WEAPON_LIST,
  type RemotePlayerSnapshot,
  SKINS,
  SUPPLIES,
  type SkinId,
  type SupplyId,
  WEAPONS,
  type WeaponId,
} from './shared/mpProtocol';

function getInitialDeviceMode(): DeviceMode {
  try {
    const saved = localStorage.getItem('fps_device_mode');
    if (saved === 'pc' || saved === 'mobile') return saved;
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches) {
    return 'mobile';
  }
  return 'pc';
}

function getInitialRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  return raw && raw.trim() ? raw.trim().slice(0, 24) : 'arena-1';
}

function getInitialMapId(): MapId {
  const params = new URLSearchParams(window.location.search);
  const m = params.get('map');
  if (m === 'mirage' || m === 'minecraft' || m === 'school') return m;
  return 'hills';
}

function getInitialMpMode(): MpMode {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode === 'ffa' || mode === '5v5') return mode;
  return 'zombies';
}

function getInitialPlayerName(): string {
  try {
    const saved = localStorage.getItem('fps_player_name');
    if (saved && saved.trim()) return saved.trim().slice(0, 18);
  } catch {
    // Ignore storage errors in sandboxed contexts
  }
  return `Боец-${Math.floor(10 + Math.random() * 89)}`;
}

export default function App() {
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [gameMode, setGameMode] = useState<GameMode>('solo');
  const [mpMode, setMpMode] = useState<MpMode>(getInitialMpMode);
  const [selectedMap, setSelectedMap] = useState<MapId>(getInitialMapId);

  const [viewMode, setViewMode] = useState<ViewMode>('fps');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [respawnTrigger, setRespawnTrigger] = useState(0);
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [showGrid, setShowGrid] = useState(false);
  const [muted, setMuted] = useState(false);
  const [shopSelected, setShopSelected] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  // Progression, Skins, Weapons & Settings (Spawns with Pistol on Slot 2 + Knife on Slot 3)
  const [coins, setCoins] = useState(0);
  const [unlockedWeapons, setUnlockedWeapons] = useState<WeaponId[]>(['pistol', 'knife']);
  const [equippedWeapon, setEquippedWeapon] = useState<WeaponId>('pistol');
  const [equippedPrimaryWeapon, setEquippedPrimaryWeapon] = useState<WeaponId | null>(null);
  const [unlockedSkins, setUnlockedSkins] = useState<SkinId[]>(['standard']);
  const [equippedSkin, setEquippedSkin] = useState<SkinId>('standard');
  const [unlockedOutfits, setUnlockedOutfits] = useState<OutfitId[]>(['recruit']);
  const [equippedOutfit, setEquippedOutfit] = useState<OutfitId>('recruit');
  const [unlockedKnifeSkins, setUnlockedKnifeSkins] = useState<KnifeSkinId[]>(['classic']);
  const [equippedKnifeSkin, setEquippedKnifeSkin] = useState<KnifeSkinId>('classic');
  const [sensitivity, setSensitivity] = useState(1.0);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(getInitialDeviceMode);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<MenuTab>('skins');
  const [traderOpen, setTraderOpen] = useState(false);

  const handleDeviceModeChange = (mode: DeviceMode) => {
    setDeviceMode(mode);
    try {
      localStorage.setItem('fps_device_mode', mode);
    } catch {
      // Ignore storage errors
    }
  };

  // Multiplayer room & players state
  const [roomId, setRoomId] = useState<string>(getInitialRoomId);
  const [playerName, setPlayerName] = useState<string>(getInitialPlayerName);
  const [mpStatus, setMpStatus] = useState<'connecting' | 'connected' | 'reconnecting'>(
    'connecting',
  );
  const [mpPlayers, setMpPlayers] = useState<RemotePlayerSnapshot[]>([]);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const mpBridgeRef = useRef<MultiplayerActionBridge | null>(null);
  const soloBridgeRef = useRef<SoloActionBridge | null>(null);

  const [hud, setHud] = useState<PlayerHudState>({
    health: MAX_PLAYER_HEALTH,
    maxHealth: MAX_PLAYER_HEALTH,
    armor: 0,
    maxArmor: MAX_PLAYER_ARMOR,
    burning: false,
    weaponId: 'pistol',
    weaponName: WEAPONS.pistol.name,
    ammo: WEAPONS.pistol.magSize,
    magSize: WEAPONS.pistol.magSize,
    reserveAmmo: WEAPONS.pistol.maxReserve,
    maxReserveAmmo: WEAPONS.pistol.maxReserve,
    grenades: 3,
    maxGrenades: 3,
    reloading: false,
    nearAmmoCrate: false,
    traderPresent: false,
    nearTrader: false,
    traderTimeLeft: 0,
  });

  const cameraOptions: Array<{
    id: CameraPreset;
    label: string;
    icon: typeof Compass;
  }> = [
    { id: 'overview', label: 'Общий вид', icon: Compass },
    {
      id: 'shop',
      label:
        selectedMap === 'mirage'
          ? 'Мид'
          : selectedMap === 'minecraft'
            ? 'Дом'
            : selectedMap === 'school'
              ? 'Столовая'
              : 'Магазин',
      icon: Store,
    },
    {
      id: 'hills',
      label:
        selectedMap === 'mirage'
          ? 'Плент A'
          : selectedMap === 'minecraft'
            ? 'Башня'
            : selectedMap === 'school'
              ? 'Классы'
              : 'Холмы',
      icon: Mountain,
    },
    { id: 'top', label: 'Сверху', icon: Grid },
  ];

  const selectPreset = (preset: CameraPreset) => {
    setViewMode('orbit');
    setCameraPreset(preset);
    setCameraTrigger((prev) => prev + 1);
    setShopSelected(preset === 'shop');
  };

  const startGame = (mode: GameMode) => {
    setGameMode(mode);
    setViewMode('fps');
    setShopSelected(false);
    setMenuOpen(false);
    setTraderOpen(false);
    setMpPlayers([]);
    setLocalPlayerId(null);
    if (mode === 'multiplayer') {
      setMpStatus('connecting');
      setUnlockedWeapons(['pistol', 'knife']);
      setEquippedWeapon('pistol');
      setEquippedPrimaryWeapon(null);
      setUnlockedKnifeSkins(['classic']);
      setEquippedKnifeSkin('classic');
    }
    try {
      localStorage.setItem('fps_player_name', playerName.trim() || 'Боец');
    } catch {
      // Ignore storage errors
    }
    setScreen('game');
  };

  const exitToHome = () => {
    setMenuOpen(false);
    setTraderOpen(false);
    setScreen('home');
  };

  const handleZombieKilled = useCallback((count = 1) => {
    setCoins((prev) => prev + count * 5);
  }, []);

  const handleEconomySync = useCallback(
    (sync: {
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
    }) => {
      setCoins(sync.coins);
      setUnlockedWeapons(sync.unlockedWeapons);
      setEquippedWeapon(sync.equippedWeapon);
      if (WEAPONS[sync.equippedWeapon]?.slot === 'primary') {
        setEquippedPrimaryWeapon(sync.equippedWeapon);
      } else {
        setEquippedPrimaryWeapon((prev) => {
          if (prev && sync.unlockedWeapons.includes(prev)) return prev;
          const firstPrimary = PRIMARY_WEAPON_LIST.find((w) =>
            sync.unlockedWeapons.includes(w.id),
          );
          return firstPrimary ? firstPrimary.id : null;
        });
      }
      setUnlockedSkins(sync.unlockedSkins);
      setEquippedSkin(sync.equippedSkin);
      setUnlockedOutfits(sync.unlockedOutfits);
      setEquippedOutfit(sync.equippedOutfit);
      setUnlockedKnifeSkins(sync.unlockedKnifeSkins);
      setEquippedKnifeSkin(sync.equippedKnifeSkin);
    },
    [],
  );

  const handleMpPlayersChange = useCallback(
    (players: RemotePlayerSnapshot[], myId: string | null) => {
      setMpPlayers(players);
      setLocalPlayerId(myId);
    },
    [],
  );

  const handleBuyOrEquipSkin = (skinId: SkinId) => {
    if (unlockedSkins.includes(skinId)) {
      setEquippedSkin(skinId);
      mpBridgeRef.current?.equipSkin(skinId);
      return;
    }
    const price = SKINS[skinId].price;
    if (coins >= price) {
      setCoins((prev) => prev - price);
      setUnlockedSkins((prev) => [...prev, skinId]);
      setEquippedSkin(skinId);
      mpBridgeRef.current?.buySkin(skinId);
    }
  };

  const handleBuyOrEquipOutfit = (outfitId: OutfitId) => {
    if (unlockedOutfits.includes(outfitId)) {
      setEquippedOutfit(outfitId);
      mpBridgeRef.current?.equipOutfit(outfitId);
      return;
    }
    const price = OUTFITS[outfitId].price;
    if (coins >= price) {
      setCoins((prev) => prev - price);
      setUnlockedOutfits((prev) => [...prev, outfitId]);
      setEquippedOutfit(outfitId);
      mpBridgeRef.current?.buyOutfit(outfitId);
    }
  };

  const handleBuyOrEquipKnifeSkin = (knifeSkinId: KnifeSkinId) => {
    if (unlockedKnifeSkins.includes(knifeSkinId)) {
      setEquippedKnifeSkin(knifeSkinId);
      mpBridgeRef.current?.equipKnifeSkin(knifeSkinId);
      return;
    }
    const price = KNIFE_SKINS[knifeSkinId].price;
    if (coins >= price) {
      setCoins((prev) => prev - price);
      setUnlockedKnifeSkins((prev) => [...prev, knifeSkinId]);
      setEquippedKnifeSkin(knifeSkinId);
      mpBridgeRef.current?.buyKnifeSkin(knifeSkinId);
    }
  };

  const handleBuyOrEquipWeapon = (weaponId: WeaponId) => {
    if (unlockedWeapons.includes(weaponId)) {
      setEquippedWeapon(weaponId);
      if (WEAPONS[weaponId]?.slot === 'primary') {
        setEquippedPrimaryWeapon(weaponId);
      }
      mpBridgeRef.current?.equipWeapon(weaponId);
      return;
    }
    const price = WEAPONS[weaponId].price;
    if (coins >= price) {
      setCoins((prev) => prev - price);
      setUnlockedWeapons((prev) => [...prev, weaponId]);
      setEquippedWeapon(weaponId);
      if (WEAPONS[weaponId]?.slot === 'primary') {
        setEquippedPrimaryWeapon(weaponId);
      }
      mpBridgeRef.current?.buyWeapon(weaponId);
    }
  };

  const handleBuySupply = (supplyId: SupplyId) => {
    const spec = SUPPLIES[supplyId];
    if (!spec || coins < spec.price) return;
    if (supplyId === 'helmet' || supplyId === 'vest') {
      if (hud.armor >= MAX_PLAYER_ARMOR) return;
    } else if (supplyId === 'medkit') {
      if (hud.health >= MAX_PLAYER_HEALTH) return;
    }
    if (gameMode === 'multiplayer') {
      mpBridgeRef.current?.buySupply(supplyId);
    } else if (soloBridgeRef.current?.applySupply(supplyId)) {
      setCoins((prev) => prev - spec.price);
    }
  };

  const handleSelectWeapon = useCallback(
    (weaponId: WeaponId) => {
      if (unlockedWeapons.includes(weaponId)) {
        setEquippedWeapon(weaponId);
        if (WEAPONS[weaponId]?.slot === 'primary') {
          setEquippedPrimaryWeapon(weaponId);
        }
        mpBridgeRef.current?.equipWeapon(weaponId);
      }
    },
    [unlockedWeapons],
  );

  const handleSelectSlot = useCallback(
    (slot: 1 | 2 | 3) => {
      if (slot === 2) {
        if (unlockedWeapons.includes('pistol')) {
          handleSelectWeapon('pistol');
        }
        return;
      }
      if (slot === 3) {
        if (unlockedWeapons.includes('knife')) {
          handleSelectWeapon('knife');
        }
        return;
      }
      const ownedPrimaries = PRIMARY_WEAPON_LIST.map((w) => w.id).filter((id) =>
        unlockedWeapons.includes(id),
      );
      if (ownedPrimaries.length === 0) return;

      const currentIdx = ownedPrimaries.indexOf(equippedWeapon);
      let target: WeaponId;
      if (currentIdx !== -1 && ownedPrimaries.length > 1) {
        target = ownedPrimaries[(currentIdx + 1) % ownedPrimaries.length];
      } else if (equippedPrimaryWeapon && ownedPrimaries.includes(equippedPrimaryWeapon)) {
        target = equippedPrimaryWeapon;
      } else {
        target = ownedPrimaries[0];
      }
      handleSelectWeapon(target);
    },
    [unlockedWeapons, equippedWeapon, equippedPrimaryWeapon, handleSelectWeapon],
  );

  const handleJoinRoom = (nextRoom: string, nextName: string, nextMpMode?: MpMode) => {
    setRoomId(nextRoom);
    setPlayerName(nextName);
    if (nextMpMode && nextMpMode !== mpMode) {
      setMpMode(nextMpMode);
    }
    try {
      localStorage.setItem('fps_player_name', nextName);
    } catch {
      // Ignore storage errors
    }
    if (!nextMpMode || nextMpMode === mpMode) {
      mpBridgeRef.current?.switchRoom(nextRoom, nextName, nextMpMode);
    }
  };

  const handleOpenTrader = useCallback(() => {
    setMenuOpen(false);
    setTraderOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (isTyping) {
        if (e.code === 'Escape') {
          setMenuOpen(false);
          setTraderOpen(false);
        }
        return;
      }

      if (screen === 'game' && e.code === 'KeyH' && !menuOpen && !traderOpen) {
        setControlsCollapsed((prev) => !prev);
      } else if (screen === 'game' && e.code === 'KeyM' && !e.repeat) {
        setTraderOpen(false);
        setMenuOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        if (traderOpen) setTraderOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, menuOpen, traderOpen]);

  return (
    <div className="min-h-screen w-full bg-[#F1F3F5] text-slate-900 flex flex-col items-center justify-between px-4 py-5 sm:py-7">
      {screen === 'home' ? (
        <main className="w-full flex-1 flex flex-col items-center justify-center">
          <HomeScreen
            coins={coins}
            deviceMode={deviceMode}
            selectedMap={selectedMap}
            onSelectMap={setSelectedMap}
            mpMode={mpMode}
            onSelectMpMode={setMpMode}
            roomId={roomId}
            playerName={playerName}
            onRoomChange={setRoomId}
            onPlayerNameChange={setPlayerName}
            onStartSolo={() => startGame('solo')}
            onStartMultiplayer={() => startGame('multiplayer')}
            onOpenSkins={() => {
              setMenuTab('skins');
              setMenuOpen(true);
            }}
            onOpenSettings={() => {
              setMenuTab('settings');
              setMenuOpen(true);
            }}
          />
        </main>
      ) : (
        <>
          {/* Compact Header above the 600x600 viewport */}
          <header className="w-full max-w-[600px] flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-baseline gap-2.5">
              <button
                type="button"
                onClick={exitToHome}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Главный экран"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Главная</span>
              </button>
              <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
                {MAPS[selectedMap].name}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {gameMode === 'multiplayer' && (
                <button
                  type="button"
                  onClick={() => {
                    setTraderOpen(false);
                    setMenuTab('multiplayer');
                    setMenuOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title={`Комната: ${roomId}`}
                >
                  <Users className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span className="font-mono-tabular">
                    {mpStatus === 'connected' ? `${mpPlayers.length || 1} онл.` : 'Сеть...'}
                  </span>
                </button>
              )}

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-amber-700 font-mono-tabular shadow-2xs whitespace-nowrap shrink-0">
                <Coins className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>{coins} монет</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTraderOpen(false);
                  if (menuTab === 'multiplayer' && gameMode === 'solo') {
                    setMenuTab('skins');
                  }
                  setMenuOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600"
              >
                <Menu className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Меню [M]</span>
              </button>
            </div>
          </header>

          {/* Main 600x600 3D Map Frame */}
          <main className="w-full flex flex-col items-center justify-center my-auto">
            <MapViewport
              key={`${gameMode}-${selectedMap}-${mpMode}`}
              gameMode={gameMode}
              mpMode={mpMode}
              mapId={selectedMap}
              viewMode={viewMode}
              cameraPreset={cameraPreset}
              cameraTrigger={cameraTrigger}
              respawnTrigger={respawnTrigger}
              lightingMode={lightingMode}
              showGrid={showGrid}
              muted={muted}
              equippedWeapon={equippedWeapon}
              equippedPrimaryWeapon={equippedPrimaryWeapon}
              unlockedWeapons={unlockedWeapons}
              equippedSkin={equippedSkin}
              equippedOutfit={equippedOutfit}
              equippedKnifeSkin={equippedKnifeSkin}
              sensitivity={sensitivity}
              deviceMode={deviceMode}
              paused={menuOpen || traderOpen}
              coins={coins}
              roomId={roomId}
              playerName={playerName}
              onHudChange={setHud}
              onShopSelect={(selected) => setShopSelected(selected)}
              onPresetSync={(preset) => setCameraPreset(preset)}
              onZombieKilled={handleZombieKilled}
              onSelectWeapon={handleSelectWeapon}
              onSelectSlot={handleSelectSlot}
              onOpenTrader={handleOpenTrader}
              onMpStatusChange={setMpStatus}
              onMpPlayersChange={handleMpPlayersChange}
              onEconomySync={handleEconomySync}
              onMpBridgeReady={(bridge) => {
                mpBridgeRef.current = bridge;
              }}
              onSoloBridgeReady={(bridge) => {
                soloBridgeRef.current = bridge;
              }}
            />

            {/* Status & Controls Legend directly below the 600x600 viewport */}
            <div className="w-full max-w-[600px] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              {viewMode === 'fps' ? (
                <>
                  <span>
                    {deviceMode === 'mobile'
                      ? 'Джойстик — движение · Свайп — обзор · Слоты 1–3 сверху'
                      : 'WASD · ЛКМ удар/огонь · R крутить нож/прз · 1-3 слоты · G граната · E торговец'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-800 whitespace-nowrap shrink-0">
                    Броня {hud.armor} · HP {hud.health} · {hud.weaponName}
                    {WEAPONS[hud.weaponId]?.isMelee ? ' (50)' : ` ${hud.ammo}/${hud.reserveAmmo}`}
                  </span>
                </>
              ) : shopSelected ? (
                <>
                  <div className="flex items-center gap-2 text-slate-700 font-medium">
                    <span>Выбран объект: Магазин</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-slate-500">
                      X {SHOP_POS.x.toFixed(1)}, Z {SHOP_POS.z.toFixed(1)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectPreset('overview')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Вернуться к обзору</span>
                  </button>
                </>
              ) : (
                <span>ЛКМ — вращение · Колёсико — масштаб · ПКМ — сдвиг</span>
              )}
            </div>
          </main>

          {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
          <footer className="w-full max-w-[820px] pt-4 flex flex-col items-center">
            <button
              type="button"
              onClick={() => setControlsCollapsed((prev) => !prev)}
              aria-expanded={!controlsCollapsed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 border-b-0 rounded-t-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              {controlsCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Показать панель</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Скрыть панель</span>
                </>
              )}
            </button>

            {!controlsCollapsed && (
              <div className="w-full bg-white border border-slate-200 rounded-xl shadow-sm p-2.5 flex flex-wrap items-center justify-between gap-2.5">
                {/* Primary View Mode Switch: First-Person vs Map Overview */}
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg"
                    role="group"
                    aria-label="Режим камеры"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('fps');
                        setShopSelected(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                        viewMode === 'fps'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>От 1-го лица</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('orbit')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                        viewMode === 'orbit'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Обзор карты</span>
                    </button>
                  </div>

                  {viewMode === 'orbit' ? (
                    <div
                      className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg"
                      role="group"
                      aria-label="Ракурсы камеры"
                    >
                      {cameraOptions.map((opt) => {
                        const Icon = opt.icon;
                        const isActive = cameraPreset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectPreset(opt.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                              isActive
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRespawnTrigger((prev) => prev + 1)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>На старт</span>
                    </button>
                  )}
                </div>

                {/* Scene Controls: Day/Sunset, Audio & Topo Grid */}
                <div className="flex items-center gap-2">
                  <div
                    className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg"
                    role="group"
                    aria-label="Освещение"
                  >
                    <button
                      type="button"
                      onClick={() => setLightingMode('day')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                        lightingMode === 'day'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>День</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightingMode('sunset')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                        lightingMode === 'sunset'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Закат</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMuted((prev) => !prev)}
                    aria-pressed={muted}
                    title={muted ? 'Включить звук' : 'Выключить звук'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                      muted
                        ? 'bg-slate-100 text-slate-500 border-slate-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Звук</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGrid((prev) => !prev)}
                    aria-pressed={showGrid}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                      showGrid
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Сетка</span>
                  </button>
                </div>
              </div>
            )}
          </footer>
        </>
      )}

      {/* Menu Modal (Skins, Multiplayer & Settings — available on Home & In-Game) */}
      <GameMenuModal
        open={menuOpen}
        activeTab={menuTab}
        onTabChange={setMenuTab}
        onClose={() => setMenuOpen(false)}
        coins={coins}
        unlockedSkins={unlockedSkins}
        equippedSkin={equippedSkin}
        onBuyOrEquipSkin={handleBuyOrEquipSkin}
        unlockedOutfits={unlockedOutfits}
        equippedOutfit={equippedOutfit}
        onBuyOrEquipOutfit={handleBuyOrEquipOutfit}
        unlockedKnifeSkins={unlockedKnifeSkins}
        equippedKnifeSkin={equippedKnifeSkin}
        onBuyOrEquipKnifeSkin={handleBuyOrEquipKnifeSkin}
        unlockedWeapons={unlockedWeapons}
        equippedWeapon={equippedWeapon}
        onSelectWeapon={handleSelectWeapon}
        sensitivity={sensitivity}
        onSensitivityChange={setSensitivity}
        deviceMode={deviceMode}
        onDeviceModeChange={handleDeviceModeChange}
        muted={muted}
        onToggleMute={() => setMuted((prev) => !prev)}
        lightingMode={lightingMode}
        onLightingChange={setLightingMode}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((prev) => !prev)}
        roomId={roomId}
        playerName={playerName}
        mpStatus={mpStatus}
        players={mpPlayers}
        localPlayerId={localPlayerId}
        showMultiplayerTab={screen === 'game' && gameMode === 'multiplayer'}
        mapId={selectedMap}
        mpMode={mpMode}
        onExitToHome={screen === 'game' ? exitToHome : undefined}
        onJoinRoom={handleJoinRoom}
      />

      {/* Traveling Trader Modal */}
      <TraderModal
        open={traderOpen}
        onClose={() => setTraderOpen(false)}
        coins={coins}
        health={hud.health}
        armor={hud.armor}
        unlockedWeapons={unlockedWeapons}
        equippedWeapon={equippedWeapon}
        onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
        onBuySupply={handleBuySupply}
      />
    </div>
  );
}
