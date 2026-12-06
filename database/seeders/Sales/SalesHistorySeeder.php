<?php

namespace Database\Seeders\Sales;

use App\Concerns\ConvertsMoneyToCents;
use App\Enums\Ecommerce\DeliveryMethod;
use App\Enums\Ecommerce\WebOrderStatus;
use App\Enums\Pricing\PriceListChannel;
use App\Enums\Pricing\PriceListScope;
use App\Enums\Purchasing\PaymentOrderStatus;
use App\Enums\Purchasing\SupplierTaxCondition;
use App\Enums\Purchasing\SupplierVoucherLetter;
use App\Enums\Purchasing\SupplierVoucherStatus;
use App\Enums\Purchasing\SupplierVoucherType;
use App\Enums\Sales\CashCountMoment;
use App\Enums\Sales\CashDenomination;
use App\Enums\Sales\CashMovementType;
use App\Enums\Sales\CashSessionStatus;
use App\Enums\Sales\InvoiceType;
use App\Enums\Sales\PaymentMethodKind;
use App\Enums\Sales\SaleChannel;
use App\Enums\Sales\SaleStatus;
use App\Enums\Security\UserRole;
use App\Models\Catalog\Article;
use App\Models\Catalog\ArticleSupplier;
use App\Models\Customers\Customer;
use App\Models\Inventory\StockBalance;
use App\Models\Inventory\StockMovementType;
use App\Models\Inventory\Warehouse;
use App\Models\Organization\Branch;
use App\Models\Pricing\PriceList;
use App\Models\Pricing\PriceListItem;
use App\Models\Purchasing\Supplier;
use App\Models\Sales\PaymentMethod;
use App\Models\Sales\PointOfSale;
use App\Models\Sales\Sale;
use App\Models\Sales\SaleItem;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Random\Engine\Mt19937;
use Random\Randomizer;
use RuntimeException;

/**
 * Simulates the last months of operation so the management dashboard (EPIC-20) has history:
 * counter sales with their cash sessions, online orders from cart to delivery, and the supplier
 * restocking (remito + invoice, paid 30 days later) that keeps the stock from going negative.
 *
 * Events of each day are simulated in chronological order in memory following the same domain
 * rules (price cascade, VAT breakdown, correlative invoices, cash closings, kardex and stock
 * balances), then persisted in bulk inside a single transaction.
 *
 * The simulation is deterministic (fixed random seed) and only runs on a database without
 * confirmed sales: invoice numbering and the kardex must start with it.
 */
class SalesHistorySeeder extends Seeder
{
    use ConvertsMoneyToCents;

    private const int RANDOM_SEED = 20260416;

    private const int INSERT_CHUNK_SIZE = 500;

    /** Point of sale used on the simulated supplier vouchers, apart from SupplierVoucherSeeder's. */
    private const string SUPPLIER_VOUCHER_POINT_OF_SALE = '0010';

    /** Fraction of the general list price paid to the supplier. */
    private const float PURCHASE_COST_RATIO = 0.62;

    private const int SUPPLIER_PAYMENT_TERM_DAYS = 30;

    /**
     * Daily schedule of each counter till: base sales on a regular day and its cashier.
     *
     * @var list<array{warehouse: string, number: int, opens: string, closes: string, base_sales: int, cashier_email: string, cashier_name: string, branch: string}>
     */
    private const array TILLS = [
        ['warehouse' => 'Depósito Central', 'number' => 1, 'opens' => '08:00', 'closes' => '21:00', 'base_sales' => 3, 'cashier_email' => 'cajero', 'cashier_name' => 'Cajero', 'branch' => 'Sucursal Centro'],
        ['warehouse' => 'Depósito Central', 'number' => 2, 'opens' => '09:30', 'closes' => '20:30', 'base_sales' => 2, 'cashier_email' => 'cajero.centro2', 'cashier_name' => 'Lucía Fernández', 'branch' => 'Sucursal Centro'],
        ['warehouse' => 'Depósito Norte', 'number' => 1, 'opens' => '08:30', 'closes' => '20:30', 'base_sales' => 3, 'cashier_email' => 'cajero.norte', 'cashier_name' => 'Diego Romero', 'branch' => 'Sucursal Norte'],
    ];

    /** Sales volume by ISO day of week (1 = Monday): weekends are busier. */
    private const array WEEKDAY_FACTOR = [1 => 0.85, 2 => 0.9, 3 => 0.95, 4 => 1.0, 5 => 1.2, 6 => 1.45, 7 => 0.75];

    /**
     * Stock each warehouse is brought back to on every restock, unless recent sales ask for more.
     *
     * @var array<string, array{units: int, weighed: int}>
     */
    private const array RESTOCK_BASE_TARGET = [
        'Depósito Central' => ['units' => 90, 'weighed' => 40],
        'Depósito Norte' => ['units' => 60, 'weighed' => 25],
        'Depósito E-commerce' => ['units' => 30, 'weighed' => 12],
    ];

    /** Restocking days (ISO day of week): Monday and Thursday mornings. */
    private const array RESTOCK_WEEKDAYS = [1, 4];

    /** Online customers by CUIT/DNI with their relative weight. */
    private const array ONLINE_CUSTOMERS = ['35123456' => 40, '20289456121' => 30, '30716485273' => 15, '30502793175' => 15];

    /** Counter sales billed to a registered customer instead of Consumidor Final. */
    private const array COUNTER_CUSTOMERS = ['20289456121' => 4, '30716485273' => 4];

    private Randomizer $random;

    private CarbonImmutable $realNow;

    /** @var Collection<int, Article> */
    private Collection $articles;

    /** @var list<Article> */
    private array $weightedAllArticles = [];

    /** @var list<Article> */
    private array $weightedPublishableArticles = [];

    /** @var array<int, string> general list price by article id */
    private array $generalPrices = [];

    /** @var array<int, PriceList> active price lists keyed by id */
    private array $priceListsById = [];

    /** @var array<string, list<PriceList>> active channel price lists keyed by PriceListChannel value */
    private array $channelPriceLists = [];

    /** @var array<int, array<int, string>> price by [price_list_id][article_id] */
    private array $priceMatrix = [];

    /** @var array<int, Supplier> main supplier by article id */
    private array $supplierByArticle = [];

    /** @var array<int, array<int, int>> stock balance in thousandths by [warehouse_id][article_id] */
    private array $stockBalances = [];

    /** @var array<int, int> online stock committed to paid/in-preparation orders in thousandths by article_id */
    private array $onlineCommitted = [];

    /** @var array<int, array<int, float>> quantity sold since the last restock, by warehouse and article */
    private array $soldSinceRestock = [];

    /** @var array<int, int> last voucher number used, by supplier id */
    private array $voucherNumbers = [];

    /** @var array<string, list<int>> unpaid simulated invoice ids, by due date */
    private array $invoicesByDueDate = [];

    /** @var array<int, array<int, string>> last purchase cost by [supplier_id][article_id] */
    private array $lastPurchaseCosts = [];

    /** @var Collection<string, PaymentMethod> */
    private Collection $paymentMethodsByName;

    /** @var array<int, PaymentMethod> */
    private array $paymentMethodsById = [];

    private PaymentMethod $cashPaymentMethod;

    private ?PaymentMethod $transferPaymentMethod = null;

    private Customer $defaultCustomer;

    private Warehouse $onlineWarehouse;

    private PointOfSale $onlinePointOfSale;

    private int $saleExitMovementTypeId;

    private int $webDeliveryMovementTypeId;

    private int $purchaseEntryMovementTypeId;

    /** @var array<string, array{order_id: int, sale_id: int, formatted_number: string, items: list<array{article_id: int, quantity_thousandths: int}>}> */
    private array $placedOrders = [];

    /** @var array<int, array{id: int, point_of_sale: PointOfSale, expected_cents: array<int, int>}> */
    private array $openSessions = [];

    /** @var array<string, int> next primary key id per table */
    private array $nextIds = [];

    /** @var array<int, array<string, int>> last invoice number by [point_of_sale_id][invoice_type] */
    private array $invoiceNumbers = [];

    private int $lastWebOrderNumber = 0;

    private int $lastPaymentOrderSequence = 0;

    // -------------------------------------------------------------------------
    // In-memory row buffers flushed in bulk at the end of the simulation.
    // -------------------------------------------------------------------------

    /** @var array<int, array<string, mixed>> keyed by cash_session id */
    private array $cashSessionsRows = [];

    /** @var list<array<string, mixed>> */
    private array $cashCountsRows = [];

