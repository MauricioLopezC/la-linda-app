<?php

use App\Http\Controllers\Catalog\ArticleController;
use App\Http\Controllers\Catalog\ArticleImageController;
use App\Http\Controllers\Catalog\ArticleSupplierController;
use App\Http\Controllers\Catalog\BrandController;
use App\Http\Controllers\Catalog\CategoryController;
use App\Http\Controllers\Catalog\UnitOfMeasureController;
use App\Http\Controllers\Customers\CustomerController;
use App\Http\Controllers\Ecommerce\CartController;
use App\Http\Controllers\Ecommerce\CheckoutController;
use App\Http\Controllers\Ecommerce\CustomerAccountController;
use App\Http\Controllers\Ecommerce\CustomerRegistrationController;
use App\Http\Controllers\Ecommerce\MercadoPagoWebhookController;
use App\Http\Controllers\Ecommerce\StoreHomeController;
use App\Http\Controllers\Ecommerce\WarehouseOrderController;
use App\Http\Controllers\Ecommerce\WebOrderController;
use App\Http\Controllers\Ecommerce\WebOrderPaymentController;
use App\Http\Controllers\Ecommerce\WebOrderPaymentReturnController;
use App\Http\Controllers\Inventory\StockAdjustmentController;
use App\Http\Controllers\Inventory\StockConsultationController;
use App\Http\Controllers\Inventory\StockMovementHistoryController;
use App\Http\Controllers\Inventory\StockParameterController;
use App\Http\Controllers\Inventory\WarehouseController;
use App\Http\Controllers\Organization\BranchController;
use App\Http\Controllers\Pricing\PriceListController;
use App\Http\Controllers\Pricing\PriceListItemController;
use App\Http\Controllers\Pricing\VatRateController;
use App\Http\Controllers\Purchasing\PaymentOrderController;
use App\Http\Controllers\Purchasing\PurchaseOrderController;
use App\Http\Controllers\Purchasing\SupplierAccountStatementController;
use App\Http\Controllers\Purchasing\SupplierController;
use App\Http\Controllers\Purchasing\SupplierVoucherController;
use App\Http\Controllers\Reporting\DashboardController;
use App\Http\Controllers\Sales\CashSessionController;
use App\Http\Controllers\Sales\PaymentMethodController;
use App\Http\Controllers\Sales\PointOfSaleController;
use App\Http\Controllers\Sales\SaleController;
use App\Http\Controllers\Security\RoleHomeController;
use App\Http\Middleware\Ecommerce\ReconcileExpiredReservations;
use App\Http\Middleware\Ecommerce\VerifyMercadoPagoWebhookSignature;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');
Route::get('articles/{article}/image', ArticleImageController::class)->name('articles.image');

