<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Shared Nest gate + list-row mapping for Phase 8 financials admin pilots.
 */
trait NestFinancialsAdminBridge
{
    protected function nestFinancialsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_financials_enabled') === true;
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestStudentTransactionListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'financials/student-transactions');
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
                || ! array_key_exists('student_id', $row)
                || ! array_key_exists('group_id', $row)
                || ! array_key_exists('academic_year_id', $row)
            ) {
                abort(503);
            }

            return (object) [
                'student_id' => (string) $row['student_id'],
                'group_id' => (string) $row['group_id'],
                'academic_year_id' => (string) $row['academic_year_id'],
                'student_name' => is_string($row['student_name'] ?? null) ? $row['student_name'] : '',
                'group_name' => is_string($row['group_name'] ?? null) ? $row['group_name'] : '',
                'academic_year_name' => is_string($row['academic_year_name'] ?? null) ? $row['academic_year_name'] : '',
                'total_amount' => $row['total_amount'] ?? 0,
                'total_discounted' => $row['total_discounted'] ?? 0,
                'total_paid' => $row['total_paid'] ?? 0,
                'total_remain' => $row['total_remain'] ?? 0,
                'can_manage' => ! empty($row['can_manage']),
                // DataTables actions historically check student/group presence.
                'student' => ! empty($row['can_manage']) ? (object) ['id' => (string) $row['student_id']] : null,
            ];
        });
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestGroupTransactionListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'financials/group-transactions');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row) || ! array_key_exists('id', $row)) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['id'],
                'group_id' => isset($row['group_id']) ? (string) $row['group_id'] : null,
                'billing_month' => is_string($row['billing_month'] ?? null) ? $row['billing_month'] : '',
                'academic_year_id' => isset($row['academic_year_id']) ? (string) $row['academic_year_id'] : null,
                'total_amount' => $row['total_amount'] ?? 0,
                'total_discounted' => $row['total_discounted'] ?? 0,
                'total_paid' => $row['total_paid'] ?? 0,
                'total_remain' => $row['total_remain'] ?? 0,
                'can_manage' => ! empty($row['can_manage']),
                'group' => ! empty($row['can_manage'])
                    ? (object) ['name' => is_string($row['group_name'] ?? null) ? $row['group_name'] : '']
                    : null,
                'academic_year' => (object) [
                    'name' => is_string($row['academic_year_name'] ?? null) ? $row['academic_year_name'] : '',
                ],
            ];
        });
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestTeacherTransactionListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'financials/teacher-transactions');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row) || ! array_key_exists('id', $row)) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['id'],
                'billing_month' => is_string($row['billing_month'] ?? null) ? $row['billing_month'] : '',
                'academic_year_id' => isset($row['academic_year_id']) ? (string) $row['academic_year_id'] : null,
                'total_amount' => $row['total_amount'] ?? 0,
                'total_discounted' => $row['total_discounted'] ?? 0,
                'total_paid' => $row['total_paid'] ?? 0,
                'total_bonus' => $row['total_bonus'] ?? 0,
                'total_total' => $row['total_total'] ?? 0,
                'academic_year' => (object) [
                    'name' => is_string($row['academic_year_name'] ?? null) ? $row['academic_year_name'] : '',
                ],
            ];
        });
    }

    /**
     * @return Collection<int, object>
     */
    protected function nestExpensesListRows(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'financials/expenses');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        return collect($payload)->map(function (mixed $row) {
            if (! is_array($row) || ! array_key_exists('id', $row)) {
                abort(503);
            }

            return (object) [
                'id' => (string) $row['id'],
                'value' => $row['value'] ?? 0,
                'note' => $row['note'] ?? null,
                'finance_date' => is_string($row['finance_date'] ?? null) ? $row['finance_date'] : '',
                'expenses_type_id' => isset($row['expenses_type_id']) ? (string) $row['expenses_type_id'] : null,
                'expenses_type' => (object) [
                    'name' => is_string($row['expenses_type_name'] ?? null) ? $row['expenses_type_name'] : '',
                ],
            ];
        });
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestStudentTransactionCreateBody(array $validated): array
    {
        $months = [];
        foreach ($validated['paid'] as $billingMonth => $paid) {
            $months[] = [
                'billing_month' => (string) $billingMonth,
                'paid' => $paid + 0,
                'remain' => ($validated['remain'][$billingMonth] ?? 0) + 0,
                'payment_status_id' => (string) ($validated['payment_status_id'][$billingMonth] ?? ''),
                'discounted' => ($validated['discounted'][$billingMonth] ?? 0) + 0,
            ];
        }

        return [
            'group_id' => (string) $validated['group_id'],
            'student_id' => (string) $validated['student_id'],
            'academic_year_id' => (string) $validated['academic_year_id'],
            'amount' => $validated['amount'] + 0,
            'months' => $months,
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestStudentTransactionUpdateBody(array $validated): array
    {
        $lines = [];
        foreach ($validated['transaction_id'] as $key => $transactionId) {
            $lines[] = [
                'transaction_id' => (string) $transactionId,
                'paid' => ($validated['paid'][$key] ?? 0) + 0,
                'remain' => ($validated['remain'][$key] ?? 0) + 0,
                'payment_status_id' => (string) ($validated['payment_status_id'][$key] ?? ''),
                'discounted' => ($validated['discounted'][$key] ?? 0) + 0,
            ];
        }

        return [
            'group_id' => (string) $validated['group_id'],
            'student_id' => (string) $validated['student_id'],
            'academic_year_id' => (string) $validated['academic_year_id'],
            'amount' => $validated['amount'] + 0,
            'lines' => $lines,
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestGroupTransactionMutationBody(array $validated): array
    {
        $students = [];
        foreach ($validated['paid'] as $studentId => $paid) {
            $students[] = [
                'student_id' => (string) $studentId,
                'paid' => $paid + 0,
                'remain' => ($validated['remain'][$studentId] ?? 0) + 0,
                'payment_status_id' => (string) ($validated['payment_status_id'][$studentId] ?? ''),
            ];
        }

        return [
            'group_id' => (string) $validated['group_id'],
            'billing_month' => (string) $validated['billing_month'],
            'academic_year_id' => (string) $validated['academic_year_id'],
            'amount' => $validated['amount'] + 0,
            'students' => $students,
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestTeacherTransactionMutationBody(array $validated): array
    {
        $lines = [];
        foreach ($validated['amount'] as $index => $amount) {
            $line = [
                'amount' => $amount + 0,
                'paid' => ($validated['paid'][$index] ?? 0) + 0,
                'bonus' => ($validated['bonus'][$index] ?? 0) + 0,
                'discounted' => ($validated['discounted'][$index] ?? 0) + 0,
                'payment_status_id' => (string) ($validated['payment_status_id'][$index] ?? ''),
                'teacher_id' => (string) ($validated['teacher_id'][$index] ?? ''),
                'payment_type' => (string) ($validated['payment_type'][$index] ?? ''),
            ];
            $groupId = $validated['group_id'][$index] ?? null;
            $subjectId = $validated['subject_id'][$index] ?? null;
            if ($groupId !== null && $groupId !== '') {
                $line['group_id'] = (string) $groupId;
            }
            if ($subjectId !== null && $subjectId !== '') {
                $line['subject_id'] = (string) $subjectId;
            }
            $lines[] = $line;
        }

        return [
            'academic_year_id' => (string) $validated['academic_year_id'],
            'billing_month' => (string) $validated['billing_month'],
            'lines' => $lines,
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    protected function nestExpenseMutationBody(array $validated): array
    {
        unset($validated['save']);
        $body = [
            'expenses_type_id' => (string) $validated['expenses_type_id'],
            'value' => $validated['value'] + 0,
        ];
        if (array_key_exists('note', $validated)) {
            $body['note'] = $validated['note'];
        }
        if (! empty($validated['finance_date'])) {
            $body['finance_date'] = (string) $validated['finance_date'];
        }

        return $body;
    }
}