    /** @var list<array<string, mixed>> */
    private array $cashClosureLinesRows = [];

    /** @var list<array<string, mixed>> */
    private array $cashMovementsRows = [];

    /** @var array<int, array<string, mixed>> keyed by web_order id */
    private array $webOrdersRows = [];

    /** @var list<array<string, mixed>> */
    private array $webOrderItemsRows = [];

    /** @var list<array<string, mixed>> */
    private array $salesRows = [];

    /** @var list<array<string, mixed>> */
    private array $saleItemsRows = [];

    /** @var list<array<string, mixed>> */
    private array $invoicesRows = [];

    /** @var list<array<string, mixed>> */
    private array $invoiceItemsRows = [];

    /** @var array<int, array<string, mixed>> keyed by supplier_voucher id */
    private array $supplierVouchersRows = [];

    /** @var list<array<string, mixed>> */
    private array $supplierVoucherItemsRows = [];

    /** @var list<array<string, mixed>> */
    private array $paymentOrdersRows = [];

    /** @var list<array<string, mixed>> */
    private array $paymentOrderMethodsRows = [];

    /** @var list<array<string, mixed>> */
    private array $paymentOrderItemsRows = [];

    /** @var list<array<string, mixed>> */
    private array $stockMovementsRows = [];

    /** @var list<array<string, mixed>> */
    private array $stockMovementItemsRows = [];

    /**
     * First simulated day. DatabaseSeeder dates the initial stock load on it, so the kardex
     * opens before the first sale.
     */
    public static function startsAt(): CarbonImmutable
    {
        return CarbonImmutable::today()->subDays(max(0, (int) config('demo.sales_history_days')));
    }

    public function run(): void
    {
        $days = (int) config('demo.sales_history_days');

        if ($days <= 0 || Sale::query()->where('status', SaleStatus::Confirmed)->exists()) {
            return;
        }

        $this->random = new Randomizer(new Mt19937(self::RANDOM_SEED));
        $this->realNow = CarbonImmutable::now();

        $this->loadCatalog();
        $this->loadReferenceData();
        $this->loadInitialState();

        $tills = $this->resolveTills();
        $warehouses = Warehouse::query()->whereIn('name', array_keys(self::RESTOCK_BASE_TARGET))->get();
        $onlineCustomers = $this->weightedCustomers(self::ONLINE_CUSTOMERS);
        $counterCustomers = $this->weightedCustomers(self::COUNTER_CUSTOMERS);
        $warehouseUser = $this->staffUser(UserRole::Deposito);
        $purchasingUser = $this->staffUser(UserRole::Compras);
        $pickupBranches = Branch::query()->active()->get();

        for ($day = self::startsAt(); $day->lte($this->realNow->startOfDay()); $day = $day->addDay()) {
            $events = [];

            if ($day->eq(self::startsAt()) || in_array($day->dayOfWeekIso, self::RESTOCK_WEEKDAYS, true)) {
                $at = $day->setTime(7, 0);
                $events[] = [$at, fn () => $this->restock($warehouses, $purchasingUser, $at)];
            }

            if (isset($this->invoicesByDueDate[$day->toDateString()])) {
                $at = $day->setTime(7, 30);
                $events[] = [$at, fn () => $this->paySuppliers($day, $purchasingUser, $at)];
            }

            foreach ($tills as $till) {
                array_push($events, ...$this->tillEvents($day, $till, $counterCustomers));
            }

            array_push($events, ...$this->onlineEvents($day, $days, $onlineCustomers, $pickupBranches, $warehouseUser));

            usort($events, fn (array $a, array $b): int => $a[0] <=> $b[0]);

            foreach ($events as [$at, $event]) {
                if ($at->gt($this->realNow)) {
                    break;
                }

                $event();
            }

            $this->closeRemainingSessions();
        }

        $this->persist();
    }

    private function loadCatalog(): void
    {
        $this->articles = Article::query()->active()->with(['unitOfMeasure', 'vatRate'])->orderBy('id')->get();

        $activeLists = PriceList::query()->active()->orderBy('id')->get();
        $this->priceListsById = [];
        $this->channelPriceLists = [];

        foreach ($activeLists as $list) {
            $this->priceListsById[$list->id] = $list;

            if ($list->channel !== null) {
                $this->channelPriceLists[$list->channel->value][] = $list;
            }
        }

        $this->priceMatrix = [];
        $priceItems = PriceListItem::query()
            ->whereIn('price_list_id', array_keys($this->priceListsById))
            ->get(['price_list_id', 'article_id', 'price']);

        foreach ($priceItems as $item) {
            $this->priceMatrix[$item->price_list_id][$item->article_id] = (string) $item->price;
        }

        $generalList = PriceList::query()->forChannel(PriceListChannel::General)->active()->firstOrFail();
        $this->generalPrices = $this->priceMatrix[$generalList->id] ?? [];

        $associations = ArticleSupplier::query()->with('supplier')->orderBy('id')->get();

        foreach ($associations as $association) {
            if ($association->supplier->is_active) {
                $this->supplierByArticle[$association->article_id] ??= $association->supplier;
            }
        }

        // Only what can be restocked is sold: an article without a supplier would never have stock.
        $this->articles = $this->articles
            ->filter(fn (Article $article): bool => isset($this->generalPrices[$article->id], $this->supplierByArticle[$article->id]))
            ->values();

        if ($this->articles->isEmpty()) {
            throw new RuntimeException('El historial de ventas necesita artículos activos con proveedor y precio en la Lista General.');
        }

        $this->weightedAllArticles = $this->buildWeightedArticles($this->articles);
        $this->weightedPublishableArticles = $this->buildWeightedArticles(
            $this->articles->filter(fn (Article $article): bool => $article->is_online_publishable)->values(),
        );
    }

    private function loadReferenceData(): void
    {
        $this->paymentMethodsByName = PaymentMethod::query()->where('is_active', true)->get()->keyBy('name');
        $this->paymentMethodsById = $this->paymentMethodsByName->keyBy('id')->all();
        $this->cashPaymentMethod = PaymentMethod::query()->cash()->firstOrFail();
        $this->transferPaymentMethod = PaymentMethod::query()
            ->where('kind', PaymentMethodKind::Transfer)
            ->where('is_active', true)
            ->first();

        $this->defaultCustomer = Customer::query()->default()->firstOrFail();
        $this->onlineWarehouse = Warehouse::query()->online()->active()->firstOrFail();
        $this->onlinePointOfSale = PointOfSale::query()
            ->where('warehouse_id', $this->onlineWarehouse->id)
            ->where('is_active', true)
            ->firstOrFail();

        $movementTypes = StockMovementType::query()
            ->whereIn('code', [
                StockMovementType::CODE_SALE_EXIT,
                StockMovementType::CODE_WEB_ORDER_DELIVERY,
                StockMovementType::CODE_PURCHASE_ENTRY,
            ])
            ->where('is_active', true)
            ->pluck('id', 'code');

        $this->saleExitMovementTypeId = (int) $movementTypes->get(StockMovementType::CODE_SALE_EXIT);
        $this->webDeliveryMovementTypeId = (int) $movementTypes->get(StockMovementType::CODE_WEB_ORDER_DELIVERY);
        $this->purchaseEntryMovementTypeId = (int) $movementTypes->get(StockMovementType::CODE_PURCHASE_ENTRY);

        if ($this->saleExitMovementTypeId === 0 || $this->webDeliveryMovementTypeId === 0 || $this->purchaseEntryMovementTypeId === 0) {
            throw new RuntimeException('Faltan tipos de movimiento de stock del sistema para simular el historial de ventas.');
        }
    }

    private function loadInitialState(): void
    {
        foreach (StockBalance::query()->get(['warehouse_id', 'article_id', 'quantity']) as $balance) {
            $this->stockBalances[$balance->warehouse_id][$balance->article_id] = $this->quantityToThousandths((float) $balance->quantity);
        }

        $tablesWithExplicitIds = [
            'cash_sessions',
            'web_orders',
            'sales',
            'invoices',
            'supplier_vouchers',
            'payment_orders',
            'stock_movements',
        ];

        foreach ($tablesWithExplicitIds as $table) {
            $this->nextIds[$table] = (int) DB::table($table)->max('id') + 1;
        }

        $existingInvoices = DB::table('invoices')
            ->selectRaw('point_of_sale_id, type, MAX(number) as max_number')
            ->groupBy('point_of_sale_id', 'type')
            ->get();

        foreach ($existingInvoices as $row) {
            $this->invoiceNumbers[(int) $row->point_of_sale_id][(string) $row->type] = (int) $row->max_number;
        }

        $this->lastWebOrderNumber = (int) DB::table('web_orders')->max('number');
        $this->lastPaymentOrderSequence = (int) DB::table('payment_orders')->max('id');
    }

