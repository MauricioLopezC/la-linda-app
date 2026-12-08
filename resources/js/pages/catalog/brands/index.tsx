import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  store,
  toggleStatus,
  update,
} from '@/actions/App/Http/Controllers/Catalog/BrandController';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { panel } from '@/routes';
import { index } from '@/routes/catalog/brands';
import type { BreadcrumbItem } from '@/types';
import { createBrandColumns } from './columns';

type Brand = App.Data.Catalog.BrandData;

type BrandFilters = {
  search: string;
  sort: string;
  direction: 'asc' | 'desc';
  per_page: number;
};

type Props = {
  brands: ServerPaginatedData<Brand>;
  filters: BrandFilters;
};

type BrandFormData = { name: string; is_active: boolean };

export default function BrandsIndex({ brands, filters }: Props) {
  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createForm = useForm<BrandFormData>({ name: '', is_active: true });
  const editForm = useForm<BrandFormData>({ name: '', is_active: true });

  const navigateTable = useCallback(
    (overrides: {
      search?: string;
      sort?: string;
      direction?: 'asc' | 'desc';
      page?: number;
      per_page?: number;
    }) => {
      const nextSearch = overrides.search ?? searchTerm;
      const nextSort = overrides.sort ?? filters.sort;
      const nextDirection = overrides.direction ?? filters.direction;
      const nextPerPage = overrides.per_page ?? filters.per_page;
      const nextPage = overrides.page;

      const query: Record<string, string | number | undefined> = {
        search: nextSearch.trim() || undefined,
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
          only: ['brands', 'filters'],
          onStart: () => setIsTableLoading(true),
          onFinish: () => setIsTableLoading(false),
        },
      );
    },
    [searchTerm, filters.sort, filters.direction, filters.per_page],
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

  const openCreate = () => {
    createForm.reset();
    createForm.clearErrors();
    setIsCreateOpen(true);
  };

  const openEdit = useCallback(
    (brand: Brand) => {
      editForm.setData({ name: brand.name, is_active: brand.is_active });
      editForm.clearErrors();
      setEditingBrand(brand);
    },
    [editForm],
  );

  const submitCreate = (event: React.FormEvent) => {
    event.preventDefault();
    createForm.post(store.url(), {
      preserveScroll: true,
      onSuccess: () => {
        setIsCreateOpen(false);
        toast.success('Marca creada correctamente');
      },
      onError: () => toast.error('Revisá los datos de la marca'),
    });
  };

  const submitEdit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!editingBrand) {
      return;
    }

    editForm.put(update.url({ brand: editingBrand.id }), {
      preserveScroll: true,
      onSuccess: () => {
        setEditingBrand(null);
        toast.success('Marca actualizada correctamente');
      },
      onError: () => toast.error('Revisá los datos de la marca'),
    });
  };

  const toggle = useCallback((brand: Brand) => {
    router.patch(
      toggleStatus.url({ brand: brand.id }),
      {},
      {
        preserveScroll: true,
        onSuccess: () => toast.success(`Estado de "${brand.name}" actualizado`),
        onError: (errors) =>
          toast.error(errors.brand ?? 'No se pudo actualizar la marca'),
      },
    );
  }, []);

  const columns = useMemo(
    () =>
      createBrandColumns({
        onEdit: openEdit,
        onToggleStatus: toggle,
      }),
    [openEdit, toggle],
  );

  const formFields = (form: typeof createForm, prefix: 'create' | 'edit') => (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-brand-name`}>Nombre *</Label>
        <Input
          id={`${prefix}-brand-name`}
          value={form.data.name}
          onChange={(event) => form.setData('name', event.target.value)}
          required
        />
        <InputError message={form.errors.name} />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id={`${prefix}-brand-active`}
          checked={form.data.is_active}
          onCheckedChange={(checked) =>
            form.setData('is_active', checked === true)
          }
        />
        <Label htmlFor={`${prefix}-brand-active`}>Marca activa</Label>
      </div>
      <InputError message={form.errors.is_active} />
    </div>
  );

  return (
    <>
      <Head title="Marcas" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Marcas"
          description="Administrá las marcas disponibles para los artículos."
        />
        <DataTable
          tableId="catalog.brands"
          columns={columns}
          data={brands.data}
          getRowId={(brand) => String(brand.id)}
          entityName="marcas"
          emptyMessage="No se encontraron marcas registradas."
          isLoading={isTableLoading}
          serverSorting={{
            state: {
              column: filters.sort,
              direction: filters.direction,
            },
            onChange: handleServerSortChange,
          }}
          serverPagination={{
            meta: brands,
            onPageChange: (page) => navigateTable({ page }),
            onPageSizeChange: (perPage) =>
              navigateTable({ per_page: perPage, page: 1 }),
          }}
          toolbar={
            <div className="relative w-full max-w-sm">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar marca..."
                value={searchTerm}
                onChange={(event) => handleSearchChange(event.target.value)}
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
          }
          toolbarActions={
            <Button onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              Nueva marca
            </Button>
          }
        />
      </div>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitCreate}>
            <DialogHeader>
              <DialogTitle>Nueva marca</DialogTitle>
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
                Crear marca
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={editingBrand !== null}
        onOpenChange={(open) => !open && setEditingBrand(null)}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submitEdit}>
            <DialogHeader>
              <DialogTitle>Editar marca</DialogTitle>
            </DialogHeader>
            {formFields(editForm, 'edit')}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBrand(null)}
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

BrandsIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Marcas', href: index() },
  ] satisfies BreadcrumbItem[],
};
