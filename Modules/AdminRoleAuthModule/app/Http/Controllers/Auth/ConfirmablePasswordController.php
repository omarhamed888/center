<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers\Auth;

use App\Contracts\IdentityGateway;
use App\Http\Controllers\Controller;
use App\Identity\Exceptions\IdentityAuthenticationFailed;
use App\Identity\IdentityMode;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;
use Modules\AdminRoleAuthModule\Http\Requests\Auth\ConfirmablePasswordRequest;

class ConfirmablePasswordController extends Controller
{
    /**
     * Show the confirm password view.
     */
    public function show(Request $request): View
    {
        if (request()->segment(count(request()->segments())) != 'confirm-password')
            $request->session()->put('url.intended', \URL::previous());
        if (config('identity.mode') === IdentityMode::Legacy->value) {
            $request->session()->put('auth.password_confirmed_at', 0);
        } else {
            $request->session()->forget('auth.password_confirmed_at');
        }

        return view('adminroleauthmodule::auth.confirm-password');
    }

    /**
     * Confirm the user's password.
     */
    public function store(ConfirmablePasswordRequest $request, IdentityGateway $identity): RedirectResponse
    {
        $guard = auth()->getDefaultDriver();

        try {
            $identity->confirmPassword($request, (string) $request->password);
        } catch (IdentityAuthenticationFailed) {
            throw ValidationException::withMessages([
                'password' => __('auth.password'),
            ]);
        }

        $previousUrl = $request->session()->get('url.intended')??'/'.$guard.'/dashboard';

        $request->session()->forget('url.intended');

        toastr()->success(__('Welcome back!'));

        return redirect()->intended($previousUrl);
    }
}
