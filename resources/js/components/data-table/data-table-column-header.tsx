import type { RowData } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DataTableColumn } from './types';

type DataTableColumnHeaderProps<TData extends RowData, TValue> = {
  column: DataTableColumn<TData, TValue>;
  title: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
};

export function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title,
  align = 'left',
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return (
      <span
        className={cn(
          'block truncate',
          align === 'right' && 'text-right',
          align === 'center' && 'text-center',
          className,
        )}
      >
        {title}
      </span>
    );
  }

  const sorted = column.getIsSorted();

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn(
        '-mx-1.5 inline-flex max-w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-xs font-bold tracking-[0.04em] uppercase transition-colors hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none',
        sorted ? 'text-foreground' : 'text-muted-foreground',
        align === 'right' && 'ml-auto flex-row-reverse text-right',
        align === 'center' && 'mx-auto text-center',
        className,
      )}
      aria-label={`Ordenar por ${title} ${sorted === 'asc' ? 'descendente' : 'ascendente'}`}
    >
      <span className="truncate">{title}</span>
      {sorted === 'asc' ? (
        <ArrowUp className="size-3.5 shrink-0 text-primary" />
      ) : sorted === 'desc' ? (
        <ArrowDown className="size-3.5 shrink-0 text-primary" />
      ) : (
        <ArrowUpDown className="size-3 shrink-0 opacity-45" />
      )}
    </button>
  );
}
