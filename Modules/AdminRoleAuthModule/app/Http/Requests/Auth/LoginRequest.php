<?php

namespace Modules\AdminRoleAuthModule\Http\Requests\Auth;

use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\AdminRoleAuthModule\Models\Admin;

class LoginRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\Rule|array|string>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string'],
            'password' => ['required', 'string'],
        ];
    }

    /**
     * Attempt to authenticate the request's credentials.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function authenticate()//: void
    {
        $this->ensureIsNotRateLimited();

        $credentialsByEmail = $this->only('email', 'password');
        $credentialsByEmail['active'] = 1;

        $credentialsByUserName = [
            'user_name' => $credentialsByEmail['email'], 
            'password' => $credentialsByEmail['password'], 
            'active' => 1
        ];

        $logged_in = Auth::guard('admin')->attempt($credentialsByEmail, $this->boolean('remember')) || Auth::guard('admin')->attempt($credentialsByUserName, $this->boolean('remember'));

        if (! $logged_in) {
            RateLimiter::hit($this->throttleKey());

            $admin = Admin::where('email', $this->only('email'))
                ->orWhere('user_name', $this->only('email'))
                ->first();

            if (!$admin) {
                throw ValidationException::withMessages([
                    'email' => trans('auth.failed'),
                ]);
            } elseif ($admin->active != 1) {
                toastr()->error(__('This admin is not active.'));
            } else {
                throw ValidationException::withMessages([
                    'password' => trans('auth.failed'),
                ]);
            }
            return false;
        }

        $this->session()->put('auth.password_confirmed_at', time() + 10800);

        RateLimiter::clear($this->throttleKey());

        return true;
    }

    /**
     * Ensure the login request is not rate limited.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function ensureIsNotRateLimited(): void
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey(), 5)) {
            return;
        }

        event(new Lockout($this));

        $seconds = RateLimiter::availableIn($this->throttleKey());

        throw ValidationException::withMessages([
            'throttle' => trans('auth.throttle', [
                'seconds' => $seconds,
                'minutes' => ceil($seconds / 60),
            ]),
        ]);
    }

    /**
     * Get the rate limiting throttle key for the request.
     */
    public function throttleKey(): string
    {
        return Str::transliterate(Str::lower($this->input('email')).'|'.$this->ip());
    }
}
