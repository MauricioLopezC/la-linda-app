<?php

namespace App\Data\Catalog;

use Spatie\LaravelData\Data;

class ArticleWarehouseStockData extends Data
{
    public function __construct(
        public int $warehouse_id,
        public string $warehouse_name,
        public string $branch_name,
        public bool $is_online_channel,
        public float $quantity,
    ) {}
}
