import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { API_URL, getHealth, getModelInfo, predict } from './api';
import {
  DEFAULTS, SAMPLES, OPTIONS, NUMERIC, SELECT_LABELS, GROUPS, FEATURE_LABELS, FALLBACK_METRICS, validate,
} from './data';

const PAGES = [['home', 'Home'], ['predict', 'Predict'], ['about', 'About'], ['features', 'Features'], ['analytics', 'Analytics'], ['contact', 'Contact']];
const HISTORY_KEY = 'heartcare_history';
const pct = (v, d = 1) => `${(Number(v) * 100).toFixed(d)}%`;

/* ------------------------------------------------------------------ icons */
const PATHS = {
  heart: 'M20.8 8.6c0 5.5-8.8 10.9-8.8 10.9S3.2 14.1 3.2 8.6A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4Z',
  chart: 'M4 19V5m0 14h16M8 16l3-4 3 2 4-6',
  info: 'M12 17v-5m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  shield: 'M12 3l7 3v5c0 4.7-3 8.5-7 10-4-1.5-7-5.3-7-10V6l7-3Z',
  bolt: 'm13 2-9 11h7l-1 9 9-12h-7l1-8Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7a3 3 0 0 1 0 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6 6 18',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
  activity: 'M3 12h4l2-7 5 14 2-7h5',
  alert: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  refresh: 'M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  github: 'M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21',
};
function Icon({ name, className = 'icon' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] || PATHS.info} />
    </svg>
  );
}

