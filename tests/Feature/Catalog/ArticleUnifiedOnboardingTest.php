<?php

use App\Actions\Ecommerce\ConsultOnlineCatalog;
use App\Actions\Ecommerce\GetOnlineAvailability;
use App\Enums\Pricing\PriceListChannel;
use App\Enums\Security\UserRole;
use App\Models\Catalog\Article;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Inventory\StockBalance;
use App\Models\Inventory\StockMovement;
use App\Models\Inventory\StockMovementType;
use App\Models\Inventory\Warehouse;
use App\Models\Pricing\PriceList;
use App\Models\Pricing\PriceListItem;
use App\Models\Pricing\VatRate;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function onboardingArticlePayload(array $overrides = []): array
{
    return array_merge([
        'description' => 'Aceite de Girasol Natura Botella 1.5 L',
        'internal_code' => 'ONB-0001',
        'barcode' => null,
        'category_id' => $overrides['category_id'] ?? Category::factory()->create(['is_active' => true])->id,
        'brand_id' => null,
        'unit_of_measure_id' => $overrides['unit_of_measure_id'] ?? UnitOfMeasure::factory()->create([
            'allows_decimal_quantity' => false,
        ])->id,
        'vat_rate_id' => array_key_exists('vat_rate_id', $overrides)
            ? $overrides['vat_rate_id']
            : VatRate::factory()->create(['percentage' => 21, 'is_active' => true])->id,
        'status' => 'active',
        'is_online_publishable' => true,
    ], $overrides);
}

function fakeOnboardingPng(string $name = 'producto.png'): UploadedFile
{
    $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

    return UploadedFile::fake()->createWithContent($name, $pngBytes);
}

function ensureInitialLoadMovementType(): StockMovementType
{
    return StockMovementType::query()->firstOrCreate(
        ['code' => StockMovementType::CODE_INITIAL_LOAD],
        [
            'name' => 'Carga inicial',
            'sign' => 1,
            'is_system' => true,
            'is_active' => true,
        ],
    );
}

test('administrador and gerente see price lists and warehouses on the dedicated article create page', function (UserRole $role) {
    $user = User::factory()->role($role)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $onlineWarehouse = Warehouse::factory()->online()->create();

    $this->actingAs($user)
        ->get(route('catalog.articles.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/create')
            ->has('priceLists', 1)
            ->where('priceLists.0.id', $onlineList->id)
            ->has('warehouses', 1)
            ->where('warehouses.0.id', $onlineWarehouse->id)
            ->where('onlineApplicablePriceListIds', [$onlineList->id])
            ->where('hasActiveOnlineWarehouse', true)
        );
})->with([
    'administrador' => [UserRole::Administrador],
    'gerente' => [UserRole::Gerente],
]);

test('compras sees warehouses but receives no price lists on the dedicated article create page', function () {
    $compras = User::factory()->role(UserRole::Compras)->create();
    PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $warehouse = Warehouse::factory()->online()->create();

    $this->actingAs($compras)
        ->get(route('catalog.articles.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/create')
            ->has('priceLists', 0)
            ->has('warehouses', 1)
            ->where('warehouses.0.id', $warehouse->id)
        );
});

test('creating an article with initial price and online stock makes it immediately visible and purchasable in ecommerce', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $onlineWarehouse = Warehouse::factory()->online()->create();
    ensureInitialLoadMovementType();

    $response = $this->actingAs($admin)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'initial_prices' => [
            ['price_list_id' => $onlineList->id, 'price' => '2499.50'],
        ],
        'initial_stocks' => [
            ['warehouse_id' => $onlineWarehouse->id, 'quantity' => '15'],
        ],
        'initial_stock_notes' => 'Stock inicial de lanzamiento',
    ]));

    $response
        ->assertRedirect(route('catalog.articles.index'))
        ->assertSessionHasNoErrors();

    $article = Article::query()->firstOrFail();

    expect(PriceListItem::query()
        ->where('price_list_id', $onlineList->id)
        ->where('article_id', $article->id)
        ->value('price'))->toBe('2499.50');

    expect(StockBalance::query()
        ->where('warehouse_id', $onlineWarehouse->id)
        ->where('article_id', $article->id)
        ->value('quantity'))->toBe('15.000');

    $movement = StockMovement::query()->with('type')->firstOrFail();
    expect($movement->type->code)->toBe(StockMovementType::CODE_INITIAL_LOAD);
    expect($movement->notes)->toBe('Stock inicial de lanzamiento');

    $catalogResults = app(ConsultOnlineCatalog::class)->execute();
    expect($catalogResults->total())->toBe(1);
    expect($catalogResults->items()[0]->id)->toBe($article->id);

    $availability = app(GetOnlineAvailability::class)->forArticle($article);
    expect($availability->isAvailable)->toBeTrue();
    expect($availability->availableQuantity)->toBe('15.000');
});

test('compras can create an article with initial stock but gets 403 if sending initial prices', function () {
    $compras = User::factory()->role(UserRole::Compras)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $onlineWarehouse = Warehouse::factory()->online()->create();
    ensureInitialLoadMovementType();

    // Trying to send initial_prices without manage-pricing must return 403 and create nothing.
    $this->actingAs($compras)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'internal_code' => 'FORBIDDEN-01',
        'initial_prices' => [
            ['price_list_id' => $onlineList->id, 'price' => '1000'],
        ],
    ]))->assertForbidden();

    expect(Article::query()->count())->toBe(0);

    // Sending initial_stocks (without initial_prices) succeeds for compras.
    $this->actingAs($compras)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'internal_code' => 'ALLOWED-01',
        'initial_stocks' => [
            ['warehouse_id' => $onlineWarehouse->id, 'quantity' => '10'],
        ],
    ]))->assertRedirect(route('catalog.articles.index'))
        ->assertSessionHasNoErrors();

    expect(Article::query()->where('internal_code', 'ALLOWED-01')->exists())->toBeTrue();
    expect(StockBalance::query()->where('warehouse_id', $onlineWarehouse->id)->value('quantity'))->toBe('10.000');
});

