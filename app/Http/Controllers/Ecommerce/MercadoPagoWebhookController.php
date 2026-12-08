<?php

namespace App\Http\Controllers\Ecommerce;

use App\Http\Controllers\Controller;
use App\Jobs\Ecommerce\ProcessMercadoPagoPaymentJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MercadoPagoWebhookController extends Controller
{
    /**
     * Queue incoming payment notifications from the Mercado Pago webhook.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $type = $request->input('type') ?? $request->input('topic') ?? $request->query('topic');
        $paymentId = $request->input('data.id') ?? $request->input('id') ?? $request->query('id');

        // Gracefully ignore non-payment notifications or notifications without an id
        if ($type !== 'payment' && $type !== null && ! str_contains((string) $type, 'payment')) {
            return response()->json(['status' => 'ignored', 'reason' => 'non_payment_event']);
        }

        if (blank($paymentId)) {
            return response()->json(['status' => 'ignored', 'reason' => 'missing_payment_id']);
        }

        ProcessMercadoPagoPaymentJob::dispatch((string) $paymentId);

        return response()->json(['status' => 'queued']);
    }
}
