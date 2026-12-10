<?php

namespace App\Data\Catalog;

use Spatie\LaravelData\Data;

class ArticleOnlineReadinessData extends Data
{
    public function __construct(
        public string $status,
        public string $label,
        public bool $is_visible_online,
        public bool $is_purchasable_online,
        public bool $has_online_price,
        public bool $has_online_stock,
        public bool $has_active_category,
        /** @var array<int, string> */
        public array $missing_requirements,
    ) {}
}
