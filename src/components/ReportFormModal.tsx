import { useState, useMemo, useRef, useEffect } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  LOCATIONS,
  type BackendMode,
  type CreateItemPayload,
  type HoldingOption,
  type ItemType,
  type LostFoundItem,
} from '../lib/types';
import {
  findPossibleMatches,
  formatBytes,
  getTodayIsoDate,
  resizeImageToJpeg,
} from '../lib/utils';
import { PossibleMatches } from './PossibleMatches';

interface ReportFormModalProps {
  isOpen: boolean;
  initialType: ItemType;
  allItems: LostFoundItem[];
  mode: BackendMode;
  onClose: () => void;
  onSubmit: (payload: CreateItemPayload) => Promise<void>;
  onSelectMatch: (item: LostFoundItem) => void;
}

export function ReportFormModal({
  isOpen,
  initialType,
  allItems,
  mode,
  onClose,
  onSubmit,
  onSelectMatch,
}: ReportFormModalProps) {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [location, setLocation] = useState<string>(LOCATIONS[0]);
  const [date, setDate] = useState<string>(getTodayIsoDate());
  const [description, setDescription] = useState('');
  const [holding, setHolding] = useState<HoldingOption>('with_me');
  const [place, setPlace] = useState('');
  const [department, setDepartment] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');

  // Image state
  const [imageBase64, setImageBase64] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageInfo, setImageInfo] = useState('');
  const [resizing, setResizing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setType(initialType);
      setError('');
    }
  }, [isOpen, initialType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  const possibleMatches = useMemo(
    () =>
      findPossibleMatches(
        { type, category, location, title },
        allItems
      ),
    [type, category, location, title, allItems]
  );

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResizing(true);
    try {
      const result = await resizeImageToJpeg(file, 800, 0.82);
      setImageBase64(result.base64);
      setPreviewUrl(result.previewUrl);
      setImageInfo(
        `Optimized: ${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setResizing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearImage = () => {
    setImageBase64('');
    setPreviewUrl('');
    setImageInfo('');
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPlace('');
    setDepartment('');
    setPin('');
    setCode('');
    clearImage();
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) return setError('Enter a clear item title.');
    if (!category.trim()) return setError('Select a category.');
    if (!location.trim()) return setError('Select a campus location.');
    if (!date.trim()) return setError('Choose the date.');
    if (!description.trim()) return setError('Describe the item to help others identify it.');
    if (!name.trim()) return setError('Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError('Enter a valid email address.');
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      return setError('Phone number must be exactly 10 digits (or leave empty).');
    }
    if (!/^\d{4}$/.test(pin.trim())) {
      return setError('Enter a 4-digit PIN (used later to mark the item returned).');
    }
    if (type === 'found') {
      if (!imageBase64) {
        return setError('A photo is required for found items.');
      }
      if (holding === 'submitted' && (!place.trim() || !department.trim())) {
        return setError('Enter the place and department where the item was submitted.');
      }
    }
    if (mode === 'apps_script' && !code.trim()) {
      return setError('Enter your campus / department code.');
    }

    const payload: CreateItemPayload = {
      code: code.trim(),
      type,
      title: title.trim(),
      category,
      description: description.trim(),
      location,
      date,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      pin: pin.trim(),
      image: imageBase64,
      ...(type === 'found'
        ? {
            holding,
            place: holding === 'submitted' ? place.trim() : '',
            department: holding === 'submitted' ? department.trim() : '',
          }
        : {}),
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      resetForm();
      onClose();
    } catch (err) {
      // Keep all form data on failure
      setError(err instanceof Error ? err.message : 'Could not submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="glass-modal w-full sm:max-w-2xl max-h-[94vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-enter">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 bg-white/90 shrink-0">
          <h2 id="report-modal-title" className="text-lg font-bold text-[#1E293B]">
            Report an item
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report form"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-[#556275] hover:bg-slate-100 hover:text-[#1E293B] transition-colors disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 py-5 space-y-5" noValidate>
          {/* Lost / Found segmented toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EEF2F6]">
            <button
              type="button"
              onClick={() => setType('lost')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
                type === 'lost'
                  ? 'bg-[#4C6B8A] text-white shadow-sm'
                  : 'text-[#556275] hover:text-[#1E293B]'
              }`}
            >
              I Lost Something
            </button>
            <button
              type="button"
              onClick={() => setType('found')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
                type === 'found'
                  ? 'bg-[#E27A63] text-white shadow-sm'
                  : 'text-[#556275] hover:text-[#1E293B]'
              }`}
            >
              I Found Something
            </button>
          </div>

          {error && (
            <div
              className="flex items-start gap-2.5 rounded-2xl bg-[#FDF0EC] px-4 py-3 text-xs text-[#8A3928]"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Photo upload */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-[#1E293B]">
              Photo{' '}
              <span className="text-xs font-normal text-[#556275]">
                {type === 'found' ? '(required for found items)' : '(optional)'}
              </span>
            </label>

            {previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden bg-slate-100">
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="w-full max-h-64 object-cover"
                />
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/95 text-xs text-[#556275]">
                  <span className="inline-flex items-center gap-1.5 text-[#1E5741] font-medium truncate">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {imageInfo}
                  </span>
                  <button
                    type="button"
                    onClick={clearImage}
                    className="min-h-[36px] px-3 rounded-full text-[#8A3928] hover:bg-[#FDF0EC] inline-flex items-center gap-1 font-medium shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={resizing}
                className="w-full min-h-[112px] rounded-2xl border-2 border-dashed border-slate-300 bg-[#F6F7FA] hover:bg-[#EBF0F5]/60 hover:border-[#4C6B8A] transition-colors flex flex-col items-center justify-center gap-2 text-[#556275] p-4"
              >
                {resizing ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin text-[#4C6B8A]" />
                    <span className="text-xs font-medium">Resizing photo to 800px JPEG...</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-[#4C6B8A]" />
                    <span className="text-sm font-medium text-[#1E293B]">
                      Tap to upload or take a photo
                    </span>
                    <span className="text-xs">Automatically resized to max 800px JPEG</span>
                  </>
                )}
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Core details */}
          <div className="space-y-4">
            <div>
              <label htmlFor="report-title" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Item title *
              </label>
              <input
                id="report-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  type === 'lost' ? 'e.g., Black Casio Calculator' : 'e.g., Blue Hydro Flask Bottle'
                }
                className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="report-category"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Category *
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-3 text-sm text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-location"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Location *
                </label>
                <select
                  id="report-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-3 text-sm text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-date"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Date *
                </label>
                <input
                  id="report-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-3 text-sm text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>
            </div>

            {/* Live Possible Matches */}
            <PossibleMatches
              matches={possibleMatches}
              heading="Possible matches already posted"
              onSelectItem={onSelectMatch}
            />

            <div>
              <label
                htmlFor="report-description"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Description *
              </label>
              <textarea
                id="report-description"
                rows={3}
                required
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Color, brand, stickers, distinguishing marks, or exact spot..."
                className="w-full rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 py-3 text-sm text-[#1E293B] placeholder:text-slate-400 focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
              />
            </div>

            {/* Found item holding options */}
            {type === 'found' && (
              <div className="rounded-3xl bg-[#FDF0EC] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#8A3928]">
                  Is it with you or submitted somewhere?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHolding('with_me')}
                    className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium transition-colors ${
                      holding === 'with_me'
                        ? 'bg-[#E27A63] text-white'
                        : 'bg-white text-[#8A3928] hover:bg-[#F9E3DC]'
                    }`}
                  >
                    It is with me
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolding('submitted')}
                    className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium transition-colors ${
                      holding === 'submitted'
                        ? 'bg-[#E27A63] text-white'
                        : 'bg-white text-[#8A3928] hover:bg-[#F9E3DC]'
                    }`}
                  >
                    Submitted somewhere
                  </button>
                </div>

                {holding === 'submitted' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="report-place"
                        className="block text-xs font-medium text-[#8A3928] mb-1"
                      >
                        Place / Desk *
                      </label>
                      <input
                        id="report-place"
                        type="text"
                        required
                        value={place}
                        onChange={(e) => setPlace(e.target.value)}
                        placeholder="e.g., Security Desk, Room 102"
                        className="w-full min-h-[44px] rounded-2xl border border-[#F3D1C7] bg-white px-3.5 text-sm text-[#1E293B] focus:border-[#E27A63] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="report-department"
                        className="block text-xs font-medium text-[#8A3928] mb-1"
                      >
                        Department *
                      </label>
                      <input
                        id="report-department"
                        type="text"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g., CSE Office, Main Admin"
                        className="w-full min-h-[44px] rounded-2xl border border-[#F3D1C7] bg-white px-3.5 text-sm text-[#1E293B] focus:border-[#E27A63] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Contact details */}
          <div className="pt-2 border-t border-slate-200/80 space-y-3">
            <p className="text-xs text-[#556275] leading-relaxed">
              Your name, email, and phone number (if provided) will be visible to logged-in
              students so they can reach you.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="report-name" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Your name *
                </label>
                <input
                  id="report-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="report-email" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Email *
                </label>
                <input
                  id="report-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@campus.edu"
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="report-phone" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Phone <span className="text-xs font-normal text-[#556275]">(optional, 10 digits)</span>
                </label>
                <input
                  id="report-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm font-mono text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="report-pin" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  4-digit return PIN *
                </label>
                <input
                  id="report-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-base font-mono tracking-[0.25em] text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>
            </div>

            {/* Campus code field at the end */}
            <div className="pt-1">
              <label htmlFor="report-code" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Campus / department code{' '}
                <span className="text-xs font-normal text-[#556275]">
                  {mode === 'apps_script' ? '*' : '(optional in Google Sheets mode)'}
                </span>
              </label>
              <input
                id="report-code"
                type="text"
                required={mode === 'apps_script'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter your department code"
                className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-[#F6F7FA] px-4 text-sm font-mono text-[#1E293B] focus:bg-white focus:border-[#4C6B8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[48px] px-6 rounded-full bg-slate-100 hover:bg-slate-200 text-[#1E293B] text-sm font-medium transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || resizing}
              className={`min-h-[48px] px-7 rounded-full text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                type === 'found'
                  ? 'bg-[#E27A63] hover:bg-[#CE6650]'
                  : 'bg-[#4C6B8A] hover:bg-[#3D5873]'
              }`}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting...' : type === 'found' ? 'Post Found Item' : 'Post Lost Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