/* ------------------------------------------------------------------ hooks */
function useHashPage() {
  const read = () => {
    const id = window.location.hash.replace(/^#\/?/, '');
    return PAGES.some(([p]) => p === id) ? id : 'home';
  };
  const [page, setPage] = useState(read);
  useEffect(() => {
    const onHash = () => { setPage(read()); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const navigate = useCallback((id) => {
    if (id === read()) window.scrollTo({ top: 0, behavior: 'smooth' });
    window.location.hash = id === 'home' ? '/' : `/${id}`;
  }, []);
  return [page, navigate];
}

function loadHistory() {
  try {
    const v = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function saveHistory(items) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(items)); } catch { /* storage blocked */ }
}

/* ------------------------------------------------------------------ app */
function App() {
  const [page, navigate] = useHashPage();
  const [apiStatus, setApiStatus] = useState({ state: 'checking' });
  const [meta, setMeta] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [mobile, setMobile] = useState(false);

  // Health check with retries (the free Render instance may be asleep).
  useEffect(() => {
    let cancelled = false;
    let timer;
    const check = async (attempt = 0) => {
      try {
        const h = await getHealth();
        if (cancelled) return;
        setApiStatus(h.model_loaded ? { state: 'online' } : { state: 'degraded', error: h.error });
        if (h.model_loaded) getModelInfo().then((m) => !cancelled && setMeta(m)).catch(() => {});
      } catch (err) {
        if (cancelled) return;
        setApiStatus({ state: attempt < 4 ? 'waking' : 'offline', error: err.message });
        if (attempt < 4) timer = setTimeout(() => check(attempt + 1), 8000);
      }
    };
    check();
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  const metrics = { ...FALLBACK_METRICS, ...(meta?.metrics || {}) };
  const features = meta?.feature_importance || [];

  const go = (id) => { setMobile(false); navigate(id); };
  const addHistory = (item) => setHistory((h) => { const next = [item, ...h].slice(0, 100); saveHistory(next); return next; });
  const clearHistory = () => { saveHistory([]); setHistory([]); };

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/" onClick={() => setMobile(false)}>
          <span className="brand-mark"><Icon name="heart" /></span>
          <span><b>HeartCare <em>AI</em></b><small>Heart Disease Prediction System</small></span>
        </a>
        <nav className={mobile ? 'nav open' : 'nav'} aria-label="Main">
          {PAGES.map(([id, label]) => (
            <a key={id} href={id === 'home' ? '#/' : `#/${id}`} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => setMobile(false)}>{label}</a>
          ))}
        </nav>
        <div className="top-actions">
          <ApiPill status={apiStatus} />
          <button className="primary small" onClick={() => go('predict')}>Get Started <Icon name="arrow" /></button>
        </div>
        <button className="mobile-toggle" aria-label={mobile ? 'Close menu' : 'Open menu'} aria-expanded={mobile} onClick={() => setMobile(!mobile)}>
          <Icon name={mobile ? 'close' : 'menu'} />
        </button>
      </header>

      {page === 'home' && <Home navigate={go} metrics={metrics} />}
      {page === 'predict' && <Predict apiStatus={apiStatus} onResult={addHistory} navigate={go} />}
      {page === 'analytics' && <Analytics metrics={metrics} features={features} history={history} clearHistory={clearHistory} navigate={go} />}
      {page === 'features' && <Features navigate={go} />}
      {page === 'about' && <About metrics={metrics} />}
      {page === 'contact' && <Contact navigate={go} apiStatus={apiStatus} />}

      <footer>
        <span>© {new Date().getFullYear()} HeartCare AI · Educational use only — not a medical device</span>
        <span>React + FastAPI + scikit-learn</span>
        <ApiPill status={apiStatus} plain />
      </footer>
    </div>
  );
}

function ApiPill({ status, plain }) {
  const map = {
    checking: ['wait', 'Connecting…'],
    waking: ['wait', 'Waking server…'],
    online: ['ok', 'API online'],
    degraded: ['err', 'Model not loaded'],
    offline: ['err', 'API offline'],
  };
  const [cls, text] = map[status.state] || map.checking;
  return <span className={`${plain ? 'status' : 'pill-status'} ${cls}`} title={status.error || text}><i />{text}</span>;
}

/* ------------------------------------------------------------------ home */
function HeroArt({ metrics }) {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="orb" />
      <svg className="hero-heart" viewBox="0 0 240 220">
        <defs>
          <linearGradient id="hg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff6b6b" />
            <stop offset="1" stopColor="#c81e2b" />
          </linearGradient>
        </defs>
        <path d="M120 206S14 140 14 70A52 52 0 0 1 120 46a52 52 0 0 1 106 24c0 70-106 136-106 136Z" fill="url(#hg)" />
        <path d="M58 52c10-12 30-14 42-4" stroke="#fff" strokeOpacity=".45" strokeWidth="9" strokeLinecap="round" fill="none" />
      </svg>
      <svg className="hero-ecg" viewBox="0 0 600 120" preserveAspectRatio="none">
        <path d="M0 60h30l14-26 16 56 18-70 16 62 10-22h392l10-22 16 62 18-70 16 56 14-26h30" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="floating-card accuracy">
        <span className="circle-icon"><Icon name="heart" /></span>
        <div><small>Model accuracy</small><strong>{pct(metrics.accuracy)}</strong></div>
      </div>
      <div className="floating-card risk">
        <small>Risk assessment</small>
        <strong>Instant result</strong>
        <div className="meter"><span /></div>
      </div>
    </div>
  );
}

function Home({ navigate, metrics }) {
  return (
    <main>
      <section className="hero section">
        <div className="hero-copy">
          <span className="eyebrow"><Icon name="activity" /> AI Powered Healthcare</span>
          <h1>Heart Disease<br /><span>Prediction System</span></h1>
          <p>An intelligent machine learning system that analyzes patient health data to estimate heart disease risk and support early clinical assessment.</p>
          <div className="actions">
            <button className="primary" onClick={() => navigate('predict')}>Start Prediction <Icon name="arrow" /></button>
            <button className="secondary" onClick={() => navigate('about')}>Learn More <Icon name="info" /></button>
          </div>
          <div className="trust-row">
            <div><Icon name="shield" /><b>Secure &amp; private</b><small>Nothing is stored on the server</small></div>
            <div><Icon name="bolt" /><b>Fast &amp; accurate</b><small>Random Forest model</small></div>
            <div><Icon name="users" /><b>User friendly</b><small>Simple patient form</small></div>
          </div>
        </div>
        <HeroArt metrics={metrics} />
      </section>

      <section className="stats section">
        <Stat icon="chart" value={metrics.n_samples ?? 303} label="Dataset samples" />
        <Stat icon="users" value="13" label="Clinical features" />
        <Stat icon="shield" value={pct(metrics.accuracy)} label="Test accuracy" />
        <Stat icon="bolt" value={metrics.n_estimators ?? 200} label="Random Forest trees" />
      </section>

      <section className="dark-section">
        <div className="section">
          <div className="section-head center">
            <span className="eyebrow dark">Why choose our system?</span>
            <h2>Machine learning, presented simply.</h2>
            <p>Built on the exact preprocessing and Random Forest pipeline saved from the notebook.</p>
          </div>
          <div className="feature-grid">
            <Feature icon="activity" title="AI powered" text="A scikit-learn Random Forest classifier processes the 13 clinical inputs." />
            <Feature icon="chart" title="Comprehensive" text="Numeric, binary and categorical features use the notebook's preprocessing pipeline." />
            <Feature icon="bolt" title="Instant results" text="The FastAPI endpoint returns a prediction and probability in milliseconds." />
            <Feature icon="shield" title="Transparent" text="Model metrics and feature importance are available on the Analytics page." />
          </div>
        </div>
      </section>

      <section className="section split">
        <div>
          <span className="eyebrow">Simple workflow</span>
          <h2>From patient data to a clear risk result.</h2>
          <p className="lead">Enter the same clinical variables used by the trained pipeline. The backend runs the saved model and returns the predicted class with its probability.</p>
          <button className="text-btn" onClick={() => navigate('predict')}>Run a prediction <Icon name="arrow" /></button>
        </div>
        <div className="steps">
          <Step n="01" title="Enter data" text="Provide age, vitals, symptoms and test results." />
          <Step n="02" title="Preprocess" text="The saved pipeline scales and encodes the values exactly as in training." />
          <Step n="03" title="Predict" text="The Random Forest returns low or high risk with a probability." />
        </div>
      </section>
    </main>
  );
}
const Stat = ({ icon, value, label }) => <div className="stat"><span className="stat-icon"><Icon name={icon} /></span><div><strong>{value}</strong><small>{label}</small></div></div>;
const Feature = ({ icon, title, text }) => <article className="feature"><span><Icon name={icon} /></span><h3>{title}</h3><p>{text}</p></article>;
const Step = ({ n, title, text }) => <div className="step"><b>{n}</b><div><h3>{title}</h3><p>{text}</p></div></div>;

/* ------------------------------------------------------------------ predict */
function Field({ name, value, error, onChange }) {
  const id = `f-${name}`;
  if (OPTIONS[name]) {
    const [label, hint] = SELECT_LABELS[name];
    return (
      <label className="field" htmlFor={id}>
        <span className="field-label">{label}</span>
        <select id={id} value={value} onChange={(e) => onChange(name, Number(e.target.value))}>
          {OPTIONS[name].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {hint && <small className="hint">{hint}</small>}
      </label>
    );
  }
  const [label, unit, min, max, step, hint] = NUMERIC[name];
  return (
    <label className={`field${error ? ' has-error' : ''}`} htmlFor={id}>
      <span className="field-label">{label}</span>
      <div className="input-wrap">
        <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={value}
          aria-invalid={!!error} onChange={(e) => onChange(name, e.target.value)} />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {error ? <small className="error-text">{error}</small> : hint ? <small className="hint">{hint}</small> : <small className="hint">{min}–{max}</small>}
    </label>
  );
}

function Gauge({ value, high }) {
  // semicircle gauge, value = % chance of heart disease
  const r = 80, c = Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg className="gauge" viewBox="0 0 200 116" role="img" aria-label={`${v}% chance of heart disease`}>
      <path d="M20 100a80 80 0 0 1 160 0" className="gauge-track" />
      <path d="M20 100a80 80 0 0 1 160 0" className={high ? 'gauge-fill high' : 'gauge-fill low'} strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      <text x="100" y="92" textAnchor="middle" className="gauge-value">{v}<tspan dx="2" className="gauge-unit">%</tspan></text>
    </svg>
  );
}

function Predict({ apiStatus, onResult, navigate }) {
  const [form, setForm] = useState(DEFAULTS);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const resultRef = useRef(null);

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => { const n = { ...e }; delete n[key]; return n; });
  };
  const load = (values) => { setForm(values); setErrors({}); setResult(null); };

  async function submit(e) {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    const invalid = Object.keys(errs);
    if (invalid.length) {
      setResult({ error: 'Please fix the highlighted fields.' });
      const el = document.getElementById(`f-${invalid[0]}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
      return;
    }

    const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)]));
    setLoading(true); setSlow(false); setResult(null);
    const slowTimer = setTimeout(() => setSlow(true), 6000);
    try {
      const data = await predict(payload);
      setResult({ ...data, input: payload });
      onResult({ ...data, input: payload, createdAt: new Date().toISOString() });
    } catch (err) {
      if (err.fields) setErrors((p) => ({ ...p, ...err.fields }));
      setResult({ error: err.message });
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
      // bring the result into view on small screens
      if (window.matchMedia('(max-width: 1050px)').matches) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }

  const high = result?.prediction === 1;
  return (
    <main className="page section">
      <div className="page-title">
        <span className="eyebrow">New prediction</span>
        <h1>Heart disease risk assessment</h1>
        <p>Enter the 13 clinical features used by the trained Random Forest pipeline.</p>
      </div>

      {apiStatus.state === 'degraded' && <div className="banner err"><Icon name="alert" /> The API is online but the model is not loaded: {apiStatus.error}</div>}
      {apiStatus.state === 'offline' && <div className="banner err"><Icon name="alert" /> Cannot reach the API at <code>{API_URL}</code>. Check <code>VITE_API_URL</code>.</div>}

      <div className="predict-layout">
        <form className="form-card" onSubmit={submit} noValidate>
          <div className="form-toolbar">
            <span>Load example:</span>
            <button type="button" className="chip" onClick={() => load(SAMPLES.low)}>Low-risk patient</button>
            <button type="button" className="chip" onClick={() => load(SAMPLES.high)}>High-risk patient</button>
          </div>
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="form-group">
              <legend><Icon name={g.icon} /> {g.title}</legend>
              <div className="form-grid">
                {g.fields.map((k) => <Field key={k} name={k} value={form[k]} error={errors[k]} onChange={update} />)}
              </div>
            </fieldset>
          ))}
          <div className="form-actions">
            <button type="button" className="secondary" onClick={() => load(DEFAULTS)}><Icon name="refresh" /> Reset</button>
            <button type="submit" className="primary" disabled={loading}>
              {loading ? <><span className="spinner" /> Analyzing…</> : <>Predict Heart Disease <Icon name="arrow" /></>}
            </button>
          </div>
          {slow && loading && <p className="notice">The server is waking up — the first request can take up to a minute.</p>}
          <p className="disclaimer">Educational decision-support demo only. This model is not a medical diagnosis and does not replace a qualified clinician.</p>
        </form>

        <aside ref={resultRef} className={`result-card${result && !result.error ? ' ready' : ''}`} aria-live="polite">
          {loading ? (
            <div className="result-empty"><span className="result-icon neutral"><span className="spinner dark" /></span><h2>Analyzing…</h2><p>Running the saved Random Forest model.</p></div>
          ) : result?.error ? (
            <div className="result-empty">
              <span className="result-icon danger"><Icon name="alert" /></span>
              <h2>Unable to predict</h2>
              <p>{result.error}</p>
            </div>
          ) : result ? (
            <>
              <span className={high ? 'risk-badge high' : 'risk-badge low'}><Icon name={high ? 'alert' : 'check'} /> {result.risk}</span>
              <Gauge value={result.probability} high={high} />
              <p className="gauge-caption">Estimated chance of heart disease</p>
              <div className="prob-bars">
                <div><span>Heart disease</span><b>{result.probability}%</b><i><em className="high" style={{ width: `${result.probability}%` }} /></i></div>
                <div><span>No heart disease</span><b>{result.low_risk_probability}%</b><i><em style={{ width: `${result.low_risk_probability}%` }} /></i></div>
              </div>
              <dl className="result-meta">
                <div><dt>Model confidence</dt><dd>{result.confidence}%</dd></div>
                <div><dt>Processing time</dt><dd>{result.processing_time_ms} ms</dd></div>
              </dl>
              <div className={`recommendation ${high ? 'high' : ''}`}>
                <Icon name="shield" />
                <div>
                  <b>{high ? 'Consider a clinical review' : 'Keep up healthy habits'}</b>
                  <p>{high
                    ? 'The model found a pattern associated with heart disease. Please discuss these results with a qualified healthcare professional.'
                    : 'The model did not find a high-risk pattern. This is an educational estimate — regular check-ups are still recommended.'}</p>
                </div>
              </div>
              <button className="text-btn" onClick={() => navigate('analytics')}>View session history <Icon name="arrow" /></button>
            </>
          ) : (
            <div className="result-empty">
              <span className="result-icon neutral"><Icon name="heart" /></span>
              <h2>Prediction result</h2>
              <p>Complete the form and run the model to see the estimated risk here.</p>
              <div className="empty-result"><Icon name="activity" /> Ready for analysis</div>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ analytics */
function Analytics({ metrics, features, history, clearHistory, navigate }) {
  const max = Math.max(...features.map((x) => x.importance), 0.01);
  const cm = metrics.confusion_matrix || FALLBACK_METRICS.confusion_matrix;
  const high = history.filter((x) => x.prediction === 1).length;
  return (
    <main className="page section">
      <div className="page-title">
        <span className="eyebrow">Analytics</span>
        <h1>Model performance &amp; session insights</h1>
        <p>Evaluation values come from the notebook's test split. Session counts are generated locally from your predictions.</p>
      </div>
      <div className="metric-grid">
        <Metric title="Accuracy" value={pct(metrics.accuracy, 2)} />
        <Metric title="Precision" value={pct(metrics.precision, 2)} />
        <Metric title="Recall" value={pct(metrics.recall, 2)} />
        <Metric title="F1 score" value={pct(metrics.f1, 2)} />
      </div>
      <div className="analytics-grid">
        <section className="panel">
          <h2>Confusion matrix</h2>
          <p className="muted">Test set: {metrics.test_samples ?? 61} patients</p>
          <div className="matrix">
            <div />
            <b>Predicted no</b><b>Predicted yes</b>
            <b>Actual no</b><strong className="good">{cm[0][0]}</strong><strong className="bad">{cm[0][1]}</strong>
            <b>Actual yes</b><strong className="bad">{cm[1][0]}</strong><strong className="good">{cm[1][1]}</strong>
          </div>
        </section>
        <section className="panel">
          <h2>Feature importance</h2>
          <p className="muted">Grouped across one-hot encoded categories.</p>
          {features.length ? (
            <div className="bars">
              {features.map((f) => (
                <div className="bar" key={f.feature}>
                  <span>{FEATURE_LABELS[f.feature] || f.feature}</span>
                  <i><em style={{ width: `${(f.importance / max) * 100}%` }} /></i>
                  <b>{f.importance.toFixed(3)}</b>
                </div>
              ))}
            </div>
          ) : <p className="muted empty-note">Connect to the API to load feature importance.</p>}
        </section>
      </div>

      <section className="panel session">
        <div className="session-head">
          <div><h2>Your session</h2><p className="muted">Predictions are stored only in this browser.</p></div>
          <div className="session-stats">
            <span><b>{history.length}</b>Total</span>
            <span className="red"><b>{high}</b>High risk</span>
            <span className="green"><b>{history.length - high}</b>Low risk</span>
          </div>
        </div>
        {history.length ? (
          <>
            <div className="table-wrap">
              <table className="history">
                <thead><tr><th>Date</th><th>Age / Sex</th><th>BP</th><th>Chol.</th><th>Max HR</th><th>Result</th><th>Chance</th></tr></thead>
                <tbody>
                  {history.slice(0, 15).map((h, i) => (
                    <tr key={i}>
                      <td>{new Date(h.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td>{h.input ? `${h.input.age} / ${h.input.sex ? 'M' : 'F'}` : '—'}</td>
                      <td>{h.input?.trestbps ?? '—'}</td>
                      <td>{h.input?.chol ?? '—'}</td>
                      <td>{h.input?.thalach ?? '—'}</td>
                      <td><span className={h.prediction ? 'tag high' : 'tag low'}>{h.risk}</span></td>
                      <td>{h.probability}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="secondary small" onClick={clearHistory}><Icon name="trash" /> Clear history</button>
          </>
        ) : (
          <p className="muted empty-note">No predictions yet. <button className="link" onClick={() => navigate('predict')}>Run your first prediction</button></p>
        )}
      </section>
    </main>
  );
}
const Metric = ({ title, value }) => <div className="metric"><small>{title}</small><strong>{value}</strong><span>Notebook evaluation</span></div>;

/* ------------------------------------------------------------------ static pages */
function Features({ navigate }) {
  return (
    <main className="page section">
      <div className="page-title">
        <span className="eyebrow">Features</span>
        <h1>Everything needed for a clean prediction workflow.</h1>
        <p>The frontend maps friendly labels to the exact numeric feature schema used by the model.</p>
      </div>
      <div className="cards-3">
        <Feature icon="heart" title="13 clinical inputs" text="Age, sex, chest pain, blood pressure, cholesterol, fasting sugar, ECG, heart rate, exercise angina, ST depression, slope, vessels and thallium result." />
        <Feature icon="shield" title="Saved pipeline" text="The backend loads the pickled scikit-learn pipeline once, so preprocessing is identical to training." />
        <Feature icon="chart" title="Explainable analytics" text="Performance metrics and grouped Random Forest feature importance come from the model-info endpoint." />
        <Feature icon="bolt" title="FastAPI API" text="Strict input validation, health checks, model metadata and a POST prediction endpoint." />
        <Feature icon="users" title="Responsive UI" text="Works on desktop, tablet and phone, with grouped form sections and clear results." />
        <Feature icon="info" title="Safety notice" text="Results are framed as an educational risk estimate, never as a clinical diagnosis." />
      </div>
      <div className="cta">
        <div><h2>Ready to test the model?</h2><p>Open the prediction form and run your own sample.</p></div>
        <button className="primary" onClick={() => navigate('predict')}>Start Prediction <Icon name="arrow" /></button>
      </div>
    </main>
  );
}

function About({ metrics }) {
  return (
    <main className="page section">
      <div className="page-title">
        <span className="eyebrow">About</span>
        <h1>Built from the original notebook workflow.</h1>
        <p>The deployed model is the exact pipeline saved from the Jupyter notebook — nothing is retrained.</p>
      </div>
      <div className="about-grid">
        <section className="panel">
          <h2>Model pipeline</h2>
          <ol className="pipeline">
            <li><b>UCI Heart Disease dataset</b><span>303 patients (Cleveland), 13 predictive features; target = any heart disease.</span></li>
            <li><b>Missing values</b><span>Median fill for <code>ca</code> and <code>thal</code>.</span></li>
            <li><b>Preprocessing</b><span>MinMaxScaler for numeric features, passthrough for binary features, OneHotEncoder for categorical features.</span></li>
            <li><b>Classifier</b><span>RandomForestClassifier with 200 trees, random_state 42.</span></li>
            <li><b>Evaluation</b><span>80/20 train-test split, random_state 42.</span></li>
          </ol>
        </section>
        <section className="panel">
          <h2>Notebook results</h2>
          <div className="big-number">{pct(metrics.accuracy, 2)}</div>
          <p className="muted">Test accuracy</p>
          <div className="result-list">
            <span>Precision <b>{pct(metrics.precision, 2)}</b></span>
            <span>Recall <b>{pct(metrics.recall, 2)}</b></span>
            <span>F1 score <b>{pct(metrics.f1, 2)}</b></span>
          </div>
        </section>
      </div>
    </main>
  );
}

function Contact({ navigate, apiStatus }) {
  return (
    <main className="page section">
      <div className="contact-card panel">
        <span className="eyebrow">Contact</span>
        <h1>HeartCare AI</h1>
        <p>Structured for local development, GitHub version control and deployment as separate React (Vercel) and FastAPI (Render) services.</p>
        <div className="contact-grid">
          <div><b>Frontend</b><span>Vite + React</span></div>
          <div><b>Backend</b><span>FastAPI + Uvicorn</span></div>
          <div><b>ML</b><span>scikit-learn Random Forest</span></div>
          <div><b>API</b><span className="break">{API_URL}</span></div>
        </div>
        <div className="actions">
          <button className="primary" onClick={() => navigate('predict')}>Open Prediction <Icon name="arrow" /></button>
          <a className="secondary" href={`${API_URL}/docs`} target="_blank" rel="noreferrer">API docs <Icon name="info" /></a>
        </div>
        <p className="muted">API status: <ApiPill status={apiStatus} plain /></p>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
