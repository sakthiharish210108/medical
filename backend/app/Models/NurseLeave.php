<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NurseLeave extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'nurse_leaves';

    protected $fillable = [
        'id',
        'nurse_id',
        'start_date',
        'end_date',
        'shift_type',
        'reason',
        'leave_type',
        'status',
        'replacement_nurse_id',
        'reviewed_by',
    ];

    public function nurse()
    {
        return $this->belongsTo(Nurse::class, 'nurse_id');
    }
}
