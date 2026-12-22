import {
  evaluateLinkStatus,
  getCatalogItem,
  isPortCompatibleWithCable,
  PT_CABLE_CATALOG,
} from '../engine/packetTracerEngine';
import type { PtCableType, PtLink, PtNode, PtPortMedia, PtTopologyState } from '../engine/packetTracerTypes';

export const PORT_SHAPE_LABEL: Record<PtPortMedia, string> = {
  ethernet: 'RJ-45 Copper',
  console: 'RJ-45 Console',
  rs232: 'DB-9 RS-232',
  fiber: 'Dual-LC SFP',
  serial: 'Smart-Serial',
  coax: 'Coax F-Port',
  phone: 'RJ-11 Phone',
  wireless: '802.11 Radio',
};

interface PortConnectorSvgProps {
  media: PtPortMedia;
  status?: 'up' | 'down' | 'free';
  pluggedColor?: string;
  highlighted?: boolean;
  size?: 'sm' | 'md';
}

/**
 * Anatomically recognizable physical port silhouettes modeled after real Cisco hardware jacks.
 */
export function PortConnectorSvg({
  media,
  status = 'free',
  pluggedColor,
  highlighted = false,
  size = 'md',
}: PortConnectorSvgProps) {
  const w = size === 'sm' ? 44 : 56;
  const h = size === 'sm' ? 30 : 38;
  const ledFill =
    status === 'up' ? '#22C55E' : status === 'down' ? '#EF4444' : '#4B5550';
  const frameStroke = highlighted ? '#34D399' : '#647069';

  return (
    <svg width={w} height={h} viewBox="0 0 56 38" fill="none" aria-hidden="true" className="shrink-0">
      {/* RJ-45 Ethernet & Cisco Light-Blue Console Modular Jack */}
      {(media === 'ethernet' || media === 'console') && (
        <g>
          {/* Outer port shroud */}
          <rect
            x="4"
            y="3"
            width="48"
            height="32"
            rx="4"
            fill={media === 'console' ? '#0C4A6E' : '#2A312D'}
            stroke={media === 'console' ? '#38BDF8' : frameStroke}
            strokeWidth={highlighted ? 2 : 1.4}
          />
          {/* Top Link & Activity LEDs */}
          <polygon points="8,7 13,7 10.5,11" fill={ledFill} />
          <rect x="43" y="7" width="5" height="3.5" rx="0.8" fill={status === 'up' ? '#FBBF24' : '#3F4843'} />
          {/* Authentic Stepped RJ-45 Cavity with Clip Notch */}
          <path
            d="M15 31 V14 H20 V11 H23.5 V9 H32.5 V11 H36 V14 H41 V31 Z"
            fill="#0D100E"
            stroke="#525C56"
            strokeWidth="1"
          />
          {/* 8 Gold Contact Pins */}
          {[18, 20.8, 23.6, 26.4, 29.2, 32, 34.8, 37.6].map((x) => (
            <rect key={x} x={x} y="25.5" width="1.4" height="5" rx="0.5" fill="#EAB308" />
          ))}
          {/* Plugged-in Cable Boot when occupied */}
          {pluggedColor && (
            <g>
              <rect x="17" y="13" width="22" height="16" rx="2.5" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.2" />
              <rect x="24" y="10" width="8" height="4" rx="1" fill="#E5E7EB" />
            </g>
          )}
        </g>
      )}

      {/* DB-9 RS-232 9-Pin Trapezoidal Serial Port */}
      {media === 'rs232' && (
        <g>
          <rect x="3" y="5" width="50" height="28" rx="4" fill="#2A312D" stroke={frameStroke} strokeWidth={highlighted ? 2 : 1.4} />
          {/* Hex mounting jackscrews */}
          <circle cx="9.5" cy="19" r="3.2" fill="#9CA3AF" stroke="#1F2937" strokeWidth="1" />
          <circle cx="9.5" cy="19" r="1.2" fill="#1F2937" />
          <circle cx="46.5" cy="19" r="3.2" fill="#9CA3AF" stroke="#1F2937" strokeWidth="1" />
          <circle cx="46.5" cy="19" r="1.2" fill="#1F2937" />
          {/* Trapezoidal D-Sub Shell */}
          <path
            d="M15 11 H41 L38.5 27 H17.5 Z"
            fill="#111412"
            stroke="#CBD5E1"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Top row 5 pins */}
          {[19, 23.5, 28, 32.5, 37].map((x) => (
            <circle key={`t-${x}`} cx={x} cy="16.5" r="1.35" fill="#FACC15" />
          ))}
          {/* Bottom row 4 pins */}
          {[21.2, 25.7, 30.2, 34.7].map((x) => (
            <circle key={`b-${x}`} cx={x} cy="22" r="1.35" fill="#FACC15" />
          ))}
          {pluggedColor && (
            <rect x="16" y="12" width="24" height="14" rx="3" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.2" />
          )}
        </g>
      )}

      {/* Dual-LC SFP Optical Fiber Cage */}
      {media === 'fiber' && (
        <g>
          <rect x="4" y="4" width="48" height="30" rx="3" fill="#272D2A" stroke="#FB923C" strokeWidth={highlighted ? 2 : 1.3} />
          <rect x="8" y="8" width="40" height="22" rx="2" fill="#111412" stroke="#9CA3AF" strokeWidth="1" />
          {/* Twin Optical LC Transceiver Barrels */}
          <rect x="12" y="11" width="14" height="16" rx="2" fill="#1F2421" stroke="#FB923C" strokeWidth="1.2" />
          <circle cx="19" cy="19" r="3.8" fill="#0B0E0C" stroke="#FDBA74" strokeWidth="1.2" />
          <rect x="30" y="11" width="14" height="16" rx="2" fill="#1F2421" stroke="#FB923C" strokeWidth="1.2" />
          <circle cx="37" cy="19" r="3.8" fill="#0B0E0C" stroke="#FDBA74" strokeWidth="1.2" />
          <circle cx="47" cy="7.5" r="2" fill={ledFill} />
          {pluggedColor && (
            <rect x="11" y="10" width="34" height="18" rx="3" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.2" />
          )}
        </g>
      )}

      {/* Cisco Smart-Serial WAN Connector */}
      {media === 'serial' && (
        <g>
          <rect x="3" y="6" width="50" height="26" rx="4" fill="#2A2020" stroke="#F87171" strokeWidth={highlighted ? 2 : 1.3} />
          <path
            d="M11 12 H45 L42 26 H14 Z"
            fill="#0F1110"
            stroke="#E5E7EB"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* High-density Smart-Serial contact blade */}
          <rect x="16" y="17.2" width="24" height="3.6" rx="1" fill="#F87171" fillOpacity="0.4" stroke="#FCA5A5" strokeWidth="0.9" />
          <circle cx="7.5" cy="19" r="2.2" fill="#9CA3AF" />
          <circle cx="48.5" cy="19" r="2.2" fill={ledFill} />
          {pluggedColor && (
            <rect x="13" y="12" width="30" height="14" rx="3" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.2" />
          )}
        </g>
      )}

      {/* Circular Threaded Coaxial F-Connector */}
      {media === 'coax' && (
        <g>
          <rect x="8" y="3" width="40" height="32" rx="4" fill="#2A312D" stroke={frameStroke} strokeWidth={highlighted ? 2 : 1.3} />
          <circle cx="28" cy="19" r="11.5" fill="#9CA3AF" stroke="#475569" strokeWidth="1.5" />
          <circle cx="28" cy="19" r="7.5" fill="#E2E8F0" stroke="#334155" strokeWidth="1.2" />
          <circle cx="28" cy="19" r="2.5" fill="#B45309" />
          <circle cx="43" cy="8" r="2" fill={ledFill} />
          {pluggedColor && (
            <circle cx="28" cy="19" r="8.5" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.5" />
          )}
        </g>
      )}

      {/* Compact 4-Pin RJ-11 Phone Jack */}
      {media === 'phone' && (
        <g>
          <rect x="10" y="4" width="36" height="30" rx="4" fill="#2A312D" stroke="#4ADE80" strokeWidth={highlighted ? 2 : 1.3} />
          <path
            d="M19 30 V15 H23 V11 H33 V15 H37 V30 Z"
            fill="#0D100E"
            stroke="#647069"
            strokeWidth="1"
          />
          {[23, 26, 29, 32].map((x) => (
            <rect key={x} x={x} y="24.5" width="1.4" height="4.8" rx="0.4" fill="#EAB308" />
          ))}
          <circle cx="41" cy="9" r="2" fill={ledFill} />
          {pluggedColor && (
            <rect x="20" y="14" width="16" height="14" rx="2" fill={pluggedColor} stroke="#FFFFFF" strokeWidth="1.2" />
          )}
        </g>
      )}

      {/* Wireless 802.11 Radio Interface */}
      {media === 'wireless' && (
        <g>
          <rect x="6" y="4" width="44" height="30" rx="4" fill="#272433" stroke="#C084FC" strokeWidth={highlighted ? 2 : 1.3} />
          <path d="M21 20 C24.5 16 31.5 16 35 20" stroke="#E9D5FF" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 15 C22.5 9.5 33.5 9.5 40 15" stroke="#C084FC" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="28" cy="25" r="2.8" fill={pluggedColor ?? ledFill} />
        </g>
      )}
    </svg>
  );
}

