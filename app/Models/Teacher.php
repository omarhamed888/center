<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Spatie\Permission\Traits\HasRoles;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;
use Storage;

class Teacher extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\TeacherFactory> */
    use HasRoles, HasFactory, softDeletes, VisibleToScopeTrait;

    protected $guard_name = 'teacher';

    protected $fillable = [
        'name',
        'user_name',
        'email',
        'phone',
        'whatsapp',
        'national_id',
        'address',
        'notes',
        'password',
        'image',
        'active'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teachers.id', 'desc'));
    }

    protected $hidden = [
        'password',
        'remember_token',
    ];

    public function getImageAttribute($value)
    {
        if ($value != null && Storage::disk('public')->exists($value))
            return Storage::disk('public')->url($value);

        return @asset('') . 'assets/admin/images/default.png';
    }

    public function getRoleAttribute()
    {
        return $this->roles()->first();
    }

    public function getRoleIdAttribute()
    {
        return $this->roles->pluck('id')->first();
    }
}
