import { Link } from '@inertiajs/react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ExternalLink,
  Package,
  Pencil,
  Tag,
  Truck,
} from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { edit as editArticleRoute } from '@/routes/catalog/articles';
import { create as createStockAdjustmentRoute } from '@/routes/inventory/adjustments';
import {
  index as priceListsIndexRoute,
  show as priceListShowRoute,
} from '@/routes/pricing/price-lists';

type Article = App.Data.Catalog.ArticleData;

export type OnlineQuickActions = {
  suggested_price_list_id: number | null;
  online_warehouse_id: number | null;
};

type CreateArticleColumnsOptions = {
  getCategoryPath: (categoryId: number) => string;
  onlineQuickActions: OnlineQuickActions;
  canManagePricing: boolean;
  canManageStock: boolean;
  onManageSuppliers: (article: Article) => void;
  onDeactivate: (article: Article) => void;
};

const statusBadgeVariant = (status: string) => {
  return status === 'active' ? ('default' as const) : ('secondary' as const);
};

export function createArticleColumns({
  getCategoryPath,
  onlineQuickActions,
  canManagePricing,
  canManageStock,
  onManageSuppliers,
  onDeactivate,
}: CreateArticleColumnsOptions): DataTableColumnDef<Article, any>[] {
  return [
    {
      id: 'internal_code',
      accessorKey: 'internal_code',
      size: 140,
      minSize: 100,
      maxSize: 260,
      meta: { label: 'Código interno' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Código interno" />
      ),
      cell: ({ row }) => (
        <span
          className="block truncate font-medium"
          title={row.original.internal_code}
        >
          {row.original.internal_code}
        </span>
      ),
    },
    {
      id: 'description',
      accessorKey: 'description',
      size: 320,
      minSize: 180,
      maxSize: 600,
      enableHiding: false,
      meta: { label: 'Descripción' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Descripción" />
      ),
      cell: ({ row }) => {
        const article = row.original;

        return (
          <div className="flex min-w-0 items-center gap-2.5">
            {article.image_url && (
              <img
                src={article.image_url}
                alt={article.description}
                className="size-8 shrink-0 rounded border border-border bg-background object-contain p-0.5"
              />
            )}
            <span className="truncate" title={article.description}>
              {article.description}
            </span>
          </div>
        );
      },
    },
    {
      id: 'category_name',
      accessorKey: 'category_name',
      size: 200,
      minSize: 120,
      maxSize: 380,
      meta: { label: 'Categoría' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Categoría" />
      ),
      cell: ({ row }) => {
        const path = getCategoryPath(row.original.category_id);

        return (
          <span className="block truncate" title={path}>
            {path}
          </span>
        );
      },
    },
    {
      id: 'brand_name',
      accessorKey: 'brand_name',
      size: 150,
      minSize: 100,
      maxSize: 280,
      meta: { label: 'Marca' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Marca" />
      ),
      cell: ({ row }) => {
        const brand = row.original.brand_name ?? '—';

        return (
          <span className="block truncate" title={brand}>
            {brand}
          </span>
        );
      },
    },
    {
      id: 'unit_of_measure_name',
      accessorKey: 'unit_of_measure_name',
      size: 120,
      minSize: 90,
      maxSize: 220,
      meta: { label: 'Unidad' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Unidad" />
      ),
      cell: ({ row }) => (
        <span
          className="block truncate"
          title={row.original.unit_of_measure_name}
        >
          {row.original.unit_of_measure_name}
        </span>
      ),
    },
    {
      id: 'vat_rate_percentage',
      accessorKey: 'vat_rate_percentage',
      size: 95,
      minSize: 75,
      maxSize: 150,
      meta: { label: 'IVA', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="IVA" align="right" />
      ),
      cell: ({ row }) => {
        const percentage = row.original.vat_rate_percentage;

        return (
          <span className="tabular-nums">
            {percentage !== null && percentage !== undefined
              ? `${percentage}%`
              : '—'}
          </span>
        );
      },
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 120,
      minSize: 95,
      maxSize: 180,
      meta: { label: 'Estado' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Estado" />
      ),
      cell: ({ row }) => (
        <Badge variant={statusBadgeVariant(row.original.status)}>
          {row.original.status_label}
        </Badge>
      ),
    },
    {
      id: 'online_readiness',
      size: 145,
      minSize: 120,
      maxSize: 210,
      enableSorting: false,
      meta: { label: 'Tienda online' },
      header: () => <span>Tienda online</span>,
      cell: ({ row }) => {
        const readiness = row.original.online_readiness;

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
            ? {
                query: {
                  warehouse_id: onlineQuickActions.online_warehouse_id,
                },
              }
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
      },
    },
    {
      id: 'actions',
      size: 136,
      minSize: 136,
      maxSize: 136,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      meta: {
        label: 'Acciones',
        align: 'right',
        stickyRight: true,
      },
      header: () => <span className="block text-right">Acciones</span>,
      cell: ({ row }) => {
        const article = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onManageSuppliers(article)}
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
              onClick={() => onDeactivate(article)}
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
          </div>
        );
      },
    },
  ];
}