/**
 * Physical plug boot that follows the cursor 1:1 when dragging a cable.
 */
export function CablePlugCursor({ cableType }: { cableType: PtCableType }) {
  const spec = PT_CABLE_CATALOG.find((c) => c.id === cableType);
  const color = spec?.color ?? '#1C201E';

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 border border-[#161A17]/20 shadow-lg text-[11px] font-semibold text-[#161A17]">
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
        <rect x="1" y="3" width="10" height="8" rx="2" fill={color} />
        <rect x="11" y="4.5" width="7" height="5" rx="1" fill="#EAB308" stroke="#161A17" strokeWidth="0.9" />
        <rect x="13" y="2" width="4" height="2.5" rx="0.6" fill="#CBD5E1" />
      </svg>
      <span>{spec?.shortName ?? cableType}</span>
    </div>
  );
}

interface DevicePortBayPopoverProps {
  node: PtNode;
  topology: PtTopologyState;
  activeCable: PtCableType | null;
  pendingFromNodeId?: string;
  pendingFromPort?: string;
  hoveredPortName?: string | null;
  onSelectPort: (portName: string) => void;
  onStartRewirePort?: (link: PtLink, unpluggedEnd: 'from' | 'to', clientX: number, clientY: number) => void;
  onUnplugLink?: (linkId: string) => void;
  onClose: () => void;
}

