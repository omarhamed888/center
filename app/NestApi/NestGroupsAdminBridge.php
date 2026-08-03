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

            if (array_key_exists('study_class_id', $row) || array_key_exists('study_class_name', $row)) {
                $studyClassName = is_string($row['study_class_name'] ?? null) ? $row['study_class_name'] : '';
                if ($studyClassName === '' && array_key_exists('study_class_id', $row) && $row['study_class_id'] !== null) {
                    $studyClassName = (string) $row['study_class_id'];
                }
                $mapped['study_class'] = (object) [
                    'name' => $studyClassName,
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

    /**
     * Nest list is one resource per (group_id, subject_id); DataTable expects flat slot fields.
     *
     * @return Collection<int, object>
     */
    protected function nestGroupScheduleListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'groups/group-schedules');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row)
                || ! array_key_exists('group_id', $row)
                || ! array_key_exists('subject_id', $row)
                || ! array_key_exists('time_slots', $row)
                || ! is_array($row['time_slots'])
            ) {
                abort(503);
            }

            $first = $row['time_slots'][0] ?? null;
            $dayOfWeek = is_array($first) && array_key_exists('day_of_week', $first)
                ? (int) $first['day_of_week']
                : 0;
            $startTime = is_array($first) && is_string($first['start_time'] ?? null)
                ? $first['start_time']
                : '';

            $groupName = is_string($row['group_name'] ?? null) && $row['group_name'] !== ''
                ? $row['group_name']
                : (string) $row['group_id'];
            $subjectName = is_string($row['subject_name'] ?? null) && $row['subject_name'] !== ''
                ? $row['subject_name']
                : (string) $row['subject_id'];
            $teacherName = is_string($row['teacher_name'] ?? null) ? $row['teacher_name'] : '';
            $studyClassName = is_string($row['study_class_name'] ?? null) ? $row['study_class_name'] : '';
            $classroomName = is_string($row['classroom_name'] ?? null) ? $row['classroom_name'] : '';

            return (object) [
                'id' => (string) $row['group_id'].'_'.(string) $row['subject_id'],
                'group_id' => (string) $row['group_id'],
                'subject_id' => (string) $row['subject_id'],
                'day_of_week' => $dayOfWeek,
                'start_time' => $startTime,
                'subject_name' => $subjectName,
                'teacher_name' => $teacherName,
                'group' => (object) [
                    'name' => $groupName,
                    'study_class' => (object) ['name' => $studyClassName],
                    'classroom' => (object) ['name' => $classroomName],
                ],
            ];
        });
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestGroupSessionListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'groups/group-sessions');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row)
                || ! array_key_exists('id', $row)
                || ! array_key_exists('session_date', $row)
                || ! array_key_exists('group_id', $row)
                || ! array_key_exists('teacher_id', $row)
                || ! array_key_exists('subject_id', $row)
            ) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['id'],
                'session_date' => is_string($row['session_date']) ? $row['session_date'] : '',
                'group_name' => is_string($row['group_name'] ?? null) && $row['group_name'] !== ''
                    ? $row['group_name']
                    : (string) $row['group_id'],
                'teacher_name' => is_string($row['teacher_name'] ?? null) && $row['teacher_name'] !== ''
                    ? $row['teacher_name']
                    : (string) $row['teacher_id'],
                'subject_name' => is_string($row['subject_name'] ?? null) && $row['subject_name'] !== ''
                    ? $row['subject_name']
                    : (string) $row['subject_id'],
            ];
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestGroupScheduleMutationBody(array $validated): array
    {
        unset($validated['save']);
        $validated['group_id'] = (string) $validated['group_id'];
        $validated['subject_id'] = (string) $validated['subject_id'];
        if (isset($validated['time_slots']) && is_array($validated['time_slots'])) {
            $validated['time_slots'] = array_map(static function ($slot) {
                $out = [
                    'day_of_week' => (int) $slot['day_of_week'],
                    'start_time' => (string) $slot['start_time'],
                    'end_time' => (string) $slot['end_time'],
                ];
                if (isset($slot['schedule_id']) && $slot['schedule_id'] !== '' && $slot['schedule_id'] !== null) {
                    $out['schedule_id'] = (string) $slot['schedule_id'];
                }

                return $out;
            }, $validated['time_slots']);
        }

        return $validated;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestGroupSessionMutationBody(array $validated): array
    {
        unset($validated['save']);
        $validated['group_id'] = (string) $validated['group_id'];
        if (isset($validated['subject_id'])) {
            $validated['subject_id'] = (string) $validated['subject_id'];
        }
        if (array_key_exists('start_date', $validated) && ($validated['start_date'] === null || $validated['start_date'] === '')) {
            unset($validated['start_date']);
        }
        if (array_key_exists('start_time', $validated) && ($validated['start_time'] === null || $validated['start_time'] === '')) {
            unset($validated['start_time']);
        }

        return $validated;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestAttendanceMutationBody(array $validated): array
    {
        $ids = $validated['student_id'] ?? [];
        if (! is_array($ids)) {
            $ids = [];
        }

        return [
            'student_id' => array_map(static fn ($id) => (string) $id, array_values($ids)),
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    protected function nestDailyFollowUpMutationBody(array $validated, array $input = []): array
    {
        $studentIds = $input['student_ids'] ?? $validated['student_ids'] ?? array_keys($validated['homework_status_ids'] ?? []);
        if (! is_array($studentIds)) {
            $studentIds = [];
        }

        $mapIds = static function (array $map): array {
            $out = [];
            foreach ($map as $studentId => $value) {
                $out[(string) $studentId] = (string) $value;
            }

            return $out;
        };

        $body = [
            'student_ids' => array_map(static fn ($id) => (string) $id, array_values($studentIds)),
            'homework_status_ids' => $mapIds($validated['homework_status_ids'] ?? []),
            'student_behavior_ids' => $mapIds($validated['student_behavior_ids'] ?? []),
            'daily_study_ids' => $mapIds($validated['daily_study_ids'] ?? []),
        ];

        if (isset($validated['notes']) && is_array($validated['notes'])) {
            $notes = [];
            foreach ($validated['notes'] as $studentId => $note) {
                $notes[(string) $studentId] = $note === null || $note === '' ? null : (string) $note;
            }
            $body['notes'] = $notes;
        }

        return $body;
    }
}
