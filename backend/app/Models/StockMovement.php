<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockMovement extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'stock_movements';

    protected $fillable = [
        'id', 'medicine_id', 'supplier_id', 'movement_type', 'quantity',
        'previous_stock', 'new_stock', 'unit_price', 'reference_no', 'notes', 'performed_by',
    ];
}
