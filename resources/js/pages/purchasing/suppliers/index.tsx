import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  destroy,
  store,
  toggleStatus,
  update,
} from '@/actions/App/Http/Controllers/Purchasing/SupplierController';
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
import { Textarea } from '@/components/ui/textarea';
import { panel } from '@/routes';
import { index } from '@/routes/purchasing/suppliers';
import type { BreadcrumbItem } from '@/types';
import { createSupplierColumns } from './columns';
import ManageSupplierArticlesDialog from './components/manage-supplier-articles-dialog';

type Supplier = App.Data.Purchasing.SupplierData;
type Article = App.Data.Catalog.ArticleData;
type TaxConditionOption = App.Data.Purchasing.SupplierTaxConditionOptionData;

type SupplierFilters = {
  search: string;
  tax_condition: string;
  status: string;
  sort: string;
  direction: 'asc' | 'desc';
  per_page: number;
};

type Props = {
  suppliers: ServerPaginatedData<Supplier>;
  taxConditions: TaxConditionOption[];
  availableArticles: Article[];
  filters: SupplierFilters;
};

type SupplierFormData = {
  business_name: string;
  tax_id: string;
  tax_condition: string;
  address: string;
  rubro: string;
  bank_account: string;
  commercial_terms: string;
  is_active: boolean;
};

