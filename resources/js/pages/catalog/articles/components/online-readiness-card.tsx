import { CheckCircle2, CircleDashed, Lock, Store } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

type Category = App.Data.Catalog.CategoryData;

type Props = {
  mode: 'create' | 'edit';
  isOnlinePublishable: boolean;
  isArticleActive: boolean;
  selectedCategory: Category | null;
  hasValidOnlinePrice: boolean;
  hasValidOnlineStock: boolean;
  canManagePricing: boolean;
  canManageStock: boolean;
  hasApplicableOnlinePriceList: boolean;
  hasActiveOnlineWarehouse: boolean;
};

export default function OnlineReadinessCard({
  mode,
  isOnlinePublishable,
  isArticleActive,
  selectedCategory,
  hasValidOnlinePrice,
  hasValidOnlineStock,
  canManagePricing,
  canManageStock,
  hasApplicableOnlinePriceList,
  hasActiveOnlineWarehouse,
}: Props) {
  const hasActiveCategory =
    selectedCategory === null ? true : selectedCategory.is_active;

  const willBeVisibleOnline =
    isOnlinePublishable &&
    isArticleActive &&
    hasActiveCategory &&
    hasValidOnlinePrice;

  const willBePurchasableOnline = willBeVisibleOnline && hasValidOnlineStock;

  return (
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
        {!isOnlinePublishable ? (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            El artículo se guardará como{' '}
            <strong className="text-foreground">no publicable</strong> y solo
            estará disponible para operación interna.
          </div>
        ) : willBePurchasableOnline ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
            <strong>Listo para la tienda online:</strong> aparecerá en{' '}
            <code>/tienda</code> con precio vigente y stock disponible.
          </div>
        ) : willBeVisibleOnline ? (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
            <strong>Visible pero sin stock:</strong> aparecerá en{' '}
            <code>/tienda</code> marcado como agotado hasta cargar stock en el
            depósito online.
          </div>
        ) : (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
            <strong>Aún no aparecerá en la tienda:</strong> completá los
            requisitos pendientes abajo
            {mode === 'create' ? ' o hacelo luego desde el listado' : ''}.
          </div>
        )}

        <Separator />

        <ul className="space-y-2.5 text-sm">
          <ReadinessItem
            ok={isOnlinePublishable}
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
            locked={!canManagePricing && !hasValidOnlinePrice}
            label={
              !canManagePricing
                ? hasValidOnlinePrice
                  ? 'Precio en lista vigente (Online o General)'
                  : 'Precio vigente Online/General (requiere permiso de precios)'
                : !hasApplicableOnlinePriceList
                  ? 'No hay lista vigente Online o General'
                  : 'Precio en lista vigente (Online o General)'
            }
          />
          <ReadinessItem
            ok={hasValidOnlineStock}
            locked={!canManageStock && !hasValidOnlineStock}
            label={
              !canManageStock
                ? hasValidOnlineStock
                  ? 'Stock disponible en depósito online'
                  : 'Stock en depósito online (requiere permiso de stock)'
                : !hasActiveOnlineWarehouse
                  ? 'No hay un depósito online activo'
                  : mode === 'create'
                    ? 'Stock inicial en depósito online'
                    : 'Stock disponible en depósito online'
            }
          />
        </ul>
      </CardContent>
    </Card>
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
