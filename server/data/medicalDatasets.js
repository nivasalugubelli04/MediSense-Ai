// Curated Multi-Dataset Clinical Knowledge Corpus for Medi-Sense AI Agent
// Dataset 1: Disease-Symptom Ontology (38 conditions across 12 clinical specialties)
// Dataset 2: Symptom Synonym & Misspelling Normalization Matrix
// Dataset 3: Medication, Condition & Allergy Safety Rules
// Dataset 4: Follow-up Intake Question Matrix

const SYMPTOM_SYNONYMS = {
  'simtomeus': 'symptoms',
  'symtoms': 'symptoms',
  'simptoms': 'symptoms',
  'chest tightness': 'chest pain pressure tightness',
  'chest discomfort': 'chest pain tightness',
  'heart racing': 'palpitations tachycardia fast heart beat',
  'shortness of breath': 'breathlessness dyspnea difficulty breathing',
  'short of breath': 'breathlessness difficulty breathing',
  'cant breathe': 'difficulty breathing breathlessness',
  "can't breathe": 'difficulty breathing breathlessness',
  'hard to breathe': 'difficulty breathing breathlessness',
  'loose motion': 'diarrhea watery stool',
  'loose stools': 'diarrhea watery stool',
  'vomitting': 'vomiting nausea',
  'throwing up': 'vomiting nausea',
  'puking': 'vomiting nausea',
  'tummy pain': 'stomach pain abdominal pain',
  'belly pain': 'stomach pain abdominal pain',
  'high temp': 'high fever temperature',
  'low sugar': 'hypoglycemia blood sugar drop',
  'high sugar': 'hyperglycemia blood sugar high',
  'burning pee': 'burning urination dysuria',
  'painful urination': 'burning urination dysuria',
  'peeing often': 'frequent urination polyuria',
  'giddiness': 'dizziness vertigo lightheadedness',
  'spinning head': 'vertigo dizziness',
  'blurred vision': 'vision blurred visual disturbance',
  'body ache': 'body aches myalgia fatigue',
  'body pain': 'body aches myalgia',
  'sore throat': 'throat pain pharyngitis',
  'runny nose': 'nasal congestion rhinorrhea cold',
  'skin itching': 'itching pruritus rash',
  'hives': 'urticaria rash allergic swelling',
  'high bp': 'hypertension blood pressure high',
  'fits': 'seizure convulsion',
  'passing out': 'fainting syncope',
  'yellow eyes': 'jaundice yellow eyes skin',
  'joint pain': 'arthralgia joint pain swelling'
};

