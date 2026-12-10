import {
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';
import type {
  Column,
  ColumnDef,
  ColumnSizingState,
  ColumnVisibilityState,
  Header,
  RowData,
} from '@tanstack/react-table';

export type DataTableColumnMeta = {
  label?: string;
  align?: 'left' | 'right' | 'center';
  stickyRight?: boolean;
  headerClassName?: string;
  cellClassName?: string;
};

export const dataTableFeatures = tableFeatures({
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
  columnMeta: {} as DataTableColumnMeta,
});

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumnDef<
  TData extends RowData,
  TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue>;

export type DataTableColumn<TData extends RowData, TValue = unknown> = Column<
  DataTableFeatures,
  TData,
  TValue
>;

export type DataTableHeader<TData extends RowData, TValue = unknown> = Header<
  DataTableFeatures,
  TData,
  TValue
>;

export type TableDensity = 'comfortable' | 'compact';

export type ServerSortState = {
  column: string;
  direction: 'asc' | 'desc';
};

export type ServerPaginatedData<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
};

export type TablePreferences = {
  columnSizing: ColumnSizingState;
  columnVisibility: ColumnVisibilityState;
  density: TableDensity;
  pageSize?: number;
};

export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export function getColumnMeta(meta: unknown): DataTableColumnMeta | undefined {
  if (!meta || typeof meta !== 'object') {
    return undefined;
  }

  return meta as DataTableColumnMeta;
}
