<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NurseShift extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'nurse_shifts';

    protected $fillable = [
        'id',
        'nurse_id',
        'day_of_week',
        'shift_date',
        'shift_type',
        'assigned_room',
        'is_cover',
        'replaced_nurse_id',
    ];

    protected $casts = [
        'is_cover' => 'boolean',
    ];

    public function nurse()
    {
        return $this->belongsTo(Nurse::class, 'nurse_id');
    }
}
