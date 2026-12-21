import { useState } from 'react';
import { X } from 'lucide-react';
import type { PtNode, PtSimEvent } from '../engine/packetTracerTypes';

interface PduInspectorModalProps {
  event: PtSimEvent;
  nodes: PtNode[];
  onClose: () => void;
}

const ALL_LAYERS = [7, 6, 5, 4, 3, 2, 1];

export function PduInspectorModal({ event, nodes, onClose }: PduInspectorModalProps) {
  const [tab, setTab] = useState<'osi' | 'details'>('osi');
  const atNode = nodes.find((n) => n.id === event.atNodeId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`PDU Information at ${atNode?.name ?? event.atNodeId}`}
      onClick={onClose}
    >
      <div
        className="studio-panel-elevated rounded-[16px] w-full max-w-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/[0.09] flex items-center justify-between gap-3 bg-[#1A1A1E]">
          <div>
            <div className="font-display font-semibold text-sm text-[#F4F4F6]">
              PDU Information at {atNode?.name ?? event.atNodeId}
            </div>
            <div className="text-xs text-[#9A9AA2] tabular-data mt-0.5">
              {event.protocol} · t = {event.timeSec.toFixed(3)}s · {event.status}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDU inspector"
            className="p-1.5 rounded-lg text-[#9A9AA2] hover:text-[#F4F4F6] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-white/[0.08] flex items-center gap-5 text-xs bg-[#161619]">
          {(
            [
              ['osi', 'OSI Model'],
              ['details', 'Outbound PDU Details'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`pb-2.5 border-b-2 transition-colors ${
                tab === id
                  ? 'border-[#246BFD] text-[#F4F4F6] font-semibold'
                  : 'border-transparent text-[#9A9AA2] hover:text-[#F4F4F6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <div
            className={`px-3.5 py-2.5 rounded-[10px] border text-xs ${
              event.status === 'dropped'
                ? 'bg-[#FF453A]/[0.1] border-[#FF453A]/35 text-[#FCA5A5]'
                : 'bg-[#141417] border-white/[0.08] text-[#E4E4E7]'
            }`}
          >
            {event.info}
          </div>

          {tab === 'osi' ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Inbound Column */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#D4D4D8] mb-2">In Layers (Decapsulation)</div>
                {ALL_LAYERS.map((num) => {
                  const detail = event.inLayers.find((l) => l.layer === num);
                  return (
                    <div
                      key={`in-${num}`}
                      className={`px-3 py-2 rounded-[8px] border text-xs ${
                        detail
                          ? 'bg-[#246BFD]/[0.12] border-[#246BFD]/40 text-[#F4F4F6]'
                          : 'bg-[#121215] border-white/[0.06] text-[#7C7C85]'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-semibold">Layer {num}</div>
                      {detail && <div className="text-[11px] text-[#D4D4D8] mt-0.5">{detail.summary}</div>}
                    </div>
                  );
                })}
              </div>

              {/* Outbound Column */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#D4D4D8] mb-2">Out Layers (Encapsulation)</div>
                {ALL_LAYERS.map((num) => {
                  const detail = event.outLayers.find((l) => l.layer === num);
                  return (
                    <div
                      key={`out-${num}`}
                      className={`px-3 py-2 rounded-[8px] border text-xs ${
                        detail
                          ? 'bg-[#30D158]/[0.11] border-[#30D158]/35 text-[#F4F4F6]'
                          : 'bg-[#121215] border-white/[0.06] text-[#7C7C85]'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-semibold">Layer {num}</div>
                      {detail && <div className="text-[11px] text-[#D4D4D8] mt-0.5">{detail.summary}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3 font-mono text-xs tabular-data">
              <div className="rounded-[10px] bg-[#111113] border border-white/[0.08] p-4 space-y-1.5">
                <div className="text-[#5B9BFF] font-semibold">Ethernet II Frame Header (Layer 2)</div>
                <div className="text-[#D4D4D8]">Source MAC: {event.pduDetails.srcMac}</div>
                <div className="text-[#D4D4D8]">Destination MAC: {event.pduDetails.dstMac}</div>
                {event.pduDetails.vlanTag && (
                  <div className="text-[#FDE68A]">802.1Q Tag: VLAN {event.pduDetails.vlanTag}</div>
                )}
              </div>

              <div className="rounded-[10px] bg-[#111113] border border-white/[0.08] p-4 space-y-1.5">
                <div className="text-[#86EFAC] font-semibold">IPv4 Packet Header (Layer 3)</div>
                <div className="text-[#D4D4D8]">Source IP: {event.pduDetails.srcIp}</div>
                <div className="text-[#D4D4D8]">Destination IP: {event.pduDetails.dstIp}</div>
                <div className="text-[#D4D4D8]">Time-To-Live (TTL): {event.pduDetails.ttl}</div>
              </div>

              <div className="rounded-[10px] bg-[#111113] border border-white/[0.08] p-4 space-y-1.5">
                <div className="text-[#C4B5FD] font-semibold">Transport / Payload (Layer 4–7)</div>
                <div className="text-[#F4F4F6]">{event.pduDetails.l4Info}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
