<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Medicine extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'medicines';

    protected $fillable = [
        'id', 'sku', 'brand_name', 'generic_name', 'category', 'strength',
        'batch_number', 'manufacturer', 'supplier_id', 'purchase_price',
        'mrp', 'gst_applicable', 'reorder_level', 'stock_qty', 'unit', 'expiry_date',
    ];

    protected $casts = [
        'gst_applicable' => 'boolean',
        'purchase_price' => 'float',
        'mrp' => 'float',
        'reorder_level' => 'integer',
        'stock_qty' => 'integer',
    ];
}
