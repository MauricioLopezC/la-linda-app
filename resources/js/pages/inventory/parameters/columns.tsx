import {
  ArrowDownCircle,
  ArrowUpCircle,
  Lock,
  Pencil,
  Trash2,
} from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type StockMovementType = App.Data.Inventory.StockMovementTypeData;

type CreateMovementTypeColumnsOptions = {
  onEdit: (type: StockMovementType) => void;
  onDelete: (type: StockMovementType) => void;
};

export function createMovementTypeColumns({
  onEdit,
  onDelete,
}: CreateMovementTypeColumnsOptions): DataTableColumnDef<
  StockMovementType,
  any
>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 240,
      minSize: 150,
      maxSize: 400,
      enableHiding: false,
      meta: { label: 'Nombre' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nombre" />
      ),
      cell: ({ row }) => (
        <span
          className="block truncate font-medium text-foreground"
          title={row.original.name}
        >
          {row.original.name}
        </span>
      ),
    },
    {
      id: 'sign',
      accessorKey: 'sign',
      size: 190,
      minSize: 150,
      maxSize: 260,
      meta: { label: 'Signo / Afectación' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Signo / Afectación" />
      ),
      cell: ({ row }) =>
        row.original.sign === 1 ? (
          <Badge
            variant="outline"
            className="border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          >
            <ArrowUpCircle className="mr-1 size-3" />
            (+1) Suma / Ingreso
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          >
            <ArrowDownCircle className="mr-1 size-3" />
            (-1) Resta / Egreso
          </Badge>
        ),
    },
    {
      id: 'is_system',
      accessorKey: 'is_system',
      size: 145,
      minSize: 115,
      maxSize: 200,
      meta: { label: 'Tipo' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Tipo" />
      ),
      cell: ({ row }) =>
        row.original.is_system ? (
          <Badge variant="secondary" className="gap-1 font-normal">
            <Lock className="size-3" />
            Sistema
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            Personalizado
          </Badge>
        ),
    },
    {
      id: 'description',
      accessorKey: 'description',
      size: 300,
      minSize: 160,
      maxSize: 520,
      meta: { label: 'Descripción' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Descripción" />
      ),
      cell: ({ row }) => {
        const desc = row.original.description || '—';

        return (
          <span className="block truncate text-muted-foreground" title={desc}>
            {desc}
          </span>
        );
      },
    },
    {
      id: 'actions',
      size: 108,
      minSize: 108,
      maxSize: 108,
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
        const type = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(type)}
              title="Editar tipo"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={type.is_system}
              onClick={() => onDelete(type)}
              title={
                type.is_system
                  ? 'Los tipos del sistema no pueden eliminarse'
                  : 'Eliminar tipo'
              }
              className={
                type.is_system
                  ? 'cursor-not-allowed opacity-40'
                  : 'text-destructive hover:bg-destructive/10 hover:text-destructive'
              }
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
