// Client-side sample data for Doctor and Admin portals (kept isolated from Patient Portal backend).

export type DemoAppointmentStatus = 'Pending' | 'Confirmed' | 'In Consultation' | 'Completed' | 'Rescheduled'

export type DemoAppointmentRequest = {
  id: string
  patientName: string
  ageGender: string
  city: string
  requestedSlot: string
  mode: 'Video Consult' | 'In-Clinic'
  urgency: 'Priority' | 'Routine'
  reason: string
  vitalsPreview: string
  status: DemoAppointmentStatus
  sharedReportCount: number
  notes?: string
}

export type DemoSharedReport = {
  id: string
  patientName: string
  title: string
  category: 'Blood Panel' | '3D Symptom Triage' | 'Vitals & Adherence' | 'Imaging / Scan'
  sharedAt: string
  summary: string
  flaggedFindings: string[]
  metrics: Array<{ label: string; value: string; status: 'Normal' | 'Watch' | 'Elevated' }>
  reviewed: boolean
  doctorNote: string
}

export type DemoDoctorPatient = {
  id: string
  name: string
  ageGender: string
  location: string
  conditionFocus: string
  lastVisit: string
  bp: string
  heartRate: string
  hba1cOrSugar: string
  medicineAdherence: number
  risk: 'Low' | 'Moderate' | 'Follow-up Due'
  activeMedicines: string[]
}

export type DemoVerificationApplicant = {
  id: string
  name: string
  specialty: string
  city: string
  nmcRegNo: string
  experience: string
  hospital: string
  submittedDate: string
  documents: string[]
  status: 'Pending Review' | 'Verified' | 'Clarification Requested' | 'Rejected'
}

export type DemoRegisteredDoctor = {
  id: string
  name: string
  specialty: string
  city: string
  nmcRegNo: string
  consultsThisMonth: number
  rating: number
  whatsappConnected: boolean
  status: 'Active' | 'Paused'
}

export type DemoPlatformUser = {
  id: string
  name: string
  role: 'Patient' | 'Caregiver' | 'Elderly Mode Patient'
  city: string
  joinedDate: string
  consentGranted: boolean
  modulesUsed: number
  status: 'Active' | 'Flagged' | 'Suspended'
}

export type DemoHealthContentItem = {
  id: string
  title: string
  category: 'Govt Scheme' | 'Preventive Guide' | 'Regional Diet' | 'Medicine Safety'
  languages: number
  updatedAt: string
  author: string
  status: 'Published' | 'Draft'
  summary: string
}

export const DEMO_DOCTOR_PROFILE = {
  name: 'Dr. Ananya Deshmukh, MD',
  specialty: 'Internal Medicine & Cardio-Metabolic Care',
  regId: 'MH-MMC-48291',
  hospital: 'Sahyadri Polyclinic & Telehealth · Pune',
  email: 'doctor@healix.health',
}

export const DEMO_WEEKLY_CONSULTATIONS = [
  { day: 'Mon', inClinic: 11, video: 7 },
  { day: 'Tue', inClinic: 14, video: 9 },
  { day: 'Wed', inClinic: 9, video: 12 },
  { day: 'Thu', inClinic: 15, video: 8 },
  { day: 'Fri', inClinic: 13, video: 11 },
  { day: 'Sat', inClinic: 16, video: 6 },
]

export const DEMO_APPOINTMENT_REQUESTS: DemoAppointmentRequest[] = [
  {
    id: 'REQ-401',
    patientName: 'Raghavendra Kulkarni',
    ageGender: '58 · Male',
    city: 'Pune',
    requestedSlot: 'Today · 10:30 AM',
    mode: 'In-Clinic',
    urgency: 'Priority',
    reason: 'Left wrist joint pain & elevated fasting glucose (168 mg/dL)',
    vitalsPreview: 'BP 138/86 · HR 82 bpm · SpO2 98%',
    status: 'Pending',
    sharedReportCount: 2,
  },
  {
    id: 'REQ-402',
    patientName: 'Meenakshi Iyer',
    ageGender: '34 · Female',
    city: 'Bengaluru',
    requestedSlot: 'Today · 11:45 AM',
    mode: 'Video Consult',
    urgency: 'Routine',
    reason: 'Persistent fatigue, hair thinning & Vitamin D / TSH review',
    vitalsPreview: 'BP 114/74 · HR 76 bpm · SpO2 99%',
    status: 'Confirmed',
    sharedReportCount: 1,
  },
  {
    id: 'REQ-403',
    patientName: 'Harpreet Singh Gill',
    ageGender: '64 · Male',
    city: 'Chandigarh',
    requestedSlot: 'Today · 02:15 PM',
    mode: 'Video Consult',
    urgency: 'Priority',
    reason: 'Hypertension medication refill & morning dizziness check',
    vitalsPreview: 'BP 152/94 · HR 88 bpm · SpO2 97%',
    status: 'Pending',
    sharedReportCount: 3,
  },
  {
    id: 'REQ-404',
    patientName: 'Sonalben Patel',
    ageGender: '47 · Female',
    city: 'Ahmedabad',
    requestedSlot: 'Today · 04:00 PM',
    mode: 'In-Clinic',
    urgency: 'Routine',
    reason: 'Post-meal bloating & personalized millet diet clearance',
    vitalsPreview: 'BP 122/80 · HR 72 bpm · SpO2 99%',
    status: 'In Consultation',
    sharedReportCount: 1,
  },
  {
    id: 'REQ-405',
    patientName: 'Arjun Nair',
    ageGender: '29 · Male',
    city: 'Kochi',
    requestedSlot: 'Tomorrow · 09:30 AM',
    mode: 'Video Consult',
    urgency: 'Routine',
    reason: 'Right shoulder stiffness from desk posture (3D Symptom Report)',
    vitalsPreview: 'BP 118/76 · HR 68 bpm · SpO2 99%',
    status: 'Completed',
    sharedReportCount: 1,
    notes: 'Advised ergonomic breaks and gentle shoulder mobility protocol.',
  },
]

