import { useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Globe,
  Map as MapIcon,
  Palette,
  Play,
  Sliders,
  Swords,
  User,
} from 'lucide-react';
import {
  type DeviceMode,
  MAP_LIST,
  MP_MODES,
  MP_MODE_LIST,
  type MapId,
  type MpMode,
} from '../shared/mpProtocol';

interface HomeScreenProps {
  coins: number;
  deviceMode: DeviceMode;
  selectedMap: MapId;
  onSelectMap: (mapId: MapId) => void;
  mpMode: MpMode;
  onSelectMpMode: (mode: MpMode) => void;
  roomId: string;
  playerName: string;
  onRoomChange: (roomId: string) => void;
  onPlayerNameChange: (name: string) => void;
  onStartSolo: () => void;
  onStartMultiplayer: () => void;
  onOpenSkins: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  coins,
  deviceMode,
  selectedMap,
  onSelectMap,
  mpMode,
  onSelectMpMode,
  roomId,
  playerName,
  onRoomChange,
  onPlayerNameChange,
  onStartSolo,
  onStartMultiplayer,
  onOpenSkins,
  onOpenSettings,
}: HomeScreenProps) {
  const [showPlayOptions, setShowPlayOptions] = useState(false);

  return (
    <div className="w-full max-w-[600px] bg-white border border-slate-200 rounded-2xl shadow-[0_18px_48px_-12px_rgba(15,23,42,0.14)] overflow-hidden text-slate-900">
      {/* Top Banner */}
      <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">3D Арена</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Шутер от первого лица · 600 × 600 px
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-white/10 text-xs font-semibold text-amber-300 font-mono-tabular whitespace-nowrap shrink-0">
          <Coins className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>{coins} монет</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {!showPlayOptions ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowPlayOptions(true)}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors cursor-pointer shadow-xs"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Играть</span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenSkins}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Palette className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Скины</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-4 h-4 text-slate-700" aria-hidden="true" />
                <span>Настройки</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>Устройство: {deviceMode === 'pc' ? 'ПК' : 'Телефон'}</span>
              <span>Старт: Пистолет и Нож (1–3) · +5 монет за устранение</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowPlayOptions(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Назад</span>
              </button>
              <span className="text-xs font-semibold text-slate-500">
                Выбор карты и режима
              </span>
            </div>

            {/* Map Selection */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                <MapIcon className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Карта</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MAP_LIST.map((map) => {
                  const active = selectedMap === map.id;
                  return (
                    <button
                      key={map.id}
                      type="button"
                      onClick={() => onSelectMap(map.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                          style={{ backgroundColor: map.swatch }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-bold text-slate-900">
                          {map.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {map.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multiplayer Mode Selection */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                <Swords className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Режим мультиплеера</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MP_MODE_LIST.map((mode) => {
                  const active = mpMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onSelectMpMode(mode.id)}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">
                        {mode.name}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {mode.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Server Room & Nickname (for Multiplayer) */}
            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label
                  htmlFor="home-player-name"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Имя бойца
                </label>
                <input
                  id="home-player-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onPlayerNameChange(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 bg-white focus:outline-2 focus:outline-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="home-room-id"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Комната (сервер)
                </label>
                <input
                  id="home-room-id"
                  type="text"
                  maxLength={24}
                  value={roomId}
                  onChange={(e) => onRoomChange(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-md border border-slate-300 bg-white focus:outline-2 focus:outline-emerald-600"
                />
              </div>
            </div>

            {/* Mode Buttons: Solo vs Multiplayer */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onStartSolo}
                className="flex flex-col items-center justify-center gap-1 px-4 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="inline-flex items-center gap-2 text-sm font-bold">
                  <User className="w-4 h-4 text-slate-700" aria-hidden="true" />
                  <span>Одиночная</span>
                </div>
                <span className="text-[11px] text-slate-500">Локальная игра с зомби</span>
              </button>

              <button
                type="button"
                onClick={onStartMultiplayer}
                className="flex flex-col items-center justify-center gap-1 px-4 py-3.5 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer shadow-xs"
              >
                <div className="inline-flex items-center gap-2 text-sm font-bold">
                  <Globe className="w-4 h-4" aria-hidden="true" />
                  <span>Мультиплеер</span>
                </div>
                <span className="text-[11px] text-emerald-100">
                  Режим: {MP_MODES[mpMode].name}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
