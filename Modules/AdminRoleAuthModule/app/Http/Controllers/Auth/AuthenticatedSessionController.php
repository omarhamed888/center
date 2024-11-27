<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Modules\AdminRoleAuthModule\Http\Requests\Auth\LoginRequest;
use Modules\AdminRoleAuthModule\Providers\RouteServiceProvider;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\View\View;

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
    public function store(LoginRequest $request): RedirectResponse
    {
        $auth = $request->authenticate();

        if ($auth) {

            $request->session()->regenerate();

            toastr()->success(__('Hello admin.'));

            app('redirect')->setIntendedUrl(route('admin.dashboard'));
            
            return redirect()->intended(RouteServiceProvider::ADMIN_HOME);
        }

        return redirect()->back();
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('admin')->logout();

        $request->session()->invalidate();

        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
