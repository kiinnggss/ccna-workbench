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
          ? 'bg-[#111317]/88 backdrop-blur-md border-b border-[rgba(217,203,179,0.14)] py-2.5'
          : 'bg-[#111317]/60 backdrop-blur-sm border-b border-[rgba(217,203,179,0.08)] py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onChangeView('overview')}
          className="flex items-center gap-3 text-left group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#161920] border border-[rgba(217,203,179,0.22)] flex items-center justify-center font-mono text-xs font-semibold text-[#D9CBB3] group-hover:border-[#2F6BFF] transition-colors">
            CC
          </span>
          <div>
            <div className="font-display font-semibold tracking-tight text-sm sm:text-base text-[#F2ECE1] leading-none">
              CCNA Workbench
            </div>
            <div className="font-mono text-[10px] tracking-wider uppercase text-[#9A8F7D] mt-0.5">
              200-301 v1.1 · Offline PWA
            </div>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1 bg-[#161920] border border-[rgba(217,203,179,0.12)] rounded-full p-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#D9CBB3] text-[#111317] font-semibold'
                    : 'text-[#D9CBB3]/80 hover:text-[#F2ECE1] hover:bg-white/5'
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
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[rgba(217,203,179,0.14)] bg-[#161920] font-mono text-[11px] text-[#9A8F7D]"
          >
            {online ? <Wifi className="w-3 h-3 text-[#38B778]" /> : <WifiOff className="w-3 h-3 text-[#D89B3C]" />}
            {online ? 'PWA Ready' : 'Offline'}
          </span>
          <div className="px-3 py-1 rounded-full border border-[rgba(217,203,179,0.2)] bg-[#161920] font-mono text-xs text-[#D9CBB3]">
            {totalXp} XP
          </div>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav className="md:hidden mt-3 px-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#D9CBB3] text-[#111317] border-[#D9CBB3] font-semibold'
                  : 'bg-[#161920] text-[#D9CBB3]/80 border-[rgba(217,203,179,0.14)]'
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
          className="h-full bg-[#2F6BFF] transition-[width] duration-75"
          style={{ width: `${scrollPct}%` }}
        />
      </div>
    </header>
  );
}
