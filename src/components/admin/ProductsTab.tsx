import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CheckCircle2,
  Edit3,
  FolderPlus,
  GripVertical,
  ImagePlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteCategoryFromStore,
  deleteProductFromStore,
  NirvanaState,
  reorderCategoriesInStore,
  reorderProductsInCategory,
  toggleProductStockInStore,
  toggleSectionStockInStore,
  upsertCategoryInStore,
  upsertProductInStore,
} from '../../services/dataStore';
import { CategoryInfo, DietaryType, Product } from '../../types';
import { formatCurrency } from '../../utils/format';
import { processSectionHoverImage } from '../../utils/imageUpload';
import { DietaryIndicator } from '../customer/DietaryIndicator';

interface ProductsTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

interface SectionDraft {
  id?: string;
  name: string;
  badge: string;
  description: string;
  image: string;
  accentColor: 'blue' | 'peach' | 'lavender';
  insertAt?: string;
  outOfStock?: boolean;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({ state, onRefreshState }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProduct, setEditingProduct] = useState<
    (Partial<Product> & { variantsText?: string }) | null
  >(null);
  const [editingSection, setEditingSection] = useState<SectionDraft | null>(null);
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<{
    id: string;
    name: string;
    itemCount: number;
  } | null>(null);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [processingImage, setProcessingImage] = useState(false);

