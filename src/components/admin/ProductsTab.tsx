import React, { useState } from 'react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import {
  deleteProductFromStore,
  NirvanaState,
  upsertProductInStore,
} from '../../services/dataStore';
import { DietaryType, Product } from '../../types';
import { formatCurrency } from '../../utils/format';
import { DietaryIndicator } from '../customer/DietaryIndicator';

interface ProductsTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({ state, onRefreshState }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim() || !editingProduct.categoryId) return;
    const price = Number(editingProduct.price);
    if (isNaN(price) || price < 0) return;

    upsertProductInStore({
      id: editingProduct.id,
      name: editingProduct.name.trim(),
      categoryId: editingProduct.categoryId,
      price,
      dietary: (editingProduct.dietary as DietaryType) || 'veg',
      available: editingProduct.available ?? true,
      variants: editingProduct.variants,
    });
    onRefreshState();
    setEditingProduct(null);
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-lg text-[#1C1B29]">
            Menu &amp; Products Manager ({state.products.length} Items)
          </h3>
          <p className="text-xs text-[#7B7894]">
            Add new dishes, edit prices, toggle availability, or delete items — syncs live to QR Menu
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#7B7894] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter products..."
              className="pl-8 pr-3 py-2 rounded-full bg-white border border-[#E9E8F8] text-xs font-medium focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setEditingProduct({
                categoryId: state.categories[0]?.id || 'pizza',
                name: '',
                price: 99,
                dietary: 'veg',
                available: true,
              })
            }
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Category Sections One Below Another (+ Pizza Upgrade Popup Options) */}
      <div className="space-y-4">
        {[
          ...state.categories,
          { id: 'pizza-upgrade', name: 'Pizza Upgrades (Popup Options)' },
        ].map((category) => {
          const items = state.products.filter((p) => {
            if (p.categoryId !== category.id) return false;
            if (!searchQuery.trim()) return true;
            return p.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
          });

          if (searchQuery.trim() && items.length === 0) return null;

          return (
            <div key={category.id} className="glass-panel rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E9E8F8] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <h4 className="font-display font-extrabold text-base text-[#1C1B29]">
                    {category.name}
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E9E8F8] text-[11px] font-bold text-[#4D4B63]">
                    {items.length} items
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      categoryId: category.id,
                      name: '',
                      price: 99,
                      dietary: 'veg',
                      available: true,
                    })
                  }
                  className="text-xs font-bold text-[#4A89DC] hover:underline cursor-pointer"
                >
                  + Add to {category.name}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {items.map((product) => (
                  <div
                    key={product.id}
                    className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 ${
                      product.available
                        ? 'bg-white/85 border-white'
                        : 'bg-slate-100/70 border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <DietaryIndicator type={product.dietary} />
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-[#1C1B29] truncate">
                          {product.name}
                        </p>
                        <p className="font-mono-num text-xs font-bold text-[#4D4B63]">
                          {formatCurrency(product.price)}{' '}
                          {!product.available && (
                            <span className="text-rose-600 font-sans ml-1">(Unavailable)</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(product)}
                        className="p-2 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/40 text-[#1C1B29] cursor-pointer"
                        title="Edit Dish"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteProductFromStore(product.id);
                          onRefreshState();
                        }}
                        className="p-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                        title="Delete Dish"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display font-extrabold text-lg text-[#1C1B29]">
                {editingProduct.id ? 'Edit Product' : 'Add New Product'}
              </h4>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-full bg-[#E9E8F8] text-[#4D4B63] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Category
              </label>
              <select
                value={editingProduct.categoryId}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-xs font-bold"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="pizza-upgrade">Pizza Upgrades (Popup Options)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Dish Name
              </label>
              <input
                type="text"
                value={editingProduct.name || ''}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-medium"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                  Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editingProduct.price ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                  Type
                </label>
                <select
                  value={editingProduct.dietary || 'veg'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      dietary: e.target.value as DietaryType,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-xs font-bold"
                >
                  <option value="veg">Veg</option>
                  <option value="non-veg">Non-Veg</option>
                  <option value="egg">Egg</option>
                  <option value="beverage">Beverage</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[#1C1B29] cursor-pointer">
              <input
                type="checkbox"
                checked={editingProduct.available ?? true}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, available: e.target.checked })
                }
                className="rounded"
              />
              <span>Available on Customer Menu</span>
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white text-xs font-bold shadow-lg cursor-pointer"
            >
              Save Product
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
