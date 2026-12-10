import { Head, Link, useForm } from '@inertiajs/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  History,
  Info,
  Package,
  Tag,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { update } from '@/actions/App/Http/Controllers/Catalog/ArticleController';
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
import { useCan } from '@/hooks/use-can';
import { panel } from '@/routes';
import { index as articlesIndex } from '@/routes/catalog/articles';
import { create as createStockAdjustmentRoute } from '@/routes/inventory/adjustments';
import { index as stockMovementsIndexRoute } from '@/routes/inventory/movements';
import type { BreadcrumbItem } from '@/types';
import ArticleGeneralFields, {
  NO_BRAND,
  NO_SUBCATEGORY,
} from './components/article-general-fields';
import OnlineReadinessCard from './components/online-readiness-card';

type Article = App.Data.Catalog.ArticleData;
type ArticlePriceEntry = App.Data.Catalog.ArticlePriceEntryData;
type ArticleWarehouseStock = App.Data.Catalog.ArticleWarehouseStockData;
type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;
type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;
type VatRate = App.Data.Pricing.VatRateData;
type PriceList = App.Data.Pricing.PriceListData;

type EditArticleFormData = {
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
  prices_by_list: Record<string, string>;
};

type Props = {
  article: Article;
  categories: Category[];
  brands: Brand[];
  unitsOfMeasure: UnitOfMeasure[];
  vatRates: VatRate[];
  priceLists: PriceList[];
  articlePrices: ArticlePriceEntry[];
  warehouseStocks: ArticleWarehouseStock[];
  onlineApplicablePriceListIds: number[];
  hasActiveOnlineWarehouse: boolean;
};

function formatStockQuantity(
  quantity: number,
  allowsDecimals: boolean,
): string {
  if (!allowsDecimals) {
    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 0,
    }).format(quantity);
  }

  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(quantity);
}

