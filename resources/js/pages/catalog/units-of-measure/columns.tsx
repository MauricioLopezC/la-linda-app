import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;

type CreateUnitColumnsOptions = {
  onEdit: (unit: UnitOfMeasure) => void;
  onToggleStatus: (unit: UnitOfMeasure) => void;
};

export function createUnitColumns({
  onEdit,
  onToggleStatus,
}: CreateUnitColumnsOptions): DataTableColumnDef<UnitOfMeasure, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 260,
      minSize: 160,
      maxSize: 440,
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
      id: 'abbreviation',
      accessorKey: 'abbreviation',
      size: 160,
      minSize: 110,
      maxSize: 260,
      meta: { label: 'Abreviatura' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Abreviatura" />
      ),
      cell: ({ row }) => (
        <span className="rounded bg-muted px-2 py-1 font-mono text-sm">
          {row.original.abbreviation}
        </span>
      ),
    },
    {
      id: 'allows_decimal_quantity',
      accessorKey: 'allows_decimal_quantity',
      size: 140,
      minSize: 110,
      maxSize: 200,
      meta: { label: 'Decimales' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Decimales" />
      ),
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.allows_decimal_quantity ? 'default' : 'secondary'
          }
        >
          {row.original.allows_decimal_quantity ? 'Sí' : 'No'}
        </Badge>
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
        const unit = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(unit)}
              aria-label={`Editar ${unit.name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(unit)}
              aria-label={`Cambiar estado de ${unit.name}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
