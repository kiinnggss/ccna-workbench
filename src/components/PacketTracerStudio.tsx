import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Plug,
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
  isPortCompatibleWithCable,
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
import { CablePlugCursor, DevicePortBayPopover } from './PhysicalPortShapes';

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

type ActiveDragState =
  | {
      kind: 'node';
      nodeId: string;
      startClientX: number;
      startClientY: number;
      startNodeX: number;
      startNodeY: number;
      moved: boolean;
    }
  | {
      kind: 'tray-device';
      modelId: PtDeviceModelId;
      startClientX: number;
      startClientY: number;
      clientX: number;
      clientY: number;
      moved: boolean;
    }
  | {
      kind: 'cable-drag';
      cableType: PtCableType;
      startClientX: number;
      startClientY: number;
      clientX: number;
      clientY: number;
      moved: boolean;
      fromNodeId?: string;
      fromPort?: string;
      hoveredNodeId?: string;
      hoveredPort?: string;
      rewireOriginalLink?: PtLink;
      rewireEndNodeId?: string;
      rewireDetached?: boolean;
    }
  | {
      kind: 'pdu-drag';
      sourceNodeId?: string;
      startClientX: number;
      startClientY: number;
      clientX: number;
      clientY: number;
      moved: boolean;
      hoveredNodeId?: string;
    };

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
    return `Message delivered: ${hops} · Click the envelope to inspect all 7 OSI layers.`;
  }
  return `Message path: ${hops}`;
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
  const [trayExpanded, setTrayExpanded] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Bottom Cisco Packet Tracer Tray state
  const [mainCat, setMainCat] = useState<PtMainCategory>('end');
  const [subCat, setSubCat] = useState<Exclude<PtSubCategory, 'end-devices' | 'cables'>>('routers');
  const [activeCable, setActiveCable] = useState<PtCableType | null>(null);
  const [pendingWire, setPendingWire] = useState<{ nodeId: string; port?: string } | null>(null);
  const [portBayNodeId, setPortBayNodeId] = useState<string | null>(null);
  const [canvasCursorPx, setCanvasCursorPx] = useState<{ x: number; y: number } | null>(null);

  // Unified 1:1 Pointer Drag Engine state
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const activeDragRef = useRef<ActiveDragState | null>(null);
  activeDragRef.current = activeDrag;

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

  // Real-pixel canvas dimensions via ResizeObserver
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 960, h: 520 });
  const topologyRef = useRef(topology);
  topologyRef.current = topology;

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
    setPortBayNodeId(null);
    setPduSourceId(null);
    setInspectNodeId(null);
    setActiveDrag(null);
    setShowHint(false);
    setShowAllSteps(false);
    setTrayExpanded(true);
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

  // Smooth hop-by-hop packet envelope animation in BOTH Realtime (420ms) and Simulation (850ms)
  useEffect(() => {
    if (!simPlaying || filteredEvents.length === 0) return;
    const stepMs = simMode === 'simulation' ? 850 : 420;
    const id = window.setInterval(() => {
      setSimStepIdx((prev) => {
        if (prev >= filteredEvents.length - 1) {
          setSimPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [simPlaying, filteredEvents.length, simMode]);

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

  useEffect(() => {
    if (currentObjective?.focusTool === 'cable') {
      setTrayExpanded(true);
      setMainCat('connections');
    } else if (currentObjective?.focusTool === 'tray') {
      setTrayExpanded(true);
    }
  }, [currentObjective?.id, currentObjective?.focusTool]);

  const placeDeviceAt = useCallback((modelId: PtDeviceModelId, xPct?: number, yPct?: number) => {
    setActiveCable(null);
    setPendingWire(null);
    setPortBayNodeId(null);
    setToolMode('select');
    setTopology((prev) => {
      const offset = (prev.nodes.length % 6) * 8;
      const x = xPct ?? 24 + offset;
      const y = yPct ?? 36 + (prev.nodes.length % 3) * 18;
      const newNode = createPtNode(modelId, x, y);
      setStatusMessage(`Placed ${newNode.name}. Drag it to move, hover with a cable to plug ports, or click to open.`);
      return { ...prev, nodes: [...prev.nodes, newNode] };
    });
  }, []);

  const handleLoadStarterOffice = () => {
    const built = PT_GUIDED_LABS[0].autoBuild();
    setTopology(built.topology);
    setStatusMessage('Dropped starter Office LAN with Switch, 2 PCs, and Printer. Drag devices or cables freely.');
  };

  const commitConnection = useCallback(
    (
      fromNodeId: string,
      fromPort: string,
      toNodeId: string,
      toPort: string,
      cable: Exclude<PtCableType, 'auto'>,
    ) => {
      const curTopo = topologyRef.current;
      const nodeA = curTopo.nodes.find((n) => n.id === fromNodeId);
      const nodeB = curTopo.nodes.find((n) => n.id === toNodeId);
      if (!nodeA || !nodeB) return false;
      const check = validateManualConnection(nodeA, fromPort, nodeB, toPort, cable);
      if (!check.ok) {
        setStatusMessage(check.error);
        return false;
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
      setPortBayNodeId(null);
      setStatusMessage(
        `Plugged ${cable} cable into ${nodeA.name} (${shortenPortName(fromPort)}) ↔ ${nodeB.name} (${shortenPortName(toPort)}).`,
      );
      return true;
    },
    [],
  );

  const fireTestMessage = useCallback((srcId: string, dstId: string) => {
    const trace = simulatePduTrace(topologyRef.current, srcId, dstId, 'ICMP');
    setSimEvents(trace.events);
    setSimStepIdx(trace.events.length > 0 ? 0 : -1);
    setStatusMessage(trace.summary);
    setPduSourceId(null);
    setToolMode('select');
    if (trace.events.length > 0) {
      setSimPlaying(true);
    }
  }, []);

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
    setStatusMessage(`Plugged Console cable into ${pc.name} RS-232 ↔ ${target.name} Console.`);
  };

  const handlePortSelection = useCallback(
    (nodeId: string, portName: string, cableOverride?: PtCableType) => {
      const cable = cableOverride ?? activeCable;
      if (!cable) return;
      const curTopo = topologyRef.current;
      const node = curTopo.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const portObj = node.ports.find((p) => p.name === portName);
      if (!portObj) return;

      const compat = isPortCompatibleWithCable(portObj.media, cable);
      if (!compat.ok) {
        setStatusMessage(`${portName} does not accept ${cable}: ${compat.reason}.`);
        return;
      }

      if (!pendingWire) {
        setPendingWire({ nodeId, port: portName });
        setActiveCable(cable);
        setPortBayNodeId(null);
        setStatusMessage(
          `Plugged end 1 into ${node.name} ${shortenPortName(portName)}. Move over another device to plug in end 2.`,
        );
        return;
      }

      if (pendingWire.nodeId === nodeId) {
        setPendingWire(null);
        setPortBayNodeId(null);
        setStatusMessage('Cancelled cable connection.');
        return;
      }

      if (cable === 'auto') {
        const nodeA = curTopo.nodes.find((n) => n.id === pendingWire.nodeId);
        if (!nodeA) return;
        const resolved = resolveAutoConnection(nodeA, node, curTopo.links);
        if (!resolved.ok) {
          setStatusMessage(resolved.error);
          setPendingWire(null);
          return;
        }
        commitConnection(nodeA.id, resolved.portA, node.id, resolved.portB, resolved.cableType);
        return;
      }

      if (pendingWire.port) {
        commitConnection(pendingWire.nodeId, pendingWire.port, nodeId, portName, cable);
      }
    },
    [activeCable, pendingWire, commitConnection],
  );

  const handleNodeClick = useCallback(
    (node: PtNode) => {
      if (toolMode === 'delete') {
        setTopology((prev) => ({
          ...prev,
          nodes: prev.nodes.filter((n) => n.id !== node.id),
          links: prev.links.filter((l) => l.fromNodeId !== node.id && l.toNodeId !== node.id),
        }));
        if (inspectNodeId === node.id) setInspectNodeId(null);
        if (portBayNodeId === node.id) setPortBayNodeId(null);
        setStatusMessage(`Removed ${node.name} and its cables.`);
        return;
      }

      if (toolMode === 'pdu') {
        if (!pduSourceId) {
          setPduSourceId(node.id);
          setStatusMessage(`Message starts at ${node.name}. Click destination device to send.`);
        } else if (pduSourceId === node.id) {
          setPduSourceId(null);
          setStatusMessage('Cancelled message selection.');
        } else {
          fireTestMessage(pduSourceId, node.id);
        }
        return;
      }

      if (activeCable) {
        if (activeCable === 'auto') {
          if (!pendingWire) {
            setPendingWire({ nodeId: node.id });
            setStatusMessage(`Auto-cable started on ${node.name}. Click destination device to connect.`);
          } else if (pendingWire.nodeId === node.id) {
            setPendingWire(null);
            setStatusMessage('Cancelled cable connection.');
          } else {
            const nodeA = topologyRef.current.nodes.find((n) => n.id === pendingWire.nodeId);
            if (!nodeA) return;
            const resolved = resolveAutoConnection(nodeA, node, topologyRef.current.links);
            if (!resolved.ok) {
              setStatusMessage(resolved.error);
              setPendingWire(null);
              return;
            }
            commitConnection(nodeA.id, resolved.portA, node.id, resolved.portB, resolved.cableType);
          }
          return;
        }
        // Manual cable: open the exact physical port shapes bay on this device
        setPortBayNodeId((cur) => (cur === node.id ? null : node.id));
        return;
      }

      // Default: open Packet Tracer Device Window immediately
      setPortBayNodeId(null);
      setInspectNodeId(node.id);
    },
    [toolMode, pduSourceId, activeCable, pendingWire, inspectNodeId, portBayNodeId, fireTestMessage, commitConnection],
  );

  // Grab an existing plugged cable end right off a device port to drag & re-plug or unplug!
  const handleStartRewireLink = useCallback(
    (link: PtLink, unpluggedEnd: 'from' | 'to', clientX: number, clientY: number, detachImmediately = true) => {
      const anchoredNodeId = unpluggedEnd === 'from' ? link.toNodeId : link.fromNodeId;
      const anchoredPort = unpluggedEnd === 'from' ? link.toPort : link.fromPort;
      const unpluggedNodeId = unpluggedEnd === 'from' ? link.fromNodeId : link.toNodeId;
      const unpluggedPortName = unpluggedEnd === 'from' ? link.fromPort : link.toPort;

      if (detachImmediately) {
        setTopology((prev) => ({
          ...prev,
          links: prev.links.filter((l) => l.id !== link.id),
        }));
        setPortBayNodeId(null);
        setActiveCable(link.cableType);
        setPendingWire({ nodeId: anchoredNodeId, port: anchoredPort });
        setStatusMessage(
          `Unplugged ${shortenPortName(unpluggedPortName)}. Drop into any compatible port shape or release in empty space to unplug.`,
        );
      }

      setActiveDrag({
        kind: 'cable-drag',
        cableType: link.cableType,
        startClientX: clientX,
        startClientY: clientY,
        clientX,
        clientY,
        moved: detachImmediately,
        fromNodeId: anchoredNodeId,
        fromPort: anchoredPort,
        rewireOriginalLink: link,
        rewireEndNodeId: unpluggedNodeId,
        rewireDetached: detachImmediately,
      });
    },
    [],
  );

  // Global window pointer move & pointer up for seamless 1:1 dragging across tray -> canvas -> ports!
  useEffect(() => {
    if (!activeDrag) return;

    const findHoverTargets = (clientX: number, clientY: number) => {
      const els = document.elementsFromPoint(clientX, clientY);
      let dropNode: string | undefined;
      let dropPort: string | undefined;
      let canvasNode: string | undefined;
      let insidePortBayNode: string | undefined;

      for (const el of els) {
        if (!(el instanceof HTMLElement)) continue;
        if (!dropPort && el.dataset.dropPort && el.dataset.dropNode) {
          dropNode = el.dataset.dropNode;
          dropPort = el.dataset.dropPort;
        }
        if (!canvasNode && el.dataset.canvasNode) {
          canvasNode = el.dataset.canvasNode;
        }
        if (!insidePortBayNode && el.dataset.portBayNode) {
          insidePortBayNode = el.dataset.portBayNode;
        }
      }
      return { dropNode, dropPort, canvasNode, insidePortBayNode };
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;

      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        if (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        ) {
          setCanvasCursorPx({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      }

      if (drag.kind === 'node') {
        if (!moved || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const x = Math.max(8, Math.min(92, drag.startNodeX + (dx / rect.width) * 100));
        const y = Math.max(14, Math.min(86, drag.startNodeY + (dy / rect.height) * 100));
        setTopology((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? { ...n, x, y } : n)),
        }));
        setActiveDrag({ ...drag, moved: true });
        return;
      }

      if (drag.kind === 'tray-device') {
        setActiveDrag({ ...drag, clientX: e.clientX, clientY: e.clientY, moved });
        return;
      }

      if (drag.kind === 'cable-drag') {
        let detached = drag.rewireDetached ?? false;
        if (moved && drag.rewireOriginalLink && !detached) {
          detached = true;
          const orig = drag.rewireOriginalLink;
          setTopology((prev) => ({
            ...prev,
            links: prev.links.filter((l) => l.id !== orig.id),
          }));
          setPortBayNodeId(null);
          setActiveCable(orig.cableType);
          if (drag.fromNodeId && drag.fromPort) {
            setPendingWire({ nodeId: drag.fromNodeId, port: drag.fromPort });
          }
          setStatusMessage('Pulled cable plug out. Drop onto any matching port shape, or release in open space to unplug.');
        }

        const hits = findHoverTargets(e.clientX, e.clientY);
        const hoveredNode = hits.dropNode ?? hits.canvasNode ?? hits.insidePortBayNode;
        // Automatically open the physical port bay showing exact port shapes when hovering a device!
        if (moved && drag.cableType !== 'auto' && hoveredNode && hoveredNode !== drag.fromNodeId) {
          setPortBayNodeId(hoveredNode);
        }
        setActiveDrag({
          ...drag,
          clientX: e.clientX,
          clientY: e.clientY,
          moved,
          hoveredNodeId: hoveredNode,
          hoveredPort: hits.dropPort,
          rewireDetached: detached,
        });
        return;
      }

      if (drag.kind === 'pdu-drag') {
        const hits = findHoverTargets(e.clientX, e.clientY);
        setActiveDrag({
          ...drag,
          clientX: e.clientX,
          clientY: e.clientY,
          moved,
          hoveredNodeId: hits.canvasNode,
        });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag) return;
      setActiveDrag(null);

      if (drag.kind === 'node') {
        if (!drag.moved) {
          const node = topologyRef.current.nodes.find((n) => n.id === drag.nodeId);
          if (node) handleNodeClick(node);
        }
        return;
      }

      if (drag.kind === 'tray-device') {
        if (!drag.moved) {
          placeDeviceAt(drag.modelId);
          return;
        }
        if (canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          if (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
          ) {
            const xPct = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
            const yPct = Math.max(14, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100));
            placeDeviceAt(drag.modelId, xPct, yPct);
          }
        }
        return;
      }

      if (drag.kind === 'cable-drag') {
        if (!drag.moved && drag.rewireOriginalLink && !drag.rewireDetached) {
          // Simple click on a canvas port handle opens that device's exact physical port bay without unplugging
          if (drag.rewireEndNodeId) {
            setPortBayNodeId((cur) => (cur === drag.rewireEndNodeId ? null : drag.rewireEndNodeId ?? null));
          }
          return;
        }

        if (!drag.moved && !drag.fromNodeId) {
          // Simple click on cable button toggles click-to-wire mode
          setActiveCable((cur) => (cur === drag.cableType ? null : drag.cableType));
          setPendingWire(null);
          setPortBayNodeId(null);
          setToolMode('select');
          return;
        }

        const hits = findHoverTargets(e.clientX, e.clientY);

        // Case A: Dropped directly onto a specific physical port shape inside DevicePortBayPopover!
        if (hits.dropNode && hits.dropPort) {
          if (!drag.fromNodeId) {
            // Plugged End 1 -> anchor it and keep activeCable on so user plugs End 2 next!
            const targetNode = topologyRef.current.nodes.find((n) => n.id === hits.dropNode);
            const portObj = targetNode?.ports.find((p) => p.name === hits.dropPort);
            if (targetNode && portObj && isPortCompatibleWithCable(portObj.media, drag.cableType).ok) {
              setActiveCable(drag.cableType);
              setPendingWire({ nodeId: hits.dropNode, port: hits.dropPort });
              setPortBayNodeId(null);
              setToolMode('select');
              setStatusMessage(
                `Plugged end 1 into ${targetNode.name} ${shortenPortName(hits.dropPort)}. Now move over the destination device and click or drop onto its port.`,
              );
            } else {
              setStatusMessage('That port shape does not match this cable type.');
            }
          } else if (drag.fromPort && drag.fromNodeId !== hits.dropNode && drag.cableType !== 'auto') {
            commitConnection(drag.fromNodeId, drag.fromPort, hits.dropNode, hits.dropPort, drag.cableType);
            setActiveCable(null);
          }
          return;
        }

        // Case B: Dropped directly on a device node
        if (hits.canvasNode) {
          const targetNode = topologyRef.current.nodes.find((n) => n.id === hits.canvasNode);
          if (!targetNode) return;

          if (drag.cableType === 'auto') {
            if (!drag.fromNodeId) {
              setActiveCable('auto');
              setPendingWire({ nodeId: targetNode.id });
              setStatusMessage(`Auto-cable attached to ${targetNode.name}. Click destination device to finish.`);
            } else if (drag.fromNodeId !== targetNode.id) {
              const nodeA = topologyRef.current.nodes.find((n) => n.id === drag.fromNodeId);
              if (nodeA) {
                const resolved = resolveAutoConnection(nodeA, targetNode, topologyRef.current.links);
                if (resolved.ok) {
                  commitConnection(nodeA.id, resolved.portA, targetNode.id, resolved.portB, resolved.cableType);
                } else {
                  setStatusMessage(resolved.error);
                }
              }
              setPendingWire(null);
              setActiveCable(null);
            }
            return;
          }

          // For manual cables: keep the exact physical port bay open on the target device so user can click the port!
          setActiveCable(drag.cableType);
          if (drag.fromNodeId && drag.fromPort) {
            setPendingWire({ nodeId: drag.fromNodeId, port: drag.fromPort });
          }
          setPortBayNodeId(targetNode.id);
          setStatusMessage(
            `Choose the exact port shape on ${targetNode.name} to plug in ${PT_CABLE_CATALOG.find((c) => c.id === drag.cableType)?.shortName}.`,
          );
          return;
        }

        // Case C: Released in open canvas space while rewiring -> cleanly unplugged!
        if (drag.rewireOriginalLink) {
          setPendingWire(null);
          setActiveCable(null);
          setPortBayNodeId(null);
          setStatusMessage('Cable unplugged.');
        }
        return;
      }

      if (drag.kind === 'pdu-drag') {
        const hits = findHoverTargets(e.clientX, e.clientY);
        if (!drag.moved) {
          if (drag.sourceNodeId) {
            // Clicked the resting message envelope -> inspect 7-layer OSI PDU!
            const targetEv = filteredEvents[simStepIdx] ?? simEvents[simEvents.length - 1] ?? null;
            if (targetEv) setInspectEvent(targetEv);
          } else {
            // Clicked the left-rail PDU tool -> toggle click-to-send mode
            setToolMode((cur) => (cur === 'pdu' ? 'select' : 'pdu'));
            setActiveCable(null);
            setPendingWire(null);
            setPortBayNodeId(null);
            setPduSourceId(null);
          }
          return;
        }

        if (hits.canvasNode) {
          if (drag.sourceNodeId && drag.sourceNodeId !== hits.canvasNode) {
            fireTestMessage(drag.sourceNodeId, hits.canvasNode);
          } else {
            setToolMode('pdu');
            setPduSourceId(hits.canvasNode);
            const nm = topologyRef.current.nodes.find((n) => n.id === hits.canvasNode)?.name ?? hits.canvasNode;
            setStatusMessage(`Message placed on ${nm}. Now click the destination device to send it.`);
          }
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [activeDrag, handleNodeClick, placeDeviceAt, commitConnection, fireTestMessage, filteredEvents, simStepIdx, simEvents]);

  // Also track cursor inside canvas when carrying an anchored cable or draft message so live wire & port bay follow smoothly!
  const handleCanvasHoverMove = (e: React.PointerEvent) => {
    if (!canvasRef.current) return;
    if (!pendingWire && !pduSourceId) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setCanvasCursorPx({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    // Auto-reveal exact physical port shapes when carrying end 2 of a manual cable over another device
    if (pendingWire && activeCable && activeCable !== 'auto' && !activeDrag) {
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        if (!(el instanceof HTMLElement)) continue;
        const hoveredId = el.dataset.canvasNode ?? el.dataset.portBayNode;
        if (hoveredId && hoveredId !== pendingWire.nodeId) {
          if (portBayNodeId !== hoveredId) setPortBayNodeId(hoveredId);
          break;
        }
      }
    }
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
      setSimPlaying(trace.events.length > 0);
      setStatusMessage(trace.summary);
    } else {
      setStatusMessage(`Loaded working solution for ${activeLab.title}. Click any device or drag its ports to explore.`);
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
  const portBayNode = portBayNodeId ? topology.nodes.find((n) => n.id === portBayNodeId) ?? null : null;
  const journeyStory = useMemo(() => buildPlainJourneyStory(simEvents, topology.nodes), [simEvents, topology.nodes]);

  // Live rubber-band cable origin when dragging or anchoring end 1
  const liveWireOriginNodeId =
    (activeDrag?.kind === 'cable-drag' ? activeDrag.fromNodeId : undefined) ?? pendingWire?.nodeId;
  const liveWireOriginNode = liveWireOriginNodeId
    ? topology.nodes.find((n) => n.id === liveWireOriginNodeId) ?? null
    : null;
  const liveWireCableType =
    (activeDrag?.kind === 'cable-drag' ? activeDrag.cableType : undefined) ?? activeCable;
  const liveWireColor = PT_CABLE_CATALOG.find((c) => c.id === liveWireCableType)?.color ?? '#0C6E52';

  // Live tray drop target indicator on canvas
  const trayDropPreview = useMemo(() => {
    if (activeDrag?.kind !== 'tray-device' || !activeDrag.moved || !canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    if (
      activeDrag.clientX < rect.left ||
      activeDrag.clientX > rect.right ||
      activeDrag.clientY < rect.top ||
      activeDrag.clientY > rect.bottom
    ) {
      return null;
    }
    return {
      xPct: Math.max(8, Math.min(92, ((activeDrag.clientX - rect.left) / rect.width) * 100)),
      yPct: Math.max(14, Math.min(86, ((activeDrag.clientY - rect.top) / rect.height) * 100)),
    };
  }, [activeDrag]);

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

        {/* 2. Main Split Workspace */}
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

                {allStepsDone ? (
                  <div className="p-4 rounded-[12px] bg-[#ECFDF3] border border-[#86EFAC] space-y-2 confirm-once">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      Lab complete
                    </div>
                    <p className="text-xs text-[#166534] leading-relaxed">
                      Every step in this lab passed. Keep dragging cables, inspecting port shapes, or clicking messages to see all 7 OSI layers.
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

          {/* Center Full-Bleed White Dot-Matrix Drafting Canvas */}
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
              onPointerMove={handleCanvasHoverMove}
              onClick={() => setPortBayNodeId(null)}
              className={`dot-canvas relative flex-1 min-h-[460px] sm:min-h-[540px] overflow-hidden select-none transition-shadow ${
                trayDropPreview ? 'ring-2 ring-inset ring-[#0C6E52]/60' : ''
              }`}
            >
              {/* Floating Slim Vertical Left Tool Rail (with Draggable Message Envelope!) */}
              <div
                aria-label="Canvas tools"
                onClick={(e) => e.stopPropagation()}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-30 bg-white/95 backdrop-blur-md border border-[#161A17]/[0.12] rounded-[12px] p-1.5 shadow-sm flex flex-col gap-1"
              >
                <button
                  type="button"
                  title="Select, drag, or open device"
                  aria-label="Select, drag, or open device"
                  onClick={() => {
                    setToolMode('select');
                    setActiveCable(null);
                    setPendingWire(null);
                    setPortBayNodeId(null);
                    setPduSourceId(null);
                  }}
                  className={`p-2 rounded-[8px] transition-colors ${
                    toolMode === 'select' && !activeCable
                      ? 'bg-[#0C6E52] text-white shadow-sm'
                      : 'text-[#434B46] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                  }`}
                >
                  <MousePointer2 className="w-4 h-4" />
                </button>

                {/* Click OR Drag Message Envelope onto any device! */}
                <button
                  type="button"
                  title="Drag or click to send a message packet"
                  aria-label="Drag or click to send a message packet"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    setActiveDrag({
                      kind: 'pdu-drag',
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      moved: false,
                    });
                  }}
                  className={`p-2 rounded-[8px] transition-colors cursor-grab active:cursor-grabbing ${
                    toolMode === 'pdu'
                      ? 'bg-[#0C6E52] text-white shadow-sm'
                      : 'text-[#434B46] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                  } ${showGuidedRail && currentObjective?.focusTool === 'pdu' && toolMode !== 'pdu' ? 'beacon-ring ring-1 ring-[#0C6E52]' : ''}`}
                >
                  <Mail className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  title="Delete device or cable"
                  aria-label="Delete device or cable"
                  onClick={() => {
                    setToolMode('delete');
                    setActiveCable(null);
                    setPendingWire(null);
                    setPortBayNodeId(null);
                    setPduSourceId(null);
                  }}
                  className={`p-2 rounded-[8px] transition-colors ${
                    toolMode === 'delete'
                      ? 'bg-[#DC2626] text-white shadow-sm'
                      : 'text-[#434B46] hover:bg-[#F7F7F3] hover:text-[#161A17]'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <div className="h-[1px] bg-[#161A17]/[0.09] my-0.5" aria-hidden="true" />

                <button
                  type="button"
                  title="Open Cables to drag and plug into ports"
                  aria-label="Open Cables to drag and plug into ports"
                  onClick={() => {
                    setMainCat('connections');
                    setTrayExpanded(true);
                    setActiveCable((prev) => (prev ? null : 'straight'));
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
                  title={showPortLabels ? 'Hide port handles' : 'Show port handles'}
                  aria-label="Toggle port handles"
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

              {/* Active Wiring / PDU / Delete Pill */}
              {(activeCable || toolMode === 'pdu' || toolMode === 'delete') && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#161A17] text-white text-xs font-medium shadow-md flex items-center gap-2.5"
                >
                  <span>
                    {activeCable
                      ? `${PT_CABLE_CATALOG.find((c) => c.id === activeCable)?.name}: ${pendingWire ? 'pick or drop onto destination port' : 'click or drag onto first device port'}`
                      : toolMode === 'pdu'
                        ? pduSourceId
                          ? 'Click destination device to deliver message'
                          : 'Click or drag message onto source device'
                        : 'Delete mode: click any device or cable to remove'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCable(null);
                      setPendingWire(null);
                      setPortBayNodeId(null);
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

              {/* Tray Drag Drop Target Ring */}
              {trayDropPreview && (
                <div
                  style={{ left: `${trayDropPreview.xPct}%`, top: `${trayDropPreview.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10 w-16 h-16 rounded-2xl border-2 border-dashed border-[#0C6E52] bg-[#E7F5EF]/50 pointer-events-none"
                />
              )}

              {/* Empty State Guidance */}
              {topology.nodes.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 z-10 pointer-events-none">
                  <div className="text-sm font-semibold text-[#161A17]">Drag hardware straight onto this sheet</div>
                  <p className="text-xs text-[#5F6862] mt-1 max-w-[46ch] leading-relaxed">
                    Drag any Router, Switch, Desktop PC, Laptop, or Printer out of the bottom drawer onto the dot grid, then drag a cable onto a device to see its exact port shapes and plug it in.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLoadStarterOffice();
                      }}
                      className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                    >
                      Drop starter Office LAN
                    </button>
                    {activeLab && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAutoBuildLab();
                        }}
                        className="btn-surface px-4 py-2 rounded-[9px] text-xs font-medium"
                      >
                        Show working solution
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Pixel-Exact SVG Cables + Live Rubber-Band Wire */}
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
                        strokeOpacity={status.fromStatus === 'up' ? 0.84 : 0.42}
                        strokeWidth={link.cableType === 'console' ? 2.1 : 2.35}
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
                    </g>
                  );
                })}

                {/* Live 1:1 Flexible Rubber-Band Cable stretching from plugged port to pointer */}
                {liveWireOriginNode && canvasCursorPx && (
                  <g>
                    <path
                      d={buildPixelWirePath(
                        (liveWireOriginNode.x / 100) * canvasSize.w,
                        (liveWireOriginNode.y / 100) * canvasSize.h,
                        canvasCursorPx.x,
                        canvasCursorPx.y,
                      )}
                      fill="none"
                      stroke={liveWireColor}
                      strokeWidth="2.6"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={canvasCursorPx.x}
                      cy={canvasCursorPx.y}
                      r={5.5}
                      fill={liveWireColor}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  </g>
                )}
              </svg>

              {/* Draggable Physical Cable Plug Handles right beside each port! */}
              {showPortLabels &&
                toolMode !== 'delete' &&
                topology.links.map((link) => {
                  const a = topology.nodes.find((n) => n.id === link.fromNodeId);
                  const b = topology.nodes.find((n) => n.id === link.toNodeId);
                  if (!a || !b) return null;
                  const x1 = (a.x / 100) * canvasSize.w;
                  const y1 = (a.y / 100) * canvasSize.h;
                  const x2 = (b.x / 100) * canvasSize.w;
                  const y2 = (b.y / 100) * canvasSize.h;
                  const ptA = pointAlongLine(x1, y1, x2, y2, 46);
                  const ptB = pointAlongLine(x2, y2, x1, y1, 46);

                  return (
                    <div key={`handles-${link.id}`}>
                      <button
                        type="button"
                        title={`Drag plug to move ${a.name} ${link.fromPort}, or click to inspect ports`}
                        style={{ left: `${ptA.x}px`, top: `${ptA.y - 16}px` }}
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                        onPointerDown={(e) => {
                          if (e.button !== 0 || activeCable) return;
                          e.stopPropagation();
                          e.preventDefault();
                          handleStartRewireLink(link, 'from', e.clientX, e.clientY, false);
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 rounded bg-white/95 border border-[#161A17]/[0.14] hover:border-[#0C6E52] hover:text-[#0C6E52] font-mono text-[9.5px] font-medium text-[#434B46] shadow-xs cursor-grab active:cursor-grabbing touch-none"
                      >
                        {shortenPortName(link.fromPort)}
                      </button>
                      <button
                        type="button"
                        title={`Drag plug to move ${b.name} ${link.toPort}, or click to inspect ports`}
                        style={{ left: `${ptB.x}px`, top: `${ptB.y - 16}px` }}
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                        onPointerDown={(e) => {
                          if (e.button !== 0 || activeCable) return;
                          e.stopPropagation();
                          e.preventDefault();
                          handleStartRewireLink(link, 'to', e.clientX, e.clientY, false);
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 rounded bg-white/95 border border-[#161A17]/[0.14] hover:border-[#0C6E52] hover:text-[#0C6E52] font-mono text-[9.5px] font-medium text-[#434B46] shadow-xs cursor-grab active:cursor-grabbing touch-none"
                      >
                        {shortenPortName(link.toPort)}
                      </button>
                    </div>
                  );
                })}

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
                      onClick={(e) => {
                        e.stopPropagation();
                        setTopology((prev) => ({ ...prev, links: prev.links.filter((l) => l.id !== link.id) }));
                      }}
                      style={{ left: `${(a.x + b.x) / 2}%`, top: `${(a.y + b.y) / 2}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-semibold z-30 shadow-sm"
                    >
                      Cut
                    </button>
                  );
                })}

              {/* Draggable Pending Message Envelope when user placed a draft message on a source device */}
              {pduSourceId &&
                (() => {
                  const srcNode = topology.nodes.find((n) => n.id === pduSourceId);
                  if (!srcNode) return null;
                  return (
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        e.preventDefault();
                        setActiveDrag({
                          kind: 'pdu-drag',
                          sourceNodeId: srcNode.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          clientX: e.clientX,
                          clientY: e.clientY,
                          moved: false,
                        });
                      }}
                      style={{
                        left: `${srcNode.x}%`,
                        top: `${Math.max(11, srcNode.y - 12)}%`,
                      }}
                      title="Drag this message onto any destination device, or click the destination device"
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2.5 py-1 rounded-full bg-[#0C6E52] text-white font-mono text-[10.5px] font-bold shadow-md flex items-center gap-1.5 ring-2 ring-white cursor-grab active:cursor-grabbing touch-none"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Drag to send</span>
                    </button>
                  );
                })()}

              {/* Clickable AND Draggable Message Envelope (Visible in BOTH Realtime AND Simulation!) */}
              {currentSimEvent && envelopeNode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectEvent(currentSimEvent);
                    }
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    e.preventDefault();
                    setActiveDrag({
                      kind: 'pdu-drag',
                      sourceNodeId: envelopeNode.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      moved: false,
                    });
                  }}
                  style={{
                    left: `${envelopeNode.x}%`,
                    top: `${Math.max(11, envelopeNode.y - 12)}%`,
                    backgroundColor: currentSimEvent.status === 'dropped' ? '#DC2626' : currentSimEvent.color,
                  }}
                  title="Click message to inspect all 7 OSI layers, or drag onto another device to re-send"
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 px-2.5 py-1 rounded-full text-white font-mono text-[10.5px] font-bold shadow-md flex items-center gap-1.5 transition-all duration-300 ease-in-out ring-2 ring-white hover:scale-105 cursor-pointer touch-none"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{currentSimEvent.protocol}</span>
                  <span>{currentSimEvent.status === 'dropped' ? '✕' : currentSimEvent.status === 'delivered' ? '✓' : '…'}</span>
                </button>
              )}

              {/* Illustrated 1:1 Draggable Cisco Device Nodes + Exact Port Bay Trigger */}
              {topology.nodes.map((node) => {
                const spec = getCatalogItem(node.modelId);
                const isWireSrc = pendingWire?.nodeId === node.id || pduSourceId === node.id;
                const isInspected = inspectNodeId === node.id;
                const isDragHovered =
                  (activeDrag?.kind === 'cable-drag' && activeDrag.hoveredNodeId === node.id) ||
                  (activeDrag?.kind === 'pdu-drag' && activeDrag.hoveredNodeId === node.id);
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
                    data-canvas-node={node.id}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      if (toolMode !== 'select' || activeCable) {
                        handleNodeClick(node);
                        return;
                      }
                      setActiveDrag({
                        kind: 'node',
                        nodeId: node.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        startNodeX: node.x,
                        startNodeY: node.y,
                        moved: false,
                      });
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`Drag or click to open ${node.name} (${spec.displayName})`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNodeClick(node);
                      }
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing group rounded-2xl p-1 touch-none"
                  >
                    {isBeaconTarget && (
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-[#0C6E52] text-white text-[10px] font-semibold shadow-sm pointer-events-none">
                        Click here
                      </span>
                    )}

                    {/* Quick physical ports inspect pill on hover */}
                    <button
                      type="button"
                      title={`Inspect exact physical ports on ${node.name}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPortBayNodeId((cur) => (cur === node.id ? null : node.id));
                      }}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-2 -right-2 z-30 p-1 rounded-full bg-[#1C211E] text-white border border-white/25 shadow-sm hover:bg-[#0C6E52]"
                      aria-label={`View physical ports on ${node.name}`}
                    >
                      <Plug className="w-3 h-3" />
                    </button>

                    <div
                      className={`relative rounded-[16px] p-1 transition-all duration-150 ${
                        isDragHovered
                          ? 'ring-2 ring-[#0C6E52] bg-[#E7F5EF]/70 scale-105'
                          : isBeaconTarget
                            ? 'beacon-ring'
                            : 'group-hover:-translate-y-0.5'
                      }`}
                    >
                      <CiscoDeviceArtwork
                        modelId={node.modelId}
                        active={isWireSrc || isInspected || isDragHovered}
                        powerOn={node.powerOn}
                        size="md"
                      />
                    </div>

                    <div className="px-1.5 py-0.5 rounded-md bg-white/90 backdrop-blur-[2px] text-center">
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

              {/* Exact Physical Port Shapes Bay Popover (opens on hover-with-cable OR port click!) */}
              {portBayNode && (
                <DevicePortBayPopover
                  node={portBayNode}
                  topology={topology}
                  activeCable={liveWireCableType}
                  pendingFromNodeId={liveWireOriginNode?.id}
                  pendingFromPort={
                    (activeDrag?.kind === 'cable-drag' ? activeDrag.fromPort : undefined) ?? pendingWire?.port
                  }
                  hoveredPortName={activeDrag?.kind === 'cable-drag' ? activeDrag.hoveredPort ?? null : null}
                  onSelectPort={(portName) => handlePortSelection(portBayNode.id, portName)}
                  onStartRewirePort={handleStartRewireLink}
                  onUnplugLink={(linkId) => {
                    setTopology((prev) => ({
                      ...prev,
                      links: prev.links.filter((l) => l.id !== linkId),
                    }));
                    setStatusMessage('Cable unplugged from port.');
                  }}
                  onClose={() => {
                    setPortBayNodeId(null);
                  }}
                />
              )}
            </div>

            {/* Plain-English "What Just Happened?" Message Ribbon */}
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
                      Click message · 7 OSI layers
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
                        Step in Simulation
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Simulation Panel */}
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
                      Drag or click the envelope tool on the left rail onto two devices to watch packets step hop by hop.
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

        {/* 3. Docked Collapsible Hardware & Cable Drawer (100% Drag-to-Canvas Enabled!) */}
        <div className="border-t border-[#161A17]/[0.09] bg-[#F7F7F3]">
          <button
            type="button"
            onClick={() => setTrayExpanded((v) => !v)}
            className="w-full px-4 py-2 flex items-center justify-between text-xs text-[#434B46] hover:text-[#161A17] transition-colors"
          >
            <span className="font-semibold text-[#161A17]">
              Hardware &amp; Cables Drawer
              <span className="font-normal text-[#5F6862] ml-2">
                Drag any router, switch, PC, or cable directly onto the canvas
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
                          title={`Drag onto a device to plug in ${cable.name}, or click to select`}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.preventDefault();
                            setActiveDrag({
                              kind: 'cable-drag',
                              cableType: cable.id,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              clientX: e.clientX,
                              clientY: e.clientY,
                              moved: false,
                            });
                          }}
                          className={`shrink-0 px-3 py-2 rounded-[10px] border text-left transition-colors min-w-[96px] cursor-grab active:cursor-grabbing touch-none ${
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
                        title={`Drag onto canvas or click to place ${dev.displayName}`}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.preventDefault();
                          setActiveDrag({
                            kind: 'tray-device',
                            modelId: dev.modelId,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            clientX: e.clientX,
                            clientY: e.clientY,
                            moved: false,
                          });
                        }}
                        className="shrink-0 px-2.5 py-1.5 rounded-[10px] bg-white border border-[#161A17]/[0.11] hover:border-[#0C6E52] hover:bg-[#E7F5EF]/50 transition-colors flex flex-col items-center gap-1 min-w-[84px] cursor-grab active:cursor-grabbing touch-none"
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

      {/* 1:1 Floating Drag Ghosts (Device, Cable Plug, or Message Envelope) */}
      {activeDrag?.kind === 'tray-device' && activeDrag.moved && (
        <div
          style={{ left: activeDrag.clientX, top: activeDrag.clientY }}
          className="fixed -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none flex flex-col items-center gap-1"
        >
          <CiscoDeviceArtwork modelId={activeDrag.modelId} active size="md" />
          <span className="px-2 py-0.5 rounded bg-[#161A17] text-white text-[10px] font-semibold shadow">
            {getCatalogItem(activeDrag.modelId).shortLabel}
          </span>
        </div>
      )}

      {activeDrag?.kind === 'cable-drag' && activeDrag.moved && (
        <div
          style={{ left: activeDrag.clientX + 14, top: activeDrag.clientY - 14 }}
          className="fixed z-50 pointer-events-none"
        >
          <CablePlugCursor cableType={activeDrag.cableType} />
        </div>
      )}

      {activeDrag?.kind === 'pdu-drag' && activeDrag.moved && (
        <div
          style={{ left: activeDrag.clientX, top: activeDrag.clientY }}
          className="fixed -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none px-2.5 py-1 rounded-full bg-[#0C6E52] text-white font-mono text-[11px] font-bold shadow-lg flex items-center gap-1.5 ring-2 ring-white"
        >
          <Mail className="w-3.5 h-3.5" />
          Message
        </div>
      )}

      {/* Draggable Packet Tracer Device Window Modal */}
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
            setSimPlaying(events.length > 0);
            setStatusMessage(summary);
          }}
          onClose={() => setInspectNodeId(null)}
        />
      )}

      {/* Draggable 7-Layer OSI Message Inspector Modal */}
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
