<?php

namespace App\Auth;

use App\Contracts\IdentityGateway;
use App\Identity\IdentitySession;
use App\Identity\IdentityType;
use App\Identity\LocalIdentityProfileResolver;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Guard;
use Illuminate\Http\Request;
use LogicException;

final class NestSessionGuard implements Guard
{
    private bool $resolved = false;

    private ?Authenticatable $user = null;

    private ?IdentitySession $identitySession = null;

    public function __construct(
        private readonly IdentityType $expectedType,
        private readonly IdentityGateway $gateway,
        private readonly LocalIdentityProfileResolver $profiles,
        private Request $request,
    ) {}

    public function check(): bool
    {
        return $this->user() !== null;
    }

    public function guest(): bool
    {
        return ! $this->check();
    }

    public function user(): ?Authenticatable
    {
        $this->resolve();

        return $this->user;
    }

    public function id(): int|string|null
    {
        return $this->user()?->getAuthIdentifier();
    }

    public function validate(array $credentials = []): bool
    {
        throw new LogicException('Nest session guards cannot validate local credentials.');
    }

    public function hasUser(): bool
    {
        return $this->user() !== null;
    }

    public function setUser(Authenticatable $user): static
    {
        throw new LogicException('Nest session guards cannot accept a locally supplied user.');
    }

    public function identitySession(): ?IdentitySession
    {
        $this->resolve();

        return $this->identitySession;
    }

    public function setRequest(Request $request): void
    {
        $this->request = $request;
        $this->resolved = false;
        $this->user = null;
        $this->identitySession = null;
    }

    private function resolve(): void
    {
        if ($this->resolved) {
            return;
        }
        $this->resolved = true;

        $session = $this->gateway->current($this->request);
        if ($session === null || $session->principal->type !== $this->expectedType) {
            return;
        }

        $profile = $this->profiles->resolve($session->principal);
        if ($profile === null || (string) $profile->getAuthIdentifier() !== $session->principal->id) {
            return;
        }

        $this->user = $profile;
        $this->identitySession = $session;
    }
}
