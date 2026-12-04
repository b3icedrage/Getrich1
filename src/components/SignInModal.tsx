import React, { useState } from 'react';
import { X, ArrowRight, ShieldCheck } from 'lucide-react';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onDemoSignIn: (fullName: string) => void;
}

export function SignInModal({
  isOpen,
  onClose,
  onGoogleSignIn,
  onDemoSignIn,
}: SignInModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoName, setDemoName] = useState('Jordan Taylor');

  if (!isOpen) return null;

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = demoName.trim();
    if (cleaned.length < 2) {
      setError('Enter your name (at least 2 characters) to register a preview account.');
      return;
    }
    onDemoSignIn(cleaned);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
    >
      <div className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="signin-modal-title" className="text-xl font-semibold text-zinc-950">
              Sign in or register
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              New members are guided directly to create a professional skills profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in modal"
            className="p-2 text-zinc-500 hover:text-zinc-950 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-zinc-200" />
          <span className="text-xs text-zinc-500">or register in preview session</span>
          <div className="h-px flex-1 bg-zinc-200" />
        </div>

        <form onSubmit={handleDemoSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="preview-account-name"
              className="block text-xs font-medium text-zinc-700 mb-1.5"
            >
              Full Name
            </label>
            <input
              id="preview-account-name"
              type="text"
              value={demoName}
              onChange={(e) => setDemoName(e.target.value)}
              placeholder="e.g., Jordan Taylor"
              className="w-full px-3.5 py-2.5 text-sm text-zinc-950 bg-white border border-zinc-300 rounded-lg focus:border-blue-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full px-4 py-2.5 text-sm font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Register Preview Account &amp; Create Profile
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-zinc-100 flex items-start gap-2.5 text-xs text-zinc-500">
          <ShieldCheck className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
          <p>
            Google sign-in persists your profile, bookings, and Whop membership across devices.
          </p>
        </div>
      </div>
    </div>
  );
}
