import { Check, Coins, Heart, Shield, ShoppingBag, X } from 'lucide-react';
import {
  MAX_PLAYER_ARMOR,
  MAX_PLAYER_HEALTH,
  PRIMARY_WEAPON_LIST,
  SUPPLY_LIST,
  type SupplyId,
  type WeaponId,
} from '../scene/weaponsData';

interface TraderModalProps {
  open: boolean;
  onClose: () => void;
  coins: number;
  health: number;
  armor: number;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  onBuyOrEquipWeapon: (weaponId: WeaponId) => void;
  onBuySupply: (supplyId: SupplyId) => void;
}

export function TraderModal({
  open,
  onClose,
  coins,
  health,
  armor,
  unlockedWeapons,
  equippedWeapon,
  onBuyOrEquipWeapon,
  onBuySupply,
}: TraderModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Лавка торговца оружием и снаряжением"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[500px] rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Лавка торговца</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 font-mono-tabular">
              <Coins className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>{coins} монет</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть лавку"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[68vh] overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs">
            <span className="text-slate-500">Слоты 1–3: главное, пистолет, нож</span>
            <div className="flex items-center gap-3 font-mono-tabular font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                {health}/{MAX_PLAYER_HEALTH}
              </span>
              <span className="inline-flex items-center gap-1 text-sky-700">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                {armor}/{MAX_PLAYER_ARMOR}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            Слот [2] Пистолет и Слот [3] Нож (урон 50) выдаются со старта. Скины для ножа — в меню «Скины».
          </div>

          {/* Primary Weapons (Slot 1) */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Слот 1 · Главное оружие
            </h3>
            {PRIMARY_WEAPON_LIST.map((weapon) => {
              const owned = unlockedWeapons.includes(weapon.id);
              const equipped = equippedWeapon === weapon.id;
              const canAfford = coins >= weapon.price;

              return (
                <div
                  key={weapon.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {weapon.name}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono-tabular">
                        [{weapon.slotKey}]
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{weapon.shortDesc}</p>
                    <p className="text-[11px] text-slate-400 font-mono-tabular mt-1">
                      Урон {weapon.bodyDamage}/{weapon.headDamage}
                      {weapon.burnDps ? ` · Горение ${weapon.burnDps}/с` : ''} · Магазин{' '}
                      {weapon.magSize}
                    </p>
                  </div>

                  {equipped ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>В руках</span>
                    </span>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipWeapon(weapon.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Взять
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyOrEquipWeapon(weapon.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        canAfford
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Купить · {weapon.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Armor & Medkit Supplies */}
          <div className="space-y-2 pt-1">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Броня и аптечка
            </h3>
            {SUPPLY_LIST.map((supply) => {
              const isArmorItem = supply.id === 'helmet' || supply.id === 'vest';
              const isFull = isArmorItem
                ? armor >= MAX_PLAYER_ARMOR
                : health >= MAX_PLAYER_HEALTH;
              const canAfford = coins >= supply.price && !isFull;

              return (
                <div
                  key={supply.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/50"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-slate-900">
                      {supply.name}
                    </span>
                    <p className="text-xs text-slate-500 mt-0.5">{supply.shortDesc}</p>
                  </div>

                  {isFull ? (
                    <span className="px-2.5 py-1.5 text-xs font-semibold text-slate-400 whitespace-nowrap shrink-0">
                      Максимум
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuySupply(supply.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        canAfford
                          ? 'bg-sky-700 text-white hover:bg-sky-800 cursor-pointer'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Купить · {supply.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
