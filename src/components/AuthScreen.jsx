import { useState } from 'react';
import Icon from './Icon';

export default function AuthScreen({
  onAuthenticate,
  onRequestPasswordReset,
  onUpdatePassword,
  recoveryMode = false,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [view, setView] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function clearFeedback() {
    setMessage('');
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    clearFeedback();
    try {
      if (view === 'forgot') {
        const result = await onRequestPasswordReset(email.trim());
        setMessage(result?.message || 'Check your email for a password reset link.');
      } else if (recoveryMode) {
        if (newPassword !== confirmPassword) {
          throw new Error('The passwords do not match.');
        }
        const result = await onUpdatePassword(newPassword);
        setMessage(result?.message || 'Your password has been updated.');
      } else {
        const result = await onAuthenticate({ email: email.trim(), password });
        if (result?.message) setMessage(result.message);
      }
    } catch (actionError) {
      setError(actionError.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const heading = recoveryMode
    ? 'Choose a new password.'
    : view === 'forgot'
      ? 'Reset your password.'
      : 'Your notes, wherever you learn.';

  const intro = recoveryMode
    ? 'Choose a new password for your Fieldnotes account.'
    : view === 'forgot'
      ? 'Enter the email address on your account. We’ll send you a secure reset link.'
      : 'Sign in to sync your React learning library across your devices.';

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand-mark auth-mark"><Icon name="book" size={24} /></div>
        <span className="eyebrow">FIELDNOTES · REACT LIBRARY</span>
        <h1>{heading}</h1>
        <p className="auth-intro">{intro}</p>

        <form onSubmit={handleSubmit} className="auth-form">
          {!recoveryMode && (
            <>
              <label className="field-label" htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                className="text-field"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                placeholder="you@example.com"
              />
            </>
          )}

          {view === 'signin' && !recoveryMode && (
            <>
              <label className="field-label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="text-field"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={6}
                placeholder="Your password"
              />
              <button
                className="auth-text-button"
                type="button"
                onClick={() => { setView('forgot'); clearFeedback(); }}
              >
                Forgot password?
              </button>
            </>
          )}

          {(view === 'forgot' || recoveryMode) && (
            <>
              <label className="field-label" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                className="text-field"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={6}
                placeholder="At least 6 characters"
              />
              {recoveryMode && (
                <>
                  <label className="field-label" htmlFor="confirm-password">Confirm new password</label>
                  <input
                    id="confirm-password"
                    className="text-field"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    minLength={6}
                    placeholder="Enter the new password again"
                  />
                </>
              )}
            </>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-success" role="status">{message}</p>}

          <button className="button-primary auth-submit" type="submit" disabled={busy}>
            {busy
              ? 'Please wait…'
              : recoveryMode
                ? 'Save new password'
                : view === 'forgot'
                  ? 'Send reset link'
                  : 'Sign in to your notes'}
            {!busy && !recoveryMode && view === 'signin' && <Icon name="arrow" size={16} />}
          </button>
        </form>

        {!recoveryMode && (
          <button
            className="auth-text-button auth-back-button"
            type="button"
            onClick={() => { setView('signin'); clearFeedback(); }}
          >
            {view === 'forgot' ? 'Back to sign in' : ''}
          </button>
        )}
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
