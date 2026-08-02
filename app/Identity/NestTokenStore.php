<?php

namespace App\Identity;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use LogicException;

final class NestTokenStore
{
    public const SESSION_KEY = 'identity.nest.encrypted_bearer_token';

    public function __construct(private readonly Encrypter $encrypter) {}

    public function put(Request $request, string $token): void
    {
        if (! preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $token)) {
            throw new LogicException('Refusing to store a malformed Nest identity token.');
        }

        $request->session()->put(self::SESSION_KEY, $this->encrypter->encryptString($token));
    }

    public function get(Request $request): ?string
    {
        $ciphertext = $request->session()->get(self::SESSION_KEY);
        if ($ciphertext === null) {
            return null;
        }
        if (! is_string($ciphertext)) {
            $this->clear($request);

            return null;
        }

        try {
            $token = $this->encrypter->decryptString($ciphertext);
        } catch (DecryptException) {
            $this->clear($request);

            return null;
        }

        if (! preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $token)) {
            $this->clear($request);

            return null;
        }

        return $token;
    }

    public function clear(Request $request): void
    {
        $request->session()->forget(self::SESSION_KEY);
    }
}
