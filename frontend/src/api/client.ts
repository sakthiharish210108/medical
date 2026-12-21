export type UserRole = "PATIENT" | "DOCTOR" | "RECEPTIONIST";

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  specialty?: string;
  qualification?: string;
  experienceYears?: number;
  room?: string;
  consultationFee?: number;
  availabilityStatus?: string;
  phone?: string;
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "DOCTOR":
      return "/doctor/dashboard";
    case "RECEPTIONIST":
      return "/reception/dashboard";
    case "PATIENT":
    default:
      return "/patient/dashboard";
  }
}

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    credentials: "include",
    cache: "no-store",
    ...init,
  });
}
