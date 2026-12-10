import type {
  ColumnSizingState,
  ColumnVisibilityState,
  Updater,
} from '@tanstack/react-table';
import { useCallback, useEffect, useState } from 'react';
import type { TableDensity, TablePreferences } from './types';

const STORAGE_PREFIX = 'lalinda:table:v1:';

type UseTablePreferencesOptions = {
  tableId?: string;
  defaultColumnVisibility?: ColumnVisibilityState;
  defaultDensity?: TableDensity;
  defaultPageSize?: number;
};

function readStoredPreferences(
  tableId: string | undefined,
): Partial<TablePreferences> | null {
  if (!tableId || typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${tableId}`);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as unknown;

    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    const result: Partial<TablePreferences> = {};

    if (record.columnSizing && typeof record.columnSizing === 'object') {
      result.columnSizing = record.columnSizing as ColumnSizingState;
    }

    if (
      record.columnVisibility &&
      typeof record.columnVisibility === 'object'
    ) {
      result.columnVisibility =
        record.columnVisibility as ColumnVisibilityState;
    }

    if (record.density === 'comfortable' || record.density === 'compact') {
      result.density = record.density;
    }

    if (typeof record.pageSize === 'number' && record.pageSize > 0) {
      result.pageSize = record.pageSize;
    }

    return result;
  } catch {
    return null;
  }
}

export function useTablePreferences({
  tableId,
  defaultColumnVisibility = {},
  defaultDensity = 'comfortable',
  defaultPageSize,
}: UseTablePreferencesOptions) {
  const [preferences, setPreferences] = useState<TablePreferences>(() => {
    const stored = readStoredPreferences(tableId);

    return {
      columnSizing: stored?.columnSizing ?? {},
      columnVisibility: {
        ...defaultColumnVisibility,
        ...(stored?.columnVisibility ?? {}),
      },
      density: stored?.density ?? defaultDensity,
      pageSize: stored?.pageSize ?? defaultPageSize,
    };
  });

  useEffect(() => {
    if (!tableId || typeof window === 'undefined') {
      return;
    }

    try {
      window.localStorage.setItem(
        `${STORAGE_PREFIX}${tableId}`,
        JSON.stringify(preferences),
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [tableId, preferences]);

  const setColumnSizing = useCallback((updater: Updater<ColumnSizingState>) => {
    setPreferences((prev) => ({
      ...prev,
      columnSizing:
        typeof updater === 'function' ? updater(prev.columnSizing) : updater,
    }));
  }, []);

  const setColumnVisibility = useCallback(
    (updater: Updater<ColumnVisibilityState>) => {
      setPreferences((prev) => ({
        ...prev,
        columnVisibility:
          typeof updater === 'function'
            ? updater(prev.columnVisibility)
            : updater,
      }));
    },
    [],
  );

  const setDensity = useCallback((density: TableDensity) => {
    setPreferences((prev) => ({ ...prev, density }));
  }, []);

  const setPageSize = useCallback((pageSize: number) => {
    setPreferences((prev) => ({ ...prev, pageSize }));
  }, []);

  const resetPreferences = useCallback(() => {
    const next: TablePreferences = {
      columnSizing: {},
      columnVisibility: { ...defaultColumnVisibility },
      density: defaultDensity,
      pageSize: defaultPageSize,
    };

    setPreferences(next);

    if (tableId && typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(`${STORAGE_PREFIX}${tableId}`);
      } catch {
        // Ignore storage errors
      }
    }
  }, [tableId, defaultColumnVisibility, defaultDensity, defaultPageSize]);

  return {
    preferences,
    setColumnSizing,
    setColumnVisibility,
    setDensity,
    setPageSize,
    resetPreferences,
  };
}