export const DEMO_SHARED_REPORTS: DemoSharedReport[] = [
  {
    id: 'REP-901',
    patientName: 'Raghavendra Kulkarni',
    title: 'Metabolic & Glycemic Panel (HbA1c + Lipids)',
    category: 'Blood Panel',
    sharedAt: 'Shared 35 mins ago · Consent Verified',
    summary: 'Fasting glucose slightly elevated compared to last month; HDL improved with daily walking.',
    flaggedFindings: ['Fasting Blood Sugar: 168 mg/dL (Elevated)', 'HbA1c: 7.3% (Watch)'],
    metrics: [
      { label: 'HbA1c', value: '7.3%', status: 'Watch' },
      { label: 'Fasting Glucose', value: '168 mg/dL', status: 'Elevated' },
      { label: 'LDL Cholesterol', value: '98 mg/dL', status: 'Normal' },
      { label: 'Creatinine', value: '0.94 mg/dL', status: 'Normal' },
    ],
    reviewed: false,
    doctorNote: '',
  },
  {
    id: 'REP-902',
    patientName: 'Harpreet Singh Gill',
    title: '7-Day Home BP, Pulse & Medicine Adherence Export',
    category: 'Vitals & Adherence',
    sharedAt: 'Shared 2 hours ago · Consent Verified',
    summary: 'Morning systolic BP trending 148–154 mmHg; 2 evening doses skipped due to stock depletion.',
    flaggedFindings: ['Avg Systolic BP: 150 mmHg (Elevated)', 'Evening Telmisartan stock finished'],
    metrics: [
      { label: '7-Day Avg BP', value: '150/92 mmHg', status: 'Elevated' },
      { label: 'Resting Pulse', value: '86 bpm', status: 'Normal' },
      { label: 'Dose Adherence', value: '79%', status: 'Watch' },
      { label: 'SpO2', value: '97%', status: 'Normal' },
    ],
    reviewed: false,
    doctorNote: '',
  },
  {
    id: 'REP-903',
    patientName: 'Meenakshi Iyer',
    title: 'Thyroid & Micronutrient Profile (TSH, Vit D, B12)',
    category: 'Blood Panel',
    sharedAt: 'Shared yesterday · Consent Verified',
    summary: 'Low Vitamin D3; mild subclinical TSH elevation noted alongside scalp shedding report.',
    flaggedFindings: ['Vitamin D (25-OH): 14 ng/mL (Low)', 'TSH: 5.4 mIU/L (Watch)'],
    metrics: [
      { label: 'TSH', value: '5.4 mIU/L', status: 'Watch' },
      { label: 'Vitamin D', value: '14 ng/mL', status: 'Elevated' },
      { label: 'Vitamin B12', value: '390 pg/mL', status: 'Normal' },
      { label: 'Hemoglobin', value: '12.4 g/dL', status: 'Normal' },
    ],
    reviewed: true,
    doctorNote: 'Reviewed. Plan D3 supplementation + repeat TSH in 8 weeks.',
  },
  {
    id: 'REP-904',
    patientName: 'Arjun Nair',
    title: 'HEALIX 3D Pinpoint Symptom Summary · Right Shoulder',
    category: '3D Symptom Triage',
    sharedAt: 'Shared yesterday · Consent Verified',
    summary: 'Patient localized stiffness at Right Shoulder & Upper Back after 9+ hrs/day laptop posture.',
    flaggedFindings: ['Pinpoint Region: Right Shoulder', 'Pain Type: Dull ache (Mild)'],
    metrics: [
      { label: 'Severity', value: 'Mild (3/10)', status: 'Normal' },
      { label: 'Duration', value: '4–7 days', status: 'Watch' },
      { label: 'Red Flags', value: 'None detected', status: 'Normal' },
    ],
    reviewed: true,
    doctorNote: 'Postural strain only; cleared for gentle mobility routines.',
  },
]

