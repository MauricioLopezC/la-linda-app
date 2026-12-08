<?php

namespace App\Actions\Catalog;

use App\Actions\Pricing\RemoveArticlePrice;
use App\Actions\Pricing\SetPriceListPrices;
use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use App\Models\Pricing\PriceList;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class UpdateArticle
{
    public function __construct(
        private readonly SetPriceListPrices $setPriceListPrices,
        private readonly RemoveArticlePrice $removeArticlePrice,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(Article $article, array $data): Article
    {
        $previousImagePath = $article->image_path;
        $newImagePath = $previousImagePath;
        $imageUrl = $article->image_url;
        $uploadedImagePath = null;
        $pathToDelete = null;

        $image = $data['image'] ?? null;
        $removeImage = ! empty($data['remove_image']);

        if ($image instanceof UploadedFile) {
            $storedPath = Storage::disk()->putFile('articles', $image);

            if ($storedPath === false) {
                throw new RuntimeException('No se pudo almacenar la imagen del artículo.');
            }

            $newImagePath = $storedPath;
            $uploadedImagePath = $storedPath;
            $imageUrl = null;

            if ($previousImagePath !== null && $previousImagePath !== $newImagePath) {
                $pathToDelete = $previousImagePath;
            }
        } elseif ($removeImage) {
            $newImagePath = null;
            $imageUrl = null;
            $pathToDelete = $previousImagePath;
        } elseif (array_key_exists('image_url', $data) && $newImagePath === null) {
            $imageUrl = ! empty($data['image_url']) ? (string) $data['image_url'] : null;
        }

        try {
            DB::transaction(function () use ($article, $data, $newImagePath, $imageUrl): void {
                $article->update([
                    'description' => (string) $data['description'],
                    'internal_code' => (string) $data['internal_code'],
                    'barcode' => empty($data['barcode']) ? null : (string) $data['barcode'],
                    'category_id' => (int) $data['category_id'],
                    'brand_id' => empty($data['brand_id']) ? null : (int) $data['brand_id'],
                    'unit_of_measure_id' => (int) $data['unit_of_measure_id'],
                    'vat_rate_id' => array_key_exists('vat_rate_id', $data)
                        ? (! empty($data['vat_rate_id']) ? (int) $data['vat_rate_id'] : null)
                        : $article->vat_rate_id,
                    'status' => isset($data['status']) ? ArticleStatus::from($data['status']) : $article->status,
                    'is_online_publishable' => isset($data['is_online_publishable']) ? (bool) $data['is_online_publishable'] : false,
                    'image_path' => $newImagePath,
                    'image_url' => $imageUrl,
                ]);

                $syncPrices = ! empty($data['sync_prices']);
                /** @var array<int, array{price_list_id: int|string, price: float|int|string}> $prices */
                $prices = is_array($data['prices'] ?? null) ? $data['prices'] : [];

                if (! $syncPrices && $prices === []) {
                    return;
                }

                $submittedListIds = array_map(fn (array $row): int => (int) $row['price_list_id'], $prices);

                if ($prices !== []) {
                    $priceLists = PriceList::query()
                        ->whereIn('id', $submittedListIds)
                        ->get()
                        ->keyBy('id');

                    foreach ($prices as $priceRow) {
                        /** @var PriceList|null $priceList */
                        $priceList = $priceLists->get((int) $priceRow['price_list_id']);

                        if ($priceList === null) {
                            throw ValidationException::withMessages([
                                'prices' => 'La lista de precios seleccionada no existe.',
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

                if ($syncPrices) {
                    $listsToRemove = PriceList::query()
                        ->active()
                        ->whereHas('items', fn ($query) => $query->where('article_id', $article->id))
                        ->when(
                            $submittedListIds !== [],
                            fn ($query) => $query->whereNotIn('id', $submittedListIds),
                        )
                        ->get();

                    foreach ($listsToRemove as $priceList) {
                        $this->removeArticlePrice->handle($priceList, $article);
                    }
                }
            });
        } catch (Throwable $exception) {
            if ($uploadedImagePath !== null) {
                Storage::disk()->delete($uploadedImagePath);
            }

            throw $exception;
        }

        if ($pathToDelete !== null) {
            Storage::disk()->delete($pathToDelete);
        }

        return $article;
    }
}
