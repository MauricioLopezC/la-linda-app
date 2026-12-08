<?php

use App\Models\Catalog\Article;
use App\Models\Catalog\Brand;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('user can view brand management', function () {
    $user = User::factory()->create();
    Brand::factory()->count(2)->create();

    $this->actingAs($user)->get(route('catalog.brands.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/brands/index')
            ->has('brands.data', 2)
            ->where('brands.total', 2)
            ->where('brands.current_page', 1)
            ->where('brands.per_page', 10)
            ->where('filters.search', '')
            ->where('filters.sort', 'name')
            ->where('filters.direction', 'asc')
            ->where('filters.per_page', 10)
        );
});

test('brand listing paginates, searches, sorts and ignores invalid parameters', function () {
    $user = User::factory()->create();
    Brand::factory()->create(['name' => 'Alpha Brand', 'is_active' => true]);
    Brand::factory()->create(['name' => 'Zeta Brand', 'is_active' => false]);
    Brand::factory()->count(13)->create();

    $this->actingAs($user)->get(route('catalog.brands.index', ['page' => 2, 'per_page' => 10]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('brands.data', 5)
            ->where('brands.total', 15)
            ->where('brands.current_page', 2)
            ->where('brands.last_page', 2)
            ->where('brands.per_page', 10)
        );

    $this->actingAs($user)->get(route('catalog.brands.index', ['per_page' => 25]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('brands.data', 15)
            ->where('brands.per_page', 25)
            ->where('filters.per_page', 25)
        );

    $this->actingAs($user)->get(route('catalog.brands.index', ['search' => 'zeta']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('brands.data', 1)
            ->where('brands.data.0.name', 'Zeta Brand')
            ->where('filters.search', 'zeta')
        );

    $this->actingAs($user)->get(route('catalog.brands.index', [
        'sort' => 'name',
        'direction' => 'desc',
        'per_page' => 25,
    ]))
        ->assertOk()
        ->assertInertia(function (Assert $page): void {
            $page->where('filters.sort', 'name')
                ->where('filters.direction', 'desc');
            $names = collect($page->toArray()['props']['brands']['data'])
                ->pluck('name')
                ->all();
            $expected = Brand::query()
                ->orderByDesc('name')
                ->orderBy('id')
                ->pluck('name')
                ->all();
            expect($names)->toBe($expected);
        });

    $this->actingAs($user)->get(route('catalog.brands.index', [
        'sort' => 'non_existent_column',
        'direction' => 'invalid',
        'per_page' => 999,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'name')
            ->where('filters.direction', 'asc')
            ->where('filters.per_page', 10)
        );
});

test('user can create and update a brand', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.brands.store'), [
        'name' => '  Arcor ',
        'is_active' => true,
    ])->assertSessionHasNoErrors();

    $brand = Brand::firstOrFail();
    expect($brand->name)->toBe('Arcor');

    $this->actingAs($user)->put(route('catalog.brands.update', $brand), [
        'name' => 'Arcor Alimentos',
        'is_active' => true,
    ])->assertSessionHasNoErrors();

    expect($brand->fresh()->name)->toBe('Arcor Alimentos');
});

test('brand name is unique ignoring case and outer spaces', function () {
    $user = User::factory()->create();
    Brand::factory()->create(['name' => 'La Serenísima']);

    $this->actingAs($user)->post(route('catalog.brands.store'), [
        'name' => '  LA SERENÍSIMA ',
    ])->assertSessionHasErrors(['name']);
});

test('brand status can be toggled when it has no associated articles', function () {
    $user = User::factory()->create();
    $brand = Brand::factory()->create();

    $this->actingAs($user)->patch(route('catalog.brands.toggle', $brand))
        ->assertSessionHasNoErrors();

    expect($brand->fresh()->is_active)->toBeFalse();
});

test('brand cannot be deactivated while it has associated articles', function () {
    $user = User::factory()->create();
    $brand = Brand::factory()->create();
    Article::factory()->create(['brand_id' => $brand->id]);

    $this->actingAs($user)->patch(route('catalog.brands.toggle', $brand))
        ->assertSessionHasErrors(['brand']);

    expect($brand->fresh()->is_active)->toBeTrue();
});