export default function EditArticle({
  article,
  categories = [],
  brands = [],
  unitsOfMeasure = [],
  vatRates = [],
  priceLists = [],
  articlePrices = [],
  warehouseStocks = [],
  onlineApplicablePriceListIds = [],
  hasActiveOnlineWarehouse = false,
}: Props) {
  const can = useCan();
  const canManagePricing = can('manage-pricing');
  const canManageStock = can('manage-stock');

  const initialCategory = categories.find((c) => c.id === article.category_id);
  const initialRootId = initialCategory?.parent_id
    ? String(initialCategory.parent_id)
    : String(article.category_id);
  const initialSubcategoryId = initialCategory?.parent_id
    ? String(article.category_id)
    : '';

  const initialPricesByList = useMemo(() => {
    const map: Record<string, string> = {};

    for (const pl of priceLists) {
      map[String(pl.id)] = '';
    }

    for (const entry of articlePrices) {
      map[String(entry.price_list_id)] = String(entry.price);
    }

    return map;
  }, [priceLists, articlePrices]);

  const form = useForm<EditArticleFormData>({
    description: article.description,
    internal_code: article.internal_code,
    barcode: article.barcode ?? '',
    category_id: initialRootId,
    subcategory_id: initialSubcategoryId,
    brand_id: article.brand_id ? String(article.brand_id) : NO_BRAND,
    unit_of_measure_id: String(article.unit_of_measure_id),
    vat_rate_id: article.vat_rate_id ? String(article.vat_rate_id) : '',
    status: article.status,
    is_online_publishable: article.is_online_publishable,
    image: null,
    remove_image: false,
    prices_by_list: initialPricesByList,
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

  const isArticleActive = form.data.status === 'active';

  const hasValidOnlinePrice = useMemo(() => {
    if (!isArticleActive) {
      return false;
    }

    if (!canManagePricing) {
      return article.online_readiness?.has_online_price ?? false;
    }

    return priceLists.some((pl) => {
      if (!onlinePriceListIdSet.has(pl.id)) {
        return false;
      }

      const raw = form.data.prices_by_list[String(pl.id)] ?? '';
      const price = Number(raw);

      return raw.trim() !== '' && Number.isFinite(price) && price > 0;
    });
  }, [
    isArticleActive,
    canManagePricing,
    article.online_readiness?.has_online_price,
    priceLists,
    onlinePriceListIdSet,
    form.data.prices_by_list,
  ]);

  const hasValidOnlineStock =
    article.online_readiness?.has_online_stock ?? false;

  const submittedPriceRows = useMemo(
    () =>
      priceLists
        .map((pl) => ({
          price_list_id: String(pl.id),
          price: (form.data.prices_by_list[String(pl.id)] ?? '').trim(),
        }))
        .filter((row) => row.price !== ''),
    [priceLists, form.data.prices_by_list],
  );

  const submittedIndexByListId = useMemo(() => {
    const map = new Map<number, number>();
    submittedPriceRows.forEach((row, index) => {
      map.set(Number(row.price_list_id), index);
    });

    return map;
  }, [submittedPriceRows]);

  const fieldError = (key: string): string | undefined =>
    (form.errors as Record<string, string | undefined>)[key];

  const updateListPrice = (priceListId: number, value: string) => {
    form.setData('prices_by_list', {
      ...form.data.prices_by_list,
      [String(priceListId)]: value,
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    form.transform((data) => {
      const shouldSyncPrices = canManagePricing && data.status === 'active';
      const filledPrices = shouldSyncPrices
        ? priceLists
            .map((pl) => ({
              price_list_id: String(pl.id),
              price: (data.prices_by_list[String(pl.id)] ?? '').trim(),
            }))
            .filter((row) => row.price !== '')
        : [];

      return {
        _method: 'put',
        description: data.description,
        internal_code: data.internal_code,
        barcode: data.barcode,
        category_id: resolvedCategoryId,
        brand_id: data.brand_id === NO_BRAND ? '' : data.brand_id,
        unit_of_measure_id: data.unit_of_measure_id,
        vat_rate_id: data.vat_rate_id,
        status: data.status,
        is_online_publishable: data.is_online_publishable,
        remove_image: data.remove_image,
        ...(data.image ? { image: data.image } : {}),
        ...(shouldSyncPrices
          ? {
              sync_prices: true,
              prices: filledPrices,
            }
          : {}),
      };
    });

    form.post(update.url({ article: article.id }), {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        toast.success('Artículo actualizado correctamente');
      },
      onError: () => {
        toast.error('Revisá los datos del artículo');
      },
    });
  };

  const allowsDecimals = selectedUnit?.allows_decimal_quantity ?? false;
  const unitAbbreviation =
    selectedUnit?.abbreviation ?? article.unit_of_measure_name;

  return (
    <>
      <Head title={`Editar ${article.description}`} />
      <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Heading
            title="Editar artículo"
            description={`${article.internal_code} · ${article.description}`}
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
              existingImageUrl={article.image_url}
            />

            {/* Sección 2: Precios en listas activas (solo si tiene manage-pricing) */}
            {canManagePricing && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Tag className="size-4 text-muted-foreground" />
                    <CardTitle>Precios en listas activas</CardTitle>
                  </div>
                  <CardDescription>
                    Editá el precio vigente del artículo en cada lista activa o
                    dejalo vacío para quitarlo de esa lista.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!isArticleActive ? (
                    <Alert>
                      <Info className="size-4" />
                      <AlertTitle>Artículo inactivo</AlertTitle>
                      <AlertDescription>
                        No se pueden asignar ni modificar precios mientras el
                        estado del artículo sea Inactivo. Los precios previos se
                        conservarán sin cambios.
                      </AlertDescription>
                    </Alert>
                  ) : priceLists.length === 0 ? (
                    <Alert>
                      <AlertCircle className="size-4" />
                      <AlertTitle>Sin listas de precios activas</AlertTitle>
                      <AlertDescription>
                        Todavía no hay listas de precios activas configuradas.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <div className="divide-y divide-border rounded-lg border border-border">
                        {priceLists.map((pl) => {
                          const value =
                            form.data.prices_by_list[String(pl.id)] ?? '';
                          const isOnlineList = onlinePriceListIdSet.has(pl.id);
                          const submittedIndex = submittedIndexByListId.get(
                            pl.id,
                          );
                          const rowError =
                            submittedIndex !== undefined
                              ? fieldError(`prices.${submittedIndex}.price`)
                              : undefined;

                          return (
                            <div
                              key={pl.id}
                              className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Label
                                    htmlFor={`article-price-${pl.id}`}
                                    className="font-medium"
                                  >
                                    {pl.name}
                                  </Label>
                                  {isOnlineList ? (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                    >
                                      Tienda online
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary">
                                      {pl.channel_label ?? pl.scope_label}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {pl.scope_label} · {pl.validity_status_label}
                                </p>
                              </div>

                              <div className="flex flex-col items-stretch sm:items-end">
                                <div className="flex items-center gap-1.5">
                                  <div className="relative w-full sm:w-40">
                                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                                      $
                                    </span>
                                    <Input
                                      id={`article-price-${pl.id}`}
                                      type="number"
                                      min="0.01"
                                      step="0.01"
                                      placeholder="Sin precio"
                                      value={value}
                                      onChange={(event) =>
                                        updateListPrice(
                                          pl.id,
                                          event.target.value,
                                        )
                                      }
                                      className="pl-7 text-right"
                                    />
                                  </div>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Quitar precio de ${pl.name}`}
                                    title="Quitar precio"
                                    disabled={value.trim() === ''}
                                    onClick={() => updateListPrice(pl.id, '')}
                                  >
                                    <X className="size-4 text-muted-foreground" />
                                  </Button>
                                </div>
                                <InputError message={rowError} />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <InputError message={fieldError('prices')} />
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Sección 3: Stock por depósito (solo lectura + accesos directos) */}
            {canManageStock && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Package className="size-4 text-muted-foreground" />
                    <CardTitle>Stock por depósito</CardTitle>
                  </div>
                  <CardDescription>
                    Existencias actuales de solo lectura. El stock se modifica
                    únicamente mediante movimientos auditables (ajustes, compras
                    o ventas).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {warehouseStocks.length === 0 ? (
                    <Alert>
                      <AlertCircle className="size-4" />
                      <AlertTitle>Sin depósitos activos</AlertTitle>
                      <AlertDescription>
                        No hay depósitos activos configurados en el sistema.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border">
                      {warehouseStocks.map((ws) => (
                        <div
                          key={ws.warehouse_id}
                          className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium">
                                {ws.warehouse_name}
                              </span>
                              {ws.is_online_channel && (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                >
                                  Canal online
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {ws.branch_name}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                            <span
                              className={
                                ws.quantity > 0
                                  ? 'text-sm font-semibold tabular-nums'
                                  : 'text-sm font-medium text-muted-foreground tabular-nums'
                              }
                            >
                              {formatStockQuantity(ws.quantity, allowsDecimals)}{' '}
                              {unitAbbreviation}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <Button variant="outline" size="sm" asChild>
                                <Link
                                  href={createStockAdjustmentRoute({
                                    query: { warehouse_id: ws.warehouse_id },
                                  })}
                                >
                                  <ArrowUpDown className="mr-1.5 size-3.5" />
                                  Ajustar
                                </Link>
                              </Button>
                              <Button variant="ghost" size="sm" asChild>
                                <Link
                                  href={stockMovementsIndexRoute({
                                    query: {
                                      article_id: article.id,
                                      warehouse_id: ws.warehouse_id,
                                    },
                                  })}
                                >
                                  <History className="mr-1.5 size-3.5" />
                                  Kardex
                                </Link>
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Columna lateral: resumen de visibilidad online + acciones */}
          <div className="space-y-4 lg:sticky lg:top-6">
            <OnlineReadinessCard
              mode="edit"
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
                {form.processing ? 'Guardando...' : 'Guardar cambios'}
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

EditArticle.layout = {
  breadcrumbs: [
    { title: 'Inicio', href: panel() },
    { title: 'Artículos', href: articlesIndex() },
    { title: 'Editar artículo', href: '#' },
  ] satisfies BreadcrumbItem[],
};
