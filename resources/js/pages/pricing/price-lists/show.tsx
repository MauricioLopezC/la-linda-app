import { Head, router } from '@inertiajs/react';
import { FilterX, Save, Search, Undo2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import type { ServerPaginatedData } from '@/components/data-table';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { panel } from '@/routes';
import { index, show } from '@/routes/pricing/price-lists';
import { destroy, store } from '@/routes/pricing/price-lists/items';
import type { BreadcrumbItem } from '@/types';
import { createPriceListArticleColumns } from './show-columns';

type PriceList = App.Data.Pricing.PriceListData;
type PriceListArticle = App.Data.Pricing.PriceListArticleData;

type Props = {
  priceList: PriceList;
  articles: ServerPaginatedData<PriceListArticle>;
  categories: App.Data.Catalog.CategoryData[];
  filters: {
    search?: string | null;
    category_id?: number | null;
    price_status?: string | null;
    per_page?: number;
  };
};

const PRICE_STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los artículos' },
  { value: 'with_price', label: 'Con precio asignado' },
  { value: 'without_price', label: 'Sin precio asignado' },
];

const VALIDITY_BADGE_VARIANT: Record<
  string,
  'default' | 'secondary' | 'outline'
> = {
  vigente: 'default',
  futura: 'outline',
  vencida: 'secondary',
};

/**
 * Compare a draft against the persisted price tolerating the formatting the user types
 * ("180", "180.0", "180.00" are all the same price already on file).
 */
const isSamePrice = (draft: string, stored: string | null): boolean => {
  const trimmed = draft.trim();

  if (trimmed === '') {
    return stored === null;
  }

  if (stored === null) {
    return false;
  }

  return Number(trimmed) === Number(stored);
};

