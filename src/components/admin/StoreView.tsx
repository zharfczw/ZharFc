import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { ImageWithFallback } from '../ImageWithFallback';
import { PhotoUploadField } from './PhotoUploadField';
import { deleteStoreProduct, saveStoreProduct } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import { deleteLocalMemberPhoto, saveLocalMemberPhoto } from '../../lib/localMedia';
import {
  formatCurrency,
  STORE_CATEGORY_LABELS,
  type StoreCategory,
  type StoreProductRecord,
} from '../../lib/types';

interface StoreViewProps {
  products: StoreProductRecord[];
  localPhotos: Record<string, string>;
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onRefreshLocalPhotos: () => Promise<void>;
  onLoadStarterProducts: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  name: '',
  category: 'kits' as StoreCategory,
  price: 25,
  sizesText: 'S, M, L, XL',
  description: '',
  imageUrl: '',
  inStock: true,
  visible: true,
};

export function StoreView({
  products,
  localPhotos,
  seeding,
  onRefresh,
  onRefreshLocalPhotos,
  onLoadStarterProducts,
  onNotify,
}: StoreViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [localPhotoDraft, setLocalPhotoDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setLocalPhotoDraft('');
    setModalOpen(true);
  }

  function openEdit(product: StoreProductRecord) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price: product.price,
      sizesText: product.sizes.join(', '),
      description: product.description,
      imageUrl: product.imageUrl,
      inStock: product.inStock,
      visible: product.visible,
    });
    setLocalPhotoDraft(localPhotos[product.id] || '');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const sizes = form.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const savedId = await saveStoreProduct(
        {
          name: form.name,
          category: form.category,
          price: Number(form.price),
          sizes: sizes.length > 0 ? sizes : ['One Size'],
          description: form.description,
          imageUrl: form.imageUrl,
          inStock: form.inStock,
          visible: form.visible,
        },
        editingId ?? undefined,
      );
      if (localPhotoDraft) {
        await saveLocalMemberPhoto('store', savedId, localPhotoDraft);
      } else if (editingId && localPhotos[editingId]) {
        await deleteLocalMemberPhoto('store', editingId);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setModalOpen(false);
      onNotify('success', editingId ? 'Product updated.' : 'Product added to club store.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteStoreProduct(id);
      if (localPhotos[id]) {
        await deleteLocalMemberPhoto('store', id);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setConfirmDeleteId(null);
      onNotify('success', 'Product removed from store.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleToggleVisibility(product: StoreProductRecord) {
    try {
      await saveStoreProduct({ ...product, visible: !product.visible }, product.id);
      await onRefresh();
      onNotify('success', product.visible ? 'Product hidden from store.' : 'Product published.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Club Store Products</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage kits, training wear, and accessories. Customers order straight on WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {products.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onLoadStarterProducts()}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {seeding ? 'Loading…' : 'Load Starter Catalog'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {products.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
            <p className="font-display text-base font-semibold text-slate-900">
              Using default starter store catalog
            </p>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Load the starter items here to customize prices, photos, and stock—or add your own product from scratch.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {products.map((product) => {
              const imgSrc = localPhotos[product.id] || product.imageUrl;
              return (
                <div
                  key={product.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-12 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                      <ImageWithFallback
                        src={imgSrc}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        fallbackLabel={product.name}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{STORE_CATEGORY_LABELS[product.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-slate-700 tabular-nums">
                          {formatCurrency(product.price)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{product.sizes.join(', ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className={product.inStock ? 'text-emerald-700' : 'text-red-700'}>
                          {product.inStock ? 'In stock' : 'Sold out'}
                        </span>
                        {!product.visible && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400">Hidden</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleVisibility(product)}
                      aria-label={product.visible ? `Hide ${product.name}` : `Show ${product.name}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                    >
                      {product.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      aria-label={`Edit ${product.name}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === product.id ? (
                      <span className="inline-flex items-center gap-2 text-xs pl-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(product.id)}
                          className="font-medium text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-slate-500"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        aria-label={`Delete ${product.name}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit product' : 'Add product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Product name</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="2026 Founding Home Shirt"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as StoreCategory })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="kits">Match Kits</option>
                    <option value="training">Training Wear</option>
                    <option value="accessories">Accessories</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Price (USD)</label>
                  <input
                    type="number"
                    required
                    min={0.01}
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sizes (comma separated)
                </label>
                <input
                  type="text"
                  value={form.sizesText}
                  onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                  placeholder="S, M, L, XL"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short product details, fabric, or fit info."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <PhotoUploadField
                label="Product photo"
                initials={(form.name.trim().slice(0, 2) || 'ZF').toUpperCase()}
                hostedUrl={form.imageUrl}
                localDataUrl={localPhotoDraft}
                onHostedUrlChange={(val) => setForm({ ...form, imageUrl: val })}
                onLocalDataUrlChange={setLocalPhotoDraft}
                onError={(msg) => onNotify('error', msg)}
              />

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                    className="w-4 h-4 accent-sapphire-700"
                  />
                  <span>In stock</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.visible}
                    onChange={(e) => setForm({ ...form, visible: e.target.checked })}
                    className="w-4 h-4 accent-sapphire-700"
                  />
                  <span>Display in Store</span>
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Saving…' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
