import { Head, Link, useForm } from '@inertiajs/react';
import {
  AlertCircle,
  ArrowLeft,
  Info,
  Package,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { useMemo } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import {
  create as articlesCreate,
  index as articlesIndex,
} from '@/routes/catalog/articles';
import type { BreadcrumbItem } from '@/types';
import ArticleGeneralFields, {
  NO_BRAND,
  NO_SUBCATEGORY,
} from './components/article-general-fields';
import OnlineReadinessCard from './components/online-readiness-card';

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
            <ArticleGeneralFields
              data={form.data}
              errors={form.errors}
              onPatch={(patch) =>
                form.setData((prev) => ({
                  ...prev,
                  ...patch,
                }))
              }
              categories={categories}
              brands={brands}
              unitsOfMeasure={unitsOfMeasure}
              vatRates={vatRates}
            />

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
            <OnlineReadinessCard
              mode="create"
              isOnlinePublishable={form.data.is_online_publishable}
              isArticleActive={isArticleActive}
              selectedCategory={selectedCategory}
              hasValidOnlinePrice={hasValidOnlinePrice}
              hasValidOnlineStock={hasValidOnlineStock}
              canManagePricing={canManagePricing}
              canManageStock={canManageStock}
              hasApplicableOnlinePriceList={
                onlineApplicablePriceListIds.length > 0
              }
              hasActiveOnlineWarehouse={hasActiveOnlineWarehouse}
            />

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

CreateArticle.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Artículos', href: articlesIndex() },
    { title: 'Nuevo artículo', href: articlesCreate() },
  ] satisfies BreadcrumbItem[],
};
