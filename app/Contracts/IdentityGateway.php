<?php

namespace App\Contracts;

use App\Identity\IdentityLoginResult;
use App\Identity\IdentityMode;
use App\Identity\IdentitySession;
use Illuminate\Http\Request;

interface IdentityGateway
{
    public function mode(): IdentityMode;

    public function login(Request $request): IdentityLoginResult;

    public function current(Request $request): ?IdentitySession;

    public function confirmPassword(Request $request, string $password): ?IdentitySession;

    public function logout(Request $request): void;
}
