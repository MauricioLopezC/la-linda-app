import { Link } from '@inertiajs/react';
import {
  AlertTriangle,
  ArrowUpRight,
  FileText,
  Package,
  ShoppingCart,
  User,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { formatStockQuantity } from '@/lib/utils';
import { show as showAdjustment } from '@/routes/inventory/adjustments';
import { show as showSupplierVoucher } from '@/routes/purchasing/vouchers';
import { show as showSale } from '@/routes/sales/sales';

type StockMovementList = App.Data.Inventory.StockMovementListData;
type KardexEntry = App.Data.Inventory.KardexEntryData;

type CreateKardexColumnsOptions = {
  unitName: string;
  canManagePurchases: boolean;
  canOperateCash: boolean;
};

type CreateMovementColumnsOptions = {
  canManagePurchases: boolean;
  canOperateCash: boolean;
};

export function createKardexColumns({
  unitName,
  canManagePurchases,
  canOperateCash,
}: CreateKardexColumnsOptions): DataTableColumnDef<KardexEntry, any>[] {
  return [
    {
      id: 'created_at',
      accessorKey: 'created_at_formatted',
      size: 165,
      minSize: 130,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Fecha' },
      header: () => <span>Fecha</span>,
      cell: ({ row }) => (
        <span className="font-mono text-sm tabular-nums">
          {row.original.created_at_formatted}
        </span>
      ),
    },
    {
      id: 'type_name',
      accessorKey: 'type_name',
      size: 185,
      minSize: 130,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Tipo', cellClassName: 'whitespace-normal' },
      header: () => <span>Tipo</span>,
      cell: ({ row }) => {
        const entry = row.original;

        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant="secondary" className="font-normal">
              {entry.type_name}
            </Badge>
            {entry.is_conflict && (
              <Badge
                variant="outline"
                className="gap-1 border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-400"
                title={`Stock previo: ${entry.system_quantity ?? '0.000'}`}
              >
                <AlertTriangle className="size-3" />
                Conflicto ({entry.system_quantity ?? '0.000'} prev.)
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      id: 'document',
      size: 200,
      minSize: 150,
      maxSize: 320,
      enableSorting: false,
      meta: { label: 'Documento', cellClassName: 'whitespace-normal' },
      header: () => <span>Documento</span>,
      cell: ({ row }) => {
        const entry = row.original;

        return (
          <div className="flex flex-col gap-1">
            <Link
              href={showAdjustment({
                stock_movement: entry.stock_movement_id,
              })}
              className="dark:text-primary-400 flex items-center gap-1 text-xs text-primary-600 hover:underline"
            >
              <FileText className="size-3 shrink-0" />
              Comprobante #{entry.stock_movement_id}
            </Link>
            {entry.supplier_voucher_id && canManagePurchases && (
              <Link
                href={showSupplierVoucher({
                  supplier_voucher: entry.supplier_voucher_id,
                })}
                className="flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400"
              >
                <ArrowUpRight className="size-3 shrink-0" />
                Remito{' '}
                {entry.supplier_voucher_formatted_number ??
                  `#${entry.supplier_voucher_id}`}
              </Link>
            )}
            {entry.sale_id && canOperateCash && (
              <Link
                href={showSale(entry.sale_id)}
                className="flex items-center gap-1 text-xs text-emerald-600 hover:underline dark:text-emerald-400"
              >
                <ShoppingCart className="size-3 shrink-0" />
                Venta #{entry.sale_id}
              </Link>
            )}
          </div>
        );
      },
    },
    {
      id: 'inflow',
      size: 130,
      minSize: 100,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Entrada', align: 'right' },
      header: () => <span className="block text-right">Entrada</span>,
      cell: ({ row }) => {
        const delta = parseFloat(row.original.quantity);

        return (
          <span className="font-mono font-medium text-emerald-600 tabular-nums">
            {delta > 0 ? `+${formatStockQuantity(delta, unitName)}` : ''}
          </span>
        );
      },
    },
    {
      id: 'outflow',
      size: 130,
      minSize: 100,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Salida', align: 'right' },
      header: () => <span className="block text-right">Salida</span>,
      cell: ({ row }) => {
        const delta = parseFloat(row.original.quantity);

        return (
          <span className="font-mono font-medium text-rose-600 tabular-nums">
            {delta < 0 ? formatStockQuantity(delta, unitName) : ''}
          </span>
        );
      },
    },
    {
      id: 'balance',
      size: 140,
      minSize: 100,
      maxSize: 200,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Saldo', align: 'right' },
      header: () => <span className="block text-right">Saldo</span>,
      cell: ({ row }) => (
        <span className="font-mono font-bold tabular-nums">
          {formatStockQuantity(parseFloat(row.original.balance), unitName)}
        </span>
      ),
    },
    {
      id: 'user_name',
      accessorKey: 'user_name',
      size: 170,
      minSize: 120,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Usuario' },
      header: () => <span>Usuario</span>,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 text-sm">
          <User className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate" title={row.original.user_name}>
            {row.original.user_name}
          </span>
        </div>
      ),
    },
  ];
}

export function createMovementColumns({
  canManagePurchases,
  canOperateCash,
}: CreateMovementColumnsOptions): DataTableColumnDef<StockMovementList, any>[] {
  return [
    {
      id: 'created_at',
      accessorKey: 'created_at_formatted',
      size: 165,
      minSize: 130,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Fecha' },
      header: () => <span>Fecha</span>,
      cell: ({ row }) => (
        <span className="font-mono text-sm tabular-nums">
          {row.original.created_at_formatted}
        </span>
      ),
    },
    {
      id: 'type_name',
      accessorKey: 'type_name',
      size: 185,
      minSize: 130,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Tipo', cellClassName: 'whitespace-normal' },
      header: () => <span>Tipo</span>,
      cell: ({ row }) => {
        const movement = row.original;

        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant="secondary" className="font-normal">
              {movement.type_name}
            </Badge>
            {movement.has_conflict && (
              <Badge
                variant="outline"
                className="gap-1 border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-400"
              >
                <AlertTriangle className="size-3" />
                Conflicto de stock
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      id: 'warehouse_name',
      accessorKey: 'warehouse_name',
      size: 210,
      minSize: 140,
      maxSize: 320,
      enableSorting: false,
      meta: { label: 'Depósito', cellClassName: 'whitespace-normal' },
      header: () => <span>Depósito</span>,
      cell: ({ row }) => {
        const movement = row.original;

        return (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <WarehouseIcon className="size-3.5 shrink-0 text-muted-foreground" />
              <span
                className="truncate font-medium"
                title={movement.warehouse_name}
              >
                {movement.warehouse_name}
              </span>
            </div>
            <span className="block truncate text-xs text-muted-foreground">
              {movement.branch_name}
            </span>
          </div>
        );
      },
    },
    {
      id: 'items_count',
      accessorKey: 'items_count',
      size: 110,
      minSize: 90,
      maxSize: 160,
      enableSorting: false,
      meta: { label: 'Artículos', align: 'right' },
      header: () => <span className="block text-right">Artículos</span>,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1 text-sm text-muted-foreground tabular-nums">
          <Package className="size-3.5 shrink-0" />
          <span>{row.original.items_count}</span>
        </div>
      ),
    },
    {
      id: 'total_quantity',
      accessorKey: 'total_quantity',
      size: 140,
      minSize: 110,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Volumen total', align: 'right' },
      header: () => <span className="block text-right">Volumen total</span>,
      cell: ({ row }) => (
        <span className="font-mono font-medium tabular-nums">
          {row.original.total_quantity}
        </span>
      ),
    },
    {
      id: 'user_name',
      accessorKey: 'user_name',
      size: 165,
      minSize: 120,
      maxSize: 260,
      enableSorting: false,
      meta: { label: 'Usuario' },
      header: () => <span>Usuario</span>,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5 text-sm">
          <User className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate" title={row.original.user_name}>
            {row.original.user_name}
          </span>
        </div>
      ),
    },
    {
      id: 'detail',
      size: 260,
      minSize: 180,
      maxSize: 440,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Detalle / Doc', cellClassName: 'whitespace-normal' },
      header: () => <span>Detalle / Doc</span>,
      cell: ({ row }) => {
        const movement = row.original;

        return (
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">
              {movement.notes || '-'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={showAdjustment({
                  stock_movement: movement.id,
                })}
                className="dark:text-primary-400 flex items-center gap-1 text-xs text-primary-600 hover:underline"
              >
                <FileText className="size-3 shrink-0" />
                Ver comprobante #{movement.id}
              </Link>
              {movement.supplier_voucher_id && canManagePurchases && (
                <Link
                  href={showSupplierVoucher({
                    supplier_voucher: movement.supplier_voucher_id,
                  })}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400"
                >
                  <ArrowUpRight className="size-3 shrink-0" />
                  Remito{' '}
                  {movement.supplier_voucher_formatted_number ??
                    `#${movement.supplier_voucher_id}`}
                </Link>
              )}
              {movement.sale_id && canOperateCash && (
                <Link
                  href={showSale(movement.sale_id)}
                  className="flex items-center gap-1 text-xs text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <ShoppingCart className="size-3 shrink-0" />
                  Venta #{movement.sale_id}
                </Link>
              )}
            </div>
          </div>
        );
      },
    },
  ];
}
