<?php

use App\Enums\Pricing\PriceListChannel;
use App\Enums\Security\UserRole;
use App\Models\Catalog\Article;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Inventory\StockBalance;
use App\Models\Inventory\Warehouse;
use App\Models\Pricing\PriceList;
use App\Models\Pricing\PriceListItem;
use App\Models\Pricing\VatRate;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function editArticlePayload(Article $article, array $overrides = []): array
{
    return array_merge([
        'description' => $article->description,
        'internal_code' => $article->internal_code,
        'barcode' => $article->barcode,
        'category_id' => $article->category_id,
        'brand_id' => $article->brand_id,
        'unit_of_measure_id' => $article->unit_of_measure_id,
        'vat_rate_id' => $article->vat_rate_id ?? VatRate::factory()->create(['percentage' => 21, 'is_active' => true])->id,
        'status' => $article->status->value,
        'is_online_publishable' => $article->is_online_publishable,
    ], $overrides);
}

test('administrador and gerente see active price lists, current prices and warehouse stocks on the article edit page', function (UserRole $role) {
    $user = User::factory()->role($role)->create();
    $article = Article::factory()->create(['is_online_publishable' => true]);

    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create(['name' => 'Lista Online']);
    $generalList = PriceList::factory()->forChannel(PriceListChannel::General)->create(['name' => 'Lista General']);
    PriceList::factory()->inactive()->create(['name' => 'Lista Inactiva']);

    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $article->id,
        'price' => 1950.50,
    ]);

    $onlineWarehouse = Warehouse::factory()->online()->create(['name' => 'Depósito Online']);
    $otherWarehouse = Warehouse::factory()->create(['name' => 'Depósito Central']);
    Warehouse::factory()->create(['name' => 'Depósito Inactivo', 'is_active' => false]);

    StockBalance::factory()->create([
        'article_id' => $article->id,
        'warehouse_id' => $onlineWarehouse->id,
        'quantity' => 14,
    ]);

    $this->actingAs($user)
        ->get(route('catalog.articles.edit', $article))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/edit')
            ->where('article.id', $article->id)
            ->where('article.online_readiness.status', 'visible')
            ->has('priceLists', 2)
            ->where('priceLists.0.id', $onlineList->id)
            ->where('priceLists.1.id', $generalList->id)
            ->has('articlePrices', 1)
            ->where('articlePrices.0.price_list_id', $onlineList->id)
            ->where('articlePrices.0.price', 1950.5)
            ->has('warehouseStocks', 2)
            ->where('warehouseStocks.0.warehouse_id', $onlineWarehouse->id)
            ->where('warehouseStocks.0.is_online_channel', true)
            ->where('warehouseStocks.0.quantity', 14)
            ->where('warehouseStocks.1.warehouse_id', $otherWarehouse->id)
            ->where('warehouseStocks.1.quantity', 0)
            ->where('onlineApplicablePriceListIds', [$onlineList->id, $generalList->id])
            ->where('hasActiveOnlineWarehouse', true)
        );
})->with([
    'administrador' => [UserRole::Administrador],
    'gerente' => [UserRole::Gerente],
]);

test('compras sees warehouse stocks but not price lists on the article edit page', function () {
    $compras = User::factory()->role(UserRole::Compras)->create();
    $article = Article::factory()->create();

    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $article->id,
        'price' => 1200,
    ]);
    $warehouse = Warehouse::factory()->online()->create();

    $this->actingAs($compras)
        ->get(route('catalog.articles.edit', $article))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/edit')
            ->where('article.id', $article->id)
            ->has('priceLists', 0)
            ->has('articlePrices', 0)
            ->has('warehouseStocks', 1)
            ->where('warehouseStocks.0.warehouse_id', $warehouse->id)
        );
});

test('roles without manage-catalog cannot open the article edit page', function (UserRole $role) {
    $user = User::factory()->role($role)->create();
    $article = Article::factory()->create();

    $this->actingAs($user)
        ->get(route('catalog.articles.edit', $article))
        ->assertForbidden();
})->with([
    'cajero' => [UserRole::Cajero],
    'deposito' => [UserRole::Deposito],
]);

