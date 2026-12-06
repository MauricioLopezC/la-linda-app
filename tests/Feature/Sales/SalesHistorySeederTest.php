<?php

use App\Actions\Reporting\GetDashboardRevenues;
use App\Actions\Sales\AddArticleToSale;
use App\Actions\Sales\ConfirmSalePayment;
use App\Actions\Sales\OpenCashSession;
use App\Actions\Sales\OpenSale;
use App\Enums\Ecommerce\WebOrderStatus;
use App\Enums\Purchasing\SupplierVoucherStatus;
use App\Enums\Purchasing\SupplierVoucherType;
use App\Enums\Sales\CashMovementType;
use App\Enums\Sales\CashSessionStatus;
use App\Enums\Sales\SaleChannel;
use App\Enums\Sales\SaleStatus;
use App\Enums\Security\UserRole;
use App\Models\Catalog\Article;
use App\Models\Ecommerce\WebOrder;
use App\Models\Inventory\StockBalance;
use App\Models\Inventory\StockMovement;
use App\Models\Inventory\StockMovementItem;
use App\Models\Inventory\StockMovementType;
use App\Models\Purchasing\PaymentOrder;
use App\Models\Purchasing\SupplierVoucher;
use App\Models\Sales\CashMovement;
use App\Models\Sales\CashSession;
use App\Models\Sales\Invoice;
use App\Models\Sales\PaymentMethod;
use App\Models\Sales\PointOfSale;
use App\Models\Sales\Sale;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Date;

/**
 * Seeding the history runs the real sales Actions sale by sale and takes seconds, so one test runs
 * every check over a single seed instead of seeding once per test.
 */
beforeEach(function () {
    Date::setTestNow(Date::parse('2026-10-16 15:00:00'));
});

it('simulates invoiced and paid sales with every cash session closed, and stock consistent with the kardex', function () {
    config(['demo.sales_history_days' => 10]);
    $this->seed(DatabaseSeeder::class);

    $counterSales = Sale::query()->where('channel', SaleChannel::Mostrador)->where('status', SaleStatus::Confirmed)->count();
    $onlineSales = Sale::query()->where('channel', SaleChannel::Online)->where('status', SaleStatus::Confirmed)->count();

    expect($counterSales)->toBeGreaterThan(40)
        ->and($onlineSales)->toBeGreaterThan(5)
        ->and(Sale::query()->min('confirmed_at'))->toStartWith('2026-10-06')
        ->and(PaymentOrder::query()->exists())->toBeFalse();

    $revenues = app(GetDashboardRevenues::class)->handle([
        'date_from' => '2026-10-06',
        'date_to' => '2026-10-16',
        'branch_id' => null,
        'channel' => null,
    ]);

    expect((float) $revenues->net_revenue)->toBeGreaterThan(0);

    // Every confirmed sale is invoiced and paid for its exact total, with correlative numbers.
    Sale::query()->where('status', SaleStatus::Confirmed)->with('invoice')->each(function (Sale $sale): void {
        expect($sale->invoice)->not->toBeNull()
            ->and($sale->invoice->total_amount)->toBe($sale->total_amount);

        if ($sale->channel === SaleChannel::Mostrador) {
            $paidCents = CashMovement::query()
                ->where('sale_id', $sale->id)
                ->where('type', CashMovementType::Sale)
                ->get()
                ->sum(fn (CashMovement $movement): int => (int) round((float) $movement->amount * 100));

            expect($paidCents)->toBe((int) round((float) $sale->total_amount * 100));
        }
    });

    Invoice::query()->get()->groupBy(fn (Invoice $invoice): string => $invoice->point_of_sale_id.'-'.$invoice->type->value)
        ->each(fn ($invoices) => expect($invoices->pluck('number')->sort()->values()->all())->toBe(range(1, $invoices->count())));

    expect(CashSession::query()->where('status', CashSessionStatus::Open)->exists())->toBeFalse()
        ->and(Sale::query()->where('status', SaleStatus::Open)->exists())->toBeFalse();

    // The stock matches the kardex, is never negative, and the online orders get delivered.
    expect(StockBalance::query()->where('quantity', '<', 0)->exists())->toBeFalse();

    StockBalance::query()->each(function (StockBalance $balance): void {
        $kardex = StockMovementItem::query()
            ->where('article_id', $balance->article_id)
            ->whereHas('stockMovement', fn ($query) => $query->where('warehouse_id', $balance->warehouse_id))
            ->sum('quantity');

        expect(round((float) $kardex, 3))->toBe(round((float) $balance->quantity, 3));
    });

    $initialLoad = StockMovementType::query()->where('code', StockMovementType::CODE_INITIAL_LOAD)->value('id');

    StockMovement::query()->get()->groupBy('warehouse_id')->each(function ($movements) use ($initialLoad): void {
        expect($movements->sortBy(['created_at', 'id'])->first()->stock_movement_type_id)->toBe($initialLoad);
    });

    expect(WebOrder::query()->where('status', WebOrderStatus::Delivered)->exists())->toBeTrue()
        ->and(WebOrder::query()->where('status', WebOrderStatus::Pending)->exists())->toBeFalse();

    // Sequences stay in sync after bulk inserts: real Actions can create new records without PK collisions.
    $cashier = User::query()->where('role', UserRole::Cajero)->firstOrFail();
    $pointOfSale = PointOfSale::query()->whereHas('warehouse', fn ($q) => $q->where('name', 'Depósito Central'))->firstOrFail();
    $article = Article::query()->active()->firstOrFail();
    $cash = PaymentMethod::query()->cash()->firstOrFail();

    app(OpenCashSession::class)->handle([
        'point_of_sale_id' => $pointOfSale->id,
        'counts' => [1000 => 5],
    ], $cashier->id);

    $newSale = app(OpenSale::class)->handle($cashier);
    app(AddArticleToSale::class)->handle($newSale, ['article_id' => $article->id, 'quantity' => 1]);
    $newSale->refresh();
    $confirmedSale = app(ConfirmSalePayment::class)->handle($newSale, [
        ['payment_method_id' => $cash->id, 'amount' => $newSale->total_amount],
    ], $cashier);

    expect($confirmedSale->status)->toBe(SaleStatus::Confirmed)
        ->and($confirmedSale->invoice)->not->toBeNull()
        ->and($confirmedSale->stockMovement)->not->toBeNull();
});

it('pays supplier invoices 30 days after restocking', function () {
    config(['demo.sales_history_days' => 35]);
    $this->seed(DatabaseSeeder::class);

    expect(PaymentOrder::query()->exists())->toBeTrue()
        ->and(SupplierVoucher::query()
            ->where('type', SupplierVoucherType::Invoice)
            ->where('status', SupplierVoucherStatus::Paid)
            ->exists())->toBeTrue();
});

it('does not simulate the history twice', function () {
    // One day is enough: the seeder skips the history when confirmed sales already exist.
    config(['demo.sales_history_days' => 1]);
    $this->seed(DatabaseSeeder::class);

    $sales = Sale::query()->count();

    expect($sales)->toBeGreaterThan(0);

    $this->seed(DatabaseSeeder::class);

    expect(Sale::query()->count())->toBe($sales);
});
