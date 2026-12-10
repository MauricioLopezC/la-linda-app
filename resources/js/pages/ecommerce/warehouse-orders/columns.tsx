import { Link } from '@inertiajs/react';
import { CheckCircle2, Eye, Package, Truck } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { show } from '@/routes/ecommerce/orders';

type Order = App.Data.Ecommerce.WarehouseWebOrderListData;

const statusBadgeClasses: Record<string, string> = {
  pagado: 'border-warning-fg/25 bg-warning-bg text-warning-fg',
  en_preparacion: 'border-info-fg/25 bg-info-bg text-info-fg',
  entregado: 'border-success-fg/25 bg-success-bg text-success-fg',
};

type CreateWarehouseOrderColumnsOptions = {
  isSubmitting: boolean;
  onStartPreparation: (order: Order) => void;
  onRequestDeliver: (order: Order) => void;
};

export function createWarehouseOrderColumns({
  isSubmitting,
  onStartPreparation,
  onRequestDeliver,
}: CreateWarehouseOrderColumnsOptions): DataTableColumnDef<Order, any>[] {
  return [
    {
      id: 'formatted_number',
      accessorKey: 'formatted_number',
      size: 130,
      minSize: 100,
      maxSize: 200,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'N.º Pedido', cellClassName: 'whitespace-normal' },
      header: () => <span>N.º Pedido</span>,
      cell: ({ row }) => {
        const order = row.original;

        return (
          <div className="font-mono font-medium">
            <Link
              href={show.url(order.id)}
              className="text-primary hover:underline"
            >
              #{order.formatted_number}
            </Link>
            {order.sale_id && (
              <div className="font-sans text-[11px] font-normal text-muted-foreground">
                Venta #{order.sale_id}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'paid_at',
      accessorKey: 'paid_at_formatted',
      size: 145,
      minSize: 115,
      maxSize: 210,
      enableSorting: false,
      meta: { label: 'Fecha pago' },
      header: () => <span>Fecha pago</span>,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {row.original.paid_at_formatted ?? row.original.placed_at_formatted}
        </span>
      ),
    },
    {
      id: 'customer_name',
      accessorKey: 'customer_name',
      size: 195,
      minSize: 140,
      maxSize: 320,
      enableSorting: false,
      meta: { label: 'Cliente', cellClassName: 'whitespace-normal' },
      header: () => <span>Cliente</span>,
      cell: ({ row }) => {
        const order = row.original;

        return (
          <div className="min-w-0">
            <div
              className="truncate font-medium text-foreground"
              title={order.customer_name}
            >
              {order.customer_name}
            </div>
            {order.customer_document && (
              <div className="truncate text-xs text-muted-foreground">
                {order.customer_document}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'delivery_method',
      accessorKey: 'delivery_method_label',
      size: 240,
      minSize: 160,
      maxSize: 380,
      enableSorting: false,
      meta: {
        label: 'Modalidad / Destino',
        cellClassName: 'whitespace-normal',
      },
      header: () => <span>Modalidad / Destino</span>,
      cell: ({ row }) => {
        const order = row.original;

        return (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="text-xs font-normal">
                {order.delivery_method === 'envio' ? (
                  <Truck className="mr-1 size-3 text-primary" />
                ) : (
                  <Package className="mr-1 size-3 text-primary" />
                )}
                {order.delivery_method_label}
              </Badge>
            </div>
            <div
              className="mt-1 truncate text-xs text-muted-foreground"
              title={order.destination}
            >
              {order.destination}
            </div>
          </div>
        );
      },
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 165,
      minSize: 130,
      maxSize: 240,
      enableSorting: false,
      meta: { label: 'Estado', cellClassName: 'whitespace-normal' },
      header: () => <span>Estado</span>,
      cell: ({ row }) => {
        const order = row.original;

        return (
          <div>
            <Badge
              className={`text-xs font-medium shadow-none ${
                statusBadgeClasses[order.status] ?? ''
              }`}
            >
              {order.status_label}
            </Badge>
            {order.prepared_by_name && (
              <div className="mt-1 truncate text-[11px] text-muted-foreground">
                Prep: {order.prepared_by_name}
              </div>
            )}
            {order.delivered_by_name && (
              <div className="truncate text-[11px] text-muted-foreground">
                Entr: {order.delivered_by_name}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'items_count',
      accessorKey: 'items_count',
      size: 95,
      minSize: 75,
      maxSize: 130,
      enableSorting: false,
      meta: { label: 'Artículos', align: 'center' },
      header: () => <span className="block text-center">Artículos</span>,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {row.original.items_count}
        </span>
      ),
    },
    {
      id: 'formatted_total_amount',
      accessorKey: 'formatted_total_amount',
      size: 130,
      minSize: 100,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Total', align: 'right' },
      header: () => <span className="block text-right">Total</span>,
      cell: ({ row }) => (
        <span className="font-medium text-foreground tabular-nums">
          {row.original.formatted_total_amount}
        </span>
      ),
    },
    {
      id: 'actions',
      size: 185,
      minSize: 185,
      maxSize: 185,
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
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              title="Ver hoja de preparación"
            >
              <Link href={show.url(order.id)}>
                <Eye className="size-4" />
              </Link>
            </Button>

            {order.can_start_preparation && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onStartPreparation(order)}
                disabled={isSubmitting}
                className="gap-1 border-info-fg/25 text-xs font-medium text-foreground hover:bg-info-bg hover:text-info-fg"
              >
                <Package className="size-3.5" />
                Preparar
              </Button>
            )}

            {order.can_deliver && (
              <Button
                size="sm"
                onClick={() => onRequestDeliver(order)}
                disabled={isSubmitting}
                className="gap-1 bg-primary text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <CheckCircle2 className="size-3.5" />
                {order.delivery_method === 'envio' ? 'Despachar' : 'Entregar'}
              </Button>
            )}
          </div>
        );
      },
    },
  ];
}
