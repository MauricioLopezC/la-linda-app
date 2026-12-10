<?php

namespace App\Actions\Catalog;

use App\Actions\Inventory\RegisterStockAdjustment;
use App\Actions\Pricing\SetPriceListPrices;
use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use App\Models\Inventory\StockMovementType;
use App\Models\Pricing\PriceList;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class CreateArticle
{
    public function __construct(
        private readonly SetPriceListPrices $setPriceListPrices,
        private readonly RegisterStockAdjustment $registerStockAdjustment,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(array $data, ?int $userId = null): Article
    {
        $imagePath = null;
        $image = $data['image'] ?? null;

        if ($image instanceof UploadedFile) {
            $storedPath = Storage::disk()->putFile('articles', $image);

            if ($storedPath === false) {
                throw new RuntimeException('No se pudo almacenar la imagen del artículo.');
            }

            $imagePath = $storedPath;
        }

        try {
            return DB::transaction(function () use ($data, $imagePath, $userId): Article {
                $article = Article::create([
                    'description' => (string) $data['description'],
                    'internal_code' => (string) $data['internal_code'],
                    'barcode' => empty($data['barcode']) ? null : (string) $data['barcode'],
                    'category_id' => (int) $data['category_id'],
                    'brand_id' => empty($data['brand_id']) ? null : (int) $data['brand_id'],
                    'unit_of_measure_id' => (int) $data['unit_of_measure_id'],
                    'vat_rate_id' => ! empty($data['vat_rate_id']) ? (int) $data['vat_rate_id'] : null,
                    'status' => isset($data['status']) ? ArticleStatus::from($data['status']) : ArticleStatus::Active,
                    'is_online_publishable' => isset($data['is_online_publishable']) ? (bool) $data['is_online_publishable'] : false,
                    'image_path' => $imagePath,
                    'image_url' => $imagePath !== null
                        ? null
                        : (! empty($data['image_url']) ? (string) $data['image_url'] : null),
                ]);

                /** @var array<int, array{price_list_id: int|string, price: float|int|string}> $initialPrices */
                $initialPrices = is_array($data['initial_prices'] ?? null) ? $data['initial_prices'] : [];

                if ($initialPrices !== []) {
                    $priceListIds = array_map(fn (array $row): int => (int) $row['price_list_id'], $initialPrices);
                    $priceLists = PriceList::query()
                        ->whereIn('id', $priceListIds)
                        ->get()
                        ->keyBy('id');

                    foreach ($initialPrices as $priceRow) {
                        /** @var PriceList|null $priceList */
                        $priceList = $priceLists->get((int) $priceRow['price_list_id']);

                        if ($priceList === null) {
                            throw ValidationException::withMessages([
                                'initial_prices' => 'La lista de precios seleccionada no existe.',
                            ]);
                        }

                        $this->setPriceListPrices->handle($priceList, [
                            [
                                'article_id' => $article->id,
                                'price' => $priceRow['price'],
                            ],
                        ]);
                    }
                }

                /** @var array<int, array{warehouse_id: int|string, quantity: float|int|string}> $initialStocks */
                $initialStocks = is_array($data['initial_stocks'] ?? null) ? $data['initial_stocks'] : [];

                if ($initialStocks !== []) {
                    if ($userId === null) {
                        throw new RuntimeException('Se requiere un usuario autenticado para registrar la carga inicial de stock.');
                    }

                    $initialLoadType = StockMovementType::query()
                        ->where('code', StockMovementType::CODE_INITIAL_LOAD)
                        ->where('is_active', true)
                        ->first();

                    if ($initialLoadType === null) {
                        throw ValidationException::withMessages([
                            'initial_stocks' => 'No existe un tipo de movimiento activo de carga inicial para registrar el stock.',
                        ]);
                    }

                    $stockNotes = isset($data['initial_stock_notes']) && is_string($data['initial_stock_notes']) && trim($data['initial_stock_notes']) !== ''
                        ? trim($data['initial_stock_notes'])
                        : 'Carga inicial desde alta de artículo';

                    foreach ($initialStocks as $stockRow) {
                        $this->registerStockAdjustment->execute([
                            'warehouse_id' => (int) $stockRow['warehouse_id'],
                            'stock_movement_type_id' => $initialLoadType->id,
                            'notes' => $stockNotes,
                            'user_id' => $userId,
                            'items' => [
                                [
                                    'article_id' => $article->id,
                                    'quantity' => $stockRow['quantity'],
                                ],
                            ],
                        ]);
                    }
                }

                return $article;
            });
        } catch (Throwable $exception) {
            if ($imagePath !== null) {
                Storage::disk()->delete($imagePath);
            }

            throw $exception;
        }
    }
}