export const DEMO_DOCTOR_PATIENTS: DemoDoctorPatient[] = [
  {
    id: 'PAT-01',
    name: 'Raghavendra Kulkarni',
    ageGender: '58 · M',
    location: 'Kothrud, Pune',
    conditionFocus: 'Type 2 Diabetes · Wrist Strain',
    lastVisit: '14 days ago',
    bp: '138/86',
    heartRate: '82 bpm',
    hba1cOrSugar: 'HbA1c 7.3%',
    medicineAdherence: 91,
    risk: 'Follow-up Due',
    activeMedicines: ['Metformin 500mg (After meals)', 'Vitamin B12 Daily'],
  },
  {
    id: 'PAT-02',
    name: 'Harpreet Singh Gill',
    ageGender: '64 · M',
    location: 'Sector 17, Chandigarh',
    conditionFocus: 'Essential Hypertension',
    lastVisit: '28 days ago',
    bp: '152/94',
    heartRate: '88 bpm',
    hba1cOrSugar: 'FBS 104 mg/dL',
    medicineAdherence: 79,
    risk: 'Moderate',
    activeMedicines: ['Telmisartan 40mg (Morning)', 'Amlodipine 5mg'],
  },
  {
    id: 'PAT-03',
    name: 'Meenakshi Iyer',
    ageGender: '34 · F',
    location: 'Indiranagar, Bengaluru',
    conditionFocus: 'Subclinical Hypothyroid · Vit D',
    lastVisit: '5 days ago',
    bp: '114/74',
    heartRate: '76 bpm',
    hba1cOrSugar: 'FBS 91 mg/dL',
    medicineAdherence: 96,
    risk: 'Low',
    activeMedicines: ['Cholecalciferol 60k Weekly'],
  },
  {
    id: 'PAT-04',
    name: 'Sonalben Patel',
    ageGender: '47 · F',
    location: 'Navrangpura, Ahmedabad',
    conditionFocus: 'GERD & Acidity Management',
    lastVisit: 'Today',
    bp: '122/80',
    heartRate: '72 bpm',
    hba1cOrSugar: 'FBS 96 mg/dL',
    medicineAdherence: 88,
    risk: 'Low',
    activeMedicines: ['Pantoprazole 40mg (Before breakfast)'],
  },
]

export const DEMO_ADMIN_MONTHLY_ANALYTICS = [
  { month: 'Jul', patients: 6400, consults: 1120 },
  { month: 'Aug', patients: 8100, consults: 1490 },
  { month: 'Sep', patients: 9750, consults: 1840 },
  { month: 'Oct', patients: 11600, consults: 2310 },
  { month: 'Nov', patients: 13200, consults: 2790 },
  { month: 'Dec', patients: 14820, consults: 3240 },
]

export const DEMO_MODULE_ADOPTION = [
  { module: 'Medicine & Stock Alerts', users: 11420 },
  { module: 'AI Diet & Grocery List', users: 9860 },
  { module: '3D Symptom Map', users: 9120 },
  { module: 'AI Health Assistant', users: 8450 },
  { module: 'Nearby & Emergency SOS', users: 6780 },
]

export const DEMO_DOCTOR_VERIFICATIONS: DemoVerificationApplicant[] = [
  {
    id: 'VER-201',
    name: 'Dr. Vikramaditya Rao',
    specialty: 'Orthopedics & Joint Care',
    city: 'Hyderabad',
    nmcRegNo: 'TSMC-77124',
    experience: '11 years',
    hospital: 'Jubilee Bone & Spine Clinic',
    submittedDate: '2 hours ago',
    documents: ['NMC Registration.pdf', 'MS Ortho Degree.pdf', 'Clinic Reg.pdf'],
    status: 'Pending Review',
  },
  {
    id: 'VER-202',
    name: 'Dr. Meera Krishnan',
    specialty: 'Dermatology & Trichology',
    city: 'Chennai',
    nmcRegNo: 'TNMC-61098',
    experience: '8 years',
    hospital: 'Adyar Skin & Wellness Centre',
    submittedDate: 'Yesterday',
    documents: ['TNMC License.pdf', 'MD Dermatology.pdf'],
    status: 'Pending Review',
  },
  {
    id: 'VER-203',
    name: 'Dr. Farhan Siddiqui',
    specialty: 'Pediatrics & Immunization',
    city: 'Lucknow',
    nmcRegNo: 'UPMC-54902',
    experience: '14 years',
    hospital: 'Gomti Child Care Hospital',
    submittedDate: '2 days ago',
    documents: ['UPMC Certificate.pdf', 'IAP Membership.pdf'],
    status: 'Pending Review',
  },
  {
    id: 'VER-204',
    name: 'Dr. Kavita Joshi',
    specialty: 'Cardiology',
    city: 'Nashik',
    nmcRegNo: 'MMC-40819',
    experience: '16 years',
    hospital: 'Godavari Heart Institute',
    submittedDate: '4 days ago',
    documents: ['MMC License.pdf', 'DM Cardiology.pdf'],
    status: 'Verified',
  },
]

