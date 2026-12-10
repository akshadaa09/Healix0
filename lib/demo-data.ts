import type { TKey } from './i18n'

export type PictogramName =
  | 'heart'
  | 'brain'
  | 'lungs'
  | 'hydration'
  | 'nutrition'
  | 'medicine'
  | 'activity'
  | 'doctor'
  | 'scheme'
  | 'location'
  | 'assistant'

export const MODULES: {
  id: string
  href: string
  label: TKey
  desc: TKey
  icon: PictogramName
}[] = [
  { id: 'symptoms', href: '/symptoms', label: 'nav.symptoms', desc: 'mod.symptoms.desc', icon: 'heart' },
  { id: 'assistant', href: '/assistant', label: 'nav.assistant', desc: 'mod.assistant.desc', icon: 'assistant' },
  { id: 'diet', href: '/diet', label: 'nav.diet', desc: 'mod.diet.desc', icon: 'nutrition' },
  { id: 'wellness', href: '/wellness', label: 'nav.wellness', desc: 'mod.wellness.desc', icon: 'activity' },
  { id: 'medicines', href: '/medicines', label: 'nav.medicines', desc: 'mod.medicines.desc', icon: 'medicine' },
  { id: 'doctors', href: '/doctors', label: 'nav.doctors', desc: 'mod.doctors.desc', icon: 'doctor' },
  { id: 'schemes', href: '/schemes', label: 'nav.schemes', desc: 'mod.schemes.desc', icon: 'scheme' },
  { id: 'nearby', href: '/nearby', label: 'nav.nearby', desc: 'mod.nearby.desc', icon: 'location' },
]

/** Clickable health pictograms → the section that handles that area of health. */
export const HEALTH_PICTOGRAMS: { icon: PictogramName; label: string; href: string }[] = [
  { icon: 'heart', label: 'Heart health', href: '/doctors?specialty=Cardiology' },
  { icon: 'brain', label: 'Brain & sleep', href: '/diet?tab=sleep' },
  { icon: 'lungs', label: 'Lungs & breathing', href: '/doctors?specialty=Pulmonology' },
  { icon: 'hydration', label: 'Hydration', href: '/diet?tab=hydration' },
  { icon: 'nutrition', label: 'Nutrition', href: '/diet?tab=meals' },
  { icon: 'medicine', label: 'Medicines', href: '/medicines' },
  { icon: 'activity', label: 'Physical activity', href: '/diet?tab=activity' },
]

export const DEMO_USERS = [
  { name: 'Ananya Sharma', email: 'ananya@demo.healix', password: 'healix123', note: 'Fully onboarded with history' },
  { name: 'Rohan Mehta', email: 'rohan@demo.healix', password: 'healix123', note: 'New user — sees onboarding' },
]

export type Doctor = {
  id: string
  name: string
  specialty: string
  experience: number
  rating: number
  languages: string[]
  fee: number
  hospital: string
  city: string
  image: string
  whatsapp?: string
  bio: string
  slots: string[]
}

export const SPECIALTIES = [
  'General Medicine',
  'Cardiology',
  'Neurology',
  'Nutrition',
  'Pulmonology',
  'Endocrinology',
  'Dermatology',
]

export const DOCTORS: Doctor[] = [
  {
    id: 'd1',
    name: 'Dr. Meera Iyer',
    specialty: 'Cardiology',
    experience: 16,
    rating: 4.9,
    languages: ['English', 'Hindi', 'Tamil'],
    fee: 900,
    hospital: 'Sahyadri Heart Institute',
    city: 'Pune',
    image: '/images/doctor-1.png',
    whatsapp: '919800000001',
    bio: 'Preventive cardiologist focused on blood pressure, cholesterol and lifestyle-led heart care.',
    slots: ['09:30', '11:00', '14:30', '17:00'],
  },
  {
    id: 'd2',
    name: 'Dr. Arvind Rao',
    specialty: 'General Medicine',
    experience: 24,
    rating: 4.8,
    languages: ['English', 'Hindi', 'Marathi'],
    fee: 500,
    hospital: 'Lifeline Family Clinic',
    city: 'Pune',
    image: '/images/doctor-2.png',
    whatsapp: '919800000002',
    bio: 'Family physician for everyday illnesses, chronic care follow-ups and annual health checks.',
    slots: ['08:30', '10:00', '12:30', '18:30'],
  },
  {
    id: 'd3',
    name: 'Dr. Kavya Nair',
    specialty: 'Nutrition',
    experience: 9,
    rating: 4.9,
    languages: ['English', 'Hindi', 'Malayalam'],
    fee: 700,
    hospital: 'Nourish Wellness Studio',
    city: 'Bengaluru',
    image: '/images/doctor-3.png',
    bio: 'Clinical nutritionist building sustainable Indian meal plans for diabetes and PCOS.',
    slots: ['10:30', '13:00', '16:00'],
  },
  {
    id: 'd4',
    name: 'Dr. Sameer Khan',
    specialty: 'Neurology',
    experience: 12,
    rating: 4.7,
    languages: ['English', 'Hindi', 'Urdu'],
    fee: 1100,
    hospital: 'Manipal Neuro Centre',
    city: 'Bengaluru',
    image: '/images/doctor-4.png',
    whatsapp: '919800000004',
    bio: 'Neurologist specialising in migraine, sleep disorders and nerve health.',
    slots: ['11:30', '15:00', '17:30'],
  },
  {
    id: 'd5',
    name: 'Dr. Priya Desai',
    specialty: 'Pulmonology',
    experience: 14,
    rating: 4.8,
    languages: ['English', 'Hindi', 'Gujarati'],
    fee: 850,
    hospital: 'BreatheWell Chest Clinic',
    city: 'Ahmedabad',
    image: '/images/doctor-1.png',
    bio: 'Chest physician for asthma, allergies and post-viral breathing recovery.',
    slots: ['09:00', '12:00', '16:30'],
  },
  {
    id: 'd6',
    name: 'Dr. Vikram Joshi',
    specialty: 'Endocrinology',
    experience: 18,
    rating: 4.6,
    languages: ['English', 'Hindi'],
    fee: 1000,
    hospital: 'Apollo Diabetes Centre',
    city: 'Delhi',
    image: '/images/doctor-2.png',
    whatsapp: '919800000006',
    bio: 'Diabetes and thyroid specialist with a patient-education first approach.',
    slots: ['10:00', '14:00', '18:00'],
  },
]

