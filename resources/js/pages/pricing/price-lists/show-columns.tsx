import { Trash2 } from 'lucide-react';
import type { DataTableColumnDef } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type PriceListArticle = App.Data.Pricing.PriceListArticleData;

type CreatePriceListArticleColumnsOptions = {
  drafts: Record<number, string>;
  rowErrors: Record<number, string>;
  onDraftChange: (articleId: number, value: string) => void;
  onRemovePrice: (article: PriceListArticle) => void;
};

export function createPriceListArticleColumns({
  drafts,
  rowErrors,
  onDraftChange,
  onRemovePrice,
}: CreatePriceListArticleColumnsOptions): DataTableColumnDef<
  PriceListArticle,
  any
>[] {
  return [
    {
      id: 'internal_code',
      accessorKey: 'internal_code',
      size: 130,
      minSize: 100,
      maxSize: 220,
      enableSorting: false,
      meta: { label: 'Código' },
      header: () => <span>Código</span>,
      cell: ({ row }) => (
        <span
          className="block truncate font-mono text-xs"
          title={row.original.internal_code}
        >
          {row.original.internal_code}
        </span>
      ),
    },
    {
      id: 'description',
      accessorKey: 'description',
      size: 320,
      minSize: 180,
      maxSize: 560,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Descripción', cellClassName: 'whitespace-normal' },
      header: () => <span>Descripción</span>,
      cell: ({ row }) => {
        const article = row.original;

        return (
          <div className="flex flex-col gap-1 font-medium">
            <span>{article.description}</span>
            {!article.is_active && (
              <Badge variant="secondary" className="w-fit text-xs">
                Artículo inactivo
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      id: 'category_name',
      accessorKey: 'category_name',
      size: 180,
      minSize: 120,
      maxSize: 300,
      enableSorting: false,
      meta: { label: 'Categoría' },
      header: () => <span>Categoría</span>,
      cell: ({ row }) => (
        <span className="block truncate" title={row.original.category_name}>
          {row.original.category_name}
        </span>
      ),
    },
    {
      id: 'unit_of_measure_name',
      accessorKey: 'unit_of_measure_name',
      size: 130,
      minSize: 90,
      maxSize: 220,
      enableSorting: false,
      meta: { label: 'Unidad' },
      header: () => <span>Unidad</span>,
      cell: ({ row }) => (
        <span
          className="block truncate"
          title={row.original.unit_of_measure_name}
        >
          {row.original.unit_of_measure_name}
        </span>
      ),
    },
    {
      id: 'price',
      size: 210,
      minSize: 160,
      maxSize: 300,
      enableSorting: false,
      enableHiding: false,
      meta: { label: 'Precio de venta', cellClassName: 'whitespace-normal' },
      header: () => <span>Precio de venta</span>,
      cell: ({ row }) => {
        const article = row.original;
        const draft = drafts[article.id];
        const value = draft ?? article.price ?? '';
        const error = rowErrors[article.id];

        return (
          <div>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              placeholder="Sin precio"
              value={value}
              disabled={!article.is_active}
              aria-invalid={error ? true : undefined}
              aria-label={`Precio de ${article.description}`}
              onChange={(event) =>
                onDraftChange(article.id, event.target.value)
              }
            />
            {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
            {!article.is_active && (
              <p className="mt-1 text-xs text-muted-foreground">
                Precio histórico: el artículo está inactivo y solo se puede
                quitar.
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      size: 96,
      minSize: 96,
      maxSize: 96,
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
        const article = row.original;

        return (
          <div className="inline-flex items-center justify-end">
            <Button
              variant="ghost"
              size="icon"
              disabled={!article.has_price}
              onClick={() => onRemovePrice(article)}
              aria-label={`Quitar precio de ${article.description}`}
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
