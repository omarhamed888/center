<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Shared Nest gate + list-row mapping for Phase 8 groups admin pilots.
 */
trait NestGroupsAdminBridge
{
    protected function nestGroupsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_groups_enabled') === true;
    }

    /**
     * @param  list<string>  $requiredKeys
     * @return Collection<int, object>
     */
    protected function nestGroupsListRows(Request $request, string $path, array $requiredKeys): Collection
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
                $mapped[$key] = $row[$key];
            }

            if (array_key_exists('study_class_id', $row)) {
                $mapped['study_class'] = (object) [
                    'name' => $row['study_class_id'] === null ? '' : (string) $row['study_class_id'],
                ];
            }
            if (array_key_exists('active', $row)) {
                $mapped['active'] = ! empty($row['active']) ? 1 : 0;
            }

            return (object) $mapped;
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestGroupMutationBody(array $validated): array
    {
        unset($validated['save']);
        foreach (['academic_year_id', 'study_class_id', 'classroom_id'] as $key) {
            if (isset($validated[$key])) {
                $validated[$key] = (string) $validated[$key];
            }
        }
        foreach (['subject_ids', 'teacher_ids'] as $key) {
            if (isset($validated[$key]) && is_array($validated[$key])) {
                $validated[$key] = array_map(static fn ($v) => (string) $v, $validated[$key]);
            }
        }
        if (isset($validated['payment_student'])) {
            $validated['payment_student'] = $validated['payment_student'] + 0;
        }
        if (isset($validated['student_number'])) {
            $validated['student_number'] = (int) $validated['student_number'];
        }

        return $validated;
    }
}