export default function SuppliersIndex({
  suppliers,
  taxConditions = [],
  availableArticles = [],
  filters,
}: Props) {
  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [selectedTaxCondition, setSelectedTaxCondition] = useState(
    filters.tax_condition ?? 'all',
  );
  const [selectedStatus, setSelectedStatus] = useState(filters.status ?? 'all');
  const [isTableLoading, setIsTableLoading] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(
    null,
  );
  const [managingArticlesSupplier, setManagingArticlesSupplier] =
    useState<Supplier | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createForm = useForm<SupplierFormData>({
    business_name: '',
    tax_id: '',
    tax_condition: taxConditions[0]?.value ?? 'responsable_inscripto',
    address: '',
    rubro: '',
    bank_account: '',
    commercial_terms: '',
    is_active: true,
  });

  const editForm = useForm<SupplierFormData>({
    business_name: '',
    tax_id: '',
    tax_condition: 'responsable_inscripto',
    address: '',
    rubro: '',
    bank_account: '',
    commercial_terms: '',
    is_active: true,
  });

  const navigateTable = useCallback(
    (overrides: {
      search?: string;
      tax_condition?: string;
      status?: string;
      sort?: string;
      direction?: 'asc' | 'desc';
      page?: number;
      per_page?: number;
    }) => {
      const nextSearch = overrides.search ?? searchTerm;
      const nextTaxCondition = overrides.tax_condition ?? selectedTaxCondition;
      const nextStatus = overrides.status ?? selectedStatus;
      const nextSort = overrides.sort ?? filters.sort;
      const nextDirection = overrides.direction ?? filters.direction;
      const nextPerPage = overrides.per_page ?? filters.per_page;
      const nextPage = overrides.page;

      const query: Record<string, string | number | undefined> = {
        search: nextSearch.trim() || undefined,
        tax_condition:
          nextTaxCondition !== 'all' ? nextTaxCondition : undefined,
        status: nextStatus !== 'all' ? nextStatus : undefined,
        sort: nextSort !== 'business_name' ? nextSort : undefined,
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
          only: ['suppliers', 'filters'],
          onStart: () => setIsTableLoading(true),
          onFinish: () => setIsTableLoading(false),
        },
      );
    },
    [
      searchTerm,
      selectedTaxCondition,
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

  const handleStatusFilterChange = (val: string) => {
    setSelectedStatus(val);
    navigateTable({ status: val, page: 1 });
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
      business_name: '',
      tax_id: '',
      tax_condition: taxConditions[0]?.value ?? 'responsable_inscripto',
      address: '',
      rubro: '',
      bank_account: '',
      commercial_terms: '',
      is_active: true,
    });
    createForm.clearErrors();
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createForm.post(store.url(), {
      preserveScroll: true,
      onSuccess: () => {
        setIsCreateOpen(false);
        createForm.reset();
        toast.success('Proveedor registrado correctamente');
      },
      onError: () => {
        toast.error('Revisá los datos del proveedor ingresado');
      },
    });
  };

  const handleOpenEdit = useCallback(
    (supplier: Supplier) => {
      setEditingSupplier(supplier);
      editForm.setData({
        business_name: supplier.business_name,
        tax_id: supplier.tax_id_raw,
        tax_condition: supplier.tax_condition,
        address: supplier.address ?? '',
        rubro: supplier.rubro ?? '',
        bank_account: supplier.bank_account ?? '',
        commercial_terms: supplier.commercial_terms ?? '',
        is_active: supplier.is_active,
      });
      editForm.clearErrors();
    },
    [editForm],
  );

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingSupplier) {
      return;
    }

    editForm.put(update.url({ supplier: editingSupplier.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setEditingSupplier(null);
        toast.success('Proveedor actualizado correctamente');
      },
      onError: () => {
        toast.error('Error al actualizar el proveedor');
      },
    });
  };

  const handleToggleStatus = useCallback((supplier: Supplier) => {
    router.patch(
      toggleStatus.url({ supplier: supplier.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () => {
          toast.success(
            `Estado de "${supplier.business_name}" actualizado a ${supplier.is_active ? 'Inactivo' : 'Activo'}`,
          );
        },
        onError: (errors) => {
          toast.error(errors.supplier ?? 'No se pudo actualizar el estado');
        },
      },
    );
  }, []);

  const handleDeleteConfirm = () => {
    if (!deletingSupplier) {
      return;
    }

    router.delete(destroy.url({ supplier: deletingSupplier.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setDeletingSupplier(null);
        toast.success('Proveedor eliminado correctamente');
      },
      onError: (errors) => {
        toast.error(
          errors.supplier ??
            'No se pudo eliminar el proveedor. Realizá la baja lógica desactivándolo.',
        );
      },
    });
  };

  const columns = useMemo(
    () =>
      createSupplierColumns({
        onManageArticles: setManagingArticlesSupplier,
        onEdit: handleOpenEdit,
        onToggleStatus: handleToggleStatus,
        onDelete: setDeletingSupplier,
      }),
    [handleOpenEdit, handleToggleStatus],
  );

  return (
    <>
      <Head title="Proveedores" />

      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Proveedores"
          description="Administrá el catálogo de proveedores, datos comerciales, CUIT y cuentas bancarias."
        />

        <DataTable
          tableId="purchasing.suppliers"
          columns={columns}
          data={suppliers.data}
          getRowId={(supplier) => String(supplier.id)}
          entityName="proveedores"
          emptyMessage="No se encontraron proveedores registrados con los filtros aplicados."
          isLoading={isTableLoading}
          serverSorting={{
            state: {
              column: filters.sort,
              direction: filters.direction,
            },
            onChange: handleServerSortChange,
          }}
          serverPagination={{
            meta: suppliers,
            onPageChange: (page) => navigateTable({ page }),
            onPageSizeChange: (perPage) =>
              navigateTable({ per_page: perPage, page: 1 }),
          }}
          toolbar={
            <>
              <div className="relative w-full max-w-sm min-w-[200px] flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar por razón social, CUIT o rubro..."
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
                <SelectTrigger className="w-full sm:w-[220px]">
                  <SelectValue placeholder="Condición fiscal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las condiciones</SelectItem>
                  {taxConditions.map((condition) => (
                    <SelectItem key={condition.value} value={condition.value}>
                      {condition.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedStatus}
                onValueChange={handleStatusFilterChange}
              >
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los estados</SelectItem>
                  <SelectItem value="active">Activos</SelectItem>
                  <SelectItem value="inactive">Inactivos</SelectItem>
                </SelectContent>
              </Select>
            </>
          }
          toolbarActions={
            <Button onClick={handleOpenCreate} className="shrink-0">
              <Plus className="mr-1.5 size-4" />
              Nuevo Proveedor
            </Button>
          }
        />
      </div>

      {/* DIALOG: Create Supplier */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={handleCreateSubmit}>
            <DialogHeader>
              <DialogTitle>Nuevo Proveedor</DialogTitle>
              <DialogDescription>
                Registrá un nuevo proveedor en el sistema. Todos los campos
                marcados con * son obligatorios.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="create-business-name">Razón Social *</Label>
                <Input
                  id="create-business-name"
                  placeholder="Ej. Molinos Río de la Plata S.A."
                  value={createForm.data.business_name}
                  onChange={(e) =>
                    createForm.setData('business_name', e.target.value)
                  }
                  required
                />
                <InputError message={createForm.errors.business_name} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="create-tax-id">CUIT *</Label>
                  <Input
                    id="create-tax-id"
                    placeholder="30-50085862-8"
                    value={createForm.data.tax_id}
                    onChange={(e) =>
                      createForm.setData('tax_id', e.target.value)
                    }
                    required
                  />
                  <InputError message={createForm.errors.tax_id} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="create-tax-condition">
                    Condición Fiscal *
                  </Label>
                  <Select
                    value={createForm.data.tax_condition}
                    onValueChange={(val) =>
                      createForm.setData('tax_condition', val)
                    }
                  >
                    <SelectTrigger id="create-tax-condition">
                      <SelectValue placeholder="Seleccioná condición" />
                    </SelectTrigger>
                    <SelectContent>
                      {taxConditions.map((cond) => (
                        <SelectItem key={cond.value} value={cond.value}>
                          {cond.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <InputError message={createForm.errors.tax_condition} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="create-rubro">Rubro</Label>
                  <Input
                    id="create-rubro"
                    placeholder="Ej. Alimentos secos, Lácteos..."
                    value={createForm.data.rubro}
                    onChange={(e) =>
                      createForm.setData('rubro', e.target.value)
                    }
                  />
                  <InputError message={createForm.errors.rubro} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="create-address">Domicilio Comercial</Label>
                  <Input
                    id="create-address"
                    placeholder="Ej. Av. Libertador 1234, CABA"
                    value={createForm.data.address}
                    onChange={(e) =>
                      createForm.setData('address', e.target.value)
                    }
                  />
                  <InputError message={createForm.errors.address} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="create-bank-account">
                  Cuenta Bancaria / CBU / Alias
                </Label>
                <Input
                  id="create-bank-account"
                  placeholder="Ej. CBU 0170099... / Alias: MOLINOS.PAGOS"
                  value={createForm.data.bank_account}
                  onChange={(e) =>
                    createForm.setData('bank_account', e.target.value)
                  }
                />
                <InputError message={createForm.errors.bank_account} />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="create-commercial-terms">
                  Condiciones Comerciales Pactadas
                </Label>
                <Textarea
                  id="create-commercial-terms"
                  placeholder="Plazos de pago, descuentos comerciales acordados, bonificaciones por volumen o flete..."
                  value={createForm.data.commercial_terms}
                  onChange={(e) =>
                    createForm.setData('commercial_terms', e.target.value)
                  }
                  rows={3}
                />
                <InputError message={createForm.errors.commercial_terms} />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="create-supplier-active"
                  checked={createForm.data.is_active}
                  onCheckedChange={(checked) =>
                    createForm.setData('is_active', checked === true)
                  }
                />
                <Label htmlFor="create-supplier-active">Proveedor activo</Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={createForm.processing}>
                Registrar Proveedor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Edit Supplier */}
      <Dialog
        open={editingSupplier !== null}
        onOpenChange={(open) => !open && setEditingSupplier(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={handleEditSubmit}>
            <DialogHeader>
              <DialogTitle>Editar Proveedor</DialogTitle>
              <DialogDescription>
                Modificá los datos del proveedor.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-business-name">Razón Social *</Label>
                <Input
                  id="edit-business-name"
                  value={editForm.data.business_name}
                  onChange={(e) =>
                    editForm.setData('business_name', e.target.value)
                  }
                  required
                />
                <InputError message={editForm.errors.business_name} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="edit-tax-id">CUIT *</Label>
                  <Input
                    id="edit-tax-id"
                    value={editForm.data.tax_id}
                    onChange={(e) => editForm.setData('tax_id', e.target.value)}
                    disabled={editingSupplier?.has_associated_records}
                    required
                  />
                  {editingSupplier?.has_associated_records && (
                    <p className="text-xs text-muted-foreground">
                      El CUIT no se puede modificar porque tiene registros
                      asociados.
                    </p>
                  )}
                  <InputError message={editForm.errors.tax_id} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="edit-tax-condition">Condición Fiscal *</Label>
                  <Select
                    value={editForm.data.tax_condition}
                    onValueChange={(val) =>
                      editForm.setData('tax_condition', val)
                    }
                  >
                    <SelectTrigger id="edit-tax-condition">
                      <SelectValue placeholder="Seleccioná condición" />
                    </SelectTrigger>
                    <SelectContent>
                      {taxConditions.map((cond) => (
                        <SelectItem key={cond.value} value={cond.value}>
                          {cond.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <InputError message={editForm.errors.tax_condition} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="edit-rubro">Rubro</Label>
                  <Input
                    id="edit-rubro"
                    value={editForm.data.rubro}
                    onChange={(e) => editForm.setData('rubro', e.target.value)}
                  />
                  <InputError message={editForm.errors.rubro} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="edit-address">Domicilio Comercial</Label>
                  <Input
                    id="edit-address"
                    value={editForm.data.address}
                    onChange={(e) =>
                      editForm.setData('address', e.target.value)
                    }
                  />
                  <InputError message={editForm.errors.address} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="edit-bank-account">
                  Cuenta Bancaria / CBU / Alias
                </Label>
                <Input
                  id="edit-bank-account"
                  value={editForm.data.bank_account}
                  onChange={(e) =>
                    editForm.setData('bank_account', e.target.value)
                  }
                />
                <InputError message={editForm.errors.bank_account} />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="edit-commercial-terms">
                  Condiciones Comerciales Pactadas
                </Label>
                <Textarea
                  id="edit-commercial-terms"
                  value={editForm.data.commercial_terms}
                  onChange={(e) =>
                    editForm.setData('commercial_terms', e.target.value)
                  }
                  rows={3}
                />
                <InputError message={editForm.errors.commercial_terms} />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="edit-supplier-active"
                  checked={editForm.data.is_active}
                  onCheckedChange={(checked) =>
                    editForm.setData('is_active', checked === true)
                  }
                />
                <Label htmlFor="edit-supplier-active">Proveedor activo</Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingSupplier(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={editForm.processing}>
                Guardar Cambios
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Delete Supplier Confirmation */}
      <Dialog
        open={deletingSupplier !== null}
        onOpenChange={(open) => !open && setDeletingSupplier(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar Proveedor</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de que deseás eliminar a &quot;
              {deletingSupplier?.business_name}&quot;? Esta acción no se puede
              deshacer. Si el proveedor tiene comprobantes o pagos asociados, la
              eliminación física será rechazada y deberás optar por la baja
              lógica (desactivación).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingSupplier(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteConfirm}
            >
              Eliminar Proveedor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ManageSupplierArticlesDialog
        supplier={
          managingArticlesSupplier
            ? (suppliers.data.find(
                (s) => s.id === managingArticlesSupplier.id,
              ) ?? managingArticlesSupplier)
            : null
        }
        open={managingArticlesSupplier !== null}
        onOpenChange={(open) => {
          if (!open) {
            setManagingArticlesSupplier(null);
          }
        }}
        availableArticles={availableArticles}
      />
    </>
  );
}

SuppliersIndex.layout = {
  breadcrumbs: [
    {
      title: 'Inicio',
      href: panel(),
    },
    {
      title: 'Proveedores',
      href: index(),
    },
  ] satisfies BreadcrumbItem[],
};
