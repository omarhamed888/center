<?php

namespace App\Identity;

enum IdentityType: string
{
    case Admin = 'admin';
    case Teacher = 'teacher';
    case Student = 'student';

    public static function fromGuard(string $guard): self
    {
        return self::from($guard);
    }
}
