<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Supplier extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'suppliers';

    protected $fillable = [
        'id', 'supplier_code', 'company_name', 'contact_person', 'phone',
        'email', 'address', 'gstin', 'drug_license_no', 'supplied_brands', 'status',
    ];
}
