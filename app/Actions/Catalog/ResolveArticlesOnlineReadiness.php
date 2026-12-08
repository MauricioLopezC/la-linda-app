<?php

namespace App\Actions\Catalog;

use App\Actions\Ecommerce\ConsultOnlineCatalog;
use App\Actions\Ecommerce\GetOnlineAvailability;
use App\Data\Catalog\ArticleOnlineReadinessData;
use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use App\Models\Inventory\Warehouse;
use App\Models\Pricing\PriceListItem;
use Illuminate\Support\Collection;

class ResolveArticlesOnlineReadiness
{
    public function __construct(
        private readonly ConsultOnlineCatalog $consultOnlineCatalog,
        private readonly GetOnlineAvailability $getOnlineAvailability,
    ) {}

    /**
     * Resolve online visibility and readiness for a collection of articles without N+1 queries.
     *
     * @param  Collection<int, Article>  $articles
     * @return array<int, ArticleOnlineReadinessData>
     */
    public function execute(Collection $articles): array
    {
        if ($articles->isEmpty()) {
            return [];
        }

        $articleIds = $articles->pluck('id')->all();
        $applicableListIds = $this->consultOnlineCatalog->resolveApplicablePriceListIds(null);
        $hasOnlineWarehouse = Warehouse::query()->online()->active()->exists();

        /** @var array<int, bool> $pricedArticleIds */
        $pricedArticleIds = empty($applicableListIds)
            ? []
            : array_fill_keys(
                PriceListItem::query()
                    ->whereIn('price_list_id', $applicableListIds)
                    ->whereIn('article_id', $articleIds)
                    ->distinct()
                    ->pluck('article_id')
                    ->map(fn (mixed $id): int => (int) $id)
                    ->all(),
                true,
            );

        $availabilities = $this->getOnlineAvailability->forArticles($articleIds);

        $results = [];

        foreach ($articles as $article) {
            $isActive = $article->status === ArticleStatus::Active;
            $hasActiveCategory = $article->category->is_active;
            $hasOnlinePrice = isset($pricedArticleIds[$article->id]);
            $hasOnlineStock = isset($availabilities[$article->id]) && $availabilities[$article->id]->isAvailable;

            if (! $article->is_online_publishable) {
                $results[$article->id] = new ArticleOnlineReadinessData(
                    status: 'not_publishable',
                    label: 'No publicable',
                    is_visible_online: false,
                    is_purchasable_online: false,
                    has_online_price: $hasOnlinePrice,
                    has_online_stock: $hasOnlineStock,
                    has_active_category: $hasActiveCategory,
                    missing_requirements: [],
                );

                continue;
            }

            $missing = [];

            if (! $isActive) {
                $missing[] = 'El artículo está inactivo';
            }

            if (! $hasActiveCategory) {
                $missing[] = 'La categoría está inactiva';
            }

            if (! $hasOnlinePrice) {
                $missing[] = empty($applicableListIds)
                    ? 'No hay una lista de precios vigente (Online o General)'
                    : 'Falta precio en una lista vigente (Online o General)';
            }

            if (! $hasOnlineStock) {
                $missing[] = $hasOnlineWarehouse
                    ? 'Falta stock en el depósito online'
                    : 'No hay un depósito online activo';
            }

            $isVisible = $isActive && $hasActiveCategory && $hasOnlinePrice;
            $isPurchasable = $isVisible && $hasOnlineStock;

            if ($isPurchasable) {
                $status = 'visible';
                $label = 'Visible';
            } elseif ($isVisible) {
                $status = 'out_of_stock';
                $label = 'Sin stock';
            } else {
                $status = 'pending';
                $label = 'No visible';
            }

            $results[$article->id] = new ArticleOnlineReadinessData(
                status: $status,
                label: $label,
                is_visible_online: $isVisible,
                is_purchasable_online: $isPurchasable,
                has_online_price: $hasOnlinePrice,
                has_online_stock: $hasOnlineStock,
                has_active_category: $hasActiveCategory,
                missing_requirements: $missing,
            );
        }

        return $results;
    }

    /**
     * Quick-action targets for the articles index (suggested price list & online warehouse).
     *
     * @return array{suggested_price_list_id: ?int, online_warehouse_id: ?int}
     */
    public function quickActionTargets(): array
    {
        $applicableListIds = $this->consultOnlineCatalog->resolveApplicablePriceListIds(null);
        $onlineWarehouseId = Warehouse::query()->online()->active()->value('id');

        return [
            'suggested_price_list_id' => $applicableListIds[0] ?? null,
            'online_warehouse_id' => $onlineWarehouseId !== null ? (int) $onlineWarehouseId : null,
        ];
    }
}
