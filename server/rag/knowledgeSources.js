// Verified Open-Access Public Health & Clinical Reference Knowledge Base
// Strictly sourced from public health authorities (WHO, CDC, MedlinePlus/NIH, NHS, ICMR/MoHFW, openFDA).
// Every record preserves source organization, URL, publication/review date, and license/usage basis.

const VERIFIED_MEDICAL_DOCUMENTS = [
  {
    id: 'who-cvd-2025',
    title: 'Cardiovascular Diseases & Heart Attack Warning Signs',
    category: 'disease_emergency',
    specialty: 'Cardiology',
    source: 'World Health Organization (WHO)',
    url: 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)',
    publishedDate: '2025-06-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['heart attack', 'myocardial infarction', 'chest pain', 'angina', 'left arm', 'jaw pain', 'cold sweat', 'cardiovascular'],
    content: 'Heart attacks and strokes are acute cardiovascular events mainly caused by a blockage preventing blood from flowing to the heart or brain. Common warning symptoms of a heart attack include pain or discomfort in the centre of the chest, pain or discomfort in the arms, left shoulder, elbows, jaw, or back, difficulty breathing or shortness of breath, feeling sick or vomiting, feeling light-headed or faint, breaking into a cold sweat, and turning pale. Immediate emergency medical evaluation is critical. Major modifiable risk factors include tobacco use, unhealthy diet, obesity, physical inactivity, harmful alcohol use, hypertension, diabetes, and hyperlipidaemia.'
  },
  {
    id: 'who-stroke-2025',
    title: 'Stroke Warning Signs (FAST) & Acute Response',
    category: 'disease_emergency',
    specialty: 'Neurology',
    source: 'CDC / World Health Organization',
    url: 'https://www.cdc.gov/stroke/signs-symptoms/index.html',
    publishedDate: '2025-05-01',
    license: 'Public Domain (CDC / U.S. Government)',
    keywords: ['stroke', 'tia', 'face drooping', 'arm weakness', 'slurred speech', 'numbness', 'sudden headache', 'vision loss', 'balance'],
    content: 'Stroke emergency warning signs occur suddenly and include numbness or weakness in the face, arm, or leg especially on one side of the body, confusion or trouble speaking or understanding speech, trouble seeing in one or both eyes, trouble walking, dizziness, loss of balance or coordination, and sudden severe headache with no known cause. Use the FAST check: Face drooping, Arm weakness, Speech difficulty, Time to call emergency services immediately. Do not delay emergency transport or give food, drink, or unprescribed oral medications while awaiting emergency care.'
  },
  {
    id: 'cdc-dengue-2025',
    title: 'Dengue Fever Symptoms, Warning Signs & Supportive Care',
    category: 'disease',
    specialty: 'Infectious Disease',
    source: 'CDC / National Center for Vector Borne Diseases Control (MoHFW India)',
    url: 'https://www.cdc.gov/dengue/symptoms/index.html',
    publishedDate: '2025-07-01',
    license: 'Public Domain (CDC)',
    keywords: ['dengue', 'high fever', 'pain behind eyes', 'retro-orbital', 'joint pain', 'rash', 'platelets', 'bleeding'],
    content: 'Common symptoms of dengue include sudden high fever accompanied by nausea, vomiting, rash, and aches and pains such as pain behind the eyes, muscle, joint, or bone pain. Warning signs of severe dengue usually begin 24-48 hours after fever goes away and require immediate emergency evaluation: belly pain or tenderness, vomiting at least 3 times in 24 hours, bleeding from the nose or gums, vomiting blood or blood in stool, and feeling tired, restless, or irritable. For fever control, acetaminophen (paracetamol) is generally used under guidance; avoid aspirin, ibuprofen, and other NSAIDs due to bleeding risk.'
  },
  {
    id: 'who-malaria-typhoid-2024',
    title: 'Malaria & Typhoid Fever Clinical Overview',
    category: 'disease',
    specialty: 'Infectious Disease',
    source: 'World Health Organization (WHO)',
    url: 'https://www.who.int/news-room/fact-sheets/detail/malaria',
    publishedDate: '2024-12-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['malaria', 'typhoid', 'chills', 'rigors', 'shivering', 'fever', 'prolonged fever', 'sweating', 'abdominal pain'],
    content: 'Malaria typically presents with fever, chills, rigors, sweating, headache, muscle aches, and fatigue; severe malaria can progress rapidly to confusion, seizures, dark urine, jaundice, or breathing difficulty. Typhoid fever (Salmonella Typhi) commonly causes prolonged stepwise fever, headache, fatigue, nausea, abdominal pain, and constipation or diarrhea. Laboratory confirmation (rapid diagnostic test or blood smear for malaria; blood culture for typhoid) is essential before starting targeted antimicrobial therapy.'
  },
  {
    id: 'cdc-asthma-2025',
    title: 'Asthma Symptoms, Triggers & Acute Attack Action',
    category: 'disease',
    specialty: 'Pulmonology',
    source: 'CDC / NHLBI',
    url: 'https://www.cdc.gov/asthma/faqs.htm',
    publishedDate: '2025-04-01',
    license: 'Public Domain (CDC)',
    keywords: ['asthma', 'wheezing', 'shortness of breath', 'chest tightness', 'cough', 'inhaler', 'bronchospasm'],
    content: 'Asthma causes chronic airway inflammation and narrowing leading to wheezing, breathlessness, chest tightness, and coughing, often worse at night or early morning. Triggers include dust mites, smoke, pollution, viral infections, cold air, and exercise. During an acute asthma flare, sit upright and follow a clinician-prescribed asthma action plan. Emergency warning signs requiring urgent care include severe breathlessness, difficulty speaking in full sentences, bluish lips or fingernails, or rescue inhaler failing to relieve symptoms.'
  },
  {
    id: 'medlineplus-pneumonia-2025',
    title: 'Pneumonia & Lower Respiratory Tract Infections',
    category: 'disease',
    specialty: 'Pulmonology',
    source: 'MedlinePlus / NIH',
    url: 'https://medlineplus.gov/pneumonia.html',
    publishedDate: '2025-05-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['pneumonia', 'cough', 'phlegm', 'fever', 'chills', 'chest pain breathing', 'shortness of breath', 'lung infection'],
    content: 'Pneumonia is an infection in one or both lungs caused by bacteria, viruses, or fungi causing air sacs to fill with fluid or pus. Symptoms include cough that may produce greenish, yellow, or bloody mucus, fever, sweating and shaking chills, shortness of breath, rapid shallow breathing, sharp chest pain when breathing deeply or coughing, fatigue, and confusion especially in older adults. Evaluation includes physical lung auscultation, pulse oximetry, and chest X-ray when clinically indicated.'
  },
  {
    id: 'who-diabetes-overview-2025',
    title: 'Diabetes Mellitus (Type 1 & Type 2): Causes, Symptoms, Risk Factors & Prevention',
    category: 'disease',
    specialty: 'Endocrinology',
    source: 'World Health Organization (WHO)',
    url: 'https://www.who.int/news-room/fact-sheets/detail/diabetes',
    publishedDate: '2025-05-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['diabetes', 'what is diabetes', 'insulin', 'type 1', 'type 2', 'glucose', 'thirst', 'urination', 'causes', 'risk factors', 'complications', 'prevention'],
    content: 'Diabetes is a chronic metabolic disease occurring either when the pancreas does not produce enough insulin (type 1 diabetes) or when the body cannot effectively use the insulin it produces (type 2 diabetes), leading to raised blood glucose (hyperglycemia). Common symptoms include excessive thirst, frequent urination, blurred vision, fatigue, unexplained weight loss, and slow-healing wounds. Risk factors for type 2 diabetes include overweight or obesity, physical inactivity, family history, age, and high blood pressure. Over time uncontrolled diabetes can damage the heart, blood vessels, eyes (retinopathy), kidneys (nephropathy), and nerves (neuropathy). Simple lifestyle measures effective for preventing or delaying type 2 diabetes include maintaining a healthy body weight, engaging in at least 150 minutes of regular moderate physical activity per week, eating a balanced healthy diet low in added sugar and saturated fat, and avoiding tobacco use.'
  },
  {
    id: 'cdc-viral-vs-bacterial-2025',
    title: 'Difference Between Viral and Bacterial Infections',
    category: 'disease',
    specialty: 'Infectious Disease',
    source: 'CDC / MedlinePlus (NIH)',
    url: 'https://www.cdc.gov/antibiotic-use/about/index.html',
    publishedDate: '2025-03-01',
    license: 'Public Domain (CDC / NIH)',
    keywords: ['viral', 'bacterial', 'infection', 'difference', 'antibiotics', 'viruses', 'bacteria', 'fever', 'cough', 'cold'],
    content: 'Viruses and bacteria are different microbes that cause infections with overlapping symptoms such as fever, cough, sore throat, fatigue, and body aches. Bacterial infections (such as strep throat, bacterial pneumonia, and urinary tract infections) are caused by single-celled bacteria that can reproduce independently and are treated with targeted antibiotics when prescribed by a clinician. Viral infections (such as the common cold, influenza, dengue, and COVID-19) are caused by viruses requiring host cells to replicate; antibiotics do NOT treat viral infections and unnecessary antibiotic use drives antimicrobial resistance. A doctor uses clinical examination and tests (such as throat swabs, blood counts, urine cultures, or imaging) to distinguish between viral and bacterial causes.'
  },
  {
    id: 'cdc-diabetes-hypo-dka-2025',
    title: 'Diabetes: Hypoglycemia, Hyperglycemia & DKA Prevention',
    category: 'disease',
    specialty: 'Endocrinology',
    source: 'CDC Diabetes Division',
    url: 'https://www.cdc.gov/diabetes/treatment/index.html',
    publishedDate: '2025-05-01',
    license: 'Public Domain (CDC)',
    keywords: ['diabetes', 'hypoglycemia', 'low blood sugar', 'hyperglycemia', 'dka', 'shaking', 'sweating', 'thirst', 'frequent urination', 'prevention'],
    content: 'Low blood sugar (hypoglycemia, below 70 mg/dL) causes shakiness, sweating, nervousness, irritability, confusion, rapid heartbeat, dizziness, and hunger. If conscious, the standard emergency 15-15 approach recommends 15 grams of fast-acting carbohydrate (such as glucose tablets or fruit juice) and rechecking blood sugar after 15 minutes; unconscious or drowsy individuals require emergency care (108/112) and never oral liquids. Conversely, extreme thirst, frequent urination, nausea, vomiting, fruity-smelling breath, and rapid deep breathing warn of diabetic ketoacidosis (DKA). Prevention of type 2 diabetes focuses on healthy weight management, regular physical activity (at least 150 minutes/week of moderate aerobic exercise), balanced high-fiber low-refined-sugar nutrition, blood pressure/lipid control, and routine HbA1c monitoring.'
  },
  {
    id: 'who-hypertension-2025',
    title: 'Hypertension (High Blood Pressure) Symptoms, Risks & Prevention',
    category: 'prevention',
    specialty: 'Cardiology / Preventive Medicine',
    source: 'World Health Organization (WHO)',
    url: 'https://www.who.int/news-room/fact-sheets/detail/hypertension',
    publishedDate: '2025-03-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['hypertension', 'high blood pressure', 'bp', 'headache', 'dizziness', 'blurred vision', 'nosebleed', 'salt', 'dash'],
    content: 'Hypertension is often called a "silent killer" because most people have no symptoms until severe complications arise. Very high blood pressure (180/120 mmHg or higher) can cause severe headaches, chest pain, dizziness, difficulty breathing, nausea, vomiting, blurred vision, confusion, or nosebleeds and requires emergency care. Evidence-based blood pressure management includes reducing dietary sodium intake (below 2g sodium or 5g salt/day), eating more vegetables and fruits (DASH pattern), regular aerobic exercise, maintaining healthy weight, avoiding tobacco, limiting alcohol, managing stress, and taking prescribed antihypertensives consistently without skipping doses.'
  },
  {
    id: 'medlineplus-headache-vertigo-2025',
    title: 'Headache, Migraine & Dizziness / Vertigo Evaluation',
    category: 'symptom',
    specialty: 'Neurology / ENT',
    source: 'MedlinePlus / NIH',
    url: 'https://medlineplus.gov/headache.html',
    publishedDate: '2025-04-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['headache', 'migraine', 'dizziness', 'vertigo', 'light sensitivity', 'nausea', 'tension headache', 'spinning'],
    content: 'Primary headaches include tension headaches (band-like tightness around the head/neck) and migraines (throbbing unilateral or bilateral pain often accompanied by nausea and sensitivity to light or sound). Dizziness and vertigo with headaches can stem from dehydration, inner-ear vestibular disorders (such as BPPV or labyrinthitis), low blood sugar, anemia, or blood pressure fluctuations. Urgent medical evaluation is required for a sudden "thunderclap" worst headache, headache with fever and stiff neck, confusion, seizures, vision changes, limb weakness, or after head injury.'
  },
  {
    id: 'medlineplus-gi-appendicitis-2025',
    title: 'Abdominal Pain, Gastroenteritis, GERD & Appendicitis',
    category: 'disease',
    specialty: 'Gastroenterology / Surgery',
    source: 'MedlinePlus / NIDDK / NIH',
    url: 'https://medlineplus.gov/abdominalpain.html',
    publishedDate: '2025-04-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['stomach pain', 'abdominal pain', 'diarrhea', 'loose motion', 'vomiting', 'nausea', 'appendicitis', 'gastritis', 'acidity', 'gerd', 'ors'],
    content: 'Common non-urgent causes of abdominal discomfort include indigestion, gastritis, acid reflux (GERD), constipation, and viral gastroenteritis (which causes watery diarrhea, nausea, vomiting, and cramps treated primarily with Oral Rehydration Solution [ORS] to prevent dehydration). However, pain shifting to the lower right abdomen with tenderness, fever, loss of appetite, or worsening pain with movement warrants urgent surgical assessment for possible appendicitis. Immediate emergency evaluation is needed for severe rigid abdomen, vomiting blood, black tarry stools, persistent inability to keep fluids down, high fever, or abdominal pain with dizziness/fainting.'
  },
  {
    id: 'medlineplus-uti-renal-2025',
    title: 'Urinary Tract Infection (UTI) & Kidney Stones',
    category: 'disease',
    specialty: 'Urology / Nephrology',
    source: 'NIDDK / NIH',
    url: 'https://www.niddk.nih.gov/health-information/urologic-diseases/bladder-infection-uti-in-adults',
    publishedDate: '2025-02-01',
    license: 'Public Domain (NIH)',
    keywords: ['uti', 'urinary tract infection', 'burning urination', 'painful urination', 'frequent urination', 'kidney stone', 'flank pain', 'blood in urine'],
    content: 'Bladder infections (UTIs) commonly cause burning or pain during urination, frequent urgency to urinate, cloudy or strong-smelling urine, and lower pelvic pressure. Warning signs of upper kidney involvement (pyelonephritis) include fever, chills, nausea, vomiting, and upper back or side (flank) pain, which require prompt medical evaluation. Kidney stones typically cause sharp cramping pain in the flank/back radiating toward the lower abdomen and groin, sometimes with pink/red urine; inability to urinate or fever with stone pain is an emergency.'
  },
  {
    id: 'medlineplus-anaphylaxis-2025',
    title: 'Severe Allergic Reactions (Anaphylaxis) & Skin Allergies',
    category: 'disease_emergency',
    specialty: 'Allergy & Emergency Medicine',
    source: 'MedlinePlus / NIH',
    url: 'https://medlineplus.gov/anaphylaxis.html',
    publishedDate: '2025-03-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['anaphylaxis', 'allergy', 'allergic reaction', 'hives', 'lip swelling', 'tongue swelling', 'throat closing', 'rash', 'itching'],
    content: 'Mild skin allergies and urticaria cause localized itching, hives, or redness. Anaphylaxis is a severe, rapid, life-threatening allergic emergency triggered by foods, insect stings, or medications. Warning signs include swelling of the lips, tongue, face, or throat, difficulty breathing or swallowing, wheezing, dizziness, weak rapid pulse, confusion, or collapse. Call emergency services (112/108) immediately and use a prescribed epinephrine auto-injector if available.'
  },
  {
    id: 'who-first-aid-2024',
    title: 'Basic First Aid: Bleeding, Burns, Choking & Fainting',
    category: 'first_aid',
    specialty: 'Emergency & First Aid',
    source: 'WHO / Red Cross Public First Aid Guidelines',
    url: 'https://www.nhs.uk/conditions/first-aid/',
    publishedDate: '2024-11-01',
    license: 'Public Health Educational Reference',
    keywords: ['first aid', 'bleeding', 'wound', 'cut', 'burn', 'choking', 'fainting', 'seizure', 'cpr'],
    content: 'For external bleeding, apply firm direct pressure with a clean cloth or sterile gauze and seek emergency help if bleeding is severe, spurting, or does not stop after 10 minutes. For minor thermal burns, cool the area under cool (never ice-cold) running water for 20 minutes and cover loosely with clean cling film or sterile non-fluffy dressing — never apply butter, oil, or toothpaste. If someone faints, lay them flat and raise their legs if breathing normally; if unresponsive and not breathing normally, call 108/112 immediately and begin chest compressions.'
  },
  {
    id: 'who-nutrition-prevention-2025',
    title: 'Healthy Diet, Physical Activity, Obesity Prevention & Hygiene',
    category: 'prevention',
    specialty: 'Preventive & Lifestyle Medicine',
    source: 'WHO / ICMR-NIN Dietary Guidelines for Indians',
    url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',
    publishedDate: '2025-05-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['nutrition', 'diet', 'obesity', 'exercise', 'physical activity', 'hygiene', 'prevention', 'immunity', 'sleep', 'water'],
    content: 'Evidence-based preventive nutrition emphasizes eating plenty of non-starchy vegetables, fruits, legumes, whole grains, and nuts while limiting free sugars (<10% of daily energy), trans fats, saturated fats, and salt (<5g/day). Adults should aim for 150-300 minutes of moderate aerobic activity weekly plus muscle-strengthening exercises twice weekly, along with 7-9 hours of consistent sleep per night. Infectious disease prevention relies on regular handwashing with soap and water, safe drinking water, respiratory cough etiquette, and staying up to date with recommended vaccinations.'
  },
  {
    id: 'who-mental-wellness-2025',
    title: 'Mental Wellness, Stress Management, Anxiety & Depression Support',
    category: 'mental_wellness',
    specialty: 'Mental Health & Psychiatry',
    source: 'WHO / MoHFW India Tele-MANAS',
    url: 'https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response',
    publishedDate: '2025-04-01',
    license: 'Public Health Educational Reference (WHO)',
    keywords: ['mental health', 'stress', 'anxiety', 'panic', 'depression', 'sleep', 'insomnia', 'overwhelmed', 'suicidal', 'sad'],
    content: 'Mental wellness involves emotional, psychological, and social well-being. Evidence-based self-care includes structured sleep hygiene, regular physical movement, paced breathing exercises, limiting stimulants/alcohol, and connecting with trusted people or a licensed counselor. Panic attacks can cause rapid heartbeat, chest tightness, and shortness of breath — medical evaluation is still advised first to exclude physical causes. In India, confidential free mental health support is available 24/7 via Tele-MANAS (14416 or 1-800-891-4416) and KIRAN (1800-599-0019); if someone expresses thoughts of self-harm or suicide, urgent emergency support (112 / helpline) must be contacted immediately.'
  },
  {
    id: 'nih-anatomy-vitals-2025',
    title: 'Human Anatomy Basics, Vital Signs & Normal Ranges',
    category: 'anatomy_terminology',
    specialty: 'Medical Education & Terminology',
    source: 'MedlinePlus / NIH Medical Encyclopedia',
    url: 'https://medlineplus.gov/ency/article/002341.htm',
    publishedDate: '2025-01-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['anatomy', 'vital signs', 'blood pressure', 'heart rate', 'pulse', 'oxygen', 'spo2', 'temperature', 'terminology', 'organ'],
    content: 'Typical resting adult reference ranges include: oral body temperature ~97.8-99.1°F (36.5-37.3°C; fever generally >=100.4°F / 38°C), resting heart rate 60-100 beats per minute, respiratory rate 12-20 breaths per minute, normal blood pressure below 120/80 mmHg (hypertension generally >=130/80 or >=140/90 depending on guidelines), and pulse oximetry oxygen saturation (SpO2) 95-100% (levels <=92-94% warrant urgent medical review). Individual baseline targets can vary by age and chronic health conditions.'
  },
  {
    id: 'cdc-vaccines-2025',
    title: 'Adult & Childhood Immunization / Vaccination Prevention Overview',
    category: 'prevention',
    specialty: 'Immunization & Preventive Care',
    source: 'WHO / CDC / MoHFW India UIP',
    url: 'https://www.cdc.gov/vaccines/hcp/imz-schedules/index.html',
    publishedDate: '2025-03-01',
    license: 'Public Domain (CDC)',
    keywords: ['vaccine', 'vaccination', 'immunization', 'tetanus', 'flu', 'influenza', 'hepatitis', 'hpv', 'covid', 'booster'],
    content: 'Vaccinations protect individuals and communities against severe infectious diseases. Core adult preventive immunizations include tetanus-diphtheria boosters (Td/Tdap every 10 years or after high-risk wounds if >5 years), annual seasonal influenza vaccination (especially important for older adults and heart/lung/diabetes patients), Hepatitis B screening/vaccination, pneumococcal vaccination for elders and chronic medical risk groups, and HPV vaccination per national guidelines. Always verify personal schedules with a physician.'
  },
  {
    id: 'medlineplus-anemia-thyroid-2025',
    title: 'Fatigue Causes: Anemia, Thyroid Disorders & Vitamin Deficiencies',
    category: 'disease',
    specialty: 'Internal Medicine / Hematology / Endocrinology',
    source: 'MedlinePlus / NIH',
    url: 'https://medlineplus.gov/anemia.html',
    publishedDate: '2025-02-01',
    license: 'Public Domain (NIH / NLM)',
    keywords: ['anemia', 'fatigue', 'tiredness', 'weakness', 'pale', 'thyroid', 'hypothyroidism', 'hyperthyroidism', 'hair loss', 'weight gain'],
    content: 'Persistent unexplained fatigue can relate to iron-deficiency or B12-deficiency anemia (causing tiredness, pale skin, dizziness, shortness of breath on exertion, cold hands/feet), hypothyroidism (fatigue, weight gain, cold intolerance, constipation, dry skin), hyperthyroidism (weight loss, palpitations, tremor, heat intolerance), sleep apnea, or diabetes. Blood panels such as Complete Blood Count (CBC), serum ferritin, Vitamin B12, and Thyroid Stimulating Hormone (TSH) help clinicians identify treatable causes.'
  }
];

module.exports = { VERIFIED_MEDICAL_DOCUMENTS };
