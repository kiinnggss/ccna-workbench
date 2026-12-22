import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { PT_GUIDED_LABS } from '../data/ptLabs';
import { EXAM_QUESTIONS } from '../data/examQuestions';
import { createPtNode, runIosOnPtNode } from '../engine/packetTracerEngine';
import type { PtTopologyState } from '../engine/packetTracerTypes';
import type { DomainId, VisualizerTab, WorkbenchProgress, WorkspaceView } from '../types';
import { CiscoDeviceArtwork } from './CiscoDeviceArtwork';
import { PacketTracerDeviceModal } from './PacketTracerDeviceModal';

interface OverviewHubProps {
  progress: WorkbenchProgress;
  onNavigate: (view: WorkspaceView, domainId?: DomainId, visualizerTab?: VisualizerTab, ptLabId?: string) => void;
}

function createLiveHeroTopology(): PtTopologyState {
  const pc = createPtNode('pc-pt', 16, 40, {
    id: 'hero-pc',
    name: 'PC-Admin',
    ip: '192.168.10.10',
    mask: '255.255.255.0',
    gateway: '192.168.10.1',
    dns: '10.0.0.10',
  });
  let sw = createPtNode('cat-2960', 39, 68, { id: 'hero-sw', name: 'Switch0' });
  let rtr = createPtNode('isr-4331', 56, 36, { id: 'hero-r1', name: 'HQ-R1' });
  const srv = createPtNode('server-pt', 84, 52, {
    id: 'hero-srv',
    name: 'Server-PT',
    ip: '10.0.0.10',
    mask: '255.255.255.0',
    gateway: '10.0.0.1',
    dns: '10.0.0.10',
  });
  srv.services!.dhcpEnabled = true;

  for (const cmd of [
    'enable',
    'conf t',
    'int gi0/0/0',
    'ip address 192.168.10.1 255.255.255.0',
    'no shut',
    'int gi0/0/1',
    'ip address 10.0.0.1 255.255.255.0',
    'no shut',
    'end',
  ]) {
    rtr = runIosOnPtNode(rtr, cmd, [rtr]).node;
  }
  for (const cmd of ['enable', 'conf t', 'vlan 10', 'name OFFICE', 'end']) {
    sw = runIosOnPtNode(sw, cmd, [sw]).node;
  }

  return {
    nodes: [pc, sw, rtr, srv],
    links: [
      { id: 'hl-1', fromNodeId: 'hero-pc', fromPort: 'FastEthernet0', toNodeId: 'hero-sw', toPort: 'FastEthernet0/1', cableType: 'straight' },
      { id: 'hl-2', fromNodeId: 'hero-sw', fromPort: 'GigabitEthernet0/1', toNodeId: 'hero-r1', toPort: 'GigabitEthernet0/0/0', cableType: 'straight' },
      { id: 'hl-3', fromNodeId: 'hero-r1', fromPort: 'GigabitEthernet0/0/1', toNodeId: 'hero-srv', toPort: 'FastEthernet0', cableType: 'crossover' },
      { id: 'hl-4', fromNodeId: 'hero-pc', fromPort: 'RS-232', toNodeId: 'hero-r1', toPort: 'Console', cableType: 'console' },
    ],
  };
}

function pointOnSegment(x1: number, y1: number, x2: number, y2: number, distPx: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const r = Math.min(0.42, distPx / len);
  return { x: x1 + dx * r, y: y1 + dy * r };
}

const QUICK_VISUALIZERS: { id: VisualizerTab; title: string; detail: string }[] = [
  { id: 'osi', title: 'OSI Stack', detail: '7 layers in plain English' },
  { id: 'dora', title: 'DHCP DORA', detail: 'How devices grab an IP' },
  { id: 'lpm', title: 'LPM Routing', detail: 'How routers pick a path' },
  { id: 'acl', title: 'Extended ACL', detail: 'Packet filter rules' },
  { id: 'stp', title: 'STP Guards', detail: 'Preventing switch loops' },
  { id: 'subnet', title: 'Subnet Drill', detail: 'Visual CIDR & bit math' },
];

