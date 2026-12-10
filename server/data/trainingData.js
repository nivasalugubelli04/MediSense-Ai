// Clinical & Multilingual Symptom Training Corpus for TF-IDF Naive Bayes + Logistic Risk Regression
const CLINICAL_TRAINING_SAMPLES = [
  // Cardiac Emergency
  { text: 'chest tightness and difficulty breathing radiating left arm pain', label: 'cardiac_emergency' },
  { text: 'crushing chest pressure sweating jaw pain angina', label: 'cardiac_emergency' },
  { text: 'sharp chest pain shortness of breath palpitations', label: 'cardiac_emergency' },
  { text: 'heart racing fast chest discomfort cold sweat', label: 'cardiac_emergency' },
  { text: 'pain in chest spreading to shoulder and back', label: 'cardiac_emergency' },
  { text: 'heart attack symptoms squeezing sensation chest', label: 'cardiac_emergency' },
  { text: 'irregular heartbeat fluttering dizziness chest heaviness', label: 'cardiac_emergency' },
  { text: 'panic hyperventilating rapid heartbeat tingling fingers chest tight', label: 'cardiac_emergency' },
  { text: 'நெஞ்சு வலி மூச்சு திணறல் இடது கை வலி', label: 'cardiac_emergency' },
  { text: 'nenju vali moochu thinaral chest pain', label: 'cardiac_emergency' },
  { text: 'सीने में दर्द सांस फूलना पसीना', label: 'cardiac_emergency' },
  { text: 'seene mein dard chest tightness ghabrahat', label: 'cardiac_emergency' },
  { text: 'ఛాతీ నొప్పి శ్వాస తీసుకోవడం కష్టం', label: 'cardiac_emergency' },
  { text: 'നെഞ്ചുവേദന ശ്വാസംമുട്ടൽ', label: 'cardiac_emergency' },
  { text: 'ಎದೆ ನೋವು ಉಸಿರಾಟದ ತೊಂದರೆ', label: 'cardiac_emergency' },

  // Stroke / Neuro Emergency
  { text: 'sudden numbness face drooping arm weakness slurred speech', label: 'stroke_emergency' },
  { text: 'vision blurred confusion sudden worst headache stroke', label: 'stroke_emergency' },
  { text: 'cannot speak clearly tingling one side body', label: 'stroke_emergency' },
  { text: 'loss of balance sudden dizziness facial asymmetry', label: 'stroke_emergency' },
  { text: 'seizure fits convulsion unconsciousness stiffening', label: 'stroke_emergency' },
  { text: 'sudden weakness leg arm unable to lift speech difficulty', label: 'stroke_emergency' },
  { text: 'பக்கவாதம் முகம் கோணல் பேச்சு குழறல்', label: 'stroke_emergency' },
  { text: 'लकवा चेहरा टेढ़ा बोलने में दिक्कत', label: 'stroke_emergency' },

  // Hypoglycemia / Diabetes / Endocrine
  { text: 'feeling dizzy blood sugar may be low trembling sweating', label: 'hypoglycemia' },
  { text: 'shaky hands cold sweat blurred vision diabetic low glucose', label: 'hypoglycemia' },
  { text: 'weakness confusion extreme thirst blood sugar drop', label: 'hypoglycemia' },
  { text: 'hypoglycemia shaking fainting skipped meal diabetic', label: 'hypoglycemia' },
  { text: 'extreme thirst frequent urination fruity breath high blood sugar dka', label: 'hypoglycemia' },
  { text: 'diabetic sweating trembling low sugar feeling faint', label: 'hypoglycemia' },
  { text: 'தலைச்சுற்றல் சர்க்கரை குறைவு நடுக்கம்', label: 'hypoglycemia' },
  { text: 'चक्कर आना शुगर कम होना पसीना', label: 'hypoglycemia' },

  // Respiratory Distress / Asthma / Cough / Pneumonia
  { text: 'wheezing asthma attack difficulty breathing inhalers not helping', label: 'respiratory_distress' },
  { text: 'persistent dry cough sore throat chest congestion', label: 'respiratory_distress' },
  { text: 'shortness of breath coughing phlegm runny nose cold', label: 'respiratory_distress' },
  { text: 'painful swallowing throat infection sinus pressure', label: 'respiratory_distress' },
  { text: 'high fever productive cough yellow phlegm pneumonia lung pain', label: 'respiratory_distress' },
  { text: 'loss of smell taste cough sneezing mild fever covid', label: 'respiratory_distress' },
  { text: 'இருமல் சளி தொண்டை வலி மூச்சு திணறல்', label: 'respiratory_distress' },
  { text: 'irumal sali thondai vali cough cold', label: 'respiratory_distress' },
  { text: 'खांसी जुकाम गले में खराश सांस की तकलीफ', label: 'respiratory_distress' },
  { text: 'దగ్గు జలుబు గొంతు నొప్పి', label: 'respiratory_distress' },

  // Febrile Illness / Dengue / Typhoid / Malaria
  { text: 'high fever since yesterday body aches chills shivering', label: 'febrile_illness' },
  { text: 'temperature 102 fever fatigue headache sweating', label: 'febrile_illness' },
  { text: 'viral fever dengue suspicion joint pain eye pain', label: 'febrile_illness' },
  { text: 'low grade fever for 3 days sore muscles weakness', label: 'febrile_illness' },
  { text: 'pain behind eyes breakbone joint pain rash high fever dengue', label: 'febrile_illness' },
  { text: 'intermittent rigors shivering sweating malaria typhoid fever', label: 'febrile_illness' },
  { text: 'காய்ச்சல் குளிர் உடல் வலி', label: 'febrile_illness' },
  { text: 'kaichal udambu vali fever chills', label: 'febrile_illness' },
  { text: 'तेज बुखार ठंड लगना शरीर में दर्द', label: 'febrile_illness' },
  { text: 'bukhar thand body pain fever', label: 'febrile_illness' },
  { text: 'జ్వరం చలి ఒళ్ళు నొప్పులు', label: 'febrile_illness' },
  { text: 'പനി വിറയൽ ശരീരവേദന', label: 'febrile_illness' },
  { text: 'ಜ್ವರ ಚಳಿ ಮೈಕೈ ನೋವು', label: 'febrile_illness' },

  // Acute Abdomen / GI / Appendicitis / GERD
  { text: 'severe stomach pain nausea vomiting abdominal cramps', label: 'acute_abdomen' },
  { text: 'lower right belly pain sharp tenderness appendicitis', label: 'acute_abdomen' },
  { text: 'diarrhea loose motion dehydration acidity heartburn', label: 'acute_abdomen' },
  { text: 'bloating indigestion burning stomach pain after eating', label: 'acute_abdomen' },
  { text: 'acid reflux sour taste upper stomach burning gerd', label: 'acute_abdomen' },
  { text: 'food poisoning watery stool cramps throwing up fever', label: 'acute_abdomen' },
  { text: 'வயிற்று வலி வாந்தி குமட்டல் வயிற்றுப்போக்கு', label: 'acute_abdomen' },
  { text: 'vayiru vali vandhi stomach pain nausea', label: 'acute_abdomen' },
  { text: 'पेट में तेज दर्द उल्टी दस्त जी मिचलाना', label: 'acute_abdomen' },
  { text: 'pet dard ulti loose motion acidity', label: 'acute_abdomen' },
  { text: 'కడుపు నొప్పి వాంతులు విరేచనాలు', label: 'acute_abdomen' },

  // Headache / Migraine / Hypertensive / Vertigo
  { text: 'severe headache throbbing migraine sensitivity to light', label: 'hypertensive_headache' },
  { text: 'headache for hours neck tension high blood pressure dizziness', label: 'hypertensive_headache' },
  { text: 'pounding head pain blurred vision nausea morning headache', label: 'hypertensive_headache' },
  { text: 'room spinning vertigo dizziness nausea inner ear balance', label: 'hypertensive_headache' },
  { text: 'high bp systolic 180 headache nosebleed blurry eyes', label: 'hypertensive_headache' },
  { text: 'தலைவலி மயக்கம் தலைச்சுற்றல்', label: 'hypertensive_headache' },
  { text: 'thalai vali migraine headache', label: 'hypertensive_headache' },
  { text: 'सिर में तेज दर्द चक्कर माइग्रेन', label: 'hypertensive_headache' },
  { text: 'sir dard chakkar high bp headache', label: 'hypertensive_headache' },
  { text: 'తలనొప్పి మైగ్రేన్', label: 'hypertensive_headache' },

  // Dermatologic / Wound / Allergy / Anaphylaxis
  { text: 'skin rash itching redness hives allergic reaction', label: 'dermatologic_allergy' },
  { text: 'deep cut bleeding wound laceration scrape injury', label: 'dermatologic_allergy' },
  { text: 'burn blister swelling insect bite skin inflammation', label: 'dermatologic_allergy' },
  { text: 'lip swelling tongue swelling throat closing hives anaphylaxis', label: 'dermatologic_allergy' },
  { text: 'warm red painful swollen skin cellulitis wound pus', label: 'dermatologic_allergy' },
  { text: 'சொறி அரிப்பு சிவப்பு தடிப்பு காயம் ரத்தம்', label: 'dermatologic_allergy' },
  { text: 'त्वचा पर चकत्ते खुजली कट जलन घाव', label: 'dermatologic_allergy' },

  // Musculoskeletal / Trauma
  { text: 'back pain muscle strain sprained ankle joint swelling', label: 'musculoskeletal_injury' },
  { text: 'knee pain neck stiffness fall shoulder injury leg cramp', label: 'musculoskeletal_injury' },
  { text: 'unable to walk twisted ankle sharp bone pain', label: 'musculoskeletal_injury' },
  { text: 'lower back ache radiating leg numbness muscle spasm', label: 'musculoskeletal_injury' },
  { text: 'முதுகு வலி கால் வலி சுளுக்கு மூட்டு வலி', label: 'musculoskeletal_injury' },
  { text: 'कमर दर्द मोच घुटने में दर्द', label: 'musculoskeletal_injury' },

  // Urinary / Renal
  { text: 'burning urination frequent urine uti flank back pain', label: 'urinary_infection' },
  { text: 'painful peeing cloudy urine lower pelvic discomfort', label: 'urinary_infection' },
  { text: 'severe flank pain radiating groin blood in urine kidney stone', label: 'urinary_infection' },
  { text: 'சிறுநீர் கழிக்கும் போது எரிச்சல்', label: 'urinary_infection' },
  { text: 'पेशाब में जलन दर्द', label: 'urinary_infection' }
];

