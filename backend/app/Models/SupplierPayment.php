<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SupplierPayment extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'supplier_payments';

    protected $fillable = [
        'id', 'bill_id', 'supplier_id', 'amount', 'payment_mode',
        'payment_date', 'reference_note', 'recorded_by',
    ];
}
