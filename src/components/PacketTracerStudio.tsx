import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cable,
  CheckCircle2,
  Circle,
  Cloud,
  Cpu,
  Download,
  HelpCircle,
  Laptop,
  Mail,
  Monitor,
  MousePointer2,
  Pause,
  Phone,
  Play,
  Printer,
  Radio,
  RotateCcw,
  Router,
  Server,
  Shield,
  SkipBack,
  SkipForward,
  Smartphone,
  Tablet,
  Trash2,
  Tv,
  Wifi,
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
  PtTopologyState,
} from '../engine/packetTracerTypes';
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

const NETWORK_SUBCATS: { id: Exclude<PtSubCategory, 'end-devices' | 'cables'>; label: string }[] = [
  { id: 'routers', label: 'Routers' },
  { id: 'switches', label: 'Switches' },
  { id: 'hubs', label: 'Hubs' },
  { id: 'wireless', label: 'Wireless' },
  { id: 'security', label: 'Security' },
  { id: 'wan', label: 'WAN' },
];

const FILTER_PROTOCOLS: PtSimProtocol[] = ['ICMP', 'ARP', 'DHCP', 'DNS', 'HTTP', 'OSPF', 'STP'];

function getDeviceIcon(modelId: PtDeviceModelId) {
  const spec = getCatalogItem(modelId);
  if (modelId === 'pc-pt') return Monitor;
  if (modelId === 'laptop-pt') return Laptop;
  if (modelId === 'server-pt') return Server;
  if (modelId === 'printer-pt') return Printer;
  if (modelId === 'ip-phone') return Phone;
  if (modelId === 'tablet-pt') return Tablet;
  if (modelId === 'smartphone-pt') return Smartphone;
  if (modelId === 'tv-pt') return Tv;
  if (spec.subCategory === 'routers') return Router;
  if (spec.subCategory === 'switches') return Cpu;
  if (spec.subCategory === 'hubs') return Radio;
  if (spec.subCategory === 'wireless') return Wifi;
  if (spec.subCategory === 'security') return Shield;
  return Cloud;
}

function buildCablePath(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) / 2;
  if (Math.abs(y1 - y2) < 8 || Math.abs(x1 - x2) < 8) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
}

