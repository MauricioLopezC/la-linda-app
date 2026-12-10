import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type PaymentMethod = App.Data.Sales.PaymentMethodData;

type CreatePaymentMethodColumnsOptions = {
  onEdit: (paymentMethod: PaymentMethod) => void;
  onToggleStatus: (paymentMethod: PaymentMethod) => void;
};

export function createPaymentMethodColumns({
  onEdit,
  onToggleStatus,
}: CreatePaymentMethodColumnsOptions): DataTableColumnDef<
  PaymentMethod,
  any
>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 240,
      minSize: 150,
      maxSize: 420,
      enableHiding: false,
      meta: { label: 'Nombre' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nombre" />
      ),
      cell: ({ row }) => (
        <span className="block truncate font-medium" title={row.original.name}>
          {row.original.name}
        </span>
      ),
    },
    {
      id: 'kind_label',
      accessorKey: 'kind_label',
      size: 165,
      minSize: 120,
      maxSize: 260,
      meta: { label: 'Clase' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Clase" />
      ),
      cell: ({ row }) => (
        <Badge variant="outline">{row.original.kind_label}</Badge>
      ),
    },
    {
      id: 'is_enabled_online',
      accessorKey: 'is_enabled_online',
      size: 165,
      minSize: 130,
      maxSize: 220,
      meta: { label: 'Canal online' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Canal online" />
      ),
      cell: ({ row }) => (
        <Badge
          variant={row.original.is_enabled_online ? 'default' : 'secondary'}
        >
          {row.original.is_enabled_online ? 'Habilitado' : 'No habilitado'}
        </Badge>
      ),
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 120,
      minSize: 95,
      maxSize: 180,
      meta: { label: 'Estado' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Estado" />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? 'default' : 'secondary'}>
          {row.original.is_active ? 'Activo' : 'Inactivo'}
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
        const paymentMethod = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(paymentMethod)}
              aria-label={`Editar ${paymentMethod.name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(paymentMethod)}
              aria-label={`Cambiar estado de ${paymentMethod.name}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
