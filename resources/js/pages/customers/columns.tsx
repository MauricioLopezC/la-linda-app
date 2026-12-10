import {
  Building2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Power,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Customer = App.Data.Customers.CustomerData;

type CreateCustomerColumnsOptions = {
  onEdit: (customer: Customer) => void;
  onToggleStatus: (customer: Customer) => void;
  onDelete: (customer: Customer) => void;
};

function getTaxConditionBadge(condition: string, label: string) {
  switch (condition) {
    case 'responsable_inscripto':
      return (
        <Badge className="border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300">
          {label}
        </Badge>
      );
    case 'monotributo':
      return (
        <Badge className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {label}
        </Badge>
      );
    case 'consumidor_final':
      return (
        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {label}
        </Badge>
      );
    case 'exento':
      return (
        <Badge className="border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300">
          {label}
        </Badge>
      );
    default:
      return <Badge variant="outline">{label}</Badge>;
  }
}

export function createCustomerColumns({
  onEdit,
  onToggleStatus,
  onDelete,
}: CreateCustomerColumnsOptions): DataTableColumnDef<Customer, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 300,
      minSize: 200,
      maxSize: 520,
      enableHiding: false,
      meta: { label: 'Cliente' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Cliente" />
      ),
      cell: ({ row }) => {
        const customer = row.original;

        return (
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span
                className="truncate font-semibold text-foreground"
                title={customer.name}
              >
                {customer.name}
              </span>
              {customer.is_default && (
                <Badge
                  variant="secondary"
                  className="shrink-0 gap-1 border-emerald-300 bg-emerald-50 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
                  Por defecto (Mostrador)
                </Badge>
              )}
              {customer.price_list_name && (
                <Badge
                  variant="outline"
                  className="shrink-0 border-indigo-200 bg-indigo-50 text-xs text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                >
                  {customer.price_list_name}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {customer.person_type === 'juridica' ? (
                <Building2 className="size-3.5 shrink-0" />
              ) : (
                <User className="size-3.5 shrink-0" />
              )}
              <span className="truncate">{customer.person_type_label}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: 'id_number',
      accessorKey: 'id_number',
      size: 165,
      minSize: 130,
      maxSize: 260,
      meta: { label: 'Identificación' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Identificación" />
      ),
      cell: ({ row }) => {
        const customer = row.original;

        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            {customer.id_number ? (
              <span className="font-mono text-sm font-medium tabular-nums">
                {customer.id_number}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground italic">
                Sin identificar
              </span>
            )}
            <span className="truncate text-xs text-muted-foreground">
              {customer.id_type_label}
            </span>
          </div>
        );
      },
    },
    {
      id: 'tax_condition',
      accessorKey: 'tax_condition',
      size: 185,
      minSize: 145,
      maxSize: 280,
      meta: { label: 'Condición Fiscal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Condición Fiscal" />
      ),
      cell: ({ row }) =>
        getTaxConditionBadge(
          row.original.tax_condition,
          row.original.tax_condition_label,
        ),
    },
    {
      id: 'contact',
      size: 235,
      minSize: 160,
      maxSize: 400,
      enableSorting: false,
      meta: { label: 'Contacto' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Contacto" />
      ),
      cell: ({ row }) => {
        const customer = row.original;

        if (!customer.email && !customer.phone && !customer.address) {
          return (
            <span className="text-xs text-muted-foreground italic">—</span>
          );
        }

        return (
          <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            {customer.email && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={customer.email}
              >
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate">{customer.email}</span>
              </div>
            )}
            {customer.phone && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={customer.phone}
              >
                <Phone className="size-3.5 shrink-0" />
                <span className="truncate">{customer.phone}</span>
              </div>
            )}
            {customer.address && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={customer.address}
              >
                <MapPin className="size-3.5 shrink-0" />
                <span className="truncate">{customer.address}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 110,
      minSize: 95,
      maxSize: 170,
      meta: { label: 'Estado' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Estado" />
      ),
      cell: ({ row }) => (
        <Badge
          variant={row.original.is_active ? 'default' : 'secondary'}
          className={
            row.original.is_active
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'text-muted-foreground'
          }
        >
          {row.original.is_active ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      size: 136,
      minSize: 136,
      maxSize: 136,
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
        const customer = row.original;

        if (customer.is_default) {
          return (
            <span className="pr-2 text-xs text-muted-foreground italic">
              Protegido
            </span>
          );
        }

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              title="Editar cliente"
              aria-label={`Editar ${customer.name}`}
              onClick={() => onEdit(customer)}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={
                customer.is_active ? 'Desactivar cliente' : 'Activar cliente'
              }
              aria-label={`Cambiar estado de ${customer.name}`}
              onClick={() => onToggleStatus(customer)}
            >
              <Power
                className={`size-4 ${
                  customer.is_active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-muted-foreground'
                }`}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="Eliminar cliente"
              aria-label={`Eliminar ${customer.name}`}
              className="text-destructive hover:text-destructive"
              onClick={() => onDelete(customer)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
