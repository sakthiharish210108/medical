<?php

namespace App\Services;

class AiClinicalService
{
    private const ALLERGY_RULES = [
        [
            'key' => 'penicillin',
            'label' => 'Penicillin',
            'keywords' => ['penicillin', 'amoxicillin', 'amoxycillin', 'ampicillin', 'augmentin', 'co-amoxiclav', 'piperacillin'],
            'reason' => 'Beta-lactam penicillin antibiotic — risk of severe anaphylaxis or rash.',
            'alternatives' => ['Azithromycin 500mg', 'Clarithromycin 500mg', 'Doxycycline 100mg'],
        ],
        [
            'key' => 'nsaid',
            'label' => 'NSAIDs',
            'keywords' => ['nsaid', 'ibuprofen', 'aspirin', 'diclofenac', 'naproxen', 'ketorolac', 'aceclofenac', 'combiflam'],
            'reason' => 'Non-steroidal anti-inflammatory drug — risk of bronchospasm, rash, or GI bleeding.',
            'alternatives' => ['Paracetamol 500mg', 'Acetaminophen 650mg'],
        ],
        [
            'key' => 'aspirin',
            'label' => 'Aspirin / Salicylate',
            'keywords' => ['aspirin', 'ecosprin', 'disprin', 'salicylate'],
            'reason' => 'Matches recorded aspirin/salicylate allergy.',
            'alternatives' => ['Paracetamol 500mg'],
        ],
        [
            'key' => 'sulfa',
            'label' => 'Sulfa / Sulfonamides',
            'keywords' => ['sulfa', 'sulfamethoxazole', 'cotrimoxazole', 'bactrim', 'septran'],
            'reason' => 'Sulfonamide cross-reactivity risk.',
            'alternatives' => ['Nitrofurantoin 100mg', 'Azithromycin 500mg'],
        ],
    ];

    public static function checkAllergies(array $allergies, array $medicines): array
    {
        $normAll = array_values(array_filter(array_map(fn ($a) => strtolower(trim((string) $a)), $allergies), fn ($a) => $a !== '' && !in_array($a, ['none', 'nil', 'nkda'], true)));
        if (empty($normAll)) {
            return [];
        }
        $alerts = [];
        $seen = [];
        foreach ($medicines as $medRaw) {
            $med = trim((string) $medRaw);
            if ($med === '') continue;
            $medLower = strtolower($med);
            foreach (self::ALLERGY_RULES as $rule) {
                $hasAllergy = false;
                foreach ($normAll as $a) {
                    if (str_contains($a, $rule['key'])) { $hasAllergy = true; break; }
                }
                if (!$hasAllergy) continue;
                foreach ($rule['keywords'] as $kw) {
                    if (str_contains($medLower, $kw)) {
                        $k = "{$medLower}:{$rule['key']}";
                        if (!isset($seen[$k])) {
                            $seen[$k] = true;
                            $alerts[] = [
                                'medicine' => $med,
                                'matchedAllergy' => $rule['label'],
                                'severity' => 'CRITICAL',
                                'reason' => $rule['reason'],
                                'safeAlternatives' => $rule['alternatives'],
                            ];
                        }
                        break;
                    }
                }
            }
        }
        return $alerts;
    }

    public static function triage(string $symptoms, ?int $age = null, string $duration = ''): array
    {
        $text = strtolower($symptoms);
        $emergency = ['chest pain', 'shortness of breath', 'difficulty breathing', 'unconscious', 'stroke', 'seizure', 'heavy bleeding'];
        $high = ['high fever', '103', '104', 'wheezing', 'severe headache', 'migraine', 'fainting', 'dizziness', 'severe pain', 'palpitations'];

        $isEmergency = false;
        foreach ($emergency as $t) { if (str_contains($text, $t)) { $isEmergency = true; break; } }
        $isHigh = false;
        foreach ($high as $t) { if (str_contains($text, $t)) { $isHigh = true; break; } }

        $specialty = 'General Physician';
        $mode = 'TELEMEDICINE';

        if (str_contains($text, 'chest') || str_contains($text, 'heart') || str_contains($text, 'bp') || str_contains($text, 'palpitation')) {
            $specialty = 'Cardiology';
            $mode = 'IN_CLINIC';
        } elseif (str_contains($text, 'child') || str_contains($text, 'baby') || ($age !== null && $age <= 14)) {
            $specialty = 'Pediatrics';
            $mode = ($isHigh || $isEmergency) ? 'IN_CLINIC' : 'TELEMEDICINE';
        } elseif (str_contains($text, 'headache') || str_contains($text, 'migraine') || str_contains($text, 'numbness') || str_contains($text, 'nerve')) {
            $specialty = 'Neurology';
            $mode = 'IN_CLINIC';
        } elseif ($isHigh || $isEmergency) {
            $mode = 'IN_CLINIC';
        }

        $urgency = 'LOW';
        $redFlags = [];
        if ($isEmergency) {
            $urgency = 'EMERGENCY';
            $redFlags[] = 'Potential emergency symptom detected — seek immediate in-clinic care.';
        } elseif ($isHigh) {
            $urgency = 'HIGH';
            $redFlags[] = 'Elevated clinical severity — prioritize same-day in-clinic evaluation.';
        } elseif (str_contains($text, 'fever') || str_contains($text, 'cough') || str_contains($text, 'pain')) {
            $urgency = 'MODERATE';
        }

        $dur = $duration ? " for {$duration}" : '';
        return [
            'urgency' => $urgency,
            'recommendedSpecialty' => $specialty,
            'recommendedMode' => $mode,
            'summary' => trim($symptoms) . $dur,
            'redFlags' => $redFlags,
            'guidance' => [
                'Bring prior prescriptions or attach recent lab reports before consultation.',
                'Stay hydrated and monitor temperature/SpO2 if febrile or breathless.',
                'Confirm recorded drug allergies for the AI Allergy Guard check.',
            ],
            'engine' => 'rule-based',
        ];
    }

