import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { pdf } from '@/actions/App/Http/Controllers/Purchasing/PaymentOrderController';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';

type PaymentOrder = App.Data.Purchasing.PaymentOrderListData;

const statusClasses: Record<string, string> = {
  emitida: 'border-success-fg/30 bg-success-bg text-success-fg',
  anulada: 'border-error-fg/30 bg-error-bg text-error-fg',
};

type CreatePaymentOrderColumnsOptions = {
  expandedOrders: Record<number, boolean>;
  onToggleExpand: (orderId: number) => void;
};

export function createPaymentOrderColumns({
  expandedOrders,
  onToggleExpand,
}: CreatePaymentOrderColumnsOptions): DataTableColumnDef<PaymentOrder, any>[] {
  return [
    {
      id: 'expand',
      size: 48,
      minSize: 48,
      maxSize: 48,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      meta: { label: 'Expandir', align: 'center' },
      header: () => null,
      cell: ({ row }) => {
        const isExpanded = !!expandedOrders[row.original.id];

        return (
          <button
            type="button"
            onClick={() => onToggleExpand(row.original.id)}
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label={
              isExpanded ? 'Ocultar comprobantes' : 'Ver comprobantes afectados'
            }
          >
            {isExpanded ? (
              <ChevronDown className="size-4 text-primary" />
            ) : (
              <ChevronRight className="size-4" />
            )}
          </button>
        );
      },
    },
    {
      id: 'order_number',
      accessorKey: 'order_number',
      size: 140,
      minSize: 110,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'N° Orden' },
      header: () => <span>N° Orden</span>,
      cell: ({ row }) => (
        <span className="font-mono font-semibold">
          {row.original.order_number}
        </span>
      ),
    },
    {
      id: 'date',
      accessorKey: 'date_formatted',
      size: 120,
      minSize: 100,
      maxSize: 180,
      enableSorting: false,
      meta: { label: 'Fecha' },
      header: () => <span>Fecha</span>,
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.date_formatted}</span>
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
      id: 'payment_methods_summary',
      accessorKey: 'payment_methods_summary',
      size: 220,
      minSize: 150,
      maxSize: 380,
      enableSorting: false,
      meta: { label: 'Medios de Pago' },
      header: () => <span>Medios de Pago</span>,
      cell: ({ row }) => (
        <span
          className="block truncate text-sm text-muted-foreground"
          title={row.original.payment_methods_summary}
        >
          {row.original.payment_methods_summary}
        </span>
      ),
    },
    {
      id: 'total_amount',
      accessorKey: 'total_amount',
      size: 150,
      minSize: 115,
      maxSize: 220,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Importe Total', align: 'right' },
      header: () => <span className="block text-right">Importe Total</span>,
      cell: ({ row }) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 120,
      minSize: 95,
      maxSize: 180,
      enableSorting: false,
      meta: { label: 'Estado' },
      header: () => <span>Estado</span>,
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
      size: 130,
      minSize: 130,
      maxSize: 130,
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
        const isExpanded = !!expandedOrders[order.id];

        return (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onToggleExpand(order.id)}
              className="text-xs"
            >
              {isExpanded ? 'Ocultar' : 'Detalle'}
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <a
                href={pdf.url(order.id)}
                target="_blank"
                rel="noreferrer"
                title="Descargar PDF"
              >
                <FileText className="size-4 text-muted-foreground" />
              </a>
            </Button>
          </div>
        );
      },
    },
  ];
}