export type Scheme = {
  id: string
  name: string
  short: string
  category: 'Insurance' | 'Medicines' | 'Maternal' | 'Digital' | 'Financial aid'
  benefit: string
  eligibility: string[]
  documents: string[]
  steps: string[]
  url: string
  tags: { lowIncome?: boolean; pregnant?: boolean; senior?: boolean; anyone?: boolean; govEmployee?: boolean }
}

export const SCHEMES: Scheme[] = [
  {
    id: 'pmjay',
    name: 'Ayushman Bharat PM-JAY',
    short: 'Health cover of up to ₹5 lakh per family per year for hospitalisation.',
    category: 'Insurance',
    benefit: 'Cashless secondary & tertiary care at empanelled hospitals, up to ₹5 lakh/family/year.',
    eligibility: [
      'Families listed in SECC 2011 deprivation criteria',
      'Senior citizens aged 70+ (Ayushman Vay Vandana)',
      'Certain occupational categories in urban areas',
    ],
    documents: ['Aadhaar card', 'Ration card', 'Mobile number linked to Aadhaar'],
    steps: [
      'Check eligibility on the official portal using your mobile number',
      'Visit a Common Service Centre or empanelled hospital',
      'Complete e-KYC and collect your Ayushman card',
    ],
    url: 'https://pmjay.gov.in',
    tags: { lowIncome: true, senior: true },
  },
  {
    id: 'jan-aushadhi',
    name: 'PM Bhartiya Janaushadhi Pariyojana',
    short: 'Quality generic medicines at 50–90% lower prices.',
    category: 'Medicines',
    benefit: 'Affordable generic medicines and surgical items through Jan Aushadhi Kendras.',
    eligibility: ['Open to everyone — no eligibility criteria'],
    documents: ['Doctor’s prescription (for prescription medicines)'],
    steps: ['Find your nearest Jan Aushadhi Kendra', 'Show your prescription', 'Purchase generic equivalents'],
    url: 'https://janaushadhi.gov.in',
    tags: { anyone: true },
  },
  {
    id: 'abha',
    name: 'ABHA — Ayushman Bharat Health Account',
    short: 'A free digital health ID to store and share your records.',
    category: 'Digital',
    benefit: 'A 14-digit health ID that links your health records across hospitals and labs.',
    eligibility: ['Any resident of India'],
    documents: ['Aadhaar or driving licence', 'Mobile number'],
    steps: ['Visit the ABHA portal', 'Verify with Aadhaar or driving licence OTP', 'Create your ABHA address'],
    url: 'https://abha.abdm.gov.in',
    tags: { anyone: true },
  },
  {
    id: 'jsy',
    name: 'Janani Suraksha Yojana',
    short: 'Cash assistance for institutional delivery.',
    category: 'Maternal',
    benefit: 'Cash support to pregnant women for delivering in government or accredited facilities.',
    eligibility: ['Pregnant women from BPL households', 'All pregnant women in low-performing states'],
    documents: ['MCP / JSY card', 'Aadhaar card', 'BPL certificate (where applicable)', 'Bank account details'],
    steps: ['Register pregnancy with your ASHA worker or nearest PHC', 'Deliver at a government facility', 'Assistance is credited to your bank account'],
    url: 'https://nhm.gov.in',
    tags: { pregnant: true, lowIncome: true },
  },
  {
    id: 'pmsma',
    name: 'PM Surakshit Matritva Abhiyan',
    short: 'Free antenatal check-ups on the 9th of every month.',
    category: 'Maternal',
    benefit: 'Free, specialist-led antenatal care in the 2nd and 3rd trimester at government facilities.',
    eligibility: ['All pregnant women in the 2nd or 3rd trimester'],
    documents: ['MCP card', 'Any photo ID'],
    steps: ['Visit a government health facility on the 9th of the month', 'Receive the free antenatal check-up'],
    url: 'https://pmsma.mohfw.gov.in',
    tags: { pregnant: true },
  },
  {
    id: 'cghs',
    name: 'Central Government Health Scheme',
    short: 'Comprehensive care for central government employees & pensioners.',
    category: 'Insurance',
    benefit: 'OPD, specialist consultations, medicines and hospitalisation for CGHS beneficiaries.',
    eligibility: ['Central government employees and pensioners', 'Their dependent family members'],
    documents: ['Employee ID / PPO', 'Dependency proof', 'Passport photographs'],
    steps: ['Apply through your department / CGHS portal', 'Collect your CGHS card', 'Visit any CGHS wellness centre'],
    url: 'https://cghs.gov.in',
    tags: { govEmployee: true },
  },
  {
    id: 'ran',
    name: 'Rashtriya Arogya Nidhi',
    short: 'One-time financial aid for life-threatening illnesses.',
    category: 'Financial aid',
    benefit: 'Financial assistance for treatment of serious illness at government super-speciality hospitals.',
    eligibility: ['Patients living below the poverty line', 'Treatment at listed government hospitals'],
    documents: ['Income / BPL certificate', 'Treatment cost estimate from hospital', 'Aadhaar card'],
    steps: ['Get the cost estimate from the treating hospital', 'Submit the application with documents', 'Funds are released to the hospital'],
    url: 'https://main.mohfw.gov.in',
    tags: { lowIncome: true },
  },
]

