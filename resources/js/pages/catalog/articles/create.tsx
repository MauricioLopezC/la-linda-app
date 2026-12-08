import { Head, Link, useForm } from '@inertiajs/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CircleDashed,
  ImagePlus,
  Info,
  Lock,
  Package,
  Plus,
  Store,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { store } from '@/actions/App/Http/Controllers/Catalog/ArticleController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import {
  create as articlesCreate,
  index as articlesIndex,
} from '@/routes/catalog/articles';
import type { BreadcrumbItem } from '@/types';

type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;
type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;
type VatRate = App.Data.Pricing.VatRateData;
type PriceList = App.Data.Pricing.PriceListData;
type Warehouse = App.Data.Inventory.WarehouseData;

type InitialPriceRow = {
  price_list_id: string;
  price: string;
};

type InitialStockRow = {
  warehouse_id: string;
  quantity: string;
};

type CreateArticleFormData = {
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
  initial_prices: InitialPriceRow[];
  initial_stocks: InitialStockRow[];
  initial_stock_notes: string;
};

type Props = {
  categories: Category[];
  brands: Brand[];
  unitsOfMeasure: UnitOfMeasure[];
  vatRates: VatRate[];
  priceLists: PriceList[];
  warehouses: Warehouse[];
  onlineApplicablePriceListIds: number[];
  hasActiveOnlineWarehouse: boolean;
};

const NO_BRAND = 'none';
const NO_SUBCATEGORY = 'none';

