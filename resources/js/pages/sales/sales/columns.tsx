import { Link } from '@inertiajs/react';
import { Eye } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { show as showCashSession } from '@/routes/sales/cash-sessions';
import { show } from '@/routes/sales/sales';

type Sale = App.Data.Sales.SaleListData;

const saleStatusClasses: Record<string, string> = {
  abierta:
    'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  descartada:
    'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300',
};

export function createSaleColumns(): DataTableColumnDef<Sale, any>[] {
  return [
    {
      id: 'id',
      accessorKey: 'id',
      size: 80,
      minSize: 65,
      maxSize: 120,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'N°' },
      header: () => <span>N°</span>,
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">{row.original.id}</span>
      ),
    },
    {
      id: 'channel',
      accessorKey: 'channel_label',
      size: 115,
      minSize: 95,
      maxSize: 160,
      enableSorting: false,
      meta: { label: 'Canal' },
      header: () => <span>Canal</span>,
      cell: ({ row }) => {
        const sale = row.original;

        return (
          <Badge
            variant="outline"
            className={
              sale.channel === 'online'
                ? 'border-sky-500/30 bg-sky-500/10 font-semibold text-sky-700 dark:text-sky-400'
                : 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }
          >
            {sale.channel_label}
          </Badge>
        );
      },
    },
    {
      id: 'cash_session',
      size: 115,
      minSize: 90,
      maxSize: 160,
      enableSorting: false,
      meta: { label: 'Turno' },
      header: () => <span>Turno</span>,
      cell: ({ row }) => {
        const sale = row.original;

        if (sale.cash_session_id) {
          return (
            <Link
              href={showCashSession.url(sale.cash_session_id)}
              className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
            >
              Turno #{sale.cash_session_id}
            </Link>
          );
        }

        if (sale.channel === 'online') {
          return <span className="text-xs text-muted-foreground">Online</span>;
        }

        return '—';
      },
    },
    {
      id: 'opened_at',
      accessorKey: 'opened_at_formatted',
      size: 155,
      minSize: 125,
      maxSize: 210,
      enableSorting: false,
      meta: { label: 'Fecha y hora' },
      header: () => <span>Fecha y hora</span>,
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.opened_at_formatted}</span>
      ),
    },
    {
      id: 'point_of_sale',
      size: 185,
      minSize: 130,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Caja' },
      header: () => <span>Caja</span>,
      cell: ({ row }) => {
        const sale = row.original;
        const label = `Caja ${sale.point_of_sale_number} · ${sale.branch_name}`;

        return (
          <span className="block truncate" title={label}>
            {label}
          </span>
        );
      },
    },
    {
      id: 'customer_name',
      accessorKey: 'customer_name',
      size: 190,
      minSize: 130,
      maxSize: 320,
      enableSorting: false,
      meta: { label: 'Cliente' },
      header: () => <span>Cliente</span>,
      cell: ({ row }) => (
        <span className="block truncate" title={row.original.customer_name}>
          {row.original.customer_name}
        </span>
      ),
    },
    {
      id: 'user_name',
      accessorKey: 'user_name',
      size: 150,
      minSize: 110,
      maxSize: 240,
      enableSorting: false,
      meta: { label: 'Vendedor' },
      header: () => <span>Vendedor</span>,
      cell: ({ row }) => {
        const seller = row.original.user_name ?? '—';

        return (
          <span className="block truncate" title={seller}>
            {seller}
          </span>
        );
      },
    },
    {
      id: 'items_count',
      accessorKey: 'items_count',
      size: 85,
      minSize: 70,
      maxSize: 120,
      enableSorting: false,
      meta: { label: 'Líneas', align: 'right' },
      header: () => <span className="block text-right">Líneas</span>,
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.items_count}</span>
      ),
    },
    {
      id: 'total_amount',
      accessorKey: 'total_amount',
      size: 135,
      minSize: 105,
      maxSize: 200,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Total', align: 'right' },
      header: () => <span className="block text-right">Total</span>,
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">
          {formatCurrency(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 155,
      minSize: 120,
      maxSize: 230,
      enableSorting: false,
      meta: { label: 'Estado', cellClassName: 'whitespace-normal' },
      header: () => <span>Estado</span>,
      cell: ({ row }) => {
        const sale = row.original;

        return (
          <div className="flex flex-col items-start gap-1">
            <Badge variant="outline" className={saleStatusClasses[sale.status]}>
              {sale.status_label}
            </Badge>
            {sale.invoice_formatted_number && (
              <span className="font-mono text-xs text-muted-foreground">
                {sale.invoice_type} {sale.invoice_formatted_number}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      size: 96,
      minSize: 96,
      maxSize: 96,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      meta: {
        label: 'Acciones',
        align: 'right',
        stickyRight: true,
      },
      header: () => <span className="block text-right">Acciones</span>,
      cell: ({ row }) => (
        <div className="inline-flex items-center justify-end">
          <Button variant="ghost" size="sm" asChild>
            <Link href={show(row.original.id)}>
              <Eye className="mr-1.5 size-4" />
              Ver
            </Link>
          </Button>
        </div>
      ),
    },
  ];
}
