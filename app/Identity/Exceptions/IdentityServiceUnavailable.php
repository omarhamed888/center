<?php

namespace App\Identity\Exceptions;

use RuntimeException;

class IdentityServiceUnavailable extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('Identity service unavailable.');
    }
}
