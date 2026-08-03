<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Shared Nest gate + list-row mapping for Phase 8 people admin pilots.
 */
trait NestPeopleAdminBridge
{
    protected function nestPeopleEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_people_enabled') === true;
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestPeopleListRows(Request $request, string $path): Collection
    {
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

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row) || ! array_key_exists('id', $row) || ! array_key_exists('name', $row)
                || ! array_key_exists('active', $row)) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['id'],
                'name' => is_string($row['name']) ? $row['name'] : '',
                'user_name' => is_string($row['user_name'] ?? null) ? $row['user_name'] : '',
                'phone' => isset($row['phone']) ? (string) $row['phone'] : '',
                'active' => ! empty($row['active']) ? 1 : 0,
                'role' => (object) [
                    'name' => is_string($row['role'] ?? null) ? $row['role'] : null,
                ],
            ];
        });
    }

    /**
     * Strip UploadedFile image and cast scalar ids to Nest string shapes.
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestPeopleMutationBody(array $validated, array $stringKeys = []): array
    {
        unset($validated['image'], $validated['save']);

        foreach ($stringKeys as $key) {
            if (array_key_exists($key, $validated) && $validated[$key] !== null && $validated[$key] !== '') {
                if (is_array($validated[$key])) {
                    $validated[$key] = array_map(static fn ($v) => (string) $v, $validated[$key]);
                } else {
                    $validated[$key] = (string) $validated[$key];
                }
            }
        }

        if (array_key_exists('salary', $validated) && $validated['salary'] !== null && $validated['salary'] !== '') {
            $validated['salary'] = $validated['salary'] + 0;
        }

        return $validated;
    }
}
