<?php

namespace App\Identity\Exceptions;

use RuntimeException;

final class IdentityAuthenticationFailed extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('Authentication failed.');
    }
}