    /**
     * @param  Collection<int, Article>  $articles
     * @return list<Article>
     */
    private function buildWeightedArticles(Collection $articles): array
    {
        $weighted = [];

        foreach ($articles as $article) {
            array_push($weighted, ...array_fill(0, 1 + ($article->id * 7) % 5, $article));
        }

        return $weighted;
    }

    /**
     * @return list<array{point_of_sale: PointOfSale, cashier: User, opens: string, closes: string, base_sales: int}>
     */
    private function resolveTills(): array
    {
        $tills = [];

        foreach (self::TILLS as $till) {
            $pointOfSale = PointOfSale::query()
                ->where('number', $till['number'])
                ->whereHas('warehouse', fn ($query) => $query->where('name', $till['warehouse']))
                ->with('warehouse')
                ->firstOrFail();

            $cashier = User::query()->firstOrCreate(
                ['email' => $till['cashier_email'].'@'.config('demo.staff_email_domain')],
                [
                    'name' => $till['cashier_name'],
                    'password' => config('demo.staff_password'),
                    'email_verified_at' => now(),
                    'role' => UserRole::Cajero,
                    'branch_id' => Branch::query()->where('name', $till['branch'])->value('id'),
                    'is_active' => true,
                ]
            );

            $tills[] = [
                'point_of_sale' => $pointOfSale,
                'cashier' => $cashier,
                'opens' => $till['opens'],
                'closes' => $till['closes'],
                'base_sales' => $till['base_sales'],
            ];
        }

        return $tills;
    }

    private function staffUser(UserRole $role): User
    {
        return User::query()->where('role', $role)->orderBy('id')->first()
            ?? User::query()->where('role', UserRole::Administrador)->orderBy('id')->firstOrFail();
    }

    /**
     * @param  array<int|string, int>  $weights  by id number (PHP turns numeric keys into ints)
     * @return list<Customer> each customer repeated by its weight
     */
    private function weightedCustomers(array $weights): array
    {
        $idNumbers = array_map(fn (int|string $idNumber): string => (string) $idNumber, array_keys($weights));
        $customers = Customer::query()->whereIn('id_number', $idNumbers)->where('is_active', true)->get()->keyBy('id_number');
        $weighted = [];

        foreach ($weights as $idNumber => $weight) {
            if ($customers->has($idNumber)) {
                array_push($weighted, ...array_fill(0, $weight, $customers->get($idNumber)));
            }
        }

        return $weighted;
    }

    /**
     * Opening, sales and closing of one till on one day.
     *
     * @param  array{point_of_sale: PointOfSale, cashier: User, opens: string, closes: string, base_sales: int}  $till
     * @param  list<Customer>  $counterCustomers
     * @return list<array{0: CarbonImmutable, 1: Closure}>
     */
    private function tillEvents(CarbonImmutable $day, array $till, array $counterCustomers): array
    {
        $opensAt = $day->setTimeFromTimeString($till['opens']);
        $closesAt = $day->setTimeFromTimeString($till['closes']);
        $pointOfSale = $till['point_of_sale'];
        $cashier = $till['cashier'];

        $events = [[$opensAt, fn () => $this->openSession($pointOfSale, $cashier, $opensAt)]];

        $salesCount = (int) round($till['base_sales'] * $this->volumeFactor($day) * $this->random->getFloat(0.75, 1.25));
        $openMinutes = (int) $opensAt->diffInMinutes($closesAt);

        for ($i = 0; $i < $salesCount; $i++) {
            $at = $opensAt->addMinutes($this->random->getInt(5, $openMinutes - 10));
            $customer = $this->random->getInt(1, 100) <= count($counterCustomers) && $counterCustomers !== []
                ? $counterCustomers[$this->random->getInt(0, count($counterCustomers) - 1)]
                : null;

            $events[] = [$at, fn () => $this->counterSale($pointOfSale, $cashier, $customer, $at)];
        }

        $events[] = [$closesAt, fn () => $this->closeSession($pointOfSale, $closesAt)];

        return $events;
    }

    /**
     * Seasonality: busier weekends and a slow growth over the simulated months.
     */
    private function volumeFactor(CarbonImmutable $day): float
    {
        $monthsFromStart = self::startsAt()->diffInDays($day) / 30;

        return self::WEEKDAY_FACTOR[$day->dayOfWeekIso] * (1 + 0.03 * $monthsFromStart);
    }

    private function openSession(PointOfSale $pointOfSale, User $cashier, CarbonImmutable $at): void
    {
        // Change fund: $20.000 in small bills.
        $openingCounts = [1000 => 10, 500 => 10, 100 => 50];
        $openingAmountCents = 2_000_000;
        $openingAmount = '20000.00';
        $ts = $this->formatTimestamp($at);

        $sessionId = $this->nextIds['cash_sessions']++;

        $this->cashSessionsRows[$sessionId] = [
            'id' => $sessionId,
            'point_of_sale_id' => $pointOfSale->id,
            'user_id' => $cashier->id,
            'status' => CashSessionStatus::Open->value,
            'opened_at' => $ts,
            'opening_amount' => $openingAmount,
            'closed_at' => null,
            'closing_notes' => null,
            'created_at' => $ts,
            'updated_at' => $ts,
        ];

        foreach (CashDenomination::cases() as $denomination) {
            $this->cashCountsRows[] = [
                'cash_session_id' => $sessionId,
                'moment' => CashCountMoment::Opening->value,
                'denomination' => $denomination->value,
                'quantity' => $openingCounts[$denomination->value] ?? 0,
            ];
        }

        $this->cashMovementsRows[] = [
            'cash_session_id' => $sessionId,
            'type' => CashMovementType::Opening->value,
            'payment_method_id' => $this->cashPaymentMethod->id,
            'amount' => $openingAmount,
            'sale_id' => null,
            'tendered_amount' => null,
            'reason' => null,
            'user_id' => $cashier->id,
            'created_at' => $ts,
        ];

        $this->openSessions[$pointOfSale->id] = [
            'id' => $sessionId,
            'point_of_sale' => $pointOfSale,
            'expected_cents' => [$this->cashPaymentMethod->id => $openingAmountCents],
        ];
    }

    /**
     * Closes with the movements as declared amounts: cash is counted bill by bill, so the cents
     * that never fit in a bill show up as a small, explained shortage.
     */
    private function closeSession(PointOfSale $pointOfSale, CarbonImmutable $at): void
    {
        $session = $this->openSessions[$pointOfSale->id] ?? null;

        if ($session === null) {
            return;
        }

        $sessionId = $session['id'];
        $expectedCentsByMethod = $session['expected_cents'];
        $cashCents = $expectedCentsByMethod[$this->cashPaymentMethod->id] ?? 0;

        $counts = $this->billCount(intdiv($cashCents, 100));
        $countedPesos = array_sum(array_map(
            fn (int $quantity, int $denomination): int => $quantity * $denomination,
            $counts,
            array_keys($counts),
        ));
        $countedCashCents = $countedPesos * 100;

        foreach ($counts as $denomination => $quantity) {
            $this->cashCountsRows[] = [
                'cash_session_id' => $sessionId,
                'moment' => CashCountMoment::Closing->value,
                'denomination' => $denomination,
                'quantity' => $quantity,
            ];
        }

        foreach ($expectedCentsByMethod as $methodId => $expectedCents) {
            $paymentMethod = $this->paymentMethodsById[$methodId] ?? $this->cashPaymentMethod;

            if ($paymentMethod->kind === PaymentMethodKind::Cash) {
                $declaredCents = $countedCashCents;
                $batchReference = null;
            } else {
                $declaredCents = $expectedCents;
                $batchReference = $paymentMethod->kind->requiresBatchReference()
                    ? 'Lote '.str_pad((string) $this->random->getInt(1, 999), 3, '0', STR_PAD_LEFT)
                    : null;
            }

            $this->cashClosureLinesRows[] = [
                'cash_session_id' => $sessionId,
                'payment_method_id' => $methodId,
                'expected_amount' => $this->centsToMoney($expectedCents),
                'declared_amount' => $this->centsToMoney($declaredCents),
                'difference' => $this->centsToMoney($declaredCents - $expectedCents),
                'batch_reference' => $batchReference,
            ];
        }

        $ts = $this->formatTimestamp($at);
        $this->cashSessionsRows[$sessionId]['status'] = CashSessionStatus::Closed->value;
        $this->cashSessionsRows[$sessionId]['closed_at'] = $ts;
        $this->cashSessionsRows[$sessionId]['closing_notes'] = $countedCashCents === $cashCents
            ? null
            : 'Diferencia menor: monedas y centavos que no entran en el conteo de billetes.';
        $this->cashSessionsRows[$sessionId]['updated_at'] = $ts;

        unset($this->openSessions[$pointOfSale->id]);
    }

