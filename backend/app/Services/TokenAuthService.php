<?php

namespace App\Services;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;

class TokenAuthService
{
    public const COOKIE_NAME = 'auracare_session';
    public const MAX_AGE_SECONDS = 604800; // 7 days

    private static function secret(): string
    {
        return (string) config('app.key', 'auracare-dev-key');
    }

    public static function sign(array $payload): string
    {
        $header = self::b64url(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $payload['iat'] = time();
        $payload['exp'] = time() + self::MAX_AGE_SECONDS;
        $body = self::b64url(json_encode($payload));
        $sig = self::b64url(hash_hmac('sha256', "{$header}.{$body}", self::secret(), true));
        return "{$header}.{$body}.{$sig}";
    }

    public static function verify(?string $token): ?array
    {
        if (!$token) {
            return null;
        }
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$header, $body, $sig] = $parts;
        $expected = self::b64url(hash_hmac('sha256', "{$header}.{$body}", self::secret(), true));
        if (!hash_equals($expected, $sig)) {
            return null;
        }
        $payload = json_decode(self::b64urlDecode($body), true);
        if (!is_array($payload)) {
            return null;
        }
        if (isset($payload['exp']) && $payload['exp'] < time()) {
            return null;
        }
        if (!in_array($payload['role'] ?? '', ['PATIENT', 'DOCTOR', 'RECEPTIONIST', 'NURSE'], true)) {
            return null;
        }
        return $payload;
    }

    public static function getSession(Request $request): ?array
    {
        $token = $request->cookie(self::COOKIE_NAME) ?: $request->bearerToken();
        return self::verify($token);
    }

    public static function makeCookie(string $token): Cookie
    {
        return cookie(
            self::COOKIE_NAME,
            $token,
            intdiv(self::MAX_AGE_SECONDS, 60),
            '/',
            null,
            false,
            true,
            false,
            'Lax'
        );
    }

    public static function clearCookie(): Cookie
    {
        return cookie(self::COOKIE_NAME, '', -1, '/', null, false, true, false, 'Lax');
    }

    public static function roleHomePath(string $role): string
    {
        return match ($role) {
            'DOCTOR' => '/doctor/dashboard',
            'RECEPTIONIST' => '/reception/dashboard',
            'NURSE' => '/nurse/dashboard',
            default => '/patient/dashboard',
        };
    }

    private static function b64url(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function b64urlDecode(string $data): string
    {
        return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', (4 - strlen($data) % 4) % 4));
    }
}
