import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CCNA_GLOSSARY, type GlossaryEntry } from '../data/glossary';

interface InlineGlossaryTextProps {
  text: string;
  className?: string;
}

interface TextSegment {
  text: string;
  entry?: GlossaryEntry;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function InlineGlossaryText({ text, className }: InlineGlossaryTextProps) {
  const [openEntry, setOpenEntry] = useState<{ entry: GlossaryEntry; key: string } | null>(null);
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!openEntry) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenEntry(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenEntry(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openEntry]);

  const segments = useMemo<TextSegment[]>(() => {
    if (!text || CCNA_GLOSSARY.length === 0) return [{ text }];

    const lookup = new Map<string, GlossaryEntry>();
    const patterns: string[] = [];

    for (const entry of CCNA_GLOSSARY) {
      const forms = [entry.term, ...(entry.aliases ?? [])];
      for (const form of forms) {
        const clean = form.trim();
        if (clean.length < 2) continue;
        const lower = clean.toLowerCase();
        if (!lookup.has(lower)) {
          lookup.set(lower, entry);
          patterns.push(clean);
        }
      }
    }

    patterns.sort((a, b) => b.length - a.length);
    const regex = new RegExp(`\\b(${patterns.map(escapeRegExp).join('|')})\\b`, 'gi');

    const result: TextSegment[] = [];
    const seenTerms = new Set<string>();
    let lastIdx = 0;

    for (const match of text.matchAll(regex)) {
      const idx = match.index ?? 0;
      const matchedText = match[0];
      const entry = lookup.get(matchedText.toLowerCase());
      if (!entry) continue;

      // Match each glossary term at most once per text block to keep reading calm
      if (seenTerms.has(entry.term)) continue;
      seenTerms.add(entry.term);

      if (idx > lastIdx) {
        result.push({ text: text.slice(lastIdx, idx) });
      }
      result.push({ text: matchedText, entry });
      lastIdx = idx + matchedText.length;
    }

    if (lastIdx < text.length) {
      result.push({ text: text.slice(lastIdx) });
    }

    return result.length > 0 ? result : [{ text }];
  }, [text]);

  return (
    <span ref={containerRef} className={`relative ${className ?? ''}`}>
      {segments.map((seg, idx) => {
        if (!seg.entry) {
          return <span key={idx}>{seg.text}</span>;
        }
        const key = `${seg.entry.term}-${idx}`;
        const isOpen = openEntry?.key === key;

        return (
          <span key={key} className="relative inline-block">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenEntry(isOpen ? null : { entry: seg.entry!, key });
              }}
              aria-expanded={isOpen}
              className="inline border-b border-dotted border-[#0C6E52]/75 text-inherit font-medium hover:bg-[#E7F5EF] hover:text-[#084D38] rounded-[3px] px-0.5 transition-colors cursor-pointer"
            >
              {seg.text}
            </button>

            {isOpen && (
              <span
                role="dialog"
                aria-label={`${seg.entry.term} plain-English definition`}
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-full mt-2 z-50 w-72 sm:w-80 rounded-[12px] bg-white border border-[#161A17]/[0.15] shadow-xl p-3.5 text-left block"
              >
                <span className="flex items-start justify-between gap-2">
                  <span>
                    <span className="block font-display text-xs font-semibold text-[#161A17]">
                      {seg.entry.term}
                    </span>
                    {seg.entry.standsFor && (
                      <span className="block text-[11px] text-[#0C6E52] font-medium mt-0.5">
                        {seg.entry.standsFor}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="Close term explanation"
                    onClick={() => setOpenEntry(null)}
                    className="p-0.5 rounded text-[#5F6862] hover:text-[#161A17]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
                <span className="block text-xs text-[#161A17] leading-relaxed mt-2">
                  {seg.entry.plainEnglish}
                </span>
                <span className="block text-[11px] text-[#434B46] bg-[#F7F7F3] border border-[#161A17]/[0.08] rounded-[8px] px-2.5 py-2 mt-2 leading-relaxed">
                  <strong className="text-[#161A17] font-semibold">Think of it like: </strong>
                  {seg.entry.analogy}
                </span>
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
