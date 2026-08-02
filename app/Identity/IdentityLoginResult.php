<?php

namespace App\Identity;

final readonly class IdentityLoginResult
{
    public function __construct(public IdentityType $type, public IdentityMode $mode) {}
}
