import { Ban, Pencil, Truck } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Article = App.Data.Catalog.ArticleData;

type CreateArticleColumnsOptions = {
  getCategoryPath: (categoryId: number) => string;
  onManageSuppliers: (article: Article) => void;
  onEdit: (article: Article) => void;
  onDeactivate: (article: Article) => void;
};

const statusBadgeVariant = (status: string) => {
  return status === 'active' ? ('default' as const) : ('secondary' as const);
};

export function createArticleColumns({
  getCategoryPath,
  onManageSuppliers,
  onEdit,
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
              onClick={() => onEdit(article)}
              aria-label={`Editar ${article.description}`}
              title="Editar"
            >
              <Pencil className="size-4" />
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
