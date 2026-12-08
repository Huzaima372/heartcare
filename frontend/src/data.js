// Feature schema of the saved pipeline (UCI Cleveland coding).

export const DEFAULTS = {
  age: 54, sex: 1, cp: 1, trestbps: 120, chol: 233, fbs: 0,
  restecg: 2, thalach: 150, exang: 1, oldpeak: 1.2, slope: 1, ca: 0, thal: 3,
};

// Two real rows from processed.cleveland.data
export const SAMPLES = {
  low: { age: 41, sex: 0, cp: 2, trestbps: 130, chol: 204, fbs: 0, restecg: 2, thalach: 172, exang: 0, oldpeak: 1.4, slope: 1, ca: 0, thal: 3 },
  high: { age: 67, sex: 1, cp: 4, trestbps: 160, chol: 286, fbs: 0, restecg: 2, thalach: 108, exang: 1, oldpeak: 1.5, slope: 2, ca: 3, thal: 3 },
};

export const OPTIONS = {
  sex: [[1, 'Male'], [0, 'Female']],
  cp: [[1, 'Typical angina'], [2, 'Atypical angina'], [3, 'Non-anginal pain'], [4, 'Asymptomatic']],
  fbs: [[0, 'No'], [1, 'Yes']],
  restecg: [[0, 'Normal'], [1, 'ST-T wave abnormality'], [2, 'Left ventricular hypertrophy']],
  exang: [[0, 'No'], [1, 'Yes']],
  slope: [[1, 'Upsloping'], [2, 'Flat'], [3, 'Downsloping']],
  ca: [[0, '0 vessels'], [1, '1 vessel'], [2, '2 vessels'], [3, '3 vessels']],
  thal: [[3, 'Normal'], [6, 'Fixed defect'], [7, 'Reversible defect']],
};

// key, label, unit, min, max, step, hint
export const NUMERIC = {
  age: ['Age', 'years', 1, 120, 1, ''],
  trestbps: ['Resting blood pressure', 'mm Hg', 50, 260, 1, 'Systolic, at rest'],
  chol: ['Serum cholesterol', 'mg/dL', 50, 700, 1, ''],
  thalach: ['Maximum heart rate', 'bpm', 50, 260, 1, 'Achieved during exercise test'],
  oldpeak: ['ST depression', 'mm', 0, 10, 0.1, 'Exercise relative to rest (oldpeak)'],
};

export const SELECT_LABELS = {
  sex: ['Sex', ''],
  cp: ['Chest pain type', ''],
  fbs: ['Fasting blood sugar > 120 mg/dL', ''],
  restecg: ['Resting ECG', ''],
  exang: ['Exercise-induced angina', ''],
  slope: ['Slope of peak exercise ST', ''],
  ca: ['Major vessels (fluoroscopy)', 'Coloured by fluoroscopy'],
  thal: ['Thallium stress test', ''],
};

export const GROUPS = [
  { title: 'Patient profile', icon: 'users', fields: ['age', 'sex'] },
  { title: 'Vitals & lab results', icon: 'activity', fields: ['trestbps', 'chol', 'fbs', 'restecg'] },
  { title: 'Symptoms & exercise test', icon: 'heart', fields: ['cp', 'exang', 'thalach', 'oldpeak', 'slope'] },
  { title: 'Imaging', icon: 'chart', fields: ['ca', 'thal'] },
];

export const FEATURE_LABELS = {
  thal: 'Thallium test', cp: 'Chest pain', ca: 'Major vessels', oldpeak: 'ST depression', thalach: 'Max heart rate',
  age: 'Age', chol: 'Cholesterol', slope: 'ST slope', trestbps: 'Resting BP', exang: 'Exercise angina',
  sex: 'Sex', restecg: 'Resting ECG', fbs: 'Fasting sugar',
};

export const FALLBACK_METRICS = {
  accuracy: 0.8852459016, precision: 0.9032258065, recall: 0.875, f1: 0.8888888889,
  confusion_matrix: [[26, 3], [4, 28]], n_samples: 303, test_samples: 61, n_estimators: 200,
};

export function validate(form) {
  const errors = {};
  for (const [key, [label, , min, max]] of Object.entries(NUMERIC)) {
    const raw = form[key];
    if (raw === '' || raw === null || raw === undefined) { errors[key] = 'Required'; continue; }
    const n = Number(raw);
    if (!Number.isFinite(n)) errors[key] = 'Enter a number';
    else if (n < min || n > max) errors[key] = `${label} must be between ${min} and ${max}`;
  }
  return errors;
}
