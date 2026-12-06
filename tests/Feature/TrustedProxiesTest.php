<?php

use Illuminate\Support\Facades\Route;

test('requests forwarded over https by the hosting proxy generate https urls', function () {
    Route::get('/_test/proxy-url', fn (): string => url('/destino'));

    $response = $this->get('/_test/proxy-url', [
        'X-Forwarded-Proto' => 'https',
        'X-Forwarded-Host' => 'la-linda.example.com',
        'X-Forwarded-Port' => '443',
    ]);

    $response->assertOk();
    expect($response->getContent())->toBe('https://la-linda.example.com/destino');
});
