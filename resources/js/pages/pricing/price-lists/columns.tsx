import { Link } from '@inertiajs/react';
import { Pencil, Power, Tags } from 'lucide-react';
import { DataTableColumnHeader } from '@/components/data-table';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { show } from '@/routes/pricing/price-lists';

type PriceList = App.Data.Pricing.PriceListData;

const VALIDITY_BADGE_VARIANT: Record<
  string,
  'default' | 'secondary' | 'outline'
> = {
  vigente: 'default',
  futura: 'outline',
  vencida: 'secondary',
};

type CreatePriceListColumnsOptions = {
  onEdit: (priceList: PriceList) => void;
  onToggleStatus: (priceList: PriceList) => void;
};

export function createPriceListColumns({
  onEdit,
  onToggleStatus,
}: CreatePriceListColumnsOptions): DataTableColumnDef<PriceList, any>[] {
  return [
    {
      id: 'name',
      accessorKey: 'name',
      size: 230,
      minSize: 150,
      maxSize: 380,
      enableHiding: false,
      meta: { label: 'Nombre' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nombre" />
      ),
      cell: ({ row }) => (
        <Link
          href={show(row.original.id)}
          className="block truncate font-medium underline-offset-4 hover:underline"
          title={row.original.name}
        >
          {row.original.name}
        </Link>
      ),
    },
    {
      id: 'scope_label',
      accessorKey: 'scope_label',
      size: 130,
      minSize: 100,
      maxSize: 200,
      meta: { label: 'Tipo' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Tipo" />
      ),
      cell: ({ row }) => row.original.scope_label,
    },
    {
      id: 'channel_label',
      accessorKey: 'channel_label',
      size: 130,
      minSize: 100,
      maxSize: 200,
      meta: { label: 'Canal' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Canal" />
      ),
      cell: ({ row }) =>
        row.original.channel_label ?? (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'valid_from',
      accessorKey: 'valid_from',
      size: 195,
      minSize: 150,
      maxSize: 280,
      meta: { label: 'Vigencia' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Vigencia" />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.valid_from}
          {row.original.valid_to ? ` — ${row.original.valid_to}` : ' — sin fin'}
        </span>
      ),
    },
    {
      id: 'is_active',
      accessorKey: 'is_active',
      size: 110,
      minSize: 90,
      maxSize: 160,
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
      id: 'validity_status',
      accessorKey: 'validity_status_label',
      size: 150,
      minSize: 120,
      maxSize: 220,
      meta: { label: 'Vigencia calculada' },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Vigencia calculada" />
      ),
      cell: ({ row }) => (
        <Badge
          variant={
            VALIDITY_BADGE_VARIANT[row.original.validity_status] ?? 'outline'
          }
        >
          {row.original.validity_status_label}
        </Badge>
      ),
    },
    {
      id: 'articles_with_price_count',
      accessorKey: 'articles_with_price_count',
      size: 145,
      minSize: 115,
      maxSize: 200,
      meta: { label: 'Artículos con precio', align: 'right' },
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Artículos con precio"
          align="right"
        />
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.articles_with_price_count}
        </span>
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
        const priceList = row.original;

        return (
          <div className="inline-flex items-center justify-end gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              asChild
              aria-label={`Cargar precios de ${priceList.name}`}
              title="Cargar precios"
            >
              <Link href={show(priceList.id)}>
                <Tags className="size-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(priceList)}
              aria-label={`Editar ${priceList.name}`}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleStatus(priceList)}
              aria-label={`Cambiar estado de ${priceList.name}`}
            >
              <Power className="size-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
