import { evaluateLinkStatus, getCatalogItem } from '../engine/packetTracerEngine';
import type { PtDeviceModelId, PtNode, PtTopologyState } from '../engine/packetTracerTypes';

interface CiscoDeviceArtworkProps {
  modelId: PtDeviceModelId;
  active?: boolean;
  powerOn?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 34,
  md: 56,
  lg: 66,
};

export function CiscoDeviceArtwork({
  modelId,
  active = false,
  powerOn = true,
  size = 'md',
}: CiscoDeviceArtworkProps) {
  const px = SIZE_PX[size];
  const spec = getCatalogItem(modelId);
  const strokeMain = active ? '#0C6E52' : '#232925';
  const accentFill = active ? '#0C6E52' : '#1E3A2F';
  const ledColor = powerOn ? '#16A34A' : '#DC2626';
  const dimClass = powerOn ? '' : 'opacity-55 grayscale';

  const renderArtwork = () => {
    // 1. Routers — Iconic Cisco cylindrical puck with crossing directional arrows
    if (spec.subCategory === 'routers') {
      return (
        <g>
          <ellipse cx="32" cy="45" rx="22" ry="9" fill="#DCE2DC" />
          <path
            d="M10 25 V43 C10 48 19.8 52 32 52 C44.2 52 54 48 54 43 V25 Z"
            fill={accentFill}
            stroke={strokeMain}
            strokeWidth="1.6"
          />
          <ellipse
            cx="32"
            cy="25"
            rx="22"
            ry="9.5"
            fill={active ? '#138564' : '#2C4D40'}
            stroke={strokeMain}
            strokeWidth="1.6"
          />
          {/* Crossing arrows on top */}
          <path d="M22 21 L29 24.5 L22 28" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M42 21 L35 24.5 L42 28" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M27 19 L32 22 L37 19" fill="none" stroke="#A7F3D0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M27 30.5 L32 27.5 L37 30.5" fill="none" stroke="#A7F3D0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          {/* Front LED */}
          <circle cx="45" cy="43" r="2.2" fill={ledColor} stroke="#FFFFFF" strokeWidth="0.7" />
        </g>
      );
    }

    // 2. Layer 3 Multilayer Switches (3560, 3650)
    if (modelId === 'cat-3560' || modelId === 'cat-3650') {
      return (
        <g>
          <rect x="10" y="14" width="44" height="38" rx="7" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="10" y="14" width="44" height="24" rx="7" fill={accentFill} stroke={strokeMain} strokeWidth="1.7" />
          {/* 4-way L3 routing burst */}
          <circle cx="32" cy="26" r="4" fill="none" stroke="#A7F3D0" strokeWidth="1.6" />
          <path d="M32 18 V22 M32 30 V34 M22 26 H28 M36 26 H42" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          {/* Front port slots */}
          {[16, 22, 28, 34, 40].map((x) => (
            <rect key={x} x={x} y="42" width="4" height="5" rx="1" fill="#232925" />
          ))}
          <circle cx="48.5" cy="44.5" r="2" fill={ledColor} />
        </g>
      );
    }

    // 3. Layer 2 Catalyst Switches & Bridges
    if (spec.subCategory === 'switches') {
      return (
        <g>
          <rect x="7" y="20" width="50" height="27" rx="6" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="7" y="20" width="50" height="15" rx="6" fill={accentFill} stroke={strokeMain} strokeWidth="1.7" />
          {/* Opposite switching arrows */}
          <path d="M18 25 H38 M35 22.5 L38 25 L35 27.5" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M46 30 H26 M29 27.5 L26 30 L29 32.5" fill="none" stroke="#A7F3D0" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          {/* Miniature RJ-45 bank */}
          {[13, 19, 25, 31, 37, 43].map((x) => (
            <rect key={x} x={x} y="39" width="4" height="4.5" rx="0.8" fill="#232925" />
          ))}
          <circle cx="51" cy="41.2" r="2" fill={ledColor} />
        </g>
      );
    }

    // 4. Hubs & Repeaters
    if (spec.subCategory === 'hubs') {
      return (
        <g>
          <rect x="8" y="22" width="48" height="22" rx="5" fill="#EFEFEA" stroke={strokeMain} strokeWidth="1.7" />
          <path d="M18 33 H46 M21 29.5 L17.5 33 L21 36.5 M43 29.5 L46.5 33 L43 36.5" fill="none" stroke={accentFill} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="27" r="2" fill={ledColor} />
        </g>
      );
    }

    // 5. Wireless Devices (WRT300N, AP-PT, LAP-PT, WLC-3504)
    if (spec.subCategory === 'wireless') {
      if (modelId === 'wrt300n') {
        return (
          <g>
            <path d="M18 34 L15 14 M46 34 L49 14" stroke="#232925" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="15" cy="14" r="2" fill="#0C6E52" />
            <circle cx="49" cy="14" r="2" fill="#0C6E52" />
            <rect x="9" y="34" width="46" height="17" rx="5" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
            <rect x="9" y="34" width="46" height="6" rx="4" fill={accentFill} />
            <circle cx="17" cy="45" r="1.8" fill={ledColor} />
            <circle cx="24" cy="45" r="1.8" fill="#0C6E52" />
            <circle cx="31" cy="45" r="1.8" fill="#0C6E52" />
          </g>
        );
      }
      return (
        <g>
          <path d="M22 20 C27 14 37 14 42 20" fill="none" stroke="#0C6E52" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 15 C24 7 40 7 48 15" fill="none" stroke="#0C6E52" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="32" cy="39" rx="22" ry="11" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <ellipse cx="32" cy="37" rx="16" ry="7" fill="#E7F5EF" stroke="#0C6E52" strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="32" cy="37" r="2.6" fill={ledColor} />
        </g>
      );
    }

    // 6. ASA Firewalls
    if (spec.subCategory === 'security') {
      return (
        <g>
          <rect x="10" y="16" width="44" height="34" rx="6" fill="#FEF2F2" stroke="#991B1B" strokeWidth="1.7" />
          <path d="M10 27 H54 M10 38 H54 M25 16 V27 M40 16 V27 M18 27 V38 M33 27 V38 M47 27 V38 M25 38 V50 M40 38 V50" stroke="#DC2626" strokeOpacity="0.45" strokeWidth="1.4" />
          <path d="M32 21 L41 25 V33 C41 38 37 42 32 44 C27 42 23 38 23 33 V25 Z" fill="#FFFFFF" stroke="#991B1B" strokeWidth="1.7" />
          <circle cx="32" cy="32" r="2.3" fill={ledColor} />
        </g>
      );
    }

    // 7. WAN Cloud & Modems
    if (spec.subCategory === 'wan') {
      if (modelId === 'cloud-pt') {
        return (
          <g>
            <path
              d="M19 46 H46 C51.5 46 55 42 55 37 C55 32.5 51.8 29 47.5 28.4 C46.4 21.5 40.4 16.5 33 16.5 C26.6 16.5 21.3 20.5 19.6 26.2 C14.2 26.8 10 31.2 10 36.8 C10 42 14 46 19 46 Z"
              fill="#F5F1E8"
              stroke={strokeMain}
              strokeWidth="1.7"
            />
            <circle cx="32" cy="34" r="2.5" fill={ledColor} />
          </g>
        );
      }
      return (
        <g>
          <rect x="11" y="24" width="42" height="20" rx="5" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="16" y="31" width="16" height="6" rx="2" fill="#EFEFEA" />
          <circle cx="40" cy="34" r="2.2" fill={ledColor} />
          <circle cx="47" cy="34" r="2.2" fill="#D97706" />
        </g>
      );
    }

    // 8. Desktop PC (Monitor + Slim Tower)
    if (modelId === 'pc-pt') {
      return (
        <g>
          <rect x="7" y="14" width="34" height="25" rx="4" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="10.5" y="17.5" width="27" height="17.5" rx="2" fill={active ? '#D4EFE3' : '#E9F5EE'} />
          <path d="M15 24 L19 26.5 L15 29 M22 29 H28" stroke="#0C6E52" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 39 L18 47 H30 L28 39" fill="#E4E5DD" stroke={strokeMain} strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="44" y="16" width="13" height="32" rx="3" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="47.5" y1="22" x2="53.5" y2="22" stroke="#5F6862" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="47.5" y1="26" x2="53.5" y2="26" stroke="#5F6862" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="50.5" cy="41.5" r="2.1" fill={ledColor} />
        </g>
      );
    }

    // 9. Laptop
    if (modelId === 'laptop-pt') {
      return (
        <g>
          <rect x="13" y="14" width="38" height="26" rx="4" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="16.5" y="17.5" width="31" height="19" rx="2" fill={active ? '#D4EFE3' : '#E9F5EE'} />
          <path d="M21 24.5 L25 27 L21 29.5 M28 29.5 H35" stroke="#0C6E52" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 42 H57 L54 48 H10 Z" fill="#E4E5DD" stroke={strokeMain} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="49" cy="45" r="1.7" fill={ledColor} />
        </g>
      );
    }

    // 10. Enterprise Server Rack Tower
    if (modelId === 'server-pt') {
      return (
        <g>
          <rect x="17" y="9" width="30" height="46" rx="5" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.7" />
          {[15, 26, 37].map((y, idx) => (
            <g key={y}>
              <rect x="21" y={y} width="22" height="7" rx="2" fill={idx === 0 ? accentFill : '#FFFFFF'} stroke={strokeMain} strokeWidth="1.2" />
              <circle cx="39" cy={y + 3.5} r="1.6" fill={idx === 0 ? ledColor : '#0C6E52'} />
              <line x1="24" y1={y + 3.5} x2="33" y2={y + 3.5} stroke={idx === 0 ? '#A7F3D0' : '#768079'} strokeWidth="1.4" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );
    }

    // 11. Network Printer
    if (modelId === 'printer-pt') {
      return (
        <g>
          <rect x="18" y="11" width="28" height="14" rx="2" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.6" />
          <rect x="10" y="23" width="44" height="20" rx="5" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="18" y="36" width="28" height="15" rx="2" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.6" />
          <line x1="23" y1="42" x2="41" y2="42" stroke="#5F6862" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="23" y1="46" x2="36" y2="46" stroke="#5F6862" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="47" cy="29" r="2.1" fill={ledColor} />
        </g>
      );
    }

    // 12. VoIP IP Phone
    if (modelId === 'ip-phone') {
      return (
        <g>
          <rect x="12" y="15" width="40" height="36" rx="6" fill="#F2F4F0" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="16" y="19" width="10" height="28" rx="4" fill={accentFill} />
          <rect x="30" y="20" width="18" height="11" rx="2" fill="#E9F5EE" stroke={strokeMain} strokeWidth="1.2" />
          <circle cx="34" cy="38" r="1.5" fill="#434B46" />
          <circle cx="39" cy="38" r="1.5" fill="#434B46" />
          <circle cx="44" cy="38" r="1.5" fill="#434B46" />
          <circle cx="34" cy="43" r="1.5" fill="#434B46" />
          <circle cx="39" cy="43" r="1.5" fill="#434B46" />
          <circle cx="44" cy="43" r="1.5" fill={ledColor} />
        </g>
      );
    }

    // 13. Tablet
    if (modelId === 'tablet-pt') {
      return (
        <g>
          <rect x="11" y="16" width="42" height="32" rx="5" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="15" y="20" width="32" height="24" rx="2" fill="#E9F5EE" />
          <circle cx="50" cy="32" r="1.6" fill={ledColor} />
        </g>
      );
    }

    // 14. Smartphone
    if (modelId === 'smartphone-pt') {
      return (
        <g>
          <rect x="20" y="10" width="24" height="44" rx="5" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
          <rect x="23.5" y="15" width="17" height="31" rx="2" fill="#E9F5EE" />
          <circle cx="32" cy="50" r="1.6" fill={ledColor} />
        </g>
      );
    }

    // 15. Smart TV
    return (
      <g>
        <rect x="8" y="14" width="48" height="30" rx="4" fill="#FFFFFF" stroke={strokeMain} strokeWidth="1.7" />
        <rect x="12" y="18" width="40" height="22" rx="2" fill="#E9F5EE" />
        <path d="M26 44 L22 51 H42 L38 44" fill="#E4E5DD" stroke={strokeMain} strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="50" cy="41" r="1.6" fill={ledColor} />
      </g>
    );
  };

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 transition-all duration-150 ${dimClass} ${
        active ? 'drop-shadow-[0_6px_14px_rgba(12,110,82,0.34)]' : 'drop-shadow-[0_3px_6px_rgba(22,26,23,0.12)]'
      }`}
    >
      {renderArtwork()}
    </svg>
  );
}

export function PhysicalChassisFaceplate({
  node,
  topology,
}: {
  node: PtNode;
  topology: PtTopologyState;
}) {
  const spec = getCatalogItem(node.modelId);

  const getPortStatus = (portName: string): 'up' | 'down' | 'free' => {
    const link = topology.links.find(
      (l) =>
        (l.fromNodeId === node.id && l.fromPort === portName) ||
        (l.toNodeId === node.id && l.toPort === portName),
    );
    if (!link) return 'free';
    const st = evaluateLinkStatus(link, topology.nodes);
    return st.fromStatus === 'up' && st.toStatus === 'up' ? 'up' : 'down';
  };

  return (
    <div className="rounded-[12px] bg-[#1D221F] border border-[#161A17] p-4 space-y-3 shadow-inner">
      {/* Brushed Rack Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex gap-1" aria-hidden="true">
            <span className="w-2 h-2 rounded-full bg-[#3A433D] border border-white/10" />
            <span className="w-2 h-2 rounded-full bg-[#3A433D] border border-white/10" />
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#E5EAE6] tracking-wide">
            CISCO {spec.displayName.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-[#A6B0A9]">
          <span
            className={`w-2 h-2 rounded-full ${
              node.powerOn ? 'bg-[#22C55E] shadow-[0_0_8px_#22C55E]' : 'bg-[#DC2626]'
            }`}
          />
          SYS {node.powerOn ? 'OK' : 'OFF'}
        </div>
      </div>

      {/* Realistic Port Jacks Row */}
      <div className="flex flex-wrap gap-2.5">
        {node.ports.map((p) => {
          const st = getPortStatus(p.name);
          const isConsole = p.media === 'console';
          const isFiber = p.media === 'fiber';
          const isSerial = p.media === 'serial';

          return (
            <div
              key={p.name}
              className="rounded-[8px] bg-[#282F2B] border border-white/[0.1] px-2.5 py-2 flex flex-col items-center gap-1.5 min-w-[78px]"
            >
              {/* Status LED */}
              <div className="w-full flex items-center justify-between text-[9px] font-mono text-[#A6B0A9]">
                <span>{p.shortName}</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    st === 'up'
                      ? 'bg-[#22C55E] shadow-[0_0_6px_#22C55E]'
                      : st === 'down'
                        ? 'bg-[#EF4444]'
                        : 'bg-[#4B544E]'
                  }`}
                  title={st === 'up' ? 'Link UP' : st === 'down' ? 'Link DOWN' : 'Unplugged'}
                />
              </div>

              {/* Port Jack Silhouette */}
              <div
                className={`w-10 h-6 rounded-[4px] border flex items-center justify-center ${
                  isConsole
                    ? 'bg-[#0C4A6E] border-[#38BDF8]/60'
                    : isFiber
                      ? 'bg-[#171A18] border-[#EA580C]/60'
                      : isSerial
                        ? 'bg-[#171A18] border-[#DC2626]/60'
                        : 'bg-[#111412] border-white/[0.18]'
                }`}
              >
                {isFiber ? (
                  <span className="flex gap-1">
                    <span className="w-2.5 h-2.5 rounded-full border border-[#FB923C]/80" />
                    <span className="w-2.5 h-2.5 rounded-full border border-[#FB923C]/80" />
                  </span>
                ) : isSerial ? (
                  <span className="w-6 h-2 rounded-full bg-[#3A433D] border border-white/20" />
                ) : (
                  <span className="w-5 h-3 rounded-t-[2px] border-t-2 border-x border-[#9BA39D]/55 mt-1" />
                )}
              </div>

              <span className="text-[9px] uppercase tracking-wider text-[#9BA39D]">{p.media}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
