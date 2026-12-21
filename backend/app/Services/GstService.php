<?php

namespace App\Services;

class GstService
{
    public const GST_RATE = 5;

    public static function roundMoney(float $value): float
    {
        if (!is_finite($value) || $value < 0) {
            return 0.0;
        }
        return round($value, 2);
    }

    /**
     * Mandatory AuraCare AI GST Policy:
     * - Doctor Consultation Fee: 0% GST (Exempt)
     * - Prescribed Medicines: 5% GST
     * - Select Medical Equipment: 5% GST
     */
    public static function calculate(float $doctorFeeInput, array $medicines, array $equipment): array
    {
        $doctorFee = self::roundMoney($doctorFeeInput);

        $medSub = 0.0;
        foreach ($medicines as $m) {
            $unit = max(0, (float) ($m['unitPrice'] ?? 0));
            $qty = max(1, (int) ($m['qty'] ?? 1));
            $medSub += $unit * $qty;
        }
        $medSub = self::roundMoney($medSub);

        $eqSub = 0.0;
        foreach ($equipment as $e) {
            $unit = max(0, (float) ($e['unitPrice'] ?? 0));
            $qty = max(1, (int) ($e['qty'] ?? 1));
            $eqSub += $unit * $qty;
        }
        $eqSub = self::roundMoney($eqSub);

        $medGst = self::roundMoney($medSub * (self::GST_RATE / 100));
        $eqGst = self::roundMoney($eqSub * (self::GST_RATE / 100));
        $taxable = self::roundMoney($medSub + $eqSub);
        $gstAmount = self::roundMoney($medGst + $eqGst);
        $baseSubtotal = self::roundMoney($doctorFee + $taxable);
        $grandTotal = self::roundMoney($baseSubtotal + $gstAmount);

        return [
            'doctorFee' => $doctorFee,
            'doctorGstRate' => 0,
            'doctorGstAmount' => 0.0,
            'doctorTotal' => $doctorFee,
            'medicinesSubtotal' => $medSub,
            'medicinesGstAmount' => $medGst,
            'medicinesTotal' => self::roundMoney($medSub + $medGst),
            'equipmentSubtotal' => $eqSub,
            'equipmentGstAmount' => $eqGst,
            'equipmentTotal' => self::roundMoney($eqSub + $eqGst),
            'taxableAmount' => $taxable,
            'gstRate' => 5,
            'gstAmount' => $gstAmount,
            'baseSubtotal' => $baseSubtotal,
            'grandTotal' => $grandTotal,
        ];
    }
}