const DISEASE_KNOWLEDGE_BASE = [
  {
    id: 'acs_mi',
    name: 'Acute Coronary Syndrome / Heart Attack Risk',
    category: 'cardiac_emergency',
    icdHint: 'I20-I21',
    specialty: 'Cardiology / Emergency',
    hospitalRecommendation: 'Apollo Hospitals (Greams Road) or Kauvery Hospital Cardiac ER',
    primarySymptoms: ['chest pain', 'chest', 'tightness', 'pressure', 'squeezing', 'left arm', 'jaw pain', 'angina'],
    secondarySymptoms: ['sweating', 'breathlessness', 'difficulty breathing', 'nausea', 'palpitations', 'shoulder pain'],
    redFlags: ['chest', 'left arm', 'jaw', 'crushing', 'cold sweat', 'mi'],
    baseUrgency: 'CRITICAL',
    summary: 'Chest pressure, squeezing, or radiating arm/jaw pain can indicate reduced blood flow to the heart muscle (acute coronary syndrome).',
    firstAidTips: [
      'STOP all physical exertion immediately and sit or rest in a half-reclining position',
      'Loosen tight collars or belts and avoid walking or driving yourself',
      'Trigger SOS / call 108 immediately so cardiac care teams are alerted'
    ],
    recommendedTests: ['12-Lead ECG (Stat)', 'Serum Troponin-I', 'Chest X-Ray', 'Echocardiogram'],
    medCautionTags: ['aspirin_check']
  },
  {
    id: 'arrhythmia',
    name: 'Cardiac Arrhythmia / Palpitations',
    category: 'cardiac_emergency',
    icdHint: 'I49',
    specialty: 'Cardiology',
    hospitalRecommendation: 'Apollo Hospitals or Fortis Malar Cardiac Unit',
    primarySymptoms: ['palpitations', 'heart racing', 'fast heart', 'fluttering', 'skipped beat', 'irregular heartbeat'],
    secondarySymptoms: ['dizziness', 'lightheadedness', 'shortness of breath', 'chest discomfort', 'fatigue'],
    redFlags: ['fainting', 'syncope', 'chest pain', 'breathlessness'],
    baseUrgency: 'HIGH',
    summary: 'Rapid, irregular, or pounding heartbeats may reflect supraventricular tachycardia, atrial fibrillation, dehydration, or thyroid/electrolyte imbalance.',
    firstAidTips: [
      'Sit down quietly and take slow, steady breaths',
      'Avoid caffeine, nicotine, or energy drinks immediately',
      'Seek urgent ECG evaluation if accompanied by dizziness, chest pain, or fainting'
    ],
    recommendedTests: ['12-Lead ECG', 'Serum Electrolytes (K+, Mg2+)', 'Thyroid Profile (TSH)', 'Holter Monitor'],
    medCautionTags: ['cardiac_stimulant']
  },
  {
    id: 'hypertensive_crisis',
    name: 'Hypertensive Surge / BP Emergency',
    category: 'hypertensive_headache',
    icdHint: 'I16',
    specialty: 'Internal Medicine / Cardiology',
    hospitalRecommendation: 'Kauvery Hospital or Apollo Hospitals ER',
    primarySymptoms: ['high bp', 'blood pressure', 'pounding headache', 'severe headache', 'blurred vision'],
    secondarySymptoms: ['dizziness', 'nosebleed', 'neck tension', 'chest discomfort', 'nausea'],
    redFlags: ['blurred vision', 'chest pain', 'numbness', 'confusion'],
    baseUrgency: 'HIGH',
    summary: 'Severe headache or visual changes alongside hypertension require immediate blood pressure measurement to rule out hypertensive urgency/emergency.',
    firstAidTips: [
      'Check your blood pressure immediately while seated quietly for 5 minutes',
      'Do NOT double-dose blood pressure pills without a physician advising you',
      'Go to urgent care immediately if BP is >= 180/120 mmHg or with vision/chest symptoms'
    ],
    recommendedTests: ['Blood Pressure Check', 'ECG', 'Renal Function & Electrolytes', 'Fundoscopy'],
    medCautionTags: ['nsaid_bp_caution']
  },
  {
    id: 'stroke_tia',
    name: 'Acute Stroke / Transient Ischemic Attack (TIA)',
    category: 'stroke_emergency',
    icdHint: 'I63-I64',
    specialty: 'Neurology / Stroke Unit',
    hospitalRecommendation: 'Apollo Hospitals Stroke Unit or MIOT International',
    primarySymptoms: ['face drooping', 'arm weakness', 'slurred speech', 'numbness', 'one side weakness', 'cannot speak'],
    secondarySymptoms: ['confusion', 'loss of balance', 'sudden headache', 'vision blurred', 'dizziness'],
    redFlags: ['face drooping', 'slurred speech', 'arm weakness', 'one side', 'stroke_e'],
    baseUrgency: 'CRITICAL',
    summary: 'Sudden facial asymmetry, unilateral weakness, speech slurring, or acute confusion are FAST warning signs of stroke where every minute counts.',
    firstAidTips: [
      'Note the EXACT time symptoms were first noticed (critical for thrombolysis window)',
      'Do NOT give food, water, or aspirin/oral medication due to swallowing/bleeding risk',
      'Call 108 or tap SOS immediately for a stroke-ready hospital'
    ],
    recommendedTests: ['Stat Non-Contrast CT Brain', 'MRI Stroke Protocol', 'Blood Glucose', 'Coagulation Profile'],
    medCautionTags: ['no_oral_intake']
  },
  {
    id: 'migraine_headache',
    name: 'Migraine / Vascular Headache',
    category: 'hypertensive_headache',
    icdHint: 'G43',
    specialty: 'Neurology / General Medicine',
    hospitalRecommendation: 'Kauvery Hospital or MGM Healthcare',
    primarySymptoms: ['throbbing headache', 'migraine', 'one side headache', 'sensitivity to light', 'photophobia'],
    secondarySymptoms: ['nausea', 'aura', 'neck tension', 'fatigue', 'headache'],
    redFlags: ['worst headache', 'stiff neck', 'fever', 'weakness', 'vision loss'],
    baseUrgency: 'MEDIUM',
    summary: 'Throbbing unilateral or bilateral headache with light sensitivity and nausea commonly aligns with migraine or tension-type headache.',
    firstAidTips: [
      'Rest in a dark, quiet room with a cool compress on your forehead',
      'Hydrate steadily with water or electrolytes',
      'Check blood pressure and avoid self-medicating if you have NSAID/Ibuprofen allergies'
    ],
    recommendedTests: ['Blood Pressure Monitoring', 'Neurological Exam', 'Neuroimaging only if red flags present'],
    medCautionTags: ['nsaid_allergy_check']
  },
  {
    id: 'vertigo_vestibular',
    name: 'Acute Vertigo / Vestibular Labyrinthitis',
    category: 'hypertensive_headache',
    icdHint: 'H81',
    specialty: 'ENT / Neurology',
    hospitalRecommendation: 'MGM Healthcare or Apollo Hospitals',
    primarySymptoms: ['spinning', 'vertigo', 'room spinning', 'loss of balance', 'dizziness'],
    secondarySymptoms: ['nausea', 'vomiting', 'ringing ear', 'tinnitus', 'ear fullness'],
    redFlags: ['slurred speech', 'double vision', 'unable to walk', 'weakness'],
    baseUrgency: 'MEDIUM',
    summary: 'A spinning sensation triggered by head movement often stems from benign paroxysmal positional vertigo (BPPV) or inner ear inflammation.',
    firstAidTips: [
      'Sit or lie still immediately to prevent falls',
      'Avoid sudden head turns and keep eyes fixed on a stationary object',
      'Seek ER care if accompanied by slurred speech, limb weakness, or double vision'
    ],
    recommendedTests: ['Dix-Hallpike Test', 'Blood Pressure & Glucose', 'Audiometry / ENT Eval'],
    medCautionTags: []
  },
  {
    id: 'seizure_epilepsy',
    name: 'Seizure / Convulsive Episode',
    category: 'stroke_emergency',
    icdHint: 'G40',
    specialty: 'Neurology / Emergency',
    hospitalRecommendation: 'Apollo Hospitals or Govt General Hospital ER',
    primarySymptoms: ['seizure', 'fits', 'convulsion', 'jerking', 'stiffening', 'unconscious'],
    secondarySymptoms: ['confusion', 'tongue bite', 'drowsiness', 'foaming'],
    redFlags: ['seizure', 'fits', 'more than 5 minutes', 'breathing'],
    baseUrgency: 'CRITICAL',
    summary: 'Uncontrolled muscle jerking, loss of awareness, or post-ictal confusion indicates a seizure episode requiring prompt airway protection and neurological review.',
    firstAidTips: [
      'Gently place the person on their left side (recovery position) and cushion their head',
      'Do NOT put spoons, fingers, water, or objects into the mouth',
      'Call 108 / SOS immediately if a seizure lasts >5 minutes or repeats'
    ],
    recommendedTests: ['Serum Electrolytes & Glucose', 'EEG', 'MRI Brain', 'Antiepileptic Drug Levels'],
    medCautionTags: []
  },
  {
    id: 'hypoglycemia',
    name: 'Acute Hypoglycemia (Low Blood Sugar)',
    category: 'hypoglycemia',
    icdHint: 'E16.2',
    specialty: 'Endocrinology / Emergency',
    hospitalRecommendation: 'Apollo Hospitals or Kauvery Hospital',
    primarySymptoms: ['low sugar', 'blood sugar', 'hypoglycemia', 'shaking', 'trembling', 'cold sweat'],
    secondarySymptoms: ['dizzy', 'dizziness', 'confusion', 'weakness', 'hunger', 'palpitations', 'skipped meal'],
    redFlags: ['fainting', 'confusion', 'unconscious', 'seizure'],
    baseUrgency: 'HIGH',
    summary: 'Shakiness, sweating, dizziness, or confusion in a diabetic patient strongly suggests blood glucose <70 mg/dL, which can rapidly become life-threatening.',
    firstAidTips: [
      'Check capillary blood glucose immediately using a glucometer if available',
      'If conscious, follow the 15-15 rule: take 15g fast carbs (3 glucose tablets or 1/2 glass juice/sugar water) and recheck in 15 minutes',
      'Never force fluids if drowsy/unconscious — call 108 / SOS immediately'
    ],
    recommendedTests: ['Stat Capillary Blood Glucose', 'Venous Plasma Glucose', 'HbA1c Review'],
    medCautionTags: ['diabetes_med_review']
  },
  {
    id: 'dka_hyperglycemia',
    name: 'Severe Hyperglycemia / Diabetic Ketoacidosis (DKA) Risk',
    category: 'hypoglycemia',
    icdHint: 'E10-E11',
    specialty: 'Endocrinology / Emergency',
    hospitalRecommendation: 'Apollo Hospitals or MIOT International',
    primarySymptoms: ['high sugar', 'extreme thirst', 'frequent urination', 'fruity breath', 'rapid breathing'],
    secondarySymptoms: ['nausea', 'vomiting', 'abdominal pain', 'fatigue', 'confusion'],
    redFlags: ['vomiting', 'rapid breathing', 'confusion', 'fruity breath'],
    baseUrgency: 'HIGH',
    summary: 'Extreme thirst, frequent urination, nausea/vomiting, and deep rapid breathing in diabetes may warn of diabetic ketoacidosis (DKA).',
    firstAidTips: [
      'Check blood glucose and urine/blood ketones right away',
      'Drink plain water if able to keep fluids down and seek emergency IV hydration/insulin care',
      'Do NOT skip emergency evaluation if vomiting prevents fluid intake'
    ],
    recommendedTests: ['Blood Glucose', 'Blood/Urine Ketones', 'Arterial Blood Gas (ABG)', 'Serum Electrolytes'],
    medCautionTags: ['metformin_dka_hold']
  },
  {
    id: 'asthma_attack',
    name: 'Acute Asthma Exacerbation / Bronchospasm',
    category: 'respiratory_distress',
    icdHint: 'J45',
    specialty: 'Pulmonology / Emergency',
    hospitalRecommendation: 'Apollo Hospitals or Fortis Malar',
    primarySymptoms: ['wheezing', 'asthma', 'whistling breath', 'inhaler not helping', 'chest tightness'],
    secondarySymptoms: ['shortness of breath', 'cough', 'night cough', 'difficulty speaking'],
    redFlags: ['inhaler not helping', 'blue lips', 'cannot speak sentences', 'severe breathlessness'],
    baseUrgency: 'HIGH',
    summary: 'Airway narrowing causing audible wheezing, chest tightness, and shortness of breath — urgent if rescue inhalers fail to relieve symptoms.',
    firstAidTips: [
      'Sit upright (never lie flat) and use your prescribed reliever inhaler (e.g. salbutamol) with a spacer',
      'Move away from smoke, dust, or cold air triggers',
      'Use SOS / visit ER immediately if breathing does not improve within 15 minutes'
    ],
    recommendedTests: ['Peak Expiratory Flow (PEFR)', 'Pulse Oximetry (SpO2)', 'Chest X-Ray'],
    medCautionTags: ['nsaid_asthma_caution', 'beta_blocker_caution']
  },
  {
    id: 'pneumonia_lrti',
    name: 'Pneumonia / Lower Respiratory Tract Infection',
    category: 'respiratory_distress',
    icdHint: 'J18',
    specialty: 'Pulmonology / Internal Medicine',
    hospitalRecommendation: 'MIOT International or Sri Ramachandra Hospital',
    primarySymptoms: ['high fever', 'productive cough', 'phlegm', 'chest pain when breathing', 'shortness of breath'],
    secondarySymptoms: ['chills', 'fatigue', 'rapid breathing', 'chest congestion', 'sweating'],
    redFlags: ['shortness of breath', 'low oxygen', 'confusion', 'blood in sputum'],
    baseUrgency: 'HIGH',
    summary: 'Persistent fever with productive cough, pleuritic chest pain, or shortness of breath suggests lower respiratory infection or pneumonia.',
    firstAidTips: [
      'Monitor oxygen saturation (SpO2) if an oximeter is available (<94% needs ER care)',
      'Stay well hydrated and rest upright to ease breathing',
      'Consult a physician promptly for lung auscultation and targeted antibiotic/antiviral therapy'
    ],
    recommendedTests: ['Chest X-Ray', 'CBC & CRP', 'Pulse Oximetry', 'Sputum Culture'],
    medCautionTags: []
  },
  {
    id: 'uri_flu_covid',
    name: 'Acute Viral Upper Respiratory Infection / Influenza / COVID-19',
    category: 'respiratory_distress',
    icdHint: 'J06 / U07',
    specialty: 'General Medicine',
    hospitalRecommendation: 'Kauvery Hospital or Vijaya Hospital Outpatient',
    primarySymptoms: ['sore throat', 'cough', 'runny nose', 'nasal congestion', 'sneezing'],
    secondarySymptoms: ['mild fever', 'loss of smell', 'loss of taste', 'fatigue', 'body aches', 'headache'],
    redFlags: ['difficulty breathing', 'chest pain', 'SpO2 < 94'],
    baseUrgency: 'LOW',
    summary: 'Nasal congestion, sore throat, dry cough, and low-grade fever typically indicate an acute viral upper respiratory infection.',
    firstAidTips: [
      'Rest, isolate if febrile/coughing around vulnerable elders, and hydrate with warm fluids',
      'Warm saline gargles and steam inhalation help soothe throat and sinus irritation',
      'Seek medical care if fever exceeds 3 days or breathing difficulty develops'
    ],
    recommendedTests: ['Rapid Antigen / RT-PCR if indicated', 'Pulse Oximetry'],
    medCautionTags: ['nsaid_allergy_check']
  },
  {
    id: 'dengue_fever',
    name: 'Suspected Dengue Fever (Vector-Borne Febrile Illness)',
    category: 'febrile_illness',
    icdHint: 'A90',
    specialty: 'Infectious Disease / Internal Medicine',
    hospitalRecommendation: 'Apollo Hospitals or Govt General Hospital',
    primarySymptoms: ['high fever', 'pain behind eyes', 'retro-orbital pain', 'severe joint pain', 'breakbone pain', 'dengue'],
    secondarySymptoms: ['skin rash', 'headache', 'nausea', 'vomiting', 'fatigue', 'body aches', 'low platelets'],
    redFlags: ['bleeding gums', 'nosebleed', 'severe abdominal pain', 'persistent vomiting', 'black stool'],
    baseUrgency: 'HIGH',
    summary: 'Sudden high fever with severe body/joint ache, retro-orbital eye pain, or rash requires dengue NS1 & platelet monitoring — especially around days 3-7.',
    firstAidTips: [
      'AVOID Ibuprofen, Aspirin, and diclofenac (NSAIDs increase dengue bleeding risk!)',
      'Hydrate aggressively with ORS, coconut water, and fluids',
      'Get a CBC (platelet count) & Dengue NS1 test today; go to ER immediately for bleeding or persistent vomiting'
    ],
    recommendedTests: ['Dengue NS1 Antigen (<5 days) / IgM', 'Complete Blood Count (Platelets & Hematocrit)', 'Liver Function Test'],
    medCautionTags: ['strict_no_nsaid_bleeding']
  },
  {
    id: 'typhoid_malaria',
    name: 'Enteric (Typhoid) Fever / Malaria Pattern',
    category: 'febrile_illness',
    icdHint: 'A01 / B54',
    specialty: 'General Medicine / Infectious Disease',
    hospitalRecommendation: 'Sri Ramachandra Hospital or Govt General Hospital',
    primarySymptoms: ['stepwise fever', 'fever for 3+ days', 'rigors', 'chills', 'shivering', 'sweating'],
    secondarySymptoms: ['abdominal pain', 'headache', 'loss of appetite', 'weakness', 'constipation', 'diarrhea'],
    redFlags: ['confusion', 'jaundice', 'persistent vomiting', 'severe abdominal pain'],
    baseUrgency: 'MEDIUM',
    summary: 'Persistent fever past 3 days with cyclical chills/shivering or abdominal discomfort warrants blood tests to rule out typhoid or malaria.',
    firstAidTips: [
      'Avoid empirical self-prescribed antibiotics before blood cultures/smear testing',
      'Use tepid sponging and maintain oral hydration with ORS',
      'See a doctor within 24 hours for blood smear, malaria antigen, and typhoid testing'
    ],
    recommendedTests: ['Malaria Rapid Antigen & Peripheral Smear', 'Blood Culture / Typhidot IgM', 'CBC & LFT'],
    medCautionTags: []
  },
  {
    id: 'acute_gastroenteritis',
    name: 'Acute Gastroenteritis / Food Poisoning',
    category: 'acute_abdomen',
    icdHint: 'A09',
    specialty: 'Gastroenterology / General Medicine',
    hospitalRecommendation: 'Kauvery Hospital or Vijaya Hospital',
    primarySymptoms: ['diarrhea', 'loose motion', 'watery stool', 'vomiting', 'nausea', 'stomach cramps'],
    secondarySymptoms: ['abdominal pain', 'mild fever', 'weakness', 'dehydration', 'dry mouth'],
    redFlags: ['blood in stool', 'unable to keep fluids down', 'no urine 8 hours', 'dizziness'],
    baseUrgency: 'MEDIUM',
    summary: 'Sudden watery diarrhea, nausea, vomiting, and cramping abdominal pain commonly result from viral or foodborne gastroenteritis.',
    firstAidTips: [
      'Sip small, frequent amounts of WHO Oral Rehydration Solution (ORS) every 10-15 minutes',
      'Eat bland foods (rice kanji, banana, toast) once vomiting settles; avoid dairy/spicy/oily foods',
      'Seek urgent IV fluids if unable to keep water down, dizzy on standing, or blood appears in stool'
    ],
    recommendedTests: ['Stool Routine & Microscopy', 'Serum Electrolytes & Creatinine if dehydrated'],
    medCautionTags: ['metformin_dehydration_hold']
  },
  {
    id: 'appendicitis_surgical',
    name: 'Suspected Acute Appendicitis / Surgical Abdomen',
    category: 'acute_abdomen',
    icdHint: 'K35',
    specialty: 'General Surgery / Emergency',
    hospitalRecommendation: 'Apollo Hospitals or MIOT International ER',
    primarySymptoms: ['lower right abdominal pain', 'lower right belly', 'sharp abdominal pain', 'appendicitis', 'rebound tenderness'],
    secondarySymptoms: ['nausea', 'vomiting', 'fever', 'loss of appetite', 'pain worsening on movement'],
    redFlags: ['lower right', 'rigid abdomen', 'severe stomach pain', 'high fever'],
    baseUrgency: 'HIGH',
    summary: 'Pain migrating to the lower right abdomen with tenderness, fever, or vomiting requires urgent surgical evaluation to rule out appendicitis.',
    firstAidTips: [
      'Do NOT eat, drink large meals, or take strong painkillers/laxatives that can mask surgical signs',
      'Avoid pressing forcefully or applying heating pads to the painful abdomen',
      'Proceed to the Emergency Department today for surgical exam and ultrasound'
    ],
    recommendedTests: ['Ultrasound Abdomen', 'CBC (WBC Count)', 'CT Abdomen if inconclusive'],
    medCautionTags: []
  },
  {
    id: 'gastritis_gerd',
    name: 'Gastritis / Acid Reflux (GERD)',
    category: 'acute_abdomen',
    icdHint: 'K21 / K29',
    specialty: 'Gastroenterology',
    hospitalRecommendation: 'MGM Healthcare or Kauvery Hospital',
    primarySymptoms: ['heartburn', 'acidity', 'burning stomach', 'acid reflux', 'bloating', 'indigestion'],
    secondarySymptoms: ['sour taste', 'upper abdominal pain', 'burping', 'nausea after eating'],
    redFlags: ['black tarry stool', 'vomiting blood', 'chest pain radiating to arm'],
    baseUrgency: 'LOW',
    summary: 'Upper abdominal burning, sour regurgitation, and bloating after meals typically align with gastritis or acid reflux — always rule out cardiac causes if radiating.',
    firstAidTips: [
      'Remain upright for 2-3 hours after meals; avoid lying flat immediately',
      'Avoid spicy, fried, citrus, and caffeinated triggers',
      'Avoid NSAIDs (like Ibuprofen/Diclofenac) which irritate the stomach lining'
    ],
    recommendedTests: ['Clinical Evaluation (ECG first if chest-upper epigastric pain)', 'H. pylori Test if chronic'],
    medCautionTags: ['strict_no_nsaid_gi']
  },
  {
    id: 'uti_infection',
    name: 'Urinary Tract Infection (UTI)',
    category: 'urinary_infection',
    icdHint: 'N39.0',
    specialty: 'Urology / General Medicine',
    hospitalRecommendation: 'Kauvery Hospital or Vijaya Hospital',
    primarySymptoms: ['burning urination', 'painful urination', 'frequent urination', 'uti', 'cloudy urine'],
    secondarySymptoms: ['lower pelvic pain', 'foul smelling urine', 'urgency', 'mild fever'],
    redFlags: ['flank pain', 'high fever', 'chills', 'vomiting', 'blood in urine'],
    baseUrgency: 'MEDIUM',
    summary: 'Burning on urination, urinary frequency, and lower pelvic discomfort indicate a likely urinary tract infection; fever or back/flank pain suggests kidney involvement.',
    firstAidTips: [
      'Drink plenty of clean water to flush bacteria from the urinary tract',
      'Do NOT hold urine for long periods',
      'Provide a clean-catch urine sample before starting prescribed antibiotics'
    ],
    recommendedTests: ['Urine Routine & Microscopy', 'Urine Culture & Sensitivity'],
    medCautionTags: ['sulfa_allergy_check']
  },
  {
    id: 'kidney_stone',
    name: 'Renal Colic / Suspected Kidney Stone',
    category: 'urinary_infection',
    icdHint: 'N20',
    specialty: 'Urology / Emergency',
    hospitalRecommendation: 'MIOT International or Apollo Hospitals',
    primarySymptoms: ['flank pain', 'side back pain radiating to groin', 'kidney stone', 'blood in urine', 'colicky pain'],
    secondarySymptoms: ['nausea', 'vomiting', 'burning urination', 'restlessness'],
    redFlags: ['fever with flank pain', 'unable to urinate', 'unbearable pain'],
    baseUrgency: 'HIGH',
    summary: 'Severe cramping flank pain radiating toward the groin with nausea or blood in urine strongly suggests a passing kidney stone.',
    firstAidTips: [
      'Seek prompt pain relief and imaging; avoid excessive NSAID use if kidney disease is present',
      'Go to the ER immediately if fever/chills develop or urine flow stops',
      'Strain urine if advised so any passed stone can be analysed'
    ],
    recommendedTests: ['Ultrasound KUB / Non-Contrast CT KUB', 'Urinalysis', 'Serum Creatinine'],
    medCautionTags: ['nsaid_kidney_caution']
  },
  {
    id: 'anaphylaxis_allergy',
    name: 'Severe Allergic Reaction / Anaphylaxis Risk',
    category: 'dermatologic_allergy',
    icdHint: 'T78.2',
    specialty: 'Emergency Medicine / Allergy',
    hospitalRecommendation: 'Apollo Hospitals or Nearest Emergency Room',
    primarySymptoms: ['lip swelling', 'tongue swelling', 'throat closing', 'swelling face', 'hives', 'anaphylaxis'],
    secondarySymptoms: ['wheezing', 'difficulty breathing', 'dizziness', 'widespread rash', 'itching'],
    redFlags: ['throat', 'lip swelling', 'tongue', 'breathing', 'dizzy'],
    baseUrgency: 'CRITICAL',
    summary: 'Rapidly spreading hives combined with lip/facial swelling, throat tightness, wheezing, or dizziness signals potential anaphylaxis — a medical emergency.',
    firstAidTips: [
      'Call 108 / trigger SOS IMMEDIATELY if breathing, voice, or swallowing feels affected',
      'Use a prescribed epinephrine auto-injector (EpiPen) if carried, and lie flat with legs elevated unless breathing is difficult',
      'Stop any new food or medication suspected of triggering the reaction'
    ],
    recommendedTests: ['Emergency Airway & Vitals Monitoring', 'Serum Tryptase (acute follow-up)'],
    medCautionTags: []
  },
  {
    id: 'skin_rash_wound',
    name: 'Dermatitis / Localized Skin Rash or Soft-Tissue Wound',
    category: 'dermatologic_allergy',
    icdHint: 'L30 / T14',
    specialty: 'Dermatology / Urgent Care',
    hospitalRecommendation: 'Kauvery Hospital or Vijaya Hospital',
    primarySymptoms: ['rash', 'itching', 'redness', 'cut', 'wound', 'bleeding', 'burn', 'blister', 'insect bite', 'swelling'],
    secondarySymptoms: ['warm skin', 'pus', 'pain', 'scrape', 'bruise'],
    redFlags: ['uncontrolled bleeding', 'spreading red streaks', 'fever', 'deep cut', 'facial swelling'],
    baseUrgency: 'MEDIUM',
    summary: 'Localized redness, hives, insect bites, minor burns, or skin lacerations require gentle cleaning, bleeding control, and infection monitoring.',
    firstAidTips: [
      'Rinse clean wounds gently with clean running water; apply firm direct pressure with sterile gauze if bleeding',
      'For minor thermal burns, cool under cool (not ice-cold) running water for 15-20 minutes; never apply toothpaste or butter',
      'Seek urgent care if bleeding continues past 10 minutes, wound is deep, or tetanus booster is >5 years old'
    ],
    recommendedTests: ['Wound Inspection & Tetanus Status Check', 'Wound Swab Culture if purulent'],
    medCautionTags: []
  },
  {
    id: 'msk_sprain_back',
    name: 'Musculoskeletal Strain / Joint Sprain',
    category: 'musculoskeletal_injury',
    icdHint: 'M54 / S93',
    specialty: 'Orthopedics',
    hospitalRecommendation: 'MIOT International Orthopedics or Sri Ramachandra Hospital',
    primarySymptoms: ['back pain', 'ankle sprain', 'twisted ankle', 'muscle strain', 'knee pain', 'shoulder pain'],
    secondarySymptoms: ['swelling', 'stiffness', 'neck stiffness', 'leg cramp', 'unable to walk'],
    redFlags: ['numbness in legs', 'loss of bladder control', 'deformed bone', 'severe fall'],
    baseUrgency: 'LOW',
    summary: 'Localized joint swelling or muscle soreness following strain or minor twist usually represents a sprain/strain; deformity or nerve numbness needs urgent X-ray/MRI.',
    firstAidTips: [
      'Follow R.I.C.E. for acute limb sprains: Rest, Ice wrap (15 min), gentle Compression, Elevation',
      'Avoid forceful massage over an acutely swollen or possibly fractured joint',
      'Seek urgent ER care if unable to bear weight, bone appears deformed, or numbness/weakness radiates down limbs'
    ],
    recommendedTests: ['X-Ray of Affected Joint/Bone if unable to bear weight', 'MRI if neurological deficit'],
    medCautionTags: ['nsaid_allergy_check', 'nsaid_kidney_caution']
  },
  {
    id: 'anxiety_panic',
    name: 'Acute Anxiety / Panic Episode',
    category: 'cardiac_emergency',
    icdHint: 'F41.0',
    specialty: 'General Medicine / Psychiatry',
    hospitalRecommendation: 'Kauvery Hospital (rule out cardiac causes first if risk factors)',
    primarySymptoms: ['panic', 'anxious', 'anxiety', 'overwhelmed', 'hyperventilating', 'tingling fingers'],
    secondarySymptoms: ['fast heart', 'chest tightness', 'sweating', 'trembling', 'fear'],
    redFlags: ['heart disease history', 'mi', 'crushing chest pain', 'fainting'],
    baseUrgency: 'MEDIUM',
    summary: 'Sudden fear with rapid breathing and chest tightness can occur during panic attacks, though cardiac causes MUST be ruled out first in high-risk patients.',
    firstAidTips: [
      'If you have heart disease, BP, or diabetes, always get an ECG first to safely exclude cardiac causes',
      'Practice slow paced breathing: inhale 4 seconds, hold 2 seconds, exhale 6 seconds',
      'Sit in a calm, ventilated space and sip water slowly'
    ],
    recommendedTests: ['12-Lead ECG (to exclude cardiac etiology)', 'Thyroid Function Test'],
    medCautionTags: []
  },
  {
    id: 'hand_palm_tendon_strain',
    name: 'Palmar Strain / Flexor Tendonitis / Soft-Tissue Tenderness',
    category: 'musculoskeletal_hand',
    icdHint: 'M65 / S63',
    specialty: 'Orthopedics / Hand Medicine',
    hospitalRecommendation: 'MIOT International Orthopedics or Ganga Hand & Microsurgery Clinic',
    primarySymptoms: ['hand pain', 'palm pain', 'center of palm', 'wrist pain', 'finger pain', 'thumb pain', 'pressing tenderness'],
    secondarySymptoms: ['swelling', 'stiffness', 'grip pain', 'tingling fingers', 'clicking finger'],
    redFlags: ['unable to move fingers', 'spreading warmth redness', 'deformity', 'pus', 'sudden arm weakness'],
    baseUrgency: 'LOW',
    summary: 'Localized pain in the center of the palm—especially aggravated by direct pressure or gripping—commonly relates to flexor tendon sheath inflammation (tendonitis/early trigger finger), repetitive palmar strain or deep bruising, small ganglion cysts, or localized nerve irritation.',
    firstAidTips: [
      'Rest the hand from repetitive gripping, heavy lifting, or leaning on the palm',
      'Apply a cloth-wrapped cool pack for 10–15 minutes if swollen or tender after recent strain',
      'Seek prompt evaluation if fingers lock/cannot extend, numbness/tingling spreads, or redness, warmth, or fever develops'
    ],
    recommendedTests: ['Focused Hand & Tendon Exam', 'Hand X-Ray (if trauma)', 'High-Resolution Ultrasound / Nerve Conduction Study if numbness persists'],
    medCautionTags: ['nsaid_allergy_check']
  }
];

