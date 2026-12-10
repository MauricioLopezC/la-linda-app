import { KeyRound, Pencil, Power } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type UserItem = App.Data.Security.UserData;

type CreateUserColumnsOptions = {
  onEdit: (user: UserItem) => void;
  onResetPassword: (user: UserItem) => void;
  onToggleActive: (user: UserItem) => void;
};

export function createUserColumns({
  onEdit,
  onResetPassword,
  onToggleActive,
}: CreateUserColumnsOptions): DataTableColumnDef<UserItem, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 220,
      minSize: 150,
      maxSize: 380,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Nombre' },
      header: () => <span>Nombre</span>,
      cell: ({ row }) => (
        <span className="block truncate font-medium" title={row.original.name}>
          {row.original.name}
        </span>
      ),
    },
    {
      id: 'email',
      accessorKey: 'email',
      size: 240,
      minSize: 160,
      maxSize: 400,
      enableSorting: false,
      meta: { label: 'Correo electrónico' },
      header: () => <span>Correo electrónico</span>,
      cell: ({ row }) => (
        <span
          className="block truncate text-muted-foreground"
          title={row.original.email}
        >
          {row.original.email}
        </span>
      ),
    },
    {
      id: 'role_label',
      accessorKey: 'role_label',
      size: 170,
      minSize: 120,
      maxSize: 260,
      enableSorting: false,
      meta: { label: 'Rol asignado' },
      header: () => <span>Rol asignado</span>,
      cell: ({ row }) => (
        <Badge variant="outline" className="font-normal">
          {row.original.role_label}
        </Badge>
      ),
    },
    {
      id: 'branch_name',
      accessorKey: 'branch_name',
      size: 180,
      minSize: 120,
      maxSize: 280,
      enableSorting: false,
      meta: { label: 'Sucursal' },
      header: () => <span>Sucursal</span>,
      cell: ({ row }) =>
        row.original.branch_name ? (
          <span className="block truncate" title={row.original.branch_name}>
            {row.original.branch_name}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground italic">
            Sin asignar
          </span>
        ),
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 115,
      minSize: 95,
      maxSize: 160,
      enableSorting: false,
      meta: { label: 'Estado' },
      header: () => <span>Estado</span>,
      cell: ({ row }) => {
        const user = row.original;

        return (
          <Badge
            variant={user.is_active ? 'default' : 'secondary'}
            className={
              user.is_active
                ? 'bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/25 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground'
            }
          >
            {user.is_active ? 'Activo' : 'Inactivo'}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      size: 132,
      minSize: 132,
      maxSize: 132,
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
        const user = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              title="Editar usuario"
              onClick={() => onEdit(user)}
            >
              <Pencil className="size-4" />
              <span className="sr-only">Editar</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              title="Restablecer contraseña"
              onClick={() => onResetPassword(user)}
            >
              <KeyRound className="size-4 text-amber-600 dark:text-amber-400" />
              <span className="sr-only">Restablecer contraseña</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              title={user.is_active ? 'Desactivar usuario' : 'Activar usuario'}
              onClick={() => onToggleActive(user)}
              className={
                user.is_active
                  ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                  : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-400'
              }
            >
              <Power className="size-4" />
              <span className="sr-only">
                {user.is_active ? 'Desactivar' : 'Activar'}
              </span>
            </Button>
          </div>
        );
      },
    },
  ];
}
