<?php

namespace App\Http\Controllers\Catalog;

use App\Actions\Catalog\CreateBrand;
use App\Actions\Catalog\ToggleBrandStatus;
use App\Actions\Catalog\UpdateBrand;
use App\Data\Catalog\BrandData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalog\StoreBrandRequest;
use App\Http\Requests\Catalog\UpdateBrandRequest;
use App\Models\Catalog\Brand;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BrandController extends Controller
{
    /** @var list<string> */
    private const ALLOWED_SORTS = [
        'name',
        'is_active',
    ];

    /** @var list<int> */
    private const ALLOWED_PER_PAGE = [10, 25, 50, 100];

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $requestedSort = (string) $request->query('sort', 'name');
        $sort = in_array($requestedSort, self::ALLOWED_SORTS, true)
            ? $requestedSort
            : 'name';
        $direction = $request->query('direction') === 'desc' ? 'desc' : 'asc';
        $requestedPerPage = (int) $request->query('per_page', 10);
        $perPage = in_array($requestedPerPage, self::ALLOWED_PER_PAGE, true)
            ? $requestedPerPage
            : 10;

        $brands = Brand::query()
            ->when($search !== '', function (Builder $query) use ($search): void {
                $pattern = '%'.mb_strtolower($search).'%';
                $query->whereRaw('LOWER(brands.name) LIKE ?', [$pattern]);
            })
            ->orderBy("brands.{$sort}", $direction)
            ->orderBy('brands.id')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('catalog/brands/index', [
            'brands' => BrandData::collect($brands),
            'filters' => [
                'search' => $search,
                'sort' => $sort,
                'direction' => $direction,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(StoreBrandRequest $request, CreateBrand $action): RedirectResponse
    {
        $action->handle($request->validated());

        return back()->with('success', 'Marca creada correctamente.');
    }

    public function update(UpdateBrandRequest $request, Brand $brand, UpdateBrand $action): RedirectResponse
    {
        $action->handle($brand, $request->validated());

        return back()->with('success', 'Marca actualizada correctamente.');
    }

    public function toggleStatus(Brand $brand, ToggleBrandStatus $action): RedirectResponse
    {
        $action->handle($brand);

        return back()->with('success', 'Estado de la marca actualizado.');
    }
}
