import { useTable } from '@tanstack/react-table';
import type {
  ColumnVisibilityState,
  PaginationState,
  RowData,
  SortingState,
  Updater,
} from '@tanstack/react-table';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { DataTablePagination } from './data-table-pagination';
import { DataTableViewOptions } from './data-table-view-options';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  dataTableFeatures,
  getColumnMeta,
} from './types';
import type {
  DataTableColumnDef,
  ServerPaginatedData,
  ServerSortState,
  TableDensity,
} from './types';
import { useTablePreferences } from './use-table-preferences';

type ServerPaginationControl = {
  meta: ServerPaginatedData<unknown>;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
};

type ServerSortControl = {
  state: ServerSortState;
  onChange: (sort: ServerSortState) => void;
};

export type DataTableProps<TData extends RowData> = {
  /** Stable identifier used to persist column widths, visibility and density in localStorage. */
  tableId?: string;
  columns: DataTableColumnDef<TData, any>[];
  data: TData[];
  /** Optional custom row key resolver (defaults to TanStack row.id). */
  getRowId?: (row: TData, index: number) => string;
  /** Optional custom className resolver per row. */
  getRowClassName?: (row: TData) => string | undefined;
  /** Optional expandable sub-row renderer (rendered inside a full-width TableRow right below the row). */
  renderSubRow?: (row: TData) => ReactNode;
  /** Left-side toolbar slot (search input, filters, etc.). */
  toolbar?: ReactNode;
  /** Right-side toolbar actions (e.g. primary CTA button), rendered next to the View menu. */
  toolbarActions?: ReactNode;
  /** Empty state message when there are no rows. */
  emptyMessage?: string;
  /** Entity label used in pagination summary (e.g. "artículos"). */
  entityName?: string;
  /** Server-side pagination control. When omitted, client-side pagination is used. */
  serverPagination?: ServerPaginationControl;
  /** Server-side sorting control. When omitted, client-side sorting is used. */
  serverSorting?: ServerSortControl;
  /** Initial client-side sorting when serverSorting is not provided. */
  defaultSorting?: SortingState;
  /** Initial column visibility map (columnId -> false to hide by default). */
  defaultColumnVisibility?: ColumnVisibilityState;
  /** Initial row density. */
  defaultDensity?: TableDensity;
  /** Initial client-side page size (default 10). */
  defaultPageSize?: number;
  /** Disable pagination altogether (e.g. small tables). */
  disablePagination?: boolean;
  /** Hide the View (columns/density/reset) button in the toolbar. */
  hideViewOptions?: boolean;
  /** Subtle loading indicator when server requests are in flight. */
  isLoading?: boolean;
  className?: string;
};

const EMPTY_VISIBILITY: ColumnVisibilityState = {};
const EMPTY_SORTING: SortingState = [];

