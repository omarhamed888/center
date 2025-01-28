<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Spatie\Permission\Traits\HasRoles;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use BinaryCats\Sku\HasSku;
use BinaryCats\Sku\Concerns\SkuOptions;
use Modules\AdminRoleAuthModule\Notifications\AdminResetPasswordNotification;
use Illuminate\Contracts\Auth\CanResetPassword;
use Illuminate\Notifications\Notifiable;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Storage;

class Teacher extends Authenticatable implements CanResetPassword
{
    /** @use HasFactory<\Database\Factories\TeacherFactory> */
    use HasRoles, HasSku, HasFactory, softDeletes, Notifiable;

    protected $guard_name = 'teacher';

    protected $fillable = [
        'name',
        'code',
        'user_name',
        'email',
        'phone',
        'whatsapp',
        'national_id',
        'address',
        'notes',
        'password',
        'image',
        'active',
        'salary',
        'employment_type',
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teachers.id', 'desc'));
    }

    public function skuOptions() : SkuOptions
    {
        return SkuOptions::make()
            //->from(['label', 'another_field'])
            ->target('code')
            //->using('_')
            ->forceUnique(true)
            ->generateOnCreate(true)
            ->refreshOnUpdate(false);
    }

    protected $hidden = [
        'password',
        'remember_token',
    ];

    public function sendPasswordResetNotification($token)
    {
        $this->notify(new AdminResetPasswordNotification($token));
    }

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

    public function groups()
    {
        /*return $this->subjects()
            ->with('groups')
            ->get()
            ->pluck('groups')
            ->flatten()
            ->unique();*/
            return $this->hasManyThrough(
                GroupSubject::class, 
                Subject::class
            )->with(['subject', 'group']);
    }

    public function transactions()
    {
        return $this->hasMany(TeacherTransactionDetail::class);
    }

    public function subjects()
    {
        return $this->hasMany(Subject::class);
    }
}