    /**
     * Today's tills are closed at the current time instead of being left open.
     */
    private function closeRemainingSessions(): void
    {
        foreach (array_keys($this->openSessions) as $pointOfSaleId) {
            $this->closeSession($this->openSessions[$pointOfSaleId]['point_of_sale'], $this->realNow);
        }
    }

    /**
     * Greedy bill count for an amount in pesos; whatever is below the smallest bill stays out.
     *
     * @return array<int, int>
     */
    private function billCount(int $pesos): array
    {
        $counts = [];

        foreach (CashDenomination::cases() as $denomination) {
            $counts[$denomination->value] = intdiv($pesos, $denomination->value);
            $pesos %= $denomination->value;
        }

        return $counts;
    }

    private function counterSale(PointOfSale $pointOfSale, User $cashier, ?Customer $customer, CarbonImmutable $at): void
    {
        $session = $this->openSessions[$pointOfSale->id] ?? null;

        if ($session === null) {
            return;
        }

        $effectiveCustomer = $customer ?? $this->defaultCustomer;
        $warehouseId = $pointOfSale->warehouse_id;
        $basket = $this->pickBasket($this->weightedAllArticles, $this->random->getInt(2, 5));

        $lines = [];
        $totalCents = 0;
        $netCents = 0;
        $vatCents = 0;

        foreach ($basket as $article) {
            $quantity = $this->lineQuantity($article, $customer !== null);
            $quantityThousandths = $this->quantityToThousandths($quantity);
            $availableThousandths = $this->stockBalances[$warehouseId][$article->id] ?? 0;

            if ($availableThousandths < $quantityThousandths) {
                continue;
            }

            $resolvedPrice = $this->resolvePrice($article, PriceListChannel::Mostrador, $effectiveCustomer, $at);
            $quantityStr = $this->thousandthsToQuantity($quantityThousandths);
            $lineTotal = SaleItem::calculateLineTotal($quantityStr, $resolvedPrice['unit_price']);
            $vatRateStr = number_format((float) $article->vatRate->percentage, 2, '.', '');
            $breakdown = SaleItem::calculateVatBreakdown($lineTotal, $vatRateStr);

            $totalCents += $this->moneyToCents($lineTotal);
            $netCents += $this->moneyToCents($breakdown['net_amount']);
            $vatCents += $this->moneyToCents($breakdown['vat_amount']);

            $lines[] = [
                'article' => $article,
                'quantity_thousandths' => $quantityThousandths,
                'quantity' => $quantityStr,
                'unit_price' => $resolvedPrice['unit_price'],
                'price_list_id' => $resolvedPrice['price_list_id'],
                'line_total' => $lineTotal,
                'vat_rate_id' => $article->vatRate->id,
                'vat_rate' => $vatRateStr,
                'net_amount' => $breakdown['net_amount'],
                'vat_amount' => $breakdown['vat_amount'],
            ];

            $this->soldSinceRestock[$warehouseId][$article->id] = ($this->soldSinceRestock[$warehouseId][$article->id] ?? 0) + $quantity;
        }

        if ($lines === []) {
            return;
        }

        $confirmedAt = $at->addMinutes($this->random->getInt(1, 4));
        $openedTs = $this->formatTimestamp($at);
        $confirmedTs = $this->formatTimestamp($confirmedAt);
        $totalAmount = $this->centsToMoney($totalCents);

        $saleId = $this->nextIds['sales']++;

        $this->salesRows[] = [
            'id' => $saleId,
            'point_of_sale_id' => $pointOfSale->id,
            'channel' => SaleChannel::Mostrador->value,
            'cash_session_id' => $session['id'],
            'web_order_id' => null,
            'price_list_id' => null,
            'customer_id' => $effectiveCustomer->id,
            'user_id' => $cashier->id,
            'opened_at' => $openedTs,
            'status' => SaleStatus::Confirmed->value,
            'confirmed_at' => $confirmedTs,
            'shipping_amount' => '0.00',
            'total_amount' => $totalAmount,
            'created_at' => $openedTs,
            'updated_at' => $confirmedTs,
        ];

        foreach ($lines as $line) {
            $this->saleItemsRows[] = [
                'sale_id' => $saleId,
                'article_id' => $line['article']->id,
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
                'price_list_id' => $line['price_list_id'],
                'line_total' => $line['line_total'],
                'vat_rate_id' => $line['vat_rate_id'],
                'vat_rate' => $line['vat_rate'],
                'net_amount' => $line['net_amount'],
                'vat_amount' => $line['vat_amount'],
                'created_at' => $openedTs,
                'updated_at' => $openedTs,
            ];
        }

        foreach ($this->payments($totalAmount) as $payment) {
            $methodId = $payment['payment_method_id'];
            $amountCents = $this->moneyToCents($payment['amount']);

            $this->cashMovementsRows[] = [
                'cash_session_id' => $session['id'],
                'type' => CashMovementType::Sale->value,
                'payment_method_id' => $methodId,
                'amount' => $payment['amount'],
                'sale_id' => $saleId,
                'tendered_amount' => $payment['tendered_amount'] ?? null,
                'reason' => null,
                'user_id' => $cashier->id,
                'created_at' => $confirmedTs,
            ];

            $this->openSessions[$pointOfSale->id]['expected_cents'][$methodId] = ($this->openSessions[$pointOfSale->id]['expected_cents'][$methodId] ?? 0) + $amountCents;
        }

        // Stock movement (Salida por Venta)
        $movementId = $this->nextIds['stock_movements']++;
        $this->stockMovementsRows[] = [
            'id' => $movementId,
            'stock_movement_type_id' => $this->saleExitMovementTypeId,
            'warehouse_id' => $warehouseId,
            'supplier_voucher_id' => null,
            'reversal_of_movement_id' => null,
            'notes' => "Salida automática por venta #{$saleId}",
            'user_id' => $cashier->id,
            'created_at' => $confirmedTs,
            'sale_id' => $saleId,
        ];

        foreach ($lines as $line) {
            $articleId = $line['article']->id;
            $systemThousandths = $this->stockBalances[$warehouseId][$articleId] ?? 0;
            $deltaThousandths = -$line['quantity_thousandths'];
            $this->stockBalances[$warehouseId][$articleId] = $systemThousandths + $deltaThousandths;

            $this->stockMovementItemsRows[] = [
                'stock_movement_id' => $movementId,
                'article_id' => $articleId,
                'quantity' => $this->thousandthsToQuantity($deltaThousandths),
                'system_quantity' => $this->thousandthsToQuantity($systemThousandths),
            ];
        }

        $this->recordInvoice(
            saleId: $saleId,
            cashSessionId: $session['id'],
            pointOfSale: $pointOfSale,
            customer: $effectiveCustomer,
            lines: $lines,
            netAmount: $this->centsToMoney($netCents),
            vatAmount: $this->centsToMoney($vatCents),
            totalAmount: $totalAmount,
            shippingAmount: '0.00',
            userId: $cashier->id,
            issuedTs: $confirmedTs,
        );
    }

    /**
     * Distinct articles for one basket, popular articles more often.
     *
     * @param  list<Article>  $weighted
     * @return list<Article>
     */
    private function pickBasket(array $weighted, int $size): array
    {
        if ($weighted === []) {
            return [];
        }

        $basket = [];
        $maxIndex = count($weighted) - 1;

        for ($attempt = 0; $attempt < $size * 3 && count($basket) < $size; $attempt++) {
            $article = $weighted[$this->random->getInt(0, $maxIndex)];
            $basket[$article->id] = $article;
        }

        return array_values($basket);
    }

    private function lineQuantity(Article $article, bool $isBusinessCustomer): float
    {
        if ($article->allowsDecimalQuantity()) {
            return $this->random->getInt(5, 40) * 0.05;
        }

        $quantity = $this->random->getInt(1, 100) <= 75 ? 1 : $this->random->getInt(2, 4);

        return $isBusinessCustomer ? $quantity * $this->random->getInt(2, 4) : $quantity;
    }

