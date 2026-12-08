<?php

namespace App\Http\Controllers\Customers;

use App\Actions\Customers\CreateCustomer;
use App\Actions\Customers\DeleteCustomer;
use App\Actions\Customers\ToggleCustomerStatus;
use App\Actions\Customers\UpdateCustomer;
use App\Data\Customers\CustomerData;
use App\Data\Pricing\PriceListData;
use App\Enums\Customers\CustomerIdType;
use App\Enums\Customers\CustomerTaxCondition;
use App\Enums\Customers\PersonType;
use App\Enums\Pricing\PriceListScope;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customers\StoreCustomerRequest;
use App\Http\Requests\Customers\UpdateCustomerRequest;
use App\Models\Customers\Customer;
use App\Models\Pricing\PriceList;
use App\Rules\Customers\ValidCuit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CustomerController extends Controller
{
    /** @var list<string> */
    private const ALLOWED_SORTS = [
        'name',
        'id_number',
        'tax_condition',
        'is_active',
    ];

    /** @var list<int> */
    private const ALLOWED_PER_PAGE = [10, 25, 50, 100];

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $taxCondition = (string) $request->query('tax_condition', 'all');
        $personType = (string) $request->query('person_type', 'all');
        $status = (string) $request->query('status', 'all');
        $requestedSort = (string) $request->query('sort', 'name');
        $sort = in_array($requestedSort, self::ALLOWED_SORTS, true)
            ? $requestedSort
            : 'name';
        $direction = $request->query('direction') === 'desc' ? 'desc' : 'asc';
        $requestedPerPage = (int) $request->query('per_page', 10);
        $perPage = in_array($requestedPerPage, self::ALLOWED_PER_PAGE, true)
            ? $requestedPerPage
            : 10;

        $customers = Customer::query()
            ->with('priceList')
            ->when($search !== '', function (Builder $query) use ($search): void {
                $cleanSearch = ValidCuit::sanitize($search);
                $lowerSearch = mb_strtolower($search);

                $query->where(function (Builder $q) use ($lowerSearch, $cleanSearch): void {
                    $q->whereRaw('LOWER(name) LIKE ?', ["%{$lowerSearch}%"])
                        ->orWhereRaw('LOWER(email) LIKE ?', ["%{$lowerSearch}%"]);

                    if ($cleanSearch !== '') {
                        $q->orWhere('id_number', 'like', "%{$cleanSearch}%");
                    }
                });
            })
            ->when($taxCondition !== '' && $taxCondition !== 'all', function (Builder $query) use ($taxCondition): void {
                $query->where('tax_condition', $taxCondition);
            })
            ->when($personType !== '' && $personType !== 'all', function (Builder $query) use ($personType): void {
                $query->where('person_type', $personType);
            })
            ->when($status !== '' && $status !== 'all', function (Builder $query) use ($status): void {
                match ($status) {
                    'active' => $query->where('is_active', true),
                    'inactive' => $query->where('is_active', false),
                    default => $query,
                };
            })
            ->orderByDesc('customers.is_default')
            ->orderBy("customers.{$sort}", $direction)
            ->orderBy('customers.id')
            ->paginate($perPage)
            ->withQueryString();

        /** Listas particulares activas y vigentes disponibles para asignar a clientes (HU-022). */
        $availablePriceLists = PriceList::query()
            ->where('scope', PriceListScope::Particular)
            ->active()
            ->currentlyValid()
            ->orderBy('name')
            ->get();

        return Inertia::render('customers/index', [
            'customers' => CustomerData::collect($customers),
            'taxConditions' => CustomerTaxCondition::toOptions(),
            'personTypes' => PersonType::toOptions(),
            'idTypes' => CustomerIdType::toOptions(),
            'availablePriceLists' => PriceListData::collect($availablePriceLists),
            'filters' => [
                'search' => $search,
                'tax_condition' => $taxCondition !== '' ? $taxCondition : 'all',
                'person_type' => $personType !== '' ? $personType : 'all',
                'status' => $status !== '' ? $status : 'all',
                'sort' => $sort,
                'direction' => $direction,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(StoreCustomerRequest $request, CreateCustomer $action): RedirectResponse
    {
        $action->handle($request->validated());

        return back()->with('success', 'Cliente registrado correctamente.');
    }

    public function update(UpdateCustomerRequest $request, Customer $customer, UpdateCustomer $action): RedirectResponse
    {
        $action->handle($customer, $request->validated());

        return back()->with('success', 'Cliente actualizado correctamente.');
    }

    public function toggleStatus(Customer $customer, ToggleCustomerStatus $action): RedirectResponse
    {
        $action->handle($customer);

        return back()->with('success', 'Estado del cliente actualizado.');
    }

    public function destroy(Customer $customer, DeleteCustomer $action): RedirectResponse
    {
        $action->handle($customer);

        return back()->with('success', 'Cliente eliminado correctamente.');
    }
}