test('editing an article can update, add and remove prices across active lists in one request', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $category = Category::factory()->create(['is_active' => true]);
    $unit = UnitOfMeasure::factory()->create(['allows_decimal_quantity' => false]);
    $vatRate = VatRate::factory()->create(['percentage' => 21, 'is_active' => true]);

    $article = Article::factory()->create([
        'category_id' => $category->id,
        'unit_of_measure_id' => $unit->id,
        'vat_rate_id' => $vatRate->id,
    ]);

    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();
    $generalList = PriceList::factory()->forChannel(PriceListChannel::General)->create();
    $mostradorList = PriceList::factory()->forChannel(PriceListChannel::Mostrador)->create();
    $inactiveList = PriceList::factory()->inactive()->create();

    // Existing prices: online (will be updated), general (will be removed), inactive (must remain untouched).
    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $article->id,
        'price' => 1000,
    ]);
    PriceListItem::factory()->create([
        'price_list_id' => $generalList->id,
        'article_id' => $article->id,
        'price' => 950,
    ]);
    PriceListItem::factory()->create([
        'price_list_id' => $inactiveList->id,
        'article_id' => $article->id,
        'price' => 800,
    ]);

    $this->actingAs($admin)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'description' => 'Aceite de Girasol Natura Botella 900 ml',
            'sync_prices' => true,
            'prices' => [
                ['price_list_id' => $onlineList->id, 'price' => '1450.75'],
                ['price_list_id' => $mostradorList->id, 'price' => '1390.00'],
            ],
        ]))
        ->assertRedirect(route('catalog.articles.index'))
        ->assertSessionHasNoErrors();

    expect($article->fresh()->description)->toBe('Aceite de Girasol Natura Botella 900 ml');

    expect((float) PriceListItem::query()
        ->where('price_list_id', $onlineList->id)
        ->where('article_id', $article->id)
        ->value('price'))->toBe(1450.75);

    expect((float) PriceListItem::query()
        ->where('price_list_id', $mostradorList->id)
        ->where('article_id', $article->id)
        ->value('price'))->toBe(1390.0);

    expect(PriceListItem::query()
        ->where('price_list_id', $generalList->id)
        ->where('article_id', $article->id)
        ->exists())->toBeFalse();

    // Inactive list price must not be affected.
    expect((float) PriceListItem::query()
        ->where('price_list_id', $inactiveList->id)
        ->where('article_id', $article->id)
        ->value('price'))->toBe(800.0);
});

test('clearing all prices with sync_prices removes the article from all active lists', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $article = Article::factory()->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $article->id,
        'price' => 500,
    ]);

    $this->actingAs($admin)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'sync_prices' => true,
            'prices' => [],
        ]))
        ->assertRedirect(route('catalog.articles.index'))
        ->assertSessionHasNoErrors();

    expect(PriceListItem::query()
        ->where('price_list_id', $onlineList->id)
        ->where('article_id', $article->id)
        ->exists())->toBeFalse();
});

test('updating an article without sync_prices preserves existing prices', function () {
    $compras = User::factory()->role(UserRole::Compras)->create();
    $article = Article::factory()->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    PriceListItem::factory()->create([
        'price_list_id' => $onlineList->id,
        'article_id' => $article->id,
        'price' => 2100,
    ]);

    $this->actingAs($compras)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'description' => 'Descripción Editada por Compras',
        ]))
        ->assertRedirect(route('catalog.articles.index'))
        ->assertSessionHasNoErrors();

    expect($article->fresh()->description)->toBe('Descripción Editada por Compras');
    expect((float) PriceListItem::query()
        ->where('price_list_id', $onlineList->id)
        ->where('article_id', $article->id)
        ->value('price'))->toBe(2100.0);
});

test('role without manage-pricing gets 403 when attempting to sync prices on update', function () {
    $compras = User::factory()->role(UserRole::Compras)->create();
    $article = Article::factory()->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    $this->actingAs($compras)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'sync_prices' => true,
            'prices' => [
                ['price_list_id' => $onlineList->id, 'price' => '999.00'],
            ],
        ]))
        ->assertForbidden();

    expect(PriceListItem::query()->where('article_id', $article->id)->exists())->toBeFalse();
});

test('cannot assign prices when setting an article to inactive', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $article = Article::factory()->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    $this->actingAs($admin)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'status' => 'inactive',
            'sync_prices' => true,
            'prices' => [
                ['price_list_id' => $onlineList->id, 'price' => '500.00'],
            ],
        ]))
        ->assertSessionHasErrors('prices');
});

test('rejects non-positive prices on article update', function () {
    $admin = User::factory()->role(UserRole::Administrador)->create();
    $article = Article::factory()->create();
    $onlineList = PriceList::factory()->forChannel(PriceListChannel::Online)->create();

    $this->actingAs($admin)
        ->put(route('catalog.articles.update', $article), editArticlePayload($article, [
            'sync_prices' => true,
            'prices' => [
                ['price_list_id' => $onlineList->id, 'price' => '0'],
            ],
        ]))
        ->assertSessionHasErrors('prices.0.price');
});
