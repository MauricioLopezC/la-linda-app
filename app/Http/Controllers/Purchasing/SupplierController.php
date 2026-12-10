<?php

namespace App\Http\Controllers\Purchasing;

use App\Actions\Purchasing\CreateSupplier;
use App\Actions\Purchasing\DeleteSupplier;
use App\Actions\Purchasing\ToggleSupplierStatus;
use App\Actions\Purchasing\UpdateSupplier;
use App\Data\Catalog\ArticleData;
use App\Data\Purchasing\SupplierData;
use App\Enums\Purchasing\SupplierTaxCondition;
use App\Http\Controllers\Controller;
use App\Http\Requests\Purchasing\StoreSupplierRequest;
use App\Http\Requests\Purchasing\UpdateSupplierRequest;
use App\Models\Catalog\Article;
use App\Models\Purchasing\Supplier;
use App\Rules\Purchasing\ValidCuit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SupplierController extends Controller
{
    /** @var list<string> */
    private const ALLOWED_SORTS = [
        'business_name',
        'tax_id',
        'tax_condition',
        'is_active',
    ];

    /** @var list<int> */
    private const ALLOWED_PER_PAGE = [10, 25, 50, 100];

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $taxCondition = (string) $request->query('tax_condition', 'all');
        $status = (string) $request->query('status', 'all');
        $requestedSort = (string) $request->query('sort', 'business_name');
        $sort = in_array($requestedSort, self::ALLOWED_SORTS, true)
            ? $requestedSort
            : 'business_name';
        $direction = $request->query('direction') === 'desc' ? 'desc' : 'asc';
        $requestedPerPage = (int) $request->query('per_page', 10);
        $perPage = in_array($requestedPerPage, self::ALLOWED_PER_PAGE, true)
            ? $requestedPerPage
            : 10;

        $suppliers = Supplier::query()
            ->with(['articleSuppliers.article'])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $cleanSearch = ValidCuit::sanitize($search);
                $lowerSearch = mb_strtolower($search);

                $query->where(function (Builder $q) use ($lowerSearch, $cleanSearch): void {
                    $q->whereRaw('LOWER(business_name) LIKE ?', ["%{$lowerSearch}%"])
                        ->orWhereRaw('LOWER(rubro) LIKE ?', ["%{$lowerSearch}%"]);

                    if ($cleanSearch !== '') {
                        $q->orWhere('tax_id', 'like', "%{$cleanSearch}%");
                    }
                });
            })
            ->when($taxCondition !== '' && $taxCondition !== 'all', function (Builder $query) use ($taxCondition): void {
                $query->where('tax_condition', $taxCondition);
            })
            ->when($status !== '' && $status !== 'all', function (Builder $query) use ($status): void {
                match ($status) {
                    'active' => $query->where('is_active', true),
                    'inactive' => $query->where('is_active', false),
                    default => $query,
                };
            })
            ->orderBy("suppliers.{$sort}", $direction)
            ->orderBy('suppliers.id')
            ->paginate($perPage)
            ->withQueryString();

        $availableArticles = Article::query()
            ->active()
            ->with(['category', 'brand', 'unitOfMeasure'])
            ->orderBy('description')
            ->get();

        return Inertia::render('purchasing/suppliers/index', [
            'suppliers' => SupplierData::collect($suppliers),
            'availableArticles' => ArticleData::collect($availableArticles),
            'taxConditions' => SupplierTaxCondition::toOptions(),
            'filters' => [
                'search' => $search,
                'tax_condition' => $taxCondition !== '' ? $taxCondition : 'all',
                'status' => $status !== '' ? $status : 'all',
                'sort' => $sort,
                'direction' => $direction,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(StoreSupplierRequest $request, CreateSupplier $action): RedirectResponse
    {
        $action->handle($request->validated());

        return back()->with('success', 'Proveedor creado correctamente.');
    }

    public function update(UpdateSupplierRequest $request, Supplier $supplier, UpdateSupplier $action): RedirectResponse
    {
        $action->handle($supplier, $request->validated());

        return back()->with('success', 'Proveedor actualizado correctamente.');
    }

    public function toggleStatus(Supplier $supplier, ToggleSupplierStatus $action): RedirectResponse
    {
        $action->handle($supplier);

        return back()->with('success', 'Estado del proveedor actualizado.');
    }

    public function destroy(Supplier $supplier, DeleteSupplier $action): RedirectResponse
    {
        $action->handle($supplier);

        return back()->with('success', 'Proveedor eliminado correctamente.');
    }
}
