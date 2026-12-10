import { Head, Link, router } from '@inertiajs/react';
import { Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { destroy } from '@/actions/App/Http/Controllers/Catalog/ArticleController';
import { DataTable } from '@/components/data-table';
import type {
  ServerPaginatedData,
  ServerSortState,
} from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import { create as createArticleRoute, index } from '@/routes/catalog/articles';
import type { BreadcrumbItem } from '@/types';
import { createArticleColumns } from './columns';
import type { OnlineQuickActions } from './columns';
import ManageArticleSuppliersDialog from './components/manage-article-suppliers-dialog';

type Article = App.Data.Catalog.ArticleData;
type Category = App.Data.Catalog.CategoryData;
type Supplier = App.Data.Purchasing.SupplierData;

type ArticleFilters = {
  search: string;
  sort: string;
  direction: 'asc' | 'desc';
  per_page: number;
};

type Props = {
  articles: ServerPaginatedData<Article>;
  categories: Category[];
  availableSuppliers: Supplier[];
  filters: ArticleFilters;
  onlineQuickActions?: OnlineQuickActions;
};

export default function ArticlesIndex({
  articles,
  categories = [],
  availableSuppliers = [],
  filters,
  onlineQuickActions = {
    suggested_price_list_id: null,
    online_warehouse_id: null,
  },
}: Props) {
  const can = useCan();
  const canManagePricing = can('manage-pricing');
  const canManageStock = can('manage-stock');

  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [managingSuppliersArticle, setManagingSuppliersArticle] =
    useState<Article | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const categoryPath = useCallback(
    (categoryId: number) => {
      const category = categories.find((c) => c.id === categoryId);

      if (!category) {
        return '—';
      }

      if (!category.parent_id) {
        return category.name;
      }

      const parent = categories.find((c) => c.id === category.parent_id);

      return parent ? `${parent.name} > ${category.name}` : category.name;
    },
    [categories],
  );

  const navigateTable = useCallback(
    (overrides: {
      search?: string;
      sort?: string;
      direction?: 'asc' | 'desc';
      page?: number;
      per_page?: number;
    }) => {
      const nextSearch = overrides.search ?? searchTerm;
      const nextSort = overrides.sort ?? filters.sort;
      const nextDirection = overrides.direction ?? filters.direction;
      const nextPerPage = overrides.per_page ?? filters.per_page;
      const nextPage = overrides.page;

      const query: Record<string, string | number | undefined> = {
        search: nextSearch.trim() || undefined,
        sort: nextSort !== 'description' ? nextSort : undefined,
        direction: nextDirection !== 'asc' ? nextDirection : undefined,
        per_page: nextPerPage !== 10 ? nextPerPage : undefined,
        page: nextPage && nextPage > 1 ? nextPage : undefined,
      };

      router.get(
        index.url({ query }),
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
    [searchTerm, filters.sort, filters.direction, filters.per_page],
  );

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      navigateTable({ search: value, page: 1 });
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const handleServerSortChange = useCallback(
    (next: ServerSortState) => {
      navigateTable({
        sort: next.column,
        direction: next.direction,
        page: 1,
      });
    },
    [navigateTable],
  );

  const deactivate = useCallback((article: Article) => {
    router.delete(destroy.url({ article: article.id }), {
      preserveScroll: true,
      onSuccess: () =>
        toast.success(`"${article.description}" fue dado de baja`),
      onError: (errors) =>
        toast.error(errors.article ?? 'No se pudo dar de baja el artículo'),
    });
  }, []);

  const columns = useMemo(
    () =>
      createArticleColumns({
        getCategoryPath: categoryPath,
        onlineQuickActions,
        canManagePricing,
        canManageStock,
        onManageSuppliers: setManagingSuppliersArticle,
        onDeactivate: deactivate,
      }),
    [
      categoryPath,
      onlineQuickActions,
      canManagePricing,
      canManageStock,
      deactivate,
    ],
  );

  return (
    <>
      <Head title="Artículos" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Artículos"
          description="Administrá el catálogo único de artículos compartido por sucursales y canales."
        />
        <DataTable
          tableId="catalog.articles"
          columns={columns}
          data={articles.data}
          getRowId={(article) => String(article.id)}
          entityName="artículos"
          emptyMessage="No se encontraron artículos registrados."
          isLoading={isTableLoading}
          serverSorting={{
            state: {
              column: filters.sort,
              direction: filters.direction,
            },
            onChange: handleServerSortChange,
          }}
          serverPagination={{
            meta: articles,
            onPageChange: (page) => navigateTable({ page }),
            onPageSizeChange: (perPage) =>
              navigateTable({ per_page: perPage, page: 1 }),
          }}
          toolbar={
            <div className="relative w-full max-w-sm">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por descripción, código interno o de barras..."
                value={searchTerm}
                onChange={(event) => handleSearchChange(event.target.value)}
                className="pr-8 pl-9"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          }
          toolbarActions={
            <Button asChild>
              <Link href={createArticleRoute()}>
                <Plus className="mr-1.5 size-4" />
                Nuevo artículo
              </Link>
            </Button>
          }
        />
      </div>
      <ManageArticleSuppliersDialog
        article={
          managingSuppliersArticle
            ? (articles.data.find(
                (a) => a.id === managingSuppliersArticle.id,
              ) ?? managingSuppliersArticle)
            : null
        }
        open={managingSuppliersArticle !== null}
        onOpenChange={(open) => {
          if (!open) {
            setManagingSuppliersArticle(null);
          }
        }}
        availableSuppliers={availableSuppliers}
      />
    </>
  );
}

ArticlesIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Artículos', href: index() },
  ] satisfies BreadcrumbItem[],
};
