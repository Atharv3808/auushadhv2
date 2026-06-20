export interface User {
  id: number;
  username: string;
  email: string;
  role: 'ADMIN' | 'DOCTOR';
  is_approved: boolean;
  approval_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  email_verified: boolean;
}

export interface Clinic {
  id: number;
  name: string;
  address: string;
  contact_number: string;
  logo?: string;
  registration_number?: string;
}

export interface DoctorProfile {
  id: number;
  user: User;
  clinic: Clinic;
  is_clinic_owner: boolean;
  phone: string;
  license_number: string;
  qualifications: string;
  mci_number: string;
  specialization: string;
  signature?: string;
  theme_preference: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Patient {
  id: number;
  clinic: number;
  doctor: number;
  name: string;
  date_of_birth: string;
  age: number;
  gender: 'M' | 'F' | 'O';
  phone: string;
  blood_group?: string;
  allergies: string[];
  chronic_conditions: string[];
  weight?: number;
  height?: number;
  emergency_contact?: string;
  insurance_id?: string;
  consent_status: boolean;
  consent_timestamp?: string;
  consent_version?: string;
  is_deleted: boolean;
  erasure_requested_at?: string;
  is_anonymized: boolean;
  created_at: string;
  updated_at: string;
}

export interface Medicine {
  id: number;
  name: string;
  price: string | null;
  is_discontinued: boolean;
  manufacturer_name: string;
  type: string;
  pack_size_label: string;
  short_composition1: string;
  short_composition2: string;
  created_at: string;
  updated_at: string;
}

export interface DrugInteraction {
  id: number;
  drug_a: number;
  drug_b: number;
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SAFE';
  mechanism?: string;
  recommendation?: string;
  created_at: string;
}

export interface InteractionAlert {
  type: 'DRUG_INTERACTION' | 'ALLERGY_MATCH' | 'CONTRAINDICATION' | 'DISCONTINUED_MEDICINE' | 'SCHEDULE_H_FLAG';
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SAFE';
  drug_a: string;
  drug_b: string | null;
  mechanism: string | null;
  recommendation: string | null;
}

export interface PrescriptionItem {
  id: number;
  prescription: number;
  medicine: Medicine;
  medicine_id: number;
  dosage: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface Prescription {
  id: number;
  doctor: number;
  patient: Patient;
  patient_id: number;
  prescription_number: string | null;
  snapshot: Record<string, any>;
  diagnosis?: string;
  notes?: string;
  is_draft: boolean;
  valid_until: string | null;
  idempotency_key?: string;
  ddi_alerts: InteractionAlert[];
  ddi_override_acknowledged: boolean;
  pdf_file?: string;
  items: PrescriptionItem[];
  created_at: string;
  updated_at: string;
}

export interface PrescriptionTemplateItem {
  id: number;
  template: number;
  medicine: Medicine;
  medicine_id: number;
  dosage: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface PrescriptionTemplate {
  id: number;
  name: string;
  doctor: number;
  usage_count: number;
  items: PrescriptionTemplateItem[];
  created_at: string;
  updated_at: string;
}
