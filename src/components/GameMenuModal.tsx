import { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Monitor,
  Palette,
  Sliders,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type DeviceMode,
  KNIFE_SKIN_LIST,
  type KnifeSkinId,
  MP_MODE_LIST,
  type MapId,
  type MpMode,
  OUTFIT_LIST,
  type OutfitId,
  SKIN_LIST,
  type RemotePlayerSnapshot,
  type SkinId,
  WEAPON_LIST,
  type WeaponId,
} from '../shared/mpProtocol';
import type { LightingMode } from '../scene/MapViewport';

export type MenuTab = 'skins' | 'multiplayer' | 'settings';

interface GameMenuModalProps {
  open: boolean;
  activeTab: MenuTab;
  onTabChange: (tab: MenuTab) => void;
  onClose: () => void;
  coins: number;
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  onBuyOrEquipSkin: (skinId: SkinId) => void;
  unlockedOutfits: OutfitId[];
  equippedOutfit: OutfitId;
  onBuyOrEquipOutfit: (outfitId: OutfitId) => void;
  unlockedKnifeSkins: KnifeSkinId[];
  equippedKnifeSkin: KnifeSkinId;
  onBuyOrEquipKnifeSkin: (knifeSkinId: KnifeSkinId) => void;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  onSelectWeapon: (weaponId: WeaponId) => void;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  deviceMode: DeviceMode;
  onDeviceModeChange: (mode: DeviceMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  lightingMode: LightingMode;
  onLightingChange: (mode: LightingMode) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  roomId: string;
  playerName: string;
  mpStatus: 'connecting' | 'connected' | 'reconnecting';
  players: RemotePlayerSnapshot[];
  localPlayerId: string | null;
  showMultiplayerTab?: boolean;
  mapId?: MapId;
  mpMode?: MpMode;
  onExitToHome?: () => void;
  onJoinRoom: (roomId: string, playerName: string, nextMpMode?: MpMode) => void;
}

export function GameMenuModal({
  open,
  activeTab,
  onTabChange,
  onClose,
  coins,
  unlockedSkins,
  equippedSkin,
  onBuyOrEquipSkin,
  unlockedOutfits,
  equippedOutfit,
  onBuyOrEquipOutfit,
  unlockedKnifeSkins,
  equippedKnifeSkin,
  onBuyOrEquipKnifeSkin,
  unlockedWeapons,
  equippedWeapon,
  onSelectWeapon,
  sensitivity,
  onSensitivityChange,
  deviceMode,
  onDeviceModeChange,
  muted,
  onToggleMute,
  lightingMode,
  onLightingChange,
  showGrid,
  onToggleGrid,
  roomId,
  playerName,
  mpStatus,
  players,
  localPlayerId,
  showMultiplayerTab = true,
  mapId = 'hills',
  mpMode = 'zombies',
  onExitToHome,
  onJoinRoom,
}: GameMenuModalProps) {
  const [draftRoom, setDraftRoom] = useState(roomId);
  const [draftName, setDraftName] = useState(playerName);
  const [draftMode, setDraftMode] = useState<MpMode>(mpMode);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const handleCopyInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', draftRoom.trim() || roomId);
    url.searchParams.set('map', mapId);
    url.searchParams.set('mode', draftMode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard might be restricted in sandboxed iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Меню игры"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-slate-900">Меню</h2>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 font-mono-tabular">
              <Coins className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>{coins} монет</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть меню"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-3.5">
          <div
            className={`grid ${showMultiplayerTab ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 bg-slate-100 rounded-lg`}
          >
            <button
              type="button"
              onClick={() => onTabChange('skins')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'skins'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Скины</span>
            </button>
            {showMultiplayerTab && (
              <button
                type="button"
                onClick={() => {
                  setDraftRoom(roomId);
                  setDraftName(playerName);
                  setDraftMode(mpMode);
                  onTabChange('multiplayer');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'multiplayer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Игроки ({players.length || 1})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onTabChange('settings')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Настройки</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-5 max-h-[68vh] overflow-y-auto">
          {activeTab === 'skins' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Скины для оружия
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    +5 монет за каждого зомби
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {SKIN_LIST.map((skin) => {
                    const isUnlocked = unlockedSkins.includes(skin.id);
                    const isEquipped = equippedSkin === skin.id;
                    const canAfford = coins >= skin.price;

                    return (
                      <div
                        key={skin.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-6 h-6 rounded-md border border-slate-300 shrink-0"
                            style={{ backgroundColor: skin.swatch }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {skin.name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono-tabular">
                              {isUnlocked
                                ? isEquipped
                                  ? 'Установлен'
                                  : 'Куплен'
                                : `${skin.price} монет`}
                            </p>
                          </div>
                        </div>

                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Активен</span>
                          </span>
                        ) : isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipSkin(skin.id)}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Надеть
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyOrEquipSkin(skin.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              canAfford
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Купить · {skin.price}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Knife Skins (All deal 50 damage) */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Скины для ножа (слот 3)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Урон всех ножей: 50
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {KNIFE_SKIN_LIST.map((kSkin) => {
                    const isUnlocked = unlockedKnifeSkins.includes(kSkin.id);
                    const isEquipped = equippedKnifeSkin === kSkin.id;
                    const canAfford = coins >= kSkin.price;

                    return (
                      <div
                        key={kSkin.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-6 h-6 rounded-md border border-slate-300 shrink-0 flex items-center justify-center text-[10px] font-bold text-white"
                            style={{ backgroundColor: kSkin.swatch }}
                            aria-hidden="true"
                          >
                            {kSkin.modelType === 'diamond_sword'
                              ? 'М'
                              : kSkin.modelType === 'scissors'
                                ? 'Н'
                                : ''}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {kSkin.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {kSkin.shortDesc} ·{' '}
                              <span className="font-mono-tabular">
                                {isUnlocked
                                  ? isEquipped
                                    ? 'Установлен'
                                    : 'Куплен'
                                  : `${kSkin.price} монет`}
                              </span>
                            </p>
                          </div>
                        </div>

                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Активен</span>
                          </span>
                        ) : isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipKnifeSkin(kSkin.id)}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Надеть
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyOrEquipKnifeSkin(kSkin.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              canAfford
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Купить · {kSkin.price}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Player Clothing / Outfits */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Одежда для игрока
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Меняет форму бойца и рукава
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {OUTFIT_LIST.map((outfit) => {
                    const isUnlocked = unlockedOutfits.includes(outfit.id);
                    const isEquipped = equippedOutfit === outfit.id;
                    const canAfford = coins >= outfit.price;

                    return (
                      <div
                        key={outfit.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-6 h-6 rounded-md border border-slate-300 shrink-0 overflow-hidden flex flex-col"
                            aria-hidden="true"
                          >
                            <span
                              className="h-1/2 w-full"
                              style={{ backgroundColor: outfit.jacketColor }}
                            />
                            <span
                              className="h-1/2 w-full"
                              style={{ backgroundColor: outfit.vestColor }}
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {outfit.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {outfit.shortDesc} ·{' '}
                              <span className="font-mono-tabular">
                                {isUnlocked
                                  ? isEquipped
                                    ? 'Надето'
                                    : 'Куплено'
                                  : `${outfit.price} монет`}
                              </span>
                            </p>
                          </div>
                        </div>

                        {isEquipped ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Активна</span>
                          </span>
                        ) : isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipOutfit(outfit.id)}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Надеть
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyOrEquipOutfit(outfit.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              canAfford
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Купить · {outfit.price}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Owned Weapons Switcher (Slots 1-3) */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Слоты оружия (1 — главное, 2 — пистолет, 3 — нож)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {WEAPON_LIST.map((w) => {
                    const owned = unlockedWeapons.includes(w.id);
                    const active = equippedWeapon === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => owned && onSelectWeapon(w.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left transition-colors whitespace-nowrap ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                            : owned
                              ? 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer'
                              : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">
                          [{w.slotKey}] {w.name}
                        </div>
                        <div className="text-[11px] opacity-80 truncate">
                          {owned ? (active ? 'В руках' : 'Выбрать') : 'У торговца'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'multiplayer' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Статус сети</span>
                  <span
                    className={`font-semibold ${
                      mpStatus === 'connected' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {mpStatus === 'connected'
                      ? 'Подключено к серверу'
                      : mpStatus === 'connecting'
                        ? 'Подключение...'
                        : 'Переподключение...'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="mp-player-name"
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Имя бойца
                    </label>
                    <input
                      id="mp-player-name"
                      type="text"
                      maxLength={18}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 bg-white focus:outline-2 focus:outline-emerald-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mp-room-id"
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Комната
                    </label>
                    <input
                      id="mp-room-id"
                      type="text"
                      maxLength={24}
                      value={draftRoom}
                      onChange={(e) => setDraftRoom(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 bg-white focus:outline-2 focus:outline-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {MP_MODE_LIST.map((m) => {
                    const active = draftMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDraftMode(m.id)}
                        className={`px-2 py-1.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer truncate ${
                          active
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {m.name}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onJoinRoom(
                        draftRoom.trim() || 'arena-1',
                        draftName.trim() || 'Боец',
                        draftMode,
                      )
                    }
                    className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Войти / Применить
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedLink ? 'Скопировано' : 'Ссылка'}</span>
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2">
                  Игроки в комнате «{roomId}»
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {players.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-slate-500">
                      Ожидание синхронизации...
                    </div>
                  ) : (
                    players.map((p) => {
                      const isSelf = p.id === localPlayerId;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-slate-300"
                              style={{ backgroundColor: p.color }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {p.name} {isSelf ? '(вы)' : ''}
                            </span>
                            {p.team !== 'none' && (
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  p.team === 'alpha'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                    : 'bg-red-50 text-red-700 border border-red-200'
                                }`}
                              >
                                {p.team === 'alpha' ? 'Синие' : 'Красные'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-slate-600 shrink-0">
                            <span>HP {p.hp}</span>
                            <span>Убийств: {p.kills}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4">
              {/* Device Control Mode: PC vs Phone */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Устройство управления
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {deviceMode === 'pc' ? 'Мышь и клавиатура' : 'Сенсорный экран'}
                  </span>
                </div>
                <div
                  className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-lg"
                  role="group"
                  aria-label="Выбор устройства управления"
                >
                  <button
                    type="button"
                    onClick={() => onDeviceModeChange('pc')}
                    aria-pressed={deviceMode === 'pc'}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      deviceMode === 'pc'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Для ПК</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeviceModeChange('mobile')}
                    aria-pressed={deviceMode === 'mobile'}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      deviceMode === 'mobile'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Для телефона</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-2 leading-snug">
                  {deviceMode === 'pc'
                    ? 'Управление мышью (захват курсора) и клавишами WASD.'
                    : 'Включает виртуальный джойстик, свайп-обзор и сенсорные кнопки.'}
                </p>
              </div>

              {/* Mouse / Touch Sensitivity Slider */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="sensitivity-slider"
                    className="text-xs font-semibold text-slate-800"
                  >
                    {deviceMode === 'pc' ? 'Чувствительность мыши' : 'Чувствительность обзора'}
                  </label>
                  <span className="text-xs font-semibold font-mono-tabular text-emerald-700">
                    {sensitivity.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="sensitivity-slider"
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                  className="w-full accent-emerald-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-mono-tabular mt-1">
                  <span>0.20×</span>
                  <span>1.00×</span>
                  <span>2.50×</span>
                </div>
              </div>

              {/* Audio & Scene Toggles */}
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-700">
                  Звук выстрелов и эффектов
                </span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {muted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span>Выключен</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Включён</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-700">
                  Время суток
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
                  <button
                    type="button"
                    onClick={() => onLightingChange('day')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      lightingMode === 'day'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    День
                  </button>
                  <button
                    type="button"
                    onClick={() => onLightingChange('sunset')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      lightingMode === 'sunset'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Закат
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between py-2">
                <span className="text-xs font-semibold text-slate-700">
                  Сетка рельефа
                </span>
                <button
                  type="button"
                  onClick={onToggleGrid}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showGrid
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {showGrid ? 'Показана' : 'Скрыта'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          {onExitToHome ? (
            <button
              type="button"
              onClick={onExitToHome}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Главный экран
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">
              Выбор сохраняется автоматически
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {onExitToHome ? 'Вернуться в игру' : 'Готово'}
          </button>
        </div>
      </div>
    </div>
  );
}
