import { Head, Link, router, usePage } from '@inertiajs/react';
import {
  ArrowRight,
  Barcode,
  CheckCircle2,
  FilterX,
  Loader2,
  Minus,
  Package,
  PackageSearch,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
} from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'sonner';
import TablePagination from '@/components/table-pagination';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  clampQuantity,
  nextQuantity,
  quantityLimit,
} from '@/lib/ecommerce-quantity';
import { login } from '@/routes';
import { home, register as storeRegister } from '@/routes/tienda';
import * as cartRoutes from '@/routes/tienda/cart';
import type { BreadcrumbItem } from '@/types';
import {
  CatalogFiltersSidebar,
  CatalogToolbar,
} from './components/catalog-filters';

const numberFormatter = new Intl.NumberFormat('es-AR');

type Article = App.Data.Ecommerce.OnlineCatalogArticleData;
type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;

type PaginationProps = {
  data: Article[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

type Props = {
  articles: PaginationProps;
  suggestedArticles?: Article[];
  categories: Category[];
  brands: Brand[];
  activeCategory?: Category | null;
  activeBrand?: Brand | null;
  filters: {
    search: string;
    category_id: string;
    brand_id: string;
    min_price: string;
    max_price: string;
    sort: string;
  };
};

function ArticleCardImage({
  src,
  alt,
  size = 'card',
}: {
  src?: string | null;
  alt: string;
  size?: 'card' | 'modal';
}) {
  const [hasError, setHasError] = useState(false);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={alt}
        className={`size-full object-contain transition-transform duration-300 ${
          size === 'card' ? 'p-3 group-hover:scale-105' : 'p-4'
        }`}
        loading="lazy"
        onError={() => setHasError(true)}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-muted/50 text-muted-foreground/60 shadow-inner transition-transform duration-200 ${
        size === 'card'
          ? 'size-20 rounded-2xl group-hover:scale-105'
          : 'size-32 rounded-3xl'
      }`}
    >
      <Package className={size === 'card' ? 'size-10' : 'size-16'} />
    </div>
  );
}

function ArticleCard({
  article,
  qty,
  isAdding = false,
  onUpdateQuantity,
  onAddToCart,
  onPreview,
}: {
  article: Article;
  qty: number;
  isAdding?: boolean;
  onUpdateQuantity: (
    id: number,
    delta: number,
    allowsDecimals: boolean,
    maximum: string,
  ) => void;
  onAddToCart: (article: Article, qty: number) => void;
  onPreview: (article: Article) => void;
}) {
  const isOutOfStock =
    article.availability_status === 'sin_stock' ||
    quantityLimit(article.available_quantity, article.allows_decimals) <= 0;
  const availableQty = quantityLimit(
    article.available_quantity,
    article.allows_decimals,
  );

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Clickable Image Area */}
      <button
        type="button"
        onClick={() => onPreview(article)}
        aria-label={`Ver detalles de ${article.description}`}
        className="relative flex aspect-[4/3] w-full cursor-pointer items-center justify-center overflow-hidden border-b border-border bg-white text-left select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset dark:bg-muted/20"
      >
        <ArticleCardImage
          key={article.id}
          src={article.image_url}
          alt={article.description}
          size="card"
        />

        {article.is_particular_price && (
          <div className="pointer-events-none absolute top-2.5 right-12 left-2.5 flex items-start">
            <Badge className="max-w-full gap-1 bg-primary text-[10px] font-medium text-primary-foreground shadow-xs">
              <Tag className="size-2.5 shrink-0" />
              <span className="truncate">Precio preferencial</span>
            </Badge>
          </div>
        )}

        {/* Quick View Visual Indicator */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full border border-border/60 bg-background/85 text-muted-foreground shadow-xs backdrop-blur-xs transition-colors group-hover:bg-background group-hover:text-foreground"
        >
          <Search className="size-3.5" />
        </span>
      </button>

      {/* Article Info Body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div className="space-y-1">
          {(article.brand_name ||
            article.availability_status !== 'disponible') && (
            <div className="flex min-h-4 items-center justify-between gap-2">
              {article.brand_name ? (
                <span
                  title={article.brand_name}
                  className="min-w-0 truncate text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  {article.brand_name}
                </span>
              ) : (
                <span className="text-[11px] text-transparent select-none">
                  -
                </span>
              )}
              {article.availability_status === 'sin_stock' ? (
                <Badge
                  variant="destructive"
                  className="shrink-0 text-[10px] font-semibold"
                >
                  Sin stock
                </Badge>
              ) : article.availability_status === 'ultimas_unidades' ? (
                <Badge
                  variant="outline"
                  className="shrink-0 border-amber-500/40 bg-amber-500/10 text-[10px] font-medium text-amber-700 dark:text-amber-400"
                >
                  Últimas unidades
                </Badge>
              ) : null}
            </div>
          )}
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm leading-snug font-bold [overflow-wrap:anywhere] text-foreground">
            <button
              type="button"
              onClick={() => onPreview(article)}
              title={article.description}
              className="cursor-pointer text-left transition-colors hover:text-primary focus-visible:underline focus-visible:outline-none"
            >
              {article.description}
            </button>
          </h3>
          <p className="text-xs text-muted-foreground">
            Venta por {article.unit_of_measure_name.toLowerCase()}
          </p>
        </div>

        {/* Price and Add to Cart Section */}
        <div className="space-y-2.5 border-t border-border/50 pt-2.5">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-lg font-extrabold tracking-tight whitespace-nowrap text-primary tabular-nums xl:text-xl">
                {article.formatted_price}
              </span>
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                /{article.unit_of_measure_abbreviation || 'u'}
              </span>
            </div>
            {article.is_particular_price && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-primary">
                <Tag className="size-3 shrink-0" />
                Precio de tu lista particular
              </p>
            )}
          </div>

          {/* Quantity Stepper and Add Button */}
          <div className="flex items-center gap-2">
            <div className="flex shrink-0 items-center rounded-lg border border-border bg-muted/30 p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-md text-muted-foreground hover:text-foreground"
                onClick={() =>
                  onUpdateQuantity(
                    article.id,
                    -1,
                    article.allows_decimals,
                    article.available_quantity,
                  )
                }
                disabled={
                  isOutOfStock ||
                  nextQuantity(
                    qty,
                    -1,
                    article.available_quantity,
                    article.allows_decimals,
                  ) === qty
                }
                title="Disminuir cantidad"
              >
                <Minus className="size-3" />
              </Button>
              <span className="w-8 text-center text-xs font-semibold tabular-nums">
                {qty}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-md text-muted-foreground hover:text-foreground"
                onClick={() =>
                  onUpdateQuantity(
                    article.id,
                    1,
                    article.allows_decimals,
                    article.available_quantity,
                  )
                }
                disabled={isOutOfStock || qty >= availableQty}
                title="Aumentar cantidad"
              >
                <Plus className="size-3" />
              </Button>
            </div>

            <Button
              type="button"
              disabled={isOutOfStock || isAdding}
              aria-busy={isAdding}
              variant={isOutOfStock ? 'secondary' : 'default'}
              className="h-8 min-w-0 flex-1 gap-1.5 px-2.5 text-xs font-semibold"
              onClick={() => onAddToCart(article, qty)}
            >
              {isOutOfStock ? (
                'Sin stock'
              ) : isAdding ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span className="sr-only">Añadiendo...</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="size-3.5 shrink-0" />
                  Añadir
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StoreHome({
  articles,
  suggestedArticles = [],
  categories,
  brands,
  activeCategory,
  activeBrand,
  filters,
}: Props) {
  const { auth, flash } = usePage().props;
  const user = auth?.user;
  const flashSuccess =
    typeof flash?.success === 'string' ? flash.success : null;

  // Modal preview state
  const [previewArticle, setPreviewArticle] = useState<Article | null>(null);

  // Quantities state per article
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  const getArticleQty = (article: Article): number =>
    clampQuantity(
      quantities[article.id] ?? 1,
      article.available_quantity,
      article.allows_decimals,
    );

  const updateQuantity = (
    articleId: number,
    delta: number,
    allowsDecimals: boolean,
    maximum: string,
  ) => {
    setQuantities((prev) => ({
      ...prev,
      [articleId]: nextQuantity(
        prev[articleId] ?? 1,
        delta,
        maximum,
        allowsDecimals,
      ),
    }));
  };

  // Loading state when adding article to cart
  const [loadingArticleId, setLoadingArticleId] = useState<number | null>(null);

  const handleAddToCart = (article: Article, explicitQty?: number) => {
    const qty = explicitQty ?? getArticleQty(article);

    if (!user) {
      toast.info('Iniciá sesión para armar tu carrito de compras', {
        action: {
          label: 'Iniciar sesión',
          onClick: () => router.visit(login.url()),
        },
      });

      return;
    }

    setLoadingArticleId(article.id);
    router.post(
      cartRoutes.store.url(),
      {
        article_id: article.id,
        quantity: qty,
      },
      {
        preserveScroll: true,
        onSuccess: () => {
          router.flushAll();
          toast.success(
            `Agregaste ${qty} ${article.unit_of_measure_abbreviation || 'u.'} de "${article.description}" al carrito`,
          );
        },
        onError: (errors) => {
          const firstError = Object.values(errors)[0];
          toast.error(
            typeof firstError === 'string'
              ? firstError
              : 'No se pudo agregar el artículo al carrito.',
          );
        },
        onFinish: () => {
          setLoadingArticleId(null);
        },
      },
    );
  };

  const handleApplyFilters = (newFilters: Partial<Props['filters']>) => {
    const merged = {
      ...filters,
      ...newFilters,
    };

    const query: Record<string, string | number> = {};

    if (merged.search?.trim()) {
      query.search = merged.search.trim();
    }

    if (merged.category_id && merged.category_id !== 'all') {
      query.category_id = merged.category_id;
    }

    if (merged.brand_id && merged.brand_id !== 'all') {
      query.brand_id = merged.brand_id;
    }

    if (merged.min_price && merged.min_price.trim() !== '') {
      query.min_price = merged.min_price.trim();
    }

    if (merged.max_price && merged.max_price.trim() !== '') {
      query.max_price = merged.max_price.trim();
    }

    if (merged.sort && merged.sort !== 'relevance') {
      query.sort = merged.sort;
    }

    router.get(
      home.url({ query }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        onError: (errs) => {
          if (errs.max_price || errs.min_price) {
            toast.error(errs.max_price || errs.min_price);
          }
        },
      },
    );
  };

  const resetFilters = () => {
    router.get(home.url(), {}, { preserveState: true, preserveScroll: true });
  };

  const changePage = (page: number) => {
    const query: Record<string, string | number> = { page };

    if (filters.search?.trim()) {
      query.search = filters.search.trim();
    }

    if (filters.category_id && filters.category_id !== 'all') {
      query.category_id = filters.category_id;
    }

    if (filters.brand_id && filters.brand_id !== 'all') {
      query.brand_id = filters.brand_id;
    }

    if (filters.min_price && filters.min_price.trim() !== '') {
      query.min_price = filters.min_price.trim();
    }

    if (filters.max_price && filters.max_price.trim() !== '') {
      query.max_price = filters.max_price.trim();
    }

    if (filters.sort && filters.sort !== 'relevance') {
      query.sort = filters.sort;
    }

    router.get(
      home.url({ query }),
      {},
      { preserveState: true, preserveScroll: true },
    );
  };

  const isFiltered =
    Boolean(filters.search) ||
    (Boolean(filters.category_id) && filters.category_id !== 'all') ||
    (Boolean(filters.brand_id) && filters.brand_id !== 'all') ||
    Boolean(filters.min_price) ||
    Boolean(filters.max_price) ||
    (Boolean(filters.sort) && filters.sort !== 'relevance');

  const resolvedActiveCategory =
    filters.category_id && filters.category_id !== 'all'
      ? (categories.find((c) => String(c.id) === filters.category_id) ??
        activeCategory)
      : null;

  return (
    <>
      <Head title="Tienda Online | Supermercados La Linda" />

      <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
        {flashSuccess && (
          <Alert className="border-green-600/30 bg-green-500/10 text-green-700 dark:border-green-500/30 dark:text-green-400">
            <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
            <AlertTitle>Operación exitosa</AlertTitle>
            <AlertDescription>{flashSuccess}</AlertDescription>
          </Alert>
        )}

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5">
            <p className="text-sm text-foreground">
              <span className="font-semibold">Supermercados La Linda</span>
              <span className="text-muted-foreground">
                {' '}
                · Iniciá sesión para armar tu carrito y acceder a tus precios.
              </span>
            </p>
            <div className="flex items-center gap-2">
              <Button asChild size="sm" className="h-8 gap-1.5 text-xs">
                <Link href={storeRegister()}>
                  Crear cuenta
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 bg-card text-xs"
              >
                <Link href={login()}>Iniciar sesión</Link>
              </Button>
            </div>
          </div>
        )}

        {/* Main 2-Column Layout: Sticky Filters Sidebar + Product Grid */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden w-56 shrink-0 rounded-xl border border-border bg-card p-4 shadow-2xs lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto xl:w-60">
            <CatalogFiltersSidebar
              categories={categories}
              brands={brands}
              activeCategory={activeCategory}
              activeBrand={activeBrand}
              filters={filters}
              onApplyFilters={handleApplyFilters}
              onResetFilters={resetFilters}
            />
          </aside>

          {/* Main Content Column */}
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {/* Compact Heading + Count */}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {resolvedActiveCategory?.name ?? 'Catálogo'}
                </h1>
                <span className="text-sm text-muted-foreground">
                  {isFiltered
                    ? articles.total === 1
                      ? '1 resultado'
                      : `${numberFormatter.format(articles.total)} resultados`
                    : articles.total === 1
                      ? '1 artículo'
                      : `${numberFormatter.format(articles.total)} artículos`}
                </span>
              </div>
            </div>

            {/* Search, Mobile Filters Trigger, Sort & Active Chips */}
            <CatalogToolbar
              categories={categories}
              brands={brands}
              activeCategory={activeCategory}
              activeBrand={activeBrand}
              filters={filters}
              onApplyFilters={handleApplyFilters}
              onResetFilters={resetFilters}
            />

            {/* Catalog Grid */}
            {articles.data.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {articles.data.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    qty={getArticleQty(article)}
                    isAdding={loadingArticleId === article.id}
                    onUpdateQuantity={updateQuantity}
                    onAddToCart={handleAddToCart}
                    onPreview={setPreviewArticle}
                  />
                ))}
              </div>
            ) : (
              /* Empty State + Suggestions */
              <div className="flex flex-col gap-8">
                <div className="my-2 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center">
                  <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                    <PackageSearch className="size-8" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground">
                    {isFiltered
                      ? 'No encontramos productos'
                      : 'Aún no hay productos disponibles'}
                  </h3>
                  <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                    {isFiltered
                      ? 'No hay artículos que coincidan con tu búsqueda o los filtros seleccionados.'
                      : 'Todavía no hay artículos publicados en la tienda online. Volvé a consultar pronto.'}
                  </p>
                  {isFiltered && (
                    <Button
                      variant="outline"
                      onClick={resetFilters}
                      className="mt-5 gap-2"
                    >
                      <FilterX className="size-4" />
                      Ver todo el catálogo
                    </Button>
                  )}
                </div>

                {suggestedArticles.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                      <Sparkles className="size-5 text-amber-500" />
                      <h3 className="text-lg font-bold tracking-tight text-foreground">
                        Productos que te pueden interesar
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                      {suggestedArticles.map((article) => (
                        <ArticleCard
                          key={article.id}
                          article={article}
                          qty={getArticleQty(article)}
                          isAdding={loadingArticleId === article.id}
                          onUpdateQuantity={updateQuantity}
                          onAddToCart={handleAddToCart}
                          onPreview={setPreviewArticle}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Pagination */}
            <TablePagination
              currentPage={articles.current_page}
              totalPages={articles.last_page}
              totalItems={articles.total}
              pageSize={articles.per_page}
              onPageChange={changePage}
              entityName="artículos"
              className="mt-2"
            />
          </div>
        </div>
      </div>

      {/* Product Detail Modal */}
      <Dialog
        open={Boolean(previewArticle)}
        onOpenChange={(open) => !open && setPreviewArticle(null)}
      >
        {previewArticle && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto p-0 sm:max-w-xl md:max-w-2xl">
            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Modal Left: Product Graphic */}
              <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden border-b border-border bg-white md:border-r md:border-b-0 dark:bg-muted/20">
                <ArticleCardImage
                  key={previewArticle.id}
                  src={previewArticle.image_url}
                  alt={previewArticle.description}
                  size="modal"
                />

                <div className="pointer-events-none absolute top-4 right-12 left-4 flex flex-col items-start gap-1.5">
                  <Badge
                    variant="secondary"
                    title={previewArticle.category_name}
                    className="pointer-events-auto max-w-full border border-border/60 bg-background/90 text-xs backdrop-blur-xs"
                  >
                    <span className="truncate">
                      {previewArticle.category_name}
                    </span>
                  </Badge>

                  {previewArticle.is_particular_price && (
                    <Badge className="pointer-events-auto max-w-full gap-1 bg-primary text-xs font-medium text-primary-foreground">
                      <Tag className="size-3 shrink-0" />
                      <span className="truncate">Precio preferencial</span>
                    </Badge>
                  )}
                </div>
              </div>

              {/* Modal Right: Full Information */}
              <div className="flex min-w-0 flex-col justify-between p-6">
                <DialogHeader className="space-y-1.5 text-left">
                  {previewArticle.brand_name && (
                    <span
                      title={previewArticle.brand_name}
                      className="truncate pr-6 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                    >
                      {previewArticle.brand_name}
                    </span>
                  )}
                  <DialogTitle className="pr-6 text-xl leading-snug font-bold [overflow-wrap:anywhere] text-foreground">
                    {previewArticle.description}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Unidad de venta: {previewArticle.unit_of_measure_name} (
                    {previewArticle.unit_of_measure_abbreviation || 'u'})
                  </DialogDescription>
                </DialogHeader>

                {/* Technical Details Badges */}
                <div className="my-4 space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                  <div className="flex items-start justify-between gap-3">
                    <span className="shrink-0 font-medium text-foreground">
                      Código interno:
                    </span>
                    <span className="text-right font-mono break-all">
                      {previewArticle.internal_code}
                    </span>
                  </div>
                  {previewArticle.barcode && (
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex shrink-0 items-center gap-1 font-medium text-foreground">
                        <Barcode className="size-3.5" /> Código de barras:
                      </span>
                      <span className="text-right font-mono break-all">
                        {previewArticle.barcode}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <span className="shrink-0 font-medium text-foreground">
                      Lista aplicada:
                    </span>
                    <span className="text-right [overflow-wrap:anywhere]">
                      {previewArticle.price_list_name}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="shrink-0 font-medium text-foreground">
                      Admite decimales:
                    </span>
                    <span className="text-right">
                      {previewArticle.allows_decimals
                        ? 'Sí (por peso)'
                        : 'No (entero)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="shrink-0 font-medium text-foreground">
                      Disponibilidad:
                    </span>
                    <div className="shrink-0">
                      {previewArticle.availability_status === 'sin_stock' ? (
                        <Badge
                          variant="destructive"
                          className="text-[10px] font-semibold"
                        >
                          Sin stock
                        </Badge>
                      ) : previewArticle.availability_status ===
                        'ultimas_unidades' ? (
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 bg-amber-500/10 text-[10px] font-medium text-amber-700 dark:text-amber-400"
                        >
                          Últimas unidades
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/40 bg-emerald-500/10 text-[10px] font-medium text-emerald-700 dark:text-emerald-400"
                        >
                          Disponible
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Price and Cart Actions */}
                <div className="space-y-4 border-t border-border/60 pt-4">
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <span className="text-2xl font-extrabold tracking-tight whitespace-nowrap text-foreground tabular-nums sm:text-3xl">
                        {previewArticle.formatted_price}
                      </span>
                      <span className="shrink-0 text-sm font-medium text-muted-foreground">
                        /{previewArticle.unit_of_measure_abbreviation || 'u'}
                      </span>
                    </div>
                    {previewArticle.is_particular_price && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Tag className="size-3.5 shrink-0" />
                        Precio preferencial asignado a tu cuenta
                      </p>
                    )}
                  </div>

                  {/* Quantity and Action Button */}
                  {(() => {
                    const isPreviewOutOfStock =
                      previewArticle.availability_status === 'sin_stock' ||
                      quantityLimit(
                        previewArticle.available_quantity,
                        previewArticle.allows_decimals,
                      ) <= 0;
                    const previewAvailableQty = quantityLimit(
                      previewArticle.available_quantity,
                      previewArticle.allows_decimals,
                    );
                    const currentQty = getArticleQty(previewArticle);

                    return (
                      <div className="flex items-center gap-3">
                        <div className="flex shrink-0 items-center rounded-lg border border-border bg-muted/30 p-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-md"
                            onClick={() =>
                              updateQuantity(
                                previewArticle.id,
                                -1,
                                previewArticle.allows_decimals,
                                previewArticle.available_quantity,
                              )
                            }
                            disabled={
                              isPreviewOutOfStock ||
                              nextQuantity(
                                currentQty,
                                -1,
                                previewArticle.available_quantity,
                                previewArticle.allows_decimals,
                              ) === currentQty
                            }
                          >
                            <Minus className="size-3.5" />
                          </Button>
                          <span className="w-10 text-center text-sm font-semibold tabular-nums">
                            {currentQty}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-md"
                            onClick={() =>
                              updateQuantity(
                                previewArticle.id,
                                1,
                                previewArticle.allows_decimals,
                                previewArticle.available_quantity,
                              )
                            }
                            disabled={
                              isPreviewOutOfStock ||
                              currentQty >= previewAvailableQty
                            }
                          >
                            <Plus className="size-3.5" />
                          </Button>
                        </div>

                        <Button
                          type="button"
                          size="default"
                          disabled={
                            isPreviewOutOfStock ||
                            loadingArticleId === previewArticle.id
                          }
                          aria-busy={loadingArticleId === previewArticle.id}
                          variant={
                            isPreviewOutOfStock ? 'secondary' : 'default'
                          }
                          className="min-w-0 flex-1 gap-2"
                          onClick={() => {
                            handleAddToCart(previewArticle);
                            setPreviewArticle(null);
                          }}
                        >
                          {isPreviewOutOfStock ? (
                            'Sin stock'
                          ) : loadingArticleId === previewArticle.id ? (
                            <>
                              <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                              <span className="sr-only">Añadiendo...</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="size-4 shrink-0" />
                              <span className="truncate">
                                Añadir al carrito
                              </span>
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

StoreHome.layout = {
  breadcrumbs: [
    {
      title: 'Tienda Online',
      href: '/tienda',
    },
  ] satisfies BreadcrumbItem[],
};
