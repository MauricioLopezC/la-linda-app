<?php

namespace App\Jobs\Ecommerce;

use App\Actions\Ecommerce\ProcessMercadoPagoPaymentNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;
use Throwable;

class ProcessMercadoPagoPaymentJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public readonly string $paymentId)
    {
        $this->onQueue('default');
    }

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [10, 60, 300];
    }

    /**
     * Execute the job.
     */
    public function handle(ProcessMercadoPagoPaymentNotification $processNotification): void
    {
        try {
            $processNotification->execute($this->paymentId);
        } catch (InvalidArgumentException $exception) {
            Log::error("Mercado Pago webhook: validation failed for payment {$this->paymentId}: {$exception->getMessage()}");
        } catch (Throwable $exception) {
            Log::error("Mercado Pago webhook: error processing payment {$this->paymentId}: {$exception->getMessage()}");

            throw $exception;
        }
    }
}
