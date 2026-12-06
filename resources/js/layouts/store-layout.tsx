import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { StoreNavbar } from '@/components/store-navbar';
import { login } from '@/routes';
import { home, register as storeRegister } from '@/routes/tienda';
import { show as accountShow } from '@/routes/tienda/account';
import { index as cartIndex } from '@/routes/tienda/cart';
import { index as ordersIndex } from '@/routes/tienda/orders';
import type { BreadcrumbItem } from '@/types';

type Props = {
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
};

export default function StoreLayout({ breadcrumbs = [], children }: Props) {
  const { auth } = usePage().props;
  const user = auth?.user ?? null;

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <StoreNavbar breadcrumbs={breadcrumbs} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
        {children}
      </main>

      <footer className="mt-auto border-t border-border bg-card/50">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row md:px-6">
          <p className="font-medium text-foreground/80">
            Supermercados La Linda · Tienda Online
          </p>
          <nav
            aria-label="Enlaces de pie de página"
            className="flex flex-wrap items-center gap-4"
          >
            <Link
              href={home()}
              className="transition-colors hover:text-foreground"
            >
              Catálogo
            </Link>
            <Link
              href={cartIndex()}
              className="transition-colors hover:text-foreground"
            >
              Carrito
            </Link>
            {user ? (
              <>
                <Link
                  href={ordersIndex()}
                  className="transition-colors hover:text-foreground"
                >
                  Mis pedidos
                </Link>
                <Link
                  href={accountShow()}
                  className="transition-colors hover:text-foreground"
                >
                  Mi cuenta
                </Link>
              </>
            ) : (
              <>
                <Link
                  href={login()}
                  className="transition-colors hover:text-foreground"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href={storeRegister()}
                  className="transition-colors hover:text-foreground"
                >
                  Registrarse
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
