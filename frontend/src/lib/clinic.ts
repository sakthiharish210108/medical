export const ALLOWED_DEMO_PHONES = [
  "6382724913",
  "7904081930",
  "9442705665",
  "9489858455",
] as const;

export const CLINIC_NAME = "AuraCare AI Clinic & Telemedicine";
export const CLINIC_EMAIL = "care@auracare.ai";
export const CLINIC_RECEPTION_PHONE = "6382724913";
export const CLINIC_WHATSAPP_NUMBER = "6382724913";
export const CLINIC_SUPPORT_PHONE = "9489858455";
export const CLINIC_ADDRESS = "City Center Hub, Anna Salai, Chennai, Tamil Nadu";
export const CLINIC_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Anna+Salai+Chennai+Tamil+Nadu";

export function getInitials(fullName: string): string {
  const cleaned = (fullName || "").replace(/^(Dr|Mr|Mrs|Ms)\.\s*/i, "").trim();
  if (!cleaned) return "AC";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = (phone || CLINIC_WHATSAPP_NUMBER).replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function isVideoCallJoinable(dateStr: string, timeSlot: string): {
  joinable: boolean;
  minutesUntil: number;
} {
  try {
    const match = timeSlot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return { joinable: true, minutesUntil: 0 };
    let hours = Number(match[1]);
    const mins = Number(match[2]);
    const mer = match[3].toUpperCase();
    if (mer === "PM" && hours !== 12) hours += 12;
    if (mer === "AM" && hours === 12) hours = 0;

    const [y, m, d] = dateStr.split("-").map(Number);
    const slotDate = new Date(y, m - 1, d, hours, mins, 0, 0);
    const diffMin = Math.ceil((slotDate.getTime() - Date.now()) / 60000);
    return { joinable: diffMin <= 10, minutesUntil: diffMin };
  } catch {
    return { joinable: true, minutesUntil: 0 };
  }
}
