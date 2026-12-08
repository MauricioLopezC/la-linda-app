<?php

namespace App\Http\Controllers\Catalog;

use App\Actions\Catalog\CreateArticle;
use App\Actions\Catalog\DeactivateArticle;
use App\Actions\Catalog\ResolveArticlesOnlineReadiness;
use App\Actions\Catalog\UpdateArticle;
use App\Actions\Ecommerce\ConsultOnlineCatalog;
use App\Data\Catalog\ArticleData;
use App\Data\Catalog\ArticlePriceEntryData;
use App\Data\Catalog\ArticleWarehouseStockData;
use App\Data\Catalog\BrandData;
use App\Data\Catalog\CategoryData;
use App\Data\Catalog\UnitOfMeasureData;
use App\Data\Inventory\WarehouseData;
use App\Data\Pricing\PriceListData;
use App\Data\Pricing\VatRateData;
use App\Data\Purchasing\SupplierData;
use App\Enums\Pricing\PriceListChannel;
use App\Enums\Security\Permission;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreArticleRequest;
use App\Http\Requests\Catalog\UpdateArticleRequest;
use App\Models\Catalog\Article;
use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Inventory\StockBalance;
use App\Models\Inventory\Warehouse;
use App\Models\Pricing\PriceList;
use App\Models\Pricing\PriceListItem;
use App\Models\Pricing\VatRate;
use App\Models\Purchasing\Supplier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class ArticleController extends Controller
{
    public function index(ResolveArticlesOnlineReadiness $resolveOnlineReadiness): Response
    {
        $articles = Article::query()
            ->with(['category', 'brand', 'unitOfMeasure', 'vatRate', 'articleSuppliers.supplier'])
            ->orderBy('description')
            ->get();

        $readinessMap = $resolveOnlineReadiness->execute($articles);

        $articleData = $articles->map(
            fn (Article $article): ArticleData => ArticleData::fromModel(
                $article,
                $readinessMap[$article->id] ?? null,
            ),
        );

        $availableSuppliers = Supplier::query()
            ->where('is_active', true)
            ->orderBy('business_name')
            ->get();

        return Inertia::render('catalog/articles/index', [
            'articles' => $articleData,
            'categories' => CategoryData::collect(Category::query()->orderBy('name')->get()),
            'brands' => BrandData::collect(Brand::query()->orderBy('name')->get()),
            'unitsOfMeasure' => UnitOfMeasureData::collect(UnitOfMeasure::query()->orderBy('name')->get()),
            'vatRates' => VatRateData::collect(VatRate::query()->active()->orderBy('percentage')->get()),
            'availableSuppliers' => SupplierData::collect($availableSuppliers),
            'onlineQuickActions' => $resolveOnlineReadiness->quickActionTargets(),
        ]);
    }

    public function create(Request $request, ConsultOnlineCatalog $consultOnlineCatalog): Response
    {
        $user = $request->user();
        $canManagePricing = $user !== null && $user->can(Permission::ManagePricing->value);
        $canManageStock = $user !== null && $user->can(Permission::ManageStock->value);

        $onlineApplicablePriceListIds = $consultOnlineCatalog->resolveApplicablePriceListIds(null);
        $hasActiveOnlineWarehouse = Warehouse::query()->online()->active()->exists();

        $priceLists = $canManagePricing ? $this->activePriceListsForForm() : collect();

        $warehouses = $canManageStock
            ? Warehouse::query()
                ->active()
                ->with('branch')
                ->orderByDesc('is_online_channel')
                ->orderBy('name')
                ->get()
            : collect();

        return Inertia::render('catalog/articles/create', [
            'categories' => CategoryData::collect(Category::query()->orderBy('name')->get()),
            'brands' => BrandData::collect(Brand::query()->orderBy('name')->get()),
            'unitsOfMeasure' => UnitOfMeasureData::collect(UnitOfMeasure::query()->orderBy('name')->get()),
            'vatRates' => VatRateData::collect(VatRate::query()->active()->orderBy('percentage')->get()),
            'priceLists' => PriceListData::collect($priceLists),
            'warehouses' => WarehouseData::collect($warehouses),
            'onlineApplicablePriceListIds' => $onlineApplicablePriceListIds,
            'hasActiveOnlineWarehouse' => $hasActiveOnlineWarehouse,
        ]);
    }

    public function store(StoreArticleRequest $request, CreateArticle $action): RedirectResponse
    {
        $action->handle($request->validated(), $request->user()?->id);

        return redirect()
            ->route('catalog.articles.index')
            ->with('success', 'Artículo creado correctamente.');
    }

    public function edit(
        Request $request,
        Article $article,
        ConsultOnlineCatalog $consultOnlineCatalog,
        ResolveArticlesOnlineReadiness $resolveOnlineReadiness,
    ): Response {
        $article->load(['category', 'brand', 'unitOfMeasure', 'vatRate', 'articleSuppliers.supplier']);

        $user = $request->user();
        $canManagePricing = $user !== null && $user->can(Permission::ManagePricing->value);
        $canManageStock = $user !== null && $user->can(Permission::ManageStock->value);

        $readinessMap = $resolveOnlineReadiness->execute(collect([$article]));
        $onlineApplicablePriceListIds = $consultOnlineCatalog->resolveApplicablePriceListIds(null);
        $hasActiveOnlineWarehouse = Warehouse::query()->online()->active()->exists();

        $priceLists = $canManagePricing ? $this->activePriceListsForForm() : collect();

        $articlePrices = $canManagePricing && $priceLists->isNotEmpty()
            ? PriceListItem::query()
                ->where('article_id', $article->id)
                ->whereIn('price_list_id', $priceLists->pluck('id'))
                ->get()
                ->map(fn (PriceListItem $item): ArticlePriceEntryData => new ArticlePriceEntryData(
                    price_list_id: (int) $item->price_list_id,
                    price: (float) $item->price,
                ))
            : collect();

        $warehouseStocks = collect();
        if ($canManageStock) {
            $warehouses = Warehouse::query()
                ->active()
                ->with('branch')
                ->orderByDesc('is_online_channel')
                ->orderBy('name')
                ->get();

            $balancesByWarehouse = StockBalance::query()
                ->where('article_id', $article->id)
                ->whereIn('warehouse_id', $warehouses->pluck('id'))
                ->pluck('quantity', 'warehouse_id');

            $warehouseStocks = $warehouses->map(
                fn (Warehouse $warehouse): ArticleWarehouseStockData => new ArticleWarehouseStockData(
                    warehouse_id: $warehouse->id,
                    warehouse_name: $warehouse->name,
                    branch_name: $warehouse->branch->name,
                    is_online_channel: $warehouse->is_online_channel,
                    quantity: (float) ($balancesByWarehouse[$warehouse->id] ?? 0),
                ),
            );
        }

        return Inertia::render('catalog/articles/edit', [
            'article' => ArticleData::fromModel($article, $readinessMap[$article->id] ?? null),
            'categories' => CategoryData::collect(Category::query()->orderBy('name')->get()),
            'brands' => BrandData::collect(Brand::query()->orderBy('name')->get()),
            'unitsOfMeasure' => UnitOfMeasureData::collect(UnitOfMeasure::query()->orderBy('name')->get()),
            'vatRates' => VatRateData::collect(VatRate::query()->active()->orderBy('percentage')->get()),
            'priceLists' => PriceListData::collect($priceLists),
            'articlePrices' => $articlePrices,
            'warehouseStocks' => $warehouseStocks,
            'onlineApplicablePriceListIds' => $onlineApplicablePriceListIds,
            'hasActiveOnlineWarehouse' => $hasActiveOnlineWarehouse,
        ]);
    }

    public function update(UpdateArticleRequest $request, Article $article, UpdateArticle $action): RedirectResponse
    {
        $action->handle($article, $request->validated());

        return redirect()
            ->route('catalog.articles.index')
            ->with('success', 'Artículo actualizado correctamente.');
    }

    public function destroy(Article $article, DeactivateArticle $action): RedirectResponse
    {
        $action->handle($article);

        return back()->with('success', 'Artículo dado de baja correctamente.');
    }

    /**
     * @return Collection<int, PriceList>
     */
    private function activePriceListsForForm(): Collection
    {
        return PriceList::query()
            ->active()
            ->withCount('items')
            ->orderByRaw(
                'CASE WHEN channel = ? THEN 1 WHEN channel = ? THEN 2 WHEN channel = ? THEN 3 ELSE 4 END ASC',
                [
                    PriceListChannel::Online->value,
                    PriceListChannel::General->value,
                    PriceListChannel::Mostrador->value,
                ],
            )
            ->orderBy('name')
            ->get();
    }
}
