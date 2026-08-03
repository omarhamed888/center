<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Shared Nest gate + list-row mapping for Phase 8 exams admin pilots.
 */
trait NestExamsAdminBridge
{
    protected function nestExamsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_exams_enabled') === true;
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestExamEnrollmentListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'exams/exam-enrollments');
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
                || ! array_key_exists('name', $row)
            ) {
                abort(503);
            }

            $groupId = $row['group_id'] ?? null;
            $groupName = is_string($row['group_name'] ?? null) && $row['group_name'] !== ''
                ? $row['group_name']
                : ($groupId === null ? null : (string) $groupId);
            $subjectName = is_string($row['subject_name'] ?? null) && $row['subject_name'] !== ''
                ? $row['subject_name']
                : (isset($row['subject_id']) ? (string) $row['subject_id'] : null);
            $teacherName = is_string($row['teacher_name'] ?? null) && $row['teacher_name'] !== ''
                ? $row['teacher_name']
                : (isset($row['teacher_id']) ? (string) $row['teacher_id'] : null);

            return (object) [
                'id' => (string) $row['id'],
                'name' => is_string($row['name']) ? $row['name'] : '',
                'test_date' => is_string($row['test_date'] ?? null) ? $row['test_date'] : '',
                'image' => is_string($row['image'] ?? null) ? $row['image'] : null,
                'group_id' => $groupId === null ? null : (string) $groupId,
                'subject_id' => isset($row['subject_id']) ? (string) $row['subject_id'] : null,
                'group' => $groupName === null ? null : (object) ['name' => $groupName],
                'subject' => $subjectName === null ? null : (object) ['name' => $subjectName],
                'teacher' => $teacherName === null ? null : (object) ['name' => $teacherName],
            ];
        });
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestExamGradesListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'exams/exam-grades');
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
                || ! array_key_exists('test_id', $row)
                || ! array_key_exists('name', $row)
            ) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['test_id'],
                'test_id' => (string) $row['test_id'],
                'name' => is_string($row['name']) ? $row['name'] : '',
                'test_date' => is_string($row['test_date'] ?? null) ? $row['test_date'] : '',
            ];
        });
    }

    /**
     * Nest exam-grades show payload (roster + saved scores for one enrollment).
     *
     * @return array<string, mixed>
     */
    protected function nestExamGradesShow(Request $request, string $testId): array
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'exams/exam-grades/'.$testId);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! is_array($payload) || ! array_key_exists('test_id', $payload)) {
            abort(503);
        }

        return $payload;
    }

    /**
     * Enrollments available for grade entry (have a group, no student grades yet).
     * Uses Nest exam-enrollments list minus Nest exam-grades list when nest+exams.
     *
     * @return Collection<int, object>
     */
    protected function nestExamGradesSelectableExams(Request $request): Collection
    {
        $enrollments = $this->nestExamEnrollmentListRows($request);
        $withGrades = $this->nestExamGradesListRows($request)->keyBy(fn ($row) => (string) $row->test_id);

        return $enrollments
            ->filter(fn ($row) => $row->group_id !== null && ! $withGrades->has((string) $row->id))
            ->values();
    }

    /**
     * Build Nest exam-enrollment body from FormRequest + Livewire grade band fields.
     *
     * @param  array<string, mixed>  $validated
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    protected function nestExamEnrollmentMutationBody(array $validated, array $input): array
    {
        unset($validated['image'], $validated['save']);

        $gradeIds = $input['grade_ids'] ?? [];
        $minValues = $input['min_value'] ?? [];
        $maxValues = $input['max_value'] ?? [];
        $grades = [];
        if (is_array($gradeIds)) {
            foreach (array_values($gradeIds) as $index => $gradeId) {
                $grades[] = [
                    'grade_settings_id' => (string) $gradeId,
                    'min_value' => isset($minValues[$index]) ? $minValues[$index] + 0 : 0,
                    'max_value' => isset($maxValues[$index]) ? $maxValues[$index] + 0 : 0,
                ];
            }
        }

        $body = [
            'name' => (string) $validated['name'],
            'group_id' => (string) $validated['group_id'],
            'subject_id' => (string) $validated['subject_id'],
            'final_grade' => (int) ($input['final_grade'] ?? 0),
            'grading_type' => (string) ($input['grading_type'] ?? 'absolute'),
            'grades' => $grades,
        ];

        if (array_key_exists('test_date', $validated) && $validated['test_date'] !== null && $validated['test_date'] !== '') {
            $body['test_date'] = (string) $validated['test_date'];
        }

        return $body;
    }

    /**
     * Reshape Laravel ExamGradesRequest keyed arrays into Nest scores[].
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestExamGradesUpsertBody(array $validated): array
    {
        $studentIds = $validated['student_ids'] ?? [];
        $grades = $validated['grades'] ?? [];
        $attend = $validated['attend'] ?? [];
        $scores = [];

        if (! is_array($studentIds)) {
            $studentIds = [];
        }

        foreach (array_values($studentIds) as $index => $studentId) {
            $sid = (string) $studentId;
            $grade = null;
            if (is_array($grades)) {
                if (array_key_exists($sid, $grades)) {
                    $grade = $grades[$sid];
                } elseif (array_key_exists($index, $grades)) {
                    $grade = $grades[$index];
                } elseif (array_key_exists((string) $index, $grades)) {
                    $grade = $grades[(string) $index];
                }
            }
            if ($grade === '' || $grade === null) {
                $grade = null;
            } else {
                $grade = $grade + 0;
            }

            $isAttend = true;
            if (is_array($attend)) {
                if (array_key_exists($sid, $attend)) {
                    $isAttend = (bool) $attend[$sid];
                } elseif (array_key_exists((int) $sid, $attend)) {
                    $isAttend = (bool) $attend[(int) $sid];
                }
            }

            $scores[] = [
                'student_id' => $sid,
                'grade' => $grade,
                'attend' => $isAttend,
            ];
        }

        $body = ['scores' => $scores];
        if (isset($validated['academic_year_id']) && $validated['academic_year_id'] !== null && $validated['academic_year_id'] !== '') {
            $body['academic_year_id'] = (string) $validated['academic_year_id'];
        }

        return $body;
    }
}
