export const DEGREES = [
  "S-1 TEKNIK INFORMATIKA",
  "S-1 INFORMATIKA",
  "S-1 SAINS DATA",
  "S-1 STATISTIKA",
] as const;
export type Degree = (typeof DEGREES)[number];
export const FORMATION_TYPES = ["UMUM"] as const;

export interface Requirement {
  id: string;
  text: string;
  mandatory: boolean | null;
  condition: string | null;
  formationType: string | null;
  origin?: "portal";
}

export interface FormationSummary {
  id: string;
  eventId: string;
  event: string;
  year: number | null;
  agency: string;
  title: string;
  location: string;
  type: string;
  quota: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  degrees: Degree[];
}

export interface FormationDetail extends FormationSummary {
  education: string;
  description: string | null;
  ageMin: number | null;
  ageMax: number | null;
  requirements: Requirement[];
}

export interface SourceMeta {
  fetchedAt: string;
  stale: boolean;
  source: string;
  recheckAfter: string;
}

export interface FormationsResponse {
  data: FormationSummary[];
  meta: SourceMeta;
}

export interface DetailResponse {
  data: FormationDetail;
  meta: SourceMeta;
}
