<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Illuminate\Http\Request;

/**
 * Nest GET helpers for Phase 8 report JSON surfaces.
 *
 * Livewire report components (track-financials, students-payments, attendance-absence,
 * and peers) still query Eloquent directly. Bridging those mounts requires replacing
 * Livewire data pipelines; this trait only exposes typed Nest GET helpers for future
 * controller-based or Livewire adapters under NEST_RUNTIME_REPORTS_ENABLED.
 */
trait NestReportsAdminBridge
{
    protected function nestReportsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_reports_enabled') === true;
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestTrackFinancialsReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/track-financials', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestStudentsPaymentsReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/students-payments', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestAttendanceAbsenceReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/attendance-absence', $query);
    }

    /**
     * Additional Nest report GETs available (same gate); Livewire UI deferred.
     *
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestDailyFollowUpReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/daily-follow-up', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestStudentsGradesReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/students-grades', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestSchedulesReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/schedules', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    protected function nestFullReport(Request $request, array $query = []): array
    {
        return $this->nestReportGet($request, 'reports/full-report', $query);
    }

    /**
     * @param  array<string, scalar|null>  $query
     * @return array<string, mixed>
     */
    private function nestReportGet(Request $request, string $path, array $query): array
    {
        if (! $this->nestReportsEnabled()) {
            abort(503, 'Nest reports runtime is disabled.');
        }

        $filtered = [];
        foreach ($query as $key => $value) {
            if ($value !== null && $value !== '') {
                $filtered[$key] = $value;
            }
        }

        try {
            return app(NestAdminApiClient::class)->get($request, $path, $filtered);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }
    }
}
