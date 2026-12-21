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
  const [selectedLabId, setSelectedLabId] = useState<string>(initialLabId ?? PT_GUIDED_LABS[1].id);
  const activeLab: PtGuidedLab | null =
    selectedLabId === 'sandbox' ? null : (PT_GUIDED_LABS.find((l) => l.id === selectedLabId) ?? PT_GUIDED_LABS[1]);

  const [topology, setTopology] = useState<PtTopologyState>(() =>
    activeLab ? activeLab.initialTopology() : { nodes: [], links: [] },
  );
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [simMode, setSimMode] = useState<SimMode>('realtime');
  const [statusBanner, setStatusBanner] = useState<string>(
    'Click any PC, Laptop, Server, Switch, or Router to open its Desktop, Terminal, or CLI. Drag to move.',
  );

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

  // Modals & Drawers
  const [inspectNodeId, setInspectNodeId] = useState<string | null>(null);
  const [inspectEvent, setInspectEvent] = useState<PtSimEvent | null>(null);
  const [showLabDrawer, setShowLabDrawer] = useState<boolean>(Boolean(activeLab));
  const [showHintId, setShowHintId] = useState<string | null>(null);

  // Bulletproof 6px-threshold 1:1 Pointer Dragging (never swallows clicks!)
  const canvasRef = useRef<HTMLDivElement | null>(null);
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
    setStatusBanner(
      lab
        ? `Loaded ${lab.title}. Click any device to open Desktop, Terminal, or CLI.`
        : 'Blank Packet Tracer canvas ready. Drop devices from the bottom tray or load a starter office LAN.',
    );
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
    const offset = (topology.nodes.length % 6) * 8;
    const newNode = createPtNode(modelId, 22 + offset, 34 + (topology.nodes.length % 3) * 18);
    setTopology((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setStatusBanner(`Placed ${newNode.name} (${getCatalogItem(modelId).displayName}). Click it to open Desktop / Terminal / CLI.`);
  };

  const handleLoadStarterOffice = () => {
    const built = PT_GUIDED_LABS[0].autoBuild();
    setTopology(built.topology);
    setStatusBanner('Loaded starter office LAN (Switch, 2 PCs, Printer). Click any PC to open Desktop, Command Prompt, or IP Config.');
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
    setStatusBanner(`Attached RS-232 Console cable from ${pc.name} to ${target.name}.`);
  };

  const handleNodeClick = (node: PtNode) => {
    if (toolMode === 'delete') {
      setTopology((prev) => ({
        nodes: prev.nodes.filter((n) => n.id !== node.id),
        links: prev.links.filter((l) => l.fromNodeId !== node.id && l.toNodeId !== node.id),
      }));
      if (inspectNodeId === node.id) setInspectNodeId(null);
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

    // Default: open Packet Tracer Device Window immediately
    setInspectNodeId(node.id);
  };

  // Pointer down records start coordinates; drag activates only after 6px so clicks NEVER drop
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
    if (!drag.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
      return;
    }
    drag.dragging = true;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(7, Math.min(93, drag.startNodeX + (dx / rect.width) * 100));
    const y = Math.max(16, Math.min(86, drag.startNodeY + (dy / rect.height) * 100));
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
      const trace = simulatePduTrace(built.topology, built.sampleTrace.srcId, built.sampleTrace.dstId, built.sampleTrace.protocol);
      setSimEvents(trace.events);
      setSimStepIdx(trace.events.length > 0 ? 0 : -1);
      setStatusBanner(`Auto-built ${activeLab.title}. ${trace.summary}`);
    } else {
      setStatusBanner(`Auto-built ${activeLab.title} solution. Click any device to inspect its CLI or Desktop.`);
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
              className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold text-[#0C6E52]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to {returnLessonLabel}
            </button>
          )}

          <select
            aria-label="Select Packet Tracer lab or blank sandbox"
            value={selectedLabId}
            onChange={(e) => loadLab(e.target.value)}
            className="px-3 py-1.5 rounded-[8px] bg-[#F7F7F3] border border-[#161A17]/[0.15] text-xs font-medium text-[#161A17] max-w-[290px]"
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
              className={`px-2.5 py-1.5 rounded-[8px] text-xs font-semibold border tabular-data transition-colors ${
                verifiedObjCount === activeLab.objectives.length
                  ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                  : 'bg-[#F7F7F3] border-[#161A17]/[0.14] text-[#161A17]'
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
              ['select', 'Select / Open', MousePointer2],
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
                    ? 'bg-[#0C6E52] border-[#0C6E52] text-white'
                    : 'bg-[#F7F7F3] border-[#161A17]/[0.12] text-[#434B46] hover:text-[#161A17]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}

          <div className="h-5 w-[1px] bg-[#161A17]/[0.12] mx-1" aria-hidden="true" />

          {/* Realtime / Simulation Toggle */}
          <div className="inline-flex items-center rounded-[8px] bg-[#EFEFEA] border border-[#161A17]/[0.12] p-0.5 text-xs">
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
          <aside className="lg:col-span-3 studio-panel rounded-[16px] p-4 flex flex-col justify-between gap-4 max-h-[560px] overflow-y-auto">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-[#0C6E52]">{activeLab.difficulty} Guided Lab</div>
                <h2 className="font-display text-sm font-semibold text-[#161A17] mt-0.5">{activeLab.title}</h2>
                <p className="text-xs text-[#434B46] mt-1.5 leading-relaxed">{activeLab.summary}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#161A17]/[0.08]">
                {activeLab.objectives.map((obj) => {
                  const done = obj.check(topology, simEvents);
                  const hintOpen = showHintId === obj.id;
                  return (
                    <div
                      key={obj.id}
                      className={`p-3 rounded-[10px] border text-xs ${
                        done
                          ? 'bg-[#ECFDF3] border-[#86EFAC] border-l-2 border-l-[#16A34A]'
                          : 'bg-[#F7F7F3] border-[#161A17]/[0.09]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[#768079] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-semibold text-[#161A17]">{obj.title}</div>
                            <p className="text-[11px] text-[#5F6862] mt-0.5 leading-relaxed">{obj.instruction}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowHintId(hintOpen ? null : obj.id)}
                          aria-label={`Hint for ${obj.title}`}
                          className="text-[#5F6862] hover:text-[#161A17] shrink-0"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {hintOpen && (
                        <div className="mt-2 font-mono text-[11px] px-2.5 py-1.5 rounded bg-[#161A17] text-[#6EE7B7]">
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
              className="btn-surface w-full py-2 rounded-[9px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#0C6E52]" />
              Auto-build lab solution
            </button>
          </aside>
        )}

        {/* Center Crisp White Dot-Matrix Packet Tracer Logical Canvas */}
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
            onPointerLeave={handleCanvasPointerUp}
            className="dot-canvas relative rounded-[10px] border border-[#161A17]/[0.1] flex-1 min-h-[460px] sm:min-h-[520px] overflow-hidden select-none"
          >
            {/* Status Strip + Quick Open Device Chips */}
            <div className="absolute top-2.5 left-3 right-3 z-20 flex flex-col gap-2 pointer-events-none">
              <div className="px-3 py-1.5 rounded-[8px] bg-white/95 backdrop-blur-md border border-[#161A17]/[0.12] text-xs text-[#161A17] shadow-sm truncate max-w-full">
                {activeCable
                  ? `Cable: ${PT_CABLE_CATALOG.find((c) => c.id === activeCable)?.name} — ${pendingWire ? 'Click target device' : 'Click first device'}`
                  : statusBanner}
              </div>

              {topology.nodes.length > 0 && !activeCable && toolMode === 'select' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pointer-events-auto">
                  <span className="text-[10px] font-medium text-[#5F6862] bg-white/90 px-2 py-1 rounded-md border border-[#161A17]/[0.08] shrink-0">
                    Open device:
                  </span>
                  {topology.nodes.map((n) => (
                    <button
                      key={`chip-${n.id}`}
                      type="button"
                      onClick={() => setInspectNodeId(n.id)}
                      className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        inspectNodeId === n.id
                          ? 'bg-[#0C6E52] border-[#0C6E52] text-white'
                          : 'bg-white/95 border-[#161A17]/[0.14] text-[#161A17] hover:border-[#0C6E52] hover:text-[#0C6E52]'
                      }`}
                    >
                      {n.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Empty State Guidance + Instant Starter Topology */}
            {topology.nodes.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 z-10">
                <div className="text-sm font-semibold text-[#161A17]">Ready for your topology</div>
                <p className="text-xs text-[#5F6862] mt-1 max-w-[46ch] leading-relaxed">
                  Click any PC, Laptop, Server, Printer, Switch, or Router in the bottom tray to drop it onto the sheet,
                  then click any device to open its Desktop, Terminal, or IOS CLI.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleLoadStarterOffice}
                    className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                  >
                    Drop starter Office LAN (PCs + Switch + Printer)
                  </button>
                  {activeLab && (
                    <button
                      type="button"
                      onClick={handleAutoBuildLab}
                      className="btn-surface px-4 py-2 rounded-[9px] text-xs font-medium"
                    >
                      Auto-build this lab
                    </button>
                  )}
                </div>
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
                  st === 'up' ? '#16A34A' : st === 'blocking' ? '#D97706' : '#DC2626';

                return (
                  <g key={link.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={cableSpec?.color ?? '#1C201E'}
                      strokeOpacity={status.fromStatus === 'up' ? 0.85 : 0.45}
                      strokeWidth={link.cableType === 'console' ? '0.68' : '0.62'}
                      strokeDasharray={cableSpec?.dashed ? '1.8 1.4' : undefined}
                    />
                    {status.fromStatus === 'up' && link.cableType !== 'console' && (
                      <path d={d} fill="none" stroke="#0C6E52" strokeWidth="0.9" className="packet-wire" />
                    )}
                    <circle cx={dotAX} cy={dotAY} r="1.35" fill={statusColor(status.fromStatus)} stroke="#FFFFFF" strokeWidth="0.3" />
                    <circle cx={dotBX} cy={dotBY} r="1.35" fill={statusColor(status.toStatus)} stroke="#FFFFFF" strokeWidth="0.3" />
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
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-semibold z-20 shadow-sm"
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
                  top: `${Math.max(14, envelopeNode.y - 11)}%`,
                  backgroundColor: currentSimEvent.status === 'dropped' ? '#DC2626' : currentSimEvent.color,
                }}
                title="Click envelope to inspect 7-layer OSI PDU"
                className="absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2.5 py-1 rounded-md text-white font-mono text-[10px] font-bold shadow-md flex items-center gap-1 transition-all duration-500 ease-in-out"
              >
                <Mail className="w-3 h-3" />
                {currentSimEvent.protocol}
                {currentSimEvent.status === 'dropped' ? ' ✕' : ''}
              </button>
            )}

            {/* Draggable / Clickable Packet Tracer Device Nodes */}
            {topology.nodes.map((node) => {
              const Icon = getDeviceIcon(node.modelId);
              const spec = getCatalogItem(node.modelId);
              const isWireSrc = pendingWire?.nodeId === node.id || pduSourceId === node.id;
              const isInspected = inspectNodeId === node.id;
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
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 cursor-pointer group rounded-xl p-1"
                >
                  <span
                    className={`relative w-12 h-12 rounded-[14px] flex items-center justify-center border transition-all duration-150 ${
                      isWireSrc || isInspected
                        ? 'bg-[#0C6E52] border-[#084D38] text-white shadow-[0_8px_20px_-6px_rgba(12,110,82,0.55)]'
                        : node.powerOn
                          ? 'bg-white border-[#161A17]/[0.16] text-[#161A17] shadow-sm group-hover:border-[#0C6E52] group-hover:text-[#0C6E52] group-hover:shadow-md'
                          : 'bg-[#F7F7F3] border-[#FCA5A5] text-[#991B1B]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span
                      className={`absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                        node.powerOn ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                      }`}
                    />
                  </span>
                  <div className="bg-white/95 backdrop-blur-sm border border-[#161A17]/[0.08] px-2 py-0.5 rounded-md text-center shadow-sm">
                    <div className="text-[11px] font-semibold text-[#161A17] whitespace-nowrap leading-tight">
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
                  style={{ left: `${Math.min(76, Math.max(24, target.x))}%`, top: `${Math.min(72, Math.max(22, target.y))}%` }}
                  className="absolute -translate-x-1/2 z-40 studio-panel-elevated rounded-[12px] p-2.5 w-56 space-y-1 bg-white"
                >
                  <div className="text-[11px] font-semibold text-[#161A17] px-1.5 pb-1 border-b border-[#161A17]/[0.09]">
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
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-[7px] text-xs hover:bg-[#E7F5EF] disabled:opacity-35 text-left"
                      >
                        <span className="font-mono text-[#161A17]">{p.name}</span>
                        <span className="text-[10px] text-[#5F6862]">{busy ? 'used' : p.media}</span>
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
        </div>

        {/* Right Simulation Panel */}
        {simMode === 'simulation' && (
          <aside className="lg:col-span-3 studio-panel rounded-[16px] p-4 flex flex-col justify-between gap-4 max-h-[560px]">
            <div className="space-y-3 flex-1 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#161A17]">Simulation Panel</h2>
                <button
                  type="button"
                  onClick={() => {
                    setSimEvents([]);
                    setSimStepIdx(-1);
                    setSimPlaying(false);
                  }}
                  className="text-xs font-medium text-[#0C6E52] hover:underline"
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
              <div className="flex-1 overflow-y-auto rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.1]">
                {filteredEvents.length === 0 ? (
                  <div className="p-4 text-xs text-[#5F6862] text-center">
                    Click <strong className="text-[#161A17]">Simple PDU</strong> and select two devices, or run ping / DHCP inside a PC to capture packets here.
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
                              active ? 'bg-[#E7F5EF] text-[#084D38] font-semibold' : 'text-[#161A17] hover:bg-white'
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

              {/* Event List Filters */}
              <div className="pt-2 border-t border-[#161A17]/[0.09] space-y-2">
                <div className="text-[11px] font-semibold text-[#161A17]">Event List Filters</div>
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

      {/* Bottom Cisco Packet Tracer Device & Cable Selection Tray */}
      <div className="studio-panel rounded-[16px] p-3 grid lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-4 space-y-2 lg:border-r lg:border-[#161A17]/[0.09] lg:pr-3">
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
                      ? 'bg-[#161A17] border-[#161A17] text-white'
                      : 'bg-[#F7F7F3] border-[#161A17]/[0.12] text-[#434B46] hover:text-[#161A17]'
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
                      : 'text-[#5F6862] hover:text-[#161A17] hover:bg-[#F7F7F3]'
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
                        ? 'bg-[#E7F5EF] border-[#0C6E52] text-[#084D38]'
                        : 'bg-[#F7F7F3] border-[#161A17]/[0.11] text-[#161A17] hover:border-[#0C6E52]'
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
            : visibleTrayDevices.map((dev) => {
                const Icon = getDeviceIcon(dev.modelId);
                return (
                  <button
                    key={dev.modelId}
                    type="button"
                    title={dev.description}
                    onClick={() => handlePlaceDevice(dev.modelId)}
                    className="shrink-0 px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.11] hover:border-[#0C6E52] hover:bg-[#E7F5EF]/60 transition-colors flex flex-col items-center gap-1.5 min-w-[86px] group"
                  >
                    <Icon className="w-4 h-4 text-[#161A17] group-hover:text-[#0C6E52]" />
                    <span className="text-[11px] font-medium text-[#161A17] whitespace-nowrap">
                      {dev.shortLabel}
                    </span>
                  </button>
                );
              })}
        </div>
      </div>

      {/* Packet Tracer Device Window Modal (keyed by node id for clean tab reset) */}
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
