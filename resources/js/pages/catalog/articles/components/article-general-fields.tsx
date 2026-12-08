import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import InputError from '@/components/input-error';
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

type Category = App.Data.Catalog.CategoryData;
type Brand = App.Data.Catalog.BrandData;
type UnitOfMeasure = App.Data.Catalog.UnitOfMeasureData;
type VatRate = App.Data.Pricing.VatRateData;

export const NO_BRAND = 'none';
export const NO_SUBCATEGORY = 'none';

export type ArticleGeneralFormFields = {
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
  remove_image?: boolean;
};

type Props = {
  data: ArticleGeneralFormFields;
  errors: Partial<Record<keyof ArticleGeneralFormFields, string>>;
  onPatch: (patch: Partial<ArticleGeneralFormFields>) => void;
  categories: Category[];
  brands: Brand[];
  unitsOfMeasure: UnitOfMeasure[];
  vatRates: VatRate[];
  existingImageUrl?: string | null;
};

export default function ArticleGeneralFields({
  data,
  errors,
  onPatch,
  categories,
  brands,
  unitsOfMeasure,
  vatRates,
  existingImageUrl = null,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const localPreviewUrl = useMemo(
    () => (data.image ? URL.createObjectURL(data.image) : null),
    [data.image],
  );

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const previewUrl =
    localPreviewUrl ?? (!data.remove_image ? existingImageUrl : null);

  const rootCategories = useMemo(
    () => categories.filter((category) => !category.parent_id),
    [categories],
  );

  const subcategoriesOf = (rootId: string) =>
    categories.filter((category) => String(category.parent_id) === rootId);

  const isArticleActive = data.status === 'active';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del artículo</CardTitle>
        <CardDescription>
          Información principal del catálogo compartido por sucursales y tienda
          online.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="article-description">Descripción *</Label>
          <Input
            id="article-description"
            value={data.description}
            onChange={(event) => onPatch({ description: event.target.value })}
            placeholder="Ej. Duraznos en Almíbar en Mitades Arcor Lata 820 g"
            required
          />
          <InputError message={errors.description} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="article-internal-code">Código interno *</Label>
            <Input
              id="article-internal-code"
              value={data.internal_code}
              onChange={(event) =>
                onPatch({ internal_code: event.target.value })
              }
              required
            />
            <InputError message={errors.internal_code} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-barcode">Código de barras</Label>
            <Input
              id="article-barcode"
              value={data.barcode}
              onChange={(event) => onPatch({ barcode: event.target.value })}
            />
            <InputError message={errors.barcode} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="article-category">Categoría *</Label>
            <Select
              value={data.category_id}
              onValueChange={(val) =>
                onPatch({
                  category_id: val,
                  subcategory_id: '',
                })
              }
            >
              <SelectTrigger id="article-category">
                <SelectValue placeholder="Seleccioná una categoría" />
              </SelectTrigger>
              <SelectContent>
                {rootCategories.map((category) => (
                  <SelectItem key={category.id} value={String(category.id)}>
                    {category.name}
                    {!category.is_active ? ' (Inactiva)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <InputError message={errors.category_id} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-subcategory">Subcategoría</Label>
            <Select
              value={data.subcategory_id || NO_SUBCATEGORY}
              onValueChange={(val) =>
                onPatch({
                  subcategory_id: val === NO_SUBCATEGORY ? '' : val,
                })
              }
              disabled={subcategoriesOf(data.category_id).length === 0}
            >
              <SelectTrigger id="article-subcategory">
                <SelectValue placeholder="Sin subcategoría" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_SUBCATEGORY}>Sin subcategoría</SelectItem>
                {subcategoriesOf(data.category_id).map((subcategory) => (
                  <SelectItem
                    key={subcategory.id}
                    value={String(subcategory.id)}
                  >
                    {subcategory.name}
                    {!subcategory.is_active ? ' (Inactiva)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="article-brand">Marca</Label>
            <Select
              value={data.brand_id}
              onValueChange={(val) => onPatch({ brand_id: val })}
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
            <InputError message={errors.brand_id} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-unit">Unidad de medida *</Label>
            <Select
              value={data.unit_of_measure_id}
              onValueChange={(val) => onPatch({ unit_of_measure_id: val })}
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
            <InputError message={errors.unit_of_measure_id} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="article-vat">
              Alícuota de IVA {isArticleActive ? '*' : ''}
            </Label>
            <Select
              value={data.vat_rate_id}
              onValueChange={(val) => onPatch({ vat_rate_id: val })}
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
            <InputError message={errors.vat_rate_id} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-status">Estado *</Label>
            <Select
              value={data.status}
              onValueChange={(val) => onPatch({ status: val })}
            >
              <SelectTrigger id="article-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Activo</SelectItem>
                <SelectItem value="inactive">Inactivo</SelectItem>
              </SelectContent>
            </Select>
            <InputError message={errors.status} />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-3.5">
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="article-online"
              checked={data.is_online_publishable}
              onCheckedChange={(checked) =>
                onPatch({ is_online_publishable: checked === true })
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
                Para aparecer en la tienda online el artículo debe estar activo,
                pertenecer a una categoría activa y tener precio en una lista
                vigente (Online o General). Para poder comprarse necesita stock
                en el depósito online.
              </p>
            </div>
          </div>
          <InputError message={errors.is_online_publishable} />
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
              onPatch({
                image: file,
                remove_image: false,
              });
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
                    {data.image?.name ?? 'Imagen actual'}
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

                    onPatch({
                      image: null,
                      remove_image: existingImageUrl !== null,
                    });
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
              <span>Seleccionar imagen (JPG, PNG o WebP, máx. 5 MB)</span>
            </button>
          )}
          <InputError message={errors.image} />
        </div>
      </CardContent>
    </Card>
  );
}
