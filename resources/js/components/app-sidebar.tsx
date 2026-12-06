import { Link, usePage } from '@inertiajs/react';
import {
  Banknote,
  Boxes,
  Building2,
  CreditCard,
  FileEdit,
  FolderTree,
  FolderGit2,
  History,
  Landmark,
  Package,
  Percent,
  ReceiptText,
  Ruler,
  ShoppingBag,
  ShoppingCart,
  Tags,
  LayoutGrid,
  Sliders,
  Truck,
  Users,
  UserCog,
  Vault,
  Wallet,
  Warehouse,
  Store,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { dashboard, panel } from '@/routes';
import { index as articles } from '@/routes/catalog/articles';
import { index as brands } from '@/routes/catalog/brands';
import { index as categories } from '@/routes/catalog/categories';
import { index as unitsOfMeasure } from '@/routes/catalog/units-of-measure';
import { index as customers } from '@/routes/customers';
import { index as warehouseOrders } from '@/routes/ecommerce/orders';
import { create as adjustmentsCreate } from '@/routes/inventory/adjustments';
import { index as movements } from '@/routes/inventory/movements';
import { index as stockParameters } from '@/routes/inventory/parameters';
import { index as stocks } from '@/routes/inventory/stocks';
import { index as warehouses } from '@/routes/inventory/warehouses';
import { index as branches } from '@/routes/organization/branches';
import { index as priceLists } from '@/routes/pricing/price-lists';
import { index as vatRates } from '@/routes/pricing/vat-rates';
import { index as accountStatement } from '@/routes/purchasing/account-statement';
import { index as purchaseOrders } from '@/routes/purchasing/orders';
import { index as paymentOrders } from '@/routes/purchasing/payment-orders';
import { index as suppliers } from '@/routes/purchasing/suppliers';
import { index as supplierVouchers } from '@/routes/purchasing/vouchers';
import { current as currentCashSession } from '@/routes/sales/cash-sessions';
import { index as paymentMethods } from '@/routes/sales/payment-methods';
import { index as pointsOfSale } from '@/routes/sales/points-of-sale';
import { index as sales } from '@/routes/sales/sales';
import { home as storeHome } from '@/routes/tienda';
import type { NavGroup, NavItem } from '@/types';

const navGroups: NavGroup[] = [
  {
    label: 'General',
    items: [
      {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
        permission: 'view-dashboard',
      },
    ],
  },
  {
    label: 'Catálogo',
    items: [
      {
        title: 'Artículos',
        href: articles(),
        icon: Package,
        permission: 'manage-catalog',
      },
      {
        title: 'Categorías',
        href: categories(),
        icon: FolderTree,
        permission: 'manage-catalog',
      },
      {
        title: 'Marcas',
        href: brands(),
        icon: Tags,
        permission: 'manage-catalog',
      },
      {
        title: 'Unidades de medida',
        href: unitsOfMeasure(),
        icon: Ruler,
        permission: 'manage-catalog',
      },
    ],
  },
  {
    label: 'Inventario',
    items: [
      {
        title: 'Pedidos a preparar',
        href: warehouseOrders(),
        icon: Package,
        permission: 'manage-web-orders',
      },
      {
        title: 'Existencias',
        href: stocks(),
        icon: Boxes,
        permission: 'manage-stock',
      },
      {
        title: 'Ajuste de Stock',
        href: adjustmentsCreate(),
        icon: FileEdit,
        permission: 'manage-stock',
      },
      {
        title: 'Historial de Movimientos',
        href: movements(),
        icon: History,
        permission: 'manage-stock',
      },
      {
        title: 'Depósitos',
        href: warehouses(),
        icon: Warehouse,
        permission: 'manage-organization',
      },
      {
        title: 'Parámetros de Stock',
        href: stockParameters(),
        icon: Sliders,
        permission: 'manage-organization',
      },
    ],
  },
  {
    label: 'Compras',
    items: [
      {
        title: 'Proveedores',
        href: suppliers(),
        icon: Truck,
        permission: 'manage-purchases',
      },
      {
        title: 'Órdenes de Compra',
        href: purchaseOrders(),
        icon: ShoppingCart,
        permission: 'manage-purchases',
      },
      {
        title: 'Comprobantes',
        href: supplierVouchers(),
        icon: ReceiptText,
        permission: 'manage-purchases',
      },
      {
        title: 'Órdenes de Pago',
        href: paymentOrders(),
        icon: Wallet,
        permission: 'manage-purchases',
      },
      {
        title: 'Cuenta Corriente',
        href: accountStatement(),
        icon: Landmark,
        permission: 'manage-purchases',
      },
    ],
  },
  {
    label: 'Organización',
    items: [
      {
        title: 'Sucursales',
        href: branches(),
        icon: Building2,
        permission: 'manage-organization',
      },
      {
        title: 'Puntos de Venta',
        href: pointsOfSale(),
        icon: Store,
        permission: 'manage-organization',
      },
    ],
  },
  {
    label: 'Ventas',
    items: [
      {
        title: 'Turno de caja',
        href: currentCashSession(),
        icon: Vault,
        permission: 'operate-cash',
      },
      {
        title: 'Ventas',
        href: sales(),
        icon: ShoppingBag,
        permission: 'operate-cash',
      },
      {
        title: 'Clientes',
        href: customers(),
        icon: Users,
        permission: 'manage-customers',
      },
      {
        title: 'Medios de Pago',
        href: paymentMethods(),
        icon: CreditCard,
        permission: 'manage-organization',
      },
    ],
  },
  {
    label: 'Precios',
    items: [
      {
        title: 'Listas de Precios',
        href: priceLists(),
        icon: Banknote,
        permission: 'manage-pricing',
      },
      {
        title: 'Alícuotas de IVA',
        href: vatRates(),
        icon: Percent,
        permission: 'manage-organization',
      },
    ],
  },
  {
    label: 'Configuración',
    items: [
      {
        title: 'Usuarios',
        href: '/settings/users',
        icon: UserCog,
        permission: 'manage-users',
      },
    ],
  },
  {
    label: 'Tienda Online',
    items: [
      {
        title: 'Ir a la tienda online',
        href: storeHome(),
        icon: Store,
      },
    ],
  },
];

const footerNavItems: NavItem[] = [
  {
    title: 'Repositorio',
    href: 'https://github.com/MauricioLopezC/la-linda-app',
    icon: FolderGit2,
  },
  // Todavía no hay un destino para la documentación del proyecto.
  // {
  //   title: 'Documentación',
  //   href: '',
  //   icon: BookOpen,
  // },
];

export function AppSidebar() {
  const { auth } = usePage().props;
  const { state } = useSidebar();

  const groups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || auth.can?.[item.permission],
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={panel()} prefetch>
                <AppLogo showName={state !== 'collapsed'} />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain groups={groups} />
      </SidebarContent>

      <SidebarFooter>
        <NavFooter items={footerNavItems} className="mt-auto" />
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
