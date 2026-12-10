<?php

use App\Models\Catalog\Article;
use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Pricing\VatRate;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function articlePayload(array $overrides = []): array
{
    return array_merge([
        'description' => 'Duraznos en almíbar 820g',
        'internal_code' => 'ART-0001',
        'barcode' => null,
        'category_id' => Category::factory()->create()->id,
        'brand_id' => null,
        'unit_of_measure_id' => UnitOfMeasure::factory()->create()->id,
        'vat_rate_id' => VatRate::factory()->create(['percentage' => 21, 'is_active' => true])->id,
        'status' => 'active',
        'is_online_publishable' => false,
    ], $overrides);
}

test('guest cannot access article management', function () {
    $this->get(route('catalog.articles.index'))->assertRedirect(route('login'));
});

test('user can view article management', function () {
    $user = User::factory()->create();
    Article::factory()->count(2)->create();

    $this->actingAs($user)->get(route('catalog.articles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/index')
            ->has('articles.data', 2)
            ->where('articles.total', 2)
            ->where('articles.current_page', 1)
            ->where('articles.per_page', 10)
            ->where('filters.search', '')
            ->where('filters.sort', 'description')
            ->where('filters.direction', 'asc')
            ->where('filters.per_page', 10)
        );
});

test('article listing paginates and supports per_page and page query parameters', function () {
    $user = User::factory()->create();
    Article::factory()->count(15)->create();

    $this->actingAs($user)->get(route('catalog.articles.index', ['page' => 2, 'per_page' => 10]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('articles.data', 5)
            ->where('articles.total', 15)
            ->where('articles.current_page', 2)
            ->where('articles.last_page', 2)
            ->where('articles.per_page', 10)
        );

    $this->actingAs($user)->get(route('catalog.articles.index', ['per_page' => 25]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('articles.data', 15)
            ->where('articles.per_page', 25)
            ->where('filters.per_page', 25)
        );
});

test('article listing filters by search across description, internal code, barcode, brand and category', function () {
    $user = User::factory()->create();
    $brand = Brand::factory()->create(['name' => 'La Serenísima']);
    $category = Category::factory()->create(['name' => 'Lácteos']);

    $matching = Article::factory()->create([
        'description' => 'Leche Entera Tetra Brik 1 L',
        'internal_code' => 'LAC-001',
        'barcode' => '7790001112223',
        'brand_id' => $brand->id,
        'category_id' => $category->id,
    ]);

    Article::factory()->create([
        'description' => 'Yerba Mate Suave Paquete 1 kg',
        'internal_code' => 'YER-999',
        'barcode' => '7799998887776',
    ]);

    foreach (['leche', 'lac-001', '7790001112223', 'serenísima', 'lácteos'] as $term) {
        $this->actingAs($user)->get(route('catalog.articles.index', ['search' => $term]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('articles.data', 1)
                ->where('articles.data.0.id', $matching->id)
                ->where('filters.search', $term)
            );
    }
});

test('article listing sorts by direct and related columns and ignores invalid parameters', function () {
    $user = User::factory()->create();
    $brandAlpha = Brand::factory()->create(['name' => 'Alpha']);
    $brandZeta = Brand::factory()->create(['name' => 'Zeta']);
    $catBebidas = Category::factory()->create(['name' => 'Bebidas']);
    $catAlmacen = Category::factory()->create(['name' => 'Almacén']);

    $articleA = Article::factory()->create([
        'description' => 'Agua Mineral 1.5 L',
        'internal_code' => 'B-200',
        'brand_id' => $brandZeta->id,
        'category_id' => $catBebidas->id,
    ]);
    $articleB = Article::factory()->create([
        'description' => 'Yerba Mate 1 kg',
        'internal_code' => 'A-100',
        'brand_id' => $brandAlpha->id,
        'category_id' => $catAlmacen->id,
    ]);

    $this->actingAs($user)->get(route('catalog.articles.index', ['sort' => 'internal_code', 'direction' => 'asc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('articles.data.0.id', $articleB->id)
            ->where('articles.data.1.id', $articleA->id)
        );

    $this->actingAs($user)->get(route('catalog.articles.index', ['sort' => 'brand_name', 'direction' => 'desc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('articles.data.0.id', $articleA->id)
            ->where('articles.data.1.id', $articleB->id)
        );

    $this->actingAs($user)->get(route('catalog.articles.index', ['sort' => 'category_name', 'direction' => 'asc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('articles.data.0.id', $articleB->id)
            ->where('articles.data.1.id', $articleA->id)
        );

    $this->actingAs($user)->get(route('catalog.articles.index', [
        'sort' => 'non_existent_column',
        'direction' => 'invalid',
        'per_page' => 999,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'description')
            ->where('filters.direction', 'asc')
            ->where('filters.per_page', 10)
        );
});

test('user can create an article with only the required fields', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'barcode' => null,
        'brand_id' => null,
    ]))->assertSessionHasNoErrors();

    $article = Article::firstOrFail();
    expect($article->barcode)->toBeNull();
    expect($article->brand_id)->toBeNull();
    expect($article->status->value)->toBe('active');
});

test('user can create and update an article with all fields', function () {
    $user = User::factory()->create();
    $brand = Brand::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'description' => '  Duraznos en almíbar 820g ',
        'internal_code' => ' ART-0001 ',
        'barcode' => ' 7790895000017 ',
        'brand_id' => $brand->id,
        'is_online_publishable' => true,
    ]))->assertSessionHasNoErrors();

    $article = Article::firstOrFail();
    expect($article->description)->toBe('Duraznos en almíbar 820g');
    expect($article->internal_code)->toBe('ART-0001');
    expect($article->barcode)->toBe('7790895000017');
    expect($article->brand_id)->toBe($brand->id);
    expect($article->is_online_publishable)->toBeTrue();

    $newCategory = Category::factory()->create();
    $newUnit = UnitOfMeasure::factory()->create();

    $this->actingAs($user)->put(route('catalog.articles.update', $article), articlePayload([
        'description' => 'Duraznos en almíbar 820g (actualizado)',
        'internal_code' => $article->internal_code,
        'barcode' => $article->barcode,
        'category_id' => $newCategory->id,
        'brand_id' => null,
        'unit_of_measure_id' => $newUnit->id,
        'status' => 'inactive',
    ]))->assertSessionHasNoErrors();

    expect($article->fresh())
        ->description->toBe('Duraznos en almíbar 820g (actualizado)')
        ->category_id->toBe($newCategory->id)
        ->brand_id->toBeNull()
        ->unit_of_measure_id->toBe($newUnit->id);
    expect($article->fresh()->status->value)->toBe('inactive');
});

test('an article can be assigned to a subcategory', function () {
    $user = User::factory()->create();
    $root = Category::factory()->create();
    $subcategory = Category::factory()->childOf($root)->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'category_id' => $subcategory->id,
    ]))->assertSessionHasNoErrors();

    expect(Article::firstOrFail()->category_id)->toBe($subcategory->id);
});

