<?php

namespace App\Services;

class ClinicService
{
    public const CLINIC_NAME = 'AuraCare AI Clinic & Telemedicine';
    public const CLINIC_RECEPTION_PHONE = '6382724913';
    public const CLINIC_SUPPORT_PHONE = '9489858455';

    public static function formatTokenNumber(int $seq): string
    {
        return 'T-' . str_pad((string) max(1, $seq), 3, '0', STR_PAD_LEFT);
    }

    public static function today(): string
    {
        return date('Y-m-d');
    }

    public static function normalizePhone(string $raw): string
    {
        return trim((string) preg_replace('/[^\d+]/', '', $raw));
    }

    public static function generateUhid(?int $hint = null): string
    {
        $year = date('Y');
        if ($hint && $hint > 0) {
            return sprintf('AC-%s-%03d', $year, $hint);
        }
        return sprintf('AC-%s-%04d', $year, random_int(100, 9999));
    }

    public static function generateRxCode(): string
    {
        return 'RX-' . date('Y') . '-' . strtoupper(bin2hex(random_bytes(3)));
    }

    public static function parseStringArray($raw): array
    {
        if (is_array($raw)) {
            return array_values(array_filter(array_map('strval', $raw)));
        }
        if (!is_string($raw) || trim($raw) === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return array_values(array_filter(array_map('strval', $decoded)));
        }
        return array_values(array_filter(array_map('trim', explode(',', $raw))));
    }

    public static function parseJsonArray($raw): array
    {
        if (is_array($raw)) {
            return $raw;
        }
        if (!is_string($raw) || trim($raw) === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    public static function predictWaitTime(int $aheadCount, int $emergencyAhead = 0, int $inConsultation = 0, int $activeDoctors = 1): array
    {
        $avgConsult = 7;
        $doctors = max(1, $activeDoctors);
        $effective = max(0, $aheadCount) + ($emergencyAhead * 1.25);
        $minutes = (int) round(($effective * $avgConsult) / $doctors + ($inConsultation ? 2 : 0));

        $flowStatus = 'Smooth Flow';
        $forecastLabel = 'Zero Bottlenecks';
        if ($minutes > 40 || $aheadCount > 10) {
            $flowStatus = 'High Congestion';
            $forecastLabel = 'Suggest Parallel Slot Allocation';
        } elseif ($minutes > 20 || $aheadCount > 5) {
            $flowStatus = 'Moderate Rush';
            $forecastLabel = 'Monitor Wait Window';
        }

        return [
            'estimatedMinutes' => $minutes,
            'patientsAhead' => max(0, $aheadCount),
            'flowStatus' => $flowStatus,
            'forecastLabel' => $forecastLabel,
            'avgConsultMinutes' => $avgConsult,
        ];
    }
}
