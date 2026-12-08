import { Head, Link, router } from '@inertiajs/react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ExternalLink,
  Package,
  Pencil,
  Plus,
  Search,
  Tag,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { destroy } from '@/actions/App/Http/Controllers/Catalog/ArticleController';
import Heading from '@/components/heading';
import SortableTableHead from '@/components/sortable-table-head';
import TablePagination from '@/components/table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import {
  create as createArticleRoute,
  edit as editArticleRoute,
  index,
} from '@/routes/catalog/articles';
import { create as createStockAdjustmentRoute } from '@/routes/inventory/adjustments';
import {
  index as priceListsIndexRoute,
  show as priceListShowRoute,
} from '@/routes/pricing/price-lists';
import type { BreadcrumbItem } from '@/types';
import ManageArticleSuppliersDialog from './components/manage-article-suppliers-dialog';

type Article = App.Data.Catalog.ArticleData;
type Category = App.Data.Catalog.CategoryData;
type Supplier = App.Data.Purchasing.SupplierData;

type SortColumn =
  | 'internal_code'
  | 'description'
  | 'category_name'
  | 'brand_name'
  | 'unit_of_measure_name'
  | 'status';

type OnlineQuickActions = {
  suggested_price_list_id: number | null;
  online_warehouse_id: number | null;
};

type Props = {
  articles: Article[];
  categories: Category[];
  availableSuppliers: Supplier[];
  onlineQuickActions?: OnlineQuickActions;
};

const statusBadgeVariant = (status: string) => {
  return status === 'active' ? ('default' as const) : ('secondary' as const);
};

