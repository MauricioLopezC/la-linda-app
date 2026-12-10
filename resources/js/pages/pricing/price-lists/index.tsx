import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  store,
  toggleStatus,
  update,
} from '@/actions/App/Http/Controllers/Pricing/PriceListController';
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
import { Textarea } from '@/components/ui/textarea';
import { panel } from '@/routes';
import { index } from '@/routes/pricing/price-lists';
import type { BreadcrumbItem } from '@/types';
import { createPriceListColumns } from './columns';

type PriceList = App.Data.Pricing.PriceListData;
type Props = { priceLists: PriceList[] };
type PriceListFormData = {
  name: string;
  description: string;
  scope: string;
  channel: string;
  valid_from: string;
  valid_to: string;
  is_active: boolean;
};

const SCOPE_OPTIONS = [
  {
    value: 'canal',
    label: 'De canal',
    hint: 'Precio base de un canal de venta. Solo puede haber una vigente por canal a la vez.',
  },
  {
    value: 'particular',
    label: 'Particular',
    hint: 'Precio preferencial para los clientes que la tengan asignada. Puede convivir con las de canal.',
  },
];

const CHANNEL_OPTIONS = [
  { value: 'general', label: 'General' },
  { value: 'mostrador', label: 'Mostrador' },
  { value: 'online', label: 'Online' },
];

export default function PriceListsIndex({ priceLists = [] }: Props) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPriceList, setEditingPriceList] = useState<PriceList | null>(
    null,
  );

  const createForm = useForm<PriceListFormData>({
    name: '',
    description: '',
    scope: 'canal',
    channel: '',
    valid_from: '',
    valid_to: '',
    is_active: true,
  });
  const editForm = useForm<PriceListFormData>({
    name: '',
    description: '',
    scope: 'canal',
    channel: '',
    valid_from: '',
    valid_to: '',
    is_active: true,
  });

  const filteredPriceLists = useMemo(
    () =>
      priceLists.filter((priceList) =>
        priceList.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
      ),
    [priceLists, searchTerm],
  );

  const openCreate = () => {
    createForm.reset();
    createForm.clearErrors();
    setIsCreateOpen(true);
  };

  const openEdit = useCallback(
    (priceList: PriceList) => {
      editForm.setData({
        name: priceList.name,
        description: priceList.description ?? '',
        scope: priceList.scope,
        channel: priceList.channel ?? '',
        valid_from: priceList.valid_from,
        valid_to: priceList.valid_to ?? '',
        is_active: priceList.is_active,
      });
      editForm.clearErrors();
      setEditingPriceList(priceList);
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
        toast.success('Lista de precios creada correctamente');
      },
      onError: () => toast.error('Revisá los datos de la lista de precios'),
    });
  };

  const submitEdit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!editingPriceList) {
      return;
    }

    editForm.put(update.url({ price_list: editingPriceList.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setEditingPriceList(null);
        toast.success('Lista de precios actualizada correctamente');
      },
      onError: (errors) =>
        toast.error(
          errors.price_list ?? 'Revisá los datos de la lista de precios',
        ),
    });
  };

  const toggle = useCallback((priceList: PriceList) => {
    router.patch(
      toggleStatus.url({ price_list: priceList.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () =>
          toast.success(`Estado de "${priceList.name}" actualizado`),
        onError: (errors) =>
          toast.error(errors.price_list ?? 'No se pudo actualizar la lista'),
      },
    );
  }, []);

  const columns = useMemo(
    () =>
      createPriceListColumns({
        onEdit: openEdit,
        onToggleStatus: toggle,
      }),
    [openEdit, toggle],
  );

  const formFields = (form: typeof createForm, prefix: 'create' | 'edit') => (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-price-list-name`}>Nombre *</Label>
        <Input
          id={`${prefix}-price-list-name`}
          value={form.data.name}
          onChange={(event) => form.setData('name', event.target.value)}
          required
        />
        <InputError message={form.errors.name} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-price-list-scope`}>Tipo de lista *</Label>
        <Select
          value={form.data.scope}
          onValueChange={(value) => {
            form.setData('scope', value);

            if (value !== 'canal') {
              form.setData('channel', '');
            }
          }}
        >
          <SelectTrigger id={`${prefix}-price-list-scope`}>
            <SelectValue placeholder="Seleccioná el tipo" />
          </SelectTrigger>
          <SelectContent>
            {SCOPE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {SCOPE_OPTIONS.find((option) => option.value === form.data.scope)
            ?.hint ?? ''}
        </p>
        <InputError message={form.errors.scope} />
      </div>
      {form.data.scope === 'canal' && (
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-price-list-channel`}>Canal *</Label>
          <Select
            value={form.data.channel}
            onValueChange={(value) => form.setData('channel', value)}
          >
            <SelectTrigger id={`${prefix}-price-list-channel`}>
              <SelectValue placeholder="Seleccioná el canal" />
            </SelectTrigger>
            <SelectContent>
              {CHANNEL_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <InputError message={form.errors.channel} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-price-list-valid-from`}>
            Vigencia desde *
          </Label>
          <Input
            id={`${prefix}-price-list-valid-from`}
            type="date"
            value={form.data.valid_from}
            onChange={(event) => form.setData('valid_from', event.target.value)}
            required
          />
          <InputError message={form.errors.valid_from} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-price-list-valid-to`}>
            Vigencia hasta
          </Label>
          <Input
            id={`${prefix}-price-list-valid-to`}
            type="date"
            value={form.data.valid_to}
            onChange={(event) => form.setData('valid_to', event.target.value)}
          />
          <InputError message={form.errors.valid_to} />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-price-list-description`}>Descripción</Label>
        <Textarea
          id={`${prefix}-price-list-description`}
          value={form.data.description}
          onChange={(event) => form.setData('description', event.target.value)}
        />
        <InputError message={form.errors.description} />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id={`${prefix}-price-list-active`}
          checked={form.data.is_active}
          onCheckedChange={(checked) =>
            form.setData('is_active', checked === true)
          }
        />
        <Label htmlFor={`${prefix}-price-list-active`}>Lista activa</Label>
      </div>
      <InputError message={form.errors.is_active} />
    </div>
  );

  return (
    <>
      <Head title="Listas de Precios" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Listas de Precios"
          description="Administrá las listas de precios por canal y su vigencia."
        />
        <DataTable
          tableId="pricing-price-lists"
          columns={columns}
          data={filteredPriceLists}
          getRowId={(row) => String(row.id)}
          entityName="listas de precios"
          emptyMessage="No se encontraron listas de precios registradas."
          toolbar={
            <div className="relative max-w-sm min-w-[220px] flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar lista..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="pl-9"
              />
            </div>
          }
          toolbarActions={
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              Nueva lista
            </Button>
          }
        />
      </div>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitCreate}>
            <DialogHeader>
              <DialogTitle>Nueva lista de precios</DialogTitle>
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
                Crear lista
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={editingPriceList !== null}
        onOpenChange={(open) => !open && setEditingPriceList(null)}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitEdit}>
            <DialogHeader>
              <DialogTitle>Editar lista de precios</DialogTitle>
            </DialogHeader>
            {formFields(editForm, 'edit')}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPriceList(null)}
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

PriceListsIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Listas de Precios', href: index() },
  ] satisfies BreadcrumbItem[],
};