export function OverviewHub({ progress, onNavigate }: OverviewHubProps) {
  const [heroTopology, setHeroTopology] = useState<PtTopologyState>(() => createLiveHeroTopology());
  const [openHeroNodeId, setOpenHeroNodeId] = useState<string | null>(null);
  const [lastHeroStatus, setLastHeroStatus] = useState<string>(
    'Click any device above to open its real Desktop, Command Prompt, Terminal, or Cisco IOS CLI.',
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 680, h: 320 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totalLessons = CURRICULUM_MODULES.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalLabTasks = PT_GUIDED_LABS.reduce((acc, l) => acc + l.objectives.length, 0);
  const latestExam = progress.examHistory[0];
  const openHeroNode = openHeroNodeId ? heroTopology.nodes.find((n) => n.id === openHeroNodeId) ?? null : null;

  return (
    <div className="studio-ambient">
      {/* Above-the-fold Sunlit Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="hero-title text-[#161A17]">
              Learn CCNA in plain English inside a live Packet Tracer studio
            </h1>

            <p className="text-[16px] leading-[1.6] text-[#434B46] max-w-[60ch]">
              Understand every networking concept one bite-sized card at a time with tap-to-explain terms, decoded Cisco
              commands, and hands-on Packet Tracer labs where you click straight into PCs, routers, and switches.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('curriculum', 'fundamentals')}
                className="cta-primary inline-flex items-center gap-2 px-5 py-3 rounded-[10px] text-sm font-semibold"
              >
                Start learning step by step
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('lab', undefined, undefined, 'pt-lab-osi-simulation')}
                className="link-quiet text-sm font-medium py-2"
              >
                Open Packet Tracer
              </button>
            </div>

            <div className="pt-4 border-t border-[#161A17]/[0.09] flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#5F6862] tabular-data">
              <span>
                <strong className="font-semibold text-[#161A17]">{progress.completedLessonIds.length}</strong>/{totalLessons} lessons
              </span>
              <span>
                <strong className="font-semibold text-[#161A17]">{progress.completedLabTaskIds.length}</strong>/{totalLabTasks} lab tasks
              </span>
              <span>
                {latestExam ? (
                  <>
                    Last exam{' '}
                    <strong className={latestExam.passed ? 'text-[#166534]' : 'text-[#92400E]'}>
                      {latestExam.scaledScore}/1000
                    </strong>
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-[#161A17]">{EXAM_QUESTIONS.length}</strong> exam questions
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Live Illustrated Packet Tracer Stage */}
          <div className="lg:col-span-7">
            <div className="studio-panel rounded-[20px] overflow-hidden bg-white">
              <div className="px-4 py-2.5 bg-[#F7F7F3] border-b border-[#161A17]/[0.09] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#161A17]">
                  <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                  <span className="font-medium">Interactive demo · Click any device to open Desktop or CLI</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('lab', undefined, undefined, 'pt-lab-osi-simulation')}
                  className="link-quiet inline-flex items-center gap-1 text-xs font-semibold text-[#0C6E52] shrink-0"
                >
                  Full workspace
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div ref={stageRef} className="dot-canvas relative h-[300px] sm:h-[330px] w-full select-none overflow-hidden">
                {/* Architectural Subnet Zones */}
                <div
                  style={{ left: '5%', top: '14%', width: '46%', height: '74%' }}
                  className="absolute rounded-[16px] bg-[#E9F5EE]/70 border border-dashed border-[#0C6E52]/20 p-3 pointer-events-none"
                >
                  <div className="text-[11px] font-semibold text-[#084D38]">Office LAN</div>
                  <div className="font-mono text-[10px] text-[#2D6A54] tabular-data">192.168.10.0/24</div>
                </div>
                <div
                  style={{ left: '70%', top: '14%', width: '25%', height: '74%' }}
                  className="absolute rounded-[16px] bg-[#F5F1E8]/80 border border-dashed border-[#A38A62]/25 p-3 pointer-events-none"
                >
                  <div className="text-[11px] font-semibold text-[#5C492B]">Server Net</div>
                  <div className="font-mono text-[10px] text-[#7A6542] tabular-data">10.0.0.0/24</div>
                </div>

                {/* Pixel-Exact SVG Cables + True Round LEDs */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none z-10"
                  viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
                >
                  {heroTopology.links.map((link) => {
                    const a = heroTopology.nodes.find((n) => n.id === link.fromNodeId);
                    const b = heroTopology.nodes.find((n) => n.id === link.toNodeId);
                    if (!a || !b) return null;
                    const x1 = (a.x / 100) * stageSize.w;
                    const y1 = (a.y / 100) * stageSize.h;
                    const x2 = (b.x / 100) * stageSize.w;
                    const y2 = (b.y / 100) * stageSize.h;
                    const isConsole = link.cableType === 'console';
                    const isCross = link.cableType === 'crossover';
                    const ledA = pointOnSegment(x1, y1, x2, y2, 38);
                    const ledB = pointOnSegment(x2, y2, x1, y1, 38);

                    return (
                      <g key={link.id}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={isConsole ? '#0284C7' : isCross ? '#3F4742' : '#1C201E'}
                          strokeOpacity={isConsole ? 0.65 : 0.8}
                          strokeWidth={isConsole ? 1.75 : 2.1}
                          strokeDasharray={isConsole ? '4 4' : isCross ? '6 5' : undefined}
                        />
                        {!isConsole && (
                          <>
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke="#0C6E52"
                              strokeWidth="2.4"
                              className="packet-wire"
                            />
                            <circle cx={ledA.x} cy={ledA.y} r={4.5} fill="#16A34A" stroke="#FFFFFF" strokeWidth={1.8} />
                            <circle cx={ledB.x} cy={ledB.y} r={4.5} fill="#16A34A" stroke="#FFFFFF" strokeWidth={1.8} />
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {heroTopology.nodes.map((node) => {
                  const active = openHeroNodeId === node.id;
                  const subtitle =
                    node.host?.ip ||
                    (node.modelId === 'isr-4331' ? '192.168.10.1' : 'VLAN 10');

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setOpenHeroNodeId(node.id)}
                      style={{ left: `${node.x}%`, top: `${node.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-0.5 text-center group rounded-2xl p-1 cursor-pointer"
                    >
                      <div className="transition-transform duration-150 group-hover:-translate-y-0.5">
                        <CiscoDeviceArtwork modelId={node.modelId} active={active} powerOn={node.powerOn} size="md" />
                      </div>
                      <span className="bg-white/90 px-1.5 py-0.5 rounded-md">
                        <span className="block text-[11px] font-semibold text-[#161A17] leading-tight whitespace-nowrap group-hover:text-[#0C6E52]">
                          {node.name}
                        </span>
                        <span className="block font-mono text-[10px] text-[#5F6862] tabular-data whitespace-nowrap">
                          {subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="px-4 py-3 bg-[#F7F7F3] border-t border-[#161A17]/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#434B46] truncate">{lastHeroStatus}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setOpenHeroNodeId('hero-pc')}
                    className="btn-surface px-2.5 py-1 rounded-[7px] text-[11px] font-semibold text-[#0C6E52]"
                  >
                    Open PC Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenHeroNodeId('hero-r1')}
                    className="btn-surface px-2.5 py-1 rounded-[7px] text-[11px] font-semibold"
                  >
                    Open Router CLI
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Protocol Instruments Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#161A17]">Visual concept playgrounds</h2>
          <button
            type="button"
            onClick={() => onNavigate('visualizers')}
            className="link-quiet text-xs font-medium"
          >
            Open all visualizers
          </button>
        </div>

        <div className="studio-panel rounded-[14px] overflow-hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#161A17]/[0.08]">
          {QUICK_VISUALIZERS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onNavigate('visualizers', undefined, v.id)}
              className="px-4 py-3.5 text-left hover:bg-[#E7F5EF]/50 transition-colors duration-150 group"
            >
              <div className="text-[13px] font-semibold text-[#161A17] group-hover:text-[#0C6E52] transition-colors">
                {v.title}
              </div>
              <div className="text-xs text-[#5F6862] mt-0.5 truncate">{v.detail}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Hairline Syllabus Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <h2 className="section-title text-[#161A17]">CCNA 200-301 v1.1 guided path</h2>
          <p className="text-sm text-[#5F6862] max-w-[54ch]">
            One concept per card, decoded Cisco commands, and a paired Packet Tracer lab in every chapter.
          </p>
        </div>

        <div className="border-t border-[#161A17]/[0.1] divide-y divide-[#161A17]/[0.08]">
          {CURRICULUM_MODULES.map((mod) => {
            const doneLessons = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            const complete = doneLessons === mod.lessons.length;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate('curriculum', mod.id)}
                className="w-full py-4 sm:py-5 px-2.5 -mx-2.5 rounded-lg grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center text-left hover:bg-white transition-colors duration-150 group"
              >
                <div className="md:col-span-7 flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-xs text-[#5F6862] tabular-data w-7 shrink-0">{mod.code}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display font-semibold text-[15px] text-[#161A17] group-hover:text-[#0C6E52] transition-colors">
                        {mod.title}
                      </span>
                      {mod.v11Highlights[0] && (
                        <span className="text-xs text-[#5F6862]">· {mod.v11Highlights[0]}</span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#5F6862] mt-1 line-clamp-1">{mod.summary}</p>
                  </div>
                </div>

                <div className="md:col-span-3 flex items-center gap-3 pl-11 md:pl-0">
                  <div className="flex-1 h-1.5 rounded-full bg-[#E4E5DD] overflow-hidden max-w-[120px]">
                    <div
                      className="h-full rounded-full bg-[#0C6E52]"
                      style={{ width: `${Math.min(100, mod.examWeight * 4)}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#434B46] tabular-data w-16">
                    {mod.examWeight > 0 ? `${mod.examWeight}% exam` : 'Core'}
                  </span>
                </div>

                <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-4 pl-11 md:pl-0 text-xs tabular-data">
                  <span className={complete ? 'text-[#166534] font-semibold' : 'text-[#5F6862]'}>
                    {doneLessons}/{mod.lessons.length} done
                  </span>
                  <span className="text-[#434B46] group-hover:text-[#0C6E52] group-hover:translate-x-0.5 transition-transform font-medium">
                    Study →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {openHeroNode && (
        <PacketTracerDeviceModal
          key={openHeroNode.id}
          node={openHeroNode}
          topology={heroTopology}
          onSwitchNode={(id) => setOpenHeroNodeId(id)}
          onUpdateNode={(updated) =>
            setHeroTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onUpdateOtherNode={(updated) =>
            setHeroTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onEmitEvents={(_events, summary) => setLastHeroStatus(summary)}
          onClose={() => setOpenHeroNodeId(null)}
        />
      )}
    </div>
  );
}
