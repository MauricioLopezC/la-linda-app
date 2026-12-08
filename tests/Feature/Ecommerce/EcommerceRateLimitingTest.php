<?php

use App\Models\Customers\Customer;
use App\Models\Ecommerce\WebOrder;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

beforeEach(function () {
    RateLimiter::clear('checkout');
    RateLimiter::clear('order-payment');
});

test('checkout endpoint returns 429 on the 6th request within a minute and recovers after one minute', function () {
    $user = User::factory()->client()->create();

    for ($attempt = 1; $attempt <= 5; $attempt++) {
        $response = $this->actingAs($user)
            ->post(route('tienda.checkout.store'), []);

        expect($response->status())->not->toBe(429);
    }

    $blocked = $this->actingAs($user)
        ->post(route('tienda.checkout.store'), []);

    $blocked->assertStatus(429);
    expect($blocked->getContent())->toContain('Demasiados intentos. Por favor esperá un minuto antes de reintentar.');

    $this->travel(61)->seconds();

    $recovered = $this->actingAs($user)
        ->post(route('tienda.checkout.store'), []);

    expect($recovered->status())->not->toBe(429);
});

test('checkout throttle returns a friendly flash message for Inertia requests', function () {
    $user = User::factory()->client()->create();

    for ($attempt = 1; $attempt <= 5; $attempt++) {
        $this->actingAs($user)->post(route('tienda.checkout.store'), []);
    }

    $response = $this->actingAs($user)
        ->from(route('tienda.checkout.show'))
        ->withHeader('X-Inertia', 'true')
        ->post(route('tienda.checkout.store'), []);

    $response->assertRedirect(route('tienda.checkout.show'))
        ->assertSessionHas('error', 'Demasiados intentos. Por favor esperá un minuto antes de reintentar.');
});

test('order payment endpoint returns 429 on the 11th request within a minute and recovers after one minute', function () {
    $customer = Customer::factory()->create();
    $user = User::factory()->client()->create(['customer_id' => $customer->id]);
    $order = WebOrder::factory()->paid()->create([
        'customer_id' => $customer->id,
    ]);

    for ($attempt = 1; $attempt <= 10; $attempt++) {
        $response = $this->actingAs($user)
            ->post(route('tienda.orders.pay', $order));

        expect($response->status())->not->toBe(429);
    }

    $blocked = $this->actingAs($user)
        ->post(route('tienda.orders.pay', $order));

    $blocked->assertStatus(429);
    expect($blocked->getContent())->toContain('Demasiados intentos. Por favor esperá un minuto antes de reintentar.');

    $this->travel(61)->seconds();

    $recovered = $this->actingAs($user)
        ->post(route('tienda.orders.pay', $order));

    expect($recovered->status())->not->toBe(429);
});