    /**
     * Payment mix of a supermarket till; a few sales are split between cash and debit card.
     *
     * @return list<array{payment_method_id: int, amount: string, tendered_amount?: string}>
     */
    private function payments(string $total): array
    {
        $methods = $this->paymentMethodsByName;
        $cash = $this->cashPaymentMethod;
        $totalCents = $this->moneyToCents($total);
        $roll = $this->random->getInt(1, 100);

        if ($roll <= 8 && $totalCents > 200_000 && $methods->has('Tarjeta de Débito')) {
            $cashCents = intdiv($totalCents, 2 * 100_000) * 100_000;

            return [
                ['payment_method_id' => $cash->id, 'amount' => $this->centsToMoney($cashCents)],
                ['payment_method_id' => $methods['Tarjeta de Débito']->id, 'amount' => $this->centsToMoney($totalCents - $cashCents)],
            ];
        }

        $name = match (true) {
            $roll <= 50 => null,
            $roll <= 78 => 'Tarjeta de Débito',
            $roll <= 91 => 'Tarjeta de Crédito',
            $roll <= 97 => 'Mercado Pago',
            default => 'Transferencia Bancaria',
        };

        if ($name === null || ! $methods->has($name)) {
            // Customers hand over the next round amount and get change.
            $tenderedCents = (intdiv($totalCents, 100_000) + 1) * 100_000;

            return [['payment_method_id' => $cash->id, 'amount' => $total, 'tendered_amount' => $this->centsToMoney($tenderedCents)]];
        }

        return [['payment_method_id' => $methods[$name]->id, 'amount' => $total]];
    }

    /**
     * Online orders of one day: placed, reserved and paid at once, prepared within the hour and
     * delivered some hours later. Today's later steps fall after the current time and stay
     * pending, as in a live store.
     *
     * @param  list<Customer>  $customers
     * @param  Collection<int, Branch>  $pickupBranches
     * @return list<array{0: CarbonImmutable, 1: Closure}>
     */
    private function onlineEvents(CarbonImmutable $day, int $totalDays, array $customers, Collection $pickupBranches, User $warehouseUser): array
    {
        if ($customers === [] || $pickupBranches->isEmpty()) {
            return [];
        }

        // The web store grows faster than the counter: from ~1 every two days to ~2 a day.
        $progress = self::startsAt()->diffInDays($day) / max(1, $totalDays);
        $ordersCount = (int) round((0.5 + 1.5 * $progress) * self::WEEKDAY_FACTOR[$day->dayOfWeekIso] * $this->random->getFloat(0.5, 1.5));
        $events = [];

        for ($i = 0; $i < $ordersCount; $i++) {
            $placedAt = $day->setTime($this->random->getInt(8, 16), $this->random->getInt(0, 59));
            $preparedAt = $placedAt->addMinutes($this->random->getInt(30, 90));
            $deliveredAt = $preparedAt->addMinutes($this->random->getInt(60, 240));
            $customer = $customers[$this->random->getInt(0, count($customers) - 1)];
            $pickupBranch = $this->random->getInt(1, 100) <= 60 ? $pickupBranches[$this->random->getInt(0, $pickupBranches->count() - 1)] : null;
            $key = $day->toDateString().'#'.$i;

            $events[] = [$placedAt, function () use ($customer, $pickupBranch, $key, $placedAt): void {
                $placed = $this->placeOnlineOrder($customer, $pickupBranch, $placedAt);

                if ($placed !== null) {
                    $this->placedOrders[$key] = $placed;
                }
            }];
            $events[] = [$preparedAt, function () use ($key, $warehouseUser, $preparedAt): void {
                if (isset($this->placedOrders[$key])) {
                    $this->startOnlineOrderPreparation($this->placedOrders[$key]['order_id'], $warehouseUser, $preparedAt);
                }
            }];
            $events[] = [$deliveredAt, function () use ($key, $warehouseUser, $deliveredAt): void {
                if (isset($this->placedOrders[$key])) {
                    $this->deliverOnlineOrder($this->placedOrders[$key], $warehouseUser, $deliveredAt);
                    unset($this->placedOrders[$key]);
                }
            }];
        }

        return $events;
    }

    /**
     * @return array{order_id: int, sale_id: int, formatted_number: string, items: list<array{article_id: int, quantity_thousandths: int}>}|null
     */
    private function placeOnlineOrder(Customer $customer, ?Branch $pickupBranch, CarbonImmutable $placedAt): ?array
    {
        $onlineWarehouseId = $this->onlineWarehouse->id;
        $basket = $this->pickBasket($this->weightedPublishableArticles, $this->random->getInt(1, 5));

        $lines = [];
        $itemsCents = 0;
        $netCents = 0;
        $vatCents = 0;

        foreach ($basket as $article) {
            $quantity = $this->lineQuantity($article, false);
            $quantityThousandths = $this->quantityToThousandths($quantity);
            $availableThousandths = ($this->stockBalances[$onlineWarehouseId][$article->id] ?? 0) - ($this->onlineCommitted[$article->id] ?? 0);

            if ($availableThousandths < $quantityThousandths) {
                continue;
            }

            $resolvedPrice = $this->resolvePrice($article, PriceListChannel::Online, $customer, $placedAt);
            $quantityStr = $this->thousandthsToQuantity($quantityThousandths);
            $lineTotal = SaleItem::calculateLineTotal($quantityStr, $resolvedPrice['unit_price']);
            $vatRateStr = number_format((float) $article->vatRate->percentage, 2, '.', '');
            $breakdown = SaleItem::calculateVatBreakdown($lineTotal, $vatRateStr);

            $itemsCents += $this->moneyToCents($lineTotal);
            $netCents += $this->moneyToCents($breakdown['net_amount']);
            $vatCents += $this->moneyToCents($breakdown['vat_amount']);

            $lines[] = [
                'article' => $article,
                'quantity_thousandths' => $quantityThousandths,
                'quantity' => $quantityStr,
                'unit_price' => $resolvedPrice['unit_price'],
                'price_list_id' => $resolvedPrice['price_list_id'],
                'line_total' => $lineTotal,
                'vat_rate_id' => $article->vatRate->id,
                'vat_rate' => $vatRateStr,
                'net_amount' => $breakdown['net_amount'],
                'vat_amount' => $breakdown['vat_amount'],
            ];

            $this->onlineCommitted[$article->id] = ($this->onlineCommitted[$article->id] ?? 0) + $quantityThousandths;
            $this->soldSinceRestock[$onlineWarehouseId][$article->id] = ($this->soldSinceRestock[$onlineWarehouseId][$article->id] ?? 0) + $quantity;
        }

        if ($lines === []) {
            return null;
        }

        $itemsAmount = $this->centsToMoney($itemsCents);

        if ($pickupBranch !== null) {
            $deliveryMethod = DeliveryMethod::Pickup;
            $shippingAddress = null;
            $shippingCost = '0.00';
            $totalCents = $itemsCents;
        } else {
            $deliveryMethod = DeliveryMethod::Shipping;
            $shippingAddress = $customer->address ?? 'Domicilio del cliente, Salta';
            $shippingCost = number_format((float) config('ecommerce.shipping_cost', '2500.00'), 2, '.', '');
            $shippingCents = $this->moneyToCents($shippingCost);
            $totalCents = $itemsCents + $shippingCents;

            $shippingBreakdown = SaleItem::calculateVatBreakdown($shippingCost, '21.00');
            $netCents += $this->moneyToCents($shippingBreakdown['net_amount']);
            $vatCents += $this->moneyToCents($shippingBreakdown['vat_amount']);
        }

        $totalAmount = $this->centsToMoney($totalCents);
        $paidAt = $placedAt->addMinutes($this->random->getInt(2, 8));
        $placedTs = $this->formatTimestamp($placedAt);
        $paidTs = $this->formatTimestamp($paidAt);

        $orderId = $this->nextIds['web_orders']++;
        $orderNumber = ++$this->lastWebOrderNumber;
        $formattedNumber = sprintf('%08d', $orderNumber);

        $this->webOrdersRows[$orderId] = [
            'id' => $orderId,
            'number' => $orderNumber,
            'customer_id' => $customer->id,
            'status' => WebOrderStatus::Paid->value,
            'delivery_method' => $deliveryMethod->value,
            'pickup_branch_id' => $pickupBranch?->id,
            'shipping_address' => $shippingAddress,
            'shipping_notes' => null,
            'items_amount' => $itemsAmount,
            'shipping_cost' => $shippingCost,
            'total_amount' => $totalAmount,
            'mp_preference_id' => null,
            'mp_payment_id' => 'SEED-'.$formattedNumber,
            'paid_amount' => $totalAmount,
            'paid_at' => $paidTs,
            'preparation_started_at' => null,
            'prepared_by' => null,
            'delivered_at' => null,
            'delivered_by' => null,
            'notes' => null,
            'placed_at' => $placedTs,
            'created_at' => $placedTs,
            'updated_at' => $paidTs,
            'stock_reserved_until' => null,
            'payment_reservation_token' => null,
            'mp_init_point' => null,
            'mp_sandbox_init_point' => null,
        ];

        $deliveryItems = [];

        foreach ($lines as $line) {
            $this->webOrderItemsRows[] = [
                'web_order_id' => $orderId,
                'article_id' => $line['article']->id,
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
                'price_list_id' => $line['price_list_id'],
                'line_total' => $line['line_total'],
            ];

            $deliveryItems[] = [
                'article_id' => $line['article']->id,
                'quantity_thousandths' => $line['quantity_thousandths'],
            ];
        }

        // Convert paid web order to confirmed online sale + invoice (EPIC-15)
        $saleId = $this->nextIds['sales']++;

        $this->salesRows[] = [
            'id' => $saleId,
            'point_of_sale_id' => $this->onlinePointOfSale->id,
            'channel' => SaleChannel::Online->value,
            'cash_session_id' => null,
            'web_order_id' => $orderId,
            'price_list_id' => $lines[0]['price_list_id'],
            'customer_id' => $customer->id,
            'user_id' => null,
            'opened_at' => $placedTs,
            'status' => SaleStatus::Confirmed->value,
            'confirmed_at' => $paidTs,
            'shipping_amount' => $shippingCost,
            'total_amount' => $totalAmount,
            'created_at' => $paidTs,
            'updated_at' => $paidTs,
        ];

        foreach ($lines as $line) {
            $this->saleItemsRows[] = [
                'sale_id' => $saleId,
                'article_id' => $line['article']->id,
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
                'price_list_id' => $line['price_list_id'],
                'line_total' => $line['line_total'],
                'vat_rate_id' => $line['vat_rate_id'],
                'vat_rate' => $line['vat_rate'],
                'net_amount' => $line['net_amount'],
                'vat_amount' => $line['vat_amount'],
                'created_at' => $paidTs,
                'updated_at' => $paidTs,
            ];
        }

        $this->recordInvoice(
            saleId: $saleId,
            cashSessionId: null,
            pointOfSale: $this->onlinePointOfSale,
            customer: $customer,
            lines: $lines,
            netAmount: $this->centsToMoney($netCents),
            vatAmount: $this->centsToMoney($vatCents),
            totalAmount: $totalAmount,
            shippingAmount: $shippingCost,
            userId: null,
            issuedTs: $paidTs,
        );

        return [
            'order_id' => $orderId,
            'sale_id' => $saleId,
            'formatted_number' => $formattedNumber,
            'items' => $deliveryItems,
        ];
    }

