<?php

namespace App\NestApi;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Nest helpers for Phase 8 integrations (student notifications).
 *
 * Nest API scope is student-principal only (no admin notifications HTTP surface).
 */
trait NestIntegrationsAdminBridge
{
    protected function nestIntegrationsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_integrations_enabled') === true;
    }

    /**
     * Unseen inbox rows shaped like Eloquent Notification models for Blade.
     *
     * @return Collection<int, object>
     */
    protected function nestUnseenNotifications(Request $request): Collection
    {
        try {
            $payload = app(NestAdminApiClient::class)->get(
                $request,
                'integrations/notifications',
                ['filter' => 'unseen'],
            );
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! is_array($payload) || ! array_key_exists('data', $payload) || ! is_array($payload['data'])) {
            abort(503);
        }

        return collect($payload['data'])->map(function (mixed $row) {
            if (! is_array($row)
                || ! array_key_exists('id', $row)
                || ! array_key_exists('message', $row)
            ) {
                abort(503);
            }

            $createdAt = null;
            if (is_string($row['created_at'] ?? null) && $row['created_at'] !== '') {
                $createdAt = Carbon::parse($row['created_at']);
            }

            return (object) [
                'id' => (string) $row['id'],
                'student_id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                'message' => is_string($row['message']) ? $row['message'] : '',
                'seen' => ! empty($row['seen']),
                'created_at' => $createdAt,
            ];
        });
    }

    /**
     * @return array{success: bool}
     */
    protected function nestMarkNotificationSeen(Request $request, string $id): array
    {
        try {
            $payload = app(NestAdminApiClient::class)->post(
                $request,
                'integrations/notifications/'.$id.'/mark-as-seen',
            );
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! is_array($payload) || ($payload['success'] ?? null) !== true) {
            abort(503);
        }

        return ['success' => true];
    }
}
