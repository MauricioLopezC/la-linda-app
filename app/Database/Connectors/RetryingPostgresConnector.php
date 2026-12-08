<?php

namespace App\Database\Connectors;

use Illuminate\Database\Connectors\PostgresConnector;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use PDO;
use PDOException;

/**
 * Postgres connector that keeps retrying while the server is unreachable.
 *
 * In production the Postgres service sleeps when idle and is woken by the first
 * private-network connection, which can be refused or time out while it boots. Instead
 * of failing that first request, retry once per second for up to the configured
 * `connect_retry_seconds`. Credential or unknown-database errors are never retried.
 */
class RetryingPostgresConnector extends PostgresConnector
{
    /**
     * @param  string  $dsn
     * @param  array<string, mixed>  $config
     * @param  array<int, mixed>  $options
     */
    public function createConnection($dsn, array $config, array $options): PDO
    {
        $remainingRetries = (int) ($config['connect_retry_seconds'] ?? 0);

        while (true) {
            try {
                return parent::createConnection($dsn, $config, $options);
            } catch (PDOException $exception) {
                if ($remainingRetries <= 0 || ! $this->isServerUnreachable($exception)) {
                    throw $exception;
                }

                $remainingRetries--;

                Sleep::for(1)->second();
            }
        }
    }

    /**
     * libpq reports every connect failure as SQLSTATE 08006, so tell a server that isn't
     * up yet apart from one that answered and rejected the login.
     */
    protected function isServerUnreachable(PDOException $exception): bool
    {
        $message = $exception->getMessage();

        if (! Str::contains($message, ['SQLSTATE[08', 'could not connect', 'Connection refused', 'timeout expired'])) {
            return false;
        }

        return ! Str::contains($message, [
            'password authentication failed',
            'no pg_hba.conf entry',
            'does not exist',
        ]);
    }
}
