<?php

namespace App\Identity;

final readonly class IdentityPrincipal
{
    public function __construct(public IdentityType $type, public string $id) {}
}
