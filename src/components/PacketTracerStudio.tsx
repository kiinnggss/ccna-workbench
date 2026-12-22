import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Download,
  HelpCircle,
  Layers,
  Mail,
  Monitor,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  Router,
  SkipBack,
  SkipForward,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { PT_GUIDED_LABS } from '../data/ptLabs';
import {
  createPtNode,
  evaluateLinkStatus,
  getCatalogItem,
  getUsedPorts,
  PT_CABLE_CATALOG,
  PT_DEVICE_CATALOG,
  resolveAutoConnection,
  simulatePduTrace,
  validateManualConnection,
} from '../engine/packetTracerEngine';
import type {
  PtCableType,
  PtDeviceModelId,
  PtGuidedLab,
  PtLink,
  PtMainCategory,
  PtNode,
  PtSimEvent,
  PtSimProtocol,
  PtSubCategory,
  PtSubnetZone,
  PtTopologyState,
} from '../engine/packetTracerTypes';
import { CiscoDeviceArtwork } from './CiscoDeviceArtwork';
import { InlineGlossaryText } from './InlineGlossaryText';
import { PacketTracerDeviceModal } from './PacketTracerDeviceModal';
import { PduInspectorModal } from './PduInspectorModal';

interface PacketTracerStudioProps {
  initialLabId?: string | null;
  returnLessonLabel?: string | null;
  onReturnToLesson?: () => void;
  completedTaskIds: string[];
  onTasksCompleted: (taskIds: string[], xpGain: number) => void;
}

type ToolMode = 'select' | 'delete' | 'pdu';
type SimMode = 'realtime' | 'simulation';
type StudioExperience = 'guided' | 'sandbox';

const DRAG_THRESHOLD_PX = 6;

const NETWORK_SUBCATS: { id: Exclude<PtSubCategory, 'end-devices' | 'cables'>; label: string }[] = [
  { id: 'routers', label: 'Routers' },
  { id: 'switches', label: 'Switches' },
  { id: 'hubs', label: 'Hubs' },
  { id: 'wireless', label: 'Wireless' },
  { id: 'security', label: 'Security' },
  { id: 'wan', label: 'WAN' },
];

const FILTER_PROTOCOLS: PtSimProtocol[] = ['ICMP', 'ARP', 'DHCP', 'DNS', 'HTTP', 'OSPF', 'STP'];

const ZONE_TONE_CLASSES: Record<PtSubnetZone['tone'], { bg: string; label: string; sub: string }> = {
  sage: {
    bg: 'bg-[#E9F5EE]/70 border-[#0C6E52]/20',
    label: 'text-[#084D38]',
    sub: 'text-[#2D6A54]',
  },
  sand: {
    bg: 'bg-[#F5F1E8]/80 border-[#A38A62]/25',
    label: 'text-[#5C492B]',
    sub: 'text-[#7A6542]',
  },
  amber: {
    bg: 'bg-[#FEF8E8]/80 border-[#D97706]/25',
    label: 'text-[#92400E]',
    sub: 'text-[#B45309]',
  },
  slate: {
    bg: 'bg-[#EEF1EF]/80 border-[#434B46]/20',
    label: 'text-[#161A17]',
    sub: 'text-[#5F6862]',
  },
};

function shortenPortName(portName: string): string {
  return portName
    .replace(/^GigabitEthernet/i, 'Gi')
    .replace(/^FastEthernet/i, 'Fa')
    .replace(/^Serial/i, 'Se')
    .replace(/^Ethernet/i, 'Eth')
    .replace(/^Wireless/i, 'WiFi')
    .replace(/^Console$/i, 'Con0')
    .replace(/^Coaxial/i, 'Coax');
}

function buildPixelWirePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  if (dy < 16 || dx < 16) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  const midX = (x1 + x2) / 2;
  const r = Math.min(12, dx / 4, dy / 2);
  const dirX = x2 > x1 ? 1 : -1;
  const dirY = y2 > y1 ? 1 : -1;
  return [
    `M ${x1} ${y1}`,
    `L ${midX - dirX * r} ${y1}`,
    `Q ${midX} ${y1} ${midX} ${y1 + dirY * r}`,
    `L ${midX} ${y2 - dirY * r}`,
    `Q ${midX} ${y2} ${midX + dirX * r} ${y2}`,
    `L ${x2} ${y2}`,
  ].join(' ');
}

function pointAlongLine(x1: number, y1: number, x2: number, y2: number, distPx: number): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ratio = Math.min(0.42, distPx / len);
  return { x: x1 + dx * ratio, y: y1 + dy * ratio };
}

function buildPlainJourneyStory(events: PtSimEvent[], nodes: PtNode[]): string | null {
  if (events.length === 0) return null;
  const names: string[] = [];
  for (const ev of events) {
    const nm = nodes.find((n) => n.id === ev.atNodeId)?.name ?? ev.atNodeId;
    if (names[names.length - 1] !== nm) names.push(nm);
  }
  const dropped = events.find((e) => e.status === 'dropped');
  const delivered = events.some((e) => e.status === 'delivered');
  const hops = names.slice(0, 6).join(' → ');
  if (dropped) {
    return `${hops} · Stopped: ${dropped.info}`;
  }
  if (delivered) {
    return `Packet path: ${hops} · Delivered cleanly across the network.`;
  }
  return `Packet path: ${hops}`;
}

