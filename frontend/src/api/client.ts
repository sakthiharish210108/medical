export type UserRole = "PATIENT" | "DOCTOR" | "RECEPTIONIST" | "NURSE";

export interface NurseProfileInfo {
  id: string;
  nurseCode: string;
  name: string;
  phone: string;
  qualification: string;
  specialization: string;
  assignedRoom: string;
  defaultShift: string;
  status: string;
}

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
  nurseProfile?: NurseProfileInfo | null;
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case "DOCTOR":
      return "/doctor/dashboard";
    case "RECEPTIONIST":
      return "/reception/dashboard";
    case "NURSE":
      return "/nurse/dashboard";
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
