import { Link } from '@inertiajs/react';
import { CalendarClock, Eye } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { show } from '@/routes/purchasing/vouchers';

type Voucher = App.Data.Purchasing.SupplierVoucherListData;

const statusClasses: Record<string, string> = {
  pendiente: 'border-warning-fg/30 bg-warning-bg text-warning-fg',
  pagada_parcial: 'border-info-fg/30 bg-info-bg text-info-fg',
  pagada: 'border-success-fg/30 bg-success-bg text-success-fg',
  pendiente_imputar: 'border-info-fg/30 bg-info-bg text-info-fg',
  imputada_parcial: 'border-info-fg/30 bg-info-bg text-info-fg',
  imputada: 'border-success-fg/30 bg-success-bg text-success-fg',
  anulada: 'border-error-fg/30 bg-error-bg text-error-fg',
};

export function createSupplierVoucherColumns(): DataTableColumnDef<
  Voucher,
  any
>[] {
  return [
    {
      id: 'supplier_business_name',
      accessorKey: 'supplier_business_name',
      size: 220,
      minSize: 150,
      maxSize: 380,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Proveedor' },
      header: () => <span>Proveedor</span>,
      cell: ({ row }) => (
        <span
          className="block truncate font-medium"
          title={row.original.supplier_business_name}
        >
          {row.original.supplier_business_name}
        </span>
      ),
    },
    {
      id: 'formatted_number',
      accessorKey: 'formatted_number',
      size: 195,
      minSize: 150,
      maxSize: 300,
      enableSorting: false,
      meta: { label: 'Comprobante', cellClassName: 'whitespace-normal' },
      header: () => <span>Comprobante</span>,
      cell: ({ row }) => {
        const voucher = row.original;

        return (
          <div className="flex flex-col gap-1">
            <span>{voucher.type_label}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {voucher.formatted_number}
            </span>
          </div>
        );
      },
    },
    {
      id: 'dates',
      size: 205,
      minSize: 160,
      maxSize: 300,
      enableSorting: false,
      meta: { label: 'Fechas', cellClassName: 'whitespace-normal' },
      header: () => <span>Fechas</span>,
      cell: ({ row }) => {
        const voucher = row.original;

        return (
          <div className="flex flex-col gap-1 text-sm">
            <span>Emisión: {voucher.issue_date_formatted}</span>
            <span className="text-muted-foreground">
              Vencimiento: {voucher.due_date_formatted ?? '—'}
            </span>
            {voucher.is_overdue && (
              <Badge
                variant="outline"
                className="w-fit border-error-fg/30 bg-error-bg text-error-fg"
              >
                <CalendarClock className="size-3" />
                Vencido
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      id: 'total_amount',
      accessorKey: 'total_amount',
      size: 135,
      minSize: 105,
      maxSize: 200,
      enableSorting: false,
      meta: { label: 'Total', align: 'right' },
      header: () => <span className="block text-right">Total</span>,
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">
          {formatCurrency(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: 'outstanding_amount',
      accessorKey: 'outstanding_amount',
      size: 135,
      minSize: 105,
      maxSize: 200,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Saldo', align: 'right' },
      header: () => <span className="block text-right">Saldo</span>,
      cell: ({ row }) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(row.original.outstanding_amount)}
        </span>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      size: 150,
      minSize: 115,
      maxSize: 220,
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
              <Eye className="size-4" />
              Ver
            </Link>
          </Button>
        </div>
      ),
    },
  ];
}
