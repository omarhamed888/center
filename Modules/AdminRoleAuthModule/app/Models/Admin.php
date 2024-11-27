<?php

namespace Modules\AdminRoleAuthModule\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Notifications\AdminResetPasswordNotification;
use Illuminate\Contracts\Auth\CanResetPassword;
use Storage;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;
use App\Models\Region;
use App\Models\Branch;

class Admin extends Authenticatable implements CanResetPassword
{
    use HasRoles, HasFactory, Notifiable, softDeletes, VisibleToScopeTrait;

    protected $guard_name = 'admin';

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'name',
        'user_name',
        'email',
        'phone',
        'national_id',
        'password',
        'image',
        'address',
        'active'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('admins.id', 'desc'));
    }

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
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

    public function sendPasswordResetNotification($token)
    {
        $this->notify(new AdminResetPasswordNotification($token));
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
