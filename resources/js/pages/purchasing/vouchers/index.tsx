import { Head, Link, router } from '@inertiajs/react';
import { Filter, Plus, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import type { ServerPaginatedData } from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { create, index } from '@/routes/purchasing/vouchers';
import type { BreadcrumbItem } from '@/types';
import { createSupplierVoucherColumns } from './columns';

type Voucher = App.Data.Purchasing.SupplierVoucherListData;
type Supplier = App.Data.Purchasing.SupplierOptionData;
type Option = App.Data.Purchasing.SupplierVoucherOptionData;

type Props = {
  vouchers: ServerPaginatedData<Voucher>;
  suppliers: Supplier[];
  voucherTypes: Option[];
  statuses: Option[];
  filters: {
    search: string;
    supplier_id: string;
    type: string;
    status: string;
    date_from: string;
    date_to: string;
    only_overdue: boolean;
    per_page?: number;
  };
};

export default function SupplierVouchersIndex({
  vouchers,
  suppliers,
  voucherTypes,
  statuses,
  filters,
}: Props) {
  const [search, setSearch] = useState(filters.search);
  const [supplierId, setSupplierId] = useState(filters.supplier_id || 'all');
  const [type, setType] = useState(filters.type || 'all');
  const [status, setStatus] = useState(filters.status || 'all');
  const [dateFrom, setDateFrom] = useState(filters.date_from);
  const [dateTo, setDateTo] = useState(filters.date_to);
  const [onlyOverdue, setOnlyOverdue] = useState(filters.only_overdue);
  const [isTableLoading, setIsTableLoading] = useState(false);

  const columns = useMemo(() => createSupplierVoucherColumns(), []);
  const currentPerPage = filters.per_page ?? vouchers.per_page;

  const query = (page?: number, perPage?: number) => {
    const resolvedPerPage = perPage ?? currentPerPage;

    return {
      page: page && page > 1 ? page : undefined,
      per_page: resolvedPerPage !== 25 ? resolvedPerPage : undefined,
      search: search || undefined,
      supplier_id: supplierId === 'all' ? undefined : supplierId,
      type: type === 'all' ? undefined : type,
      status: status === 'all' ? undefined : status,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      only_overdue: onlyOverdue ? 1 : undefined,
    };
  };

  const visitVouchers = (page?: number, perPage?: number) =>
    router.get(
      index.url({ query: query(page, perPage) }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['vouchers', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );

  const applyFilters = () => visitVouchers(1);

  const resetFilters = () => {
    setSearch('');
    setSupplierId('all');
    setType('all');
    setStatus('all');
    setDateFrom('');
    setDateTo('');
    setOnlyOverdue(false);
    router.get(
      index.url({
        query: currentPerPage !== 25 ? { per_page: currentPerPage } : {},
      }),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['vouchers', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  return (
    <>
      <Head title="Comprobantes de proveedores" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <Heading
            title="Comprobantes de proveedores"
            description="Consultá facturas y notas, su vencimiento y el saldo con cada proveedor."
          />
          <Button asChild>
            <Link href={create()}>
              <Plus className="size-4" />
              Nuevo comprobante
            </Link>
          </Button>
        </div>

        <Card>
          <CardContent className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-12">
            <div className="space-y-1.5 md:col-span-2 xl:col-span-4">
              <Label htmlFor="search">Buscar</Label>
              <div className="relative">
                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  id="search"
                  className="pl-8"
                  placeholder="Proveedor o 0001-00000001"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && applyFilters()}
                />
              </div>
            </div>
            <FilterSelect
              label="Proveedor"
              value={supplierId}
              onChange={setSupplierId}
              options={suppliers.map((supplier) => ({
                value: String(supplier.id),
                label: supplier.business_name,
              }))}
            />
            <FilterSelect
              label="Tipo"
              value={type}
              onChange={setType}
              options={voucherTypes}
            />
            <FilterSelect
              label="Estado"
              value={status}
              onChange={setStatus}
              options={statuses}
            />
            <div className="space-y-1.5 xl:col-span-2">
              <Label htmlFor="date_from">Emisión desde</Label>
              <Input
                id="date_from"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </div>
            <div className="space-y-1.5 xl:col-span-2">
              <Label htmlFor="date_to">Emisión hasta</Label>
              <Input
                id="date_to"
                type="date"
                min={dateFrom}
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </div>
            <div className="flex items-end gap-2 md:col-span-2 xl:col-span-12 xl:justify-end">
              <label className="mr-auto flex items-center gap-2 text-sm">
                <Checkbox
                  checked={onlyOverdue}
                  onCheckedChange={(checked) =>
                    setOnlyOverdue(checked === true)
                  }
                />
                Solo vencidos
              </label>
              <Button onClick={applyFilters}>
                <Filter className="size-4" />
                Filtrar
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={resetFilters}
                aria-label="Limpiar filtros"
              >
                <RotateCcw className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <DataTable
          tableId="purchasing-vouchers"
          columns={columns}
          data={vouchers.data}
          getRowId={(row) => String(row.id)}
          entityName="comprobantes"
          emptyMessage="No hay comprobantes para la búsqueda."
          isLoading={isTableLoading}
          serverPagination={{
            meta: vouchers,
            onPageChange: (page) => visitVouchers(page),
            onPageSizeChange: (perPage) => visitVouchers(1, perPage),
          }}
        />
      </div>
    </>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="space-y-1.5 xl:col-span-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

SupplierVouchersIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Comprobantes de proveedores', href: index() },
  ] satisfies BreadcrumbItem[],
};
