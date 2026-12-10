import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  store,
  toggleStatus,
  update,
} from '@/actions/App/Http/Controllers/Sales/PaymentMethodController';
import { DataTable } from '@/components/data-table';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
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
import { panel } from '@/routes';
import { index } from '@/routes/sales/payment-methods';
import type { BreadcrumbItem } from '@/types';
import { createPaymentMethodColumns } from './columns';

type PaymentMethod = App.Data.Sales.PaymentMethodData;
type KindOption = { value: string; label: string };
type Props = {
  paymentMethods: PaymentMethod[];
  kinds: KindOption[];
};
type PaymentMethodFormData = {
  name: string;
  kind: string;
  is_enabled_online: boolean;
  is_active: boolean;
};

export default function PaymentMethodsIndex({
  paymentMethods = [],
  kinds = [],
}: Props) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPaymentMethod, setEditingPaymentMethod] =
    useState<PaymentMethod | null>(null);

  const createForm = useForm<PaymentMethodFormData>({
    name: '',
    kind: kinds[0]?.value ?? 'efectivo',
    is_enabled_online: false,
    is_active: true,
  });
  const editForm = useForm<PaymentMethodFormData>({
    name: '',
    kind: 'efectivo',
    is_enabled_online: false,
    is_active: true,
  });

  const filteredPaymentMethods = useMemo(
    () =>
      paymentMethods.filter((paymentMethod) =>
        paymentMethod.name
          .toLowerCase()
          .includes(searchTerm.trim().toLowerCase()),
      ),
    [paymentMethods, searchTerm],
  );

  const openCreate = () => {
    createForm.reset();
    createForm.clearErrors();
    setIsCreateOpen(true);
  };

  const openEdit = useCallback(
    (paymentMethod: PaymentMethod) => {
      editForm.setData({
        name: paymentMethod.name,
        kind: paymentMethod.kind,
        is_enabled_online: paymentMethod.is_enabled_online,
        is_active: paymentMethod.is_active,
      });
      editForm.clearErrors();
      setEditingPaymentMethod(paymentMethod);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const submitCreate = (event: React.FormEvent) => {
    event.preventDefault();
    createForm.post(store.url(), {
      preserveScroll: true,
      onSuccess: () => {
        setIsCreateOpen(false);
        toast.success('Medio de pago creado correctamente');
      },
      onError: () => toast.error('Revisá los datos del medio de pago'),
    });
  };

  const submitEdit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!editingPaymentMethod) {
      return;
    }

    editForm.put(update.url({ payment_method: editingPaymentMethod.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setEditingPaymentMethod(null);
        toast.success('Medio de pago actualizado correctamente');
      },
      onError: () => toast.error('Revisá los datos del medio de pago'),
    });
  };

  const toggle = useCallback((paymentMethod: PaymentMethod) => {
    router.patch(
      toggleStatus.url({ payment_method: paymentMethod.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () =>
          toast.success(`Estado de "${paymentMethod.name}" actualizado`),
        onError: (errors) =>
          toast.error(
            errors.payment_method ?? 'No se pudo actualizar el medio de pago',
          ),
      },
    );
  }, []);

  const columns = useMemo(
    () =>
      createPaymentMethodColumns({
        onEdit: openEdit,
        onToggleStatus: toggle,
      }),
    [openEdit, toggle],
  );

  const formFields = (form: typeof createForm, prefix: 'create' | 'edit') => (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-payment-method-name`}>Nombre *</Label>
        <Input
          id={`${prefix}-payment-method-name`}
          value={form.data.name}
          onChange={(event) => form.setData('name', event.target.value)}
          required
        />
        <InputError message={form.errors.name} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-payment-method-kind`}>Clase *</Label>
        <Select
          value={form.data.kind}
          onValueChange={(value) => form.setData('kind', value)}
        >
          <SelectTrigger id={`${prefix}-payment-method-kind`}>
            <SelectValue placeholder="Seleccioná una clase" />
          </SelectTrigger>
          <SelectContent>
            {kinds.map((k) => (
              <SelectItem key={k.value} value={k.value}>
                {k.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <InputError message={form.errors.kind} />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id={`${prefix}-payment-method-online`}
          checked={form.data.is_enabled_online}
          onCheckedChange={(checked) =>
            form.setData('is_enabled_online', checked === true)
          }
        />
        <Label htmlFor={`${prefix}-payment-method-online`}>
          Habilitado en canal online
        </Label>
      </div>
      <InputError message={form.errors.is_enabled_online} />
      <div className="flex items-center gap-2">
        <Checkbox
          id={`${prefix}-payment-method-active`}
          checked={form.data.is_active}
          onCheckedChange={(checked) =>
            form.setData('is_active', checked === true)
          }
        />
        <Label htmlFor={`${prefix}-payment-method-active`}>
          Medio de pago activo
        </Label>
      </div>
      <InputError message={form.errors.is_active} />
    </div>
  );

  return (
    <>
      <Head title="Medios de Pago" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Medios de Pago"
          description="Administrá los medios de pago disponibles para las operaciones."
        />
        <DataTable
          tableId="sales-payment-methods"
          columns={columns}
          data={filteredPaymentMethods}
          getRowId={(row) => String(row.id)}
          entityName="medios de pago"
          emptyMessage="No se encontraron medios de pago registrados."
          toolbar={
            <div className="relative max-w-sm min-w-[220px] flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar medio de pago..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="pl-9"
              />
            </div>
          }
          toolbarActions={
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              Nuevo medio de pago
            </Button>
          }
        />
      </div>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitCreate}>
            <DialogHeader>
              <DialogTitle>Nuevo medio de pago</DialogTitle>
            </DialogHeader>
            {formFields(createForm, 'create')}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={createForm.processing}>
                Crear medio de pago
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={editingPaymentMethod !== null}
        onOpenChange={(open) => !open && setEditingPaymentMethod(null)}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitEdit}>
            <DialogHeader>
              <DialogTitle>Editar medio de pago</DialogTitle>
            </DialogHeader>
            {formFields(editForm, 'edit')}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPaymentMethod(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={editForm.processing}>
                Guardar cambios
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

PaymentMethodsIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Medios de Pago', href: index() },
  ] satisfies BreadcrumbItem[],
};
