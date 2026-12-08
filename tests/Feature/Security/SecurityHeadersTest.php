<?php

use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use App\Models\Catalog\Category;
use App\Models\Catalog\UnitOfMeasure;
use App\Models\Pricing\VatRate;
use App\Models\User;

test('web responses include defensive HTTP security headers', function () {
    $response = $this->get(route('home'));

    $response->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        ->assertHeaderMissing('Strict-Transport-Security');

    $csp = (string) $response->headers->get('Content-Security-Policy');

    expect($csp)
        ->toContain("default-src 'self'")
        ->toContain("script-src 'self' 'nonce-")
        ->toContain("style-src 'self' 'unsafe-inline'")
        ->toContain("img-src 'self' data: https:")
        ->toContain("frame-ancestors 'self'");
});

test('HSTS header is emitted in production environment', function () {
    $originalEnv = app()->environment();
    app()->detectEnvironment(fn (): string => 'production');

    try {
        $response = $this->get(route('home'));

        $response->assertOk()
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    } finally {
        app()->detectEnvironment(fn (): string => $originalEnv);
    }
});

test('storing an article rejects unsafe image_url schemes and accepts https URLs', function (string $unsafeUrl) {
    $admin = User::factory()->administrador()->create();
    $category = Category::factory()->create();
    $uom = UnitOfMeasure::factory()->create();
    $vatRate = VatRate::factory()->create(['is_active' => true]);

    $response = $this->actingAs($admin)->post(route('catalog.articles.store'), [
        'description' => 'Yerba Mate 1kg',
        'internal_code' => 'ART-SEC-01',
        'category_id' => $category->id,
        'unit_of_measure_id' => $uom->id,
        'vat_rate_id' => $vatRate->id,
        'status' => ArticleStatus::Active->value,
        'image_url' => $unsafeUrl,
    ]);

    $response->assertSessionHasErrors('image_url');
})->with([
    'javascript scheme' => ['javascript:alert(1)'],
    'data scheme' => ['data:image/svg+xml,<svg onload=alert(1)>'],
    'arbitrary text' => ['not-a-valid-url'],
]);

test('updating an article rejects javascript image_url and accepts valid https URL', function () {
    $admin = User::factory()->administrador()->create();
    $vatRate = VatRate::factory()->create(['is_active' => true]);
    $article = Article::factory()->create(['vat_rate_id' => $vatRate->id]);

    $invalid = $this->actingAs($admin)->put(route('catalog.articles.update', $article), [
        'description' => $article->description,
        'internal_code' => $article->internal_code,
        'category_id' => $article->category_id,
        'unit_of_measure_id' => $article->unit_of_measure_id,
        'vat_rate_id' => $vatRate->id,
        'status' => ArticleStatus::Active->value,
        'image_url' => 'javascript:alert(1)',
    ]);

    $invalid->assertSessionHasErrors('image_url');

    $valid = $this->actingAs($admin)->put(route('catalog.articles.update', $article), [
        'description' => $article->description,
        'internal_code' => $article->internal_code,
        'category_id' => $article->category_id,
        'unit_of_measure_id' => $article->unit_of_measure_id,
        'vat_rate_id' => $vatRate->id,
        'status' => ArticleStatus::Active->value,
        'image_url' => 'https://cdn.example.com/articles/yerba.jpg',
    ]);

    $valid->assertSessionHasNoErrors();
    expect($article->fresh()->image_url)->toBe('https://cdn.example.com/articles/yerba.jpg');
});
