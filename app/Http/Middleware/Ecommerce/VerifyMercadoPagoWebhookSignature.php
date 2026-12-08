<?php

namespace App\Http\Middleware\Ecommerce;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class VerifyMercadoPagoWebhookSignature
{
    private const int MAX_TIMESTAMP_DRIFT_SECONDS = 300;

    /**
     * Validate Mercado Pago webhook HMAC-SHA256 signature and timestamp freshness.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) config('services.mercadopago.webhook_secret', '');

        if ($secret === '') {
            Log::warning('Mercado Pago webhook rejected: webhook secret is not configured.', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['error' => 'invalid_signature'], Response::HTTP_UNAUTHORIZED);
        }

        $signatureHeader = $request->header('x-signature');

        if (! is_string($signatureHeader) || trim($signatureHeader) === '') {
            Log::warning('Mercado Pago webhook rejected: missing x-signature header.', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['error' => 'invalid_signature'], Response::HTTP_UNAUTHORIZED);
        }

        $parsed = $this->parseSignatureHeader($signatureHeader);
        $timestamp = $parsed['ts'] ?? null;
        $receivedHash = $parsed['v1'] ?? null;

        if ($timestamp === null || $receivedHash === null || ! ctype_digit($timestamp)) {
            Log::warning('Mercado Pago webhook rejected: malformed x-signature header.', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['error' => 'invalid_signature'], Response::HTTP_UNAUTHORIZED);
        }

        if (abs(now()->getTimestamp() - (int) $timestamp) > self::MAX_TIMESTAMP_DRIFT_SECONDS) {
            Log::warning('Mercado Pago webhook rejected: timestamp outside allowed replay window.', [
                'ip' => $request->ip(),
                'ts' => $timestamp,
            ]);

            return response()->json(['error' => 'invalid_signature'], Response::HTTP_UNAUTHORIZED);
        }

        $manifest = $this->buildManifest($request, $timestamp);
        $expectedHash = hash_hmac('sha256', $manifest, $secret);

        if (! hash_equals($expectedHash, strtolower($receivedHash))) {
            Log::warning('Mercado Pago webhook rejected: invalid HMAC signature.', [
                'ip' => $request->ip(),
                'request_id' => $request->header('x-request-id'),
            ]);

            return response()->json(['error' => 'invalid_signature'], Response::HTTP_UNAUTHORIZED);
        }

        return $next($request);
    }

    /**
     * Parse the Mercado Pago x-signature header (`ts=...,v1=...`) into key-value pairs.
     *
     * @return array<string, string>
     */
    private function parseSignatureHeader(string $header): array
    {
        $parts = [];

        foreach (explode(',', $header) as $segment) {
            $pair = explode('=', trim($segment), 2);

            if (count($pair) !== 2) {
                continue;
            }

            $key = trim($pair[0]);
            $value = trim($pair[1]);

            if ($key !== '' && $value !== '') {
                $parts[$key] = $value;
            }
        }

        return $parts;
    }

    /**
     * Build the official Mercado Pago signature manifest (`id:...;request-id:...;ts:...;`).
     */
    private function buildManifest(Request $request, string $timestamp): string
    {
        $dataId = $request->query('data_id')
            ?? $request->query('data.id')
            ?? $request->input('data.id')
            ?? $request->input('id')
            ?? $request->query('id');

        $requestId = $request->header('x-request-id');

        $manifest = '';

        if (is_scalar($dataId) && (string) $dataId !== '') {
            $manifest .= 'id:'.strtolower((string) $dataId).';';
        }

        if (is_string($requestId) && trim($requestId) !== '') {
            $manifest .= 'request-id:'.trim($requestId).';';
        }

        $manifest .= "ts:{$timestamp};";

        return $manifest;
    }
}
