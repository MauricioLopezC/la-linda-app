import { Head, Link, router } from '@inertiajs/react';
import { Filter, Plus, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import type { ServerPaginatedData } from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { create, index } from '@/routes/purchasing/orders';
import type { BreadcrumbItem } from '@/types';
import { createPurchaseOrderColumns } from './columns';

type Order = App.Data.Purchasing.PurchaseOrderListData;
type SupplierOption = App.Data.Purchasing.SupplierOptionData;
type WarehouseOption = App.Data.Purchasing.PurchaseOrderWarehouseOptionData;
type StatusOption = { value: string; label: string };

const PAGE_SIZE_OPTIONS = [10, 15, 25, 50, 100] as const;

type Props = {
  orders: ServerPaginatedData<Order>;
  suppliers: SupplierOption[];
  warehouses: WarehouseOption[];
  statuses: StatusOption[];
  filters: {
    search: string;
    supplier_id: string;
    warehouse_id: string;
    status: string;
    date_from: string;
    date_to: string;
    per_page?: number;
  };
};

export default function PurchaseOrdersIndex({
  orders,
  suppliers = [],
  warehouses = [],
  statuses = [],
  filters,
}: Props) {
  const [search, setSearch] = useState(filters.search ?? '');
  const [supplierId, setSupplierId] = useState(filters.supplier_id ?? 'all');
  const [warehouseId, setWarehouseId] = useState(filters.warehouse_id ?? 'all');
  const [status, setStatus] = useState(filters.status ?? 'all');
  const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
  const [dateTo, setDateTo] = useState(filters.date_to ?? '');
  const [isTableLoading, setIsTableLoading] = useState(false);

  const columns = useMemo(() => createPurchaseOrderColumns(), []);
  const currentPerPage = filters.per_page ?? orders.per_page;

  const visitOrders = (page?: number, perPage?: number) => {
    const resolvedPerPage = perPage ?? currentPerPage;

    router.get(
      index.url({
        query: {
          search: search || undefined,
          supplier_id: supplierId !== 'all' ? supplierId : undefined,
          warehouse_id: warehouseId !== 'all' ? warehouseId : undefined,
          status: status !== 'all' ? status : undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          per_page: resolvedPerPage !== 15 ? resolvedPerPage : undefined,
          page: page && page > 1 ? page : undefined,
        },
      }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['orders', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  const applyFilters = () => visitOrders(1);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      applyFilters();
    }
  };

  const resetFilters = () => {
    setSearch('');
    setSupplierId('all');
    setWarehouseId('all');
    setStatus('all');
    setDateFrom('');
    setDateTo('');
    router.get(
      index.url({
        query: currentPerPage !== 15 ? { per_page: currentPerPage } : {},
      }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['orders', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  const hasActiveFilters =
    search !== '' ||
    supplierId !== 'all' ||
    warehouseId !== 'all' ||
    status !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <>
      <Head title="Órdenes de compra" />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <Heading
            title="Órdenes de compra"
            description="Gestión, emisión y seguimiento de solicitudes de compra a proveedores."
          />
          <Button asChild className="gap-2 self-start sm:self-auto">
            <Link href={create.url()}>
              <Plus className="size-4" />
              Nueva orden de compra
            </Link>
          </Button>
        </div>

        {/* Filtros */}
        <Card className="border bg-card shadow-xs">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12">
              <div className="min-w-0 space-y-1.5 sm:col-span-2 md:col-span-3 lg:col-span-4">
                <Label htmlFor="search">Buscar</Label>
                <div className="relative">
                  <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                  <Input
                    id="search"
                    placeholder="Nro. orden o proveedor..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-3">
                <Label htmlFor="supplier">Proveedor</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger id="supplier" className="w-full min-w-0">
                    <SelectValue placeholder="Todos los proveedores" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los proveedores</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.business_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-3">
                <Label htmlFor="warehouse">Depósito</Label>
                <Select value={warehouseId} onValueChange={setWarehouseId}>
                  <SelectTrigger id="warehouse" className="w-full min-w-0">
                    <SelectValue placeholder="Todos los depósitos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los depósitos</SelectItem>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={String(w.id)}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-2">
                <Label htmlFor="status">Estado</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger id="status" className="w-full min-w-0">
                    <SelectValue placeholder="Todos los estados" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los estados</SelectItem>
                    {statuses.map((st) => (
                      <SelectItem key={st.value} value={st.value}>
                        {st.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-3">
                <Label htmlFor="date_from">Emisión desde</Label>
                <Input
                  id="date_from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>

              <div className="min-w-0 space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-3">
                <Label htmlFor="date_to">Emisión hasta</Label>
                <Input
                  id="date_to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>

              <div className="flex items-end gap-2 sm:col-span-2 md:col-span-1 lg:col-span-6 lg:justify-end">
                <Button onClick={applyFilters} className="gap-2 sm:w-auto">
                  <Filter className="size-4" />
                  Filtrar
                </Button>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    onClick={resetFilters}
                    title="Limpiar filtros"
                    className="px-2.5"
                  >
                    <RotateCcw className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabla */}
        <DataTable
          tableId="purchasing-orders"
          columns={columns}
          data={orders.data}
          getRowId={(row) => String(row.id)}
          entityName="órdenes de compra"
          emptyMessage="No se encontraron órdenes de compra registradas."
          isLoading={isTableLoading}
          serverPagination={{
            meta: orders,
            pageSizeOptions: PAGE_SIZE_OPTIONS,
            onPageChange: (page) => visitOrders(page),
            onPageSizeChange: (perPage) => visitOrders(1, perPage),
          }}
        />
      </div>
    </>
  );
}

PurchaseOrdersIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Compras', href: '#' },
    { title: 'Órdenes de compra', href: index() },
  ] satisfies BreadcrumbItem[],
};
