<?php

namespace App\Http\Requests\Catalog;

use App\Enums\Catalog\ArticleStatus;
use App\Enums\Security\Permission;
use App\Models\Catalog\Article;
use App\Models\Catalog\UnitOfMeasure;
use App\Rules\Catalog\UniqueNormalizedValue;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreArticleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     *
     * Note: authorize() runs BEFORE prepareForValidation(), so we filter blank rows here too.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        $initialPrices = $this->filterFilledRows($this->input('initial_prices'), ['price_list_id', 'price']);
        if ($initialPrices !== [] && ! $user->can(Permission::ManagePricing->value)) {
            return false;
        }

        $initialStocks = $this->filterFilledRows($this->input('initial_stocks'), ['warehouse_id', 'quantity']);
        if ($initialStocks !== [] && ! $user->can(Permission::ManageStock->value)) {
            return false;
        }

        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'description' => ['required', 'string', 'min:2', 'max:150'],
            'internal_code' => ['required', 'string', 'max:50', new UniqueNormalizedValue(Article::class, 'internal_code_normalized')],
            'barcode' => ['nullable', 'string', 'max:50', new UniqueNormalizedValue(Article::class, 'barcode_normalized')],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'unit_of_measure_id' => ['required', 'integer', 'exists:units_of_measure,id'],
            'vat_rate_id' => [
                Rule::requiredIf(fn () => $this->input('status', ArticleStatus::Active->value) === ArticleStatus::Active->value),
                'nullable',
                'integer',
                Rule::exists('vat_rates', 'id')->where('is_active', true),
            ],
            'status' => ['nullable', 'string', Rule::enum(ArticleStatus::class)],
            'is_online_publishable' => ['nullable', 'boolean'],
            'image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'image_url' => ['nullable', 'url:http,https', 'max:500'],
            'initial_prices' => ['nullable', 'array'],
            'initial_prices.*.price_list_id' => ['required', 'integer', 'distinct', Rule::exists('price_lists', 'id')],
            'initial_prices.*.price' => ['required', 'numeric', 'gt:0', 'max:9999999999.99'],
            'initial_stocks' => ['nullable', 'array'],
            'initial_stocks.*.warehouse_id' => ['required', 'integer', 'distinct', Rule::exists('warehouses', 'id')->where('is_active', true)],
            'initial_stocks.*.quantity' => ['required', 'numeric', 'gt:0', 'max:999999999.999'],
            'initial_stock_notes' => ['nullable', 'string', 'min:3', 'max:500'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'description' => 'descripción',
            'internal_code' => 'código interno',
            'barcode' => 'código de barras',
            'category_id' => 'categoría',
            'brand_id' => 'marca',
            'unit_of_measure_id' => 'unidad de medida',
            'vat_rate_id' => 'alícuota de IVA',
            'status' => 'estado',
            'is_online_publishable' => 'publicable en canal online',
            'image' => 'imagen',
            'image_url' => 'URL de imagen',
            'initial_prices' => 'precios iniciales',
            'initial_prices.*.price_list_id' => 'lista de precios',
            'initial_prices.*.price' => 'precio',
            'initial_stocks' => 'stock inicial',
            'initial_stocks.*.warehouse_id' => 'depósito',
            'initial_stocks.*.quantity' => 'cantidad inicial',
            'initial_stock_notes' => 'observaciones de carga inicial',
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'initial_prices.*.price_list_id.distinct' => 'No se puede repetir la misma lista de precios.',
            'initial_prices.*.price.gt' => 'El precio debe ser mayor a cero.',
            'initial_stocks.*.warehouse_id.distinct' => 'No se puede repetir el mismo depósito en la carga inicial.',
            'initial_stocks.*.quantity.gt' => 'La cantidad inicial debe ser mayor a cero.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $status = (string) $this->input('status', ArticleStatus::Active->value);
            $initialPrices = $this->input('initial_prices', []);

            if (is_array($initialPrices) && $initialPrices !== [] && $status !== ArticleStatus::Active->value) {
                $validator->errors()->add(
                    'initial_prices',
                    'No se pueden asignar precios iniciales a un artículo inactivo.'
                );
            }

            $initialStocks = $this->input('initial_stocks', []);
            if (! is_array($initialStocks) || $initialStocks === []) {
                return;
            }

            $unitId = $this->input('unit_of_measure_id');
            if (! is_numeric($unitId)) {
                return;
            }

            $unit = UnitOfMeasure::query()->find((int) $unitId);
            if ($unit === null || $unit->allowsDecimals()) {
                return;
            }

            foreach ($initialStocks as $index => $row) {
                if (! is_array($row) || ! isset($row['quantity']) || ! is_numeric($row['quantity'])) {
                    continue;
                }

                if (fmod((float) $row['quantity'], 1.0) != 0.0) {
                    $validator->errors()->add(
                        "initial_stocks.{$index}.quantity",
                        "La unidad de medida '{$unit->name}' no admite cantidades fraccionarias o decimales."
                    );
                }
            }
        });
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'description' => is_string($this->input('description')) ? trim($this->input('description')) : $this->input('description'),
            'internal_code' => is_string($this->input('internal_code')) ? trim($this->input('internal_code')) : $this->input('internal_code'),
            'barcode' => $this->blankToNull($this->input('barcode')),
            'brand_id' => $this->blankToNull($this->input('brand_id')),
            'vat_rate_id' => $this->blankToNull($this->input('vat_rate_id')),
            'image_url' => $this->blankToNull($this->input('image_url')),
            'initial_stock_notes' => $this->blankToNull($this->input('initial_stock_notes')),
            'initial_prices' => $this->filterFilledRows($this->input('initial_prices'), ['price_list_id', 'price']),
            'initial_stocks' => $this->filterFilledRows($this->input('initial_stocks'), ['warehouse_id', 'quantity']),
        ]);
    }

    private function blankToNull(mixed $value): mixed
    {
        if (is_string($value)) {
            $value = trim($value);
        }

        return $value === '' ? null : $value;
    }

    /**
     * Remove completely empty rows (where all specified keys are blank) and re-index.
     *
     * @param  array<int, string>  $keys
     * @return array<int, array<string, mixed>>
     */
    private function filterFilledRows(mixed $rows, array $keys): array
    {
        if (! is_array($rows)) {
            return [];
        }

        $filtered = [];

        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }

            $hasAnyValue = false;
            foreach ($keys as $key) {
                $val = $row[$key] ?? null;
                if (is_string($val)) {
                    $val = trim($val);
                }
                if ($val !== null && $val !== '') {
                    $hasAnyValue = true;
                    break;
                }
            }

            if ($hasAnyValue) {
                $filtered[] = $row;
            }
        }

        return $filtered;
    }
}
