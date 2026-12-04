import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { Shield, Lock, Mail, User, Home, ArrowRight, Check } from 'lucide-react';
import FaceCaptureInput from './FaceCaptureInput';

export default function AuthPage() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [homeName, setHomeName] = useState('');
  const [faceCapture, setFaceCapture] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup({
          name,
          email,
          password,
          homeName,
          profilePhoto: faceCapture?.previewDataUrl || '',
          faceDescriptor: faceCapture?.descriptor || undefined,
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    if (!import.meta.env.DEV) return;
    setEmail('admin@homeguard.io');
    setPassword('admin123');
    setError('');
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo-icon">
            <Shield size={32} />
          </div>
          <h1>Face<span className="brand-accent">Guard</span> AI</h1>
          <p className="auth-subtitle">
            Smart Home Security & Family Activity Monitoring System
          </p>
        </div>

        <div className="auth-tabs">
          <button
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Sign In
          </button>
          <button
            className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => { setMode('signup'); setError(''); }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="auth-error-banner">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <>
              <div className="input-group">
                <label>Full Name</label>
                <div className="input-with-icon">
                  <User size={18} className="field-icon" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Suneeth Reddy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>

              <div className="input-group">
                <label>Home / Residence Name</label>
                <div className="input-with-icon">
                  <Home size={18} className="field-icon" />
                  <input
                    type="text"
                    placeholder="e.g. Reddy Residence"
                    value={homeName}
                    onChange={(e) => setHomeName(e.target.value)}
                  />
                </div>
              </div>

              <FaceCaptureInput
                value={faceCapture}
                onChange={setFaceCapture}
                label="Owner Face Biometrics (128-d Vector)"
                hint="Capture via webcam or upload a photo to match your face on live cameras."
              />
            </>
          )}

          <div className="input-group">
            <label>Email Address</label>
            <div className="input-with-icon">
              <Mail size={18} className="field-icon" />
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="input-group">
            <label>Password</label>
            <div className="input-with-icon">
              <Lock size={18} className="field-icon" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block auth-submit-btn"
            disabled={loading}
          >
            {loading ? (
              'Authenticating...'
            ) : mode === 'login' ? (
              <>Sign In to Security Hub <ArrowRight size={16} /></>
            ) : (
              <>Create Secure Account <Check size={16} /></>
            )}
          </button>
        </form>

        {import.meta.env.DEV && mode === 'login' && (
          <div className="demo-credentials-box">
            <div className="demo-header">
              <span>⚡ Quick Demo Credentials (Dev Only)</span>
              <button type="button" className="btn-link" onClick={handleFillDemo}>
                Auto-fill
              </button>
            </div>
            <code>admin@homeguard.io / admin123</code>
          </div>
        )}
      </div>
    </div>
  );
}