export const DEMO_REGISTERED_DOCTORS: DemoRegisteredDoctor[] = [
  { id: 'DOC-01', name: 'Dr. Ananya Deshmukh', specialty: 'Internal Medicine', city: 'Pune', nmcRegNo: 'MH-MMC-48291', consultsThisMonth: 142, rating: 4.9, whatsappConnected: true, status: 'Active' },
  { id: 'DOC-02', name: 'Dr. Kavita Joshi', specialty: 'Cardiology', city: 'Nashik', nmcRegNo: 'MMC-40819', consultsThisMonth: 96, rating: 4.8, whatsappConnected: true, status: 'Active' },
  { id: 'DOC-03', name: 'Dr. Siddharth Verma', specialty: 'Gastroenterology', city: 'Jaipur', nmcRegNo: 'RMC-33108', consultsThisMonth: 74, rating: 4.7, whatsappConnected: true, status: 'Active' },
  { id: 'DOC-04', name: 'Dr. Priya Nair', specialty: 'Gynecology', city: 'Kochi', nmcRegNo: 'TCMC-51204', consultsThisMonth: 58, rating: 4.9, whatsappConnected: false, status: 'Paused' },
]

export const DEMO_ADMIN_USERS: DemoPlatformUser[] = [
  { id: 'USR-881', name: 'Raghavendra Kulkarni', role: 'Patient', city: 'Pune', joinedDate: '2026-08-12', consentGranted: true, modulesUsed: 6, status: 'Active' },
  { id: 'USR-882', name: 'Rekha Sharma', role: 'Caregiver', city: 'Nashik', joinedDate: '2026-09-04', consentGranted: true, modulesUsed: 5, status: 'Active' },
  { id: 'USR-883', name: 'Dattatray Pawar', role: 'Elderly Mode Patient', city: 'Satara', joinedDate: '2026-10-19', consentGranted: true, modulesUsed: 4, status: 'Active' },
  { id: 'USR-884', name: 'Bulk Sign-Up Account', role: 'Patient', city: 'Delhi', joinedDate: '2026-12-01', consentGranted: false, modulesUsed: 1, status: 'Flagged' },
]

export const DEMO_HEALTH_CONTENT: DemoHealthContentItem[] = [
  {
    id: 'CNT-101',
    title: 'Ayushman Bharat PM-JAY Eligibility & Hospital Claim Checklist',
    category: 'Govt Scheme',
    languages: 23,
    updatedAt: 'Dec 2026',
    author: 'HEALIX Policy Desk',
    status: 'Published',
    summary: 'Step-by-step guide covering SECC verification, ABHA card linkage, and cashless hospital admission.',
  },
  {
    id: 'CNT-102',
    title: 'Indian Millet & Low-GI Diabetic Thali Guidelines',
    category: 'Regional Diet',
    languages: 18,
    updatedAt: 'Dec 2026',
    author: 'Clinical Nutrition Team',
    status: 'Published',
    summary: 'Portion ratios for ragi, jowar, dal, and fibrous greens calibrated for glycemic balance.',
  },
  {
    id: 'CNT-103',
    title: 'Drug Duplication & Cold-Tablet Paracetamol Safety Alert',
    category: 'Medicine Safety',
    languages: 23,
    updatedAt: 'Nov 2026',
    author: 'Pharmacovigilance Review',
    status: 'Published',
    summary: 'Helps patients spot overlapping acetaminophen/NSAID ingredients across OTC strips.',
  },
  {
    id: 'CNT-104',
    title: 'Senior Dialysis & Vaccination Weekly Preparation Guide',
    category: 'Preventive Guide',
    languages: 12,
    updatedAt: 'Dec 2026',
    author: 'Geriatric Care Advisory',
    status: 'Draft',
    summary: 'Pre-visit hydration, fluid restriction notes, and caregiver emergency contact checklist.',
  },
]
