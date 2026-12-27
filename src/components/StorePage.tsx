import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import {
  canDownloadUrl,
  downloadMediaFile,
  shareContent,
} from '../lib/shareDownload';
import {
  formatCurrency,
  STARTER_STORE_PRODUCTS,
  STORE_CATEGORY_LABELS,
  type ClubProfile,
  type StoreCategory,
  type StoreProductRecord,
} from '../lib/types';

interface StorePageProps {
  profile: ClubProfile;
  localCrestUrl: string;
  products: StoreProductRecord[];
  localProductPhotos: Record<string, string>;
  onBackHome: () => void;
  onOpenNews: () => void;
  onOpenHistory: () => void;
  onOpenTrials: () => void;
  onOpenContact: () => void;
  onOpenAdmin: () => void;
}

interface BagItem {
  key: string;
  productId: string;
  name: string;
  size: string;
  price: number;
  qty: number;
  imageUrl: string;
}

export function StorePage({
  profile,
  localCrestUrl,
  products,
  localProductPhotos,
  onBackHome,
  onOpenNews,
  onOpenHistory,
  onOpenTrials,
  onOpenContact,
  onOpenAdmin,
}: StorePageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StoreCategory>('ALL');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [sharedProductId, setSharedProductId] = useState<string | null>(null);

  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerNote, setBuyerNote] = useState('');

  const effectiveProducts = useMemo<StoreProductRecord[]>(() => {
    if (products.length > 0) return products;
    return STARTER_STORE_PRODUCTS.map((item, idx) => ({
      id: `starter_prod_${idx + 1}`,
      ...item,
    }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (categoryFilter === 'ALL') return effectiveProducts;
    return effectiveProducts.filter((item) => item.category === categoryFilter);
  }, [effectiveProducts, categoryFilter]);

  const bagCount = bag.reduce((sum, item) => sum + item.qty, 0);
  const bagTotal = bag.reduce((sum, item) => sum + item.price * item.qty, 0);

  const whatsappDigits =
    (profile.whatsappNumber || '+263 782 320 633').replace(/\D/g, '') || '263782320633';
  const crestSrc = localCrestUrl || profile.crestUrl;

  function getSize(product: StoreProductRecord): string {
    return selectedSizes[product.id] || product.sizes[0] || 'One Size';
  }

  function addToBag(product: StoreProductRecord) {
    if (!product.inStock) return;
    const size = getSize(product);
    const key = `${product.id}::${size}`;
    const img = localProductPhotos[product.id] || product.imageUrl;

    setBag((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, qty: Math.min(20, item.qty + 1) } : item,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          size,
          price: product.price,
          qty: 1,
          imageUrl: img,
        },
      ];
    });
    setBagOpen(true);
  }

  function updateQty(key: string, delta: number) {
    setBag((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, qty: Math.min(20, item.qty + delta) } : item,
        )
        .filter((item) => item.qty > 0),
    );
  }

  function removeItem(key: string) {
    setBag((prev) => prev.filter((item) => item.key !== key));
  }

  function openOrderWhatsapp(items: BagItem[]) {
    if (items.length === 0) return;
    const lines = [
      `Hi ${profile.shortName || 'Zhar FC'}! I would like to place a club store order:`,
      '',
      ...items.map(
        (item) =>
          `- ${item.qty}x ${item.name} (${item.size}) — ${formatCurrency(item.price * item.qty)}`,
      ),
      '',
      `Total: ${formatCurrency(items.reduce((sum, i) => sum + i.price * i.qty, 0))}`,
    ];
    if (buyerName.trim()) lines.push(`Name: ${buyerName.trim()}`);
    if (buyerPhone.trim()) lines.push(`Phone: ${buyerPhone.trim()}`);
    if (buyerNote.trim()) lines.push(`Note: ${buyerNote.trim()}`);

    const url = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-bold tracking-tight text-sapphire-900 whitespace-nowrap shrink-0"
          >
            {profile.shortName || 'Zhar FC'}
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <button
              type="button"
              onClick={onOpenNews}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              News
            </button>
            <span className="text-sapphire-800 font-semibold whitespace-nowrap shrink-0">
              Store
            </span>
            <button
              type="button"
              onClick={onOpenHistory}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              History
            </button>
            <button
              type="button"
              onClick={onOpenContact}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">Bag ({bagCount})</span>
            </button>
            <button
              type="button"
              onClick={onOpenTrials}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Register for Trials
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Store Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-10 lg:pt-16">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sapphire-800 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to home</span>
          </button>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-10">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0">
                  <ImageWithFallback
                    src={crestSrc}
                    alt={`${profile.name} crest`}
                    className="w-full h-full object-contain"
                    fallbackLabel="ZFC"
                    variant="crest"
                  />
                </div>
                <p className="text-xs font-medium text-sapphire-700">
                  Official Club Store · {profile.nickname || 'The Sapphire Pride'}
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Match kits, training wear, and supporter gear
              </h1>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Add items to your bag and send your order directly on WhatsApp to{' '}
                <span className="font-medium text-slate-900 tabular-nums">
                  {profile.whatsappNumber || '+263 782 320 633'}
                </span>{' '}
                to confirm sizing, payment, and pickup or delivery.
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto self-start md:self-auto shrink-0">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'kits', label: 'Match Kits' },
                  { id: 'training', label: 'Training' },
                  { id: 'accessories', label: 'Accessories' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Product Grid */}
        <section className="max-w-6xl mx-auto px-6 pb-20">
          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center border border-slate-200 rounded-xl bg-slate-50">
              <p className="font-display text-base font-semibold text-slate-900">
                No products in this category yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try another category or check back soon for new club releases.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
                const imgSrc = localProductPhotos[product.id] || product.imageUrl;
                const activeSize = getSize(product);

                return (
                  <article
                    key={product.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      <ImageWithFallback
                        src={imgSrc}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        fallbackLabel={product.name}
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            <span>{STORE_CATEGORY_LABELS[product.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span className={product.inStock ? 'text-emerald-700' : 'text-red-700'}>
                              {product.inStock ? 'In stock' : 'Sold out'}
                            </span>
                          </p>
                          <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 leading-snug">
                            {product.name}
                          </h2>
                        </div>
                        <p className="font-mono text-base font-semibold text-sapphire-900 tabular-nums shrink-0">
                          {formatCurrency(product.price)}
                        </p>
                      </div>

                      {product.description && (
                        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed flex-1">
                          {product.description}
                        </p>
                      )}

                      {product.sizes.length > 0 && (
                        <div className="mt-4">
                          <p className="text-xs font-medium text-slate-500 mb-2">Size</p>
                          <div className="flex flex-wrap gap-1.5">
                            {product.sizes.map((size) => {
                              const selected = activeSize === size;
                              return (
                                <button
                                  key={size}
                                  type="button"
                                  disabled={!product.inStock}
                                  onClick={() =>
                                    setSelectedSizes((prev) => ({ ...prev, [product.id]: size }))
                                  }
                                  className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors ${
                                    selected
                                      ? 'bg-sapphire-700 text-white border-sapphire-700'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                  } disabled:opacity-50`}
                                >
                                  {size}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!product.inStock}
                          onClick={() => addToBag(product)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                          <span>{product.inStock ? 'Add to Bag' : 'Out of Stock'}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Share ${product.name}`}
                          onClick={async () => {
                            const result = await shareContent({
                              title: `${product.name} — ${profile.shortName || 'Zhar FC'} Store`,
                              text: `${formatCurrency(product.price)} · ${product.description || 'Available now at the Club Store.'}`,
                              url: `${window.location.origin}${window.location.pathname}#store`,
                            });
                            if (result === 'copied') {
                              setSharedProductId(product.id);
                              window.setTimeout(() => {
                                setSharedProductId((prev) => (prev === product.id ? null : prev));
                              }, 2000);
                            }
                          }}
                          className="w-10 h-10 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0 transition-colors"
                        >
                          {sharedProductId === product.id ? (
                            <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <Share2 className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                        {canDownloadUrl(imgSrc) && (
                          <button
                            type="button"
                            aria-label={`Download ${product.name} photo`}
                            onClick={() => void downloadMediaFile(imgSrc, product.name, false)}
                            className="w-10 h-10 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0 transition-colors"
                          >
                            <Download className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Bag Slide-over Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setBagOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Order Bag ({bagCount})
                </h2>
                <p className="text-xs text-slate-500">Order directly on WhatsApp</p>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Close bag"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {bag.length === 0 ? (
                <div className="py-12 text-center">
                  <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-900">Your bag is empty</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add kits, training gear, or accessories to start your order.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="divide-y divide-slate-200">
                    {bag.map((item) => (
                      <div key={item.key} className="py-4 first:pt-0 flex items-start gap-3.5">
                        <div className="w-16 h-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                          <ImageWithFallback
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            fallbackLabel={item.name}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Size: {item.size} · {formatCurrency(item.price)}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center border border-slate-200 rounded-md">
                              <button
                                type="button"
                                onClick={() => updateQty(item.key, -1)}
                                aria-label="Decrease quantity"
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.key, 1)}
                                aria-label="Increase quantity"
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <p className="text-xs font-medium text-slate-700">Your details (optional)</p>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="tel"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="Phone number"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={buyerNote}
                      onChange={(e) => setBuyerNote(e.target.value)}
                      placeholder="Pickup / delivery note"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            {bag.length > 0 && (
              <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Order total</span>
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatCurrency(bagTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openOrderWhatsapp(bag)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Order on WhatsApp</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {profile.name} · {profile.motto}
          </p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={onBackHome} className="hover:text-sapphire-800">
              Home
            </button>
            <button type="button" onClick={onOpenNews} className="hover:text-sapphire-800">
              News
            </button>
            <button type="button" onClick={onOpenHistory} className="hover:text-sapphire-800">
              History
            </button>
            <button type="button" onClick={onOpenAdmin} className="hover:text-sapphire-800">
              Admin Hub
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
