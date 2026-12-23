import { ArrowRight } from 'lucide-react';
import type { LostFoundItem } from '../lib/types';
import type { ScoredMatch } from '../lib/utils';
import { ItemPhoto } from './ItemPhoto';

interface PossibleMatchesProps {
  matches: ScoredMatch[];
  heading?: string;
  onSelectItem: (item: LostFoundItem) => void;
}

export function PossibleMatches({
  matches,
  heading = 'Possible matches',
  onSelectItem,
}: PossibleMatchesProps) {
  if (matches.length === 0) return null;

  return (
    <section
      className="rounded-3xl bg-[#F2F5F9] p-4 space-y-3"
      aria-label={heading}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#1E293B]">{heading}</h3>
        <span className="text-xs font-medium text-[#556275] tabular-nums">
          Top {matches.length}
        </span>
      </div>

      <div className="space-y-2">
        {matches.map(({ item, score, reasons }) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectItem(item)}
            className="w-full min-h-[56px] p-2.5 rounded-2xl bg-white hover:bg-[#EBF0F5]/60 transition-colors flex items-center gap-3 text-left shadow-xs"
          >
            <ItemPhoto
              src={item.photo}
              alt={item.title}
              category={item.category}
              type={item.type}
              compact
              className="h-12 w-12 rounded-xl shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#1E293B] truncate">
                {item.title}
              </p>
              <p className="text-xs text-[#556275] truncate">
                {item.type === 'found' ? 'Found' : 'Lost'} · {item.location} ·{' '}
                {reasons.join(', ')}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-semibold text-[#2C4359] tabular-nums">
                +{score}
              </span>
              <ArrowRight className="h-4 w-4 text-[#556275]" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
