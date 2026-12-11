import { useEffect, useState } from 'react';
import { BookOpen, Cpu, GraduationCap, LayoutGrid, Network, Wifi, WifiOff } from 'lucide-react';
import type { WorkspaceView } from '../types';

interface NavbarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  totalXp: number;
}

const NAV_ITEMS: { id: WorkspaceView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'curriculum', label: 'Curriculum', icon: BookOpen },
  { id: 'lab', label: 'CLI Labs', icon: Cpu },
  { id: 'visualizers', label: 'Visualizers', icon: Network },
  { id: 'exam', label: 'Mock Exam', icon: GraduationCap },
];

export function Navbar({ activeView, onChangeView, totalXp }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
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
      className={`sticky top-0 z-30 transition-all duration-200 ${
        scrolled
          ? 'bg-[#0B0F14]/92 backdrop-blur-md border-b border-[rgba(148,163,184,0.22)] py-2.5'
          : 'bg-[#0B0F14]/75 backdrop-blur-sm border-b border-[rgba(148,163,184,0.12)] py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onChangeView('overview')}
          className="flex items-center gap-3 text-left group rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-[#121821] border border-[rgba(148,163,184,0.3)] flex items-center justify-center font-mono text-xs font-semibold text-[#38BDF8] group-hover:border-[#38BDF8] transition-colors">
            IOS
          </span>
          <div>
            <div className="font-display font-semibold tracking-tight text-sm sm:text-base text-[#EDF2F7] leading-none">
              CCNA Workbench
            </div>
            <div className="font-mono text-[10px] tracking-wider uppercase text-[#9FB0C3] mt-0.5">
              200-301 v1.1 · Offline PWA
            </div>
          </div>
        </button>

        <nav aria-label="Primary workspace" className="hidden md:flex items-center gap-1 bg-[#121821] border border-[rgba(148,163,184,0.2)] rounded-full p-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onChangeView(item.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#EDF2F7] text-[#0B0F14] font-semibold'
                    : 'text-[#CBD5E1] hover:text-[#EDF2F7] hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <span
            title={online ? 'Online — PWA cached for offline use' : 'Offline mode active'}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[11px] ${
              online
                ? 'border-[#22C55E]/35 bg-[#052E16]/50 text-[#86EFAC]'
                : 'border-[#F59E0B]/40 bg-[#451A03]/50 text-[#FDE68A]'
            }`}
          >
            {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {online ? 'PWA Ready' : 'Offline'}
          </span>
          <div className="px-3 py-1 rounded-full border border-[rgba(148,163,184,0.28)] bg-[#121821] font-mono text-xs text-[#EDF2F7]">
            {totalXp} XP
          </div>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav aria-label="Mobile workspace" className="md:hidden mt-3 px-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onChangeView(item.id)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#EDF2F7] text-[#0B0F14] border-[#EDF2F7] font-semibold'
                  : 'bg-[#121821] text-[#CBD5E1] border-[rgba(148,163,184,0.2)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Hairline scroll progress */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-transparent">
        <div
          className="h-full bg-[#38BDF8] transition-[width] duration-75"
          style={{ width: `${scrollPct}%` }}
        />
      </div>
    </header>
  );
}
