import { useEffect, useState } from 'react';
import type { WorkspaceView } from '../types';

interface NavbarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  totalXp: number;
}

const NAV_ITEMS: { id: WorkspaceView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'curriculum', label: 'Academy' },
  { id: 'lab', label: 'Packet Tracer' },
  { id: 'visualizers', label: 'Visualizers' },
  { id: 'exam', label: 'Mock Exam' },
];

export function Navbar({ activeView, onChangeView, totalXp }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, (y / max) * 100) : 0);
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 glass-nav border-b transition-[padding,border-color] duration-200 ease-out ${
        scrolled
          ? 'border-[#161A17]/[0.14] py-2.5'
          : 'border-[#161A17]/[0.08] py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand mark — Cisco signal wave bars */}
        <button
          type="button"
          onClick={() => onChangeView('overview')}
          className="flex items-center gap-2.5 text-left rounded-lg py-1 group"
        >
          <svg
            width="24"
            height="16"
            viewBox="0 0 24 16"
            fill="none"
            aria-hidden="true"
            className="text-[#0C6E52] group-hover:text-[#085740] transition-colors duration-150"
          >
            <rect x="0" y="6" width="2" height="5" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="4" y="3" width="2" height="10" rx="1" fill="currentColor" opacity="0.8" />
            <rect x="8" y="0" width="2" height="14" rx="1" fill="currentColor" />
            <rect x="12" y="3" width="2" height="10" rx="1" fill="currentColor" opacity="0.8" />
            <rect x="16" y="0" width="2" height="14" rx="1" fill="currentColor" />
            <rect x="20" y="6" width="2" height="5" rx="1" fill="currentColor" opacity="0.55" />
          </svg>
          <span className="font-display font-semibold tracking-tight text-[15px] text-[#161A17]">
            CCNA Workbench
          </span>
        </button>

        {/* Segmented desktop navigation with reserved bold width */}
        <nav
          aria-label="Primary workspace"
          className="hidden md:flex items-center gap-0.5 rounded-full bg-[#EFEFEA] border border-[#161A17]/[0.09] p-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeView(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] transition-colors duration-150 ease-out ${
                  active
                    ? 'bg-[#161A17] text-white font-semibold shadow-sm'
                    : 'text-[#434B46] hover:text-[#161A17] hover:bg-white/70'
                }`}
              >
                <span className="nav-stable" data-label={item.label}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Quiet right telemetry */}
        <div className="flex items-center gap-3.5 text-[13px]">
          {!online && (
            <span className="text-xs font-medium text-[#92400E]">Offline mode</span>
          )}
          <span className="tabular-data font-semibold text-[#161A17]">
            {totalXp.toLocaleString()} XP
          </span>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile workspace"
        className="md:hidden mt-2.5 px-4 flex items-center gap-1.5 overflow-x-auto pb-0.5"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onChangeView(item.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs transition-colors duration-150 ${
                active
                  ? 'bg-[#161A17] text-white font-semibold'
                  : 'bg-[#EFEFEA] text-[#434B46]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Hairline scroll progress */}
      <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-transparent" aria-hidden="true">
        <div
          className="h-full bg-[#0C6E52] transition-[width] duration-75"
          style={{ width: `${scrollPct}%` }}
        />
      </div>
    </header>
  );
}