// Feature vectors for Logistic Regression Risk Scorer:
// [ageNorm (age/100), highCondCountNorm (count/4), medCondCountNorm (count/3), hasEmergency (0|1), severityNorm (0..1), criticalSymptomFlag (0|1)] -> label: 1 (HIGH risk escalation) | 0 (LOW/MED)
const RISK_TRAINING_VECTORS = [
  { x: [0.45, 0.75, 0.0, 1, 0.9, 1], y: 1 },
  { x: [0.68, 0.50, 0.0, 1, 0.8, 1], y: 1 },
  { x: [0.55, 0.50, 0.33, 0, 0.85, 1], y: 1 },
  { x: [0.72, 0.25, 0.0, 0, 0.7, 1], y: 1 },
  { x: [0.35, 0.0, 0.0, 1, 0.7, 1], y: 1 },
  { x: [0.50, 0.50, 0.0, 0, 0.9, 1], y: 1 },
  { x: [0.60, 0.25, 0.33, 1, 0.6, 0], y: 1 },
  { x: [0.40, 0.25, 0.0, 0, 0.95, 1], y: 1 },
  { x: [0.75, 0.75, 0.0, 1, 0.5, 0], y: 1 },
  { x: [0.28, 0.0, 0.0, 0, 0.95, 1], y: 1 },
  { x: [0.48, 0.50, 0.0, 1, 0.4, 0], y: 1 },
  { x: [0.66, 0.0, 0.33, 0, 0.8, 1], y: 1 },
  { x: [0.25, 0.0, 0.0, 0, 0.2, 0], y: 0 },
  { x: [0.30, 0.0, 0.33, 0, 0.3, 0], y: 0 },
  { x: [0.22, 0.0, 0.0, 0, 0.4, 0], y: 0 },
  { x: [0.38, 0.0, 0.0, 0, 0.5, 0], y: 0 },
  { x: [0.42, 0.0, 0.33, 0, 0.35, 0], y: 0 },
  { x: [0.19, 0.0, 0.0, 0, 0.25, 0], y: 0 },
  { x: [0.33, 0.25, 0.0, 0, 0.2, 0], y: 0 },
  { x: [0.45, 0.0, 0.0, 0, 0.45, 0], y: 0 },
  { x: [0.29, 0.0, 0.33, 0, 0.4, 0], y: 0 },
  { x: [0.52, 0.0, 0.33, 0, 0.35, 0], y: 0 },
  { x: [0.31, 0.0, 0.0, 0, 0.15, 0], y: 0 },
  { x: [0.27, 0.0, 0.0, 0, 0.30, 0], y: 0 }
];

