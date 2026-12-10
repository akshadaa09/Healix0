export type BodyRegionId =
  | 'hair_scalp'
  | 'head'
  | 'neck_throat'
  | 'chest'
  | 'abdomen'
  | 'pelvis'
  | 'left_arm'
  | 'right_arm'
  | 'left_leg'
  | 'right_leg'
  | 'feet_toes'
  | 'upper_back'
  | 'lower_back'
  | 'skin_general'

export type BodyRegion = {
  id: BodyRegionId
  label: string
  view: 'front' | 'back' | 'both'
  symptoms: string[]
  followUps: { id: string; question: string; options: string[] }[]
}

export const BODY_REGIONS: BodyRegion[] = [
  {
    id: 'hair_scalp',
    label: 'Hair & scalp',
    view: 'both',
    symptoms: ['Hair thinning or shedding', 'Scalp itching or dandruff', 'Dry or flaky scalp', 'Scalp tenderness'],
    followUps: [
      { id: 'hair_onset', question: 'Have you noticed increased shedding or flaking over recent weeks?', options: ['Mild seasonal shedding', 'Persistent flaking / itching', 'Noticeable patches or thinning'] },
    ],
  },
  {
    id: 'head',
    label: 'Head & eyes',
    view: 'both',
    symptoms: ['Headache', 'Dizziness or lightheadedness', 'Blurred vision', 'Sinus pressure', 'Earache'],
    followUps: [
      { id: 'head_onset', question: 'Did the headache or dizziness start suddenly or gradually?', options: ['Gradually', 'Suddenly (thunderclap)', 'After screen time / stress'] },
      { id: 'head_neuro', question: 'Any vision changes, stiff neck, or sensitivity to light?', options: ['No', 'Light sensitivity', 'Vision change / stiff neck'] },
    ],
  },
  {
    id: 'neck_throat',
    label: 'Neck & throat',
    view: 'both',
    symptoms: ['Sore throat', 'Difficulty swallowing', 'Swollen neck glands', 'Neck stiffness', 'Hoarse voice'],
    followUps: [
      { id: 'throat_fever', question: 'Is your throat pain accompanied by fever or white patches?', options: ['No fever', 'Mild fever', 'High fever / trouble swallowing fluids'] },
    ],
  },
  {
    id: 'chest',
    label: 'Chest & breathing',
    view: 'front',
    symptoms: ['Chest tightness or pain', 'Shortness of breath', 'Dry or wet cough', 'Rapid heartbeat', 'Heartburn / acidity'],
    followUps: [
      { id: 'chest_exertion', question: 'Does chest discomfort worsen with walking/exertion or spread to arm/jaw?', options: ['No, stays local / after meals', 'Worse with deep breath or cough', 'Worse with exertion or spreads to arm/jaw'] },
      { id: 'chest_breath', question: 'Are you having trouble speaking a full sentence due to breathlessness?', options: ['No', 'Mild breathlessness on stairs', 'Yes, breathless even at rest'] },
    ],
  },
  {
    id: 'abdomen',
    label: 'Abdomen & digestion',
    view: 'front',
    symptoms: ['Stomach cramping', 'Bloating or gas', 'Nausea or vomiting', 'Diarrhoea', 'Constipation', 'Loss of appetite'],
    followUps: [
      { id: 'abd_meals', question: 'Is the discomfort related to meals or localized to one side?', options: ['After meals / acidity', 'General cramping', 'Sharp pain on lower right / one side'] },
      { id: 'abd_fluids', question: 'Are you able to keep water and ORS down?', options: ['Yes', 'Difficulty keeping fluids down'] },
    ],
  },
  {
    id: 'pelvis',
    label: 'Pelvis & urinary',
    view: 'front',
    symptoms: ['Burning while urinating', 'Frequent urination', 'Lower pelvic cramping', 'Groin discomfort'],
    followUps: [
      { id: 'pelvis_fever', question: 'Any fever, chills, or lower back/flank pain?', options: ['No', 'Mild discomfort only', 'Yes, fever or flank pain'] },
    ],
  },
  {
    id: 'left_arm',
    label: 'Left arm & shoulder',
    view: 'both',
    symptoms: ['Shoulder stiffness', 'Joint or elbow ache', 'Tingling or numbness', 'Muscle soreness', 'Wrist pain'],
    followUps: [
      { id: 'arm_l_inj', question: 'Did this follow lifting/injury, or is there numbness/chest heaviness?', options: ['After strain / typing', 'Joint stiffness', 'Numbness or chest heaviness'] },
    ],
  },
  {
    id: 'right_arm',
    label: 'Right arm & shoulder',
    view: 'both',
    symptoms: ['Shoulder stiffness', 'Joint or elbow ache', 'Tingling or numbness', 'Muscle soreness', 'Wrist pain'],
    followUps: [
      { id: 'arm_r_inj', question: 'Did this follow lifting, repetitive typing, or an injury?', options: ['Repetitive work / typing', 'After lifting or fall', 'No clear trigger'] },
    ],
  },
  {
    id: 'upper_back',
    label: 'Upper back & shoulders',
    view: 'back',
    symptoms: ['Upper back tightness', 'Shoulder blade ache', 'Posture-related stiffness', 'Muscle knots'],
    followUps: [
      { id: 'ub_posture', question: 'Does gentle stretching or changing posture ease the ache?', options: ['Yes, eases with movement', 'Constant ache', 'Pain when breathing deeply'] },
    ],
  },
  {
    id: 'lower_back',
    label: 'Lower back & spine',
    view: 'back',
    symptoms: ['Lower back ache', 'Stiffness on waking', 'Pain radiating to leg', 'Flank / kidney-area ache'],
    followUps: [
      { id: 'lb_nerve', question: 'Does pain travel down a leg, or cause numbness/weakness?', options: ['Localized to lower back only', 'Travels to buttock/thigh', 'Numbness or leg weakness'] },
    ],
  },
  {
    id: 'left_leg',
    label: 'Left leg, knee & foot',
    view: 'both',
    symptoms: ['Knee pain', 'Ankle swelling', 'Calf cramp', 'Foot tingling', 'Muscle fatigue'],
    followUps: [
      { id: 'leg_l_swell', question: 'Is one calf noticeably swollen, warm, or tender compared to the other?', options: ['No swelling', 'Mild joint stiffness', 'One calf swollen, warm or red'] },
    ],
  },
  {
    id: 'right_leg',
    label: 'Right leg, knee & foot',
    view: 'both',
    symptoms: ['Knee pain', 'Ankle swelling', 'Calf cramp', 'Foot tingling', 'Muscle fatigue'],
    followUps: [
      { id: 'leg_r_swell', question: 'Is one calf noticeably swollen, warm, or tender compared to the other?', options: ['No swelling', 'Mild joint stiffness', 'One calf swollen, warm or red'] },
    ],
  },
  {
    id: 'feet_toes',
    label: 'Feet, ankles & toes',
    view: 'both',
    symptoms: ['Toe stiffness or pain', 'Heel or arch soreness', 'Ankle swelling', 'Cold or tingling toes', 'Nail discolouration'],
    followUps: [
      { id: 'toes_circ', question: 'Is there numbness, colour change in toes, or pain after standing/walking?', options: ['After long standing / footwear', 'Morning heel stiffness', 'Persistent numbness or swelling'] },
    ],
  },
  {
    id: 'skin_general',
    label: 'Skin & whole body',
    view: 'both',
    symptoms: ['Fever or chills', 'Fatigue or weakness', 'Skin rash or itching', 'Body aches', 'Unusual sweating'],
    followUps: [
      { id: 'gen_fever', question: 'If you have a fever, roughly how high and how many days?', options: ['No fever', 'Low-grade (< 101°F)', 'High fever (>= 102°F) or > 3 days'] },
    ],
  },
]

export const DURATIONS = ['Less than 24 hours', '1–3 days', '4–7 days', '1–4 weeks', 'Over a month'] as const
export const PAIN_TYPES = ['None / not painful', 'Dull ache', 'Sharp or stabbing', 'Throbbing', 'Burning', 'Cramping', 'Tightness or pressure'] as const
export const ASSOCIATED_SYMPTOMS = [
  'Fever',
  'Fatigue',
  'Nausea',
  'Sweating',
  'Shortness of breath',
  'Dizziness',
  'Appetite loss',
  'Sleep disturbance',
] as const

export function getRegionLabel(id: string): string {
  return BODY_REGIONS.find((r) => r.id === id)?.label ?? id
}
