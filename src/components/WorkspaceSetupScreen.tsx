import { useState } from 'react';
import {
  AlertCircle,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  Loader2,
  LogOut,
} from 'lucide-react';
import { BrandWordmark } from './BrandWordmark';
import { extractSpreadsheetId } from '../lib/utils';

interface WorkspaceSetupScreenProps {
  userEmail: string;
  isSearching: boolean;
  isWorking: boolean;
  error: string | null;
  onCreateSheet: () => void;
  onConnectSheetId: (spreadsheetId: string) => void;
  onSignOut: () => void;
}

export function WorkspaceSetupScreen({
  userEmail,
  isSearching,
  isWorking,
  error,
  onCreateSheet,
  onConnectSheetId,
  onSignOut,
}: WorkspaceSetupScreenProps) {
  const [sheetInput, setSheetInput] = useState('');
  const [localError, setLocalError] = useState('');

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setLocalError('Paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    setLocalError('');
    onConnectSheetId(id);
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] flex flex-col justify-between px-4 py-8">
      <div className="w-full max-w-3xl mx-auto flex items-center justify-between">
        <BrandWordmark size="md" />
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] px-4 rounded-full text-sm font-medium text-[#556275] hover:bg-slate-200/70 hover:text-[#1E293B] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>

      <main className="w-full max-w-2xl mx-auto my-8">
        <div className="card-soft p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#1E293B]">Set up your Google Sheet</h1>
            <p className="text-sm text-[#556275]">
              Signed in as <span className="font-medium text-[#1E293B]">{userEmail}</span>. Create a
              new campus spreadsheet or connect an existing one.
            </p>
          </div>

          {(error || localError) && (
            <div
              className="flex items-start gap-2.5 rounded-2xl bg-[#FDF0EC] px-4 py-3 text-xs text-[#8A3928]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{localError || error}</span>
            </div>
          )}

          {isSearching ? (
            <div className="py-10 flex flex-col items-center gap-3 text-sm text-[#556275]">
              <Loader2 className="h-6 w-6 animate-spin text-[#4C6B8A]" />
              <span>Checking Google Drive for an existing Campus Lost &amp; Found sheet...</span>
            </div>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                onClick={onCreateSheet}
                disabled={isWorking}
                className="w-full p-5 rounded-3xl bg-[#EBF0F5] hover:bg-[#DFE7F0] text-left transition-colors flex items-start gap-4 disabled:opacity-60"
              >
                <div className="h-12 w-12 rounded-2xl bg-[#4C6B8A] text-white flex items-center justify-center shrink-0">
                  {isWorking ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <FilePlus2 className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-[#1E293B]">
                    Create new Campus Lost &amp; Found sheet
                  </p>
                  <p className="mt-1 text-xs text-[#2C4359] leading-relaxed">
                    Creates a private Google Sheet with Items and Comments tabs formatted to match
                    your Apps Script schema.
                  </p>
                </div>
              </button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-xs font-medium text-[#556275]">
                    Or connect an existing sheet
                  </span>
                </div>
              </div>

              <form onSubmit={handleConnect} className="space-y-3">
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-medium text-[#1E293B]"
                >
                  Google Sheet URL or Spreadsheet ID
                </label>
                <div className="relative">
                  <FileSpreadsheet className="h-4.5 w-4.5 text-[#556275] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sheet-url-input"
                    type="text"
                    value={sheetInput}
                    onChange={(e) => {
                      setSheetInput(e.target.value);
                      setLocalError('');
                    }}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] pl-11 pr-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isWorking}
                  className="w-full min-h-[48px] rounded-full bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {isWorking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  Connect Spreadsheet
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
}
