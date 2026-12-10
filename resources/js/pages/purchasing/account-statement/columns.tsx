import { Link } from '@inertiajs/react';
import { CalendarClock, Eye } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { show } from '@/routes/purchasing/vouchers';

type Item = App.Data.Purchasing.SupplierAccountStatementItemData;

export function createAccountStatementColumns(): DataTableColumnDef<
  Item,
  any
>[] {
  return [
    {
      id: 'formatted_number',
      accessorKey: 'formatted_number',
      size: 210,
      minSize: 150,
      maxSize: 320,
      enableHiding: false,
      meta: { label: 'Comprobante', cellClassName: 'whitespace-normal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Comprobante" />
      ),
      cell: ({ row }) => {
        const item = row.original;

        return (
          <div className="flex flex-col gap-1">
            <span>{item.type_label}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {item.formatted_number}
            </span>
          </div>
        );
      },
    },
    {
      id: 'issue_date',
      accessorKey: 'issue_date_formatted',
      size: 220,
      minSize: 160,
      maxSize: 320,
      meta: { label: 'Fechas', cellClassName: 'whitespace-normal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Fechas" />
      ),
      cell: ({ row }) => {
        const item = row.original;

        return (
          <div className="flex flex-col gap-1 text-sm">
            <span>Emisión: {item.issue_date_formatted}</span>
            <span className="text-muted-foreground">
              Vencimiento: {item.due_date_formatted ?? '—'}
            </span>
            {item.is_overdue && (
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
      size: 140,
      minSize: 110,
      maxSize: 220,
      meta: { label: 'Importe', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Importe" align="right" />
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">
          {formatCurrency(row.original.total_amount)}
        </span>
      ),
    },
    {
      id: 'paid_amount',
      accessorKey: 'paid_amount',
      size: 140,
      minSize: 110,
      maxSize: 220,
      meta: { label: 'Pagado', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Pagado" align="right" />
      ),
      cell: ({ row }) => (
        <span className="font-mono tabular-nums">
          {formatCurrency(row.original.paid_amount)}
        </span>
      ),
    },
    {
      id: 'balance',
      accessorKey: 'balance',
      size: 140,
      minSize: 110,
      maxSize: 220,
      enableHiding: false,
      meta: { label: 'Saldo', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Saldo" align="right" />
      ),
      cell: ({ row }) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(row.original.balance)}
        </span>
      ),
    },
    {
      id: 'aging_days',
      accessorKey: 'aging_days',
      size: 120,
      minSize: 95,
      maxSize: 180,
      meta: { label: 'Antigüedad', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Antigüedad"
          align="right"
        />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.aging_days} días</span>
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
