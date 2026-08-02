<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers\Auth;

use App\Contracts\IdentityGateway;
use App\Http\Controllers\Controller;
use App\Identity\Exceptions\IdentityAuthenticationFailed;
use App\Identity\IdentityMode;
use Modules\AdminRoleAuthModule\Http\Requests\Auth\LoginRequest;
use App\Providers\RouteServiceProvider;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthenticatedSessionController extends Controller
{
    /**
     * Display the login view.
     */
    public function create(): View
    {
        return view('adminroleauthmodule::auth.login');
    }

    /**
     * Handle an incoming authentication request.
     */
    public function store(LoginRequest $request, IdentityGateway $identity): RedirectResponse
    {
        try {
            $login = $identity->login($request);
        } catch (IdentityAuthenticationFailed) {
            throw ValidationException::withMessages(['code' => trans('auth.failed')]);
        }

        $auth = $login->type->value;

        if ($auth) {
            if ($login->mode === IdentityMode::Legacy) {
                $request->session()->put('auth.password_confirmed_at', time() + 10800);
                RateLimiter::clear($request->throttleKey());
                $request->session()->regenerate();
            } else {
                $request->session()->forget('auth.password_confirmed_at');
            }

            toastr()->success(__('Hello user.'));

            app('redirect')->setIntendedUrl(route($auth.'.dashboard'));

            if ($auth == 'admin')
                return redirect()->intended(RouteServiceProvider::ADMIN_HOME);
            if ($auth == 'teacher')
                return redirect()->intended(RouteServiceProvider::TEACHER_HOME);
            if ($auth == 'student')
                return redirect()->intended(RouteServiceProvider::STUDENT_HOME);
        }

        return redirect()->back();
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request, IdentityGateway $identity): RedirectResponse
    {
        try {
            $identity->logout($request);
        } finally {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return redirect()->route('admin.login');
    }
}
