import { Head, Link, router, usePage } from '@inertiajs/react';
import { Loader2, Plus, Store, Vault } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import type { ServerPaginatedData } from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { panel } from '@/routes';
import {
  create as createCashSession,
  show as showCashSession,
} from '@/routes/sales/cash-sessions';
import { index, store } from '@/routes/sales/sales';
import type { BreadcrumbItem } from '@/types';
import { createSaleColumns } from './columns';

type Sale = App.Data.Sales.SaleListData;
type PointOfSale = App.Data.Sales.PointOfSaleData;
type StatusOption = { value: string; label: string };

const PAGE_SIZE_OPTIONS = [10, 15, 25, 50, 100] as const;

type Props = {
  sales: ServerPaginatedData<Sale>;
  pointsOfSale: PointOfSale[];
  statuses: StatusOption[];
  filters: {
    status: string;
    point_of_sale_id: string;
    date: string;
    per_page?: number;
  };
};

export default function SalesIndex({
  sales,
  pointsOfSale = [],
  statuses = [],
  filters,
}: Props) {
  const { cashSession } = usePage().props;
  const [status, setStatus] = useState(filters.status ?? 'all');
  const [pointOfSaleId, setPointOfSaleId] = useState(
    filters.point_of_sale_id ?? 'all',
  );
  const [date, setDate] = useState(filters.date ?? '');
  const [isOpening, setIsOpening] = useState(false);
  const [isTableLoading, setIsTableLoading] = useState(false);

  const columns = useMemo(() => createSaleColumns(), []);
  const currentPerPage = filters.per_page ?? sales.per_page;

  const visit = (query: Record<string, string | number | undefined>) => {
    router.get(
      index.url({ query }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['sales', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  const applyFilters = (page?: number, perPage?: number) => {
    const resolvedPerPage = perPage ?? currentPerPage;

    visit({
      status: status !== 'all' ? status : undefined,
      point_of_sale_id: pointOfSaleId !== 'all' ? pointOfSaleId : undefined,
      date: date || undefined,
      per_page: resolvedPerPage !== 15 ? resolvedPerPage : undefined,
      page: page && page > 1 ? page : undefined,
    });
  };

  const resetFilters = () => {
    setStatus('all');
    setPointOfSaleId('all');
    setDate('');
    visit({
      per_page: currentPerPage !== 15 ? currentPerPage : undefined,
    });
  };

  const handleOpenSale = () => {
    setIsOpening(true);
    router.post(
      store.url(),
      {},
      {
        onError: (errors) => {
          const message = Object.values(errors)[0] as string | undefined;
          toast.error(message ?? 'No se pudo abrir la venta');
        },
        onFinish: () => setIsOpening(false),
      },
    );
  };

  return (
    <>
      <Head title="Ventas" />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Heading
            title="Ventas"
            description="Ventas de mostrador abiertas y descartadas."
          />
          {cashSession !== null ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline">
                <Link href={showCashSession.url(cashSession.id)}>
                  <Vault className="mr-1.5 size-4" />
                  Ver mi turno
                </Link>
              </Button>
              <Button onClick={handleOpenSale} disabled={isOpening}>
                {isOpening ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 size-4" />
                )}
                Abrir venta
              </Button>
            </div>
          ) : (
            <Button asChild>
              <Link href={createCashSession.url()}>
                <Store className="mr-1.5 size-4" />
                Abrir caja
              </Link>
            </Button>
          )}
        </div>

        {cashSession === null && (
          <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div>
              <p className="font-medium">No tenés un turno de caja abierto</p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/80">
                Para abrir ventas de mostrador es necesario abrir primero tu
                turno de caja.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 dark:border-amber-800"
              asChild
            >
              <Link href={createCashSession.url()}>Abrir caja</Link>
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="space-y-1.5">
            <Label>Estado</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {statuses.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Caja</Label>
            <Select value={pointOfSaleId} onValueChange={setPointOfSaleId}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {pointsOfSale.map((pos) => (
                  <SelectItem key={pos.id} value={String(pos.id)}>
                    Caja {pos.number} · {pos.branch_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-44"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => applyFilters()}>
              Filtrar
            </Button>
            <Button variant="ghost" onClick={resetFilters}>
              Limpiar
            </Button>
          </div>
        </div>

        <DataTable
          tableId="sales-sales"
          columns={columns}
          data={sales.data}
          getRowId={(row) => String(row.id)}
          entityName="ventas"
          emptyMessage="No hay ventas para los filtros seleccionados."
          isLoading={isTableLoading}
          serverPagination={{
            meta: sales,
            pageSizeOptions: PAGE_SIZE_OPTIONS,
            onPageChange: (page) => applyFilters(page),
            onPageSizeChange: (perPage) => applyFilters(1, perPage),
          }}
        />
      </div>
    </>
  );
}

SalesIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Ventas', href: index() },
  ] satisfies BreadcrumbItem[],
};
