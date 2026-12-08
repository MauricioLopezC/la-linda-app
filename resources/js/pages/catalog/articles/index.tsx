import { Head, router, useForm } from '@inertiajs/react';
import { ImagePlus, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  destroy,
  store,
  update,
} from '@/actions/App/Http/Controllers/Catalog/ArticleController';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { panel } from '@/routes';
import { index } from '@/routes/catalog/articles';
import type { BreadcrumbItem } from '@/types';
import { createArticleColumns } from './columns';
import ManageArticleSuppliersDialog from './components/manage-article-suppliers-dialog';

type Article = App.Data.Catalog.ArticleData;
type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;
type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;
type Supplier = App.Data.Purchasing.SupplierData;
type VatRate = App.Data.Pricing.VatRateData;

type ArticleFilters = {
  search: string;
  sort: string;
  direction: 'asc' | 'desc';
  per_page: number;
};

type Props = {
  articles: ServerPaginatedData<Article>;
  categories: Category[];
  brands: Brand[];
  unitsOfMeasure: UnitOfMeasure[];
  vatRates?: VatRate[];
  availableSuppliers: Supplier[];
  filters: ArticleFilters;
};

type ArticleFormData = {
  description: string;
  internal_code: string;
  barcode: string;
  category_id: string;
  subcategory_id: string;
  brand_id: string;
  unit_of_measure_id: string;
  vat_rate_id: string;
  status: string;
  is_online_publishable: boolean;
  image: File | null;
  remove_image: boolean;
};

const NO_BRAND = 'none';
const NO_SUBCATEGORY = 'none';

const emptyForm: ArticleFormData = {
  description: '',
  internal_code: '',
  barcode: '',
  category_id: '',
  subcategory_id: '',
  brand_id: NO_BRAND,
  unit_of_measure_id: '',
  vat_rate_id: '',
  status: 'active',
  is_online_publishable: false,
  image: null,
  remove_image: false,
};

