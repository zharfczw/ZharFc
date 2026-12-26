import type { User } from 'firebase/auth';
import { ArrowLeft, LogIn, ShieldAlert } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import type { ClubProfile } from '../lib/types';

interface AdminAuthGateProps {
  profile: ClubProfile;
  localCrestUrl: string;
  user: User | null;
  authError: string;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onBackToSite: () => void;
}

export function AdminAuthGate({
  profile,
  localCrestUrl,
  user,
  authError,
  signingIn,
  onSignIn,
  onSignOut,
  onBackToSite,
}: AdminAuthGateProps) {
  const crestSrc = localCrestUrl || profile.crestUrl;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-6 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-12 h-12 rounded-lg border border-slate-200 p-1 bg-white shrink-0">
            <ImageWithFallback
              src={crestSrc}
              alt={`${profile.name} crest`}
              className="w-full h-full object-contain"
              fallbackLabel="ZFC"
              variant="crest"
            />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {profile.shortName} Operations Hub
            </h1>
            <p className="text-xs text-slate-500">Private committee &amp; coaching workspace</p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-5 p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
          >
            {authError}
          </div>
        )}

        {user ? (
          <div>
            <div className="flex items-start gap-2.5 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3.5 mb-5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm leading-snug">
                <p className="font-medium">Access not yet authorized</p>
                <p className="mt-1 text-xs text-amber-700">
                  Signed in as <span className="font-medium">{user.email}</span>. Ask the club founder to add your User ID in Club Settings.
                </p>
              </div>
            </div>
            <div className="mb-5">
              <p className="text-xs text-slate-500 mb-1">Your User ID</p>
              <p className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 break-all select-all">
                {user.uid}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onSignOut}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors"
              >
                Switch account
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Public site
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Sign in with an authorized Google account to manage founding milestones, trialist applications, squad roster, fixtures, and club finances.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{signingIn ? 'Opening Google Sign-In…' : 'Sign in with Google'}</span>
            </button>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to {profile.shortName} public website</span>
          </button>
        </div>
      </div>
    </div>
  );
}