export default function PriceListShow({
  priceList,
  articles,
  categories = [],
  filters,
}: Props) {
  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    filters.category_id ? String(filters.category_id) : 'all',
  );
  const [selectedPriceStatus, setSelectedPriceStatus] = useState<string>(
    filters.price_status ?? 'all',
  );
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [removingArticle, setRemovingArticle] =
    useState<PriceListArticle | null>(null);

  const handleDraftChange = useCallback((articleId: number, value: string) => {
    setDrafts((current) => ({
      ...current,
      [articleId]: value,
    }));
  }, []);

  const columns = useMemo(
    () =>
      createPriceListArticleColumns({
        drafts,
        rowErrors,
        onDraftChange: handleDraftChange,
        onRemovePrice: setRemovingArticle,
      }),
    [drafts, rowErrors, handleDraftChange],
  );

  const dirtyArticles = useMemo(
    () =>
      articles.data.filter((article) => {
        const draft = drafts[article.id];

        return draft !== undefined && !isSamePrice(draft, article.price);
      }),
    [articles.data, drafts],
  );

  const applyFilters = useCallback(
    (newFilters: {
      search?: string;
      category_id?: string;
      price_status?: string;
      page?: number;
      per_page?: number;
    }) => {
      const current = {
        search: newFilters.search ?? searchTerm,
        category_id: newFilters.category_id ?? selectedCategory,
        price_status: newFilters.price_status ?? selectedPriceStatus,
        per_page: newFilters.per_page ?? filters.per_page ?? articles.per_page,
      };

      const query: Record<string, string | number> = {};

      if (current.search.trim()) {
        query.search = current.search.trim();
      }

      if (current.category_id !== 'all') {
        query.category_id = current.category_id;
      }

      if (current.price_status !== 'all') {
        query.price_status = current.price_status;
      }

      if (current.per_page && current.per_page !== 25) {
        query.per_page = current.per_page;
      }

      if (newFilters.page && newFilters.page > 1) {
        query.page = newFilters.page;
      }

      router.get(
        show.url({ price_list: priceList.id }, { query }),
        {},
        {
          preserveState: true,
          preserveScroll: true,
          replace: true,
          only: ['articles', 'filters'],
          onStart: () => setIsTableLoading(true),
          onFinish: () => setIsTableLoading(false),
        },
      );
    },
    [
      searchTerm,
      selectedCategory,
      selectedPriceStatus,
      priceList.id,
      filters.per_page,
      articles.per_page,
    ],
  );

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSelectedPriceStatus('all');

    const perPage = filters.per_page ?? articles.per_page;

    router.get(
      show.url(
        { price_list: priceList.id },
        { query: perPage !== 25 ? { per_page: perPage } : {} },
      ),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: ['articles', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  const discardDrafts = () => {
    setDrafts({});
    setRowErrors({});
  };

  const savePrices = () => {
    if (dirtyArticles.length === 0) {
      return;
    }

    const emptied = dirtyArticles.filter(
      (article) => drafts[article.id]?.trim() === '',
    );

    if (emptied.length > 0) {
      toast.error(
        'Para dejar un artículo sin precio usá el botón de quitar precio, no borres el campo.',
      );

      return;
    }

    const prices = dirtyArticles.map((article) => ({
      article_id: article.id,
      price: drafts[article.id].trim(),
    }));

    setIsSaving(true);

    router.post(
      store.url({ price_list: priceList.id }),
      { prices },
      {
        preserveScroll: true,
        onSuccess: () => {
          discardDrafts();
          toast.success(
            prices.length === 1
              ? 'Precio guardado correctamente'
              : `Se guardaron ${prices.length} precios correctamente`,
          );
        },
        onError: (errors) => {
          // Server errors come back keyed by payload position (`prices.3.price`), so map each
          // one back to the article that occupied that position in this submission.
          const mapped: Record<number, string> = {};

          Object.entries(errors).forEach(([key, message]) => {
            const position = Number(key.split('.')[1]);
            const article = dirtyArticles[position];

            if (article && typeof message === 'string') {
              mapped[article.id] = message;
            }
          });

          setRowErrors(mapped);
          toast.error('Revisá los precios marcados en rojo');
        },
        onFinish: () => setIsSaving(false),
      },
    );
  };

  const confirmRemove = () => {
    if (!removingArticle) {
      return;
    }

    const article = removingArticle;

    router.delete(
      destroy.url({ price_list: priceList.id, article: article.id }),
      {
        preserveScroll: true,
        onSuccess: () => {
          setDrafts((current) => {
            const next = { ...current };
            delete next[article.id];

            return next;
          });
          toast.success(`Se quitó el precio de "${article.description}"`);
        },
        onError: () => toast.error('No se pudo quitar el precio'),
        onFinish: () => setRemovingArticle(null),
      },
    );
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedPriceStatus !== 'all';

  return (
    <>
      <Head title={`Precios · ${priceList.name}`} />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <Heading
            title={priceList.name}
            description={
              priceList.description ??
              'Cargá o corregí el precio de venta de cada artículo en esta lista.'
            }
          />
          <Button variant="outline" onClick={() => router.get(index.url())}>
            Volver a las listas
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sidebar-border bg-card p-4 shadow-xs">
          <Badge variant="outline">{priceList.scope_label}</Badge>
          {priceList.channel_label && (
            <Badge variant="outline">Canal: {priceList.channel_label}</Badge>
          )}
          <Badge variant={priceList.is_active ? 'default' : 'secondary'}>
            {priceList.is_active ? 'Activa' : 'Inactiva'}
          </Badge>
          <Badge
            variant={
              VALIDITY_BADGE_VARIANT[priceList.validity_status] ?? 'outline'
            }
          >
            {priceList.validity_status_label}
          </Badge>
          <span className="text-sm text-muted-foreground">
            Vigencia: {priceList.valid_from}
            {priceList.valid_to ? ` — ${priceList.valid_to}` : ' — sin fin'}
          </span>
          <span className="ml-auto text-sm font-medium text-foreground">
            {priceList.articles_with_price_count} artículos con precio
          </span>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-sidebar-border bg-card p-4 shadow-xs">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters({ search: searchTerm });
            }}
            className="grid grid-cols-1 gap-3 md:grid-cols-3"
          >
            <div className="relative min-w-0">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por código, descripción o código de barras..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                onBlur={() => applyFilters({ search: searchTerm })}
                className="pl-9"
              />
            </div>

            <div className="min-w-0">
              <Select
                value={selectedCategory}
                onValueChange={(value) => {
                  setSelectedCategory(value);
                  applyFilters({ category_id: value });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas las categorías" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las categorías</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0">
              <Select
                value={selectedPriceStatus}
                onValueChange={(value) => {
                  setSelectedPriceStatus(value);
                  applyFilters({ price_status: value });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Estado del precio" />
                </SelectTrigger>
                <SelectContent>
                  {PRICE_STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </form>

          {hasActiveFilters && (
            <div className="flex items-center justify-between border-t border-sidebar-border pt-2">
              <span className="text-xs text-muted-foreground">
                Filtros activos aplicados
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-8 text-xs text-muted-foreground hover:text-foreground"
              >
                <FilterX className="mr-1.5 size-3.5" />
                Limpiar filtros
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {dirtyArticles.length === 0
              ? 'Escribí los precios que quieras cargar o corregir y guardalos todos juntos.'
              : `${dirtyArticles.length} precio(s) sin guardar.`}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={discardDrafts}
              disabled={dirtyArticles.length === 0 || isSaving}
            >
              <Undo2 className="mr-1.5 size-4" />
              Descartar cambios
            </Button>
            <Button
              onClick={savePrices}
              disabled={dirtyArticles.length === 0 || isSaving}
            >
              <Save className="mr-1.5 size-4" />
              Guardar precios
              {dirtyArticles.length > 0 ? ` (${dirtyArticles.length})` : ''}
            </Button>
          </div>
        </div>

        <DataTable
          tableId="pricing-price-list-articles"
          columns={columns}
          data={articles.data}
          getRowId={(row) => String(row.id)}
          entityName="artículos"
          emptyMessage="No se encontraron artículos con los filtros aplicados."
          isLoading={isTableLoading}
          serverPagination={{
            meta: articles,
            onPageChange: (page) => applyFilters({ page }),
            onPageSizeChange: (per_page) => applyFilters({ per_page, page: 1 }),
          }}
        />
      </div>

      <Dialog
        open={removingArticle !== null}
        onOpenChange={(open) => !open && setRemovingArticle(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Quitar precio de la lista</DialogTitle>
            <DialogDescription>
              ¿Querés quitar el precio de &quot;
              {removingArticle?.description}&quot; en la lista {priceList.name}?
              El artículo vuelve a quedar sin precio en esta lista.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRemovingArticle(null)}
            >
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={confirmRemove}>
              Quitar precio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

PriceListShow.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Precios', href: '#' },
    { title: 'Listas de Precios', href: index() },
    { title: 'Precios de la lista', href: '#' },
  ] satisfies BreadcrumbItem[],
};
