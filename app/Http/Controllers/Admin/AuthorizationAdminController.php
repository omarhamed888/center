<?php

namespace App\Http\Controllers\Admin;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Authorization\NestAuthorizationAdminClient;
use App\Http\Controllers\Controller;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\View\View;

final class AuthorizationAdminController extends Controller
{
    public function jobTitles(Request $request): View
    {
        return $this->page($request, 'authorization/job-titles', 'admin.pages.authorization.job-titles');
    }

    public function roles(Request $request): View
    {
        return $this->page($request, 'authorization/roles', 'admin.pages.authorization.roles');
    }

    public function principals(Request $request): View
    {
        return $this->page($request, 'authorization/principals', 'admin.pages.authorization.principals', [
            'principalType' => 'admin',
        ]);
    }

    public function audit(Request $request): View
    {
        return $this->page($request, 'authorization/audit-events', 'admin.pages.authorization.audit');
    }

    /** @param array<string, string> $query */
    private function page(Request $request, string $path, string $view, array $query = []): View
    {
        if (! $this->nestAuthorizationEnabled()) {
            abort(404);
        }

        try {
            $payload = app(NestAuthorizationAdminClient::class)->get($request, $path, $query);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        return view($view, [
            'items' => $payload['items'] ?? [],
            'nextAfterId' => $payload['nextAfterId'] ?? null,
        ]);
    }

    private function nestAuthorizationEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_authorization_enabled') === true;
    }
}
