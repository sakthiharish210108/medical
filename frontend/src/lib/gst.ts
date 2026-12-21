export const GST_RATE = 5;

export interface MedicineBillInput {
  name: string;
  dosage: string;
  timing: string;
  days: number;
  unitPrice: number;
  qty?: number;
}

export interface EquipmentBillInput {
  name: string;
  qty: number;
  unitPrice: number;
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateGstBilling(
  doctorFeeInput: number,
  medicines: MedicineBillInput[],
  equipment: EquipmentBillInput[]
) {
  const doctorFee = roundMoney(Number(doctorFeeInput) || 0);
  const medicinesSubtotal = roundMoney(
    medicines.reduce(
      (sum, item) =>
        sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.qty) || 1),
      0
    )
  );
  const equipmentSubtotal = roundMoney(
    equipment.reduce(
      (sum, item) =>
        sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.qty) || 1),
      0
    )
  );
  const medicinesGstAmount = roundMoney(medicinesSubtotal * (GST_RATE / 100));
  const equipmentGstAmount = roundMoney(equipmentSubtotal * (GST_RATE / 100));
  const taxableAmount = roundMoney(medicinesSubtotal + equipmentSubtotal);
  const gstAmount = roundMoney(medicinesGstAmount + equipmentGstAmount);
  const baseSubtotal = roundMoney(doctorFee + taxableAmount);
  const grandTotal = roundMoney(baseSubtotal + gstAmount);

  return {
    doctorFee,
    doctorGstRate: 0 as const,
    doctorGstAmount: 0 as const,
    doctorTotal: doctorFee,
    medicinesSubtotal,
    medicinesGstAmount,
    medicinesTotal: roundMoney(medicinesSubtotal + medicinesGstAmount),
    equipmentSubtotal,
    equipmentGstAmount,
    equipmentTotal: roundMoney(equipmentSubtotal + equipmentGstAmount),
    taxableAmount,
    gstRate: 5 as const,
    gstAmount,
    baseSubtotal,
    grandTotal,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(amount));
}
