import { Head, router } from '@inertiajs/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Package,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/data-table';
import type { ServerPaginatedData } from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { deliver, index, startPreparation } from '@/routes/ecommerce/orders';
import { createWarehouseOrderColumns } from './columns';

type Order = App.Data.Ecommerce.WarehouseWebOrderListData;

const PAGE_SIZE_OPTIONS = [10, 15, 25, 50, 100] as const;

type Props = {
  orders: ServerPaginatedData<Order>;
  counts: {
    paid: number;
    in_preparation: number;
    delivered: number;
  };
  filters: {
    status: string;
    delivery_method: string;
    pickup_branch_id: number | null;
    date_from: string | null;
    date_to: string | null;
    search: string | null;
    per_page?: number;
  };
  branches: Array<{ id: number; name: string }>;
};

export default function WarehouseOrdersIndex({
  orders,
  counts,
  filters,
  branches = [],
}: Props) {
  const [search, setSearch] = useState(filters.search ?? '');
  const [status, setStatus] = useState(filters.status ?? 'todos');
  const [deliveryMethod, setDeliveryMethod] = useState(
    filters.delivery_method ?? 'todos',
  );
  const [pickupBranchId, setPickupBranchId] = useState<string>(
    filters.pickup_branch_id ? String(filters.pickup_branch_id) : 'all',
  );
  const [dateFrom, setDateFrom] = useState(filters.date_from ?? '');
  const [dateTo, setDateTo] = useState(filters.date_to ?? '');

  // Deliver confirmation modal state
  const [deliveringOrder, setDeliveringOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTableLoading, setIsTableLoading] = useState(false);

  const currentPerPage = filters.per_page ?? orders.per_page;

  const visitOrders = useCallback(
    (overrides?: { status?: string; page?: number; per_page?: number }) => {
      const targetStatus =
        overrides?.status !== undefined ? overrides.status : status;
      const resolvedPerPage = overrides?.per_page ?? currentPerPage;

      router.get(
        index.url({
          query: {
            search: search || undefined,
            status: targetStatus !== 'todos' ? targetStatus : undefined,
            delivery_method:
              deliveryMethod !== 'todos' ? deliveryMethod : undefined,
            pickup_branch_id:
              pickupBranchId !== 'all' ? pickupBranchId : undefined,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            per_page: resolvedPerPage !== 15 ? resolvedPerPage : undefined,
            page:
              overrides?.page && overrides.page > 1
                ? overrides.page
                : undefined,
          },
        }),
        {},
        {
          preserveState: true,
          preserveScroll: true,
          only: ['orders', 'counts', 'filters'],
          onStart: () => setIsTableLoading(true),
          onFinish: () => setIsTableLoading(false),
        },
      );
    },
    [
      search,
      status,
      deliveryMethod,
      pickupBranchId,
      dateFrom,
      dateTo,
      currentPerPage,
    ],
  );

  const applyFilters = (overrideStatus?: string) => {
    visitOrders({ status: overrideStatus, page: 1 });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      applyFilters();
    }
  };

  const handleStatusCardClick = (newStatus: string) => {
    const updated = status === newStatus ? 'todos' : newStatus;
    setStatus(updated);
    applyFilters(updated);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('todos');
    setDeliveryMethod('todos');
    setPickupBranchId('all');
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
        only: ['orders', 'counts', 'filters'],
        onStart: () => setIsTableLoading(true),
        onFinish: () => setIsTableLoading(false),
      },
    );
  };

  const handleStartPreparation = useCallback((order: Order) => {
    setIsSubmitting(true);
    router.post(
      startPreparation.url(order.id),
      {},
      {
        preserveScroll: true,
        onFinish: () => setIsSubmitting(false),
      },
    );
  }, []);

  const columns = useMemo(
    () =>
      createWarehouseOrderColumns({
        isSubmitting,
        onStartPreparation: handleStartPreparation,
        onRequestDeliver: setDeliveringOrder,
      }),
    [isSubmitting, handleStartPreparation],
  );

  const handleConfirmDeliver = () => {
    if (!deliveringOrder) {
      return;
    }

    setIsSubmitting(true);
    router.post(
      deliver.url(deliveringOrder.id),
      {},
      {
        preserveScroll: true,
        onError: (errors) =>
          toast.error(
            errors.sale ??
              errors.warehouse ??
              errors.status ??
              'No se pudo confirmar la salida del pedido.',
          ),
        onFinish: () => {
          setIsSubmitting(false);
          setDeliveringOrder(null);
        },
      },
    );
  };

  const hasActiveFilters =
    search !== '' ||
    status !== 'todos' ||
    deliveryMethod !== 'todos' ||
    pickupBranchId !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <>
      <Head title="Pedidos a preparar | Depósito" />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <Heading
            title="Pedidos a preparar"
            description="Bandeja de pedidos web para preparación física y despacho o entrega con baja de existencias."
          />
        </div>

        {/* Contadores por Estado (KPI Cards) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card
            onClick={() => handleStatusCardClick('pagado')}
            className={`cursor-pointer transition-all hover:border-warning-fg/25 hover:shadow-xs ${
              status === 'pagado'
                ? 'border-warning-fg/25 bg-warning-bg/10 ring-2 ring-warning-fg/25'
                : 'bg-card'
            }`}
          >
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Pagados por preparar
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                  {counts.paid}
                </p>
              </div>
              <div className="rounded-full bg-warning-bg p-2.5 text-warning-fg">
                <Clock className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => handleStatusCardClick('en_preparacion')}
            className={`cursor-pointer transition-all hover:border-info-fg/25 hover:shadow-xs ${
              status === 'en_preparacion'
                ? 'border-info-fg/25 bg-info-bg/10 ring-2 ring-info-fg/25'
                : 'bg-card'
            }`}
          >
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  En preparación
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                  {counts.in_preparation}
                </p>
              </div>
              <div className="rounded-full bg-info-bg p-2.5 text-info-fg">
                <Package className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card
            onClick={() => handleStatusCardClick('entregado')}
            className={`cursor-pointer transition-all hover:border-success-fg/25 hover:shadow-xs ${
              status === 'entregado'
                ? 'border-success-fg/25 bg-success-bg/10 ring-2 ring-success-fg/25'
                : 'bg-card'
            }`}
          >
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Entregados / Despachados
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                  {counts.delivered}
                </p>
              </div>
              <div className="rounded-full bg-success-bg p-2.5 text-success-fg">
                <CheckCircle2 className="size-5" />
              </div>
            </CardContent>
          </Card>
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
                    placeholder="N.º pedido o venta, cliente o dirección..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-2">
                <Label>Estado</Label>
                <Select
                  value={status}
                  onValueChange={(val) => {
                    setStatus(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos los activos</SelectItem>
                    <SelectItem value="pagado">Pagados por preparar</SelectItem>
                    <SelectItem value="en_preparacion">
                      En preparación
                    </SelectItem>
                    <SelectItem value="entregado">
                      Entregados / Despachados
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-2">
                <Label>Modalidad</Label>
                <Select
                  value={deliveryMethod}
                  onValueChange={(val) => {
                    setDeliveryMethod(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Modalidad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todas</SelectItem>
                    <SelectItem value="retiro">Retiro en sucursal</SelectItem>
                    <SelectItem value="envio">Envío a domicilio</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-2">
                <Label>Sucursal de retiro</Label>
                <Select
                  value={pickupBranchId}
                  onValueChange={(val) => {
                    setPickupBranchId(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Sucursal" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-1">
                <Label htmlFor="date_from">Desde</Label>
                <Input
                  id="date_from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-1 md:col-span-1 lg:col-span-1">
                <Label htmlFor="date_to">Hasta</Label>
                <Input
                  id="date_to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t pt-3">
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                  className="gap-1.5"
                >
                  <RotateCcw className="size-3.5" />
                  Limpiar filtros
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => applyFilters()}
                className="gap-1.5"
              >
                <Filter className="size-3.5" />
                Aplicar filtros
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tabla de Pedidos */}
        <DataTable
          tableId="ecommerce-warehouse-orders"
          columns={columns}
          data={orders.data}
          getRowId={(row) => String(row.id)}
          entityName="pedidos web"
          emptyMessage="No se encontraron pedidos web para los filtros seleccionados."
          isLoading={isTableLoading}
          serverPagination={{
            meta: orders,
            pageSizeOptions: PAGE_SIZE_OPTIONS,
            onPageChange: (page) => visitOrders({ page }),
            onPageSizeChange: (per_page) => visitOrders({ per_page, page: 1 }),
          }}
        />

        {/* Modal de confirmación de entrega / despacho */}
        <Dialog
          open={deliveringOrder !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeliveringOrder(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-foreground">
                <CheckCircle2 className="size-5 text-primary" />
                Confirmar{' '}
                {deliveringOrder?.delivery_method === 'envio'
                  ? 'despacho'
                  : 'entrega'}{' '}
                de pedido #{deliveringOrder?.formatted_number}
              </DialogTitle>
              <DialogDescription>
                Se registrará la salida definitiva de la mercadería del
                depósito.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm">
              <div className="rounded-md border border-warning-fg/25 bg-warning-bg p-3 text-warning-fg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-fg" />
                  <div className="text-xs">
                    <p className="font-semibold">Baja de stock automática:</p>
                    <p className="mt-0.5">
                      Al confirmar, se creará un movimiento inmutable de{' '}
                      <strong>Salida por Entrega de Pedido Web</strong> y se
                      descontará el stock de los artículos en el depósito
                      online.
                    </p>
                  </div>
                </div>
              </div>

              {deliveringOrder && (
                <div className="space-y-1 rounded-md bg-muted p-3 text-xs">
                  <p>
                    <span className="font-medium text-foreground">
                      Cliente:
                    </span>{' '}
                    {deliveringOrder.customer_name}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Modalidad:
                    </span>{' '}
                    {deliveringOrder.delivery_method_label}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Destino:
                    </span>{' '}
                    {deliveringOrder.destination}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Total artículos:
                    </span>{' '}
                    {deliveringOrder.items_count}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setDeliveringOrder(null)}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleConfirmDeliver}
                disabled={isSubmitting}
                className="bg-primary font-medium text-primary-foreground hover:bg-primary/90"
              >
                {isSubmitting
                  ? 'Confirmando...'
                  : deliveringOrder?.delivery_method === 'envio'
                    ? 'Confirmar despacho'
                    : 'Confirmar entrega'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
