import { useEffect, useRef, useState } from 'react';
import { GripHorizontal, X } from 'lucide-react';
import type { PtNode, PtSimEvent } from '../engine/packetTracerTypes';
import { InlineGlossaryText } from './InlineGlossaryText';

interface PduInspectorModalProps {
  event: PtSimEvent;
  nodes: PtNode[];
  onClose: () => void;
}

const ALL_LAYERS = [7, 6, 5, 4, 3, 2, 1];

export function PduInspectorModal({ event, nodes, onClose }: PduInspectorModalProps) {
  const [tab, setTab] = useState<'osi' | 'details'>('osi');
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [draggingWindow, setDraggingWindow] = useState(false);
  const windowDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const atNode = nodes.find((n) => n.id === event.atNodeId);

  useEffect(() => {
    if (!draggingWindow) return;
    const onMove = (ev: PointerEvent) => {
      const start = windowDragRef.current;
      if (!start) return;
      const maxX = Math.max(220, window.innerWidth * 0.45);
      const maxY = Math.max(160, window.innerHeight * 0.42);
      const nextX = Math.max(-maxX, Math.min(maxX, start.origX + (ev.clientX - start.startX)));
      const nextY = Math.max(-Math.max(110, window.innerHeight * 0.25), Math.min(maxY, start.origY + (ev.clientY - start.startY)));
      setDragOffset({ x: nextX, y: nextY });
    };
    const onUp = () => {
      windowDragRef.current = null;
      setDraggingWindow(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingWindow]);

  const handleTitleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, select, input, a')) return;
    e.preventDefault();
    windowDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
    setDraggingWindow(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161A17]/15 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`PDU Information at ${atNode?.name ?? event.atNodeId}`}
      onClick={onClose}
    >
      <div
        className="studio-panel-elevated rounded-[16px] w-full max-w-2xl overflow-hidden bg-white shadow-2xl"
        style={{ transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          onPointerDown={handleTitleBarPointerDown}
          title="Drag title bar to move window"
          className={`px-5 py-3.5 border-b border-[#161A17]/[0.1] flex items-center justify-between gap-3 bg-[#F7F7F3] select-none ${
            draggingWindow ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <GripHorizontal className="w-4 h-4 text-[#8E9690] shrink-0 hidden sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-display font-semibold text-sm text-[#161A17] truncate">
                PDU Information at {atNode?.name ?? event.atNodeId}
              </div>
              <div className="text-xs text-[#5F6862] tabular-data mt-0.5">
                {event.protocol} · t = {event.timeSec.toFixed(3)}s · {event.status}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDU inspector"
            className="p-1.5 rounded-lg text-[#5F6862] hover:text-[#161A17] hover:bg-[#161A17]/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-[#161A17]/[0.09] flex items-center gap-5 text-xs bg-[#EFEFEA]/70">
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
                  ? 'border-[#0C6E52] text-[#084D38] font-semibold'
                  : 'border-transparent text-[#5F6862] hover:text-[#161A17]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto bg-white">
          <div
            className={`px-3.5 py-2.5 rounded-[10px] border text-xs ${
              event.status === 'dropped'
                ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                : 'bg-[#F7F7F3] border-[#161A17]/[0.1] text-[#161A17]'
            }`}
          >
            <InlineGlossaryText text={event.info} />
          </div>

          {tab === 'osi' ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#161A17] mb-2">In Layers (Decapsulation)</div>
                {ALL_LAYERS.map((num) => {
                  const detail = event.inLayers.find((l) => l.layer === num);
                  return (
                    <div
                      key={`in-${num}`}
                      className={`px-3 py-2 rounded-[8px] border text-xs ${
                        detail
                          ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#161A17]'
                          : 'bg-[#F7F7F3] border-[#161A17]/[0.07] text-[#768079]'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-semibold">Layer {num}</div>
                      {detail && <div className="text-[11px] text-[#434B46] mt-0.5">{detail.summary}</div>}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#161A17] mb-2">Out Layers (Encapsulation)</div>
                {ALL_LAYERS.map((num) => {
                  const detail = event.outLayers.find((l) => l.layer === num);
                  return (
                    <div
                      key={`out-${num}`}
                      className={`px-3 py-2 rounded-[8px] border text-xs ${
                        detail
                          ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#161A17]'
                          : 'bg-[#F7F7F3] border-[#161A17]/[0.07] text-[#768079]'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-semibold">Layer {num}</div>
                      {detail && <div className="text-[11px] text-[#434B46] mt-0.5">{detail.summary}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3 font-mono text-xs tabular-data">
              <div className="rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-4 space-y-1.5">
                <div className="text-[#0C6E52] font-semibold">Ethernet II Frame Header (Layer 2)</div>
                <div className="text-[#161A17]">Source MAC: {event.pduDetails.srcMac}</div>
                <div className="text-[#161A17]">Destination MAC: {event.pduDetails.dstMac}</div>
                {event.pduDetails.vlanTag && (
                  <div className="text-[#92400E]">802.1Q Tag: VLAN {event.pduDetails.vlanTag}</div>
                )}
              </div>

              <div className="rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-4 space-y-1.5">
                <div className="text-[#166534] font-semibold">IPv4 Packet Header (Layer 3)</div>
                <div className="text-[#161A17]">Source IP: {event.pduDetails.srcIp}</div>
                <div className="text-[#161A17]">Destination IP: {event.pduDetails.dstIp}</div>
                <div className="text-[#161A17]">Time-To-Live (TTL): {event.pduDetails.ttl}</div>
              </div>

              <div className="rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-4 space-y-1.5">
                <div className="text-[#7E22CE] font-semibold">Transport / Payload (Layer 4–7)</div>
                <div className="text-[#161A17]">{event.pduDetails.l4Info}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
