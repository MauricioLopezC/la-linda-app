<?php

namespace App\Http\Controllers\Catalog;

use App\Http\Controllers\Controller;
use App\Models\Catalog\Article;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ArticleImageController extends Controller
{
    public function __invoke(Article $article): StreamedResponse
    {
        $path = $article->image_path;

        if ($path === null || $path === '' || ! Storage::disk()->exists($path)) {
            abort(404);
        }

        return Storage::disk()->response($path, null, [
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
