<?php

namespace App\Data\Catalog;

use Spatie\LaravelData\Data;

class ArticlePriceEntryData extends Data
{
    public function __construct(
        public int $price_list_id,
        public float $price,
    ) {}
}
