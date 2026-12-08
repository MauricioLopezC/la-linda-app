<?php

namespace App\Providers;

use App\Database\Connectors\RetryingPostgresConnector;
use App\Enums\Security\Permission;
use App\Enums\Security\UserRole;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Symfony\Component\HttpFoundation\Response;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind('db.connector.pgsql', RetryingPostgresConnector::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureGates();
        $this->configureRateLimiting();
    }

    /**
     * Configure domain rate limiters for ecommerce checkout and payment endpoints (SEC-04).
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('checkout', fn (Request $request): Limit => Limit::perMinute(5)
            ->by((string) ($request->user()?->id ?: $request->ip()))
            ->response(fn (Request $request, array $headers): Response => $this->ecommerceThrottleResponse($request, $headers)));

        RateLimiter::for('order-payment', fn (Request $request): Limit => Limit::perMinute(10)
            ->by((string) ($request->user()?->id ?: $request->ip()))
            ->response(fn (Request $request, array $headers): Response => $this->ecommerceThrottleResponse($request, $headers)));
    }

    /**
     * @param  array<string, mixed>  $headers
     */
    private function ecommerceThrottleResponse(Request $request, array $headers): Response
    {
        $message = 'Demasiados intentos. Por favor esperá un minuto antes de reintentar.';

        if ($request->header('X-Inertia')) {
            return redirect()->back()->with('error', $message)->withHeaders($headers);
        }

        if ($request->expectsJson()) {
            return response()->json(['message' => $message], Response::HTTP_TOO_MANY_REQUESTS, $headers);
        }

        return response($message, Response::HTTP_TOO_MANY_REQUESTS, $headers);
    }

    /**
     * Module Gates (HU-004): one per Permission case, granted by the user's role. The
     * Administrador passes every check, including any Gate defined later, through Gate::before.
     */
    protected function configureGates(): void
    {
        Gate::before(fn (User $user): ?bool => $user->role === UserRole::Administrador ? true : null);

        foreach (Permission::cases() as $permission) {
            Gate::define($permission->value, fn (User $user): bool => $user->role->grants($permission));
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            $this->shouldProhibitDestructiveCommands(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * Destructive schema commands (migrate:fresh, migrate:refresh, db:wipe, ...)
     * stay blocked in production unless a one-off rebuild has been explicitly
     * authorized via the DB_ALLOW_DESTRUCTIVE_COMMANDS env flag.
     */
    protected function shouldProhibitDestructiveCommands(): bool
    {
        return app()->isProduction()
            && ! config('database.allow_destructive_commands');
    }
}