    private function startOnlineOrderPreparation(int $orderId, User $warehouseUser, CarbonImmutable $preparedAt): void
    {
        $ts = $this->formatTimestamp($preparedAt);

        $this->webOrdersRows[$orderId]['status'] = WebOrderStatus::InPreparation->value;
        $this->webOrdersRows[$orderId]['preparation_started_at'] = $ts;
        $this->webOrdersRows[$orderId]['prepared_by'] = $warehouseUser->id;
        $this->webOrdersRows[$orderId]['updated_at'] = $ts;
    }

    /**
     * @param  array{order_id: int, sale_id: int, formatted_number: string, items: list<array{article_id: int, quantity_thousandths: int}>}  $placed
     */
    private function deliverOnlineOrder(array $placed, User $warehouseUser, CarbonImmutable $deliveredAt): void
    {
        $ts = $this->formatTimestamp($deliveredAt);
        $onlineWarehouseId = $this->onlineWarehouse->id;
        $movementId = $this->nextIds['stock_movements']++;

        $this->stockMovementsRows[] = [
            'id' => $movementId,
            'stock_movement_type_id' => $this->webDeliveryMovementTypeId,
            'warehouse_id' => $onlineWarehouseId,
            'supplier_voucher_id' => null,
            'reversal_of_movement_id' => null,
            'notes' => "Salida por entrega de pedido web #{$placed['formatted_number']}",
            'user_id' => $warehouseUser->id,
            'created_at' => $ts,
            'sale_id' => $placed['sale_id'],
        ];

        foreach ($placed['items'] as $item) {
            $articleId = $item['article_id'];
            $quantityThousandths = $item['quantity_thousandths'];
            $systemThousandths = $this->stockBalances[$onlineWarehouseId][$articleId] ?? 0;
            $deltaThousandths = -$quantityThousandths;

            $this->stockBalances[$onlineWarehouseId][$articleId] = $systemThousandths + $deltaThousandths;
            $this->onlineCommitted[$articleId] = max(0, ($this->onlineCommitted[$articleId] ?? 0) - $quantityThousandths);

            $this->stockMovementItemsRows[] = [
                'stock_movement_id' => $movementId,
                'article_id' => $articleId,
                'quantity' => $this->thousandthsToQuantity($deltaThousandths),
                'system_quantity' => $this->thousandthsToQuantity($systemThousandths),
            ];
        }

        $orderId = $placed['order_id'];
        $this->webOrdersRows[$orderId]['status'] = WebOrderStatus::Delivered->value;
        $this->webOrdersRows[$orderId]['delivered_at'] = $ts;
        $this->webOrdersRows[$orderId]['delivered_by'] = $warehouseUser->id;
        $this->webOrdersRows[$orderId]['updated_at'] = $ts;
    }

    /**
     * @param  list<array{
     *     article: Article,
     *     quantity_thousandths: int,
     *     quantity: string,
     *     unit_price: string,
     *     price_list_id: int,
     *     line_total: string,
     *     vat_rate_id: int,
     *     vat_rate: string,
     *     net_amount: string,
     *     vat_amount: string
     * }>  $lines
     */
    private function recordInvoice(
        int $saleId,
        ?int $cashSessionId,
        PointOfSale $pointOfSale,
        Customer $customer,
        array $lines,
        string $netAmount,
        string $vatAmount,
        string $totalAmount,
        string $shippingAmount,
        ?int $userId,
        string $issuedTs,
    ): void {
        $invoiceType = InvoiceType::forCustomer($customer);
        $nextNumber = ($this->invoiceNumbers[$pointOfSale->id][$invoiceType->value] ?? 0) + 1;
        $this->invoiceNumbers[$pointOfSale->id][$invoiceType->value] = $nextNumber;

        $invoiceId = $this->nextIds['invoices']++;

        $this->invoicesRows[] = [
            'id' => $invoiceId,
            'sale_id' => $saleId,
            'cash_session_id' => $cashSessionId,
            'point_of_sale_id' => $pointOfSale->id,
            'point_of_sale_number' => $pointOfSale->number,
            'type' => $invoiceType->value,
            'number' => $nextNumber,
            'issued_at' => $issuedTs,
            'customer_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_tax_condition' => $customer->tax_condition->value,
            'customer_id_type' => $customer->id_type->value,
            'customer_id_number' => $customer->id_number,
            'customer_address' => $customer->address,
            'net_amount' => $netAmount,
            'vat_amount' => $vatAmount,
            'total_amount' => $totalAmount,
            'user_id' => $userId,
            'created_at' => $issuedTs,
        ];

        foreach ($lines as $line) {
            $this->invoiceItemsRows[] = [
                'invoice_id' => $invoiceId,
                'article_id' => $line['article']->id,
                'description' => $line['article']->description,
                'quantity' => $line['quantity'],
                'unit_price' => $line['unit_price'],
                'vat_rate' => $line['vat_rate'],
                'net_amount' => $line['net_amount'],
                'vat_amount' => $line['vat_amount'],
                'line_total' => $line['line_total'],
            ];
        }

        if ((float) $shippingAmount > 0) {
            $shippingBreakdown = SaleItem::calculateVatBreakdown($shippingAmount, '21.00');

            $this->invoiceItemsRows[] = [
                'invoice_id' => $invoiceId,
                'article_id' => null,
                'description' => 'Envío a domicilio',
                'quantity' => '1.000',
                'unit_price' => $shippingAmount,
                'vat_rate' => '21.00',
                'net_amount' => $shippingBreakdown['net_amount'],
                'vat_amount' => $shippingBreakdown['vat_amount'],
                'line_total' => $shippingAmount,
            ];
        }
    }

