import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type VatRate = App.Data.Pricing.VatRateData;

const formatPercentage = (percentage: number) =>
  `${percentage.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} %`;

type CreateVatRateColumnsOptions = {
  onEdit: (vatRate: VatRate) => void;
  onToggleStatus: (vatRate: VatRate) => void;
};

export function createVatRateColumns({
  onEdit,
  onToggleStatus,
}: CreateVatRateColumnsOptions): DataTableColumnDef<VatRate, any>[] {
  return [
    {
      id: 'description',
      accessorKey: 'description',
      size: 280,
      minSize: 160,
      maxSize: 480,
      enableHiding: false,
      meta: { label: 'Descripción' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Descripción" />
      ),
      cell: ({ row }) => (
        <span
          className="block truncate font-medium"
          title={row.original.description}
        >
          {row.original.description}
        </span>
      ),
    },
    {
      id: 'percentage',
      accessorKey: 'percentage',
      size: 145,
      minSize: 110,
      maxSize: 220,
      meta: { label: 'Porcentaje', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Porcentaje"
          align="right"
        />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatPercentage(row.original.percentage)}
        </span>
      ),
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 130,
      minSize: 100,
      maxSize: 180,
      meta: { label: 'Estado' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Estado" />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? 'default' : 'secondary'}>
          {row.original.is_active ? 'Activa' : 'Inactiva'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      size: 104,
      minSize: 104,
      maxSize: 104,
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
        const vatRate = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(vatRate)}
              aria-label={`Editar ${vatRate.description}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(vatRate)}
              aria-label={`Cambiar estado de ${vatRate.description}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
