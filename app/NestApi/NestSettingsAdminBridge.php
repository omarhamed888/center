<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Shared Nest gate + list-row mapping for Phase 8 settings admin pilots.
 */
trait NestSettingsAdminBridge
{
    protected function nestSettingsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_settings_enabled') === true;
    }

    /**
     * @param  list<string>  $requiredKeys
     * @return Collection<int, object>
     */
    protected function nestSettingsListRows(
        Request $request,
        string $path,
        array $requiredKeys = ['id', 'name', 'active'],
    ): Collection {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, $path);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) use ($requiredKeys) {
            if (! is_array($row)) {
                abort(503);
            }

            foreach ($requiredKeys as $key) {
                if (! array_key_exists($key, $row)) {
                    abort(503);
                }
            }

            $mapped = [
                'id' => $row['id'],
                'name' => is_string($row['name']) ? $row['name'] : '',
                'active' => $row['active'] ? 1 : 0,
            ];

            if (in_array('color', $requiredKeys, true)) {
                $mapped['color'] = is_string($row['color']) ? $row['color'] : '';
            }

            return (object) $mapped;
        });
    }
}