    /**
     * Brings every warehouse back to its target stock with one remito and one invoice per supplier.
     * The target grows with what was sold since the previous restock, so busy articles never run dry.
     *
     * @param  Collection<int, Warehouse>  $warehouses
     */
    private function restock(Collection $warehouses, User $purchasingUser, CarbonImmutable $at): void
    {
        foreach ($warehouses as $warehouse) {
            $baseTarget = self::RESTOCK_BASE_TARGET[$warehouse->name];
            $itemsBySupplier = [];

            foreach ($this->articles as $article) {
                $supplier = $this->supplierByArticle[$article->id] ?? null;

                if ($supplier === null || ($warehouse->is_online_channel && ! $article->is_online_publishable)) {
                    continue;
                }

                $weighed = $article->allowsDecimalQuantity();
                $sold = $this->soldSinceRestock[$warehouse->id][$article->id] ?? 0;
                $target = max($weighed ? $baseTarget['weighed'] : $baseTarget['units'], $sold * 1.5);
                $currentBalance = ($this->stockBalances[$warehouse->id][$article->id] ?? 0) / 1000;
                $missing = $target - $currentBalance;
                $quantity = $weighed ? ceil($missing * 2) / 2 : ceil($missing);

                if ($quantity <= 0) {
                    continue;
                }

                $unitCost = round((float) $this->generalPrices[$article->id] * self::PURCHASE_COST_RATIO, 2);

                $itemsBySupplier[$supplier->id][] = [
                    'article_id' => $article->id,
                    'description' => $article->description,
                    'quantity' => number_format($quantity, 2, '.', ''),
                    'quantity_thousandths' => $this->quantityToThousandths($quantity),
                    'unit_of_measure' => $article->unitOfMeasure->abbreviation ?? $article->unitOfMeasure->name,
                    'unit_price' => number_format($unitCost, 2, '.', ''),
                    'line_total' => number_format(round($quantity * $unitCost, 2), 2, '.', ''),
                ];
            }

            foreach ($itemsBySupplier as $items) {
                $this->receivePurchase($this->supplierByArticle[$items[0]['article_id']], $warehouse, $items, $purchasingUser, $at);
            }

            $this->soldSinceRestock[$warehouse->id] = [];
        }
    }

    /**
     * @param  list<array{article_id: int, description: string, quantity: string, quantity_thousandths: int, unit_of_measure: string, unit_price: string, line_total: string}>  $items
     */
    private function receivePurchase(Supplier $supplier, Warehouse $warehouse, array $items, User $purchasingUser, CarbonImmutable $at): void
    {
        $total = $this->centsToMoney(array_sum(array_map(fn (array $item): int => $this->moneyToCents($item['line_total']), $items)));
        $number = str_pad((string) ($this->voucherNumbers[$supplier->id] = ($this->voucherNumbers[$supplier->id] ?? 0) + 1), 8, '0', STR_PAD_LEFT);
        $issueDate = $at->toDateString();
        $ts = $this->formatTimestamp($at);

        // 1. Remito (generates stock entry)
        $remitoId = $this->nextIds['supplier_vouchers']++;
        $this->supplierVouchersRows[$remitoId] = [
            'id' => $remitoId,
            'supplier_id' => $supplier->id,
            'warehouse_id' => $warehouse->id,
            'type' => SupplierVoucherType::Remito->value,
            'letter' => SupplierVoucherLetter::R->value,
            'point_of_sale' => self::SUPPLIER_VOUCHER_POINT_OF_SALE,
            'number' => $number,
            'issue_date' => $issueDate,
            'due_date' => null,
            'total_amount' => $total,
            'status' => SupplierVoucherStatus::Confirmed->value,
            'notes' => "Reposición semanal de {$warehouse->name}.",
            'annulled_at' => null,
            'annulled_by' => null,
            'annulment_reason' => null,
            'created_at' => $ts,
            'updated_at' => $ts,
        ];

        $movementId = $this->nextIds['stock_movements']++;
        $formattedRemito = SupplierVoucherLetter::R->value.' '.self::SUPPLIER_VOUCHER_POINT_OF_SALE.'-'.$number;
        $this->stockMovementsRows[] = [
            'id' => $movementId,
            'stock_movement_type_id' => $this->purchaseEntryMovementTypeId,
            'warehouse_id' => $warehouse->id,
            'supplier_voucher_id' => $remitoId,
            'reversal_of_movement_id' => null,
            'notes' => "Ingreso automático por remito {$formattedRemito}",
            'user_id' => $purchasingUser->id,
            'created_at' => $ts,
            'sale_id' => null,
        ];

        // 2. Invoice (due in 30 days, updates last_cost)
        $dueDate = $at->addDays(self::SUPPLIER_PAYMENT_TERM_DAYS)->toDateString();
        $invoiceLetter = $supplier->tax_condition === SupplierTaxCondition::ResponsibleInscripto
            ? SupplierVoucherLetter::A->value
            : SupplierVoucherLetter::C->value;

        $invoiceId = $this->nextIds['supplier_vouchers']++;
        $this->supplierVouchersRows[$invoiceId] = [
            'id' => $invoiceId,
            'supplier_id' => $supplier->id,
            'warehouse_id' => null,
            'type' => SupplierVoucherType::Invoice->value,
            'letter' => $invoiceLetter,
            'point_of_sale' => self::SUPPLIER_VOUCHER_POINT_OF_SALE,
            'number' => $number,
            'issue_date' => $issueDate,
            'due_date' => $dueDate,
            'total_amount' => $total,
            'status' => SupplierVoucherStatus::Pending->value,
            'notes' => "Factura de la reposición de {$warehouse->name}, pago a 30 días.",
            'annulled_at' => null,
            'annulled_by' => null,
            'annulment_reason' => null,
            'created_at' => $ts,
            'updated_at' => $ts,
        ];

        foreach ($items as $index => $item) {
            $position = $index + 1;

            $this->supplierVoucherItemsRows[] = [
                'supplier_voucher_id' => $remitoId,
                'position' => $position,
                'article_id' => $item['article_id'],
                'description' => $item['description'],
                'quantity' => $item['quantity'],
                'unit_of_measure' => $item['unit_of_measure'],
                'unit_price' => $item['unit_price'],
                'line_total' => $item['line_total'],
            ];

            $this->supplierVoucherItemsRows[] = [
                'supplier_voucher_id' => $invoiceId,
                'position' => $position,
                'article_id' => $item['article_id'],
                'description' => $item['description'],
                'quantity' => $item['quantity'],
                'unit_of_measure' => $item['unit_of_measure'],
                'unit_price' => $item['unit_price'],
                'line_total' => $item['line_total'],
            ];

            $articleId = $item['article_id'];
            $deltaThousandths = $item['quantity_thousandths'];
            $this->stockBalances[$warehouse->id][$articleId] = ($this->stockBalances[$warehouse->id][$articleId] ?? 0) + $deltaThousandths;

            $this->stockMovementItemsRows[] = [
                'stock_movement_id' => $movementId,
                'article_id' => $articleId,
                'quantity' => $this->thousandthsToQuantity($deltaThousandths),
                'system_quantity' => null,
            ];

            $this->lastPurchaseCosts[$supplier->id][$articleId] = $item['unit_price'];
        }

        $this->invoicesByDueDate[$dueDate][] = $invoiceId;
    }

