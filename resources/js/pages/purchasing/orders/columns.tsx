import { Link } from '@inertiajs/react';
import { Download, Eye, Pencil } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { edit, pdf, show } from '@/routes/purchasing/orders';

type Order = App.Data.Purchasing.PurchaseOrderListData;

const statusClasses: Record<string, string> = {
  borrador:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  emitida:
    'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  cancelada:
    'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300',
};

export function createPurchaseOrderColumns(): DataTableColumnDef<Order, any>[] {
  return [
    {
      id: 'order_number',
      accessorKey: 'order_number',
      size: 145,
      minSize: 110,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Nro. de orden' },
      header: () => <span>Nro. de orden</span>,
      cell: ({ row }) => (
        <Link
          href={show.url({ purchase_order: row.original.id })}
          className="font-mono font-bold text-primary hover:underline"
        >
          {row.original.order_number}
        </Link>
      ),
    },
    {
      id: 'supplier_name',
      accessorKey: 'supplier_name',
      size: 220,
      minSize: 150,
      maxSize: 380,
      enableSorting: false,
      meta: { label: 'Proveedor' },
      header: () => <span>Proveedor</span>,
      cell: ({ row }) => (
        <span
          className="block truncate font-medium"
          title={row.original.supplier_name}
        >
          {row.original.supplier_name}
        </span>
      ),
    },
    {
      id: 'warehouse_name',
      accessorKey: 'warehouse_name',
      size: 185,
      minSize: 130,
      maxSize: 300,
      enableSorting: false,
      meta: { label: 'Depósito destino' },
      header: () => <span>Depósito destino</span>,
      cell: ({ row }) => (
        <span
          className="block truncate text-muted-foreground"
          title={row.original.warehouse_name}
        >
          {row.original.warehouse_name}
        </span>
      ),
    },
    {
      id: 'issue_date',
      accessorKey: 'issue_date_formatted',
      size: 130,
      minSize: 105,
      maxSize: 180,
      enableSorting: false,
      meta: { label: 'Fecha emisión' },
      header: () => <span>Fecha emisión</span>,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.issue_date_formatted}
        </span>
      ),
    },
    {
      id: 'expected_delivery_date',
      accessorKey: 'expected_delivery_date_formatted',
      size: 145,
      minSize: 110,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Entrega esperada' },
      header: () => <span>Entrega esperada</span>,
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {row.original.expected_delivery_date_formatted ?? 'A convenir'}
        </span>
      ),
    },
    {
      id: 'items_count',
      accessorKey: 'items_count',
      size: 95,
      minSize: 80,
      maxSize: 130,
      enableSorting: false,
      meta: { label: 'Artículos', align: 'center' },
      header: () => <span className="block text-center">Artículos</span>,
      cell: ({ row }) => (
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">
          {row.original.items_count}
        </span>
      ),
    },
    {
      id: 'total_amount',
      accessorKey: 'total_amount',
      size: 145,
      minSize: 115,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Total pactado', align: 'right' },
      header: () => <span className="block text-right">Total pactado</span>,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatCurrency(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 125,
      minSize: 100,
      maxSize: 180,
      enableSorting: false,
      meta: { label: 'Estado', align: 'center' },
      header: () => <span className="block text-center">Estado</span>,
      cell: ({ row }) => (
        <Badge
          variant="outline"
          className={statusClasses[row.original.status] ?? ''}
        >
          {row.original.status_label}
        </Badge>
      ),
    },
    {
      id: 'actions',
      size: 128,
      minSize: 128,
      maxSize: 128,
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
        const order = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              asChild
              title="Ver detalle de la orden"
            >
              <Link href={show.url({ purchase_order: order.id })}>
                <Eye className="size-4" />
              </Link>
            </Button>
            {order.can_edit && (
              <Button
                variant="ghost"
                size="icon"
                asChild
                title="Editar borrador"
              >
                <Link href={edit.url({ purchase_order: order.id })}>
                  <Pencil className="size-4" />
                </Link>
              </Button>
            )}
            <Button variant="ghost" size="icon" asChild title="Descargar PDF">
              <a
                href={pdf.url({ purchase_order: order.id })}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="size-4" />
              </a>
            </Button>
          </div>
        );
      },
    },
  ];
}
