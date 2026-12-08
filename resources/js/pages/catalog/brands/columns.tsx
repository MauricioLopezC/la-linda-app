import { Pencil, Power } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Brand = App.Data.Catalog.BrandData;

type CreateBrandColumnsOptions = {
  onEdit: (brand: Brand) => void;
  onToggleStatus: (brand: Brand) => void;
};

export function createBrandColumns({
  onEdit,
  onToggleStatus,
}: CreateBrandColumnsOptions): DataTableColumnDef<Brand, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 380,
      minSize: 180,
      maxSize: 640,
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
      id: 'is_active',
      accessorKey: 'is_active',
      size: 130,
      minSize: 100,
      maxSize: 200,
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
        const brand = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(brand)}
              aria-label={`Editar ${brand.name}`}
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(brand)}
              aria-label={`Cambiar estado de ${brand.name}`}
              title={brand.is_active ? 'Desactivar' : 'Activar'}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
