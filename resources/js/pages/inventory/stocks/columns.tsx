import { Link } from '@inertiajs/react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Warehouse as WarehouseIcon,
  XCircle,
} from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { formatStockQuantity } from '@/lib/utils';
import { index as movementsIndex } from '@/routes/inventory/movements';

type StockBalance = App.Data.Inventory.StockBalanceData;

export function createStockColumns(): DataTableColumnDef<StockBalance, any>[] {
  return [
    {
      id: 'article_code',
      accessorKey: 'article_code',
      size: 130,
      minSize: 100,
      maxSize: 220,
      enableSorting: false,
      meta: { label: 'Código' },
      header: () => <span>Código</span>,
      cell: ({ row }) => (
        <span
          className="block truncate font-mono text-xs font-semibold text-muted-foreground"
          title={row.original.article_code}
        >
          {row.original.article_code}
        </span>
      ),
    },
    {
      id: 'article_description',
      accessorKey: 'article_description',
      size: 320,
      minSize: 200,
      maxSize: 560,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Artículo', cellClassName: 'whitespace-normal' },
      header: () => <span>Artículo</span>,
      cell: ({ row }) => {
        const stock = row.original;

        return (
          <div className="min-w-0">
            <div
              className="truncate font-medium text-foreground"
              title={stock.article_description}
            >
              {stock.article_description}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {stock.brand_name ? `${stock.brand_name} · ` : ''}
              {stock.unit_of_measure_name}
            </div>
            <Link
              href={movementsIndex({
                query: {
                  article_id: stock.article_id,
                  warehouse_id: stock.warehouse_id,
                },
              })}
              className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <History className="size-3" />
              Ver kardex
            </Link>
          </div>
        );
      },
    },
    {
      id: 'category_name',
      accessorKey: 'category_name',
      size: 170,
      minSize: 120,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Categoría' },
      header: () => <span>Categoría</span>,
      cell: ({ row }) => (
        <Badge variant="secondary" className="font-normal">
          {row.original.category_name}
        </Badge>
      ),
    },
    {
      id: 'warehouse_name',
      accessorKey: 'warehouse_name',
      size: 220,
      minSize: 150,
      maxSize: 340,
      enableSorting: false,
      meta: {
        label: 'Sucursal / Depósito',
        cellClassName: 'whitespace-normal',
      },
      header: () => <span>Sucursal / Depósito</span>,
      cell: ({ row }) => {
        const stock = row.original;

        return (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <WarehouseIcon className="size-3.5 shrink-0 text-muted-foreground" />
              <span
                className="truncate font-medium"
                title={stock.warehouse_name}
              >
                {stock.warehouse_name}
              </span>
            </div>
            <span className="block truncate text-xs text-muted-foreground">
              {stock.branch_name}
            </span>
          </div>
        );
      },
    },
    {
      id: 'quantity',
      accessorKey: 'quantity',
      size: 150,
      minSize: 110,
      maxSize: 220,
      enableSorting: false,
      meta: { label: 'Existencia', align: 'right' },
      header: () => <span className="block text-right">Existencia</span>,
      cell: ({ row }) => {
        const stock = row.original;

        return (
          <span
            className={`font-mono text-base font-bold tabular-nums ${
              stock.is_negative || stock.quantity < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-foreground'
            }`}
          >
            {formatStockQuantity(stock.quantity, stock.unit_of_measure_name)}
          </span>
        );
      },
    },
    {
      id: 'status',
      size: 165,
      minSize: 130,
      maxSize: 220,
      enableSorting: false,
      meta: { label: 'Estado', align: 'center' },
      header: () => <span className="block text-center">Estado</span>,
      cell: ({ row }) => {
        const stock = row.original;

        if (stock.is_negative || stock.quantity < 0) {
          return (
            <Badge
              variant="outline"
              className="gap-1 border-rose-500/30 bg-rose-500/10 font-semibold text-rose-700 dark:text-rose-400"
            >
              <AlertTriangle className="size-3" />
              Existencia negativa
            </Badge>
          );
        }

        if (stock.is_out_of_stock) {
          return (
            <Badge variant="destructive" className="gap-1">
              <XCircle className="size-3" />
              Sin stock
            </Badge>
          );
        }

        return (
          <Badge
            variant="outline"
            className="gap-1 border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
          >
            <CheckCircle2 className="size-3" />
            En stock
          </Badge>
        );
      },
    },
  ];
}
