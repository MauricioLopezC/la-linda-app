<?php

namespace App\Actions\Catalog;

use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class CreateArticle
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(array $data): Article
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
            return Article::create([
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
        } catch (Throwable $exception) {
            if ($imagePath !== null) {
                Storage::disk()->delete($imagePath);
            }

            throw $exception;
        }
    }
}