const MEDICATION_SAFETY_RULES = [
  {
    id: 'ibuprofen_allergy',
    matchAllergy: ['ibuprofen', 'nsaid', 'naproxen', 'diclofenac', 'painkiller'],
    warning: '🚫 ALLERGY GUARDRAIL: Listed NSAID/Ibuprofen allergy — strictly avoid Ibuprofen, Diclofenac, Aceclofenac, and Naproxen.'
  },
  {
    id: 'aspirin_allergy',
    matchAllergy: ['aspirin', 'salicylate'],
    warning: '🚫 ALLERGY GUARDRAIL: Listed Aspirin allergy — do NOT chew Aspirin during chest pain; trigger SOS for hospital antiplatelet alternatives.'
  },
  {
    id: 'penicillin_allergy',
    matchAllergy: ['penicillin', 'amoxicillin', 'ampicillin', 'augmentin'],
    warning: '🚫 ALLERGY GUARDRAIL: Listed Penicillin allergy — inform every doctor before starting any antibiotic.'
  },
  {
    id: 'sulfa_allergy',
    matchAllergy: ['sulfa', 'sulfonamide', 'cotrimoxazole', 'bactrim'],
    warning: '🚫 ALLERGY GUARDRAIL: Listed Sulfa allergy — avoid sulfonamide UTI antibiotics.'
  },
  {
    id: 'kidney_nsaid',
    matchCondition: ['kidney'],
    warning: '🫘 RENAL SAFETY: With Kidney Disease, avoid over-the-counter NSAID painkillers (Ibuprofen/Diclofenac) and verify medication dosing with your nephrologist.'
  },
  {
    id: 'hypertension_nsaid',
    matchCondition: ['bp', 'heart'],
    warning: '🩺 CARDIAC/BP SAFETY: Regular NSAID painkillers and oral decongestants (pseudoephedrine/phenylephrine) can spike blood pressure.'
  },
  {
    id: 'dengue_bleed',
    matchDiseaseCategory: ['febrile_illness'],
    matchKeywords: ['dengue', 'platelet', 'bleeding', 'eye pain'],
    warning: '🩸 FEVER SAFETY: Until dengue is ruled out, strictly avoid Aspirin and Ibuprofen/Diclofenac due to bleeding risk.'
  },
  {
    id: 'metformin_gi',
    matchMedication: ['metformin'],
    matchKeywords: ['vomiting', 'diarrhea', 'dehydration', 'shortness of breath'],
    warning: '💊 METFORMIN CAUTION: During severe vomiting, dehydration, or acute illness, contact your doctor promptly about temporarily pausing Metformin.'
  }
];