Route::middleware(['internal.staff', 'verified'])->group(function () {
    Route::get('panel', RoleHomeController::class)->name('panel');

    Route::get('dashboard', [DashboardController::class, 'index'])->middleware('can:view-dashboard')->name('dashboard');
    Route::get('dashboard/export', [DashboardController::class, 'export'])->middleware('can:view-dashboard')->name('dashboard.export');

    Route::prefix('dashboard/export')->name('dashboard.export.')->middleware('can:view-dashboard')->group(function () {
        Route::get('csv', [DashboardController::class, 'exportCsv'])->name('csv');
        Route::get('excel', [DashboardController::class, 'exportExcel'])->name('excel');
    });

    Route::prefix('catalog/categories')->name('catalog.categories.')->middleware('can:manage-catalog')->group(function () {
        Route::get('/', [CategoryController::class, 'index'])->name('index');
        Route::post('/', [CategoryController::class, 'store'])->name('store');
        Route::put('{category}', [CategoryController::class, 'update'])->name('update');
        Route::patch('{category}/toggle', [CategoryController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('catalog/brands')->name('catalog.brands.')->middleware('can:manage-catalog')->group(function () {
        Route::get('/', [BrandController::class, 'index'])->name('index');
        Route::post('/', [BrandController::class, 'store'])->name('store');
        Route::put('{brand}', [BrandController::class, 'update'])->name('update');
        Route::patch('{brand}/toggle', [BrandController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('catalog/units-of-measure')->name('catalog.units-of-measure.')->middleware('can:manage-catalog')->group(function () {
        Route::get('/', [UnitOfMeasureController::class, 'index'])->name('index');
        Route::post('/', [UnitOfMeasureController::class, 'store'])->name('store');
        Route::put('{unit_of_measure}', [UnitOfMeasureController::class, 'update'])->name('update');
        Route::patch('{unit_of_measure}/toggle', [UnitOfMeasureController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('catalog/articles')->name('catalog.articles.')->middleware('can:manage-catalog')->group(function () {
        Route::get('/', [ArticleController::class, 'index'])->name('index');
        Route::get('create', [ArticleController::class, 'create'])->name('create');
        Route::post('/', [ArticleController::class, 'store'])->name('store');
        Route::get('{article}/edit', [ArticleController::class, 'edit'])->name('edit');
        Route::put('{article}', [ArticleController::class, 'update'])->name('update');
        Route::delete('{article}', [ArticleController::class, 'destroy'])->name('destroy');
        Route::post('{article}/suppliers', [ArticleSupplierController::class, 'storeForArticle'])->name('suppliers.store');
        Route::put('{article}/suppliers/{supplier}', [ArticleSupplierController::class, 'updateForArticle'])->name('suppliers.update');
        Route::delete('{article}/suppliers/{supplier}', [ArticleSupplierController::class, 'destroyForArticle'])->name('suppliers.destroy');
    });

    Route::prefix('organization/branches')->name('organization.branches.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [BranchController::class, 'index'])->name('index');
        Route::post('/', [BranchController::class, 'store'])->name('store');
        Route::put('{branch}', [BranchController::class, 'update'])->name('update');
        Route::patch('{branch}/toggle', [BranchController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('inventory/warehouses')->name('inventory.warehouses.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [WarehouseController::class, 'index'])->name('index');
        Route::post('/', [WarehouseController::class, 'store'])->name('store');
        Route::put('{warehouse}', [WarehouseController::class, 'update'])->name('update');
        Route::patch('{warehouse}/toggle', [WarehouseController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('inventory/stocks')->name('inventory.stocks.')->middleware('can:manage-stock')->group(function () {
        Route::get('/', [StockConsultationController::class, 'index'])->name('index');
    });

    Route::prefix('inventory/adjustments')->name('inventory.adjustments.')->middleware('can:manage-stock')->group(function () {
        Route::get('create', [StockAdjustmentController::class, 'create'])->name('create');
        Route::get('articles', [StockAdjustmentController::class, 'searchArticles'])->name('articles');
        Route::post('/', [StockAdjustmentController::class, 'store'])->name('store');
        Route::get('{stock_movement}', [StockAdjustmentController::class, 'show'])->name('show');
    });

    Route::prefix('inventory/movements')->name('inventory.movements.')->middleware('can:manage-stock')->group(function () {
        Route::get('/', [StockMovementHistoryController::class, 'index'])->name('index');
        Route::get('articles', [StockMovementHistoryController::class, 'searchArticles'])->name('articles');
    });

    Route::prefix('sales/points-of-sale')->name('sales.points-of-sale.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [PointOfSaleController::class, 'index'])->name('index');
        Route::post('/', [PointOfSaleController::class, 'store'])->name('store');
        Route::put('{point_of_sale}', [PointOfSaleController::class, 'update'])->name('update');
        Route::patch('{point_of_sale}/toggle', [PointOfSaleController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('inventory/parameters')->name('inventory.parameters.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [StockParameterController::class, 'index'])->name('index');
        Route::post('movement-types', [StockParameterController::class, 'storeMovementType'])->name('movement-types.store');
        Route::put('movement-types/{movement_type}', [StockParameterController::class, 'updateMovementType'])->name('movement-types.update');
        Route::delete('movement-types/{movement_type}', [StockParameterController::class, 'destroyMovementType'])->name('movement-types.destroy');
    });

    Route::prefix('pricing/vat-rates')->name('pricing.vat-rates.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [VatRateController::class, 'index'])->name('index');
        Route::post('/', [VatRateController::class, 'store'])->name('store');
        Route::put('{vat_rate}', [VatRateController::class, 'update'])->name('update');
        Route::patch('{vat_rate}/toggle', [VatRateController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('pricing/price-lists')->name('pricing.price-lists.')->middleware('can:manage-pricing')->group(function () {
        Route::get('/', [PriceListController::class, 'index'])->name('index');
        Route::post('/', [PriceListController::class, 'store'])->name('store');
        Route::put('{price_list}', [PriceListController::class, 'update'])->name('update');
        Route::patch('{price_list}/toggle', [PriceListController::class, 'toggleStatus'])->name('toggle');
        Route::post('{price_list}/items', [PriceListItemController::class, 'store'])->name('items.store');
        Route::delete('{price_list}/items/{article}', [PriceListItemController::class, 'destroy'])->name('items.destroy');
        // Declared last so the literal segments above are not swallowed by the wildcard.
        Route::get('{price_list}', [PriceListController::class, 'show'])->name('show');
    });

    Route::prefix('sales/payment-methods')->name('sales.payment-methods.')->middleware('can:manage-organization')->group(function () {
        Route::get('/', [PaymentMethodController::class, 'index'])->name('index');
        Route::post('/', [PaymentMethodController::class, 'store'])->name('store');
        Route::put('{payment_method}', [PaymentMethodController::class, 'update'])->name('update');
        Route::patch('{payment_method}/toggle', [PaymentMethodController::class, 'toggleStatus'])->name('toggle');
    });

    Route::prefix('sales/cash-sessions')->name('sales.cash-sessions.')->middleware('can:operate-cash')->group(function () {
        Route::get('open', [CashSessionController::class, 'create'])->name('create');
        Route::post('/', [CashSessionController::class, 'store'])->name('store');
        Route::get('current', [CashSessionController::class, 'current'])->name('current');
        Route::post('{cashSession}/movements', [CashSessionController::class, 'storeMovement'])->name('movements.store');
        Route::get('{cashSession}/close', [CashSessionController::class, 'createClosing'])->name('closing.create');
        Route::post('{cashSession}/close', [CashSessionController::class, 'storeClosing'])->name('closing.store');
        Route::get('{cashSession}/close/pdf', [CashSessionController::class, 'closingPdf'])->name('closing.pdf');
        Route::get('{cashSession}', [CashSessionController::class, 'show'])->name('show');
    });

    Route::prefix('sales/sales')->name('sales.sales.')->middleware('can:operate-cash')->group(function () {
        Route::get('/', [SaleController::class, 'index'])->name('index');
        Route::post('/', [SaleController::class, 'store'])->name('store');
        Route::get('search-articles', [SaleController::class, 'searchArticles'])->name('search-articles');
        Route::get('search-customers', [SaleController::class, 'searchCustomers'])->name('search-customers');
        Route::post('{sale}/items', [SaleController::class, 'storeItem'])->name('items.store');
        Route::patch('{sale}/items/{item}', [SaleController::class, 'updateItem'])->name('items.update')->scopeBindings();
        Route::delete('{sale}/items/{item}', [SaleController::class, 'destroyItem'])->name('items.destroy')->scopeBindings();
        Route::patch('{sale}/customer', [SaleController::class, 'updateCustomer'])->name('customer.update');
        Route::patch('{sale}/price-list', [SaleController::class, 'updatePriceList'])->name('price-list.update');
        Route::post('{sale}/discard', [SaleController::class, 'discard'])->name('discard');
        Route::post('{sale}/confirm-payment', [SaleController::class, 'confirmPayment'])->name('confirm-payment');
        Route::get('{sale}/invoice/pdf', [SaleController::class, 'invoicePdf'])->name('invoice.pdf');
        // Declared last so the literal segments above are not swallowed by the wildcard.
        Route::get('{sale}', [SaleController::class, 'show'])->name('show');
    });

    Route::prefix('purchasing/suppliers')->name('purchasing.suppliers.')->middleware('can:manage-purchases')->group(function () {
        Route::get('/', [SupplierController::class, 'index'])->name('index');
        Route::post('/', [SupplierController::class, 'store'])->name('store');
        Route::put('{supplier}', [SupplierController::class, 'update'])->name('update');
        Route::patch('{supplier}/toggle', [SupplierController::class, 'toggleStatus'])->name('toggle');
        Route::delete('{supplier}', [SupplierController::class, 'destroy'])->name('destroy');
        Route::post('{supplier}/articles', [ArticleSupplierController::class, 'storeForSupplier'])->name('articles.store');
        Route::put('{supplier}/articles/{article}', [ArticleSupplierController::class, 'updateForSupplier'])->name('articles.update');
        Route::delete('{supplier}/articles/{article}', [ArticleSupplierController::class, 'destroyForSupplier'])->name('articles.destroy');
    });

    Route::prefix('purchasing/vouchers')->name('purchasing.vouchers.')->middleware('can:manage-purchases')->group(function () {
        Route::get('/', [SupplierVoucherController::class, 'index'])->name('index');
        Route::get('create', [SupplierVoucherController::class, 'create'])->name('create');
        Route::get('articles', [SupplierVoucherController::class, 'searchArticles'])->name('articles');
        Route::get('associable-invoices', [SupplierVoucherController::class, 'associableInvoices'])->name('associable-invoices');
        Route::get('associable-purchase-orders', [SupplierVoucherController::class, 'associablePurchaseOrders'])->name('associable-purchase-orders');
        Route::post('/', [SupplierVoucherController::class, 'store'])->name('store');
        Route::get('{supplier_voucher}', [SupplierVoucherController::class, 'show'])->name('show');
        Route::post('{supplier_voucher}/annul', [SupplierVoucherController::class, 'annul'])->name('annul');
    });

    Route::prefix('purchasing/orders')->name('purchasing.orders.')->middleware('can:manage-purchases')->group(function () {
        Route::get('/', [PurchaseOrderController::class, 'index'])->name('index');
        Route::get('create', [PurchaseOrderController::class, 'create'])->name('create');
        Route::post('/', [PurchaseOrderController::class, 'store'])->name('store');
        Route::get('search-articles', [PurchaseOrderController::class, 'searchArticles'])->name('search_articles');
        Route::get('{purchase_order}', [PurchaseOrderController::class, 'show'])->name('show');
        Route::get('{purchase_order}/edit', [PurchaseOrderController::class, 'edit'])->name('edit');
        Route::put('{purchase_order}', [PurchaseOrderController::class, 'update'])->name('update');
        Route::post('{purchase_order}/issue', [PurchaseOrderController::class, 'issue'])->name('issue');
        Route::post('{purchase_order}/cancel', [PurchaseOrderController::class, 'cancel'])->name('cancel');
        Route::get('{purchase_order}/pdf', [PurchaseOrderController::class, 'pdf'])->name('pdf');
    });

    Route::prefix('purchasing/payment-orders')->name('purchasing.payment-orders.')->middleware('can:manage-purchases')->group(function () {
        Route::get('/', [PaymentOrderController::class, 'index'])->name('index');
        Route::get('create', [PaymentOrderController::class, 'create'])->name('create');
        Route::post('/', [PaymentOrderController::class, 'store'])->name('store');
        Route::get('export/csv', [PaymentOrderController::class, 'exportCsv'])->name('export.csv');
        Route::get('export/excel', [PaymentOrderController::class, 'exportExcel'])->name('export.excel');
        Route::get('{order}/pdf', [PaymentOrderController::class, 'pdf'])->name('pdf');
        Route::delete('{order}', [PaymentOrderController::class, 'destroy'])->name('destroy');
        Route::get('suppliers/{supplier}/invoices', [PaymentOrderController::class, 'invoices'])
            ->name('suppliers.invoices');
    });

    Route::prefix('customers')->name('customers.')->middleware('can:manage-customers')->group(function () {
        Route::get('/', [CustomerController::class, 'index'])->name('index');
        Route::post('/', [CustomerController::class, 'store'])->name('store');
        Route::put('{customer}', [CustomerController::class, 'update'])->name('update');
        Route::patch('{customer}/toggle', [CustomerController::class, 'toggleStatus'])->name('toggle');
        Route::delete('{customer}', [CustomerController::class, 'destroy'])->name('destroy');
    });

    Route::prefix('purchasing/account-statement')->name('purchasing.account-statement.')->middleware('can:manage-purchases')->group(function () {
        Route::get('/', [SupplierAccountStatementController::class, 'index'])->name('index');
        Route::get('export/csv', [SupplierAccountStatementController::class, 'exportCsv'])->name('export.csv');
        Route::get('export/excel', [SupplierAccountStatementController::class, 'exportExcel'])->name('export.excel');
    });

    Route::prefix('ecommerce/orders')
        ->name('ecommerce.orders.')
        ->middleware('can:manage-web-orders')
        ->group(function () {
            Route::get('/', [WarehouseOrderController::class, 'index'])->name('index');
            Route::get('{web_order}', [WarehouseOrderController::class, 'show'])->name('show');
            Route::post('{web_order}/start-preparation', [WarehouseOrderController::class, 'startPreparation'])->name('start-preparation');
            Route::post('{web_order}/deliver', [WarehouseOrderController::class, 'deliver'])->name('deliver');
        });
});

Route::post('webhooks/mercadopago', MercadoPagoWebhookController::class)
    ->middleware(['throttle:60,1', VerifyMercadoPagoWebhookSignature::class])
    ->name('webhooks.mercadopago');

Route::prefix('tienda')->name('tienda.')->middleware(ReconcileExpiredReservations::class)->group(function () {
    Route::get('/', [StoreHomeController::class, 'index'])->name('home');
    Route::get('registro', [CustomerRegistrationController::class, 'create'])->name('register');
    Route::post('registro', [CustomerRegistrationController::class, 'store'])->name('register.store');
    Route::redirect('login', '/login')->name('login');

    Route::middleware('auth')->group(function () {
        Route::get('mi-cuenta', [CustomerAccountController::class, 'show'])->name('account.show');
        Route::put('mi-cuenta', [CustomerAccountController::class, 'update'])->name('account.update');

        Route::prefix('carrito')->name('cart.')->group(function () {
            Route::get('/', [CartController::class, 'index'])->name('index');
            Route::post('/', [CartController::class, 'store'])->name('store');
            Route::patch('{cart_item}', [CartController::class, 'update'])->name('update');
            Route::delete('{cart_item}', [CartController::class, 'destroy'])->name('destroy');
            Route::delete('/', [CartController::class, 'clear'])->name('clear');
        });

        Route::get('checkout', [CheckoutController::class, 'show'])->name('checkout.show');
        Route::post('checkout', [CheckoutController::class, 'store'])
            ->middleware('throttle:checkout')
            ->name('checkout.store');

        Route::prefix('mis-pedidos')->name('orders.')->group(function () {
            Route::get('/', [WebOrderController::class, 'index'])->name('index');
            Route::post('{web_order}/pagar', [WebOrderPaymentController::class, 'store'])
                ->middleware('throttle:order-payment')
                ->name('pay');
            Route::get('{web_order}/retorno', [WebOrderPaymentReturnController::class, 'show'])->name('payment-return');
            Route::get('{web_order}/factura/pdf', [WebOrderController::class, 'invoicePdf'])->name('invoice.pdf');
            Route::get('{web_order}', [WebOrderController::class, 'show'])->name('show');
        });
    });
});

Route::post('tienda/registro', [CustomerRegistrationController::class, 'store'])->name('register.store');

require __DIR__.'/settings.php';