/**
 * Authentic Hardware Port Bay showing every physical jack shape on a device.
 * Supports clicking OR releasing a dragged cable right onto any matching port shape,
 * and grabbing an already-plugged port to unplug or move it.
 */
export function DevicePortBayPopover({
  node,
  topology,
  activeCable,
  pendingFromNodeId,
  pendingFromPort,
  hoveredPortName,
  onSelectPort,
  onStartRewirePort,
  onUnplugLink,
  onClose,
}: DevicePortBayPopoverProps) {
  const spec = getCatalogItem(node.modelId);
  const posLeft = Math.min(72, Math.max(28, node.x));
  const openAbove = node.y >= 52;
  const manyPorts = node.ports.length > 4;

  return (
    <div
      data-port-bay-node={node.id}
      style={
        openAbove
          ? { left: `${posLeft}%`, bottom: `${Math.min(68, Math.max(12, 100 - node.y + 11))}%` }
          : { left: `${posLeft}%`, top: `${Math.min(52, Math.max(12, node.y + 11))}%` }
      }
      onClick={(e) => e.stopPropagation()}
      className={`absolute -translate-x-1/2 z-40 ${
        manyPorts ? 'w-[310px] sm:w-[392px]' : 'w-[296px] sm:w-[348px]'
      } rounded-[14px] bg-[#1C211E] border border-[#0C6E52]/55 shadow-2xl overflow-hidden text-white`}
    >
      {/* Brushed Hardware Bay Header */}
      <div className="px-3.5 py-2.5 bg-[#141816] border-b border-white/[0.1] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F4F6F4] truncate">
            {node.name} · Physical Ports
          </div>
          <div className="text-[10px] text-[#9BA69F] truncate">
            {activeCable
              ? `Drop or click a glowing port to plug in ${PT_CABLE_CATALOG.find((c) => c.id === activeCable)?.shortName}`
              : `${spec.displayName} · Drag any plugged cable to move it`}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-[#9BA69F] hover:text-white px-1.5 py-0.5 rounded"
        >
          Close
        </button>
      </div>

      {/* Real-Shape Port Grid */}
      <div
        className={`p-3 grid ${manyPorts ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'} gap-2 max-h-[210px] overflow-y-auto`}
      >
        {node.ports.map((port) => {
          const attachedLink = topology.links.find(
            (l) =>
              (l.fromNodeId === node.id && l.fromPort === port.name) ||
              (l.toNodeId === node.id && l.toPort === port.name),
          );
          const isOccupied = Boolean(attachedLink) && activeCable !== 'wireless';
          const isSelfOrigin = pendingFromNodeId === node.id && pendingFromPort === port.name;
          const compat = activeCable ? isPortCompatibleWithCable(port.media, activeCable) : { ok: true };
          const canPlugHere = Boolean(activeCable) && compat.ok && !isOccupied && !isSelfOrigin;
          const isHoveredTarget = hoveredPortName === port.name && canPlugHere;

          let portStatus: 'up' | 'down' | 'free' = 'free';
          let pluggedColor: string | undefined;
          let peerLabel: string | null = null;
          if (attachedLink) {
            const st = evaluateLinkStatus(attachedLink, topology.nodes);
            portStatus = st.fromStatus === 'up' && st.toStatus === 'up' ? 'up' : 'down';
            pluggedColor = PT_CABLE_CATALOG.find((c) => c.id === attachedLink.cableType)?.color ?? '#E5E7EB';
            const peerId = attachedLink.fromNodeId === node.id ? attachedLink.toNodeId : attachedLink.fromNodeId;
            peerLabel = topology.nodes.find((n) => n.id === peerId)?.name ?? peerId;
          }

          return (
            <div
              key={port.name}
              data-drop-node={node.id}
              data-drop-port={port.name}
              onClick={() => {
                if (canPlugHere) onSelectPort(port.name);
              }}
              className={`rounded-[10px] p-2 border transition-all flex flex-col items-center gap-1.5 text-center ${
                isHoveredTarget
                  ? 'bg-[#0C6E52]/40 border-[#34D399] ring-2 ring-[#34D399]/70 scale-[1.02] cursor-pointer'
                  : canPlugHere
                    ? 'bg-[#252C28] border-[#34D399]/60 hover:bg-[#0C6E52]/30 hover:border-[#34D399] cursor-pointer'
                    : isOccupied
                      ? 'bg-[#222824] border-white/[0.12]'
                      : activeCable && !compat.ok
                        ? 'bg-[#181C1A] border-white/[0.05] opacity-45'
                        : 'bg-[#232A26] border-white/[0.1]'
              }`}
            >
              <PortConnectorSvg
                media={port.media}
                status={portStatus}
                pluggedColor={pluggedColor}
                highlighted={canPlugHere || isHoveredTarget}
                size="sm"
              />

              <div className="w-full min-w-0">
                <div className="font-mono text-[11px] font-semibold text-[#F4F6F4] truncate">
                  {port.shortName}
                </div>
                <div className="text-[10px] text-[#A2ADA6] truncate">
                  {isOccupied && peerLabel
                    ? `Plugged → ${peerLabel}`
                    : activeCable && !compat.ok
                      ? compat.reason
                      : canPlugHere
                        ? 'Drop or click to plug'
                        : PORT_SHAPE_LABEL[port.media]}
                </div>
              </div>

              {/* Grab or Unplug existing cable straight from this port */}
              {attachedLink && !activeCable && (
                <div className="flex items-center gap-1 pt-0.5">
                  {onStartRewirePort && (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const end: 'from' | 'to' = attachedLink.fromNodeId === node.id ? 'from' : 'to';
                        onStartRewirePort(attachedLink, end, e.clientX, e.clientY);
                      }}
                      className="px-2 py-0.5 rounded bg-white/[0.12] hover:bg-[#0C6E52] text-[10px] font-medium text-white cursor-grab active:cursor-grabbing"
                    >
                      Drag plug
                    </button>
                  )}
                  {onUnplugLink && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnplugLink(attachedLink.id);
                      }}
                      className="px-2 py-0.5 rounded bg-[#DC2626]/25 hover:bg-[#DC2626] text-[10px] font-medium text-[#FCA5A5] hover:text-white"
                    >
                      Unplug
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