export type PlaceType = 'Hospital' | 'Clinic' | 'Pharmacy' | 'Lab' | 'Emergency'

export type Place = {
  id: string
  name: string
  type: PlaceType
  distance: number
  open: string
  phone: string
  address: string
  x: number
  y: number
  rating: number
}

export const PLACES: Place[] = [
  { id: 'p1', name: 'Sahyadri Super Speciality Hospital', type: 'Hospital', distance: 1.2, open: 'Open 24 hours', phone: '02067212121', address: 'Karve Road, Erandwane', x: 28, y: 34, rating: 4.6 },
  { id: 'p2', name: 'Lifeline Family Clinic', type: 'Clinic', distance: 0.6, open: 'Open · closes 9 PM', phone: '02025431234', address: 'Lane 5, Koregaon Park', x: 52, y: 48, rating: 4.8 },
  { id: 'p3', name: 'Jan Aushadhi Kendra', type: 'Pharmacy', distance: 0.4, open: 'Open · closes 10 PM', phone: '02024450000', address: 'MG Road, Camp', x: 60, y: 30, rating: 4.4 },
  { id: 'p4', name: 'Apollo Pharmacy', type: 'Pharmacy', distance: 0.9, open: 'Open 24 hours', phone: '18605000101', address: 'FC Road, Shivajinagar', x: 40, y: 62, rating: 4.3 },
  { id: 'p5', name: 'Metropolis Diagnostic Lab', type: 'Lab', distance: 1.8, open: 'Open · closes 8 PM', phone: '02066220000', address: 'Baner Road, Aundh', x: 72, y: 56, rating: 4.5 },
  { id: 'p6', name: 'Thyrocare Collection Centre', type: 'Lab', distance: 2.3, open: 'Opens 7 AM', phone: '02267556000', address: 'Senapati Bapat Road', x: 18, y: 68, rating: 4.2 },
  { id: 'p7', name: 'Ruby Hall Emergency', type: 'Emergency', distance: 2.1, open: 'Open 24 hours', phone: '02066455100', address: 'Sassoon Road', x: 66, y: 74, rating: 4.7 },
  { id: 'p8', name: 'Wellness Physio & Clinic', type: 'Clinic', distance: 1.5, open: 'Open · closes 7 PM', phone: '02025530000', address: 'Prabhat Road', x: 82, y: 26, rating: 4.6 },
]

export type MealSlot = 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner'

export const FOOD_CATEGORIES = [
  { id: 'grains', label: 'Whole grains', example: 'Millets, brown rice, oats' },
  { id: 'protein', label: 'Proteins', example: 'Dal, paneer, eggs, sprouts' },
  { id: 'greens', label: 'Greens', example: 'Spinach, methi, beans' },
  { id: 'fruits', label: 'Fruits', example: 'Guava, papaya, seasonal' },
  { id: 'dairy', label: 'Dairy', example: 'Curd, buttermilk' },
  { id: 'fats', label: 'Good fats', example: 'Nuts, seeds, ghee' },
]

export const SUGGESTED_QUESTIONS = [
  'How can I sleep better naturally?',
  'What does a high HbA1c mean?',
  'Is it safe to take paracetamol with my BP medicine?',
  'What are early signs of dehydration?',
  'Suggest a heart-healthy Indian breakfast',
]

export const EMERGENCY_NUMBERS = [
  { label: 'National emergency', number: '112' },
  { label: 'Ambulance', number: '108' },
  { label: 'Tele-MANAS mental health', number: '14416' },
]
