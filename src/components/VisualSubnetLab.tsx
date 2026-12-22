import { useState } from 'react';

const BIT_VALUES = [128, 64, 32, 16, 8, 4, 2, 1] as const;
const PREFIX_OPTIONS = [24, 25, 26, 27, 28, 29, 30] as const;

export function VisualSubnetLab() {
  // Interactive 8-bit light switches (starts at 192 = 11000000)
  const [bits, setBits] = useState<boolean[]>([true, true, false, false, false, false, false, false]);

  // Visual street slicer for 192.168.10.0/24
  const [prefix, setPrefix] = useState<number>(26);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(0);

  const toggleBit = (index: number) => {
    setBits((prev) => prev.map((b, i) => (i === index ? !b : b)));
  };

  const setBytePreset = (val: number) => {
    setBits(BIT_VALUES.map((weight) => (val & weight) !== 0));
  };

  const activeWeights = BIT_VALUES.filter((_, i) => bits[i]);
  const decimalSum = activeWeights.reduce((acc, v) => acc + v, 0);
  const binaryString = bits.map((b) => (b ? '1' : '0')).join('');

  // Subnet slicer math
  const blockCount = 1 << (prefix - 24);
  const blockSize = 256 / blockCount;
  const usableHosts = Math.max(0, blockSize - 2);
  const safeBlockIdx = Math.min(selectedBlockIdx, blockCount - 1);
  const netOctet = safeBlockIdx * blockSize;
  const broadcastOctet = netOctet + blockSize - 1;
  const maskLastOctet = 256 - blockSize;

  return (
    <div className="space-y-6">
      {/* Part 1: Clickable 8-Bit Binary Light Switches */}
      <div className="rounded-[14px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#0C6E52]">Part 1 · Binary without memorizing tables</div>
            <p className="text-xs text-[#434B46] mt-0.5 max-w-[60ch]">
              Each of the 8 switches adds its number when turned ON. Flip a few switches to see how routers read any number from 0 to 255.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[192, 224, 240, 252, 255, 0].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBytePreset(preset)}
                className="px-2 py-1 rounded-[6px] bg-white border border-[#161A17]/[0.12] hover:border-[#0C6E52] font-mono text-[11px] text-[#161A17] tabular-data"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {BIT_VALUES.map((weight, i) => {
            const on = bits[i];
            return (
              <button
                key={weight}
                type="button"
                aria-pressed={on}
                onClick={() => toggleBit(i)}
                className={`rounded-[10px] border p-2.5 text-center transition-colors tabular-data ${
                  on
                    ? 'bg-[#0C6E52] border-[#084D38] text-white shadow-sm'
                    : 'bg-white border-[#161A17]/[0.12] text-[#434B46] hover:border-[#0C6E52]'
                }`}
              >
                <div className={`text-[10px] font-mono ${on ? 'text-[#A7F3D0]' : 'text-[#5F6862]'}`}>
                  +{weight}
                </div>
                <div className="font-mono text-lg font-bold mt-0.5">{on ? '1' : '0'}</div>
              </button>
            );
          })}
        </div>

        <div className="rounded-[10px] bg-white border border-[#161A17]/[0.09] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-data">
          <div className="font-mono text-[#161A17]">
            {activeWeights.length > 0 ? activeWeights.join(' + ') : '0'} ={' '}
            <strong className="text-sm text-[#0C6E52]">{decimalSum}</strong>
          </div>
          <div className="font-mono text-[#5F6862]">
            Binary: <strong className="text-[#161A17]">{binaryString}</strong>
          </div>
        </div>
      </div>

      {/* Part 2: Visual Street & Neighborhood Slicer */}
      <div className="rounded-[14px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0C6E52]">Part 2 · Slice one street into smaller subnets</div>
            <p className="text-xs text-[#434B46] mt-0.5 max-w-[60ch]">
              Pick a prefix below to see how one 256-address street splits into separate smaller networks. Click any block to inspect its usable PC addresses.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PREFIX_OPTIONS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPrefix(p);
                  setSelectedBlockIdx(0);
                }}
                className={`px-2.5 py-1 rounded-[7px] font-mono text-xs font-semibold border transition-colors tabular-data ${
                  prefix === p
                    ? 'bg-[#161A17] border-[#161A17] text-white'
                    : 'bg-white border-[#161A17]/[0.14] text-[#434B46] hover:border-[#0C6E52]'
                }`}
              >
                /{p}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Neighborhood Blocks */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {Array.from({ length: Math.min(blockCount, 8) }, (_, idx) => {
            const start = idx * blockSize;
            const end = start + blockSize - 1;
            const selected = idx === safeBlockIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedBlockIdx(idx)}
                className={`rounded-[10px] border p-3 text-left transition-colors tabular-data ${
                  selected
                    ? 'bg-[#E7F5EF] border-[#0C6E52] text-[#084D38]'
                    : 'bg-white border-[#161A17]/[0.11] text-[#161A17] hover:border-[#0C6E52]'
                }`}
              >
                <div className="text-[11px] font-semibold">Subnet {idx + 1}</div>
                <div className="font-mono text-xs mt-1">
                  .{start} to .{end}
                </div>
                <div className="text-[10px] text-[#5F6862] mt-0.5">{usableHosts} usable PCs</div>
              </button>
            );
          })}
        </div>

        {blockCount > 8 && (
          <div className="text-[11px] text-[#5F6862] tabular-data">
            Showing the first 8 of {blockCount} subnets created by /{prefix}. Every block holds {blockSize} total addresses and {usableHosts} usable hosts.
          </div>
        )}

        {/* Plain-English Breakdown of Selected Block */}
        <div className="rounded-[12px] bg-white border border-[#161A17]/[0.1] p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-data">
          <div>
            <div className="text-[#5F6862]">Street sign (Network ID)</div>
            <div className="font-mono font-semibold text-[#161A17] mt-0.5">
              192.168.10.{netOctet}/{prefix}
            </div>
          </div>
          <div>
            <div className="text-[#5F6862]">Usable PC addresses</div>
            <div className="font-mono font-semibold text-[#0C6E52] mt-0.5">
              .{netOctet + 1} to .{broadcastOctet - 1} ({usableHosts})
            </div>
          </div>
          <div>
            <div className="text-[#5F6862]">Megaphone (Broadcast)</div>
            <div className="font-mono font-semibold text-[#92400E] mt-0.5">
              192.168.10.{broadcastOctet}
            </div>
          </div>
          <div>
            <div className="text-[#5F6862]">Subnet Mask</div>
            <div className="font-mono font-semibold text-[#161A17] mt-0.5">
              255.255.255.{maskLastOctet}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
