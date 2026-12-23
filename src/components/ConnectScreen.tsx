import { useState } from 'react';
import {
  FileSpreadsheet,
  FolderOpen,
  Link2,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { BrandWordmark } from './BrandWordmark';

interface ConnectScreenProps {
  envApiUrl: string;
  initialApiUrl: string;
  isSigningIn: boolean;
  authNotice: string | null;
  onGoogleSignIn: () => void;
  onConnectAppsScript: (url: string) => void;
}

export function ConnectScreen({
  envApiUrl,
  initialApiUrl,
  isSigningIn,
  authNotice,
  onGoogleSignIn,
  onConnectAppsScript,
}: ConnectScreenProps) {
  const [showAppsScript, setShowAppsScript] = useState(Boolean(envApiUrl && !authNotice));
  const [apiUrlInput, setApiUrlInput] = useState(initialApiUrl || envApiUrl);
  const [urlError, setUrlError] = useState('');

  const handleAppsScriptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiUrlInput.trim();
    if (!trimmed) {
      setUrlError('Enter your deployed Google Apps Script Web App URL (ending in /exec).');
      return;
    }
    if (!/^https:\/\/script\.google\.com\//i.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
      setUrlError('Please enter a valid https:// Web App URL.');
      return;
    }
    setUrlError('');
    onConnectAppsScript(trimmed);
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col justify-between px-4 py-8 sm:py-12">
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <BrandWordmark size="md" />
        <span className="text-xs font-medium text-[#556275] whitespace-nowrap">
          Campus Lost &amp; Found
        </span>
      </div>

      <main className="w-full max-w-5xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left editorial welcome */}
        <section className="lg:col-span-6 space-y-5">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#1E293B] leading-[1.15] text-balance">
            Reunite lost campus items, fast and organized.
          </h1>
          <p className="text-base text-[#556275] leading-relaxed max-w-lg">
            Report misplaced gear, browse found items with instant photo previews, match possible
            twins automatically, and track every return in real time.
          </p>

          <div className="pt-2 space-y-3 max-w-md">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#EBF0F5] text-[#2C4359] flex items-center justify-center shrink-0 mt-0.5">
                <FileSpreadsheet className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1E293B]">Google Sheets</p>
                <p className="text-xs text-[#556275] leading-relaxed">
                  Stores live Items and Comments records securely in your spreadsheet.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#FDF0EC] text-[#8A3928] flex items-center justify-center shrink-0 mt-0.5">
                <FolderOpen className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1E293B]">Google Drive</p>
                <p className="text-xs text-[#556275] leading-relaxed">
                  Hosts resized item photos so every lost and found post is easy to recognize.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#E9F4EF] text-[#1E5741] flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1E293B]">Permission-first access</p>
                <p className="text-xs text-[#556275] leading-relaxed">
                  Access tokens stay strictly in memory and destructive updates always ask first.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right sign-in card */}
        <section className="lg:col-span-6 w-full max-w-md lg:max-w-none lg:ml-auto">
          <div className="card-soft p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-[#1E293B]">Connect your campus board</h2>
              <p className="mt-1 text-sm text-[#556275]">
                Sign in with Google to connect Google Sheets and Google Drive directly.
              </p>
            </div>

            {authNotice && (
              <div
                className="flex items-start gap-2.5 rounded-2xl bg-[#FDF0EC] px-4 py-3 text-xs text-[#8A3928]"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{authNotice}</span>
              </div>
            )}

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                {isSigningIn ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#4C6B8A]" />
                ) : (
                  <div className="gsi-material-button-icon" aria-hidden="true">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  </div>
                )}
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </div>
            </button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAppsScript((v) => !v)}
                  className="bg-white px-3 text-xs font-medium text-[#556275] hover:text-[#2C4359] transition-colors inline-flex items-center gap-1.5 min-h-[32px]"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {showAppsScript ? 'Hide Apps Script URL option' : 'Have a Code.gs Web App URL?'}
                </button>
              </div>
            </div>

            {showAppsScript && (
              <form onSubmit={handleAppsScriptSubmit} className="space-y-3 animate-enter">
                <div>
                  <label
                    htmlFor="apps-script-url"
                    className="block text-xs font-medium text-[#1E293B] mb-1.5"
                  >
                    Google Apps Script Web App URL
                  </label>
                  <input
                    id="apps-script-url"
                    type="url"
                    value={apiUrlInput}
                    onChange={(e) => {
                      setApiUrlInput(e.target.value);
                      setUrlError('');
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none transition-colors"
                  />
                  {urlError && (
                    <p className="mt-1.5 text-xs text-[#992F20]" role="alert">
                      {urlError}
                    </p>
                  )}
                  {!envApiUrl && (
                    <p className="mt-1.5 text-xs text-[#556275]">
                      Tip: Set <span className="font-mono">VITE_API_URL</span> in your Vercel or{' '}
                      <span className="font-mono">.env</span> file to connect automatically.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium transition-colors"
                >
                  Connect Web App API
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-xs text-[#556275]">
        Campus Lost &amp; Found · Connects live to Google Sheets and Google Drive
      </footer>
    </div>
  );
}
