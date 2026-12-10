import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Warehouse = App.Data.Inventory.WarehouseData;

type CreateWarehouseColumnsOptions = {
  onEdit: (warehouse: Warehouse) => void;
  onToggleStatus: (warehouse: Warehouse) => void;
};

export function createWarehouseColumns({
  onEdit,
  onToggleStatus,
}: CreateWarehouseColumnsOptions): DataTableColumnDef<Warehouse, any>[] {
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
      id: 'is_online_channel',
      accessorKey: 'is_online_channel',
      size: 160,
      minSize: 120,
      maxSize: 220,
      meta: { label: 'Canal Online' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Canal Online" />
      ),
      cell: ({ row }) =>
        row.original.is_online_channel ? <Badge>Canal Online</Badge> : '—',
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
        const warehouse = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(warehouse)}
              aria-label={`Editar ${warehouse.name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(warehouse)}
              aria-label={`Cambiar estado de ${warehouse.name}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
