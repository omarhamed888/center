<?php

namespace App\Authorization\Exceptions;

use RuntimeException;

final class NestAuthorizationSessionRejected extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('The Nest authorization session was rejected.');
    }
}
