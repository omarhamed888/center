<?php

namespace App\Identity;

use DateTimeImmutable;

final readonly class IdentitySession
{
    public function __construct(
        public string $id,
        public IdentityPrincipal $principal,
        public DateTimeImmutable $issuedAt,
        public DateTimeImmutable $expiresAt,
        public ?DateTimeImmutable $confirmedAt,
    ) {}

    public function hasFreshPasswordConfirmation(DateTimeImmutable $now, int $ttlSeconds): bool
    {
        if ($this->confirmedAt === null || $this->confirmedAt > $now) {
            return false;
        }

        return ($now->getTimestamp() - $this->confirmedAt->getTimestamp()) <= $ttlSeconds;
    }
}
