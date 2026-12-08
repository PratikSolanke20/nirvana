import React, { useMemo, useState } from 'react';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import { Product } from '../../types';
import { formatCurrency } from '../../utils/format';

export interface PizzaUpgradeOption {
  id: string;
  name: string;
  price: number;
  subtitle: string;
}

interface PizzaUpgradeModalProps {
  product: Product | null;
  upgradeProducts: Product[];
  initialTopping?: string;
  onClose: () => void;
  onConfirmAdd: (params: {
    product: Product;
    selectedTopping?: string;
    selectedUpgrades: PizzaUpgradeOption[];
  }) => void;
}

const DEFAULT_UPGRADES: PizzaUpgradeOption[] = [
  { id: 'pu-01', name: 'Cheese Burst', price: 50, subtitle: 'Molten liquid cheese inside crust' },
  { id: 'pu-02', name: 'Extra Cheese', price: 30, subtitle: 'Double mozzarella pull on top' },
  { id: 'pu-03', name: 'Choice Topping', price: 30, subtitle: 'Extra garden-fresh topping' },
  { id: 'pu-04', name: 'Dip', price: 20, subtitle: 'Signature creamy herb dip cup' },
];

export const PizzaUpgradeModal: React.FC<PizzaUpgradeModalProps> = ({
  product,
  upgradeProducts,
  initialTopping,
  onClose,
  onConfirmAdd,
}) => {
  const upgradeOptions = useMemo<PizzaUpgradeOption[]>(() => {
    if (!upgradeProducts.length) return DEFAULT_UPGRADES;
    return upgradeProducts.map((u) => {
      const fallback = DEFAULT_UPGRADES.find(
        (d) => d.name.toLowerCase() === u.name.toLowerCase()
      );
      return {
        id: u.id,
        name: u.name,
        price: u.price,
        subtitle: fallback?.subtitle || 'Pizza add-on upgrade',
      };
    });
  }, [upgradeProducts]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [noneSelected, setNoneSelected] = useState<boolean>(false);
  const [selectedTopping, setSelectedTopping] = useState<string>(
    initialTopping || product?.variants?.[0] || ''
  );

  if (!product) return null;

  const activeTopping = product.variants?.length
    ? selectedTopping || product.variants[0]
    : undefined;

  const chosenUpgrades = upgradeOptions.filter((u) => selectedIds.includes(u.id));
  const upgradesTotal = chosenUpgrades.reduce((s, u) => s + u.price, 0);
  const finalUnitPrice = product.price + upgradesTotal;

  const toggleUpgrade = (id: string) => {
    setNoneSelected(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectNone = () => {
    setSelectedIds([]);
    setNoneSelected(true);
  };

  const handleConfirm = () => {
    onConfirmAdd({
      product,
      selectedTopping: activeTopping,
      selectedUpgrades: chosenUpgrades,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#F6F5FC] border border-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 bg-gradient-to-r from-[#313B66] via-[#4E7FD9] to-[#DF967E] text-white flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-1">
              <Sparkles className="h-3 w-3" />
              <span>Customize Your Pizza</span>
            </div>
            <h3 className="font-display font-extrabold text-lg sm:text-xl leading-tight">
              {product.name}
            </h3>
            <p className="text-xs text-white/85 font-mono-num mt-0.5">
              Base Price: {formatCurrency(product.price)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer"
            aria-label="Close upgrade modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Optional Topping Picker for Single Topping Pizza */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4D4B63]">
                1. Choose Your Topping
              </p>
              <div className="grid grid-cols-2 gap-2">
                {product.variants.map((variant) => {
                  const active = activeTopping === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => setSelectedTopping(variant)}
                      className={`py-2 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#313B66] text-white border-[#313B66] shadow-sm'
                          : 'bg-white text-[#262E52] border-[#E2E4F5] hover:border-[#8DB9F0]'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5 Upgrade Options */}
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4D4B63]">
              {product.variants?.length ? '2. Upgrade Your Pizza' : 'Upgrade Your Pizza'}
            </p>

            <div className="space-y-2">
              {upgradeOptions.map((opt) => {
                const isSelected = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleUpgrade(opt.id)}
                    className={`w-full rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#EBF3FE] to-[#FCEEE9] border-[#4E7FD9] shadow-sm'
                        : 'bg-white/95 border-[#E2E4F5] hover:border-[#8DB9F0]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-6 w-6 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#4E7FD9] border-[#4E7FD9] text-white'
                            : 'bg-[#F4F3FB] border-[#D6D9F0] text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-[#1C1B29]">
                          {opt.name}
                        </p>
                        <p className="text-[11px] text-[#7B7894] truncate">{opt.subtitle}</p>
                      </div>
                    </div>

                    <span className="font-mono-num font-extrabold text-xs sm:text-sm text-[#4E7FD9] shrink-0">
                      + {formatCurrency(opt.price)}
                    </span>
                  </button>
                );
              })}

              {/* 5th Option: None of the Above */}
              <button
                type="button"
                onClick={selectNone}
                className={`w-full rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                  noneSelected && selectedIds.length === 0
                    ? 'bg-[#313B66] text-white border-[#313B66] shadow-sm'
                    : 'bg-white/90 border-[#E2E4F5] text-[#262E52] hover:border-[#8DB9F0]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`h-6 w-6 rounded-full flex items-center justify-center border shrink-0 ${
                      noneSelected && selectedIds.length === 0
                        ? 'bg-white text-[#313B66] border-white'
                        : 'bg-[#F4F3FB] border-[#D6D9F0] text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <div>
                    <p className="font-display font-bold text-sm">None of the Above</p>
                    <p
                      className={`text-[11px] ${
                        noneSelected && selectedIds.length === 0
                          ? 'text-white/75'
                          : 'text-[#7B7894]'
                      }`}
                    >
                      Keep classic pizza without add-ons
                    </p>
                  </div>
                </div>
                <span className="font-mono-num font-bold text-xs">+ ₹0</span>
              </button>
            </div>
          </div>
        </div>

        {/* Confirm CTA */}
        <div className="p-4 bg-white/90 border-t border-[#E9E8F8]">
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] hover:from-[#3D6AC2] hover:to-[#5382DA] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_10px_26px_-6px_rgba(74,120,208,0.55)] hover:shadow-[0_14px_30px_-6px_rgba(74,120,208,0.65)] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Add to Order • {formatCurrency(finalUnitPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
