import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Search, X } from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import {
  destroy,
  store,
  toggleStatus,
  update,
} from '@/actions/App/Http/Controllers/Customers/CustomerController';
import { DataTable } from '@/components/data-table';
import type {
  ServerPaginatedData,
  ServerSortState,
} from '@/components/data-table';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { panel } from '@/routes';
import { index } from '@/routes/customers';
import type { BreadcrumbItem } from '@/types';
import { createCustomerColumns } from './columns';

type Customer = App.Data.Customers.CustomerData;
type PriceList = App.Data.Pricing.PriceListData;

type Option = {
  value: string;
  label: string;
};

type CustomerFilters = {
  search: string;
  tax_condition: string;
  person_type: string;
  status: string;
  sort: string;
  direction: 'asc' | 'desc';
  per_page: number;
};

type Props = {
  customers: ServerPaginatedData<Customer>;
  taxConditions: Option[];
  personTypes: Option[];
  idTypes: Option[];
  availablePriceLists: PriceList[];
  filters: CustomerFilters;
};

type CustomerFormData = {
  person_type: string;
  name: string;
  id_type: string;
  id_number: string;
  tax_condition: string;
  price_list_id: string;
  address: string;
  phone: string;
  email: string;
  is_active: boolean;
};

export default function CustomersIndex({
  customers,
  taxConditions = [],
  personTypes = [],
  idTypes = [],
  availablePriceLists = [],
  filters,
}: Props) {
  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [selectedTaxCondition, setSelectedTaxCondition] = useState(
    filters.tax_condition ?? 'all',
  );
  const [selectedPersonType, setSelectedPersonType] = useState(
    filters.person_type ?? 'all',
  );
  const [selectedStatus, setSelectedStatus] = useState(filters.status ?? 'all');
  const [isTableLoading, setIsTableLoading] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(
    null,
  );
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createForm = useForm<CustomerFormData>({
    person_type: 'fisica',
    name: '',
    id_type: 'sin_identificar',
    id_number: '',
    tax_condition: 'consumidor_final',
    price_list_id: '',
    address: '',
    phone: '',
    email: '',
    is_active: true,
  });

  const editForm = useForm<CustomerFormData>({
    person_type: 'fisica',
    name: '',
    id_type: 'cuit',
    id_number: '',
    tax_condition: 'responsable_inscripto',
    price_list_id: '',
    address: '',
    phone: '',
    email: '',
    is_active: true,
  });

  const navigateTable = useCallback(
    (overrides: {
      search?: string;
      tax_condition?: string;
      person_type?: string;
      status?: string;
      sort?: string;
      direction?: 'asc' | 'desc';
      page?: number;
      per_page?: number;
    }) => {
      const nextSearch = overrides.search ?? searchTerm;
      const nextTaxCondition = overrides.tax_condition ?? selectedTaxCondition;
      const nextPersonType = overrides.person_type ?? selectedPersonType;
      const nextStatus = overrides.status ?? selectedStatus;
      const nextSort = overrides.sort ?? filters.sort;
      const nextDirection = overrides.direction ?? filters.direction;
      const nextPerPage = overrides.per_page ?? filters.per_page;
      const nextPage = overrides.page;

      const query: Record<string, string | number | undefined> = {
        search: nextSearch.trim() || undefined,
        tax_condition:
          nextTaxCondition !== 'all' ? nextTaxCondition : undefined,
        person_type: nextPersonType !== 'all' ? nextPersonType : undefined,
        status: nextStatus !== 'all' ? nextStatus : undefined,
        sort: nextSort !== 'name' ? nextSort : undefined,
        direction: nextDirection !== 'asc' ? nextDirection : undefined,
        per_page: nextPerPage !== 10 ? nextPerPage : undefined,
        page: nextPage && nextPage > 1 ? nextPage : undefined,
      };

      router.get(
        index.url({ query }),
        {},
        {
          preserveState: true,
          preserveScroll: true,
          replace: true,
          only: ['customers', 'filters'],
          onStart: () => setIsTableLoading(true),
          onFinish: () => setIsTableLoading(false),
        },
      );
    },
    [
      searchTerm,
      selectedTaxCondition,
      selectedPersonType,
      selectedStatus,
      filters.sort,
      filters.direction,
      filters.per_page,
    ],
  );

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      navigateTable({ search: value, page: 1 });
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const handleTaxConditionFilterChange = (val: string) => {
    setSelectedTaxCondition(val);
    navigateTable({ tax_condition: val, page: 1 });
  };

  const handlePersonTypeFilterChange = (val: string) => {
    setSelectedPersonType(val);
    navigateTable({ person_type: val, page: 1 });
  };

  const handleStatusFilterChange = (val: string) => {
    setSelectedStatus(val);
    navigateTable({ status: val, page: 1 });
  };

  const handleResetFilters = () => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    setSearchTerm('');
    setSelectedTaxCondition('all');
    setSelectedPersonType('all');
    setSelectedStatus('all');
    navigateTable({
      search: '',
      tax_condition: 'all',
      person_type: 'all',
      status: 'all',
      page: 1,
    });
  };

  const handleServerSortChange = useCallback(
    (next: ServerSortState) => {
      navigateTable({
        sort: next.column,
        direction: next.direction,
        page: 1,
      });
    },
    [navigateTable],
  );

  const handleOpenCreate = () => {
    createForm.reset();
    createForm.setData({
      person_type: 'fisica',
      name: '',
      id_type: 'sin_identificar',
      id_number: '',
      tax_condition: 'consumidor_final',
      price_list_id: '',
      address: '',
      phone: '',
      email: '',
      is_active: true,
    });
    createForm.clearErrors();
    setIsCreateOpen(true);
  };

  // Helper para reactividad en formulario de alta
  const handleCreateTaxConditionChange = (val: string) => {
    let nextIdType = createForm.data.id_type;

    if (val !== 'consumidor_final') {
      nextIdType = 'cuit';
    } else if (createForm.data.person_type === 'juridica') {
      nextIdType = 'cuit';
    } else if (nextIdType === 'cuit') {
      nextIdType = 'sin_identificar';
    }

    createForm.setData((prev) => ({
      ...prev,
      tax_condition: val,
      id_type: nextIdType,
      id_number: nextIdType === 'sin_identificar' ? '' : prev.id_number,
    }));
  };

  const handleCreatePersonTypeChange = (val: string) => {
    let nextIdType = createForm.data.id_type;

    if (val === 'juridica') {
      nextIdType = 'cuit';
    } else if (createForm.data.tax_condition === 'consumidor_final') {
      nextIdType = 'sin_identificar';
    }

    createForm.setData((prev) => ({
      ...prev,
      person_type: val,
      id_type: nextIdType,
      id_number: nextIdType === 'sin_identificar' ? '' : prev.id_number,
    }));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createForm.post(store.url(), {
      preserveScroll: true,
      onSuccess: () => {
        setIsCreateOpen(false);
        createForm.reset();
        toast.success('Cliente registrado correctamente');
      },
      onError: () => {
        toast.error('Revisá los errores en el formulario');
      },
    });
  };

  const handleOpenEdit = useCallback(
    (customer: Customer) => {
      if (customer.is_default) {
        toast.warning(
          'El cliente por defecto Consumidor Final no puede ser modificado.',
        );

        return;
      }

      setEditingCustomer(customer);
      editForm.setData({
        person_type: customer.person_type,
        name: customer.name,
        id_type: customer.id_type,
        id_number: customer.id_number_raw ?? '',
        tax_condition: customer.tax_condition,
        price_list_id: customer.price_list_id
          ? String(customer.price_list_id)
          : '',
        address: customer.address ?? '',
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        is_active: customer.is_active,
      });
      editForm.clearErrors();
    },
    [editForm],
  );

  const handleEditTaxConditionChange = (val: string) => {
    let nextIdType = editForm.data.id_type;

    if (val !== 'consumidor_final') {
      nextIdType = 'cuit';
    } else if (editForm.data.person_type === 'juridica') {
      nextIdType = 'cuit';
    } else if (nextIdType === 'cuit') {
      nextIdType = 'sin_identificar';
    }

    editForm.setData((prev) => ({
      ...prev,
      tax_condition: val,
      id_type: nextIdType,
      id_number: nextIdType === 'sin_identificar' ? '' : prev.id_number,
    }));
  };

  const handleEditPersonTypeChange = (val: string) => {
    let nextIdType = editForm.data.id_type;

    if (val === 'juridica') {
      nextIdType = 'cuit';
    } else if (editForm.data.tax_condition === 'consumidor_final') {
      nextIdType = 'sin_identificar';
    }

    editForm.setData((prev) => ({
      ...prev,
      person_type: val,
      id_type: nextIdType,
      id_number: nextIdType === 'sin_identificar' ? '' : prev.id_number,
    }));
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingCustomer) {
      return;
    }

    editForm.put(update.url({ customer: editingCustomer.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setEditingCustomer(null);
        toast.success('Cliente actualizado correctamente');
      },
      onError: () => {
        toast.error('Revisá los errores en el formulario');
      },
    });
  };

  const handleToggleStatus = useCallback((customer: Customer) => {
    if (customer.is_default) {
      toast.warning(
        'El cliente por defecto Consumidor Final no puede ser desactivado.',
      );

      return;
    }

    router.patch(
      toggleStatus.url({ customer: customer.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () => {
          toast.success(
            `Cliente ${customer.is_active ? 'desactivado' : 'activado'} correctamente`,
          );
        },
        onError: (errors) => {
          toast.error(
            errors.customer ?? 'No se pudo cambiar el estado del cliente',
          );
        },
      },
    );
  }, []);

  const handleDeleteConfirm = () => {
    if (!deletingCustomer) {
      return;
    }

    if (deletingCustomer.is_default) {
      toast.warning(
        'El cliente por defecto Consumidor Final no puede ser eliminado.',
      );
      setDeletingCustomer(null);

      return;
    }

    router.delete(destroy.url({ customer: deletingCustomer.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setDeletingCustomer(null);
        toast.success('Cliente eliminado correctamente');
      },
      onError: (errors) => {
        toast.error(
          errors.customer ??
            'No se pudo eliminar el cliente. Si posee operaciones, realizá la baja lógica desactivándolo.',
        );
      },
    });
  };

  const columns = useMemo(
    () =>
      createCustomerColumns({
        onEdit: handleOpenEdit,
        onToggleStatus: handleToggleStatus,
        onDelete: setDeletingCustomer,
      }),
    [handleOpenEdit, handleToggleStatus],
  );

  const hasActiveFilters =
    searchTerm !== '' ||
    selectedTaxCondition !== 'all' ||
    selectedPersonType !== 'all' ||
    selectedStatus !== 'all';

  return (
    <>
      <Head title="Clientes" />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Clientes"
          description="Padrón centralizado de clientes, condiciones fiscales AFIP y datos de contacto para facturación."
        />

        <DataTable
          tableId="customers"
          columns={columns}
          data={customers.data}
          getRowId={(customer) => String(customer.id)}
          getRowClassName={(customer) =>
            customer.is_default ? 'bg-muted/30 font-medium' : undefined
          }
          entityName="clientes"
          emptyMessage="No se encontraron clientes registrados con los filtros aplicados."
          isLoading={isTableLoading}
          serverSorting={{
            state: {
              column: filters.sort,
              direction: filters.direction,
            },
            onChange: handleServerSortChange,
          }}
          serverPagination={{
            meta: customers,
            onPageChange: (page) => navigateTable({ page }),
            onPageSizeChange: (perPage) =>
              navigateTable({ per_page: perPage, page: 1 }),
          }}
          toolbar={
            <>
              <div className="relative w-full max-w-sm min-w-[220px] flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre, CUIT/DNI, email..."
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pr-8 pl-9"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <Select
                value={selectedTaxCondition}
                onValueChange={handleTaxConditionFilterChange}
              >
                <SelectTrigger className="w-full sm:w-[210px]">
                  <SelectValue placeholder="Condición fiscal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las condiciones</SelectItem>
                  {taxConditions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedPersonType}
                onValueChange={handlePersonTypeFilterChange}
              >
                <SelectTrigger className="w-full sm:w-[170px]">
                  <SelectValue placeholder="Tipo de persona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los tipos</SelectItem>
                  {personTypes.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedStatus}
                onValueChange={handleStatusFilterChange}
              >
                <SelectTrigger className="w-full sm:w-[140px]">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="active">Activos</SelectItem>
                  <SelectItem value="inactive">Inactivos</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  onClick={handleResetFilters}
                  className="text-sm text-muted-foreground"
                >
                  Limpiar filtros
                </Button>
              )}
            </>
          }
          toolbarActions={
            <Button onClick={handleOpenCreate} className="shrink-0">
              <Plus className="mr-1.5 size-4" />
              Nuevo Cliente
            </Button>
          }
        />
      </div>

      {/* Modal Alta de Cliente */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuevo Cliente</DialogTitle>
            <DialogDescription>
              Completá los datos del cliente. Los Responsables Inscriptos
              requieren CUIT obligatorio.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Tipo de Persona */}
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="create-person-type"
                  className="flex h-5 items-center"
                >
                  Tipo de Persona *
                </Label>
                <Select
                  value={createForm.data.person_type}
                  onValueChange={handleCreatePersonTypeChange}
                >
                  <SelectTrigger id="create-person-type">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {personTypes.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InputError message={createForm.errors.person_type} />
              </div>

              {/* Condición Fiscal */}
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="create-tax-condition"
                  className="flex h-5 items-center"
                >
                  Condición Fiscal *
                </Label>
                <Select
                  value={createForm.data.tax_condition}
                  onValueChange={handleCreateTaxConditionChange}
                >
                  <SelectTrigger id="create-tax-condition">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {taxConditions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InputError message={createForm.errors.tax_condition} />
              </div>
            </div>

            {/* Razón Social / Nombre */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-name" className="flex h-5 items-center">
                {createForm.data.person_type === 'juridica'
                  ? 'Razón Social *'
                  : 'Nombre y Apellido *'}
              </Label>
              <Input
                id="create-name"
                placeholder={
                  createForm.data.person_type === 'juridica'
                    ? 'ej. Distribuidora del Norte S.A.'
                    : 'ej. Gómez Martín Eduardo'
                }
                value={createForm.data.name}
                onChange={(e) => createForm.setData('name', e.target.value)}
              />
              <InputError message={createForm.errors.name} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Tipo de Documento */}
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="create-id-type"
                  className="flex h-5 items-center"
                >
                  Tipo de Documento *
                </Label>
                <Select
                  value={createForm.data.id_type}
                  disabled={
                    createForm.data.person_type === 'juridica' ||
                    createForm.data.tax_condition !== 'consumidor_final'
                  }
                  onValueChange={(val) => {
                    createForm.setData((prev) => ({
                      ...prev,
                      id_type: val,
                      id_number:
                        val === 'sin_identificar' ? '' : prev.id_number,
                    }));
                  }}
                >
                  <SelectTrigger id="create-id-type">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {idTypes.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InputError message={createForm.errors.id_type} />
              </div>

              {/* Número de Documento */}
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="create-id-number"
                  className="flex h-5 items-center justify-between"
                >
                  <span className="truncate">
                    Número de Documento
                    {createForm.data.id_type !== 'sin_identificar' && ' *'}
                  </span>
                  {createForm.data.id_type === 'sin_identificar' && (
                    <span className="shrink-0 text-xs font-normal text-muted-foreground">
                      (opcional)
                    </span>
                  )}
                </Label>
                <Input
                  id="create-id-number"
                  disabled={createForm.data.id_type === 'sin_identificar'}
                  placeholder={
                    createForm.data.id_type === 'cuit'
                      ? 'ej. 30-50085862-8 o 30500858628'
                      : createForm.data.id_type === 'dni'
                        ? 'ej. 35123456'
                        : 'No aplica para sin identificar'
                  }
                  value={createForm.data.id_number}
                  onChange={(e) =>
                    createForm.setData('id_number', e.target.value)
                  }
                />
                <InputError message={createForm.errors.id_number} />
              </div>
            </div>

            {/* Domicilio */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="create-address" className="flex h-5 items-center">
                Domicilio
              </Label>
              <Input
                id="create-address"
                placeholder="ej. Av. San Martín 1234"
                value={createForm.data.address}
                onChange={(e) => createForm.setData('address', e.target.value)}
              />
              <InputError message={createForm.errors.address} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Teléfono */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="create-phone" className="flex h-5 items-center">
                  Teléfono
                </Label>
                <Input
                  id="create-phone"
                  placeholder="ej. +54 9 387 1234567"
                  value={createForm.data.phone}
                  onChange={(e) => createForm.setData('phone', e.target.value)}
                />
                <InputError message={createForm.errors.phone} />
              </div>

              {/* Email */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="create-email" className="flex h-5 items-center">
                  Correo Electrónico
                </Label>
                <Input
                  id="create-email"
                  type="email"
                  placeholder="ej. cliente@correo.com"
                  value={createForm.data.email}
                  onChange={(e) => createForm.setData('email', e.target.value)}
                />
                <InputError message={createForm.errors.email} />
              </div>
            </div>

            {/* Lista de Precios Particular (HU-022) */}
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="create-price-list"
                className="flex h-5 items-center justify-between"
              >
                <span>Lista de Precios Asignada</span>
                <span className="text-xs font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Select
                value={createForm.data.price_list_id || 'none'}
                onValueChange={(val) =>
                  createForm.setData('price_list_id', val === 'none' ? '' : val)
                }
              >
                <SelectTrigger id="create-price-list">
                  <SelectValue placeholder="Sin lista particular asignada" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    Sin lista particular (aplica lista del canal)
                  </SelectItem>
                  {availablePriceLists.map((list) => (
                    <SelectItem key={list.id} value={String(list.id)}>
                      {list.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <InputError message={createForm.errors.price_list_id} />
            </div>

            {/* Activo Checkbox */}
            <div className="flex items-center gap-2 pt-2">
              <Checkbox
                id="create-is-active"
                checked={createForm.data.is_active}
                onCheckedChange={(checked) =>
                  createForm.setData('is_active', Boolean(checked))
                }
              />
              <Label
                htmlFor="create-is-active"
                className="cursor-pointer font-normal"
              >
                Cliente activo para facturación
              </Label>
            </div>

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={createForm.processing}>
                {createForm.processing ? 'Registrando...' : 'Registrar Cliente'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Edición de Cliente */}
      <Dialog
        open={Boolean(editingCustomer)}
        onOpenChange={(open) => !open && setEditingCustomer(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
            <DialogDescription>
              Modificá los datos del cliente. Si ya posee operaciones
              vinculadas, su documento y condición fiscal quedarán protegidos.
            </DialogDescription>
          </DialogHeader>

          {editingCustomer && (
            <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Tipo de Persona */}
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="edit-person-type"
                    className="flex h-5 items-center"
                  >
                    Tipo de Persona *
                  </Label>
                  <Select
                    value={editForm.data.person_type}
                    onValueChange={handleEditPersonTypeChange}
                  >
                    <SelectTrigger id="edit-person-type">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {personTypes.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <InputError message={editForm.errors.person_type} />
                </div>

                {/* Condición Fiscal */}
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="edit-tax-condition"
                    className="flex h-5 items-center"
                  >
                    Condición Fiscal *
                  </Label>
                  <Select
                    value={editForm.data.tax_condition}
                    disabled={editingCustomer.has_associated_records}
                    onValueChange={handleEditTaxConditionChange}
                  >
                    <SelectTrigger id="edit-tax-condition">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {taxConditions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {editingCustomer.has_associated_records && (
                    <span className="text-xs text-amber-600 dark:text-amber-400">
                      Protegido por operaciones registradas.
                    </span>
                  )}
                  <InputError message={editForm.errors.tax_condition} />
                </div>
              </div>

              {/* Razón Social / Nombre */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-name" className="flex h-5 items-center">
                  {editForm.data.person_type === 'juridica'
                    ? 'Razón Social *'
                    : 'Nombre y Apellido *'}
                </Label>
                <Input
                  id="edit-name"
                  value={editForm.data.name}
                  onChange={(e) => editForm.setData('name', e.target.value)}
                />
                <InputError message={editForm.errors.name} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Tipo de Documento */}
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="edit-id-type"
                    className="flex h-5 items-center"
                  >
                    Tipo de Documento *
                  </Label>
                  <Select
                    value={editForm.data.id_type}
                    disabled={
                      editingCustomer.has_associated_records ||
                      editForm.data.person_type === 'juridica' ||
                      editForm.data.tax_condition !== 'consumidor_final'
                    }
                    onValueChange={(val) => {
                      editForm.setData((prev) => ({
                        ...prev,
                        id_type: val,
                        id_number:
                          val === 'sin_identificar' ? '' : prev.id_number,
                      }));
                    }}
                  >
                    <SelectTrigger id="edit-id-type">
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {idTypes.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <InputError message={editForm.errors.id_type} />
                </div>

                {/* Número de Documento */}
                <div className="flex flex-col gap-2">
                  <Label
                    htmlFor="edit-id-number"
                    className="flex h-5 items-center justify-between"
                  >
                    <span className="truncate">
                      Número de Documento
                      {editForm.data.id_type !== 'sin_identificar' && ' *'}
                    </span>
                    {editForm.data.id_type === 'sin_identificar' && (
                      <span className="shrink-0 text-xs font-normal text-muted-foreground">
                        (opcional)
                      </span>
                    )}
                  </Label>
                  <Input
                    id="edit-id-number"
                    disabled={
                      editingCustomer.has_associated_records ||
                      editForm.data.id_type === 'sin_identificar'
                    }
                    placeholder={
                      editForm.data.id_type === 'cuit'
                        ? 'ej. 30-50085862-8 o 30500858628'
                        : editForm.data.id_type === 'dni'
                          ? 'ej. 35123456'
                          : 'No aplica para sin identificar'
                    }
                    value={editForm.data.id_number}
                    onChange={(e) =>
                      editForm.setData('id_number', e.target.value)
                    }
                  />
                  {editingCustomer.has_associated_records && (
                    <span className="text-xs text-amber-600 dark:text-amber-400">
                      Protegido por operaciones registradas.
                    </span>
                  )}
                  <InputError message={editForm.errors.id_number} />
                </div>
              </div>

              {/* Domicilio */}
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-address" className="flex h-5 items-center">
                  Domicilio
                </Label>
                <Input
                  id="edit-address"
                  value={editForm.data.address}
                  onChange={(e) => editForm.setData('address', e.target.value)}
                />
                <InputError message={editForm.errors.address} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Teléfono */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-phone" className="flex h-5 items-center">
                    Teléfono
                  </Label>
                  <Input
                    id="edit-phone"
                    placeholder="ej. +54 9 387 1234567"
                    value={editForm.data.phone}
                    onChange={(e) => editForm.setData('phone', e.target.value)}
                  />
                  <InputError message={editForm.errors.phone} />
                </div>

                {/* Email */}
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-email" className="flex h-5 items-center">
                    Correo Electrónico
                  </Label>
                  <Input
                    id="edit-email"
                    type="email"
                    value={editForm.data.email}
                    onChange={(e) => editForm.setData('email', e.target.value)}
                  />
                  <InputError message={editForm.errors.email} />
                </div>
              </div>

              {/* Lista de Precios Particular (HU-022) */}
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="edit-price-list"
                  className="flex h-5 items-center justify-between"
                >
                  <span>Lista de Precios Asignada</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    (opcional)
                  </span>
                </Label>
                <Select
                  value={editForm.data.price_list_id || 'none'}
                  onValueChange={(val) =>
                    editForm.setData('price_list_id', val === 'none' ? '' : val)
                  }
                >
                  <SelectTrigger id="edit-price-list">
                    <SelectValue placeholder="Sin lista particular asignada" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      Sin lista particular (aplica lista del canal)
                    </SelectItem>
                    {availablePriceLists.map((list) => (
                      <SelectItem key={list.id} value={String(list.id)}>
                        {list.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InputError message={editForm.errors.price_list_id} />
              </div>

              {/* Activo Checkbox */}
              <div className="flex items-center gap-2 pt-2">
                <Checkbox
                  id="edit-is-active"
                  checked={editForm.data.is_active}
                  onCheckedChange={(checked) =>
                    editForm.setData('is_active', Boolean(checked))
                  }
                />
                <Label
                  htmlFor="edit-is-active"
                  className="cursor-pointer font-normal"
                >
                  Cliente activo para facturación
                </Label>
              </div>

              <DialogFooter className="pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingCustomer(null)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={editForm.processing}>
                  {editForm.processing ? 'Guardando...' : 'Guardar Cambios'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Diálogo Confirmación Eliminación */}
      <Dialog
        open={Boolean(deletingCustomer)}
        onOpenChange={(open) => !open && setDeletingCustomer(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar Cliente</DialogTitle>
            <DialogDescription>
              {deletingCustomer?.has_associated_records ? (
                <span className="font-medium text-destructive">
                  Este cliente posee comprobantes o ventas vinculadas. No se
                  puede eliminar físicamente; debés realizar la baja lógica
                  desactivándolo.
                </span>
              ) : (
                <span>
                  ¿Estás seguro de que deseás eliminar permanentemente a{' '}
                  <strong className="text-foreground">
                    {deletingCustomer?.name}
                  </strong>
                  ? Esta acción no se puede deshacer.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingCustomer(null)}
            >
              Cancelar
            </Button>
            {!deletingCustomer?.has_associated_records && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteConfirm}
              >
                Eliminar Cliente
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

CustomersIndex.layout = {
  breadcrumbs: [
    {
      title: 'Inicio',
      href: panel(),
    },
    {
      title: 'Clientes',
      href: index(),
    },
  ] satisfies BreadcrumbItem[],
};
