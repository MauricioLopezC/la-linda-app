<?php

namespace App\Actions\Catalog;

use App\Enums\Catalog\ArticleStatus;
use App\Models\Catalog\Article;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class UpdateArticle
{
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