test('internal code is unique ignoring case and outer spaces', function () {
    $user = User::factory()->create();
    Article::factory()->create(['internal_code' => 'ART-0001']);

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'internal_code' => '  art-0001 ',
    ]))->assertSessionHasErrors(['internal_code']);
});

test('database index protects normalized internal code uniqueness', function () {
    Article::factory()->create(['internal_code' => 'ART-0001']);

    expect(fn () => Article::factory()->create(['internal_code' => ' art-0001 ']))
        ->toThrow(QueryException::class);
});

test('barcode is unique when informed, ignoring case and outer spaces', function () {
    $user = User::factory()->create();
    Article::factory()->create(['barcode' => '7790895000017']);

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'internal_code' => 'ART-0002',
        'barcode' => ' 7790895000017 ',
    ]))->assertSessionHasErrors(['barcode']);
});

test('database index protects normalized barcode uniqueness', function () {
    Article::factory()->create(['barcode' => '7790895000017']);

    expect(fn () => Article::factory()->create(['barcode' => ' 7790895000017 ']))
        ->toThrow(QueryException::class);
});

test('barcode uniqueness is not enforced when it is left blank', function () {
    $user = User::factory()->create();
    Article::factory()->create(['barcode' => null, 'internal_code' => 'ART-0001']);

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'internal_code' => 'ART-0002',
        'barcode' => null,
    ]))->assertSessionHasNoErrors();

    expect(Article::query()->whereNull('barcode')->count())->toBe(2);
});

