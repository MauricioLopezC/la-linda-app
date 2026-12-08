<?php

use App\Database\Connectors\RetryingPostgresConnector;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Sleep;

/**
 * Connector whose PDO creation throws the queued failures before handing out a real PDO.
 */
function flakyPostgresConnector(array $failures): RetryingPostgresConnector
{
    return new class($failures) extends RetryingPostgresConnector
    {
        public int $attempts = 0;

        /**
         * @param  array<int, string>  $failures
         */
        public function __construct(private array $failures) {}

        protected function createPdoConnection($dsn, $username, #[SensitiveParameter] $password, $options)
        {
            $this->attempts++;

            if ($this->failures !== []) {
                throw new PDOException(array_shift($this->failures));
            }

            return new PDO('sqlite::memory:');
        }
    };
}

const UNREACHABLE = 'SQLSTATE[08006] [7] connection to server at "postgres.railway.internal" (fd12::1), port 5432 failed: Connection refused';
const BAD_PASSWORD = 'SQLSTATE[08006] [7] connection to server at "postgres.railway.internal" (fd12::1), port 5432 failed: FATAL:  password authentication failed for user "postgres"';

beforeEach(function () {
    Sleep::fake();
});

it('uses the retrying connector for pgsql connections', function () {
    expect(app('db.connector.pgsql'))->toBeInstanceOf(RetryingPostgresConnector::class);
    expect(DB::connection()->getPdo())->toBeInstanceOf(PDO::class);
});

it('retries while the server is unreachable and then connects', function () {
    $connector = flakyPostgresConnector(array_fill(0, 6, UNREACHABLE));

    $pdo = $connector->createConnection('pgsql:', ['connect_retry_seconds' => 30], []);

    // Laravel's own connector already retries a refused connection once, immediately.
    expect($pdo)->toBeInstanceOf(PDO::class)
        ->and($connector->attempts)->toBe(7);
    Sleep::assertSleptTimes(3);
});

it('gives up once the retry window is spent', function () {
    $connector = flakyPostgresConnector(array_fill(0, 10, UNREACHABLE));

    expect(fn () => $connector->createConnection('pgsql:', ['connect_retry_seconds' => 2], []))
        ->toThrow(PDOException::class, 'Connection refused');
    expect($connector->attempts)->toBe(6);
    Sleep::assertSleptTimes(2);
});

it('does not retry when retries are disabled', function () {
    $connector = flakyPostgresConnector([UNREACHABLE, UNREACHABLE]);

    expect(fn () => $connector->createConnection('pgsql:', [], []))->toThrow(PDOException::class);
    expect($connector->attempts)->toBe(2);
    Sleep::assertNeverSlept();
});

it('does not retry when the server rejects the credentials', function () {
    $connector = flakyPostgresConnector([BAD_PASSWORD]);

    expect(fn () => $connector->createConnection('pgsql:', ['connect_retry_seconds' => 30], []))
        ->toThrow(PDOException::class, 'password authentication failed');
    expect($connector->attempts)->toBe(1);
    Sleep::assertNeverSlept();
});
