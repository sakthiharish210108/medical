<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SupplierBill extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'supplier_bills';

    protected $fillable = [
        'id', 'invoice_no', 'supplier_id', 'items_summary', 'bill_date',
        'due_date', 'subtotal', 'gst_amount', 'total_amount', 'paid_amount',
        'balance_due', 'payment_mode', 'status', 'notes',
    ];
}