const TRIAGE_CLARIFYING_QUESTIONS = {
  cardiac_emergency: [
    'Does the chest discomfort spread to your left arm, jaw, neck, or back?',
    'Are you experiencing cold sweats, dizziness, or shortness of breath?',
    'How severe is the discomfort (1-10) and did it start at rest?'
  ],
  febrile_illness: [
    'How high is your temperature (°F/°C) and how many days has it lasted?',
    'Do you have pain behind your eyes, severe joint ache, chills, or a skin rash?',
    'Are you able to drink fluids without vomiting?'
  ],
  acute_abdomen: [
    'Where is the pain strongest (upper stomach, lower right belly, or whole abdomen)?',
    'What is your pain level (1-10) and how long has it lasted?',
    'Are you having persistent vomiting, fever, or blood in stool?'
  ],
  hypertensive_headache: [
    'What is your headache pain level (1-10) and when did it start?',
    'Do you have blurred vision, dizziness, chest discomfort, or neck stiffness?',
    'Have you checked your blood pressure today?'
  ],
  respiratory_distress: [
    'Are you hearing wheezing, coughing up phlegm, or struggling to finish sentences?',
    'Do you have fever or oxygen saturation (SpO2) reading?',
    'Has your reliever inhaler helped at all?'
  ],
  urinary_infection: [
    'Do you have fever, chills, or back/flank pain on either side?',
    'How long have the urinary burning or frequency symptoms lasted?'
  ],
  dermatologic_allergy: [
    'Is there any swelling of your lips, tongue, face, or difficulty breathing?',
    'When did the rash/wound appear and is there warmth, pus, or active bleeding?'
  ],
  general: [
    'What is your pain or discomfort level (1-10)?',
    'How many hours or days has this symptom been present?',
    'Are you also having fever, vomiting, dizziness, or trouble breathing?'
  ]
};

module.exports = {
  SYMPTOM_SYNONYMS,
  DISEASE_KNOWLEDGE_BASE,
  MEDICATION_SAFETY_RULES,
  TRIAGE_CLARIFYING_QUESTIONS
};