export function PacketTracerStudio({
  initialLabId,
  returnLessonLabel,
  onReturnToLesson,
  completedTaskIds,
  onTasksCompleted,
}: PacketTracerStudioProps) {
  const [selectedLabId, setSelectedLabId] = useState<string>(initialLabId ?? PT_GUIDED_LABS[1].id);
  const activeLab: PtGuidedLab | null =
    selectedLabId === 'sandbox' ? null : (PT_GUIDED_LABS.find((l) => l.id === selectedLabId) ?? PT_GUIDED_LABS[1]);

  const [experience, setExperience] = useState<StudioExperience>(selectedLabId === 'sandbox' ? 'sandbox' : 'guided');
  const [topology, setTopology] = useState<PtTopologyState>(() =>
    activeLab ? activeLab.initialTopology() : { nodes: [], links: [] },
  );
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [simMode, setSimMode] = useState<SimMode>('realtime');
  const [showPortLabels, setShowPortLabels] = useState<boolean>(true);
  const [showAllSteps, setShowAllSteps] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [trayExpanded, setTrayExpanded] = useState<boolean>(
    !activeLab || activeLab.mode === 'build-from-scratch',
  );
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Bottom Cisco Packet Tracer Tray state
  const [mainCat, setMainCat] = useState<PtMainCategory>('end');
  const [subCat, setSubCat] = useState<Exclude<PtSubCategory, 'end-devices' | 'cables'>>('routers');
  const [activeCable, setActiveCable] = useState<PtCableType | null>(null);
  const [pendingWire, setPendingWire] = useState<{ nodeId: string; port?: string } | null>(null);
  const [portPicker, setPortPicker] = useState<{ nodeId: string; stage: 'from' | 'to' } | null>(null);

  // PDU & Simulation state
  const [pduSourceId, setPduSourceId] = useState<string | null>(null);
  const [simEvents, setSimEvents] = useState<PtSimEvent[]>([]);
  const [simStepIdx, setSimStepIdx] = useState<number>(-1);
  const [simPlaying, setSimPlaying] = useState(false);
  const [enabledFilters, setEnabledFilters] = useState<Record<PtSimProtocol, boolean>>({
    ICMP: true,
    ARP: true,
    DHCP: true,
    DNS: true,
    HTTP: true,
    OSPF: true,
    STP: true,
    TCP: true,
    UDP: true,
  });

  // Modals
  const [inspectNodeId, setInspectNodeId] = useState<string | null>(null);
  const [inspectEvent, setInspectEvent] = useState<PtSimEvent | null>(null);

  // Real-pixel canvas dimensions via ResizeObserver (eliminates stretched SVG circles!)
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 960, h: 520 });

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [experience, simMode, trayExpanded]);

  // 6px-threshold 1:1 Pointer Dragging
  const dragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    startNodeX: number;
    startNodeY: number;
    dragging: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const loadLab = (labId: string) => {
    setSelectedLabId(labId);
    const lab = labId === 'sandbox' ? null : PT_GUIDED_LABS.find((l) => l.id === labId) ?? null;
    setExperience(lab ? 'guided' : 'sandbox');
    setTopology(lab ? lab.initialTopology() : { nodes: [], links: [] });
    setSimEvents([]);
    setSimStepIdx(-1);
    setSimPlaying(false);
    setActiveCable(null);
    setPendingWire(null);
    setPortPicker(null);
    setPduSourceId(null);
    setInspectNodeId(null);
    setShowHint(false);
    setShowAllSteps(false);
    setTrayExpanded(!lab || lab.mode === 'build-from-scratch');
    setStatusMessage('');
  };

  useEffect(() => {
    if (initialLabId && initialLabId !== selectedLabId) {
      loadLab(initialLabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLabId]);

  useEffect(() => {
    if (!activeLab) return;
    const newlyDone: string[] = [];
    let xpGain = 0;
    for (const obj of activeLab.objectives) {
      if (obj.check(topology, simEvents) && !completedTaskIds.includes(obj.id)) {
        newlyDone.push(obj.id);
        xpGain += obj.xp;
      }
    }
    if (newlyDone.length > 0) {
      onTasksCompleted(newlyDone, xpGain);
    }
  }, [topology, simEvents, activeLab, completedTaskIds, onTasksCompleted]);

  const filteredEvents = useMemo(
    () => simEvents.filter((e) => enabledFilters[e.protocol] !== false),
    [simEvents, enabledFilters],
  );

  useEffect(() => {
    if (!simPlaying || filteredEvents.length === 0) return;
    const id = window.setInterval(() => {
      setSimStepIdx((prev) => {
        if (prev >= filteredEvents.length - 1) {
          setSimPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 850);
    return () => window.clearInterval(id);
  }, [simPlaying, filteredEvents.length]);

  // Active single guided step calculation
  const objectiveStates = useMemo(() => {
    if (!activeLab) return [];
    return activeLab.objectives.map((obj) => ({
      obj,
      done: obj.check(topology, simEvents),
    }));
  }, [activeLab, topology, simEvents]);

  const verifiedObjCount = objectiveStates.filter((o) => o.done).length;
  const currentStepIndex = objectiveStates.findIndex((o) => !o.done);
  const currentObjective = currentStepIndex >= 0 ? objectiveStates[currentStepIndex].obj : null;
  const allStepsDone = Boolean(activeLab && objectiveStates.length > 0 && currentStepIndex === -1);

  // Automatically expand tray when the current guided step asks for cables or new devices
  useEffect(() => {
    if (experience === 'sandbox') {
      setTrayExpanded(true);
      return;
    }
    if (currentObjective?.focusTool === 'cable') {
      setTrayExpanded(true);
      setMainCat('connections');
    } else if (currentObjective?.focusTool === 'tray') {
      setTrayExpanded(true);
    }
  }, [experience, currentObjective?.id, currentObjective?.focusTool]);

  const handlePlaceDevice = (modelId: PtDeviceModelId) => {
    setActiveCable(null);
    setPendingWire(null);
    setPortPicker(null);
    setToolMode('select');
    const offset = (topology.nodes.length % 6) * 8;
    const newNode = createPtNode(modelId, 24 + offset, 36 + (topology.nodes.length % 3) * 18);
    setTopology((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setStatusMessage(`Placed ${newNode.name} on the workspace. Click it anytime to open Desktop or CLI.`);
  };

  const handleLoadStarterOffice = () => {
    const built = PT_GUIDED_LABS[0].autoBuild();
    setTopology(built.topology);
    setStatusMessage('Dropped starter Office LAN with Switch, 2 PCs, and Printer. Click any PC to open Desktop.');
  };

  const commitConnection = (
    fromNodeId: string,
    fromPort: string,
    toNodeId: string,
    toPort: string,
    cable: Exclude<PtCableType, 'auto'>,
  ) => {
    const nodeA = topology.nodes.find((n) => n.id === fromNodeId);
    const nodeB = topology.nodes.find((n) => n.id === toNodeId);
    if (!nodeA || !nodeB) return;
    const check = validateManualConnection(nodeA, fromPort, nodeB, toPort, cable);
    if (!check.ok) {
      setStatusMessage(check.error);
      return;
    }
    const newLink: PtLink = {
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      fromNodeId,
      fromPort,
      toNodeId,
      toPort,
      cableType: cable,
      clockRate: cable === 'serial-dce' ? 64000 : undefined,
    };
    setTopology((prev) => ({ ...prev, links: [...prev.links, newLink] }));
    setPendingWire(null);
    setPortPicker(null);
    setStatusMessage(`Connected ${nodeA.name} ${shortenPortName(fromPort)} to ${nodeB.name} ${shortenPortName(toPort)}.`);
  };

  const handleAttachConsoleCable = (pcNodeId: string, targetNodeId: string) => {
    const pc = topology.nodes.find((n) => n.id === pcNodeId);
    const target = topology.nodes.find((n) => n.id === targetNodeId);
    if (!pc || !target) return;
    const newLink: PtLink = {
      id: `link-con-${Date.now()}`,
      fromNodeId: pc.id,
      fromPort: 'RS-232',
      toNodeId: target.id,
      toPort: 'Console',
      cableType: 'console',
    };
    setTopology((prev) => ({
      ...prev,
      links: [
        ...prev.links.filter(
          (l) => !(l.cableType === 'console' && (l.fromNodeId === pc.id || l.toNodeId === pc.id)),
        ),
        newLink,
      ],
    }));
    setStatusMessage(`Plugged Console cable from ${pc.name} RS-232 to ${target.name} Console.`);
  };

  const handleNodeClick = (node: PtNode) => {
    if (toolMode === 'delete') {
      setTopology((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== node.id),
        links: prev.links.filter((l) => l.fromNodeId !== node.id && l.toNodeId !== node.id),
      }));
      if (inspectNodeId === node.id) setInspectNodeId(null);
      setStatusMessage(`Removed ${node.name} and its cables.`);
      return;
    }

    if (toolMode === 'pdu') {
      if (!pduSourceId) {
        setPduSourceId(node.id);
        setStatusMessage(`Packet starts at ${node.name}. Now click the destination device.`);
      } else if (pduSourceId === node.id) {
        setPduSourceId(null);
        setStatusMessage('Cancelled packet selection.');
      } else {
        const trace = simulatePduTrace(topology, pduSourceId, node.id, 'ICMP');
        setSimEvents(trace.events);
        setSimStepIdx(trace.events.length > 0 ? 0 : -1);
        setStatusMessage(trace.summary);
        setPduSourceId(null);
        setToolMode('select');
        if (trace.events.length > 0 && simMode === 'simulation') {
          setSimPlaying(true);
        }
      }
      return;
    }

    if (activeCable) {
      if (!pendingWire) {
        if (activeCable === 'auto') {
          setPendingWire({ nodeId: node.id });
          setStatusMessage(`Wiring from ${node.name}. Click the second device to connect.`);
        } else {
          setPortPicker({ nodeId: node.id, stage: 'from' });
        }
        return;
      }
      if (pendingWire.nodeId === node.id) {
        setPendingWire(null);
        setPortPicker(null);
        setStatusMessage('Cancelled cable connection.');
        return;
      }
      if (activeCable === 'auto') {
        const nodeA = topology.nodes.find((n) => n.id === pendingWire.nodeId);
        if (!nodeA) return;
        const resolved = resolveAutoConnection(nodeA, node, topology.links);
        if (!resolved.ok) {
          setStatusMessage(resolved.error);
          setPendingWire(null);
          return;
        }
        commitConnection(nodeA.id, resolved.portA, node.id, resolved.portB, resolved.cableType);
      } else {
        setPortPicker({ nodeId: node.id, stage: 'to' });
      }
      return;
    }

    setInspectNodeId(node.id);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: PtNode) => {
    if (e.button !== 0 || toolMode !== 'select' || activeCable) return;
    dragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNodeX: node.x,
      startNodeY: node.y,
      dragging: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !canvasRef.current) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    drag.dragging = true;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, drag.startNodeX + (dx / rect.width) * 100));
    const y = Math.max(14, Math.min(86, drag.startNodeY + (dy / rect.height) * 100));
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x, y } : n)),
    }));
  };

  const handleCanvasPointerUp = () => {
    const drag = dragRef.current;
    if (drag?.dragging) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 40);
    }
    dragRef.current = null;
  };

  const handleAutoBuildLab = () => {
    if (!activeLab) return;
    const built = activeLab.autoBuild();
    setTopology(built.topology);
    if (built.sampleTrace) {
      const trace = simulatePduTrace(
        built.topology,
        built.sampleTrace.srcId,
        built.sampleTrace.dstId,
        built.sampleTrace.protocol,
      );
      setSimEvents(trace.events);
      setSimStepIdx(trace.events.length > 0 ? 0 : -1);
      setStatusMessage(trace.summary);
    } else {
      setStatusMessage(`Loaded working solution for ${activeLab.title}. Click any device to explore how it works.`);
    }
  };

  const handleExportTopology = () => {
    const blob = new Blob([JSON.stringify(topology, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedLabId}.pkt.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentSimEvent = simStepIdx >= 0 ? filteredEvents[simStepIdx] ?? null : null;
  const envelopeNode = currentSimEvent ? topology.nodes.find((n) => n.id === currentSimEvent.atNodeId) : null;
  const inspectNode = inspectNodeId ? topology.nodes.find((n) => n.id === inspectNodeId) ?? null : null;
  const journeyStory = useMemo(() => buildPlainJourneyStory(simEvents, topology.nodes), [simEvents, topology.nodes]);

  const visibleTrayDevices =
    mainCat === 'network'
      ? PT_DEVICE_CATALOG.filter((d) => d.subCategory === subCat)
      : mainCat === 'end'
        ? PT_DEVICE_CATALOG.filter((d) => d.mainCategory === 'end')
        : [];

  const showGuidedRail = experience === 'guided' && Boolean(activeLab);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4">
      {/* Unified Single-Frame Packet Tracer Studio Shell */}
      <div className="studio-panel rounded-[20px] overflow-hidden bg-white flex flex-col">
        {/* 1. Slim Unified Studio Top Bar */}
        <div className="px-4 py-2.5 bg-[#F7F7F3] border-b border-[#161A17]/[0.09] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {onReturnToLesson && returnLessonLabel && (
              <button
                type="button"
                onClick={onReturnToLesson}
                className="btn-surface inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[#0C6E52]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to {returnLessonLabel}
              </button>
            )}

            <select
              aria-label="Choose guided lab or free sandbox"
              value={selectedLabId}
              onChange={(e) => loadLab(e.target.value)}
              className="px-3 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.14] text-xs font-semibold text-[#161A17] max-w-[300px]"
            >
              <option value="sandbox">Free Sandbox · Blank Canvas</option>
              {PT_GUIDED_LABS.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.title}
                </option>
              ))}
            </select>

            {activeLab && (
              <div className="inline-flex items-center rounded-[8px] bg-[#EFEFEA] border border-[#161A17]/[0.1] p-0.5 text-[11px]">
                {(
                  [
                    ['guided', 'Guided'],
                    ['sandbox', 'Sandbox'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setExperience(mode)}
                    className={`px-2.5 py-1 rounded-[6px] font-medium transition-colors ${
                      experience === mode
                        ? 'bg-white text-[#161A17] font-semibold shadow-sm'
                        : 'text-[#5F6862] hover:text-[#161A17]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Realtime vs Simulation Segmented Control */}
            <div className="inline-flex items-center rounded-[8px] bg-[#EFEFEA] border border-[#161A17]/[0.1] p-0.5 text-xs">
              {(
                [
                  ['realtime', 'Realtime'],
                  ['simulation', 'Simulation'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSimMode(m)}
                  className={`px-3 py-1 rounded-[6px] font-medium transition-colors ${
                    simMode === m ? 'bg-[#161A17] text-white font-semibold' : 'text-[#5F6862] hover:text-[#161A17]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportTopology}
              title="Export topology JSON"
              aria-label="Export topology JSON"
              className="btn-surface p-1.5 rounded-[8px]"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => loadLab(selectedLabId)}
              title="Reset workspace"
              aria-label="Reset workspace"
              className="btn-surface p-1.5 rounded-[8px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. Main Split Workspace: Single-Step Guided Coach + Full-Bleed Canvas + Optional Simulation Drawer */}
        <div className="grid lg:grid-cols-12 min-h-[520px] sm:min-h-[560px]">
          {/* Left Single-Step Guided Coach Panel */}
          {showGuidedRail && activeLab && (
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#161A17]/[0.09] bg-[#FAFBF8] p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] tabular-data">
                    <span className="font-semibold text-[#0C6E52]">{activeLab.difficulty}</span>
                    <span className="text-[#5F6862]">
                      {verifiedObjCount}/{activeLab.objectives.length} done
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E4E5DD] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0C6E52] transition-[width] duration-300"
                      style={{
                        width: `${Math.round((verifiedObjCount / Math.max(1, activeLab.objectives.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <h1 className="font-display text-base font-semibold text-[#161A17] pt-1 leading-snug">
                    {activeLab.title}
                  </h1>
                  <p className="text-xs text-[#434B46] leading-relaxed">
                    <InlineGlossaryText text={activeLab.plainGoal ?? activeLab.summary} />
                  </p>
                </div>

                {/* Active Single Step Spotlight */}
                {allStepsDone ? (
                  <div className="p-4 rounded-[12px] bg-[#ECFDF3] border border-[#86EFAC] space-y-2 confirm-once">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      Lab complete
                    </div>
                    <p className="text-xs text-[#166534] leading-relaxed">
                      Every step in this lab passed. Click any device to keep experimenting, switch to Simulation mode to inspect packets layer by layer, or move to the next lab.
                    </p>
                  </div>
                ) : (
                  currentObjective && (
                    <div className="p-4 rounded-[12px] bg-white border border-[#161A17]/[0.12] shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#0C6E52] tabular-data">
                          Step {currentStepIndex + 1} of {activeLab.objectives.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowHint((h) => !h)}
                          className="inline-flex items-center gap-1 text-[11px] text-[#5F6862] hover:text-[#161A17]"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          {showHint ? 'Hide hint' : 'Hint'}
                        </button>
                      </div>

                      <div className="font-display text-sm font-semibold text-[#161A17] leading-snug">
                        {currentObjective.title}
                      </div>

                      {currentObjective.why && (
                        <p className="text-xs text-[#434B46] leading-relaxed">
                          <InlineGlossaryText text={currentObjective.why} />
                        </p>
                      )}

                      <div className="p-3 rounded-[9px] bg-[#E7F5EF]/60 border border-[#A7DFCA] text-xs text-[#084D38] leading-relaxed">
                        <strong className="font-semibold block text-[11px] mb-0.5">What to do now</strong>
                        <InlineGlossaryText text={currentObjective.instruction} />
                      </div>

                      {showHint && (
                        <div className="font-mono text-[11px] px-3 py-2 rounded-[8px] bg-[#161A17] text-[#6EE7B7] leading-relaxed">
                          {currentObjective.hint}
                        </div>
                      )}
                    </div>
                  )
                )}

                {/* Collapsible Full Step Checklist */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAllSteps((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-medium text-[#5F6862] hover:text-[#161A17] py-1"
                  >
                    <span>All lab steps</span>
                    {showAllSteps ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {showAllSteps && (
                    <div className="mt-1.5 space-y-1.5">
                      {objectiveStates.map(({ obj, done }, idx) => (
                        <div
                          key={obj.id}
                          className={`flex items-start gap-2 text-xs px-2.5 py-2 rounded-[8px] ${
                            done ? 'bg-[#ECFDF3]/70 text-[#166534]' : 'bg-[#F7F7F3] text-[#434B46]'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[#768079] shrink-0 mt-0.5" />
                          )}
                          <span className="leading-snug">
                            {idx + 1}. {obj.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAutoBuildLab}
                className="btn-surface w-full py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0C6E52]" />
                Show working solution
              </button>
            </aside>
          )}

          {/* Center Full-Bleed Crisp White Dot-Matrix Drafting Sheet */}
          <div
            className={`${
              showGuidedRail && simMode === 'simulation'
                ? 'lg:col-span-6'
                : showGuidedRail || simMode === 'simulation'
                  ? 'lg:col-span-9'
                  : 'lg:col-span-12'
            } relative flex flex-col`}
          >
            <div
              ref={canvasRef}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className="dot-canvas relative flex-1 min-h-[460px] sm:min-h-[540px] overflow-hidden select-none"
            >
              {/* Floating Slim Vertical Left Tool Rail */}
              <div
                aria-label="Canvas tools"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-30 bg-white/95 backdrop-blur-md border border-[#161A17]/[0.12] rounded-[12px] p-1.5 shadow-sm flex flex-col gap-1"
              >
                {(
                  [
                    ['select', 'Select or open device', MousePointer2],
                    ['pdu', 'Send test packet', Mail],
                    ['delete', 'Delete device or cable', Trash2],
                  ] as [ToolMode, string, typeof MousePointer2][]
                ).map(([mode, title, Icon]) => {
                  const active = toolMode === mode && !activeCable;
                  const beacon = showGuidedRail && currentObjective?.focusTool === mode && !active;
                  return (
                    <button
                      key={mode}
                      type="button"
                      title={title}
                      aria-label={title}
                      onClick={() => {
                        setToolMode(mode);
                        setActiveCable(null);
                        setPendingWire(null);
                        setPortPicker(null);
                        setPduSourceId(null);
                      }}
                      className={`p-2 rounded-[8px] transition-colors ${
                        active
                          ? 'bg-[#0C6E52] text-white shadow-sm'
                          : 'text-[#434B46] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                      } ${beacon ? 'beacon-ring ring-1 ring-[#0C6E52]' : ''}`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}

                <div className="h-[1px] bg-[#161A17]/[0.09] my-0.5" aria-hidden="true" />

                <button
                  type="button"
                  title="Wire a cable"
                  aria-label="Wire a cable"
                  onClick={() => {
                    setMainCat('connections');
                    setTrayExpanded(true);
                    setActiveCable((prev) => (prev ? null : 'auto'));
                    setToolMode('select');
                  }}
                  className={`p-2 rounded-[8px] transition-colors ${
                    activeCable
                      ? 'bg-[#0C6E52] text-white shadow-sm'
                      : 'text-[#434B46] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                  } ${showGuidedRail && currentObjective?.focusTool === 'cable' && !activeCable ? 'beacon-ring ring-1 ring-[#0C6E52]' : ''}`}
                >
                  <Cable className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  title={showPortLabels ? 'Hide port labels' : 'Show port labels'}
                  aria-label="Toggle port labels"
                  onClick={() => setShowPortLabels((v) => !v)}
                  className={`p-2 rounded-[8px] transition-colors ${
                    showPortLabels
                      ? 'bg-[#E7F5EF] text-[#084D38]'
                      : 'text-[#5F6862] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                  }`}
                >
                  <Tag className="w-4 h-4" />
                </button>
              </div>

              {/* Active Mode Pill (only appears when wiring or picking PDU destination) */}
              {(activeCable || toolMode === 'pdu' || toolMode === 'delete') && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#161A17] text-white text-xs font-medium shadow-md flex items-center gap-2.5">
                  <span>
                    {activeCable
                      ? `${PT_CABLE_CATALOG.find((c) => c.id === activeCable)?.name}: ${pendingWire ? 'click destination device' : 'click first device'}`
                      : toolMode === 'pdu'
                        ? pduSourceId
                          ? 'Click destination device to send test packet'
                          : 'Click source device to send test packet'
                        : 'Delete mode: click any device or cable to remove'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCable(null);
                      setPendingWire(null);
                      setPortPicker(null);
                      setPduSourceId(null);
                      setToolMode('select');
                    }}
                    className="text-[11px] underline text-[#A7F3D0]"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* Architectural Tinted Subnet Backdrop Zones */}
              {topology.zones?.map((zone) => {
                const tone = ZONE_TONE_CLASSES[zone.tone];
                return (
                  <div
                    key={zone.id}
                    style={{
                      left: `${zone.x}%`,
                      top: `${zone.y}%`,
                      width: `${zone.width}%`,
                      height: `${zone.height}%`,
                    }}
                    className={`absolute rounded-[18px] border border-dashed pointer-events-none z-0 p-3.5 ${tone.bg}`}
                  >
                    <div className={`text-xs font-semibold leading-tight ${tone.label}`}>{zone.label}</div>
                    {zone.sublabel && (
                      <div className={`font-mono text-[10px] mt-0.5 tabular-data ${tone.sub}`}>{zone.sublabel}</div>
                    )}
                  </div>
                );
              })}

              {/* Empty State Guidance */}
              {topology.nodes.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 z-10">
                  <div className="text-sm font-semibold text-[#161A17]">Clean drafting sheet</div>
                  <p className="text-xs text-[#5F6862] mt-1 max-w-[44ch] leading-relaxed">
                    Pick a Switch, Router, PC, or Printer from the bottom drawer to place it here, or load a ready-made office network in one tap.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleLoadStarterOffice}
                      className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                    >
                      Drop starter Office LAN
                    </button>
                    {activeLab && (
                      <button
                        type="button"
                        onClick={handleAutoBuildLab}
                        className="btn-surface px-4 py-2 rounded-[9px] text-xs font-medium"
                      >
                        Show working solution
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Pixel-Exact SVG Cables, True Round Link LEDs & Port Labels */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
                viewBox={`0 0 ${canvasSize.w} ${canvasSize.h}`}
              >
                {topology.links.map((link) => {
                  const a = topology.nodes.find((n) => n.id === link.fromNodeId);
                  const b = topology.nodes.find((n) => n.id === link.toNodeId);
                  if (!a || !b) return null;

                  const x1 = (a.x / 100) * canvasSize.w;
                  const y1 = (a.y / 100) * canvasSize.h;
                  const x2 = (b.x / 100) * canvasSize.w;
                  const y2 = (b.y / 100) * canvasSize.h;

                  const cableSpec = PT_CABLE_CATALOG.find((c) => c.id === link.cableType);
                  const status = evaluateLinkStatus(link, topology.nodes);
                  const d = buildPixelWirePath(x1, y1, x2, y2);

                  // Place true round/crisp LEDs 46px away from node centers
                  const ledA = pointAlongLine(x1, y1, x2, y2, 46);
                  const ledB = pointAlongLine(x2, y2, x1, y1, 46);
                  const statusColor = (st: string) =>
                    st === 'up' ? '#16A34A' : st === 'blocking' ? '#D97706' : '#DC2626';

                  return (
                    <g key={link.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={cableSpec?.color ?? '#1C201E'}
                        strokeOpacity={status.fromStatus === 'up' ? 0.82 : 0.4}
                        strokeWidth={link.cableType === 'console' ? 2 : 2.25}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={cableSpec?.dashed ? '6 5' : undefined}
                      />
                      {status.fromStatus === 'up' && link.cableType !== 'console' && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#0C6E52"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          className="packet-wire"
                        />
                      )}
                      {/* Crisp True-Circle Link LEDs */}
                      <circle
                        cx={ledA.x}
                        cy={ledA.y}
                        r={5}
                        fill={statusColor(status.fromStatus)}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                      <circle
                        cx={ledB.x}
                        cy={ledB.y}
                        r={5}
                        fill={statusColor(status.toStatus)}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                      {showPortLabels && (
                        <>
                          <text
                            x={ledA.x}
                            y={ledA.y - 10}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#434B46"
                          >
                            {shortenPortName(link.fromPort)}
                          </text>
                          <text
                            x={ledB.x}
                            y={ledB.y - 10}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#434B46"
                          >
                            {shortenPortName(link.toPort)}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Clickable Link Delete Badges in Delete Mode */}
              {toolMode === 'delete' &&
                topology.links.map((link) => {
                  const a = topology.nodes.find((n) => n.id === link.fromNodeId);
                  const b = topology.nodes.find((n) => n.id === link.toNodeId);
                  if (!a || !b) return null;
                  return (
                    <button
                      key={`del-${link.id}`}
                      type="button"
                      onClick={() =>
                        setTopology((prev) => ({ ...prev, links: prev.links.filter((l) => l.id !== link.id) }))
                      }
                      style={{ left: `${(a.x + b.x) / 2}%`, top: `${(a.y + b.y) / 2}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-semibold z-30 shadow-sm"
                    >
                      Cut
                    </button>
                  );
                })}

              {/* Animated Simulation PDU Envelope */}
              {simMode === 'simulation' && currentSimEvent && envelopeNode && (
                <button
                  type="button"
                  onClick={() => setInspectEvent(currentSimEvent)}
                  style={{
                    left: `${envelopeNode.x}%`,
                    top: `${Math.max(12, envelopeNode.y - 12)}%`,
                    backgroundColor: currentSimEvent.status === 'dropped' ? '#DC2626' : currentSimEvent.color,
                  }}
                  title="Click envelope to inspect all 7 OSI layers"
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2.5 py-1 rounded-full text-white font-mono text-[10px] font-bold shadow-md flex items-center gap-1 transition-all duration-500 ease-in-out ring-2 ring-white"
                >
                  <Mail className="w-3 h-3" />
                  {currentSimEvent.protocol}
                  {currentSimEvent.status === 'dropped' ? ' ✕' : ''}
                </button>
              )}

              {/* Illustrated Draggable / Clickable Cisco Device Nodes */}
              {topology.nodes.map((node) => {
                const spec = getCatalogItem(node.modelId);
                const isWireSrc = pendingWire?.nodeId === node.id || pduSourceId === node.id;
                const isInspected = inspectNodeId === node.id;
                const isBeaconTarget =
                  showGuidedRail && currentObjective?.focusNodeId === node.id && !inspectNodeId && !activeCable;
                const primaryIp =
                  node.host?.ip ||
                  (node.cli
                    ? Object.values(node.cli.config.interfaces).find((i) => i.ip && !i.shutdown)?.ip
                    : '') ||
                  spec.shortLabel;

                return (
                  <div
                    key={node.id}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    onClick={() => {
                      if (suppressNextClickRef.current) return;
                      handleNodeClick(node);
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Open ${node.name} (${spec.displayName})`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNodeClick(node);
                      }
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 cursor-pointer group rounded-2xl p-1"
                  >
                    {isBeaconTarget && (
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-[#0C6E52] text-white text-[10px] font-semibold shadow-sm pointer-events-none">
                        Click here
                      </span>
                    )}

                    <div
                      className={`relative rounded-[16px] p-1 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                        isBeaconTarget ? 'beacon-ring' : ''
                      }`}
                    >
                      <CiscoDeviceArtwork
                        modelId={node.modelId}
                        active={isWireSrc || isInspected}
                        powerOn={node.powerOn}
                        size="md"
                      />
                    </div>

                    <div className="px-1.5 py-0.5 rounded-md bg-white/88 backdrop-blur-[2px] text-center">
                      <div className="text-[11px] font-semibold text-[#161A17] whitespace-nowrap leading-tight group-hover:text-[#0C6E52] transition-colors">
                        {node.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#5F6862] whitespace-nowrap tabular-data">
                        {primaryIp}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Manual Port Picker Popover */}
              {portPicker && (() => {
                const target = topology.nodes.find((n) => n.id === portPicker.nodeId);
                if (!target) return null;
                const used = getUsedPorts(topology.links, target.id);
                return (
                  <div
                    style={{
                      left: `${Math.min(76, Math.max(24, target.x))}%`,
                      top: `${Math.min(72, Math.max(20, target.y))}%`,
                    }}
                    className="absolute -translate-x-1/2 z-40 studio-panel-elevated rounded-[12px] p-2.5 w-56 space-y-1 bg-white"
                  >
                    <div className="text-[11px] font-semibold text-[#161A17] px-1.5 pb-1 border-b border-[#161A17]/[0.09]">
                      Pick port on {target.name}
                    </div>
                    {target.ports.map((p) => {
                      const busy = used.has(p.name) && activeCable !== 'wireless';
                      return (
                        <button
                          key={p.name}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (portPicker.stage === 'from') {
                              setPendingWire({ nodeId: target.id, port: p.name });
                              setPortPicker(null);
                              setStatusMessage(`Plugged into ${target.name} ${shortenPortName(p.name)}. Click destination device.`);
                            } else if (pendingWire?.port && activeCable && activeCable !== 'auto') {
                              commitConnection(pendingWire.nodeId, pendingWire.port, target.id, p.name, activeCable);
                            }
                          }}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-[7px] text-xs hover:bg-[#E7F5EF] disabled:opacity-35 text-left"
                        >
                          <span className="font-mono text-[#161A17]">{p.name}</span>
                          <span className="text-[10px] text-[#5F6862]">{busy ? 'in use' : p.media}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setPortPicker(null);
                        setPendingWire(null);
                      }}
                      className="w-full text-center text-[11px] text-[#5F6862] hover:text-[#161A17] pt-1"
                    >
                      Cancel
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* Plain-English "What Just Happened?" Trace Ribbon */}
            {(journeyStory || statusMessage) && (
              <div className="px-4 py-2.5 bg-[#FAFBF8] border-t border-[#161A17]/[0.09] flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[#161A17] leading-snug">{journeyStory ?? statusMessage}</span>
                {simEvents.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setInspectEvent(currentSimEvent ?? simEvents[0])}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#E7F5EF] text-[#084D38] font-semibold hover:bg-[#D4EDE1] transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Inspect 7 OSI layers
                    </button>
                    {simMode === 'realtime' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSimMode('simulation');
                          setSimStepIdx(0);
                          setSimPlaying(true);
                        }}
                        className="text-xs font-medium text-[#0C6E52] hover:underline"
                      >
                        Replay in Simulation
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Simulation Panel (only visible in Simulation Mode) */}
          {simMode === 'simulation' && (
            <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-[#161A17]/[0.09] bg-[#FAFBF8] p-4 flex flex-col justify-between gap-4 max-h-[580px]">
              <div className="space-y-3 flex-1 overflow-hidden flex flex-col">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-[#161A17]">Packet Simulation</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSimEvents([]);
                      setSimStepIdx(-1);
                      setSimPlaying(false);
                    }}
                    className="text-xs font-medium text-[#0C6E52] hover:underline"
                  >
                    Clear
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2 py-1">
                  <button
                    type="button"
                    aria-label="Previous simulation step"
                    onClick={() => {
                      setSimPlaying(false);
                      setSimStepIdx((i) => Math.max(0, i - 1));
                    }}
                    className="btn-surface p-2 rounded-[9px]"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={simPlaying ? 'Pause simulation' : 'Play simulation'}
                    onClick={() => {
                      if (filteredEvents.length === 0) return;
                      if (simStepIdx >= filteredEvents.length - 1) setSimStepIdx(0);
                      setSimPlaying((p) => !p);
                    }}
                    className="cta-primary px-4 py-2 rounded-[9px]"
                  >
                    {simPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Step forward"
                    onClick={() => {
                      setSimPlaying(false);
                      setSimStepIdx((i) => Math.min(filteredEvents.length - 1, i + 1));
                    }}
                    className="btn-surface p-2 rounded-[9px]"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto rounded-[10px] bg-white border border-[#161A17]/[0.1]">
                  {filteredEvents.length === 0 ? (
                    <div className="p-4 text-xs text-[#5F6862] text-center leading-relaxed">
                      Click the envelope tool on the left rail, then pick two devices to watch packets move hop by hop.
                    </div>
                  ) : (
                    <table className="w-full text-left text-[11px] font-mono tabular-data border-collapse">
                      <thead>
                        <tr className="border-b border-[#161A17]/[0.1] text-[#5F6862]">
                          <th className="py-1.5 px-2">Time</th>
                          <th className="py-1.5 px-2">At Device</th>
                          <th className="py-1.5 px-2">Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#161A17]/[0.07]">
                        {filteredEvents.map((ev, idx) => {
                          const active = idx === simStepIdx;
                          const atName = topology.nodes.find((n) => n.id === ev.atNodeId)?.name ?? ev.atNodeId;
                          return (
                            <tr
                              key={ev.id}
                              onClick={() => {
                                setSimStepIdx(idx);
                                setInspectEvent(ev);
                              }}
                              className={`cursor-pointer ${
                                active ? 'bg-[#E7F5EF] text-[#084D38] font-semibold' : 'text-[#161A17] hover:bg-[#F7F7F3]'
                              }`}
                            >
                              <td className="py-1.5 px-2">{ev.timeSec.toFixed(3)}</td>
                              <td className="py-1.5 px-2 truncate max-w-[92px]">{atName}</td>
                              <td className="py-1.5 px-2 flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: ev.status === 'dropped' ? '#DC2626' : ev.color }}
                                />
                                {ev.protocol}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="pt-2 border-t border-[#161A17]/[0.09] space-y-2">
                  <div className="text-[11px] font-semibold text-[#161A17]">Protocol Filters</div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    {FILTER_PROTOCOLS.map((proto) => (
                      <label key={proto} className="inline-flex items-center gap-1.5 text-[#434B46] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enabledFilters[proto]}
                          onChange={(e) =>
                            setEnabledFilters((prev) => ({ ...prev, [proto]: e.target.checked }))
                          }
                          className="accent-[#0C6E52] rounded"
                        />
                        {proto}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* 3. Docked Collapsible Hardware & Cable Drawer */}
        <div className="border-t border-[#161A17]/[0.09] bg-[#F7F7F3]">
          <button
            type="button"
            onClick={() => setTrayExpanded((v) => !v)}
            className="w-full px-4 py-2 flex items-center justify-between text-xs text-[#434B46] hover:text-[#161A17] transition-colors"
          >
            <span className="font-semibold text-[#161A17]">
              Hardware &amp; Cables Drawer
              <span className="font-normal text-[#5F6862] ml-2">
                31 Cisco models · 10 cable types
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0C6E52]">
              {trayExpanded ? 'Collapse' : 'Open tray'}
              {trayExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </span>
          </button>

          {trayExpanded && (
            <div className="px-4 pb-3.5 pt-1 grid lg:grid-cols-12 gap-3 items-center border-t border-[#161A17]/[0.07]">
              <div className="lg:col-span-4 space-y-2 lg:border-r lg:border-[#161A17]/[0.09] lg:pr-3">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ['network', 'Network', Router],
                      ['end', 'End Devices', Monitor],
                      ['connections', 'Cables', Cable],
                    ] as [PtMainCategory, string, typeof Router][]
                  ).map(([cat, label, Icon]) => {
                    const active = mainCat === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMainCat(cat)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#161A17] border-[#161A17] text-white'
                            : 'bg-white border-[#161A17]/[0.12] text-[#434B46] hover:text-[#161A17]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {mainCat === 'network' && (
                  <div className="flex flex-wrap gap-1">
                    {NETWORK_SUBCATS.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setSubCat(sc.id)}
                        className={`px-2.5 py-1 rounded-[7px] text-[11px] font-medium transition-colors ${
                          subCat === sc.id
                            ? 'bg-[#E7F5EF] text-[#084D38] font-semibold'
                            : 'text-[#5F6862] hover:text-[#161A17] hover:bg-white'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-8 flex items-center gap-2 overflow-x-auto pb-1">
                {mainCat === 'connections'
                  ? PT_CABLE_CATALOG.map((cable) => {
                      const selected = activeCable === cable.id;
                      return (
                        <button
                          key={cable.id}
                          type="button"
                          title={cable.description}
                          onClick={() => {
                            setActiveCable(selected ? null : cable.id);
                            setPendingWire(null);
                            setPortPicker(null);
                            setToolMode('select');
                          }}
                          className={`shrink-0 px-3 py-2 rounded-[10px] border text-left transition-colors min-w-[96px] ${
                            selected
                              ? 'bg-[#E7F5EF] border-[#0C6E52] text-[#084D38]'
                              : 'bg-white border-[#161A17]/[0.11] text-[#161A17] hover:border-[#0C6E52]'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <span
                              className="block w-8 h-[2.5px] rounded-full"
                              style={{
                                backgroundColor: cable.dashed ? 'transparent' : cable.color,
                                borderTop: cable.dashed ? `2.5px dashed ${cable.color}` : undefined,
                              }}
                            />
                          </div>
                          <div className="text-xs font-medium whitespace-nowrap">{cable.shortName}</div>
                        </button>
                      );
                    })
                  : visibleTrayDevices.map((dev) => (
                      <button
                        key={dev.modelId}
                        type="button"
                        title={dev.description}
                        onClick={() => handlePlaceDevice(dev.modelId)}
                        className="shrink-0 px-2.5 py-1.5 rounded-[10px] bg-white border border-[#161A17]/[0.11] hover:border-[#0C6E52] hover:bg-[#E7F5EF]/50 transition-colors flex flex-col items-center gap-1 min-w-[84px]"
                      >
                        <CiscoDeviceArtwork modelId={dev.modelId} size="sm" />
                        <span className="text-[11px] font-medium text-[#161A17] whitespace-nowrap">
                          {dev.shortLabel}
                        </span>
                      </button>
                    ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Packet Tracer Device Window Modal */}
      {inspectNode && (
        <PacketTracerDeviceModal
          key={inspectNode.id}
          node={inspectNode}
          topology={topology}
          onSwitchNode={(id) => setInspectNodeId(id)}
          onAttachConsoleCable={handleAttachConsoleCable}
          onUpdateNode={(updated) =>
            setTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onUpdateOtherNode={(updated) =>
            setTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onEmitEvents={(events, summary) => {
            setSimEvents(events);
            setSimStepIdx(events.length > 0 ? 0 : -1);
            setStatusMessage(summary);
          }}
          onClose={() => setInspectNodeId(null)}
        />
      )}

      {/* 7-Layer OSI PDU Inspector Modal */}
      {inspectEvent && (
        <PduInspectorModal
          event={inspectEvent}
          nodes={topology.nodes}
          onClose={() => setInspectEvent(null)}
        />
      )}
    </div>
  );
}
