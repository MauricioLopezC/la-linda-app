import {
  FileText,
  Landmark,
  MapPin,
  Package,
  Pencil,
  Power,
  Trash2,
} from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Supplier = App.Data.Purchasing.SupplierData;

type CreateSupplierColumnsOptions = {
  onManageArticles: (supplier: Supplier) => void;
  onEdit: (supplier: Supplier) => void;
  onToggleStatus: (supplier: Supplier) => void;
  onDelete: (supplier: Supplier) => void;
};

export function createSupplierColumns({
  onManageArticles,
  onEdit,
  onToggleStatus,
  onDelete,
}: CreateSupplierColumnsOptions): DataTableColumnDef<Supplier, any>[] {
  return [
    {
      id: 'business_name',
      accessorKey: 'business_name',
      size: 250,
      minSize: 180,
      maxSize: 460,
      enableHiding: false,
      meta: { label: 'Razón Social / Rubro' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Razón Social / Rubro" />
      ),
      cell: ({ row }) => {
        const supplier = row.original;

        return (
          <div className="flex min-w-0 flex-col">
            <span
              className="truncate font-semibold text-foreground"
              title={supplier.business_name}
            >
              {supplier.business_name}
            </span>
            {supplier.rubro && (
              <span
                className="truncate text-xs text-muted-foreground"
                title={`Rubro: ${supplier.rubro}`}
              >
                Rubro: {supplier.rubro}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'tax_id',
      accessorKey: 'tax_id',
      size: 145,
      minSize: 120,
      maxSize: 220,
      meta: { label: 'CUIT' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="CUIT" />
      ),
      cell: ({ row }) => (
        <span className="font-mono text-sm font-medium tabular-nums">
          {row.original.tax_id}
        </span>
      ),
    },
    {
      id: 'tax_condition',
      accessorKey: 'tax_condition',
      size: 190,
      minSize: 145,
      maxSize: 280,
      meta: { label: 'Condición Fiscal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Condición Fiscal" />
      ),
      cell: ({ row }) => (
        <Badge variant="outline" className="font-normal">
          {row.original.tax_condition_label}
        </Badge>
      ),
    },
    {
      id: 'contact',
      size: 230,
      minSize: 150,
      maxSize: 400,
      enableSorting: false,
      meta: { label: 'Domicilio / Contacto' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Domicilio / Contacto" />
      ),
      cell: ({ row }) => {
        const supplier = row.original;

        if (!supplier.address && !supplier.bank_account) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }

        return (
          <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            {supplier.address && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={supplier.address}
              >
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{supplier.address}</span>
              </div>
            )}
            {supplier.bank_account && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={supplier.bank_account}
              >
                <Landmark className="size-3 shrink-0" />
                <span className="truncate">{supplier.bank_account}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'commercial_terms',
      accessorKey: 'commercial_terms',
      size: 210,
      minSize: 140,
      maxSize: 400,
      enableSorting: false,
      meta: { label: 'Condiciones Comerciales' },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Condiciones Comerciales"
        />
      ),
      cell: ({ row }) => {
        const terms = row.original.commercial_terms;

        if (!terms) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }

        return (
          <div
            className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground"
            title={terms}
          >
            <FileText className="size-3 shrink-0 text-primary" />
            <span className="truncate">{terms}</span>
          </div>
        );
      },
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 115,
      minSize: 95,
      maxSize: 170,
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
      size: 164,
      minSize: 164,
      maxSize: 164,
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
        const supplier = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onManageArticles(supplier)}
              aria-label={`Gestionar artículos de ${supplier.business_name}`}
              title="Artículos"
            >
              <Package className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(supplier)}
              aria-label={`Editar ${supplier.business_name}`}
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(supplier)}
              aria-label={`Cambiar estado de ${supplier.business_name}`}
              title={supplier.is_active ? 'Desactivar' : 'Activar'}
            >
              <Power className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(supplier)}
              aria-label={`Eliminar ${supplier.business_name}`}
              title="Eliminar"
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
