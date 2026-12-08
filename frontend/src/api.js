// Backend URL. On Vercel set VITE_API_URL (Project → Settings → Environment Variables)
// to your Render URL, e.g. https://heartcare-ai-api.onrender.com
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').trim().replace(/\/+$/, '');

const FIELD_NAMES = {
  age: 'Age', sex: 'Sex', cp: 'Chest pain type', trestbps: 'Resting blood pressure', chol: 'Cholesterol',
  fbs: 'Fasting blood sugar', restecg: 'Resting ECG', thalach: 'Maximum heart rate', exang: 'Exercise angina',
  oldpeak: 'ST depression', slope: 'ST slope', ca: 'Major vessels', thal: 'Thallium test',
};

export class ApiError extends Error {
  constructor(message, { status = 0, fields = {} } = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request(path, { method = 'GET', body, timeout = 75000 } = {}) {
  // Render's free plan sleeps after ~15 min idle; waking up can take ~50 s.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw new ApiError('The server took too long to respond. It may be waking up — please try again.');
    throw new ApiError(`Cannot reach the API at ${API_URL}. If it is on Render's free plan it may be waking up — try again in a minute.`);
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON body */ }
  if (res.ok) return data;

  // FastAPI validation errors → readable messages per field
  if (res.status === 422 && Array.isArray(data?.detail)) {
    const fields = {};
    for (const d of data.detail) {
      const key = d.loc?.[d.loc.length - 1];
      if (key) fields[key] = d.msg.replace(/^Value error, /, '');
    }
    const list = Object.entries(fields).map(([k, m]) => `${FIELD_NAMES[k] || k}: ${m}`).join(' · ');
    throw new ApiError(list || 'Some values are invalid.', { status: 422, fields });
  }
  const detail = typeof data?.detail === 'string' ? data.detail : data?.error;
  throw new ApiError(detail || `Request failed (${res.status}).`, { status: res.status });
}

export const getHealth = () => request('/api/health', { timeout: 75000 }).catch((err) => {
  // a 503 still carries a useful body
  if (err.status === 503) return { status: 'degraded', model_loaded: false, error: err.message };
  throw err;
});
export const getModelInfo = () => request('/api/model-info');
export const predict = (payload) => request('/api/predict', { method: 'POST', body: payload });