test('initial prices are rejected when the article is created as inactive', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    $this->actingAs($admin)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'status' => 'inactive',
        'vat_rate_id' => null,
        'initial_prices' => [
            ['price_list_id' => $onlineList->id, 'price' => '500'],
        ],
    ]))->assertSessionHasErrors(['initial_prices']);

    expect(Article::query()->count())->toBe(0);
});

test('initial stock validates decimal quantities according to the selected unit of measure', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $warehouse = Warehouse::factory()->online()->create();
    ensureInitialLoadMovementType();

    $discreteUnit = UnitOfMeasure::factory()->create([
        'name' => 'Unidad',
        'abbreviation' => 'u',
        'allows_decimal_quantity' => false,
    ]);

    $this->actingAs($admin)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'internal_code' => 'DEC-ERR-01',
        'unit_of_measure_id' => $discreteUnit->id,
        'initial_stocks' => [
            ['warehouse_id' => $warehouse->id, 'quantity' => '2.5'],
        ],
    ]))->assertSessionHasErrors(['initial_stocks.0.quantity']);

    expect(Article::query()->count())->toBe(0);

    $weightUnit = UnitOfMeasure::factory()->create([
        'name' => 'Kilogramo',
        'abbreviation' => 'kg',
        'allows_decimal_quantity' => true,
    ]);

    $this->actingAs($admin)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'internal_code' => 'DEC-OK-01',
        'unit_of_measure_id' => $weightUnit->id,
        'initial_stocks' => [
            ['warehouse_id' => $warehouse->id, 'quantity' => '2.5'],
        ],
    ]))->assertSessionHasNoErrors();

    expect(StockBalance::query()->where('warehouse_id', $warehouse->id)->value('quantity'))->toBe('2.500');
});

test('failing during initial stock rolls back the article, initial prices, and uploaded image', function () {
    Storage::fake();

    $admin = User::factory()->role(UserRole::Administrador)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $warehouse = Warehouse::factory()->online()->create();

    // Ensure no active initial_load movement type exists so CreateArticle fails during stock step.
    StockMovementType::query()->where('code', StockMovementType::CODE_INITIAL_LOAD)->delete();

    $this->actingAs($admin)->post(route('catalog.articles.store'), onboardingArticlePayload([
        'image' => fakeOnboardingPng('producto.png'),
        'initial_prices' => [
            ['price_list_id' => $onlineList->id, 'price' => '1200'],
        ],
        'initial_stocks' => [
            ['warehouse_id' => $warehouse->id, 'quantity' => '5'],
        ],
    ]))->assertSessionHasErrors(['initial_stocks']);

    expect(Article::query()->count())->toBe(0);
    expect(PriceListItem::query()->count())->toBe(0);
    expect(StockMovement::query()->count())->toBe(0);
    expect(Storage::disk()->allFiles('articles'))->toBeEmpty();
});

test('articles index reports accurate online readiness for visible, out_of_stock, pending, and not_publishable articles', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $onlineWarehouse = Warehouse::factory()->online()->create();

    $visibleArticle = Article::factory()->create([
        'description' => 'A - Visible completo',
        'is_online_publishable' => true,
    ]);
    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $visibleArticle->id,
        'price' => 1500,
    ]);
    StockBalance::factory()->create([
        'warehouse_id' => $onlineWarehouse->id,
        'article_id' => $visibleArticle->id,
        'quantity' => 8,
    ]);

    $outOfStockArticle = Article::factory()->create([
        'description' => 'B - Sin stock online',
        'is_online_publishable' => true,
    ]);
    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $outOfStockArticle->id,
        'price' => 1500,
    ]);

    $pendingArticle = Article::factory()->create([
        'description' => 'C - Falta precio y stock',
        'is_online_publishable' => true,
    ]);

    $notPublishableArticle = Article::factory()->create([
        'description' => 'D - Solo interno',
        'is_online_publishable' => false,
    ]);

    $this->actingAs($admin)
        ->get(route('catalog.articles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/index')
            ->where('onlineQuickActions.suggested_price_list_id', $onlineList->id)
            ->where('onlineQuickActions.online_warehouse_id', $onlineWarehouse->id)
            ->where('articles.data.0.id', $visibleArticle->id)
            ->where('articles.data.0.online_readiness.status', 'visible')
            ->where('articles.data.0.online_readiness.missing_requirements', [])
            ->where('articles.data.1.id', $outOfStockArticle->id)
            ->where('articles.data.1.online_readiness.status', 'out_of_stock')
            ->where('articles.data.1.online_readiness.has_online_price', true)
            ->where('articles.data.1.online_readiness.has_online_stock', false)
            ->where('articles.data.2.id', $pendingArticle->id)
            ->where('articles.data.2.online_readiness.status', 'pending')
            ->where('articles.data.2.online_readiness.has_online_price', false)
            ->where('articles.data.2.online_readiness.has_online_stock', false)
            ->where('articles.data.3.id', $notPublishableArticle->id)
            ->where('articles.data.3.online_readiness.status', 'not_publishable')
        );
});
