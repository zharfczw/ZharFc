import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import {
  fetchAdminAuthStatus,
  loginAdmin,
  setupAdminAccount,
  type AdminAuthSource,
  type AdminSessionResult,
} from '../lib/adminAuth';

interface AdminLoginGateProps {
  clubName: string;
  clubShortName: string;
  crestUrl: string;
  onAuthenticated: (session: AdminSessionResult) => void;
  onBackToSite: () => void;
}

export function AdminLoginGate({
  clubName,
  clubShortName,
  crestUrl,
  onAuthenticated,
  onBackToSite,
}: AdminLoginGateProps) {
  const [checking, setChecking] = useState(true);
  const [source, setSource] = useState<AdminAuthSource>('none');
  const [loadError, setLoadError] = useState('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function checkStatus() {
    setChecking(true);
    setLoadError('');
    try {
      const status = await fetchAdminAuthStatus();
      setSource(status.source);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach the server.');
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void checkStatus();
  }, []);

  const isSetupMode = source === 'none';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setFormError('Username must be at least 3 characters.');
      return;
    }

    if (isSetupMode) {
      if (password.length < 8) {
        setFormError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = isSetupMode
        ? await setupAdminAccount(cleanUser, password)
        : await loginAdmin(cleanUser, password);
      onAuthenticated(session);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sapphire-700 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to {clubShortName || 'Zhar FC'} website</span>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 pt-8 pb-6 text-center border-b border-slate-100">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl border border-slate-200 bg-white p-1.5 flex items-center justify-center">
              <ImageWithFallback
                src={crestUrl}
                alt={`${clubName} crest`}
                className="w-full h-full object-contain"
                fallbackLabel="ZFC"
                variant="crest"
              />
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              {isSetupMode && !checking ? 'Create Admin Login' : `${clubShortName || 'Zhar FC'} Admin Hub`}
            </h1>
            <p className="text-sm text-slate-500 mt-1.5">
              {checking
                ? 'Checking security status…'
                : isSetupMode
                  ? 'Set the username and password that will protect your club dashboard.'
                  : 'Sign in with your club username and password to manage rosters, fixtures, and settings.'}
            </p>
          </div>

          <div className="p-6">
            {checking ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-10 bg-slate-100 rounded-lg" />
                <div className="h-10 bg-slate-100 rounded-lg" />
                <div className="h-11 bg-slate-200 rounded-lg" />
              </div>
            ) : loadError ? (
              <div className="space-y-4 text-center">
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {loadError}
                </div>
                <button
                  type="button"
                  onClick={() => void checkStatus()}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
                >
                  Retry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {isSetupMode && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-sapphire-50 border border-sapphire-100 text-xs text-sapphire-900">
                    <ShieldCheck className="w-4 h-4 text-sapphire-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <p>
                      First-time setup: once you save this login, Admin Hub locks immediately and requires these credentials.
                    </p>
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                  >
                    {formError}
                  </div>
                )}

                <div>
                  <label htmlFor="admin-username" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Username
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={isSetupMode ? 'e.g. zhar_admin' : 'Enter username'}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-600 focus:border-sapphire-600"
                  />
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isSetupMode ? 'At least 8 characters' : 'Enter password'}
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-600 focus:border-sapphire-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isSetupMode && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Confirm password
                    </label>
                    <input
                      id="admin-password-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-600 focus:border-sapphire-600"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg transition-colors mt-2"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? isSetupMode
                        ? 'Creating login…'
                        : 'Signing in…'
                      : isSetupMode
                        ? 'Set Login & Open Admin Hub'
                        : 'Sign In to Admin Hub'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          Protected with encrypted password hashing &amp; server-verified sessions.
        </p>
      </div>
    </div>
  );
}
