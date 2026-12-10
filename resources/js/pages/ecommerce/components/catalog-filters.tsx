import { usePage } from '@inertiajs/react';
import {
  ArrowUpDown,
  FilterX,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

export type CatalogFiltersState = {
  search: string;
  category_id: string;
  brand_id: string;
  min_price: string;
  max_price: string;
  sort: string;
};

export type CatalogFiltersProps = {
  categories: App.Data.Catalog.CategoryData[];
  brands: App.Data.Catalog.BrandData[];
  activeCategory?: App.Data.Catalog.CategoryData | null;
  activeBrand?: App.Data.Catalog.BrandData | null;
  filters: CatalogFiltersState;
  onApplyFilters: (newFilters: Partial<CatalogFiltersState>) => void;
  onResetFilters: () => void;
};

const SORT_LABELS: Record<string, string> = {
  relevance: 'Más relevantes',
  price_asc: 'Menor precio',
  price_desc: 'Mayor precio',
  name_asc: 'Nombre (A – Z)',
  name_desc: 'Nombre (Z – A)',
};

function countSidebarFilters(filters: CatalogFiltersState): number {
  let count = 0;

  if (filters.category_id && filters.category_id !== 'all') {
    count += 1;
  }

  if (filters.brand_id && filters.brand_id !== 'all') {
    count += 1;
  }

  if (filters.min_price?.trim() || filters.max_price?.trim()) {
    count += 1;
  }

  return count;
}

function SearchBarForm({
  search,
  onSearch,
  onClear,
}: {
  search: string;
  onSearch: (search: string) => void;
  onClear: () => void;
}) {
  const [localSearch, setLocalSearch] = useState(search);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(localSearch.trim());
  };

  const handleClear = () => {
    setLocalSearch('');
    onClear();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Buscar artículos (ej. leche, arroz, fideos)..."
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          className="h-9 bg-card pr-8 pl-9 text-sm"
        />
        {localSearch && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Limpiar búsqueda"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <Button type="submit" size="sm" className="h-9 shrink-0 gap-1.5 px-3.5">
        <Search className="size-3.5" />
        <span className="hidden sm:inline">Buscar</span>
      </Button>
    </form>
  );
}

function PriceRangeForm({
  minPrice,
  maxPrice,
  error,
  onApplyPrice,
}: {
  minPrice: string;
  maxPrice: string;
  error?: string;
  onApplyPrice: (min: string, max: string) => void;
}) {
  const [localMin, setLocalMin] = useState(minPrice);
  const [localMax, setLocalMax] = useState(maxPrice);
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = localMin.trim();
    const maxVal = localMax.trim();

    if (minVal !== '' && maxVal !== '' && Number(minVal) > Number(maxVal)) {
      setClientError(
        'El precio máximo debe ser mayor o igual al precio mínimo.',
      );

      return;
    }

    setClientError(null);
    onApplyPrice(minVal, maxVal);
  };

  const displayedError = clientError || error;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
            $
          </span>
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="Mín"
            aria-label="Precio mínimo"
            value={localMin}
            onChange={(e) => {
              setLocalMin(e.target.value);
              setClientError(null);
            }}
            className={cn(
              'h-8 [appearance:textfield] pr-2 pl-6 text-xs tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
              displayedError && 'border-destructive',
            )}
          />
        </div>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
            $
          </span>
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="Máx"
            aria-label="Precio máximo"
            value={localMax}
            onChange={(e) => {
              setLocalMax(e.target.value);
              setClientError(null);
            }}
            className={cn(
              'h-8 [appearance:textfield] pr-2 pl-6 text-xs tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
              displayedError && 'border-destructive',
            )}
          />
        </div>
      </div>
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        className="h-8 w-full text-xs font-medium"
      >
        Aplicar precio
      </Button>
      {displayedError && (
        <p className="text-[11px] leading-tight font-medium text-destructive">
          {displayedError}
        </p>
      )}
    </form>
  );
}

