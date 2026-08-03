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

            $mapped = [];
            foreach ($requiredKeys as $key) {
                $mapped[$key] = $this->nestSettingsMapValue($key, $row[$key]);
            }

            // Preserve optional Nest fields commonly needed by DataTables / forms.
            foreach (['department_id', 'department_name', 'locale', 'code', 'image', 'default'] as $optional) {
                if (array_key_exists($optional, $row) && ! array_key_exists($optional, $mapped)) {
                    $mapped[$optional] = $this->nestSettingsMapValue($optional, $row[$optional]);
                }
            }

            return (object) $mapped;
        });
    }

    protected function nestSettingsMapValue(string $key, mixed $value): mixed
    {
        if (in_array($key, ['active', 'rtl', 'default'], true)) {
            return $value ? 1 : 0;
        }

        if ($key === 'name' || $key === 'color' || $key === 'code' || $key === 'locale'
            || $key === 'start_date' || $key === 'end_date' || $key === 'grading_type'
            || $key === 'image' || $key === 'department_name') {
            return is_string($value) ? $value : (is_null($value) ? null : (string) $value);
        }

        if ($key === 'final_grade' || $key === 'student_number' || $key === 'remain'
            || $key === 'student_group_count') {
            return is_numeric($value) ? $value + 0 : $value;
        }

        if ($key === 'department_id' || $key === 'id' || $key === 'subject_id') {
            return $value === null ? null : (string) $value;
        }

        return $value;
    }
}