    public static function copilot(array $input): array
    {
        $allergies = $input['allergies'] ?? [];
        $hasPen = false;
        $hasNsaid = false;
        foreach ($allergies as $a) {
            $l = strtolower((string) $a);
            if (str_contains($l, 'penicillin')) $hasPen = true;
            if (str_contains($l, 'nsaid') || str_contains($l, 'ibuprofen')) $hasNsaid = true;
        }
        $sym = strtolower(($input['symptoms'] ?? '') . ' ' . ($input['diagnosis'] ?? ''));

        if (str_contains($sym, 'cough') || str_contains($sym, 'bronch') || str_contains($sym, 'wheez')) {
            $diagnosis = ($input['diagnosis'] ?? '') ?: 'Acute Bronchitis';
            $meds = [
                $hasPen
                    ? ['name' => 'Azithromycin 500mg', 'dosage' => '1-0-0', 'timing' => 'After food', 'days' => 5, 'unitPrice' => 120, 'aiNote' => 'Safe substitute for Penicillin allergy']
                    : ['name' => 'Amoxicillin 500mg', 'dosage' => '1-0-1', 'timing' => 'After food', 'days' => 5, 'unitPrice' => 110, 'aiNote' => 'First-line beta-lactam option'],
                ['name' => 'Benzonatate 100mg', 'dosage' => '1-1-1', 'timing' => 'As needed for cough', 'days' => 5, 'unitPrice' => 95, 'aiNote' => 'AI Safe'],
                ['name' => 'Fluticasone Nasal Spray', 'dosage' => '1-0-1', 'timing' => 'Morning & Night', 'days' => 14, 'unitPrice' => 185, 'aiNote' => 'AI Safe'],
            ];
            $equip = [['name' => 'Nebulizer Mask', 'qty' => 1, 'unitPrice' => 200]];
            $advice = 'Steam inhalation twice daily, warm fluids, avoid cold drinks and smoke.';
            $followUpDays = 7;
        } else {
            $diagnosis = ($input['diagnosis'] ?? '') ?: 'Acute Febrile Viral Illness';
            $meds = [
                ['name' => 'Paracetamol 500mg', 'dosage' => '1-0-1', 'timing' => 'After food', 'days' => 3, 'unitPrice' => 45, 'aiNote' => $hasNsaid ? 'Safe antipyretic (avoids NSAIDs)' : 'AI Safe'],
                ['name' => 'Cetirizine 10mg', 'dosage' => '0-0-1', 'timing' => 'After dinner', 'days' => 5, 'unitPrice' => 35, 'aiNote' => 'AI Safe'],
            ];
            $equip = [];
            $advice = 'Rest, hydrate well, and return if fever persists beyond 3 days.';
            $followUpDays = 5;
        }

        return [
            'patientSummary' => ($input['patientName'] ?? 'Patient') . ' (' . ($input['age'] ?? 30) . ' yrs)',
            'suggestedDiagnosis' => $diagnosis,
            'allergyAlerts' => self::checkAllergies($allergies, array_column($meds, 'name')),
            'draftMedicines' => $meds,
            'draftEquipment' => $equip,
            'advice' => $advice,
            'followUpDays' => $followUpDays,
            'engine' => 'rule-based',
        ];
    }

    public static function explainDosage(array $medicines): array
    {
        $out = [];
        foreach ($medicines as $med) {
            $code = strtoupper(trim((string) ($med['dosage'] ?? '')));
            $plain = $code;
            if (preg_match('/^(\d+)-(\d+)-(\d+)$/', $code, $m)) {
                $parts = [];
                if ((int) $m[1] > 0) $parts[] = "{$m[1]} in the morning";
                if ((int) $m[2] > 0) $parts[] = "{$m[2]} in the afternoon";
                if ((int) $m[3] > 0) $parts[] = "{$m[3]} at night";
                $plain = empty($parts) ? 'As directed by your doctor' : 'Take ' . implode(', ', $parts);
            } elseif ($code === 'OD') {
                $plain = 'Take 1 dose once daily';
            } elseif ($code === 'BD' || $code === 'BID') {
                $plain = 'Take 1 dose twice daily';
            } elseif ($code === 'TID') {
                $plain = 'Take 1 dose three times daily';
            }
            $days = (int) ($med['days'] ?? 5);
            $timing = (string) ($med['timing'] ?? 'After food');
            $out[] = [
                'name' => (string) ($med['name'] ?? ''),
                'dosage' => (string) ($med['dosage'] ?? ''),
                'plainSchedule' => $plain,
                'timing' => $timing,
                'days' => $days,
                'dailyTips' => ["Timing: {$timing}.", "Continue for {$days} day(s) unless advised otherwise."],
            ];
        }
        return $out;
    }
}
