import type { RowData } from '@tanstack/react-table';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getColumnMeta } from './types';
import type { DataTableColumn, TableDensity } from './types';

type DataTableViewOptionsProps<TData extends RowData> = {
  columns: DataTableColumn<TData, unknown>[];
  density: TableDensity;
  onDensityChange: (density: TableDensity) => void;
  onReset: () => void;
};

export function DataTableViewOptions<TData extends RowData>({
  columns,
  density,
  onDensityChange,
  onReset,
}: DataTableViewOptionsProps<TData>) {
  const hideableColumns = columns.filter((column) => column.getCanHide());

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-1.5">
          <SlidersHorizontal className="size-3.5" />
          <span>Vista</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {hideableColumns.length > 0 && (
          <>
            <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
            {hideableColumns.map((column) => {
              const meta = getColumnMeta(column.columnDef.meta);
              const label =
                meta?.label ??
                (typeof column.columnDef.header === 'string'
                  ? column.columnDef.header
                  : column.id);

              return (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onCheckedChange={(checked) =>
                    column.toggleVisibility(checked === true)
                  }
                  onSelect={(event) => event.preventDefault()}
                >
                  {label}
                </DropdownMenuCheckboxItem>
              );
            })}
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuLabel>Densidad</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={density}
          onValueChange={(value) => onDensityChange(value as TableDensity)}
        >
          <DropdownMenuRadioItem value="comfortable">
            Cómoda
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="compact">
            Compacta
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        <div className="p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-8 w-full justify-start gap-2 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Restablecer vista
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
