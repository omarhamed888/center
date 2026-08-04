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
use Spatie\Sluggable\HasSlug;
use Spatie\Sluggable\SlugOptions;
use Modules\AdminRoleAuthModule\Models\Admin;
use App\Models\Teacher;
use Illuminate\Support\Str;
use Storage;
use App\Traits\VisibleToScopeTrait;

class Student extends Authenticatable implements CanResetPassword
{
    /** @use HasFactory<\Database\Factories\StudentFactory> */
    use HasRoles,
        HasSku,
        HasFactory,
        softDeletes,
        Notifiable,
        HasSlug,
        VisibleToScopeTrait;

    protected $guard_name = 'student';

    protected $fillable = [
        'name',
        'code',
        'user_name',
        'type_id',
        'email',
        'phone',
        'whatsapp',
        'national_id',
        'address',
        'notes',
        'password',
        'image',
        'active',
        'payment_status_id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('students.name', 'asc'));

        static::saving(function ($student) {
            $slug = $student->user_name;

            if (empty($slug)) {
                $slug = Str::slug($student->name);
            }

            $slug = self::generateUniqueUsername($slug, $student->getKey());
            $student->user_name = $slug;
        });
    }

    public function getSlugOptions() : SlugOptions
    {
        return SlugOptions::create()
            ->generateSlugsFrom('name')
            ->saveSlugsTo('user_name')
            ->usingSeparator('_')
            ->doNotGenerateSlugsOnUpdate()
            ->allowDuplicateSlugs(false);
            //->usingLanguage('ar')
            //->preventOverwrite()
    }

    private static function generateUniqueUsername(string $slug, ?int $ignoreStudentId = null): string
    {
        $originalSlug = $slug;
        $counter = 1;

        while (
            self::withoutGlobalScopes()
                ->where('user_name', $slug)
                ->when($ignoreStudentId !== null, fn ($query) => $query->where('id', '!=', $ignoreStudentId))
                ->exists() ||
            Admin::withoutGlobalScopes()->where('user_name', $slug)->exists() ||
            Teacher::withoutGlobalScopes()->where('user_name', $slug)->exists()
        ) {
            $slug = $originalSlug . '_' . $counter;
            $counter++;
        }

        return $slug;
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

    public function type()
    {
        return $this->belongsTo(Type::class, 'type_id', 'id');
    }

    public function student_group()
    {
        return $this->hasMany(StudentGroup::class);
    }

    public function transactions()
    {
        return $this->hasMany(StudentTransactionDetail::class);
    }

    public function daily_follow_up($group_session_id)
    {
        return $this->hasMany(DailyFollowUp::class)->where('group_session_id', $group_session_id)->first();
    }

    public function student_attendance($group_session_id)
    {
        return $this->hasMany(StudentAttendance::class)->where('group_session_id', $group_session_id)->first();
    }

    public function notifications()
    {
        return $this->hasMany(Notification::class, 'student_id');
    }

    public function unseenNotifications()
    {
        return $this->notifications()->where('seen', 0)->orderBy('created_at', 'desc');
    }

    public function payment_status()
    {
        return $this->belongsTo(PaymentStatus::class, 'payment_status_id', 'id');
    }
}