export default function ArticlesIndex({
  articles = [],
  categories = [],
  availableSuppliers = [],
  onlineQuickActions = {
    suggested_price_list_id: null,
    online_warehouse_id: null,
  },
}: Props) {
  const can = useCan();
  const canManagePricing = can('manage-pricing');
  const canManageStock = can('manage-stock');

  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('description');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [managingSuppliersArticle, setManagingSuppliersArticle] =
    useState<Article | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  const categoryPath = (categoryId: number) => {
    const category = categories.find((c) => c.id === categoryId);

    if (!category) {
      return '—';
    }

    if (!category.parent_id) {
      return category.name;
    }

    const parent = categories.find((c) => c.id === category.parent_id);

    return parent ? `${parent.name} > ${category.name}` : category.name;
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column as SortColumn);
      setSortDirection('asc');
    }
  };

  const filteredArticles = articles.filter((article) => {
    const term = searchTerm.trim().toLowerCase();

    return (
      article.description.toLowerCase().includes(term) ||
      article.internal_code.toLowerCase().includes(term) ||
      (article.barcode ?? '').toLowerCase().includes(term) ||
      (article.brand_name ?? '').toLowerCase().includes(term) ||
      article.unit_of_measure_name.toLowerCase().includes(term)
    );
  });

  const sortedArticles = [...filteredArticles].sort((a, b) => {
    let aVal = '';
    let bVal = '';

    if (sortColumn === 'category_name') {
      aVal = categoryPath(a.category_id);
      bVal = categoryPath(b.category_id);
    } else if (sortColumn === 'brand_name') {
      aVal = a.brand_name ?? '';
      bVal = b.brand_name ?? '';
    } else {
      aVal = a[sortColumn] ?? '';
      bVal = b[sortColumn] ?? '';
    }

    const cmp = aVal.localeCompare(bVal, 'es', {
      numeric: true,
      sensitivity: 'base',
    });

    return sortDirection === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sortedArticles.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedArticles = sortedArticles.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE,
  );

  const deactivate = (article: Article) => {
    router.delete(destroy.url({ article: article.id }), {
      preserveScroll: true,
      onSuccess: () =>
        toast.success(`"${article.description}" fue dado de baja`),
      onError: (errors) =>
        toast.error(errors.article ?? 'No se pudo dar de baja el artículo'),
    });
  };

  const renderOnlineReadiness = (article: Article) => {
    const readiness = article.online_readiness;

    if (!readiness || readiness.status === 'not_publishable') {
      return (
        <Badge variant="secondary" className="text-muted-foreground">
          No publicable
        </Badge>
      );
    }

    if (readiness.status === 'visible') {
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 className="size-3" />
          {readiness.label}
        </Badge>
      );
    }

    const isOutOfStock = readiness.status === 'out_of_stock';
    const priceHref = onlineQuickActions.suggested_price_list_id
      ? priceListShowRoute(onlineQuickActions.suggested_price_list_id)
      : priceListsIndexRoute();
    const stockHref = createStockAdjustmentRoute(
      onlineQuickActions.online_warehouse_id
        ? { query: { warehouse_id: onlineQuickActions.online_warehouse_id } }
        : undefined,
    );

    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex cursor-pointer items-center focus:outline-none"
            title="Ver requisitos pendientes para la tienda online"
          >
            <Badge
              variant="outline"
              className={
                isOutOfStock
                  ? 'gap-1 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
                  : 'gap-1 border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20'
              }
            >
              <AlertCircle className="size-3" />
              {readiness.label}
            </Badge>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {isOutOfStock
                ? 'Visible en tienda, sin stock'
                : 'No aparece en la tienda online'}
            </p>
            <p className="text-xs text-muted-foreground">
              Requisitos pendientes para venderlo online:
            </p>
          </div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {readiness.missing_requirements.map((req) => (
              <li key={req}>{req}</li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5 pt-1">
            {!readiness.has_online_price && canManagePricing && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="justify-between"
              >
                <Link href={priceHref}>
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className="size-3.5" />
                    Asignar precio
                  </span>
                  <ExternalLink className="size-3" />
                </Link>
              </Button>
            )}
            {!readiness.has_online_price && !canManagePricing && (
              <p className="text-xs text-muted-foreground">
                La asignación de precios requiere permiso de Gerente o
                Administrador.
              </p>
            )}
            {!readiness.has_online_stock && canManageStock && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="justify-between"
              >
                <Link href={stockHref}>
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="size-3.5" />
                    Cargar stock inicial
                  </span>
                  <ExternalLink className="size-3" />
                </Link>
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    );
  };

  return (
    <>
      <Head title="Artículos" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Artículos"
          description="Administrá el catálogo único de artículos compartido por sucursales y canales."
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por descripción, código interno o de barras..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Button asChild>
            <Link href={createArticleRoute()}>
              <Plus className="mr-1.5 size-4" />
              Nuevo artículo
            </Link>
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-sidebar-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  column="internal_code"
                  label="Código interno"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-32"
                />
                <SortableTableHead
                  column="description"
                  label="Descripción"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="min-w-[200px]"
                />
                <SortableTableHead
                  column="category_name"
                  label="Categoría"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-44"
                />
                <SortableTableHead
                  column="brand_name"
                  label="Marca"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-32"
                />
                <SortableTableHead
                  column="unit_of_measure_name"
                  label="Unidad"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-24"
                />
                <TableHead className="w-20">IVA</TableHead>
                <SortableTableHead
                  column="status"
                  label="Estado"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-24"
                />
                <TableHead className="w-32">Tienda online</TableHead>
                <TableHead className="w-36 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredArticles.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-12 text-center text-muted-foreground"
                  >
                    No se encontraron artículos registrados.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedArticles.map((article) => (
                  <TableRow key={article.id}>
                    <TableCell className="font-medium">
                      {article.internal_code}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {article.image_url && (
                          <img
                            src={article.image_url}
                            alt={article.description}
                            className="size-8 shrink-0 rounded border border-border bg-background object-contain p-0.5"
                          />
                        )}
                        <span>{article.description}</span>
                      </div>
                    </TableCell>
                    <TableCell>{categoryPath(article.category_id)}</TableCell>
                    <TableCell>{article.brand_name ?? '—'}</TableCell>
                    <TableCell>{article.unit_of_measure_name}</TableCell>
                    <TableCell>
                      {article.vat_rate_percentage !== null &&
                      article.vat_rate_percentage !== undefined
                        ? `${article.vat_rate_percentage}%`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(article.status)}>
                        {article.status_label}
                      </Badge>
                    </TableCell>
                    <TableCell>{renderOnlineReadiness(article)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setManagingSuppliersArticle(article)}
                        aria-label={`Gestionar proveedores de ${article.description}`}
                        title="Proveedores"
                      >
                        <Truck className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        aria-label={`Editar ${article.description}`}
                        title="Editar artículo"
                      >
                        <Link href={editArticleRoute(article.id)}>
                          <Pencil className="size-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deactivate(article)}
                        disabled={article.status === 'inactive'}
                        aria-label={`Dar de baja ${article.description}`}
                        title={
                          article.status === 'inactive'
                            ? 'Ya está inactivo'
                            : 'Dar de baja (inactivar)'
                        }
                      >
                        <Ban className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <TablePagination
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          totalItems={filteredArticles.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          entityName="artículos"
        />
      </div>
      <ManageArticleSuppliersDialog
        article={
          managingSuppliersArticle
            ? (articles.find((a) => a.id === managingSuppliersArticle.id) ??
              managingSuppliersArticle)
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