export function CatalogFiltersSidebar({
  categories,
  brands,
  activeCategory: activeCategoryProp,
  activeBrand: activeBrandProp,
  filters,
  onApplyFilters,
  onResetFilters,
  onAfterSelect,
}: CatalogFiltersProps & { onAfterSelect?: () => void }) {
  const { errors } = usePage<{ errors?: Record<string, string> }>().props;
  const priceError = errors?.max_price || errors?.min_price;

  const sidebarFilterCount = countSidebarFilters(filters);

  const activeCategory =
    categories.find((c) => String(c.id) === filters.category_id) ??
    activeCategoryProp;

  const activeBrand =
    brands.find((b) => String(b.id) === filters.brand_id) ?? activeBrandProp;

  const isAllCategories = !filters.category_id || filters.category_id === 'all';

  const handleCategoryClick = (categoryId: string) => {
    onApplyFilters({ category_id: categoryId });
    onAfterSelect?.();
  };

  const handleBrandChange = (brandId: string) => {
    onApplyFilters({ brand_id: brandId });
    onAfterSelect?.();
  };

  const handleApplyPrice = (min_price: string, max_price: string) => {
    onApplyFilters({ min_price, max_price });
    onAfterSelect?.();
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          <SlidersHorizontal className="size-3.5" />
          Filtros
        </span>
        {sidebarFilterCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onResetFilters();
              onAfterSelect?.();
            }}
            className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <FilterX className="size-3" />
            Limpiar
          </Button>
        )}
      </div>

      {/* Categories List */}
      {categories.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Categorías
          </h2>
          <nav
            aria-label="Categorías de productos"
            className="flex flex-col gap-0.5"
          >
            <button
              type="button"
              onClick={() => handleCategoryClick('all')}
              className={cn(
                'flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
                isAllCategories
                  ? 'bg-primary/10 font-semibold text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <span className="truncate">Todas las categorías</span>
            </button>

            {categories.map((category) => {
              const isActive = filters.category_id === String(category.id);

              return (
                <button
                  key={category.id}
                  type="button"
                  title={category.name}
                  onClick={() => handleCategoryClick(String(category.id))}
                  className={cn(
                    'flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
                    isActive
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <span className="truncate">{category.name}</span>
                </button>
              );
            })}

            {activeCategory &&
              !categories.some((c) => c.id === activeCategory.id) && (
                <button
                  key={activeCategory.id}
                  type="button"
                  title={activeCategory.name}
                  onClick={() => handleCategoryClick(String(activeCategory.id))}
                  className="flex w-full items-center rounded-lg bg-primary/10 px-2.5 py-1.5 text-left text-sm font-semibold text-primary transition-colors"
                >
                  <span className="truncate">{activeCategory.name}</span>
                </button>
              )}
          </nav>
        </div>
      )}

      <Separator />

      {/* Brand Selector */}
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Marca
        </h2>
        <Select
          value={filters.brand_id || 'all'}
          onValueChange={handleBrandChange}
        >
          <SelectTrigger className="h-9 w-full text-xs">
            <SelectValue placeholder="Todas las marcas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las marcas</SelectItem>
            {activeBrand && !brands.some((b) => b.id === activeBrand.id) && (
              <SelectItem key={activeBrand.id} value={String(activeBrand.id)}>
                {activeBrand.name}
              </SelectItem>
            )}
            {brands.map((brand) => (
              <SelectItem key={brand.id} value={String(brand.id)}>
                {brand.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Price Range */}
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Precio
        </h2>
        <PriceRangeForm
          key={`${filters.min_price}_${filters.max_price}`}
          minPrice={filters.min_price || ''}
          maxPrice={filters.max_price || ''}
          error={priceError}
          onApplyPrice={handleApplyPrice}
        />
      </div>
    </div>
  );
}

export function CatalogToolbar({
  categories,
  brands,
  activeCategory: activeCategoryProp,
  activeBrand: activeBrandProp,
  filters,
  onApplyFilters,
  onResetFilters,
}: CatalogFiltersProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const hasSearch = Boolean(filters.search?.trim());
  const hasCategory = Boolean(
    filters.category_id && filters.category_id !== 'all',
  );
  const hasBrand = Boolean(filters.brand_id && filters.brand_id !== 'all');
  const hasMinPrice = Boolean(filters.min_price?.trim());
  const hasMaxPrice = Boolean(filters.max_price?.trim());
  const hasCustomSort = Boolean(filters.sort && filters.sort !== 'relevance');

  const isFiltered =
    hasSearch ||
    hasCategory ||
    hasBrand ||
    hasMinPrice ||
    hasMaxPrice ||
    hasCustomSort;

  const sidebarFilterCount = countSidebarFilters(filters);

  const activeCategory =
    categories.find((c) => String(c.id) === filters.category_id) ??
    activeCategoryProp;
  const categoryLabel =
    activeCategory?.name ?? `Categoría #${filters.category_id}`;

  const activeBrand =
    brands.find((b) => String(b.id) === filters.brand_id) ?? activeBrandProp;
  const brandLabel = activeBrand?.name ?? `Marca #${filters.brand_id}`;

  return (
    <div className="flex flex-col gap-3">
      {/* Search + Mobile Filter Trigger + Sort */}
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        {/* Mobile/Tablet Filters Drawer Trigger */}
        <div className="lg:hidden">
          <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 bg-card px-3"
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Filtros</span>
                {sidebarFilterCount > 0 && (
                  <Badge className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px]">
                    {sidebarFilterCount}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-72 overflow-y-auto px-5 py-6"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Filtros del catálogo</SheetTitle>
              </SheetHeader>
              <CatalogFiltersSidebar
                categories={categories}
                brands={brands}
                activeCategory={activeCategoryProp}
                activeBrand={activeBrandProp}
                filters={filters}
                onApplyFilters={onApplyFilters}
                onResetFilters={onResetFilters}
                onAfterSelect={() => setMobileFiltersOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </div>

        <SearchBarForm
          key={filters.search}
          search={filters.search || ''}
          onSearch={(search) => onApplyFilters({ search })}
          onClear={() => onApplyFilters({ search: '' })}
        />

        {/* Sort Selector */}
        <div className="flex shrink-0 items-center gap-1.5">
          <ArrowUpDown className="hidden size-3.5 text-muted-foreground sm:block" />
          <Select
            value={filters.sort || 'relevance'}
            onValueChange={(val) => onApplyFilters({ sort: val })}
          >
            <SelectTrigger
              aria-label="Ordenar productos"
              className="h-9 w-[155px] bg-card text-xs sm:w-[170px]"
            >
              <SelectValue placeholder="Ordenar..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="relevance">Más relevantes</SelectItem>
              <SelectItem value="price_asc">Menor precio</SelectItem>
              <SelectItem value="price_desc">Mayor precio</SelectItem>
              <SelectItem value="name_asc">Nombre (A – Z)</SelectItem>
              <SelectItem value="name_desc">Nombre (Z – A)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {isFiltered && (
        <div className="flex flex-wrap items-center gap-1.5">
          {hasSearch && (
            <Badge
              variant="secondary"
              title={`Búsqueda: "${filters.search}"`}
              className="max-w-full gap-1.5 rounded-full border border-border/60 pr-1.5 pl-2.5 text-xs font-normal"
            >
              <span className="max-w-[200px] truncate sm:max-w-xs">
                Búsqueda: &ldquo;{filters.search}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => onApplyFilters({ search: '' })}
                className="shrink-0 rounded-full p-0.5 hover:bg-muted-foreground/20"
                aria-label="Quitar filtro de búsqueda"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}

          {hasCategory && (
            <Badge
              variant="secondary"
              title={`Categoría: ${categoryLabel}`}
              className="max-w-full gap-1.5 rounded-full border border-border/60 pr-1.5 pl-2.5 text-xs font-normal"
            >
              <span className="max-w-[200px] truncate sm:max-w-xs">
                {categoryLabel}
              </span>
              <button
                type="button"
                onClick={() => onApplyFilters({ category_id: 'all' })}
                className="shrink-0 rounded-full p-0.5 hover:bg-muted-foreground/20"
                aria-label="Quitar filtro de categoría"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}

          {hasBrand && (
            <Badge
              variant="secondary"
              title={`Marca: ${brandLabel}`}
              className="max-w-full gap-1.5 rounded-full border border-border/60 pr-1.5 pl-2.5 text-xs font-normal"
            >
              <span className="max-w-[200px] truncate sm:max-w-xs">
                Marca: {brandLabel}
              </span>
              <button
                type="button"
                onClick={() => onApplyFilters({ brand_id: 'all' })}
                className="shrink-0 rounded-full p-0.5 hover:bg-muted-foreground/20"
                aria-label="Quitar filtro de marca"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}

          {(hasMinPrice || hasMaxPrice) && (
            <Badge
              variant="secondary"
              className="max-w-full gap-1.5 rounded-full border border-border/60 pr-1.5 pl-2.5 text-xs font-normal"
            >
              <span className="max-w-[200px] truncate tabular-nums sm:max-w-xs">
                {hasMinPrice && hasMaxPrice
                  ? `Precio: $${filters.min_price} – $${filters.max_price}`
                  : hasMinPrice
                    ? `Precio mín: $${filters.min_price}`
                    : `Precio máx: $${filters.max_price}`}
              </span>
              <button
                type="button"
                onClick={() => onApplyFilters({ min_price: '', max_price: '' })}
                className="shrink-0 rounded-full p-0.5 hover:bg-muted-foreground/20"
                aria-label="Quitar filtro de precio"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}

          {hasCustomSort && (
            <Badge
              variant="secondary"
              className="max-w-full gap-1.5 rounded-full border border-border/60 pr-1.5 pl-2.5 text-xs font-normal"
            >
              <span className="max-w-[200px] truncate sm:max-w-xs">
                Orden: {SORT_LABELS[filters.sort] || filters.sort}
              </span>
              <button
                type="button"
                onClick={() => onApplyFilters({ sort: 'relevance' })}
                className="shrink-0 rounded-full p-0.5 hover:bg-muted-foreground/20"
                aria-label="Quitar orden personalizado"
              >
                <X className="size-3" />
              </button>
            </Badge>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <FilterX className="size-3" />
            Limpiar todo
          </Button>
        </div>
      )}
    </div>
  );
}