export function PacketTracerStudio({
  initialLabId,
  returnLessonLabel,
  onReturnToLesson,
  completedTaskIds,
  onTasksCompleted,
}: PacketTracerStudioProps) {
  const [selectedLabId, setSelectedLabId] = useState<string>(initialLabId ?? PT_GUIDED_LABS[0].id);
  const activeLab: PtGuidedLab | null =
    selectedLabId === 'sandbox' ? null : (PT_GUIDED_LABS.find((l) => l.id === selectedLabId) ?? PT_GUIDED_LABS[0]);

  const [topology, setTopology] = useState<PtTopologyState>(() =>
    activeLab ? activeLab.initialTopology() : { nodes: [], links: [] },
  );
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [simMode, setSimMode] = useState<SimMode>('realtime');
  const [statusBanner, setStatusBanner] = useState<string>(
    'Click a device in the bottom tray to place it, drag devices 1:1 to arrange, or click any device to open CLI / Desktop.',
  );

  // Bottom Cisco Packet Tracer Tray state
  const [mainCat, setMainCat] = useState<PtMainCategory>('network');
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

  // Modals & Drawers
  const [inspectNodeId, setInspectNodeId] = useState<string | null>(null);
  const [inspectEvent, setInspectEvent] = useState<PtSimEvent | null>(null);
  const [showLabDrawer, setShowLabDrawer] = useState<boolean>(Boolean(activeLab));
  const [showHintId, setShowHintId] = useState<string | null>(null);

  // 1:1 Pointer Dragging state
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ nodeId: string; moved: boolean } | null>(null);

  const loadLab = (labId: string) => {
    setSelectedLabId(labId);
    const lab = labId === 'sandbox' ? null : PT_GUIDED_LABS.find((l) => l.id === labId) ?? null;
    setTopology(lab ? lab.initialTopology() : { nodes: [], links: [] });
    setSimEvents([]);
    setSimStepIdx(-1);
    setSimPlaying(false);
    setActiveCable(null);
    setPendingWire(null);
    setPortPicker(null);
    setPduSourceId(null);
    setInspectNodeId(null);
    setShowLabDrawer(Boolean(lab));
    setStatusBanner(lab ? `Loaded ${lab.title}` : 'Blank Packet Tracer Sandbox ready — place devices from the tray below.');
  };

  useEffect(() => {
    if (initialLabId && initialLabId !== selectedLabId) {
      loadLab(initialLabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLabId]);

  // Evaluate guided lab objectives whenever topology or events change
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

  // Auto-play Simulation timer
  const filteredEvents = simEvents.filter((e) => enabledFilters[e.protocol] !== false);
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

  const handlePlaceDevice = (modelId: PtDeviceModelId) => {
    setActiveCable(null);
    setPendingWire(null);
    setPortPicker(null);
    setToolMode('select');
    const offset = (topology.nodes.length % 6) * 7;
    const newNode = createPtNode(modelId, 24 + offset, 34 + (topology.nodes.length % 3) * 18);
    setTopology((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setStatusBanner(`Placed ${newNode.name} (${getCatalogItem(modelId).displayName}). Drag to position or click to configure.`);
  };

  const commitConnection = (fromNodeId: string, fromPort: string, toNodeId: string, toPort: string, cable: Exclude<PtCableType, 'auto'>) => {
    const nodeA = topology.nodes.find((n) => n.id === fromNodeId);
    const nodeB = topology.nodes.find((n) => n.id === toNodeId);
    if (!nodeA || !nodeB) return;
    const check = validateManualConnection(nodeA, fromPort, nodeB, toPort, cable);
    if (!check.ok) {
      setStatusBanner(check.error);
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
    setStatusBanner(`Connected ${nodeA.name} (${fromPort}) ↔ ${nodeB.name} (${toPort}) via ${cable}.`);
  };

  const handleNodeClick = (node: PtNode) => {
    if (toolMode === 'delete') {
      setTopology((prev) => ({
        nodes: prev.nodes.filter((n) => n.id !== node.id),
        links: prev.links.filter((l) => l.fromNodeId !== node.id && l.toNodeId !== node.id),
      }));
      setStatusBanner(`Deleted ${node.name} and its attached cables.`);
      return;
    }

    if (toolMode === 'pdu') {
      if (!pduSourceId) {
        setPduSourceId(node.id);
        setStatusBanner(`Simple PDU source: ${node.name}. Now click destination device.`);
      } else if (pduSourceId === node.id) {
        setPduSourceId(null);
        setStatusBanner('Cancelled PDU selection.');
      } else {
        const trace = simulatePduTrace(topology, pduSourceId, node.id, 'ICMP');
        setSimEvents(trace.events);
        setSimStepIdx(trace.events.length > 0 ? 0 : -1);
        setStatusBanner(trace.summary);
        setPduSourceId(null);
        if (simMode === 'simulation' && trace.events.length > 0) {
          setSimPlaying(true);
        }
      }
      return;
    }

    // Cable wiring mode
    if (activeCable) {
      if (!pendingWire) {
        if (activeCable === 'auto') {
          setPendingWire({ nodeId: node.id });
          setStatusBanner(`Auto-Cable started at ${node.name}. Click second device to connect.`);
        } else {
          setPortPicker({ nodeId: node.id, stage: 'from' });
        }
        return;
      }
      if (pendingWire.nodeId === node.id) {
        setPendingWire(null);
        setPortPicker(null);
        setStatusBanner('Cancelled cable connection.');
        return;
      }
      if (activeCable === 'auto') {
        const nodeA = topology.nodes.find((n) => n.id === pendingWire.nodeId);
        if (!nodeA) return;
        const resolved = resolveAutoConnection(nodeA, node, topology.links);
        if (!resolved.ok) {
          setStatusBanner(resolved.error);
          setPendingWire(null);
          return;
        }
        commitConnection(nodeA.id, resolved.portA, node.id, resolved.portB, resolved.cableType);
      } else {
        setPortPicker({ nodeId: node.id, stage: 'to' });
      }
      return;
    }

    // Default: open Packet Tracer Device Window
    setInspectNodeId(node.id);
  };

  // 1:1 Pointer Dragging
  const handleNodePointerDown = (e: React.PointerEvent, nodeId: string) => {
    if (toolMode !== 'select' || activeCable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = { nodeId, moved: false };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(7, Math.min(93, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(12, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100));
    drag.moved = true;
    setTopology((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x, y } : n)),
    }));
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current = null;
  };

  const handleAutoBuildLab = () => {
    if (!activeLab) return;
    const built = activeLab.autoBuild();
    setTopology(built.topology);
    if (built.sampleTrace) {
      const trace = simulatePduTrace(built.topology, built.sampleTrace.srcId, built.sampleTrace.dstId, built.sampleTrace.protocol);
      setSimEvents(trace.events);
      setSimStepIdx(trace.events.length > 0 ? 0 : -1);
      setStatusBanner(`Auto-built ${activeLab.title}. ${trace.summary}`);
    } else {
      setStatusBanner(`Auto-built ${activeLab.title} solution.`);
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
  const verifiedObjCount = activeLab ? activeLab.objectives.filter((o) => o.check(topology, simEvents)).length : 0;

  const visibleTrayDevices =
    mainCat === 'network'
      ? PT_DEVICE_CATALOG.filter((d) => d.subCategory === subCat)
      : mainCat === 'end'
        ? PT_DEVICE_CATALOG.filter((d) => d.mainCategory === 'end')
        : [];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 space-y-3">
      {/* Top Cisco Packet Tracer Workspace Toolbar */}
      <div className="studio-panel rounded-[14px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {onReturnToLesson && returnLessonLabel && (
            <button
              type="button"
              onClick={onReturnToLesson}
              className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium text-[#93C5FD]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to {returnLessonLabel}
            </button>
          )}

          <select
            aria-label="Select Packet Tracer lab or blank sandbox"
            value={selectedLabId}
            onChange={(e) => loadLab(e.target.value)}
            className="px-3 py-1.5 rounded-[8px] bg-[#111113] border border-white/[0.14] text-xs font-medium text-[#F4F4F6] max-w-[290px]"
          >
            <option value="sandbox">Free Sandbox (Blank Packet Tracer Canvas)</option>
            {PT_GUIDED_LABS.map((lab) => (
              <option key={lab.id} value={lab.id}>
                {lab.title}
              </option>
            ))}
          </select>

          {activeLab && (
            <button
              type="button"
              onClick={() => setShowLabDrawer((v) => !v)}
              className={`px-2.5 py-1.5 rounded-[8px] text-xs font-medium border tabular-data ${
                verifiedObjCount === activeLab.objectives.length
                  ? 'bg-[#30D158]/[0.14] border-[#30D158]/40 text-[#86EFAC]'
                  : 'bg-[#141417] border-white/[0.12] text-[#D4D4D8]'
              }`}
            >
              Lab Guide ({verifiedObjCount}/{activeLab.objectives.length})
            </button>
          )}
        </div>

        {/* Center Workspace Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['select', 'Select / Drag', MousePointer2],
              ['pdu', 'Simple PDU', Mail],
              ['delete', 'Delete', Trash2],
            ] as [ToolMode, string, typeof MousePointer2][]
          ).map(([mode, label, Icon]) => {
            const active = toolMode === mode && !activeCable;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setToolMode(mode);
                  setActiveCable(null);
                  setPendingWire(null);
                  setPortPicker(null);
                  setPduSourceId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#246BFD] border-[#246BFD] text-white'
                    : 'bg-[#141417] border-white/[0.1] text-[#C8C8D0] hover:text-[#F4F4F6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}

          <div className="h-5 w-[1px] bg-white/[0.1] mx-1" aria-hidden="true" />

          {/* Realtime / Simulation Toggle */}
          <div className="inline-flex items-center rounded-[8px] bg-[#111113] border border-white/[0.12] p-0.5 text-xs">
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
                  simMode === m ? 'bg-[#F4F4F6] text-[#111113] font-semibold' : 'text-[#9A9AA2] hover:text-[#F4F4F6]'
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
            className="btn-surface p-1.5 rounded-[8px]"
            aria-label="Export topology JSON"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => loadLab(selectedLabId)}
            title="Reset workspace"
            className="btn-surface p-1.5 rounded-[8px]"
            aria-label="Reset workspace"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Spatial Canvas + Optional Guided Lab Drawer + Optional Simulation Panel */}
      <div className="grid lg:grid-cols-12 gap-3 items-stretch">
        {/* Guided Lab Drawer */}
        {activeLab && showLabDrawer && (
          <aside className="lg:col-span-3 studio-panel rounded-[16px] p-4 flex flex-col justify-between gap-4 max-h-[540px] overflow-y-auto">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-medium text-[#5B9BFF]">{activeLab.difficulty} Guided Lab</div>
                <h2 className="font-display text-sm font-semibold text-[#F4F4F6] mt-0.5">{activeLab.title}</h2>
                <p className="text-xs text-[#B4B4BC] mt-1.5 leading-relaxed">{activeLab.summary}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                {activeLab.objectives.map((obj) => {
                  const done = obj.check(topology, simEvents);
                  const hintOpen = showHintId === obj.id;
                  return (
                    <div
                      key={obj.id}
                      className={`p-3 rounded-[10px] border text-xs ${
                        done
                          ? 'bg-[#30D158]/[0.09] border-[#30D158]/35 border-l-2 border-l-[#30D158]'
                          : 'bg-[#141417] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[#8A8A94] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-semibold text-[#F4F4F6]">{obj.title}</div>
                            <p className="text-[11px] text-[#9A9AA2] mt-0.5 leading-relaxed">{obj.instruction}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowHintId(hintOpen ? null : obj.id)}
                          aria-label={`Hint for ${obj.title}`}
                          className="text-[#9A9AA2] hover:text-[#F4F4F6] shrink-0"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {hintOpen && (
                        <div className="mt-2 font-mono text-[11px] px-2.5 py-1.5 rounded bg-[#0D0D0F] text-[#7DD3FC]">
                          {obj.hint}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleAutoBuildLab}
              className="btn-surface w-full py-2 rounded-[9px] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              Auto-build lab solution
            </button>
          </aside>
        )}

        {/* Center Dot-Matrix Packet Tracer Logical Canvas */}
        <div
          className={`${
            activeLab && showLabDrawer && simMode === 'simulation'
              ? 'lg:col-span-6'
              : (activeLab && showLabDrawer) || simMode === 'simulation'
                ? 'lg:col-span-9'
                : 'lg:col-span-12'
          } studio-panel rounded-[18px] p-2 flex flex-col`}
        >
          <div
            ref={canvasRef}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className="dot-canvas relative rounded-[10px] border border-white/[0.06] flex-1 min-h-[430px] sm:min-h-[490px] overflow-hidden select-none"
          >
            {/* Status Strip */}
            <div className="absolute top-2.5 left-3 right-3 z-10 pointer-events-none flex items-center justify-between gap-2">
              <div className="px-3 py-1.5 rounded-[8px] bg-[#161619]/92 backdrop-blur-md border border-white/[0.09] text-xs text-[#D4D4D8] truncate max-w-full">
                {activeCable
                  ? `Cable: ${PT_CABLE_CATALOG.find((c) => c.id === activeCable)?.name} ${pendingWire ? '— Click target device' : '— Click first device'}`
                  : statusBanner}
              </div>
            </div>

            {/* Empty State Guidance */}
            {topology.nodes.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
                <div className="text-sm font-medium text-[#D4D4D8]">Blank Packet Tracer Canvas</div>
                <p className="text-xs text-[#9A9AA2] mt-1 max-w-[44ch]">
                  Pick any Router, Switch, Wireless AP, PC, Laptop, Server, or Printer from the bottom tray to drop it here, then wire with Connections.
                </p>
              </div>
            )}

            {/* SVG Cables + Link Status LEDs */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              {topology.links.map((link) => {
                const a = topology.nodes.find((n) => n.id === link.fromNodeId);
                const b = topology.nodes.find((n) => n.id === link.toNodeId);
                if (!a || !b) return null;
                const cableSpec = PT_CABLE_CATALOG.find((c) => c.id === link.cableType);
                const status = evaluateLinkStatus(link, topology.nodes);
                const d = buildCablePath(a.x, a.y, b.x, b.y);
                const dotAX = a.x + (b.x - a.x) * 0.22;
                const dotAY = a.y + (b.y - a.y) * 0.22;
                const dotBX = b.x + (a.x - b.x) * 0.22;
                const dotBY = b.y + (a.y - b.y) * 0.22;
                const statusColor = (st: string) =>
                  st === 'up' ? '#30D158' : st === 'blocking' ? '#FFB340' : '#FF453A';

                return (
                  <g key={link.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={cableSpec?.color ?? '#E4E4E7'}
                      strokeOpacity={status.fromStatus === 'up' ? 0.72 : 0.4}
                      strokeWidth={link.cableType === 'console' ? '0.65' : '0.6'}
                      strokeDasharray={cableSpec?.dashed ? '1.8 1.4' : undefined}
                    />
                    {status.fromStatus === 'up' && link.cableType !== 'console' && (
                      <path d={d} fill="none" stroke="#246BFD" strokeWidth="0.8" className="packet-wire" />
                    )}
                    <circle cx={dotAX} cy={dotAY} r="1.25" fill={statusColor(status.fromStatus)} />
                    <circle cx={dotBX} cy={dotBY} r="1.25" fill={statusColor(status.toStatus)} />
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
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#FF453A] text-white text-[10px] font-semibold z-20"
                  >
                    Cut cable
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
                  top: `${Math.max(10, envelopeNode.y - 10)}%`,
                  backgroundColor: currentSimEvent.status === 'dropped' ? '#FF453A' : currentSimEvent.color,
                }}
                title="Click envelope to inspect 7-layer OSI PDU"
                className="absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2 py-1 rounded-md text-[#111113] font-mono text-[10px] font-bold shadow-lg flex items-center gap-1 transition-all duration-500 ease-in-out"
              >
                <Mail className="w-3 h-3" />
                {currentSimEvent.protocol}
                {currentSimEvent.status === 'dropped' ? ' ✕' : ''}
              </button>
            )}

            {/* Draggable / Clickable Packet Tracer Device Nodes */}
            {topology.nodes.map((node) => {
              const Icon = getDeviceIcon(node.modelId);
              const isWireSrc = pendingWire?.nodeId === node.id || pduSourceId === node.id;
              const isInspected = inspectNodeId === node.id;
              const primaryIp =
                node.host?.ip ||
                (node.cli
                  ? Object.values(node.cli.config.interfaces).find((i) => i.ip && !i.shutdown)?.ip
                  : '') ||
                getCatalogItem(node.modelId).shortLabel;

              return (
                <div
                  key={node.id}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  onPointerDown={(e) => handleNodePointerDown(e, node.id)}
                  onClick={() => {
                    if (dragStateRef.current?.moved) return;
                    handleNodeClick(node);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNodeClick(node);
                    }
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 cursor-pointer group rounded-xl p-1"
                >
                  <span
                    className={`relative w-12 h-12 rounded-[14px] flex items-center justify-center border transition-all duration-150 ${
                      isWireSrc || isInspected
                        ? 'bg-[#246BFD] border-white/30 text-white shadow-[0_0_24px_-4px_rgba(36,107,253,0.85)]'
                        : node.powerOn
                          ? 'bg-[#1D1D22] border-white/[0.13] text-[#E4E4E7] group-hover:border-white/30 group-hover:bg-[#24242A]'
                          : 'bg-[#141416] border-[#FF453A]/40 text-[#7C7C85]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span
                      className={`absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-[#0E0E10] ${
                        node.powerOn ? 'bg-[#30D158]' : 'bg-[#FF453A]'
                      }`}
                    />
                  </span>
                  <div className="bg-[#111113]/92 backdrop-blur-sm px-2 py-0.5 rounded text-center">
                    <div className="text-[11px] font-semibold text-[#F4F4F6] whitespace-nowrap leading-tight">
                      {node.name}
                    </div>
                    <div className="font-mono text-[10px] text-[#9A9AA2] whitespace-nowrap tabular-data">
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
                  style={{ left: `${Math.min(76, Math.max(24, target.x))}%`, top: `${Math.min(72, Math.max(20, target.y))}%` }}
                  className="absolute -translate-x-1/2 z-40 studio-panel-elevated rounded-[12px] p-2.5 w-52 space-y-1 shadow-xl"
                >
                  <div className="text-[11px] font-semibold text-[#F4F4F6] px-1.5 pb-1 border-b border-white/[0.08]">
                    Select port on {target.name}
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
                            setStatusBanner(`Cable started at ${target.name} (${p.name}). Click destination device.`);
                          } else if (pendingWire?.port && activeCable && activeCable !== 'auto') {
                            commitConnection(pendingWire.nodeId, pendingWire.port, target.id, p.name, activeCable);
                          }
                        }}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-[7px] text-xs hover:bg-white/[0.07] disabled:opacity-35 text-left"
                      >
                        <span className="font-mono text-[#F4F4F6]">{p.name}</span>
                        <span className="text-[10px] text-[#9A9AA2]">{busy ? 'used' : p.media}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setPortPicker(null);
                      setPendingWire(null);
                    }}
                    className="w-full text-center text-[11px] text-[#9A9AA2] hover:text-[#F4F4F6] pt-1"
                  >
                    Cancel
                  </button>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Right Simulation Panel (Visible in Simulation Mode) */}
        {simMode === 'simulation' && (
          <aside className="lg:col-span-3 studio-panel rounded-[16px] p-4 flex flex-col justify-between gap-4 max-h-[540px]">
            <div className="space-y-3 flex-1 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#F4F4F6]">Simulation Panel</h2>
                <button
                  type="button"
                  onClick={() => {
                    setSimEvents([]);
                    setSimStepIdx(-1);
                    setSimPlaying(false);
                  }}
                  className="text-xs text-[#5B9BFF] hover:underline"
                >
                  Reset
                </button>
              </div>

              {/* Play Controls */}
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
                  aria-label={simPlaying ? 'Pause simulation' : 'Auto capture and play'}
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
                  aria-label="Capture and forward one step"
                  onClick={() => {
                    setSimPlaying(false);
                    setSimStepIdx((i) => Math.min(filteredEvents.length - 1, i + 1));
                  }}
                  className="btn-surface p-2 rounded-[9px]"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              {/* Event List */}
              <div className="flex-1 overflow-y-auto rounded-[10px] bg-[#111113] border border-white/[0.08]">
                {filteredEvents.length === 0 ? (
                  <div className="p-4 text-xs text-[#9A9AA2] text-center">
                    Click <strong className="text-[#F4F4F6]">Simple PDU</strong> and click two devices (or run ping/DHCP) to capture packets here.
                  </div>
                ) : (
                  <table className="w-full text-left text-[11px] font-mono tabular-data border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[#9A9AA2]">
                        <th className="py-1.5 px-2">Time</th>
                        <th className="py-1.5 px-2">At Device</th>
                        <th className="py-1.5 px-2">Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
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
                              active ? 'bg-[#246BFD]/25 text-[#F4F4F6]' : 'text-[#C8C8D0] hover:bg-white/[0.04]'
                            }`}
                          >
                            <td className="py-1.5 px-2">{ev.timeSec.toFixed(3)}</td>
                            <td className="py-1.5 px-2 truncate max-w-[92px]">{atName}</td>
                            <td className="py-1.5 px-2 flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: ev.status === 'dropped' ? '#FF453A' : ev.color }}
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

              {/* Event List Filters */}
              <div className="pt-2 border-t border-white/[0.08] space-y-2">
                <div className="text-[11px] font-semibold text-[#D4D4D8]">Event List Filters</div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {FILTER_PROTOCOLS.map((proto) => (
                    <label key={proto} className="inline-flex items-center gap-1.5 text-[#C8C8D0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enabledFilters[proto]}
                        onChange={(e) =>
                          setEnabledFilters((prev) => ({ ...prev, [proto]: e.target.checked }))
                        }
                        className="accent-[#246BFD] rounded"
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

      {/* Bottom Cisco Packet Tracer Device & Cable Selection Tray */}
      <div className="studio-panel rounded-[16px] p-3 grid lg:grid-cols-12 gap-3 items-center">
        {/* Left Category & Subcategory Controls */}
        <div className="lg:col-span-4 space-y-2 lg:border-r lg:border-white/[0.08] lg:pr-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                ['network', 'Network Devices', Router],
                ['end', 'End Devices', Monitor],
                ['connections', 'Connections', Cable],
              ] as [PtMainCategory, string, typeof Router][]
            ).map(([cat, label, Icon]) => {
              const active = mainCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMainCat(cat)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[9px] text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#246BFD] border-[#246BFD] text-white'
                      : 'bg-[#141417] border-white/[0.09] text-[#C8C8D0] hover:text-[#F4F4F6]'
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
                      ? 'bg-white/[0.12] text-[#F4F4F6]'
                      : 'text-[#9A9AA2] hover:text-[#F4F4F6] hover:bg-white/[0.04]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Model / Cable Shelf */}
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
                        ? 'bg-[#246BFD]/20 border-[#246BFD] text-[#F4F4F6]'
                        : 'bg-[#141417] border-white/[0.09] text-[#D4D4D8] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className="block w-8 h-[2.5px] rounded-full"
                        style={{
                          backgroundColor: cable.color,
                          borderTop: cable.dashed ? `2px dashed ${cable.color}` : undefined,
                        }}
                      />
                    </div>
                    <div className="text-xs font-medium whitespace-nowrap">{cable.shortName}</div>
                  </button>
                );
              })
            : visibleTrayDevices.map((dev) => {
                const Icon = getDeviceIcon(dev.modelId);
                return (
                  <button
                    key={dev.modelId}
                    type="button"
                    title={dev.description}
                    onClick={() => handlePlaceDevice(dev.modelId)}
                    className="shrink-0 px-3 py-2 rounded-[10px] bg-[#141417] border border-white/[0.09] hover:border-[#246BFD] hover:bg-[#1B1B20] transition-colors flex flex-col items-center gap-1.5 min-w-[84px]"
                  >
                    <Icon className="w-4 h-4 text-[#E4E4E7]" />
                    <span className="text-[11px] font-medium text-[#F4F4F6] whitespace-nowrap">
                      {dev.shortLabel}
                    </span>
                  </button>
                );
              })}
        </div>
      </div>

      {/* Packet Tracer Device Window Modal */}
      {inspectNode && (
        <PacketTracerDeviceModal
          node={inspectNode}
          topology={topology}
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
            setStatusBanner(summary);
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
