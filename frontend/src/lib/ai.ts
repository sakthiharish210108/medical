export interface AllergyAlert {
  medicine: string;
  matchedAllergy: string;
  severity: "CRITICAL" | "CAUTION";
  reason: string;
  safeAlternatives: string[];
}

const ALLERGY_CLASSES = [
  {
    allergyKey: "penicillin",
    label: "Penicillin",
    keywords: ["penicillin", "amoxicillin", "amoxycillin", "ampicillin", "augmentin", "co-amoxiclav", "piperacillin"],
    severity: "CRITICAL" as const,
    reason: "Beta-lactam penicillin antibiotic — risk of severe anaphylaxis or rash.",
    alternatives: ["Azithromycin 500mg", "Clarithromycin 500mg", "Doxycycline 100mg"],
  },
  {
    allergyKey: "nsaid",
    label: "NSAIDs",
    keywords: ["nsaid", "ibuprofen", "aspirin", "diclofenac", "naproxen", "ketorolac", "aceclofenac", "combiflam"],
    severity: "CRITICAL" as const,
    reason: "NSAID — risk of bronchospasm, rash, or GI bleeding.",
    alternatives: ["Paracetamol 500mg", "Acetaminophen 650mg"],
  },
  {
    allergyKey: "aspirin",
    label: "Aspirin / Salicylate",
    keywords: ["aspirin", "ecosprin", "disprin", "salicylate"],
    severity: "CRITICAL" as const,
    reason: "Matches recorded aspirin/salicylate allergy.",
    alternatives: ["Paracetamol 500mg"],
  },
  {
    allergyKey: "sulfa",
    label: "Sulfa / Sulfonamides",
    keywords: ["sulfa", "sulfamethoxazole", "cotrimoxazole", "bactrim", "septran"],
    severity: "CRITICAL" as const,
    reason: "Sulfonamide cross-reactivity risk.",
    alternatives: ["Nitrofurantoin 100mg", "Azithromycin 500mg"],
  },
];

export function checkAllergyConflicts(
  patientAllergies: string[],
  medicineNames: string[]
): AllergyAlert[] {
  const normalized = patientAllergies
    .map((a) => a.trim().toLowerCase())
    .filter((a) => a && a !== "none" && a !== "nil");
  if (normalized.length === 0) return [];

  const alerts: AllergyAlert[] = [];
  const seen = new Set<string>();
  for (const raw of medicineNames) {
    const med = raw.trim();
    if (!med) continue;
    const medLower = med.toLowerCase();
    for (const rule of ALLERGY_CLASSES) {
      if (!normalized.some((a) => a.includes(rule.allergyKey))) continue;
      if (rule.keywords.some((kw) => medLower.includes(kw))) {
        const key = `${medLower}:${rule.allergyKey}`;
        if (!seen.has(key)) {
          seen.add(key);
          alerts.push({
            medicine: med,
            matchedAllergy: rule.label,
            severity: rule.severity,
            reason: rule.reason,
            safeAlternatives: rule.alternatives,
          });
        }
      }
    }
  }
  return alerts;
}
