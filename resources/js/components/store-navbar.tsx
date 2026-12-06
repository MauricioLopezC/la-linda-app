import { Link, router, usePage } from '@inertiajs/react';
import {
  ChevronDown,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  ReceiptText,
  ShoppingCart,
  Store,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { UserInfo } from '@/components/user-info';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { cn } from '@/lib/utils';
import { login, logout, panel } from '@/routes';
import { home, register as storeRegister } from '@/routes/tienda';
import { show as accountShow } from '@/routes/tienda/account';
import { index as cartIndex } from '@/routes/tienda/cart';
import { index as ordersIndex } from '@/routes/tienda/orders';
import type { BreadcrumbItem } from '@/types';

type Props = {
  breadcrumbs?: BreadcrumbItem[];
};

export function StoreNavbar({ breadcrumbs = [] }: Props) {
  const { auth, cartCount } = usePage().props;
  const user = auth?.user ?? null;
  const isInternalStaff = Boolean(user && user.role !== 'cliente');
  const effectiveCartCount = typeof cartCount === 'number' ? cartCount : 0;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const getInitials = useInitials();
  const cleanup = useMobileNavigation();
  const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();

  const isCatalogActive = isCurrentUrl(home());
  const isCartActive = isCurrentOrParentUrl(cartIndex());
  const isOrdersActive = isCurrentOrParentUrl(ordersIndex());
  const isAccountActive = isCurrentUrl(accountShow());

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    cleanup();
  };

  const handleLogout = () => {
    closeMobileMenu();
    router.flushAll();
  };

  const navLinkClass = (active: boolean) =>
    cn(
      'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      active
        ? 'bg-primary/10 font-semibold text-primary'
        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
    );

  const mobileLinkClass = (active: boolean) =>
    cn(
      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
      active
        ? 'bg-primary/10 font-semibold text-primary'
        : 'text-foreground hover:bg-accent',
    );

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
          {/* Left: Mobile trigger + Brand */}
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    aria-label="Abrir menú de navegación"
                  >
                    <Menu className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="flex h-full w-72 flex-col justify-between p-0"
                >
                  <div className="flex flex-col">
                    <SheetHeader className="border-b border-border px-5 py-4 text-left">
                      <SheetTitle className="flex items-center gap-2.5 text-base font-bold">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                          <AppLogoIcon className="size-4 fill-current" />
                        </span>
                        <span className="flex flex-col leading-tight">
                          <span>La Linda</span>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Tienda Online
                          </span>
                        </span>
                      </SheetTitle>
                    </SheetHeader>

                    <nav
                      aria-label="Navegación de la tienda"
                      className="flex flex-col gap-1 p-4"
                    >
                      <Link
                        href={home()}
                        prefetch
                        onClick={closeMobileMenu}
                        className={mobileLinkClass(isCatalogActive)}
                      >
                        <Store className="size-4" />
                        Catálogo
                      </Link>

                      <Link
                        href={cartIndex()}
                        prefetch
                        onClick={closeMobileMenu}
                        className={mobileLinkClass(isCartActive)}
                      >
                        <ShoppingCart className="size-4" />
                        <span className="flex-1">Carrito de compras</span>
                        {effectiveCartCount > 0 && (
                          <Badge className="h-5 min-w-5 rounded-full px-1.5 text-[11px]">
                            {effectiveCartCount > 99
                              ? '99+'
                              : effectiveCartCount}
                          </Badge>
                        )}
                      </Link>

                      {user && (
                        <>
                          <Link
                            href={ordersIndex()}
                            prefetch
                            onClick={closeMobileMenu}
                            className={mobileLinkClass(isOrdersActive)}
                          >
                            <ReceiptText className="size-4" />
                            Mis pedidos
                          </Link>
                          <Link
                            href={accountShow()}
                            prefetch
                            onClick={closeMobileMenu}
                            className={mobileLinkClass(isAccountActive)}
                          >
                            <UserIcon className="size-4" />
                            Mi cuenta
                          </Link>
                        </>
                      )}

                      {isInternalStaff && (
                        <>
                          <Separator className="my-2" />
                          <Link
                            href={panel()}
                            prefetch
                            onClick={closeMobileMenu}
                            className={mobileLinkClass(false)}
                          >
                            <LayoutGrid className="size-4" />
                            Panel de gestión
                          </Link>
                        </>
                      )}
                    </nav>
                  </div>

                  <div className="border-t border-border p-4">
                    {user ? (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-2 px-1 text-sm">
                          <UserInfo user={user} showEmail={true} />
                        </div>
                        <Button
                          variant="outline"
                          className="w-full justify-start gap-2"
                          asChild
                        >
                          <Link
                            href={logout()}
                            as="button"
                            onClick={handleLogout}
                          >
                            <LogOut className="size-4" />
                            Cerrar sesión
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <Button asChild className="w-full gap-2">
                          <Link
                            href={storeRegister()}
                            onClick={closeMobileMenu}
                          >
                            <UserPlus className="size-4" />
                            Registrarse
                          </Link>
                        </Button>
                        <Button
                          asChild
                          variant="outline"
                          className="w-full gap-2"
                        >
                          <Link href={login()} onClick={closeMobileMenu}>
                            <LogIn className="size-4" />
                            Iniciar sesión
                          </Link>
                        </Button>
                      </div>
                    )}
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            <Link
              href={home()}
              prefetch
              className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
                <AppLogoIcon className="size-5 fill-current" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-base font-bold tracking-tight text-foreground">
                  La Linda
                </span>
                <span className="hidden text-[11px] font-medium text-muted-foreground sm:block">
                  Tienda Online
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop navigation */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 md:flex"
          >
            <Link
              href={home()}
              prefetch
              className={navLinkClass(isCatalogActive)}
            >
              <Store className="size-4" />
              Catálogo
            </Link>

            {user && (
              <>
                <Link
                  href={ordersIndex()}
                  prefetch
                  className={navLinkClass(isOrdersActive)}
                >
                  <ReceiptText className="size-4" />
                  Mis pedidos
                </Link>
                <Link
                  href={accountShow()}
                  prefetch
                  className={navLinkClass(isAccountActive)}
                >
                  <UserIcon className="size-4" />
                  Mi cuenta
                </Link>
              </>
            )}
          </nav>

          {/* Right: Staff backlink, Cart, Auth/User menu */}
          <div className="flex items-center gap-2">
            {isInternalStaff && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="hidden gap-1.5 lg:inline-flex"
              >
                <Link href={panel()} prefetch>
                  <LayoutGrid className="size-4" />
                  Panel de gestión
                </Link>
              </Button>
            )}

            <Button
              variant={isCartActive ? 'secondary' : 'ghost'}
              size="sm"
              asChild
              className={cn(
                'relative gap-2',
                isCartActive && 'font-semibold text-primary',
              )}
              aria-label="Carrito de compras"
            >
              <Link href={cartIndex()} prefetch>
                <span className="relative flex items-center">
                  <ShoppingCart className="size-4" />
                  {effectiveCartCount > 0 && (
                    <Badge className="absolute -top-2.5 -right-3 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold sm:hidden">
                      {effectiveCartCount > 99 ? '99+' : effectiveCartCount}
                    </Badge>
                  )}
                </span>
                <span className="hidden sm:inline">Carrito</span>
                {effectiveCartCount > 0 && (
                  <Badge className="hidden h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold sm:inline-flex">
                    {effectiveCartCount > 99 ? '99+' : effectiveCartCount}
                  </Badge>
                )}
              </Link>
            </Button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2 rounded-full pr-2.5 pl-1.5"
                    aria-label="Menú de usuario"
                  >
                    <Avatar className="size-7 overflow-hidden rounded-full">
                      <AvatarImage src={user.avatar} alt={user.name} />
                      <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                        {getInitials(user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
                      {user.name}
                    </span>
                    <ChevronDown className="hidden size-3.5 text-muted-foreground sm:inline" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <DropdownMenuLabel className="p-0 font-normal">
                    <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                      <UserInfo user={user} showEmail={true} />
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                      <Link
                        className="block w-full cursor-pointer"
                        href={accountShow()}
                        prefetch
                        onClick={cleanup}
                      >
                        <UserIcon className="mr-2 size-4" />
                        Mi cuenta
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link
                        className="block w-full cursor-pointer"
                        href={ordersIndex()}
                        prefetch
                        onClick={cleanup}
                      >
                        <ReceiptText className="mr-2 size-4" />
                        Mis pedidos
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link
                        className="block w-full cursor-pointer"
                        href={cartIndex()}
                        prefetch
                        onClick={cleanup}
                      >
                        <ShoppingCart className="mr-2 size-4" />
                        Carrito de compras
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>

                  {isInternalStaff && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link
                          className="block w-full cursor-pointer"
                          href={panel()}
                          prefetch
                          onClick={cleanup}
                        >
                          <LayoutGrid className="mr-2 size-4" />
                          Panel de gestión
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}

                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link
                      className="block w-full cursor-pointer"
                      href={logout()}
                      as="button"
                      onClick={handleLogout}
                      data-test="logout-button"
                    >
                      <LogOut className="mr-2 size-4" />
                      Cerrar sesión
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="hidden sm:inline-flex"
                >
                  <Link href={login()}>Iniciar sesión</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href={storeRegister()}>Registrarse</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {breadcrumbs.length > 1 && (
        <div className="w-full border-b border-border/60 bg-background">
          <div className="mx-auto flex h-11 w-full max-w-7xl items-center px-4 text-sm text-muted-foreground md:px-6">
            <Breadcrumbs breadcrumbs={breadcrumbs} />
          </div>
        </div>
      )}
    </>
  );
}
