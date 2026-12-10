<?php

namespace App\Http\Requests\Catalog;

use App\Enums\Catalog\ArticleStatus;
use App\Enums\Security\Permission;
use App\Models\Catalog\Article;
use App\Rules\Catalog\UniqueNormalizedValue;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateArticleRequest extends FormRequest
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

        $syncPrices = $this->boolean('sync_prices');
        $prices = $this->filterFilledRows($this->input('prices'), ['price_list_id', 'price']);

        if (($syncPrices || $prices !== []) && ! $user->can(Permission::ManagePricing->value)) {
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
        $article = $this->route('article');
        $articleId = $article instanceof Article ? $article->id : (int) $article;

        return [
            'description' => ['required', 'string', 'min:2', 'max:150'],
            'internal_code' => ['required', 'string', 'max:50', new UniqueNormalizedValue(Article::class, 'internal_code_normalized', $articleId)],
            'barcode' => ['nullable', 'string', 'max:50', new UniqueNormalizedValue(Article::class, 'barcode_normalized', $articleId)],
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
            'remove_image' => ['nullable', 'boolean'],
            'image_url' => ['nullable', 'url:http,https', 'max:500'],
            'sync_prices' => ['nullable', 'boolean'],
            'prices' => ['nullable', 'array'],
            'prices.*.price_list_id' => ['required', 'integer', 'distinct', Rule::exists('price_lists', 'id')->where('is_active', true)],
            'prices.*.price' => ['required', 'numeric', 'gt:0', 'max:9999999999.99'],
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
            'remove_image' => 'quitar imagen',
            'image_url' => 'URL de imagen',
            'prices' => 'precios',
            'prices.*.price_list_id' => 'lista de precios',
            'prices.*.price' => 'precio',
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'prices.*.price_list_id.distinct' => 'No se puede repetir la misma lista de precios.',
            'prices.*.price.gt' => 'El precio debe ser mayor a cero.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $status = (string) $this->input('status', ArticleStatus::Active->value);
            $prices = $this->input('prices', []);

            if (is_array($prices) && $prices !== [] && $status !== ArticleStatus::Active->value) {
                $validator->errors()->add(
                    'prices',
                    'No se pueden asignar o modificar precios en un artículo inactivo.'
                );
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
            'prices' => $this->filterFilledRows($this->input('prices'), ['price_list_id', 'price']),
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