  // Drag & Drop state for products
  const [dragState, setDragState] = useState<{
    categoryId: string;
    productId: string;
  } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim() || !editingProduct.categoryId) return;
    const price = Number(editingProduct.price);
    if (isNaN(price) || price < 0) return;

    const parsedVariants = editingProduct.variantsText
      ? editingProduct.variantsText
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : editingProduct.variants;

    upsertProductInStore({
      id: editingProduct.id,
      name: editingProduct.name.trim(),
      categoryId: editingProduct.categoryId,
      price,
      dietary: (editingProduct.dietary as DietaryType) || 'veg',
      available: editingProduct.available ?? true,
      variants: parsedVariants && parsedVariants.length > 0 ? parsedVariants : undefined,
      sortOrder: editingProduct.sortOrder,
    });
    onRefreshState();
    setEditingProduct(null);
  };

  const handleSectionImageUpload = async (file: File | undefined) => {
    if (!file || !editingSection) return;
    setProcessingImage(true);
    try {
      const processedDataUrl = await processSectionHoverImage(file, autoRemoveBg);
      setEditingSection({ ...editingSection, image: processedDataUrl });
    } catch {
      // Keep previous image if invalid file
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection?.name.trim()) return;
    upsertCategoryInStore({
      id: editingSection.id,
      name: editingSection.name.trim(),
      badge: editingSection.badge.trim(),
      description:
        editingSection.description.trim() ||
        `Freshly prepared ${editingSection.name.trim()} crafted at Cafe Nirvana.`,
      image: editingSection.image || '/images/assets/pizza-board.webp',
      accentColor: editingSection.accentColor || 'blue',
      insertAt: editingSection.insertAt,
      outOfStock: Boolean(editingSection.outOfStock),
    });
    onRefreshState();
    setEditingSection(null);
  };

  const handleDropProduct = (categoryId: string, targetProductId: string, categoryItems: Product[]) => {
    if (!dragState || dragState.categoryId !== categoryId || dragState.productId === targetProductId) {
      setDragState(null);
      setDragOverId(null);
      return;
    }
    const ids = categoryItems.map((p) => p.id);
    const fromIdx = ids.indexOf(dragState.productId);
    const toIdx = ids.indexOf(targetProductId);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    reorderProductsInCategory(categoryId, reordered);
    onRefreshState();
    setDragState(null);
    setDragOverId(null);
  };

  const handleMoveProductStep = (categoryId: string, categoryItems: Product[], index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= categoryItems.length) return;
    const ids = categoryItems.map((p) => p.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    reorderProductsInCategory(categoryId, ids);
    onRefreshState();
  };

  const handleMoveSectionStep = (catIndex: number, dir: -1 | 1) => {
    const nextIdx = catIndex + dir;
    if (nextIdx < 0 || nextIdx >= state.categories.length) return;
    const ids = state.categories.map((c) => c.id);
    const [moved] = ids.splice(catIndex, 1);
    ids.splice(nextIdx, 0, moved);
    reorderCategoriesInStore(ids);
    onRefreshState();
  };

  const allSectionsList: Array<CategoryInfo & { isVirtualUpgrade?: boolean }> = [
    ...state.categories,
    {
      id: 'pizza-upgrade',
      name: 'Pizza Upgrades (Popup Options)',
      description: 'Customization add-ons shown when customer selects a pizza.',
      image: '/images/assets/pizza-board.webp',
      accentColor: 'lavender',
      isVirtualUpgrade: true,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-lg text-[#1C1B29]">
            Menu, Sections &amp; Sequence Manager ({state.products.length} Items)
          </h3>
          <p className="text-xs text-[#7B7894]">
            Drag &amp; drop items to set Customer QR Menu order • Add sections or upload background-free hovering images
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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
              setEditingSection({
                name: '',
                badge: 'Specials',
                description: '',
                image: '/images/assets/combo.png',
                accentColor: 'blue',
                insertAt: 'end',
              })
            }
            className="px-4 py-2 rounded-full bg-[#1C1B29] hover:bg-[#34324A] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
          >
            <FolderPlus className="h-4 w-4 text-[#8DB9F0]" />
            <span>Add Section</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEditingProduct({
                categoryId: state.categories[0]?.id || 'combo',
                name: '',
                price: 99,
                dietary: 'veg',
                available: true,
              })
            }
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Sections & Products */}
      <div className="space-y-4">
        {allSectionsList.map((category, catIdx) => {
          const items = state.products.filter((p) => {
            if (p.categoryId !== category.id) return false;
            if (!searchQuery.trim()) return true;
            return p.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
          });

          if (searchQuery.trim() && items.length === 0) return null;

          const isSectionOutOfStock = Boolean(category.outOfStock);

          return (
            <div
              key={category.id}
              className={`glass-panel rounded-3xl p-5 space-y-3 transition-all ${
                isSectionOutOfStock ? 'border-rose-200 bg-rose-50/35' : ''
              }`}
            >
              {/* Section Header with Hover Thumbnail & Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E8F8] pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-12 w-12 rounded-2xl bg-gradient-to-br from-[#313B66] via-[#4E7FD9] to-[#DF967E] p-1 flex items-center justify-center shrink-0 shadow-sm overflow-hidden ${
                      isSectionOutOfStock ? 'opacity-60 grayscale' : ''
                    }`}
                  >
                    <img
                      src={category.image}
                      alt={category.name}
                      className="h-full w-full object-contain drop-shadow"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-display font-extrabold text-base text-[#1C1B29] truncate">
                        {category.name}
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E9E8F8] text-[11px] font-bold text-[#4D4B63]">
                        {items.length} items
                      </span>
                      {isSectionOutOfStock && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-extrabold">
                          <Ban className="h-3 w-3" />
                          <span>Section Out of Stock</span>
                        </span>
                      )}
                    </div>
                    {category.badge && (
                      <p className="text-[11px] text-[#7B7894] font-medium truncate">
                        {category.badge}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {!category.isVirtualUpgrade && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          toggleSectionStockInStore(category.id, !isSectionOutOfStock);
                          onRefreshState();
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                          isSectionOutOfStock
                            ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                        title={
                          isSectionOutOfStock
                            ? 'Click to mark entire section back In Stock'
                            : 'Click to mark entire section Out of Stock'
                        }
                      >
                        {isSectionOutOfStock ? (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            <span>Out of Stock</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>In Stock</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSectionStep(catIdx, -1)}
                        disabled={catIdx === 0}
                        className="p-1.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] hover:text-[#1C1B29] disabled:opacity-35 cursor-pointer"
                        title="Move Section Left / Up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSectionStep(catIdx, 1)}
                        disabled={catIdx >= state.categories.length - 1}
                        className="p-1.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] hover:text-[#1C1B29] disabled:opacity-35 cursor-pointer"
                        title="Move Section Right / Down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSection({
                            id: category.id,
                            name: category.name,
                            badge: category.badge || '',
                            description: category.description || '',
                            image: category.image,
                            accentColor: category.accentColor || 'blue',
                            outOfStock: Boolean(category.outOfStock),
                          })
                        }
                        className="px-3 py-1.5 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/35 text-[11px] font-bold text-[#1C1B29] inline-flex items-center gap-1.5 cursor-pointer"
                        title="Edit Section or Change Hovering Image"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Edit &amp; Image</span>
                      </button>
                      {state.categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteSection({
                              id: category.id,
                              name: category.name,
                              itemCount: items.length,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={`Delete ${category.name} section`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete Section</span>
                        </button>
                      )}
                    </>
                  )}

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
                    className="px-3 py-1.5 rounded-full bg-white border border-[#8DB9F0] text-xs font-bold text-[#356AC3] hover:bg-[#8DB9F0]/15 cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
              </div>

              {/* Draggable Items Grid */}
              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D6D9F0] p-5 text-center text-xs text-[#7B7894]">
                  No products in <strong>{category.name}</strong> yet. Click &ldquo;+ Add Item&rdquo; above to add dishes here.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {items.map((product, index) => {
                    const isDropTarget =
                      dragOverId === product.id && dragState?.categoryId === category.id;
                    const isDragging =
                      dragState?.productId === product.id && dragState?.categoryId === category.id;

                    return (
                      <div
                        key={`${category.id}-${product.id}`}
                        draggable={!searchQuery.trim()}
                        onDragStart={() => setDragState({ categoryId: category.id, productId: product.id })}
                        onDragOver={(e) => {
                          if (dragState?.categoryId === category.id) {
                            e.preventDefault();
                            setDragOverId(product.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverId === product.id) setDragOverId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropProduct(category.id, product.id, items);
                        }}
                        onDragEnd={() => {
                          setDragState(null);
                          setDragOverId(null);
                        }}
                        className={`rounded-2xl px-3.5 py-3 border flex items-center justify-between gap-2.5 transition-all ${
                          isDragging ? 'opacity-45 scale-[0.98]' : ''
                        } ${
                          isDropTarget
                            ? 'border-2 border-[#4E7FD9] bg-[#E9E8F8]/80 shadow-md'
                            : product.available
                              ? 'bg-white/85 border-white'
                              : 'bg-slate-100/70 border-slate-200 opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {!searchQuery.trim() && (
                            <div
                              className="cursor-grab active:cursor-grabbing text-[#7B7894] hover:text-[#1C1B29] p-1 shrink-0"
                              title="Drag to reorder position"
                            >
                              <GripVertical className="h-4 w-4" />
                            </div>
                          )}
                          <span className="text-[10px] font-mono-num font-bold text-[#7B7894] w-5 shrink-0">
                            #{index + 1}
                          </span>
                          <DietaryIndicator type={product.dietary} />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-[#1C1B29] truncate">
                              {product.name}
                            </p>
                            <p className="font-mono-num text-xs font-bold text-[#4D4B63]">
                              {formatCurrency(product.price)}{' '}
                              {(!product.available || isSectionOutOfStock) && (
                                <span className="text-rose-600 font-sans font-extrabold ml-1">
                                  (Out of Stock)
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              toggleProductStockInStore(product.id, !product.available);
                              onRefreshState();
                            }}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer transition-colors ${
                              !product.available || isSectionOutOfStock
                                ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            }`}
                            title={
                              product.available
                                ? 'Mark this dish Out of Stock'
                                : 'Mark this dish back In Stock'
                            }
                          >
                            {!product.available || isSectionOutOfStock ? 'Out of Stock' : 'In Stock'}
                          </button>
                          {!searchQuery.trim() && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMoveProductStep(category.id, items, index, -1)}
                                disabled={index === 0}
                                className="p-1.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] hover:text-[#1C1B29] disabled:opacity-30 cursor-pointer"
                                title="Move Up"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveProductStep(category.id, items, index, 1)}
                                disabled={index >= items.length - 1}
                                className="p-1.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] hover:text-[#1C1B29] disabled:opacity-30 cursor-pointer"
                                title="Move Down"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...product,
                                variantsText: product.variants?.join(', ') || '',
                              })
                            }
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
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveProduct}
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

            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Variants / Toppings (Optional, comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. Regular, Large, Spicy"
                value={editingProduct.variantsText || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, variantsText: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-xs font-medium"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1.5">
                Stock Availability
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct({ ...editingProduct, available: true })}
                  className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    editingProduct.available ?? true
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900 shadow-xs'
                      : 'bg-white border-[#E9E8F8] text-[#7B7894]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>In Stock</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct({ ...editingProduct, available: false })}
                  className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    !(editingProduct.available ?? true)
                      ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                      : 'bg-white border-[#E9E8F8] text-[#7B7894]'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Out of Stock</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white text-xs font-bold shadow-lg cursor-pointer"
            >
              Save Product
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Section & Hovering Cutout Image Modal */}
      {editingSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveSection}
            className="w-full max-w-lg rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display font-extrabold text-lg text-[#1C1B29]">
                {editingSection.id ? 'Edit Section & Hover Image' : 'Add New Menu Section'}
              </h4>
              <button
                type="button"
                onClick={() => setEditingSection(null)}
                className="p-1.5 rounded-full bg-[#E9E8F8] text-[#4D4B63] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Hovering Banner Preview */}
            <div className="relative rounded-[20px] bg-gradient-to-r from-[#313B66] via-[#4E7FD9] to-[#DF967E] px-5 py-5 flex items-center justify-between overflow-hidden">
              <div className="pr-28">
                <p className="text-[11px] font-bold text-[#FCE2D5]">
                  {editingSection.badge || 'Section Preview'}
                </p>
                <h5 className="font-display font-extrabold text-xl text-white mt-0.5 truncate">
                  {editingSection.name || 'New Section'}
                </h5>
              </div>
              <img
                src={editingSection.image}
                alt="Hover preview"
                className="h-24 w-auto object-contain drop-shadow-[0_14px_18px_rgba(20,24,48,0.42)] animate-float-slow"
              />
            </div>

            {/* Background-free Hover Image Upload */}
            <div className="rounded-2xl bg-white border border-[#E9E8F8] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-[11px] font-bold uppercase text-[#4D4B63] flex items-center gap-1.5">
                  <ImagePlus className="h-3.5 w-3.5 text-[#4E7FD9]" />
                  <span>Upload Section Hovering Image</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4E7FD9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                    className="rounded"
                  />
                  <Sparkles className="h-3 w-3" />
                  <span>Auto-Remove Background</span>
                </label>
              </div>

              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleSectionImageUpload(e.target.files?.[0])}
                className="block w-full text-xs text-[#4D4B63] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#E9E8F8] file:text-[#1C1B29] hover:file:bg-[#8DB9F0]/40 cursor-pointer"
              />
              {processingImage && (
                <p className="text-[11px] font-semibold text-[#4E7FD9]">
                  Removing background &amp; optimizing transparent cutout...
                </p>
              )}
              <p className="text-[10px] text-[#7B7894]">
                Works best with transparent PNGs or clean light/white-background food photos — automatically floats above the Customer Menu banner!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                  Section Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Momos, Waffles"
                  value={editingSection.name}
                  onChange={(e) => setEditingSection({ ...editingSection, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-bold"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                  Short Tag / Badge
                </label>
                <input
                  type="text"
                  placeholder="e.g. Freshly Prepared"
                  value={editingSection.badge}
                  onChange={(e) => setEditingSection({ ...editingSection, badge: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-medium"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Short Description
              </label>
              <input
                type="text"
                placeholder="Appears cleanly under section header"
                value={editingSection.description}
                onChange={(e) =>
                  setEditingSection({ ...editingSection, description: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-xs font-medium"
              />
            </div>

            {/* Entire Section Stock Status */}
            <div className="rounded-2xl bg-white border border-[#E9E8F8] p-3.5 space-y-2">
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block">
                Entire Section Stock Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSection({ ...editingSection, outOfStock: false })}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    !editingSection.outOfStock
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                      : 'bg-[#F6F5FC] border-[#E9E8F8] text-[#7B7894]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Section In Stock</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSection({ ...editingSection, outOfStock: true })}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    editingSection.outOfStock
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : 'bg-[#F6F5FC] border-[#E9E8F8] text-[#7B7894]'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Out of Stock</span>
                </button>
              </div>
            </div>

            {!editingSection.id && (
              <div>
                <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                  Menu Position
                </label>
                <select
                  value={editingSection.insertAt || 'end'}
                  onChange={(e) =>
                    setEditingSection({ ...editingSection, insertAt: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-xs font-bold"
                >
                  <option value="start">At Beginning (First Section)</option>
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Right After &ldquo;{c.name}&rdquo;
                    </option>
                  ))}
                  <option value="end">At End (Last Section)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={processingImage}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white text-xs font-bold shadow-lg cursor-pointer disabled:opacity-60"
            >
              {editingSection.id ? 'Save Section & Image' : 'Create Menu Section'}
            </button>
          </form>
        </div>
      )}

      {/* Confirm Delete Section Modal */}
      {confirmDeleteSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/55 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-[28px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-display font-extrabold text-base text-[#1C1B29]">
                  Delete &ldquo;{confirmDeleteSection.name}&rdquo; Section?
                </h4>
                <p className="text-xs text-[#7B7894]">
                  {confirmDeleteSection.itemCount > 0
                    ? `This will remove "${confirmDeleteSection.name}" and its ${confirmDeleteSection.itemCount} item${confirmDeleteSection.itemCount === 1 ? '' : 's'} from Admin & Customer QR Menu.`
                    : `This will remove the "${confirmDeleteSection.name}" section from your menu.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteSection(null)}
                className="py-2.5 px-4 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#4D4B63] hover:bg-[#E9E8F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCategoryFromStore(confirmDeleteSection.id);
                  setConfirmDeleteSection(null);
                  onRefreshState();
                }}
                className="py-2.5 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