export default function ArticlesIndex({
  articles,
  categories = [],
  brands = [],
  unitsOfMeasure = [],
  vatRates = [],
  availableSuppliers = [],
  filters,
}: Props) {
  const [searchTerm, setSearchTerm] = useState(filters.search ?? '');
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [managingSuppliersArticle, setManagingSuppliersArticle] =
    useState<Article | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createForm = useForm<ArticleFormData>(emptyForm);
  const editForm = useForm<ArticleFormData>(emptyForm);
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  const createPreviewUrl = useMemo(
    () =>
      createForm.data.image ? URL.createObjectURL(createForm.data.image) : null,
    [createForm.data.image],
  );
  const editPreviewUrl = useMemo(
    () =>
      editForm.data.image ? URL.createObjectURL(editForm.data.image) : null,
    [editForm.data.image],
  );

  useEffect(() => {
    return () => {
      if (createPreviewUrl) {
        URL.revokeObjectURL(createPreviewUrl);
      }
    };
  }, [createPreviewUrl]);

  useEffect(() => {
    return () => {
      if (editPreviewUrl) {
        URL.revokeObjectURL(editPreviewUrl);
      }
    };
  }, [editPreviewUrl]);

  const rootCategories = categories.filter((category) => !category.parent_id);
  const subcategoriesOf = (rootId: string) =>
    categories.filter((category) => String(category.parent_id) === rootId);

  const categoryPath = useCallback(
    (categoryId: number) => {
      const category = categories.find((c) => c.id === categoryId);

      if (!category) {
        return '—';
      }

      if (!category.parent_id) {
        return category.name;
      }

      const parent = categories.find((c) => c.id === category.parent_id);

      return parent ? `${parent.name} > ${category.name}` : category.name;
    },
    [categories],
  );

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
        sort: nextSort !== 'description' ? nextSort : undefined,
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
          only: ['articles', 'filters'],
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
    createForm.setData(emptyForm);
    createForm.clearErrors();

    if (createFileInputRef.current) {
      createFileInputRef.current.value = '';
    }

    setIsCreateOpen(true);
  };

  useEffect(() => {
    if (editingArticle && editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }
  }, [editingArticle]);

  const openEdit = useCallback(
    (article: Article) => {
      const category = categories.find((c) => c.id === article.category_id);
      const rootId = category?.parent_id
        ? String(category.parent_id)
        : String(article.category_id);
      const subcategoryId = category?.parent_id
        ? String(article.category_id)
        : NO_SUBCATEGORY;

      editForm.setData({
        description: article.description,
        internal_code: article.internal_code,
        barcode: article.barcode ?? '',
        category_id: rootId,
        subcategory_id: subcategoryId,
        brand_id: article.brand_id ? String(article.brand_id) : NO_BRAND,
        unit_of_measure_id: String(article.unit_of_measure_id),
        vat_rate_id: article.vat_rate_id ? String(article.vat_rate_id) : '',
        status: article.status,
        is_online_publishable: article.is_online_publishable,
        image: null,
        remove_image: false,
      });
      editForm.clearErrors();

      setEditingArticle(article);
    },
    [categories, editForm],
  );

  const resolveCategoryId = (data: ArticleFormData) =>
    data.subcategory_id && data.subcategory_id !== NO_SUBCATEGORY
      ? data.subcategory_id
      : data.category_id;

  const submitCreate = (event: React.FormEvent) => {
    event.preventDefault();

    createForm.transform((data) => ({
      description: data.description,
      internal_code: data.internal_code,
      barcode: data.barcode,
      category_id: resolveCategoryId(data),
      subcategory_id: data.subcategory_id,
      brand_id: data.brand_id === NO_BRAND ? '' : data.brand_id,
      unit_of_measure_id: data.unit_of_measure_id,
      vat_rate_id: data.vat_rate_id,
      status: data.status,
      is_online_publishable: data.is_online_publishable,
      ...(data.image ? { image: data.image } : {}),
    }));

    createForm.post(store.url(), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        setIsCreateOpen(false);
        toast.success('Artículo creado correctamente');
      },
      onError: () => toast.error('Revisá los datos del artículo'),
    });
  };

  const submitEdit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!editingArticle) {
      return;
    }

    editForm.transform((data) => {
      const { image, ...rest } = data;

      return {
        ...rest,
        _method: 'put',
        category_id: resolveCategoryId(data),
        brand_id: data.brand_id === NO_BRAND ? '' : data.brand_id,
        ...(image ? { image } : {}),
      };
    });

    editForm.post(update.url({ article: editingArticle.id }), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        setEditingArticle(null);
        toast.success('Artículo actualizado correctamente');
      },
      onError: () => toast.error('Revisá los datos del artículo'),
    });
  };

  const deactivate = useCallback((article: Article) => {
    router.delete(destroy.url({ article: article.id }), {
      preserveScroll: true,
      onSuccess: () =>
        toast.success(`"${article.description}" fue dado de baja`),
      onError: (errors) =>
        toast.error(errors.article ?? 'No se pudo dar de baja el artículo'),
    });
  }, []);

  const formFields = (form: typeof createForm, prefix: 'create' | 'edit') => (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-article-description`}>Descripción *</Label>
        <Input
          id={`${prefix}-article-description`}
          value={form.data.description}
          onChange={(event) => form.setData('description', event.target.value)}
          required
        />
        <InputError message={form.errors.description} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-internal-code`}>
            Código interno *
          </Label>
          <Input
            id={`${prefix}-article-internal-code`}
            value={form.data.internal_code}
            onChange={(event) =>
              form.setData('internal_code', event.target.value)
            }
            required
          />
          <InputError message={form.errors.internal_code} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-barcode`}>Código de barras</Label>
          <Input
            id={`${prefix}-article-barcode`}
            value={form.data.barcode}
            onChange={(event) => form.setData('barcode', event.target.value)}
          />
          <InputError message={form.errors.barcode} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-category`}>Categoría *</Label>
          <Select
            value={form.data.category_id}
            onValueChange={(val) =>
              form.setData((data) => ({
                ...data,
                category_id: val,
                subcategory_id: '',
              }))
            }
          >
            <SelectTrigger id={`${prefix}-article-category`}>
              <SelectValue placeholder="Seleccioná una categoría" />
            </SelectTrigger>
            <SelectContent>
              {rootCategories.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <InputError message={form.errors.category_id} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-subcategory`}>Subcategoría</Label>
          <Select
            value={form.data.subcategory_id || NO_SUBCATEGORY}
            onValueChange={(val) =>
              form.setData('subcategory_id', val === NO_SUBCATEGORY ? '' : val)
            }
            disabled={subcategoriesOf(form.data.category_id).length === 0}
          >
            <SelectTrigger id={`${prefix}-article-subcategory`}>
              <SelectValue placeholder="Sin subcategoría" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SUBCATEGORY}>Sin subcategoría</SelectItem>
              {subcategoriesOf(form.data.category_id).map((subcategory) => (
                <SelectItem key={subcategory.id} value={String(subcategory.id)}>
                  {subcategory.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-brand`}>Marca</Label>
          <Select
            value={form.data.brand_id}
            onValueChange={(val) => form.setData('brand_id', val)}
          >
            <SelectTrigger id={`${prefix}-article-brand`}>
              <SelectValue placeholder="Seleccioná una marca" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_BRAND}>Sin marca</SelectItem>
              {brands.map((brand) => (
                <SelectItem key={brand.id} value={String(brand.id)}>
                  {brand.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <InputError message={form.errors.brand_id} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-unit`}>Unidad de medida *</Label>
          <Select
            value={form.data.unit_of_measure_id}
            onValueChange={(val) => form.setData('unit_of_measure_id', val)}
          >
            <SelectTrigger id={`${prefix}-article-unit`}>
              <SelectValue placeholder="Seleccioná una unidad" />
            </SelectTrigger>
            <SelectContent>
              {unitsOfMeasure.map((unit) => (
                <SelectItem key={unit.id} value={String(unit.id)}>
                  {unit.name} ({unit.abbreviation})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <InputError message={form.errors.unit_of_measure_id} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-vat`}>
            Alícuota de IVA {form.data.status === 'active' ? '*' : ''}
          </Label>
          <Select
            value={form.data.vat_rate_id}
            onValueChange={(val) => form.setData('vat_rate_id', val)}
          >
            <SelectTrigger id={`${prefix}-article-vat`}>
              <SelectValue placeholder="Seleccioná una alícuota" />
            </SelectTrigger>
            <SelectContent>
              {vatRates.map((vr) => (
                <SelectItem key={vr.id} value={String(vr.id)}>
                  {vr.description} ({vr.percentage}%)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <InputError message={form.errors.vat_rate_id} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-article-status`}>Estado *</Label>
          <Select
            value={form.data.status}
            onValueChange={(val) => form.setData('status', val)}
          >
            <SelectTrigger id={`${prefix}-article-status`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Activo</SelectItem>
              <SelectItem value="inactive">Inactivo</SelectItem>
            </SelectContent>
          </Select>
          <InputError message={form.errors.status} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id={`${prefix}-article-online`}
          checked={form.data.is_online_publishable}
          onCheckedChange={(checked) =>
            form.setData('is_online_publishable', checked === true)
          }
        />
        <Label htmlFor={`${prefix}-article-online`}>
          Publicable en el canal online
        </Label>
      </div>
      <InputError message={form.errors.is_online_publishable} />

      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-article-image`}>Imagen del producto</Label>
        <input
          ref={prefix === 'create' ? createFileInputRef : editFileInputRef}
          id={`${prefix}-article-image`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;

            form.setData((data) => ({
              ...data,
              image: file,
              remove_image: false,
            }));
          }}
        />
        {(() => {
          const previewUrl =
            prefix === 'create'
              ? createPreviewUrl
              : (editPreviewUrl ??
                (!form.data.remove_image
                  ? (editingArticle?.image_url ?? null)
                  : null));
          const fileInputRef =
            prefix === 'create' ? createFileInputRef : editFileInputRef;

          if (previewUrl) {
            return (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="Vista previa"
                    className="size-14 shrink-0 rounded-md border border-border bg-background object-contain p-1"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {form.data.image?.name ?? 'Imagen actual'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      JPG, PNG o WebP (máx. 5 MB)
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mr-1.5 size-3.5" />
                    Cambiar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Quitar imagen"
                    title="Quitar imagen"
                    onClick={() => {
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }

                      form.setData((data) => ({
                        ...data,
                        image: null,
                        remove_image: prefix === 'edit',
                      }));
                    }}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          }

          return (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-muted/40 hover:text-foreground"
            >
              <ImagePlus className="size-4" />
              <span>Seleccionar imagen (JPG, PNG o WebP, máx. 5 MB)</span>
            </button>
          );
        })()}
        <InputError message={form.errors.image} />
      </div>
    </div>
  );

  const columns = useMemo(
    () =>
      createArticleColumns({
        getCategoryPath: categoryPath,
        onManageSuppliers: setManagingSuppliersArticle,
        onEdit: openEdit,
        onDeactivate: deactivate,
      }),
    [categoryPath, openEdit, deactivate],
  );

  return (
    <>
      <Head title="Artículos" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Artículos"
          description="Administrá el catálogo único de artículos compartido por sucursales y canales."
        />
        <DataTable
          tableId="catalog.articles"
          columns={columns}
          data={articles.data}
          getRowId={(article) => String(article.id)}
          entityName="artículos"
          emptyMessage="No se encontraron artículos registrados."
          isLoading={isTableLoading}
          serverSorting={{
            state: {
              column: filters.sort,
              direction: filters.direction,
            },
            onChange: handleServerSortChange,
          }}
          serverPagination={{
            meta: articles,
            onPageChange: (page) => navigateTable({ page }),
            onPageSizeChange: (perPage) =>
              navigateTable({ per_page: perPage, page: 1 }),
          }}
          toolbar={
            <div className="relative w-full max-w-sm">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por descripción, código interno o de barras..."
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
              Nuevo artículo
            </Button>
          }
        />
      </div>
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={submitCreate}>
            <DialogHeader>
              <DialogTitle>Nuevo artículo</DialogTitle>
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
                Crear artículo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={editingArticle !== null}
        onOpenChange={(open) => !open && setEditingArticle(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={submitEdit}>
            <DialogHeader>
              <DialogTitle>Editar artículo</DialogTitle>
            </DialogHeader>
            {formFields(editForm, 'edit')}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingArticle(null)}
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
      <ManageArticleSuppliersDialog
        article={
          managingSuppliersArticle
            ? (articles.data.find(
                (a) => a.id === managingSuppliersArticle.id,
              ) ?? managingSuppliersArticle)
            : null
        }
        open={managingSuppliersArticle !== null}
        onOpenChange={(open) => {
          if (!open) {
            setManagingSuppliersArticle(null);
          }
        }}
        availableSuppliers={availableSuppliers}
      />
    </>
  );
}

ArticlesIndex.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Artículos', href: index() },
  ] satisfies BreadcrumbItem[],
};
