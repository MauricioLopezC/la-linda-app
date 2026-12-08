import { Head, Link, router, useForm } from '@inertiajs/react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  destroy,
  update,
} from '@/actions/App/Http/Controllers/Catalog/ArticleController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import SortableTableHead from '@/components/sortable-table-head';
import TablePagination from '@/components/table-pagination';
import { Badge } from '@/components/ui/badge';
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import { create as createArticleRoute, index } from '@/routes/catalog/articles';
import { create as createStockAdjustmentRoute } from '@/routes/inventory/adjustments';
import {
  index as priceListsIndexRoute,
  show as priceListShowRoute,
} from '@/routes/pricing/price-lists';
import type { BreadcrumbItem } from '@/types';
import ManageArticleSuppliersDialog from './components/manage-article-suppliers-dialog';

type Article = App.Data.Catalog.ArticleData;
type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;
type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;
type Supplier = App.Data.Purchasing.SupplierData;
type VatRate = App.Data.Pricing.VatRateData;

type SortColumn =
  | 'internal_code'
  | 'description'
  | 'category_name'
  | 'brand_name'
  | 'unit_of_measure_name'
  | 'status';

type OnlineQuickActions = {
  suggested_price_list_id: number | null;
  online_warehouse_id: number | null;
};

type Props = {
  articles: Article[];
  categories: Category[];
  brands: Brand[];
  unitsOfMeasure: UnitOfMeasure[];
  vatRates?: VatRate[];
  availableSuppliers: Supplier[];
  onlineQuickActions?: OnlineQuickActions;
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

const statusBadgeVariant = (status: string) => {
  return status === 'active' ? ('default' as const) : ('secondary' as const);
};

export default function ArticlesIndex({
  articles = [],
  categories = [],
  brands = [],
  unitsOfMeasure = [],
  vatRates = [],
  availableSuppliers = [],
  onlineQuickActions = {
    suggested_price_list_id: null,
    online_warehouse_id: null,
  },
}: Props) {
  const can = useCan();
  const canManagePricing = can('manage-pricing');
  const canManageStock = can('manage-stock');

  const [searchTerm, setSearchTerm] = useState('');
  const [sortColumn, setSortColumn] = useState<SortColumn>('description');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [managingSuppliersArticle, setManagingSuppliersArticle] =
    useState<Article | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  const editForm = useForm<ArticleFormData>(emptyForm);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  const editPreviewUrl = useMemo(
    () =>
      editForm.data.image ? URL.createObjectURL(editForm.data.image) : null,
    [editForm.data.image],
  );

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

  const categoryPath = (categoryId: number) => {
    const category = categories.find((c) => c.id === categoryId);

    if (!category) {
      return '—';
    }

    if (!category.parent_id) {
      return category.name;
    }

    const parent = categories.find((c) => c.id === category.parent_id);

    return parent ? `${parent.name} > ${category.name}` : category.name;
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column as SortColumn);
      setSortDirection('asc');
    }
  };

  const filteredArticles = articles.filter((article) => {
    const term = searchTerm.trim().toLowerCase();

    return (
      article.description.toLowerCase().includes(term) ||
      article.internal_code.toLowerCase().includes(term) ||
      (article.barcode ?? '').toLowerCase().includes(term) ||
      (article.brand_name ?? '').toLowerCase().includes(term) ||
      article.unit_of_measure_name.toLowerCase().includes(term)
    );
  });

  const sortedArticles = [...filteredArticles].sort((a, b) => {
    let aVal = '';
    let bVal = '';

    if (sortColumn === 'category_name') {
      aVal = categoryPath(a.category_id);
      bVal = categoryPath(b.category_id);
    } else if (sortColumn === 'brand_name') {
      aVal = a.brand_name ?? '';
      bVal = b.brand_name ?? '';
    } else {
      aVal = a[sortColumn] ?? '';
      bVal = b[sortColumn] ?? '';
    }

    const cmp = aVal.localeCompare(bVal, 'es', {
      numeric: true,
      sensitivity: 'base',
    });

    return sortDirection === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sortedArticles.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedArticles = sortedArticles.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE,
  );

  const openEdit = (article: Article) => {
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

    if (editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }

    setEditingArticle(article);
  };

  const resolveCategoryId = (data: ArticleFormData) =>
    data.subcategory_id && data.subcategory_id !== NO_SUBCATEGORY
      ? data.subcategory_id
      : data.category_id;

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

  const deactivate = (article: Article) => {
    router.delete(destroy.url({ article: article.id }), {
      preserveScroll: true,
      onSuccess: () =>
        toast.success(`"${article.description}" fue dado de baja`),
      onError: (errors) =>
        toast.error(errors.article ?? 'No se pudo dar de baja el artículo'),
    });
  };

  const formFields = (form: typeof editForm) => (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor="edit-article-description">Descripción *</Label>
        <Input
          id="edit-article-description"
          value={form.data.description}
          onChange={(event) => form.setData('description', event.target.value)}
          required
        />
        <InputError message={form.errors.description} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="edit-article-internal-code">Código interno *</Label>
          <Input
            id="edit-article-internal-code"
            value={form.data.internal_code}
            onChange={(event) =>
              form.setData('internal_code', event.target.value)
            }
            required
          />
          <InputError message={form.errors.internal_code} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="edit-article-barcode">Código de barras</Label>
          <Input
            id="edit-article-barcode"
            value={form.data.barcode}
            onChange={(event) => form.setData('barcode', event.target.value)}
          />
          <InputError message={form.errors.barcode} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="edit-article-category">Categoría *</Label>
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
            <SelectTrigger id="edit-article-category">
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
          <Label htmlFor="edit-article-subcategory">Subcategoría</Label>
          <Select
            value={form.data.subcategory_id || NO_SUBCATEGORY}
            onValueChange={(val) =>
              form.setData('subcategory_id', val === NO_SUBCATEGORY ? '' : val)
            }
            disabled={subcategoriesOf(form.data.category_id).length === 0}
          >
            <SelectTrigger id="edit-article-subcategory">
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
          <Label htmlFor="edit-article-brand">Marca</Label>
          <Select
            value={form.data.brand_id}
            onValueChange={(val) => form.setData('brand_id', val)}
          >
            <SelectTrigger id="edit-article-brand">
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
          <Label htmlFor="edit-article-unit">Unidad de medida *</Label>
          <Select
            value={form.data.unit_of_measure_id}
            onValueChange={(val) => form.setData('unit_of_measure_id', val)}
          >
            <SelectTrigger id="edit-article-unit">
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
          <Label htmlFor="edit-article-vat">
            Alícuota de IVA {form.data.status === 'active' ? '*' : ''}
          </Label>
          <Select
            value={form.data.vat_rate_id}
            onValueChange={(val) => form.setData('vat_rate_id', val)}
          >
            <SelectTrigger id="edit-article-vat">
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
          <Label htmlFor="edit-article-status">Estado *</Label>
          <Select
            value={form.data.status}
            onValueChange={(val) => form.setData('status', val)}
          >
            <SelectTrigger id="edit-article-status">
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
          id="edit-article-online"
          checked={form.data.is_online_publishable}
          onCheckedChange={(checked) =>
            form.setData('is_online_publishable', checked === true)
          }
        />
        <Label htmlFor="edit-article-online">
          Publicable en el canal online
        </Label>
      </div>
      <InputError message={form.errors.is_online_publishable} />

      <div className="grid gap-2">
        <Label htmlFor="edit-article-image">Imagen del producto</Label>
        <input
          ref={editFileInputRef}
          id="edit-article-image"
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
            editPreviewUrl ??
            (!form.data.remove_image
              ? (editingArticle?.image_url ?? null)
              : null);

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
                    onClick={() => editFileInputRef.current?.click()}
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
                      if (editFileInputRef.current) {
                        editFileInputRef.current.value = '';
                      }

                      form.setData((data) => ({
                        ...data,
                        image: null,
                        remove_image: true,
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
              onClick={() => editFileInputRef.current?.click()}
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

  const renderOnlineReadiness = (article: Article) => {
    const readiness = article.online_readiness;

    if (!readiness || readiness.status === 'not_publishable') {
      return (
        <Badge variant="secondary" className="text-muted-foreground">
          No publicable
        </Badge>
      );
    }

    if (readiness.status === 'visible') {
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 className="size-3" />
          {readiness.label}
        </Badge>
      );
    }

    const isOutOfStock = readiness.status === 'out_of_stock';
    const priceHref = onlineQuickActions.suggested_price_list_id
      ? priceListShowRoute(onlineQuickActions.suggested_price_list_id)
      : priceListsIndexRoute();
    const stockHref = createStockAdjustmentRoute(
      onlineQuickActions.online_warehouse_id
        ? { query: { warehouse_id: onlineQuickActions.online_warehouse_id } }
        : undefined,
    );

    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex cursor-pointer items-center focus:outline-none"
            title="Ver requisitos pendientes para la tienda online"
          >
            <Badge
              variant="outline"
              className={
                isOutOfStock
                  ? 'gap-1 border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
                  : 'gap-1 border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20'
              }
            >
              <AlertCircle className="size-3" />
              {readiness.label}
            </Badge>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {isOutOfStock
                ? 'Visible en tienda, sin stock'
                : 'No aparece en la tienda online'}
            </p>
            <p className="text-xs text-muted-foreground">
              Requisitos pendientes para venderlo online:
            </p>
          </div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {readiness.missing_requirements.map((req) => (
              <li key={req}>{req}</li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5 pt-1">
            {!readiness.has_online_price && canManagePricing && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="justify-between"
              >
                <Link href={priceHref}>
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className="size-3.5" />
                    Asignar precio
                  </span>
                  <ExternalLink className="size-3" />
                </Link>
              </Button>
            )}
            {!readiness.has_online_price && !canManagePricing && (
              <p className="text-xs text-muted-foreground">
                La asignación de precios requiere permiso de Gerente o
                Administrador.
              </p>
            )}
            {!readiness.has_online_stock && canManageStock && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="justify-between"
              >
                <Link href={stockHref}>
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="size-3.5" />
                    Cargar stock inicial
                  </span>
                  <ExternalLink className="size-3" />
                </Link>
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    );
  };

  return (
    <>
      <Head title="Artículos" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <Heading
          title="Artículos"
          description="Administrá el catálogo único de artículos compartido por sucursales y canales."
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por descripción, código interno o de barras..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Button asChild>
            <Link href={createArticleRoute()}>
              <Plus className="mr-1.5 size-4" />
              Nuevo artículo
            </Link>
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-sidebar-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  column="internal_code"
                  label="Código interno"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-32"
                />
                <SortableTableHead
                  column="description"
                  label="Descripción"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="min-w-[200px]"
                />
                <SortableTableHead
                  column="category_name"
                  label="Categoría"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-44"
                />
                <SortableTableHead
                  column="brand_name"
                  label="Marca"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-32"
                />
                <SortableTableHead
                  column="unit_of_measure_name"
                  label="Unidad"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-24"
                />
                <TableHead className="w-20">IVA</TableHead>
                <SortableTableHead
                  column="status"
                  label="Estado"
                  currentColumn={sortColumn}
                  direction={sortDirection}
                  onSort={handleSort}
                  className="w-24"
                />
                <TableHead className="w-32">Tienda online</TableHead>
                <TableHead className="w-36 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredArticles.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-12 text-center text-muted-foreground"
                  >
                    No se encontraron artículos registrados.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedArticles.map((article) => (
                  <TableRow key={article.id}>
                    <TableCell className="font-medium">
                      {article.internal_code}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {article.image_url && (
                          <img
                            src={article.image_url}
                            alt={article.description}
                            className="size-8 shrink-0 rounded border border-border bg-background object-contain p-0.5"
                          />
                        )}
                        <span>{article.description}</span>
                      </div>
                    </TableCell>
                    <TableCell>{categoryPath(article.category_id)}</TableCell>
                    <TableCell>{article.brand_name ?? '—'}</TableCell>
                    <TableCell>{article.unit_of_measure_name}</TableCell>
                    <TableCell>
                      {article.vat_rate_percentage !== null &&
                      article.vat_rate_percentage !== undefined
                        ? `${article.vat_rate_percentage}%`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(article.status)}>
                        {article.status_label}
                      </Badge>
                    </TableCell>
                    <TableCell>{renderOnlineReadiness(article)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setManagingSuppliersArticle(article)}
                        aria-label={`Gestionar proveedores de ${article.description}`}
                        title="Proveedores"
                      >
                        <Truck className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(article)}
                        aria-label={`Editar ${article.description}`}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deactivate(article)}
                        disabled={article.status === 'inactive'}
                        aria-label={`Dar de baja ${article.description}`}
                        title={
                          article.status === 'inactive'
                            ? 'Ya está inactivo'
                            : 'Dar de baja (inactivar)'
                        }
                      >
                        <Ban className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <TablePagination
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          totalItems={filteredArticles.length}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
          entityName="artículos"
        />
      </div>
      <Dialog
        open={editingArticle !== null}
        onOpenChange={(open) => !open && setEditingArticle(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={submitEdit}>
            <DialogHeader>
              <DialogTitle>Editar artículo</DialogTitle>
            </DialogHeader>
            {formFields(editForm)}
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
            ? (articles.find((a) => a.id === managingSuppliersArticle.id) ??
              managingSuppliersArticle)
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
