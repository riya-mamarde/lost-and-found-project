import { useState, useEffect } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Shield,
  UserRound,
} from 'lucide-react';
import { BrandWordmark } from './BrandWordmark';
import type { BackendMode, SheetMetadata } from '../lib/types';
import { isValidBtId, normalizeBtId } from '../lib/utils';

interface LoginScreenProps {
  mode: BackendMode;
  sheetMeta: SheetMetadata | null;
  forceAdminPrompt: boolean;
  isSubmitting: boolean;
  error: string | null;
  onStudentLogin: (btId: string) => Promise<boolean>; // returns true if backend flags isAdmin
  onAdminLogin: (password: string) => Promise<void>;
  onSwitchConnection: () => void;
  onClearError: () => void;
  onCancelAdminHash: () => void;
}

export function LoginScreen({
  mode,
  sheetMeta,
  forceAdminPrompt,
  isSubmitting,
  error,
  onStudentLogin,
  onAdminLogin,
  onSwitchConnection,
  onClearError,
  onCancelAdminHash,
}: LoginScreenProps) {
  const [step, setStep] = useState<'id' | 'admin'>(forceAdminPrompt ? 'admin' : 'id');
  const [btId, setBtId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (forceAdminPrompt) {
      setStep('admin');
    }
  }, [forceAdminPrompt]);

  const handleBtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const cleaned = normalizeBtId(btId);
    if (!cleaned) {
      setValidationError('Enter your campus BT ID (for example, 24BT0076).');
      return;
    }
    if (cleaned === 'ADMIN') {
      setValidationError('');
      await onStudentLogin('ADMIN');
      setStep('admin');
      return;
    }
    if (!isValidBtId(cleaned)) {
      setValidationError('Use format 24BT, 25BT, or 26BT followed by 3 or 4 digits (not all zeros).');
      return;
    }
    setValidationError('');
    const becameAdmin = await onStudentLogin(cleaned);
    if (becameAdmin) {
      setStep('admin');
    }
  };

  const handleAdminLink = async () => {
    onClearError();
    setValidationError('');
    if (mode === 'apps_script') {
      await onStudentLogin('ADMIN');
    }
    setStep('admin');
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    if (mode === 'apps_script' && !adminPassword.trim()) {
      setValidationError('Enter the admin password.');
      return;
    }
    setValidationError('');
    await onAdminLogin(adminPassword);
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col justify-between px-4 py-8">
      <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-4">
        <BrandWordmark size="md" />
        <button
          type="button"
          onClick={onSwitchConnection}
          className="min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-medium text-[#556275] hover:bg-slate-200/70 hover:text-[#1E293B] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          {mode === 'workspace' ? 'Switch sheet' : 'Change API URL'}
        </button>
      </div>

      <main className="w-full max-w-md mx-auto my-8 space-y-4">
        <div className="card-soft p-6 sm:p-8 space-y-5 animate-enter">
          <div className="flex items-center gap-3">
            <div
              className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
                step === 'admin'
                  ? 'bg-[#FDF0EC] text-[#8A3928]'
                  : 'bg-[#EBF0F5] text-[#2C4359]'
              }`}
            >
              {step === 'admin' ? (
                <Shield className="h-6 w-6" />
              ) : (
                <UserRound className="h-6 w-6" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#1E293B] leading-tight">
                {step === 'admin' ? 'Admin access' : 'Student sign in'}
              </h1>
              <p className="text-xs text-[#556275] mt-0.5">
                {step === 'admin'
                  ? mode === 'workspace'
                    ? 'Open the moderation panel for your connected Google Sheet.'
                    : 'Enter your admin key to manage campus posts.'
                  : 'No campus code needed to browse items.'}
              </p>
            </div>
          </div>

          {(validationError || error) && (
            <div
              className="flex items-start gap-2.5 rounded-2xl bg-[#FDF0EC] px-4 py-3 text-xs text-[#8A3928]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{validationError || error}</span>
            </div>
          )}

          {step === 'id' ? (
            <form onSubmit={handleBtSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="bt-id-input"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Campus BT ID
                </label>
                <input
                  id="bt-id-input"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="characters"
                  value={btId}
                  onChange={(e) => {
                    setBtId(e.target.value);
                    setValidationError('');
                    onClearError();
                  }}
                  placeholder="24BT0076"
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-base font-mono tracking-wide text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none transition-colors"
                />
                <p className="mt-1.5 text-xs text-[#556275]">
                  Accepted: 24BT, 25BT, or 26BT followed by 3 or 4 digits.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleAdminLink}
                  disabled={isSubmitting}
                  className="min-h-[44px] px-4 rounded-full text-xs font-medium text-[#556275] hover:text-[#2C4359] hover:bg-slate-100 transition-colors"
                >
                  Signing in as admin?
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4" noValidate>
              {mode === 'apps_script' ? (
                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-sm font-medium text-[#1E293B] mb-1.5"
                  >
                    Admin password
                  </label>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-[#556275] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password-input"
                      type="password"
                      autoComplete="current-password"
                      value={adminPassword}
                      onChange={(e) => {
                        setAdminPassword(e.target.value);
                        setValidationError('');
                        onClearError();
                      }}
                      placeholder="Enter ADMIN_KEY"
                      className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] pl-11 pr-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none transition-colors"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#556275]">
                    Kept strictly in memory for this session only.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#EBF0F5] px-4 py-3.5 text-xs leading-relaxed text-[#2C4359]">
                  You are signed in as the Google Sheet owner. You can review reported items, view
                  student IDs, update statuses, delete posts, and export CSV safely.
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-full bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Open Admin Panel
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setStep('id');
                    setAdminPassword('');
                    setValidationError('');
                    onClearError();
                    onCancelAdminHash();
                  }}
                  className="min-h-[44px] px-4 rounded-full text-xs font-medium text-[#556275] hover:text-[#1E293B] hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to student login
                </button>
              </div>
            </form>
          )}
        </div>

        {sheetMeta && (
          <div className="flex items-center justify-center gap-2 text-xs text-[#556275]">
            <span className="truncate max-w-[220px]">Connected: {sheetMeta.title}</span>
            <a
              href={sheetMeta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4C6B8A] hover:underline inline-flex items-center gap-1 whitespace-nowrap font-medium"
            >
              Open Sheet
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </main>

      <div className="h-4" />
    </div>
  );
}
