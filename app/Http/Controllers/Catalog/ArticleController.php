<?php

namespace App\Http\Controllers\Catalog;

use App\Actions\Catalog\CreateArticle;
use App\Actions\Catalog\DeactivateArticle;
use App\Actions\Catalog\UpdateArticle;
use App\Data\Catalog\ArticleData;
use App\Data\Catalog\BrandData;
use App\Data\Catalog\CategoryData;
use App\Data\Catalog\UnitOfMeasureData;
use App\Data\Pricing\VatRateData;
use App\Data\Purchasing\SupplierData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreArticleRequest;
use App\Http\Requests\Catalog\UpdateArticleRequest;
use App\Models\Catalog\Article;
use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Pricing\VatRate;
use App\Models\Purchasing\Supplier;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ArticleController extends Controller
{
    /** @var list<string> */
    private const ALLOWED_SORTS = [
        'internal_code',
        'description',
        'category_name',
        'brand_name',
        'unit_of_measure_name',
        'vat_rate_percentage',
        'status',
    ];

    /** @var list<int> */
    private const ALLOWED_PER_PAGE = [10, 25, 50, 100];

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $requestedSort = (string) $request->query('sort', 'description');
        $sort = in_array($requestedSort, self::ALLOWED_SORTS, true)
            ? $requestedSort
            : 'description';
        $direction = $request->query('direction') === 'desc' ? 'desc' : 'asc';
        $requestedPerPage = (int) $request->query('per_page', 10);
        $perPage = in_array($requestedPerPage, self::ALLOWED_PER_PAGE, true)
            ? $requestedPerPage
            : 10;

        $query = Article::query()
            ->with(['category', 'brand', 'unitOfMeasure', 'vatRate', 'articleSuppliers.supplier'])
            ->when($search !== '', function (Builder $builder) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';

                $builder->where(function (Builder $nested) use ($pattern): void {
                    $nested->whereRaw('LOWER(articles.description) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(articles.internal_code) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(articles.barcode) LIKE ?', [$pattern])
                        ->orWhereHas('brand', fn (Builder $q) => $q->whereRaw('LOWER(name) LIKE ?', [$pattern]))
                        ->orWhereHas('unitOfMeasure', fn (Builder $q) => $q->whereRaw('LOWER(name) LIKE ?', [$pattern]))
                        ->orWhereHas('category', fn (Builder $q) => $q->whereRaw('LOWER(name) LIKE ?', [$pattern]));
                });
            });

        $this->applySorting($query, $sort, $direction);

        $articles = $query
            ->orderBy('articles.id')
            ->paginate($perPage)
            ->withQueryString();

        $availableSuppliers = Supplier::query()
            ->where('is_active', true)
            ->orderBy('business_name')
            ->get();

        return Inertia::render('catalog/articles/index', [
            'articles' => ArticleData::collect($articles),
            'categories' => CategoryData::collect(Category::query()->orderBy('name')->get()),
            'brands' => BrandData::collect(Brand::query()->orderBy('name')->get()),
            'unitsOfMeasure' => UnitOfMeasureData::collect(UnitOfMeasure::query()->orderBy('name')->get()),
            'vatRates' => VatRateData::collect(VatRate::query()->active()->orderBy('percentage')->get()),
            'availableSuppliers' => SupplierData::collect($availableSuppliers),
            'filters' => [
                'search' => $search,
                'sort' => $sort,
                'direction' => $direction,
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * @param  Builder<Article>  $query
     * @param  'asc'|'desc'  $direction
     */
    private function applySorting(Builder $query, string $sort, string $direction): void
    {
        match ($sort) {
            'category_name' => $query->orderBy(
                Category::query()->select('name')->whereColumn('categories.id', 'articles.category_id')->limit(1),
                $direction,
            ),
            'brand_name' => $query->orderBy(
                Brand::query()->select('name')->whereColumn('brands.id', 'articles.brand_id')->limit(1),
                $direction,
            ),
            'unit_of_measure_name' => $query->orderBy(
                UnitOfMeasure::query()->select('name')->whereColumn('units_of_measure.id', 'articles.unit_of_measure_id')->limit(1),
                $direction,
            ),
            'vat_rate_percentage' => $query->orderBy(
                VatRate::query()->select('percentage')->whereColumn('vat_rates.id', 'articles.vat_rate_id')->limit(1),
                $direction,
            ),
            default => $query->orderBy("articles.{$sort}", $direction),
        };
    }

    public function store(StoreArticleRequest $request, CreateArticle $action): RedirectResponse
    {
        $action->handle($request->validated());

        return back()->with('success', 'Artículo creado correctamente.');
    }

    public function update(UpdateArticleRequest $request, Article $article, UpdateArticle $action): RedirectResponse
    {
        $action->handle($article, $request->validated());

        return back()->with('success', 'Artículo actualizado correctamente.');
    }

    public function destroy(Article $article, DeactivateArticle $action): RedirectResponse
    {
        $action->handle($article);

        return back()->with('success', 'Artículo dado de baja correctamente.');
    }
}