export function DataTable<TData extends RowData>({
  tableId,
  columns,
  data,
  getRowId,
  getRowClassName,
  renderSubRow,
  toolbar,
  toolbarActions,
  emptyMessage = 'No se encontraron registros.',
  entityName = 'elementos',
  serverPagination,
  serverSorting,
  defaultSorting = EMPTY_SORTING,
  defaultColumnVisibility = EMPTY_VISIBILITY,
  defaultDensity = 'comfortable',
  defaultPageSize = 10,
  disablePagination = false,
  hideViewOptions = false,
  isLoading = false,
  className,
}: DataTableProps<TData>) {
  const {
    preferences,
    setColumnSizing,
    setColumnVisibility,
    setDensity,
    setPageSize: persistPageSize,
    resetPreferences,
  } = useTablePreferences({
    tableId,
    defaultColumnVisibility,
    defaultDensity,
    defaultPageSize,
  });

  const [clientSorting, setClientSorting] =
    useState<SortingState>(defaultSorting);
  const [clientPagination, setClientPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: preferences.pageSize ?? defaultPageSize,
  });

  const isServerPagination = Boolean(serverPagination);
  const isServerSorting = Boolean(serverSorting);

  const sorting: SortingState = useMemo(() => {
    if (serverSorting) {
      return [
        {
          id: serverSorting.state.column,
          desc: serverSorting.state.direction === 'desc',
        },
      ];
    }

    return clientSorting;
  }, [serverSorting, clientSorting]);

  const pagination: PaginationState = useMemo(() => {
    if (serverPagination) {
      return {
        pageIndex: Math.max(0, serverPagination.meta.current_page - 1),
        pageSize: serverPagination.meta.per_page,
      };
    }

    return clientPagination;
  }, [serverPagination, clientPagination]);

  const handleSortingChange = useCallback(
    (updater: Updater<SortingState>) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;

      if (serverSorting) {
        const first = next[0];

        if (first) {
          serverSorting.onChange({
            column: first.id,
            direction: first.desc ? 'desc' : 'asc',
          });
        }

        return;
      }

      setClientSorting(next);
    },
    [sorting, serverSorting],
  );

  const handlePaginationChange = useCallback(
    (updater: Updater<PaginationState>) => {
      const next =
        typeof updater === 'function' ? updater(pagination) : updater;

      if (serverPagination) {
        if (
          next.pageSize !== pagination.pageSize &&
          serverPagination.onPageSizeChange
        ) {
          persistPageSize(next.pageSize);
          serverPagination.onPageSizeChange(next.pageSize);
        } else if (next.pageIndex !== pagination.pageIndex) {
          serverPagination.onPageChange(next.pageIndex + 1);
        }

        return;
      }

      setClientPagination(next);
      persistPageSize(next.pageSize);
    },
    [pagination, serverPagination, persistPageSize],
  );

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    manualSorting: isServerSorting,
    manualPagination: isServerPagination || disablePagination,
    pageCount: serverPagination ? serverPagination.meta.last_page : undefined,
    rowCount: serverPagination ? serverPagination.meta.total : undefined,
    state: {
      sorting,
      pagination,
      columnSizing: preferences.columnSizing,
      columnVisibility: preferences.columnVisibility,
    },
    onSortingChange: handleSortingChange,
    onPaginationChange: handlePaginationChange,
    onColumnSizingChange: setColumnSizing,
    onColumnVisibilityChange: setColumnVisibility,
  });

  // Track horizontal overflow on the actual scroll container inside ui/table
  // to show a subtle divider shadow on sticky right columns.
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  const totalSize = table.getTotalSize();

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const container =
      (wrapper?.querySelector(
        '[data-slot="table-container"]',
      ) as HTMLElement | null) ?? wrapper;

    if (!container) {
      return;
    }

    const updateOverflow = () => {
      setHasHorizontalOverflow(
        container.scrollWidth - container.clientWidth > 1,
      );
    };

    updateOverflow();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(updateOverflow);
    observer.observe(container);

    const tableElement = container.querySelector('table');

    if (tableElement) {
      observer.observe(tableElement);
    }

    return () => observer.disconnect();
  }, [totalSize, preferences.columnVisibility]);

  // Compute CSS variables for column widths so dragging stays smooth.
  const columnSizeVars = useMemo(() => {
    const vars: Record<string, string> = {};

    for (const header of table.getFlatHeaders()) {
      vars[`--col-${header.column.id}-size`] = `${header.getSize()}px`;
    }

    return vars as CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, preferences.columnSizing, preferences.columnVisibility, columns]);

  const rows = table.getRowModel().rows;
  const visibleColumnsCount = table.getVisibleLeafColumns().length;
  const isCompact = preferences.density === 'compact';

  const handleResetView = useCallback(() => {
    resetPreferences();

    if (!isServerPagination) {
      setClientPagination((prev) => ({
        ...prev,
        pageIndex: 0,
        pageSize: defaultPageSize,
      }));
    }
  }, [resetPreferences, isServerPagination, defaultPageSize]);

  const showToolbar = Boolean(toolbar || toolbarActions || !hideViewOptions);

  const currentPage = serverPagination
    ? serverPagination.meta.current_page
    : pagination.pageIndex + 1;
  const totalPages = serverPagination
    ? serverPagination.meta.last_page
    : Math.max(1, table.getPageCount());
  const totalItems = serverPagination
    ? serverPagination.meta.total
    : data.length;
  const currentPageSize = serverPagination
    ? serverPagination.meta.per_page
    : pagination.pageSize;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {showToolbar && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {toolbar}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!hideViewOptions && (
              <DataTableViewOptions
                columns={table.getAllLeafColumns()}
                density={preferences.density}
                onDensityChange={setDensity}
                onReset={handleResetView}
              />
            )}
            {toolbarActions}
          </div>
        </div>
      )}

      <div
        ref={wrapperRef}
        className={cn(
          'relative overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-opacity',
          isLoading && 'opacity-70',
        )}
      >
        <Table
          style={{
            ...columnSizeVars,
            minWidth: `${totalSize}px`,
          }}
          className="w-full table-fixed border-collapse"
        >
          <TableHeader className="bg-muted [&_tr]:border-b [&_tr]:border-border">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-b border-border bg-muted hover:bg-muted"
              >
                {headerGroup.headers.map((header) => {
                  const meta = getColumnMeta(header.column.columnDef.meta);
                  const isStickyRight = Boolean(meta?.stickyRight);
                  const canResize = header.column.getCanResize();
                  const isResizing = header.column.getIsResizing();

                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      style={{
                        width: `var(--col-${header.column.id}-size)`,
                      }}
                      className={cn(
                        'relative bg-muted px-3 text-xs font-bold tracking-[0.04em] text-muted-foreground uppercase select-none',
                        isCompact ? 'h-9 py-1.5' : 'h-11 py-2.5',
                        meta?.align === 'right' && 'text-right',
                        meta?.align === 'center' && 'text-center',
                        isStickyRight && 'sticky right-0 z-20 bg-muted',
                        isStickyRight &&
                          hasHorizontalOverflow &&
                          'border-l border-border/80 shadow-[-8px_0_14px_-8px_oklch(40%_0.02_75_/_0.18)] dark:shadow-[-8px_0_14px_-8px_oklch(8%_0_0_/_0.5)]',
                        meta?.headerClassName,
                      )}
                    >
                      {header.isPlaceholder ? null : (
                        <table.FlexRender header={header} />
                      )}

                      {canResize && !isStickyRight && (
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`Redimensionar columna ${meta?.label ?? header.column.id}`}
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          onDoubleClick={() => header.column.resetSize()}
                          title="Arrastrá para redimensionar · Doble click para restablecer"
                          className={cn(
                            'group/resizer absolute top-0 right-0 z-10 flex h-full w-3 translate-x-1/2 cursor-col-resize touch-none items-center justify-center select-none',
                          )}
                        >
                          <span
                            className={cn(
                              'h-5 w-0.5 rounded-full transition-colors',
                              isResizing
                                ? 'h-full w-0.5 bg-primary'
                                : 'bg-border/70 group-hover/resizer:h-full group-hover/resizer:bg-primary/70',
                            )}
                          />
                        </div>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="bg-card hover:bg-card">
                <TableCell
                  colSpan={Math.max(1, visibleColumnsCount)}
                  className="py-12 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const subRowContent = renderSubRow?.(row.original);

                return (
                  <Fragment key={row.id}>
                    <TableRow
                      className={cn(
                        'group/row border-t border-border bg-card transition-colors hover:bg-muted/50',
                        getRowClassName?.(row.original),
                      )}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const meta = getColumnMeta(cell.column.columnDef.meta);
                        const isStickyRight = Boolean(meta?.stickyRight);

                        return (
                          <TableCell
                            key={cell.id}
                            style={{
                              width: `var(--col-${cell.column.id}-size)`,
                            }}
                            className={cn(
                              'truncate px-3 align-middle',
                              isCompact ? 'py-1.5 text-xs' : 'py-3 text-sm',
                              meta?.align === 'right' && 'text-right',
                              meta?.align === 'center' && 'text-center',
                              isStickyRight &&
                                'sticky right-0 z-10 overflow-visible bg-card group-hover/row:bg-secondary',
                              isStickyRight &&
                                hasHorizontalOverflow &&
                                'border-l border-border/80 shadow-[-8px_0_14px_-8px_oklch(40%_0.02_75_/_0.14)] dark:shadow-[-8px_0_14px_-8px_oklch(8%_0_0_/_0.45)]',
                              meta?.cellClassName,
                            )}
                          >
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        );
                      })}
                    </TableRow>
                    {subRowContent && (
                      <TableRow className="border-t border-border bg-muted/20 hover:bg-muted/20">
                        <TableCell
                          colSpan={Math.max(1, visibleColumnsCount)}
                          className="p-4 whitespace-normal"
                        >
                          {subRowContent}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {!disablePagination && (
        <DataTablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={currentPageSize}
          from={serverPagination?.meta.from}
          to={serverPagination?.meta.to}
          pageSizeOptions={
            serverPagination?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS
          }
          onPageChange={(page) => {
            if (serverPagination) {
              serverPagination.onPageChange(page);
            } else {
              setClientPagination((prev) => ({
                ...prev,
                pageIndex: page - 1,
              }));
            }
          }}
          onPageSizeChange={
            serverPagination
              ? serverPagination.onPageSizeChange
                ? (size) => {
                    persistPageSize(size);
                    serverPagination.onPageSizeChange?.(size);
                  }
                : undefined
              : (size) => {
                  persistPageSize(size);
                  setClientPagination({ pageIndex: 0, pageSize: size });
                }
          }
          entityName={entityName}
        />
      )}
    </div>
  );
}