    /**
     * Pays by bank transfer every simulated invoice due today, one payment order per supplier.
     */
    private function paySuppliers(CarbonImmutable $day, User $purchasingUser, CarbonImmutable $at): void
    {
        if ($this->transferPaymentMethod === null) {
            return;
        }

        $invoiceIds = $this->invoicesByDueDate[$day->toDateString()] ?? [];
        unset($this->invoicesByDueDate[$day->toDateString()]);

        if ($invoiceIds === []) {
            return;
        }

        $ts = $this->formatTimestamp($at);

        /** @var array<int, list<int>> $bySupplier */
        $bySupplier = [];

        foreach ($invoiceIds as $invoiceId) {
            $supplierId = (int) $this->supplierVouchersRows[$invoiceId]['supplier_id'];
            $bySupplier[$supplierId][] = $invoiceId;
        }

        foreach ($bySupplier as $supplierId => $supplierInvoiceIds) {
            $totalCents = 0;
            $items = [];

            foreach ($supplierInvoiceIds as $invoiceId) {
                $amount = (string) $this->supplierVouchersRows[$invoiceId]['total_amount'];
                $cents = $this->moneyToCents($amount);

                if ($cents <= 0) {
                    continue;
                }

                $totalCents += $cents;
                $items[] = [
                    'supplier_voucher_id' => $invoiceId,
                    'amount_applied' => $amount,
                ];
            }

            if ($items === []) {
                continue;
            }

            $totalAmount = $this->centsToMoney($totalCents);
            $paymentOrderId = $this->nextIds['payment_orders']++;
            $orderNumber = sprintf('OP-%06d', ++$this->lastPaymentOrderSequence);

            $this->paymentOrdersRows[] = [
                'id' => $paymentOrderId,
                'supplier_id' => $supplierId,
                'order_number' => $orderNumber,
                'date' => $day->toDateString(),
                'total_amount' => $totalAmount,
                'status' => PaymentOrderStatus::Issued->value,
                'notes' => 'Pago a 30 días de las reposiciones.',
                'user_id' => $purchasingUser->id,
                'created_at' => $ts,
            ];

            $this->paymentOrderMethodsRows[] = [
                'payment_order_id' => $paymentOrderId,
                'payment_method_id' => $this->transferPaymentMethod->id,
                'amount' => $totalAmount,
                'reference' => null,
                'source_account' => null,
                'transaction_number' => (string) $this->random->getInt(10_000_000, 99_999_999),
                'check_number' => null,
                'check_due_date' => null,
            ];

            foreach ($items as $item) {
                $this->paymentOrderItemsRows[] = [
                    'payment_order_id' => $paymentOrderId,
                    'supplier_voucher_id' => $item['supplier_voucher_id'],
                    'amount_applied' => $item['amount_applied'],
                ];

                $this->supplierVouchersRows[$item['supplier_voucher_id']]['status'] = SupplierVoucherStatus::Paid->value;
                $this->supplierVouchersRows[$item['supplier_voucher_id']]['updated_at'] = $ts;
            }
        }
    }

    /**
     * Resolve the unit price using the HU-056 cascade in memory:
     *   1. Customer's particular list (active + valid on $at)
     *   2. Channel list (active + valid on $at)
     *   3. General list (active + valid on $at)
     *
     * @return array{unit_price: string, price_list_id: int}
     */
    private function resolvePrice(Article $article, PriceListChannel $channel, Customer $customer, CarbonImmutable $at): array
    {
        $date = $at->toDateString();

        // Step 1: customer's particular list
        if ($customer->price_list_id !== null && isset($this->priceListsById[$customer->price_list_id])) {
            $list = $this->priceListsById[$customer->price_list_id];

            if (
                $list->scope === PriceListScope::Particular
                && $this->isPriceListValidOn($list, $date)
                && isset($this->priceMatrix[$list->id][$article->id])
            ) {
                return [
                    'unit_price' => $this->priceMatrix[$list->id][$article->id],
                    'price_list_id' => $list->id,
                ];
            }
        }

        // Step 2: channel list
        foreach ($this->channelPriceLists[$channel->value] ?? [] as $list) {
            if ($this->isPriceListValidOn($list, $date) && isset($this->priceMatrix[$list->id][$article->id])) {
                return [
                    'unit_price' => $this->priceMatrix[$list->id][$article->id],
                    'price_list_id' => $list->id,
                ];
            }
        }

        // Step 3: general fallback list
        foreach ($this->channelPriceLists[PriceListChannel::General->value] ?? [] as $list) {
            if ($this->isPriceListValidOn($list, $date) && isset($this->priceMatrix[$list->id][$article->id])) {
                return [
                    'unit_price' => $this->priceMatrix[$list->id][$article->id],
                    'price_list_id' => $list->id,
                ];
            }
        }

        throw new RuntimeException("El artículo #{$article->id} ({$article->description}) no tiene precio vigente el {$date}.");
    }

    private function isPriceListValidOn(PriceList $list, string $date): bool
    {
        if ($date < $list->valid_from->toDateString()) {
            return false;
        }

        $validTo = $list->valid_to?->toDateString();

        if ($validTo !== null && $date > $validTo) {
            return false;
        }

        return true;
    }

    private function persist(): void
    {
        DB::transaction(function (): void {
            $this->insertChunked('cash_sessions', array_values($this->cashSessionsRows));
            $this->insertChunked('cash_counts', $this->cashCountsRows);
            $this->insertChunked('cash_session_closure_lines', $this->cashClosureLinesRows);

            $this->insertChunked('web_orders', array_values($this->webOrdersRows));
            $this->insertChunked('web_order_items', $this->webOrderItemsRows);

            $this->insertChunked('sales', $this->salesRows);
            $this->insertChunked('sale_items', $this->saleItemsRows);
            $this->insertChunked('cash_movements', $this->cashMovementsRows);

            $this->insertChunked('invoices', $this->invoicesRows);
            $this->insertChunked('invoice_items', $this->invoiceItemsRows);

            $this->insertChunked('supplier_vouchers', array_values($this->supplierVouchersRows));
            $this->insertChunked('supplier_voucher_items', $this->supplierVoucherItemsRows);

            $this->insertChunked('payment_orders', $this->paymentOrdersRows);
            $this->insertChunked('payment_order_methods', $this->paymentOrderMethodsRows);
            $this->insertChunked('payment_order_items', $this->paymentOrderItemsRows);

            $this->insertChunked('stock_movements', $this->stockMovementsRows);
            $this->insertChunked('stock_movement_items', $this->stockMovementItemsRows);

            $this->upsertStockBalances();
            $this->updateLastPurchaseCosts();
            $this->syncSequences();
        });
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     */
    private function insertChunked(string $table, array $rows): void
    {
        if ($rows === []) {
            return;
        }

        foreach (array_chunk($rows, self::INSERT_CHUNK_SIZE) as $chunk) {
            DB::table($table)->insert($chunk);
        }
    }

    private function upsertStockBalances(): void
    {
        $now = $this->formatTimestamp($this->realNow);
        $rows = [];

        foreach ($this->stockBalances as $warehouseId => $articles) {
            foreach ($articles as $articleId => $thousandths) {
                $rows[] = [
                    'article_id' => $articleId,
                    'warehouse_id' => $warehouseId,
                    'quantity' => $this->thousandthsToQuantity($thousandths),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        if ($rows === []) {
            return;
        }

        foreach (array_chunk($rows, self::INSERT_CHUNK_SIZE) as $chunk) {
            DB::table('stock_balances')->upsert($chunk, ['article_id', 'warehouse_id'], ['quantity', 'updated_at']);
        }
    }

    private function updateLastPurchaseCosts(): void
    {
        $now = $this->formatTimestamp($this->realNow);

        foreach ($this->lastPurchaseCosts as $supplierId => $articles) {
            foreach ($articles as $articleId => $lastCost) {
                DB::table('article_supplier')
                    ->where('supplier_id', $supplierId)
                    ->where('article_id', $articleId)
                    ->update(['last_cost' => $lastCost, 'updated_at' => $now]);
            }
        }
    }

    /**
     * Advance PostgreSQL sequences past the explicitly inserted IDs so subsequent Eloquent
     * inserts never collide on primary keys.
     */
    private function syncSequences(): void
    {
        $tables = [
            'cash_sessions' => $this->cashSessionsRows !== [],
            'web_orders' => $this->webOrdersRows !== [],
            'sales' => $this->salesRows !== [],
            'invoices' => $this->invoicesRows !== [],
            'supplier_vouchers' => $this->supplierVouchersRows !== [],
            'payment_orders' => $this->paymentOrdersRows !== [],
            'stock_movements' => $this->stockMovementsRows !== [],
        ];

        foreach ($tables as $table => $inserted) {
            if (! $inserted) {
                continue;
            }

            DB::statement(
                "SELECT setval(pg_get_serial_sequence(?, 'id'), COALESCE((SELECT MAX(id) FROM \"{$table}\"), 1), true)",
                [$table],
            );
        }
    }

    private function quantityToThousandths(float $quantity): int
    {
        return (int) round($quantity * 1000);
    }

    private function thousandthsToQuantity(int $thousandths): string
    {
        return number_format($thousandths / 1000, 3, '.', '');
    }

    private function formatTimestamp(CarbonImmutable $at): string
    {
        return $at->format('Y-m-d H:i:s');
    }
}