test('clearing a previously set barcode frees it for reuse by another article', function () {
    $user = User::factory()->create();
    $article = Article::factory()->create(['barcode' => '7790895000017']);

    $this->actingAs($user)->put(route('catalog.articles.update', $article), articlePayload([
        'internal_code' => $article->internal_code,
        'barcode' => null,
    ]))->assertSessionHasNoErrors();

    expect($article->fresh()->barcode)->toBeNull();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'internal_code' => 'ART-0002',
        'barcode' => '7790895000017',
    ]))->assertSessionHasNoErrors();

    $this->assertDatabaseHas('articles', ['internal_code' => 'ART-0002', 'barcode' => '7790895000017']);
});

test('description, internal code, category and unit of measure are required', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'description' => '',
        'internal_code' => '',
        'category_id' => '',
        'unit_of_measure_id' => '',
    ]))->assertSessionHasErrors(['description', 'internal_code', 'category_id', 'unit_of_measure_id']);
});

test('brand and barcode are not required', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'brand_id' => null,
        'barcode' => null,
    ]))->assertSessionHasNoErrors();
});

test('status can be set freely to active or inactive from the form', function () {
    $user = User::factory()->create();
    $article = Article::factory()->create();

    foreach (['inactive', 'active'] as $status) {
        $this->actingAs($user)->put(route('catalog.articles.update', $article), articlePayload([
            'internal_code' => $article->internal_code,
            'status' => $status,
        ]))->assertSessionHasNoErrors();

        expect($article->fresh()->status->value)->toBe($status);
    }

    $this->actingAs($user)->put(route('catalog.articles.update', $article), articlePayload([
        'internal_code' => $article->internal_code,
        'status' => 'discontinued',
    ]))->assertSessionHasErrors('status');
});

test('dar de baja an article sets it to inactive without deleting it', function () {
    $user = User::factory()->create();
    $article = Article::factory()->create();

    $this->actingAs($user)->delete(route('catalog.articles.destroy', $article))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('articles', ['id' => $article->id]);
    expect($article->fresh()->status->value)->toBe('inactive');
});

test('dar de baja an already inactive article keeps it inactive', function () {
    $user = User::factory()->create();
    $article = Article::factory()->inactive()->create();

    $this->actingAs($user)->delete(route('catalog.articles.destroy', $article))
        ->assertSessionHasNoErrors();

    expect($article->fresh()->status->value)->toBe('inactive');
});

test('creating an active article requires a vat rate', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'vat_rate_id' => null,
    ]))->assertSessionHasErrors(['vat_rate_id']);
});

test('cannot assign an inactive vat rate to an article', function () {
    $user = User::factory()->create();
    $inactiveRate = VatRate::factory()->create(['is_active' => false]);

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'vat_rate_id' => $inactiveRate->id,
    ]))->assertSessionHasErrors(['vat_rate_id']);
});

test('article management exposes active vat rates and article vat rate', function () {
    $user = User::factory()->create();
    $vatRate = VatRate::factory()->create(['percentage' => 21, 'is_active' => true]);
    $inactiveRate = VatRate::factory()->create(['percentage' => 10.5, 'is_active' => false]);
    $article = Article::factory()->create(['vat_rate_id' => $vatRate->id]);

    $this->actingAs($user)->get(route('catalog.articles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/articles/index')
            ->has('vatRates', 1)
            ->where('vatRates.0.id', $vatRate->id)
            ->where('articles.data.0.vat_rate_percentage', 21)
        );
});

function fakeArticleImage(string $name = 'producto.png', int $extraBytes = 0): UploadedFile
{
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

    return UploadedFile::fake()->createWithContent(
        $name,
        $extraBytes > 0 ? $png.str_repeat("\0", $extraBytes) : $png,
    );
}

