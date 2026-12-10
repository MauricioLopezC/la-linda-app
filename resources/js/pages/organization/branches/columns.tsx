import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Branch = App.Data.Organization.BranchData;

type CreateBranchColumnsOptions = {
  onEdit: (branch: Branch) => void;
  onToggleStatus: (branch: Branch) => void;
};

export function createBranchColumns({
  onEdit,
  onToggleStatus,
}: CreateBranchColumnsOptions): DataTableColumnDef<Branch, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 220,
      minSize: 150,
      maxSize: 380,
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
      id: 'address',
      accessorKey: 'address',
      size: 280,
      minSize: 160,
      maxSize: 480,
      meta: { label: 'Dirección' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Dirección" />
      ),
      cell: ({ row }) => {
        const address = row.original.address || '—';

        return (
          <span className="block truncate" title={address}>
            {address}
          </span>
        );
      },
    },
    {
      id: 'phone',
      accessorKey: 'phone',
      size: 165,
      minSize: 120,
      maxSize: 260,
      meta: { label: 'Teléfono' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Teléfono" />
      ),
      cell: ({ row }) => (
        <span className="block truncate tabular-nums">
          {row.original.phone || '—'}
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
        const branch = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(branch)}
              aria-label={`Editar ${branch.name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(branch)}
              aria-label={`Cambiar estado de ${branch.name}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