const MULTILINGUAL_SYMPTOM_LEXICON = {
  // Tamil
  'காய்ச்சல்': 'fever', 'நெஞ்சு': 'chest', 'வலி': 'pain', 'மூச்சு': 'breathing', 'திணறல்': 'difficulty',
  'வயிற்று': 'stomach', 'வாந்தி': 'vomiting', 'தலைவலி': 'headache', 'மயக்கம்': 'dizzy', 'சர்க்கரை': 'blood sugar',
  'இருமல்': 'cough', 'சளி': 'cold', 'தொண்டை': 'throat', 'சொறி': 'rash', 'ரத்தம்': 'bleeding',
  // Hindi
  'बुखार': 'fever', 'सीने': 'chest', 'दर्द': 'pain', 'सांस': 'breathing', 'पेट': 'stomach',
  'उल्टी': 'vomiting', 'दस्त': 'diarrhea', 'सिर': 'head', 'चक्कर': 'dizzy', 'शुगर': 'blood sugar',
  'खांसी': 'cough', 'जुकाम': 'cold', 'खुजली': 'itching', 'पसीना': 'sweating',
  // Telugu
  'జ్వరం': 'fever', 'ఛాతీ': 'chest', 'నొప్పి': 'pain', 'శ్వాస': 'breathing', 'కడుపు': 'stomach',
  'వాంతులు': 'vomiting', 'తలనొప్పి': 'headache', 'దగ్గు': 'cough',
  // Malayalam
  'പനി': 'fever', 'നെഞ്ചുവേദന': 'chest pain', 'ശ്വാസംമുട്ടൽ': 'breathing difficulty',
  // Kannada
  'ಜ್ವರ': 'fever', 'ಎದೆ': 'chest', 'ನೋವು': 'pain', 'ಉಸಿರಾಟದ': 'breathing'
};

const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', label: 'English (India)', native: 'English' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்' },
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ' }
];

module.exports = {
  CLINICAL_TRAINING_SAMPLES,
  RISK_TRAINING_VECTORS,
  MULTILINGUAL_SYMPTOM_LEXICON,
  SUPPORTED_LANGUAGES
};