test('user can create an article with an uploaded image served through the app', function () {
    Storage::fake();
    $user = User::factory()->create();
    $file = fakeArticleImage('duraznos.png');

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'image' => $file,
    ]))->assertSessionHasNoErrors();

    $article = Article::firstOrFail();

    expect($article->image_path)->not->toBeNull();
    expect($article->image_url)->toBeNull();
    Storage::disk()->assertExists($article->image_path);

    $resolvedUrl = $article->resolvedImageUrl();
    expect($resolvedUrl)->toStartWith("/articles/{$article->id}/image?v=");

    $this->actingAs($user)->get(route('catalog.articles.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('articles.data.0.image_url', $resolvedUrl)
        );

    // Publicly accessible for the e-commerce storefront, streamed through the app.
    auth()->logout();

    $response = $this->get($resolvedUrl);
    $response->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');
    expect((string) $response->headers->get('Content-Type'))->toStartWith('image/');
    expect((string) $response->headers->get('Cache-Control'))->toContain('public');
});

test('article image endpoint returns 404 when article has no uploaded image or file is missing', function () {
    Storage::fake();

    $withoutImage = Article::factory()->create(['image_path' => null]);
    $this->get(route('articles.image', $withoutImage))->assertNotFound();

    $withMissingFile = Article::factory()->create(['image_path' => 'articles/missing.jpg']);
    $this->get(route('articles.image', $withMissingFile))->assertNotFound();
});

test('user can replace an article image and previous file is deleted from disk', function () {
    Storage::fake();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'image' => fakeArticleImage('original.png'),
    ]))->assertSessionHasNoErrors();

    $article = Article::firstOrFail();
    $originalPath = $article->image_path;
    $originalUrl = $article->resolvedImageUrl();

    expect($originalPath)->not->toBeNull();
    Storage::disk()->assertExists($originalPath);

    $this->actingAs($user)->post(route('catalog.articles.update', $article), articlePayload([
        '_method' => 'put',
        'internal_code' => $article->internal_code,
        'image' => fakeArticleImage('replacement.png'),
    ]))->assertSessionHasNoErrors();

    $article->refresh();

    expect($article->image_path)->not->toBe($originalPath);
    Storage::disk()->assertMissing($originalPath);
    Storage::disk()->assertExists($article->image_path);
    expect($article->resolvedImageUrl())->not->toBe($originalUrl);
});

test('user can remove an article image on update', function () {
    Storage::fake();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'image' => fakeArticleImage('to-remove.png'),
    ]))->assertSessionHasNoErrors();

    $article = Article::firstOrFail();
    $storedPath = $article->image_path;
    Storage::disk()->assertExists($storedPath);

    $this->actingAs($user)->post(route('catalog.articles.update', $article), articlePayload([
        '_method' => 'put',
        'internal_code' => $article->internal_code,
        'remove_image' => true,
    ]))->assertSessionHasNoErrors();

    $article->refresh();

    expect($article->image_path)->toBeNull();
    expect($article->image_url)->toBeNull();
    expect($article->resolvedImageUrl())->toBeNull();
    Storage::disk()->assertMissing($storedPath);
});

test('article image upload rejects invalid mime types and files over 5mb', function () {
    Storage::fake();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'image' => UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
    ]))->assertSessionHasErrors(['image']);

    $this->actingAs($user)->post(route('catalog.articles.store'), articlePayload([
        'image' => fakeArticleImage('huge.png', 5_300_000),
    ]))->assertSessionHasErrors(['image']);

    expect(Article::count())->toBe(0);
});

test('seeded or legacy article image_url continues to resolve until replaced', function () {
    Storage::fake();
    $user = User::factory()->create();
    $article = Article::factory()->create([
        'image_url' => '/images/articles/ART-0001.webp',
        'image_path' => null,
    ]);

    expect($article->resolvedImageUrl())->toBe('/images/articles/ART-0001.webp');

    $this->actingAs($user)->post(route('catalog.articles.update', $article), articlePayload([
        '_method' => 'put',
        'internal_code' => $article->internal_code,
        'image' => fakeArticleImage('custom.png'),
    ]))->assertSessionHasNoErrors();

    $article->refresh();

    expect($article->image_path)->not->toBeNull();
    expect($article->image_url)->toBeNull();
    expect($article->resolvedImageUrl())->toStartWith("/articles/{$article->id}/image?v=");
});
