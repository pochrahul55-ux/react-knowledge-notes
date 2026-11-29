import { useState } from 'react';
import Icon from './Icon';

export default function AuthScreen({ onAuthenticate }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await onAuthenticate({ mode, email: email.trim(), password });
      if (result?.message) setMessage(result.message);
    } catch (authError) {
      setError(authError.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand-mark auth-mark"><Icon name="book" size={24} /></div>
        <span className="eyebrow">FIELDNOTES · REACT LIBRARY</span>
        <h1>Your notes, wherever you learn.</h1>
        <p className="auth-intro">Sign in to sync your React learning library across your devices.</p>

        <div className="auth-tabs" role="tablist" aria-label="Authentication options">
          <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'active' : ''} onClick={() => { setMode('signin'); setMessage(''); setError(''); }}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setMessage(''); setError(''); }}>Create account</button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field-label" htmlFor="auth-email">Email address</label>
          <input id="auth-email" className="text-field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@example.com" />
          <label className="field-label" htmlFor="auth-password">Password</label>
          <input id="auth-password" className="text-field" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} placeholder="At least 6 characters" />
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-success" role="status">{message}</p>}
          <button className="button-primary auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to your notes' : 'Create your account'}
            {!busy && <Icon name="arrow" size={16} />}
          </button>
        </form>
        <p className="auth-footnote">Your notes are private to your account. You can export a JSON backup from the library at any time.</p>
      </div>
      <div className="auth-art" aria-hidden="true">
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
        <div className="art-paper">
          <div className="paper-top"><span /><span /><span /></div>
          <div className="paper-label">LEARNING NOTES / 001</div>
          <div className="paper-title">React, made<br />understandable.</div>
          <div className="paper-line wide" /><div className="paper-line" /><div className="paper-line short" />
          <div className="paper-code"><span>const</span> mentalModel = <b>'clarity'</b>;</div>
          <div className="paper-line wide" /><div className="paper-line short" />
        </div>
        <p className="art-caption">A calm place to collect what you learn.</p>
      </div>
    </main>
  );
}