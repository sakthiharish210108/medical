<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Nurse extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $table = 'nurses';

    protected $fillable = [
        'id',
        'user_id',
        'nurse_code',
        'name',
        'phone',
        'qualification',
        'specialization',
        'assigned_room',
        'assigned_doctor_id',
        'default_shift',
        'status',
    ];

    public function shifts()
    {
        return $this->hasMany(NurseShift::class, 'nurse_id');
    }

    public function leaves()
    {
        return $this->hasMany(NurseLeave::class, 'nurse_id');
    }
}