export default function CreateArticle({
  categories = [],
  brands = [],
  unitsOfMeasure = [],
  vatRates = [],
  priceLists = [],
  warehouses = [],
  onlineApplicablePriceListIds = [],
  hasActiveOnlineWarehouse = false,
}: Props) {
  const can = useCan();
  const canManagePricing = can('manage-pricing');
  const canManageStock = can('manage-stock');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<CreateArticleFormData>({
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
    initial_prices: [{ price_list_id: '', price: '' }],
    initial_stocks: [{ warehouse_id: '', quantity: '' }],
    initial_stock_notes: '',
  });

  const previewUrl = useMemo(
    () => (form.data.image ? URL.createObjectURL(form.data.image) : null),
    [form.data.image],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const rootCategories = useMemo(
    () => categories.filter((category) => !category.parent_id),
    [categories],
  );

  const subcategoriesOf = (rootId: string) =>
    categories.filter((category) => String(category.parent_id) === rootId);

  const resolvedCategoryId =
    form.data.subcategory_id && form.data.subcategory_id !== NO_SUBCATEGORY
      ? form.data.subcategory_id
      : form.data.category_id;

  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === resolvedCategoryId) ?? null,
    [categories, resolvedCategoryId],
  );

  const selectedUnit = useMemo(
    () =>
      unitsOfMeasure.find(
        (u) => String(u.id) === form.data.unit_of_measure_id,
      ) ?? null,
    [unitsOfMeasure, form.data.unit_of_measure_id],
  );

  const onlinePriceListIdSet = useMemo(
    () => new Set(onlineApplicablePriceListIds),
    [onlineApplicablePriceListIds],
  );

  const onlineWarehouseIds = useMemo(
    () =>
      new Set(warehouses.filter((w) => w.is_online_channel).map((w) => w.id)),
    [warehouses],
  );

  const suggestedOnlinePriceList = useMemo(
    () => priceLists.find((pl) => onlinePriceListIdSet.has(pl.id)) ?? null,
    [priceLists, onlinePriceListIdSet],
  );

  const onlineWarehouse = useMemo(
    () => warehouses.find((w) => w.is_online_channel) ?? null,
    [warehouses],
  );

  const isArticleActive = form.data.status === 'active';
  const hasActiveCategory =
    selectedCategory === null ? true : selectedCategory.is_active;

  const hasValidOnlinePrice = useMemo(() => {
    if (!canManagePricing || !isArticleActive) {
      return false;
    }

    return form.data.initial_prices.some((row) => {
      const listId = Number(row.price_list_id);
      const price = Number(row.price);

      return (
        Number.isInteger(listId) &&
        onlinePriceListIdSet.has(listId) &&
        Number.isFinite(price) &&
        price > 0
      );
    });
  }, [
    canManagePricing,
    isArticleActive,
    form.data.initial_prices,
    onlinePriceListIdSet,
  ]);

  const hasValidOnlineStock = useMemo(() => {
    if (!canManageStock) {
      return false;
    }

    return form.data.initial_stocks.some((row) => {
      const warehouseId = Number(row.warehouse_id);
      const quantity = Number(row.quantity);

      return (
        Number.isInteger(warehouseId) &&
        onlineWarehouseIds.has(warehouseId) &&
        Number.isFinite(quantity) &&
        quantity > 0
      );
    });
  }, [canManageStock, form.data.initial_stocks, onlineWarehouseIds]);

  const willBeVisibleOnline =
    form.data.is_online_publishable &&
    isArticleActive &&
    hasActiveCategory &&
    hasValidOnlinePrice;

  const willBePurchasableOnline = willBeVisibleOnline && hasValidOnlineStock;

  const updatePriceRow = (
    index: number,
    field: keyof InitialPriceRow,
    value: string,
  ) => {
    form.setData(
      'initial_prices',
      form.data.initial_prices.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      ),
    );
  };

  const addPriceRow = () => {
    form.setData('initial_prices', [
      ...form.data.initial_prices,
      { price_list_id: '', price: '' },
    ]);
  };

  const removePriceRow = (index: number) => {
    const next = form.data.initial_prices.filter((_, idx) => idx !== index);
    form.setData(
      'initial_prices',
      next.length > 0 ? next : [{ price_list_id: '', price: '' }],
    );
  };

  const updateStockRow = (
    index: number,
    field: keyof InitialStockRow,
    value: string,
  ) => {
    form.setData(
      'initial_stocks',
      form.data.initial_stocks.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      ),
    );
  };

  const addStockRow = () => {
    form.setData('initial_stocks', [
      ...form.data.initial_stocks,
      { warehouse_id: '', quantity: '' },
    ]);
  };

  const removeStockRow = (index: number) => {
    const next = form.data.initial_stocks.filter((_, idx) => idx !== index);
    form.setData(
      'initial_stocks',
      next.length > 0 ? next : [{ warehouse_id: '', quantity: '' }],
    );
  };

  const fieldError = (key: string): string | undefined =>
    (form.errors as Record<string, string | undefined>)[key];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    form.transform((data) => {
      const filledPrices = canManagePricing
        ? data.initial_prices.filter(
            (row) => row.price_list_id.trim() !== '' || row.price.trim() !== '',
          )
        : [];

      const filledStocks = canManageStock
        ? data.initial_stocks.filter(
            (row) =>
              row.warehouse_id.trim() !== '' || row.quantity.trim() !== '',
          )
        : [];

      return {
        description: data.description,
        internal_code: data.internal_code,
        barcode: data.barcode,
        category_id: resolvedCategoryId,
        brand_id: data.brand_id === NO_BRAND ? '' : data.brand_id,
        unit_of_measure_id: data.unit_of_measure_id,
        vat_rate_id: data.vat_rate_id,
        status: data.status,
        is_online_publishable: data.is_online_publishable,
        ...(data.image ? { image: data.image } : {}),
        ...(filledPrices.length > 0 ? { initial_prices: filledPrices } : {}),
        ...(filledStocks.length > 0 ? { initial_stocks: filledStocks } : {}),
        ...(filledStocks.length > 0 && data.initial_stock_notes.trim() !== ''
          ? { initial_stock_notes: data.initial_stock_notes.trim() }
          : {}),
      };
    });

    form.post(store.url(), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        toast.success('Artículo creado correctamente');
      },
      onError: () => {
        toast.error('Revisá los datos del artículo');
      },
    });
  };

  return (
    <>
      <Head title="Nuevo artículo" />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Heading
            title="Nuevo artículo"
            description="Registrá el artículo en el catálogo y, opcionalmente, cargá su precio y stock inicial en un solo paso."
          />
          <Button variant="outline" asChild className="self-start sm:self-auto">
            <Link href={articlesIndex()}>
              <ArrowLeft className="mr-1.5 size-4" />
              Volver al listado
            </Link>
          </Button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3"
        >
          <div className="space-y-6 lg:col-span-2">
            {/* Sección 1: Datos básicos e imagen */}
            <Card>
              <CardHeader>
                <CardTitle>Datos del artículo</CardTitle>
                <CardDescription>
                  Información principal del catálogo compartido por sucursales y
                  tienda online.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="article-description">Descripción *</Label>
                  <Input
                    id="article-description"
                    value={form.data.description}
                    onChange={(event) =>
                      form.setData('description', event.target.value)
                    }
                    placeholder="Ej. Duraznos en Almíbar en Mitades Arcor Lata 820 g"
                    required
                  />
                  <InputError message={form.errors.description} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="article-internal-code">
                      Código interno *
                    </Label>
                    <Input
                      id="article-internal-code"
                      value={form.data.internal_code}
                      onChange={(event) =>
                        form.setData('internal_code', event.target.value)
                      }
                      required
                    />
                    <InputError message={form.errors.internal_code} />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="article-barcode">Código de barras</Label>
                    <Input
                      id="article-barcode"
                      value={form.data.barcode}
                      onChange={(event) =>
                        form.setData('barcode', event.target.value)
                      }
                    />
                    <InputError message={form.errors.barcode} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="article-category">Categoría *</Label>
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
                      <SelectTrigger id="article-category">
                        <SelectValue placeholder="Seleccioná una categoría" />
                      </SelectTrigger>
                      <SelectContent>
                        {rootCategories.map((category) => (
                          <SelectItem
                            key={category.id}
                            value={String(category.id)}
                          >
                            {category.name}
                            {!category.is_active ? ' (Inactiva)' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <InputError message={form.errors.category_id} />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="article-subcategory">Subcategoría</Label>
                    <Select
                      value={form.data.subcategory_id || NO_SUBCATEGORY}
                      onValueChange={(val) =>
                        form.setData(
                          'subcategory_id',
                          val === NO_SUBCATEGORY ? '' : val,
                        )
                      }
                      disabled={
                        subcategoriesOf(form.data.category_id).length === 0
                      }
                    >
                      <SelectTrigger id="article-subcategory">
                        <SelectValue placeholder="Sin subcategoría" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_SUBCATEGORY}>
                          Sin subcategoría
                        </SelectItem>
                        {subcategoriesOf(form.data.category_id).map(
                          (subcategory) => (
                            <SelectItem
                              key={subcategory.id}
                              value={String(subcategory.id)}
                            >
                              {subcategory.name}
                              {!subcategory.is_active ? ' (Inactiva)' : ''}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="article-brand">Marca</Label>
                    <Select
                      value={form.data.brand_id}
                      onValueChange={(val) => form.setData('brand_id', val)}
                    >
                      <SelectTrigger id="article-brand">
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
                    <Label htmlFor="article-unit">Unidad de medida *</Label>
                    <Select
                      value={form.data.unit_of_measure_id}
                      onValueChange={(val) =>
                        form.setData('unit_of_measure_id', val)
                      }
                    >
                      <SelectTrigger id="article-unit">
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

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="article-vat">
                      Alícuota de IVA {isArticleActive ? '*' : ''}
                    </Label>
                    <Select
                      value={form.data.vat_rate_id}
                      onValueChange={(val) => form.setData('vat_rate_id', val)}
                    >
                      <SelectTrigger id="article-vat">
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
                    <Label htmlFor="article-status">Estado *</Label>
                    <Select
                      value={form.data.status}
                      onValueChange={(val) => form.setData('status', val)}
                    >
                      <SelectTrigger id="article-status">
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

                <div className="rounded-lg border border-border bg-muted/20 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id="article-online"
                      checked={form.data.is_online_publishable}
                      onCheckedChange={(checked) =>
                        form.setData('is_online_publishable', checked === true)
                      }
                      className="mt-0.5"
                    />
                    <div className="grid gap-1">
                      <Label
                        htmlFor="article-online"
                        className="cursor-pointer font-medium"
                      >
                        Publicable en el canal online
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Para aparecer en la tienda online el artículo debe estar
                        activo, pertenecer a una categoría activa y tener precio
                        en una lista vigente (Online o General). Para poder
                        comprarse necesita stock en el depósito online.
                      </p>
                    </div>
                  </div>
                  <InputError message={form.errors.is_online_publishable} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="article-image">Imagen del producto</Label>
                  <input
                    ref={fileInputRef}
                    id="article-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      form.setData('image', file);
                    }}
                  />
                  {previewUrl ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={previewUrl}
                          alt="Vista previa"
                          className="size-14 shrink-0 rounded-md border border-border bg-background object-contain p-1"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {form.data.image?.name ?? 'Imagen seleccionada'}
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

                            form.setData('image', null);
                          }}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-muted/40 hover:text-foreground"
                    >
                      <ImagePlus className="size-4" />
                      <span>
                        Seleccionar imagen (JPG, PNG o WebP, máx. 5 MB)
                      </span>
                    </button>
                  )}
                  <InputError message={form.errors.image} />
                </div>
              </CardContent>
            </Card>

            {/* Sección 2: Precio inicial (solo si tiene manage-pricing) */}
            {canManagePricing && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Tag className="size-4 text-muted-foreground" />
                      <CardTitle>Precio inicial</CardTitle>
                      <Badge variant="outline">Opcional</Badge>
                    </div>
                    {suggestedOnlinePriceList &&
                      isArticleActive &&
                      !form.data.initial_prices.some(
                        (row) =>
                          row.price_list_id ===
                          String(suggestedOnlinePriceList.id),
                      ) && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const emptyIdx = form.data.initial_prices.findIndex(
                              (r) => r.price_list_id === '' && r.price === '',
                            );

                            if (emptyIdx >= 0) {
                              updatePriceRow(
                                emptyIdx,
                                'price_list_id',
                                String(suggestedOnlinePriceList.id),
                              );
                            } else {
                              form.setData('initial_prices', [
                                ...form.data.initial_prices,
                                {
                                  price_list_id: String(
                                    suggestedOnlinePriceList.id,
                                  ),
                                  price: '',
                                },
                              ]);
                            }
                          }}
                        >
                          Usar {suggestedOnlinePriceList.name}
                        </Button>
                      )}
                  </div>
                  <CardDescription>
                    Asigná el precio de venta en una o más listas activas. Para
                    habilitar la visibilidad en la tienda online elegí una lista
                    vigente de canal Online o General.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!isArticleActive ? (
                    <Alert>
                      <Info className="size-4" />
                      <AlertTitle>Artículo inactivo</AlertTitle>
                      <AlertDescription>
                        No se pueden asignar precios iniciales mientras el
                        estado del artículo sea Inactivo.
                      </AlertDescription>
                    </Alert>
                  ) : priceLists.length === 0 ? (
                    <Alert>
                      <AlertCircle className="size-4" />
                      <AlertTitle>Sin listas de precios activas</AlertTitle>
                      <AlertDescription>
                        Todavía no hay listas de precios activas configuradas.
                        Podés crear el artículo y cargar su precio más adelante.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {form.data.initial_prices.map((row, index) => {
                          const selectedOtherIds = new Set(
                            form.data.initial_prices
                              .filter((_, idx) => idx !== index)
                              .map((r) => r.price_list_id)
                              .filter(Boolean),
                          );

                          return (
                            <div
                              key={index}
                              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_180px_auto]"
                            >
                              <div className="grid gap-1.5">
                                <Label htmlFor={`initial-price-list-${index}`}>
                                  Lista de precios
                                </Label>
                                <Select
                                  value={row.price_list_id}
                                  onValueChange={(val) =>
                                    updatePriceRow(index, 'price_list_id', val)
                                  }
                                >
                                  <SelectTrigger
                                    id={`initial-price-list-${index}`}
                                  >
                                    <SelectValue placeholder="Seleccioná una lista" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {priceLists.map((pl) => (
                                      <SelectItem
                                        key={pl.id}
                                        value={String(pl.id)}
                                        disabled={selectedOtherIds.has(
                                          String(pl.id),
                                        )}
                                      >
                                        {pl.name}
                                        {onlinePriceListIdSet.has(pl.id)
                                          ? ' · Tienda online'
                                          : pl.channel_label
                                            ? ` · ${pl.channel_label}`
                                            : ` · ${pl.scope_label}`}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <InputError
                                  message={fieldError(
                                    `initial_prices.${index}.price_list_id`,
                                  )}
                                />
                              </div>

                              <div className="grid gap-1.5">
                                <Label htmlFor={`initial-price-value-${index}`}>
                                  Precio ($)
                                </Label>
                                <Input
                                  id={`initial-price-value-${index}`}
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  placeholder="0.00"
                                  value={row.price}
                                  onChange={(event) =>
                                    updatePriceRow(
                                      index,
                                      'price',
                                      event.target.value,
                                    )
                                  }
                                />
                                <InputError
                                  message={fieldError(
                                    `initial_prices.${index}.price`,
                                  )}
                                />
                              </div>

                              <div className="pt-6">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Quitar fila de precio"
                                  onClick={() => removePriceRow(index)}
                                  disabled={
                                    form.data.initial_prices.length === 1 &&
                                    row.price_list_id === '' &&
                                    row.price === ''
                                  }
                                >
                                  <Trash2 className="size-4 text-muted-foreground" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <InputError message={fieldError('initial_prices')} />

                      {form.data.initial_prices.length < priceLists.length && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addPriceRow}
                        >
                          <Plus className="mr-1.5 size-3.5" />
                          Agregar otra lista de precios
                        </Button>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Sección 3: Stock inicial (solo si tiene manage-stock) */}
            {canManageStock && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="size-4 text-muted-foreground" />
                      <CardTitle>Stock inicial</CardTitle>
                      <Badge variant="outline">Opcional</Badge>
                    </div>
                    {onlineWarehouse &&
                      !form.data.initial_stocks.some(
                        (row) =>
                          row.warehouse_id === String(onlineWarehouse.id),
                      ) && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const emptyIdx = form.data.initial_stocks.findIndex(
                              (r) => r.warehouse_id === '' && r.quantity === '',
                            );

                            if (emptyIdx >= 0) {
                              updateStockRow(
                                emptyIdx,
                                'warehouse_id',
                                String(onlineWarehouse.id),
                              );
                            } else {
                              form.setData('initial_stocks', [
                                ...form.data.initial_stocks,
                                {
                                  warehouse_id: String(onlineWarehouse.id),
                                  quantity: '',
                                },
                              ]);
                            }
                          }}
                        >
                          Usar {onlineWarehouse.name}
                        </Button>
                      )}
                  </div>
                  <CardDescription>
                    Registra automáticamente un movimiento de carga inicial para
                    abrir el kardex del artículo en los depósitos seleccionados.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {warehouses.length === 0 ? (
                    <Alert>
                      <AlertCircle className="size-4" />
                      <AlertTitle>Sin depósitos activos</AlertTitle>
                      <AlertDescription>
                        No hay depósitos activos disponibles para registrar
                        carga inicial.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {form.data.initial_stocks.map((row, index) => {
                          const selectedOtherIds = new Set(
                            form.data.initial_stocks
                              .filter((_, idx) => idx !== index)
                              .map((r) => r.warehouse_id)
                              .filter(Boolean),
                          );
                          const allowsDecimals =
                            selectedUnit?.allows_decimal_quantity ?? true;

                          return (
                            <div
                              key={index}
                              className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_180px_auto]"
                            >
                              <div className="grid gap-1.5">
                                <Label htmlFor={`initial-stock-wh-${index}`}>
                                  Depósito
                                </Label>
                                <Select
                                  value={row.warehouse_id}
                                  onValueChange={(val) =>
                                    updateStockRow(index, 'warehouse_id', val)
                                  }
                                >
                                  <SelectTrigger
                                    id={`initial-stock-wh-${index}`}
                                  >
                                    <SelectValue placeholder="Seleccioná un depósito" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {warehouses.map((wh) => (
                                      <SelectItem
                                        key={wh.id}
                                        value={String(wh.id)}
                                        disabled={selectedOtherIds.has(
                                          String(wh.id),
                                        )}
                                      >
                                        {wh.name} ({wh.branch_name})
                                        {wh.is_online_channel
                                          ? ' · Canal online'
                                          : ''}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <InputError
                                  message={fieldError(
                                    `initial_stocks.${index}.warehouse_id`,
                                  )}
                                />
                              </div>

                              <div className="grid gap-1.5">
                                <Label htmlFor={`initial-stock-qty-${index}`}>
                                  Cantidad
                                  {selectedUnit
                                    ? ` (${selectedUnit.abbreviation})`
                                    : ''}
                                </Label>
                                <Input
                                  id={`initial-stock-qty-${index}`}
                                  type="number"
                                  min={allowsDecimals ? '0.001' : '1'}
                                  step={allowsDecimals ? '0.001' : '1'}
                                  placeholder={allowsDecimals ? '0.000' : '0'}
                                  value={row.quantity}
                                  onChange={(event) =>
                                    updateStockRow(
                                      index,
                                      'quantity',
                                      event.target.value,
                                    )
                                  }
                                />
                                <InputError
                                  message={fieldError(
                                    `initial_stocks.${index}.quantity`,
                                  )}
                                />
                              </div>

                              <div className="pt-6">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Quitar fila de stock"
                                  onClick={() => removeStockRow(index)}
                                  disabled={
                                    form.data.initial_stocks.length === 1 &&
                                    row.warehouse_id === '' &&
                                    row.quantity === ''
                                  }
                                >
                                  <Trash2 className="size-4 text-muted-foreground" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {selectedUnit && (
                        <p className="text-xs text-muted-foreground">
                          Unidad seleccionada:{' '}
                          <strong>{selectedUnit.name}</strong> (
                          {selectedUnit.allows_decimal_quantity
                            ? 'admite decimales'
                            : 'solo cantidades enteras'}
                          ).
                        </p>
                      )}

                      <InputError message={fieldError('initial_stocks')} />

                      {form.data.initial_stocks.length < warehouses.length && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addStockRow}
                        >
                          <Plus className="mr-1.5 size-3.5" />
                          Agregar otro depósito
                        </Button>
                      )}

                      <div className="grid gap-1.5 pt-1">
                        <Label htmlFor="initial-stock-notes">
                          Observaciones de carga inicial (opcional)
                        </Label>
                        <Input
                          id="initial-stock-notes"
                          value={form.data.initial_stock_notes}
                          onChange={(event) =>
                            form.setData(
                              'initial_stock_notes',
                              event.target.value,
                            )
                          }
                          placeholder="Carga inicial desde alta de artículo"
                        />
                        <InputError message={form.errors.initial_stock_notes} />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Columna lateral: resumen de visibilidad online + acciones */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Store className="size-4 text-muted-foreground" />
                  <CardTitle className="text-base">
                    Visibilidad en Tienda Online
                  </CardTitle>
                </div>
                <CardDescription>
                  Estado estimado al guardar este artículo.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!form.data.is_online_publishable ? (
                  <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                    El artículo se guardará como{' '}
                    <strong className="text-foreground">no publicable</strong> y
                    solo estará disponible para operación interna.
                  </div>
                ) : willBePurchasableOnline ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
                    <strong>Listo para la tienda online:</strong> aparecerá en{' '}
                    <code>/tienda</code> con precio vigente y stock disponible.
                  </div>
                ) : willBeVisibleOnline ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                    <strong>Visible pero sin stock:</strong> aparecerá en{' '}
                    <code>/tienda</code> marcado como agotado hasta cargar stock
                    en el depósito online.
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
                    <strong>Aún no aparecerá en la tienda:</strong> completá los
                    requisitos pendientes abajo o hacelo luego desde el listado.
                  </div>
                )}

                <Separator />

                <ul className="space-y-2.5 text-sm">
                  <ReadinessItem
                    ok={form.data.is_online_publishable}
                    label="Marcado como publicable online"
                  />
                  <ReadinessItem ok={isArticleActive} label="Estado activo" />
                  <ReadinessItem
                    ok={hasActiveCategory}
                    label={
                      selectedCategory
                        ? hasActiveCategory
                          ? 'Categoría activa'
                          : 'La categoría seleccionada está inactiva'
                        : 'Categoría activa (al seleccionar)'
                    }
                  />
                  <ReadinessItem
                    ok={hasValidOnlinePrice}
                    locked={!canManagePricing}
                    label={
                      !canManagePricing
                        ? 'Precio vigente Online/General (requiere permiso de precios)'
                        : onlineApplicablePriceListIds.length === 0
                          ? 'No hay lista vigente Online o General'
                          : 'Precio en lista vigente (Online o General)'
                    }
                  />
                  <ReadinessItem
                    ok={hasValidOnlineStock}
                    locked={!canManageStock}
                    label={
                      !canManageStock
                        ? 'Stock en depósito online (requiere permiso de stock)'
                        : !hasActiveOnlineWarehouse
                          ? 'No hay un depósito online activo'
                          : 'Stock inicial en depósito online'
                    }
                  />
                </ul>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={form.processing}
                className="w-full"
              >
                {form.processing ? 'Guardando...' : 'Guardar artículo'}
              </Button>
              <Button variant="outline" asChild className="w-full">
                <Link href={articlesIndex()}>Cancelar</Link>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}

function ReadinessItem({
  ok,
  locked = false,
  label,
}: {
  ok: boolean;
  locked?: boolean;
  label: string;
}) {
  return (
    <li className="flex items-start gap-2">
      {ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      ) : locked ? (
        <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      ) : (
        <CircleDashed className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
      )}
      <span className={ok ? 'text-foreground' : 'text-muted-foreground'}>
        {label}
      </span>
    </li>
  );
}

CreateArticle.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Artículos', href: articlesIndex() },
    { title: 'Nuevo artículo', href: articlesCreate() },
  ] satisfies BreadcrumbItem[],
};
