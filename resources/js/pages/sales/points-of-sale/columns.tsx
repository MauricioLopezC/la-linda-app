import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type PointOfSale = App.Data.Sales.PointOfSaleData;

type CreatePointOfSaleColumnsOptions = {
  onEdit: (pos: PointOfSale) => void;
  onToggleStatus: (pos: PointOfSale) => void;
};

export function createPointOfSaleColumns({
  onEdit,
  onToggleStatus,
}: CreatePointOfSaleColumnsOptions): DataTableColumnDef<PointOfSale, any>[] {
  return [
    {
      id: 'number',
      accessorKey: 'number',
      size: 120,
      minSize: 90,
      maxSize: 180,
      enableHiding: false,
      meta: { label: 'Número' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Número" />
      ),
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{row.original.number}</span>
      ),
    },
    {
      id: 'warehouse_name',
      accessorKey: 'warehouse_name',
      size: 240,
      minSize: 150,
      maxSize: 380,
      meta: { label: 'Depósito' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Depósito" />
      ),
      cell: ({ row }) => (
        <span className="block truncate" title={row.original.warehouse_name}>
          {row.original.warehouse_name}
        </span>
      ),
    },
    {
      id: 'branch_name',
      accessorKey: 'branch_name',
      size: 220,
      minSize: 140,
      maxSize: 360,
      meta: { label: 'Sucursal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Sucursal" />
      ),
      cell: ({ row }) => (
        <span className="block truncate" title={row.original.branch_name}>
          {row.original.branch_name}
        </span>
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
        const pos = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(pos)}
              aria-label={`Editar PDV ${pos.number}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(pos)}
              aria-label={`Cambiar estado de PDV ${pos.number}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
