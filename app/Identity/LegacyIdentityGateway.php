<?php

namespace App\Identity;

use App\Contracts\IdentityGateway;
use App\Identity\Exceptions\IdentityAuthenticationFailed;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use LogicException;
use Modules\AdminRoleAuthModule\Http\Requests\Auth\LoginRequest;

final class LegacyIdentityGateway implements IdentityGateway
{
    public function mode(): IdentityMode
    {
        return IdentityMode::Legacy;
    }

    public function login(Request $request): IdentityLoginResult
    {
        if (! $request instanceof LoginRequest) {
            throw new LogicException('Legacy login requires the legacy LoginRequest contract.');
        }

        $guard = $request->authenticateLegacy();
        if (! is_string($guard)) {
            throw new IdentityAuthenticationFailed;
        }

        return new IdentityLoginResult(IdentityType::fromGuard($guard), IdentityMode::Legacy);
    }

    public function current(Request $request): ?IdentitySession
    {
        return null;
    }

    public function confirmPassword(Request $request, string $password): ?IdentitySession
    {
        $guard = Auth::getDefaultDriver();
        $user = $request->user($guard);
        if ($user === null || ! Auth::guard($guard)->validate([
            'user_name' => $user->user_name,
            'password' => $password,
        ])) {
            throw ValidationException::withMessages(['password' => __('auth.password')]);
        }

        $request->session()->put('auth.password_confirmed_at', time() + 10800);

        return null;
    }

    public function logout(Request $request): void
    {
        Auth::guard('admin')->logout();
        Auth::guard('teacher')->logout();
        Auth::guard('student')->logout();
    }
}
