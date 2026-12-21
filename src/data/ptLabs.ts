import {
  createPtNode,
  evaluateLinkStatus,
  runIosOnPtNode,
  type LinkEndpointStatus,
} from '../engine/packetTracerEngine';
import type { PtGuidedLab, PtNode, PtTopologyState } from '../engine/packetTracerTypes';

function applyCommands(node: PtNode, commands: string[], allNodes: PtNode[]): PtNode {
  let current = node;
  for (const cmd of commands) {
    current = runIosOnPtNode(current, cmd, allNodes).node;
  }
  return current;
}

function linkIsUp(state: PtTopologyState, predicate: (a: PtNode, b: PtNode, cable: string) => boolean): boolean {
  return state.links.some((l) => {
    const a = state.nodes.find((n) => n.id === l.fromNodeId);
    const b = state.nodes.find((n) => n.id === l.toNodeId);
    if (!a || !b) return false;
    const status = evaluateLinkStatus(l, state.nodes);
    const ok: LinkEndpointStatus = status.fromStatus;
    return ok === 'up' && (predicate(a, b, l.cableType) || predicate(b, a, l.cableType));
  });
}

export const PT_GUIDED_LABS: PtGuidedLab[] = [
  {
    id: 'pt-lab-star-topology',
    lessonId: 'unit1-topologies',
    domainId: 'fundamentals',
    title: 'Lab 01: Build a Star LAN Topology (Switch, PCs & Printer)',
    difficulty: 'Foundation',
    mode: 'build-from-scratch',
    summary:
      'Build an office Star topology from scratch: drag a Catalyst 2960 Switch, two Desktop PCs, and a Network Printer onto the canvas, wire them with Copper Straight-Through cables, configure 192.168.1.0/24 IPs, and deliver an ICMP PDU.',
    recommendedDevices: ['cat-2960', 'pc-pt', 'printer-pt'],
    initialTopology: () => ({ nodes: [], links: [] }),
    objectives: [
      {
        id: 'pt1-t1',
        title: 'Place a Catalyst 2960 Switch on the canvas',
        instruction: 'Open Network Devices → Switches at the bottom tray and click 2960-24TT to place it.',
        hint: 'Bottom tray → Network Devices → Switches → 2960-24TT',
        xp: 50,
        check: (s) => s.nodes.some((n) => n.modelId === 'cat-2960' || n.modelId === 'cat-3560'),
      },
      {
        id: 'pt1-t2',
        title: 'Add at least 2 End Devices (Desktop PC / Laptop / Printer)',
        instruction: 'Open End Devices and add two PCs plus a Printer-PT.',
        hint: 'Bottom tray → End Devices → PC-PT and Printer-PT',
        xp: 50,
        check: (s) => s.nodes.filter((n) => ['pc-pt', 'laptop-pt', 'printer-pt'].includes(n.modelId)).length >= 2,
      },
      {
        id: 'pt1-t3',
        title: 'Wire devices using Copper Straight-Through cables',
        instruction: 'Select Connections → Copper Straight-Through (or Auto) and connect your PCs/Printer to the Switch.',
        hint: 'Connections → Copper Straight-Through → click Switch → click PC',
        xp: 60,
        check: (s) =>
          s.links.filter((l) => l.cableType === 'straight' && evaluateLinkStatus(l, s.nodes).fromStatus === 'up').length >= 2,
      },
      {
        id: 'pt1-t4',
        title: 'Assign 192.168.1.x IPs & Send a Successful PDU',
        instruction: 'Click each PC → Desktop → IP Configuration to set 192.168.1.10 and 192.168.1.11, then send a Simple PDU (Envelope) between them.',
        hint: 'Click PC0 → Desktop → IP Config → 192.168.1.10 / 255.255.255.0; repeat on PC1; click Add Simple PDU.',
        xp: 80,
        check: (_s, ev) => ev.some((e) => e.protocol === 'ICMP' && e.status === 'delivered'),
      },
    ],
    autoBuild: () => {
      const sw = createPtNode('cat-2960', 50, 32, { id: 'sw0', name: 'Office-SW0' });
      const pc0 = createPtNode('pc-pt', 24, 70, { id: 'pc0', name: 'PC-Sales', ip: '192.168.1.10', mask: '255.255.255.0' });
      const pc1 = createPtNode('pc-pt', 50, 76, { id: 'pc1', name: 'PC-Design', ip: '192.168.1.11', mask: '255.255.255.0' });
      const prn = createPtNode('printer-pt', 76, 70, { id: 'prn0', name: 'Laser-Printer', ip: '192.168.1.20', mask: '255.255.255.0' });
      return {
        topology: {
          nodes: [sw, pc0, pc1, prn],
          links: [
            { id: 'l-1', fromNodeId: 'sw0', fromPort: 'FastEthernet0/1', toNodeId: 'pc0', toPort: 'FastEthernet0', cableType: 'straight' },
            { id: 'l-2', fromNodeId: 'sw0', fromPort: 'FastEthernet0/2', toNodeId: 'pc1', toPort: 'FastEthernet0', cableType: 'straight' },
            { id: 'l-3', fromNodeId: 'sw0', fromPort: 'FastEthernet0/3', toNodeId: 'prn0', toPort: 'FastEthernet0', cableType: 'straight' },
          ],
        },
        sampleTrace: { srcId: 'pc0', dstId: 'prn0', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-osi-simulation',
    lessonId: 'unit2-osi',
    domainId: 'fundamentals',
    title: 'Lab 02: Trace All 7 OSI Layers in Simulation Mode',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    summary:
      'Switch to Simulation Mode, fire an HTTP or ICMP PDU from Laptop0 to WebServer0 across Router0, step hop-by-hop with Capture/Forward, and click the envelope to inspect Layers 1 through 7.',
    initialTopology: () => {
      const lap = createPtNode('laptop-pt', 16, 56, { id: 'lap0', name: 'Laptop0', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1', dns: '10.0.0.10' });
      const sw = createPtNode('cat-2960', 38, 56, { id: 'sw0', name: 'Switch0' });
      let rtr = createPtNode('isr-4331', 62, 56, { id: 'rtr0', name: 'Router0' });
      const srv = createPtNode('server-pt', 85, 56, { id: 'srv0', name: 'WebServer0', ip: '10.0.0.10', mask: '255.255.255.0', gateway: '10.0.0.1', dns: '10.0.0.10' });
      rtr = applyCommands(
        rtr,
        [
          'enable',
          'conf t',
          'int gi0/0/0',
          'ip address 192.168.10.1 255.255.255.0',
          'no shut',
          'int gi0/0/1',
          'ip address 10.0.0.1 255.255.255.0',
          'no shut',
          'end',
        ],
        [rtr],
      );
      return {
        nodes: [lap, sw, rtr, srv],
        links: [
          { id: 'l-osi-1', fromNodeId: 'lap0', fromPort: 'FastEthernet0', toNodeId: 'sw0', toPort: 'FastEthernet0/1', cableType: 'straight' },
          { id: 'l-osi-2', fromNodeId: 'sw0', fromPort: 'GigabitEthernet0/1', toNodeId: 'rtr0', toPort: 'GigabitEthernet0/0/0', cableType: 'straight' },
          { id: 'l-osi-3', fromNodeId: 'rtr0', fromPort: 'GigabitEthernet0/0/1', toNodeId: 'srv0', toPort: 'FastEthernet0', cableType: 'crossover' },
        ],
      };
    },
    objectives: [
      {
        id: 'pt2-t1',
        title: 'Trace a packet from Laptop0 to WebServer0',
        instruction: 'Click Add Simple PDU (Envelope) → click Laptop0 → click WebServer0, or open Laptop0 → Desktop → Web Browser and visit corp.local.',
        hint: 'Click Envelope tool → Laptop0 → WebServer0 (or Desktop → Web Browser → http://corp.local).',
        xp: 70,
        check: (_s, ev) => ev.some((e) => (e.protocol === 'ICMP' || e.protocol === 'HTTP') && e.status === 'delivered'),
      },
      {
        id: 'pt2-t2',
        title: 'Verify Layer 3 Router Forwarding (Both GigE Ports Up)',
        instruction: 'Inspect Router0 to verify both Gig0/0/0 (192.168.10.1) and Gig0/0/1 (10.0.0.1) are up/up.',
        hint: 'Click Router0 → CLI → show ip interface brief',
        xp: 50,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'rtr0');
          return Boolean(
            r?.cli &&
              !r.cli.config.interfaces['GigabitEthernet0/0/0']?.shutdown &&
              !r.cli.config.interfaces['GigabitEthernet0/0/1']?.shutdown,
          );
        },
      },
    ],
    autoBuild: () => ({
      topology: PT_GUIDED_LABS[1].initialTopology(),
      sampleTrace: { srcId: 'lap0', dstId: 'srv0', protocol: 'HTTP' },
    }),
  },
  {
    id: 'pt-lab-console-ssh',
    lessonId: 'unit3-ios',
    domainId: 'foundations',
    title: 'Lab 03: Out-of-Band Console Cabling & SSHv2 Hardening',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    summary:
      'Connect Admin-PC RS-232 to HQ-R1 Console using a light-blue Console cable, open Admin-PC → Desktop → Terminal, rename HQ-R1, disable DNS lookup, and enable SSHv2.',
    initialTopology: () => ({
      nodes: [
        createPtNode('pc-pt', 28, 55, { id: 'admin-pc', name: 'Admin-PC', ip: '192.168.1.50', mask: '255.255.255.0' }),
        createPtNode('isr-4321', 68, 55, { id: 'hq-r1', name: 'Router' }),
      ],
      links: [],
    }),
    objectives: [
      {
        id: 'pt3-t1',
        title: 'Wire a Light-Blue Console Cable (RS-232 → Console)',
        instruction: 'Choose Connections → Console (light blue), click Admin-PC (RS-232), then click Router (Console).',
        hint: 'Bottom tray → Connections → Console → Admin-PC RS-232 → Router Console',
        xp: 60,
        check: (s) => linkIsUp(s, (_a, _b, c) => c === 'console'),
      },
      {
        id: 'pt3-t2',
        title: 'Set Hostname HQ-R1 & Disable DNS Lookup via Terminal',
        instruction: 'Click Admin-PC → Desktop → Terminal to enter HQ-R1 CLI, then set hostname HQ-R1 and no ip domain-lookup.',
        hint: 'en -> conf t -> hostname HQ-R1 -> no ip domain-lookup',
        xp: 70,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'hq-r1');
          return Boolean(r?.cli?.config.hostname === 'HQ-R1' && r.cli.config.domainLookupDisabled);
        },
      },
      {
        id: 'pt3-t3',
        title: 'Generate 2048-bit RSA Keys & Enable SSHv2',
        instruction: 'Configure ip domain-name corp.local, crypto key generate rsa modulus 2048, and ip ssh version 2.',
        hint: 'ip domain-name corp.local -> crypto key generate rsa modulus 2048 -> ip ssh version 2',
        xp: 80,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'hq-r1');
          return Boolean(r?.cli && r.cli.config.rsaKeyBits >= 2048 && r.cli.config.sshVersion2);
        },
      },
    ],
    autoBuild: () => {
      const pc = createPtNode('pc-pt', 28, 55, { id: 'admin-pc', name: 'Admin-PC', ip: '192.168.1.50', mask: '255.255.255.0' });
      let rtr = createPtNode('isr-4321', 68, 55, { id: 'hq-r1', name: 'Router' });
      rtr = applyCommands(
        rtr,
        [
          'enable',
          'conf t',
          'hostname HQ-R1',
          'no ip domain-lookup',
          'ip domain-name corp.local',
          'crypto key generate rsa modulus 2048',
          'ip ssh version 2',
          'username admin secret Cisco123!',
          'line vty 0 4',
          'login local',
          'transport input ssh',
          'end',
          'wr',
        ],
        [rtr],
      );
      return {
        topology: {
          nodes: [pc, rtr],
          links: [{ id: 'l-con-1', fromNodeId: 'admin-pc', fromPort: 'RS-232', toNodeId: 'hq-r1', toPort: 'Console', cableType: 'console' }],
        },
      };
    },
  },
  {
    id: 'pt-lab-vlans-trunk',
    lessonId: 'unit5-vlans',
    domainId: 'access',
    title: 'Lab 04: VLAN Segmentation, 802.1Q Trunks & Isolation Test',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    summary:
      'Create VLAN 10 (SALES) and VLAN 20 (ENG) on SW1 and SW2, connect them with a Copper Cross-Over 802.1Q trunk, assign PC-Sales to VLAN 10 and PC-Eng to VLAN 20, and watch Packet Tracer enforce L2 VLAN isolation.',
    initialTopology: () => {
      const sw1 = createPtNode('cat-2960', 34, 34, { id: 'sw1', name: 'SW1' });
      const sw2 = createPtNode('cat-2960', 68, 34, { id: 'sw2', name: 'SW2' });
      const pc1 = createPtNode('pc-pt', 26, 74, { id: 'pc-sales', name: 'PC-Sales', ip: '192.168.10.10', mask: '255.255.255.0' });
      const pc2 = createPtNode('pc-pt', 74, 74, { id: 'pc-eng', name: 'PC-Eng', ip: '192.168.10.20', mask: '255.255.255.0' });
      return {
        nodes: [sw1, sw2, pc1, pc2],
        links: [
          { id: 'lv-1', fromNodeId: 'sw1', fromPort: 'GigabitEthernet0/1', toNodeId: 'sw2', toPort: 'GigabitEthernet0/1', cableType: 'crossover' },
          { id: 'lv-2', fromNodeId: 'sw1', fromPort: 'FastEthernet0/1', toNodeId: 'pc-sales', toPort: 'FastEthernet0', cableType: 'straight' },
          { id: 'lv-3', fromNodeId: 'sw2', fromPort: 'FastEthernet0/1', toNodeId: 'pc-eng', toPort: 'FastEthernet0', cableType: 'straight' },
        ],
      };
    },
    objectives: [
      {
        id: 'pt4-t1',
        title: 'Create VLAN 10 (SALES) & VLAN 20 (ENG) on SW1',
        instruction: 'Open SW1 → CLI and create VLAN 10 named SALES and VLAN 20 named ENG.',
        hint: 'en -> conf t -> vlan 10 -> name SALES -> vlan 20 -> name ENG',
        xp: 60,
        check: (s) => {
          const sw = s.nodes.find((n) => n.id === 'sw1');
          return Boolean(
            sw?.cli?.config.vlans[10]?.name.toUpperCase() === 'SALES' &&
              sw?.cli?.config.vlans[20]?.name.toUpperCase() === 'ENG',
          );
        },
      },
      {
        id: 'pt4-t2',
        title: 'Configure 802.1Q Trunk (Native VLAN 99) on SW1 Gi0/1',
        instruction: 'On SW1 Gi0/1, set switchport mode trunk and switchport trunk native vlan 99.',
        hint: 'int gi0/1 -> switchport mode trunk -> switchport trunk native vlan 99',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'sw1')?.cli?.config.interfaces['GigabitEthernet0/1'];
          return Boolean(i && i.switchportMode === 'trunk' && i.nativeVlan === 99);
        },
      },
      {
        id: 'pt4-t3',
        title: 'Assign Access VLAN 10 on SW1 Fa0/1 & VLAN 20 on SW2 Fa0/1',
        instruction: 'Place SW1 Fa0/1 in access VLAN 10 and SW2 Fa0/1 in access VLAN 20.',
        hint: 'SW1: int fa0/1 -> switchport mode access -> switchport access vlan 10 (repeat VLAN 20 on SW2)',
        xp: 80,
        check: (s) => {
          const i1 = s.nodes.find((n) => n.id === 'sw1')?.cli?.config.interfaces['FastEthernet0/1'];
          const i2 = s.nodes.find((n) => n.id === 'sw2')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i1?.accessVlan === 10 && i2?.accessVlan === 20);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[3].initialTopology();
      const sw1 = applyCommands(
        base.nodes[0],
        [
          'enable',
          'conf t',
          'vlan 10',
          'name SALES',
          'vlan 20',
          'name ENG',
          'int gi0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'int fa0/1',
          'switchport mode access',
          'switchport access vlan 10',
          'end',
        ],
        base.nodes,
      );
      const sw2 = applyCommands(
        base.nodes[1],
        [
          'enable',
          'conf t',
          'vlan 10',
          'name SALES',
          'vlan 20',
          'name ENG',
          'int gi0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'int fa0/1',
          'switchport mode access',
          'switchport access vlan 20',
          'end',
        ],
        base.nodes,
      );
      return {
        topology: { nodes: [sw1, sw2, base.nodes[2], base.nodes[3]], links: base.links },
        sampleTrace: { srcId: 'pc-sales', dstId: 'pc-eng', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-stp-guards',
    lessonId: 'unit6-stp',
    domainId: 'access',
    title: 'Lab 05: Rapid PVST+ Root Bridge & v1.1 STP Guards',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    summary:
      'Harden Core-SW1 as the Rapid PVST+ Root Bridge (priority 4096), protect the downlink with Root Guard, and secure the access port with PortFast + BPDU Guard.',
    initialTopology: () => ({
      nodes: [
        createPtNode('cat-3560', 34, 34, { id: 'core-sw1', name: 'Core-SW1' }),
        createPtNode('cat-2960', 68, 34, { id: 'acc-sw2', name: 'Access-SW2' }),
        createPtNode('pc-pt', 68, 74, { id: 'pc-user', name: 'User-PC', ip: '192.168.1.50', mask: '255.255.255.0' }),
      ],
      links: [
        { id: 'ls-1', fromNodeId: 'core-sw1', fromPort: 'GigabitEthernet0/1', toNodeId: 'acc-sw2', toPort: 'GigabitEthernet0/1', cableType: 'crossover' },
        { id: 'ls-2', fromNodeId: 'acc-sw2', fromPort: 'FastEthernet0/1', toNodeId: 'pc-user', toPort: 'FastEthernet0', cableType: 'straight' },
      ],
    }),
    objectives: [
      {
        id: 'pt5-t1',
        title: 'Elect Core-SW1 as Rapid PVST+ Root (Priority 4096)',
        instruction: 'On Core-SW1, run spanning-tree mode rapid-pvst and spanning-tree vlan 1 priority 4096.',
        hint: 'en -> conf t -> spanning-tree mode rapid-pvst -> spanning-tree vlan 1 priority 4096',
        xp: 80,
        check: (s) => {
          const sw = s.nodes.find((n) => n.id === 'core-sw1');
          return Boolean(sw?.cli?.config.stpMode === 'rapid-pvst' && sw.cli.config.stpPriority <= 4096);
        },
      },
      {
        id: 'pt5-t2',
        title: 'Enable Root Guard on Core-SW1 Gi0/1 (v1.1)',
        instruction: 'Protect Core-SW1 downlink GigabitEthernet0/1 with spanning-tree guard root.',
        hint: 'int gi0/1 -> spanning-tree guard root',
        xp: 80,
        check: (s) => Boolean(s.nodes.find((n) => n.id === 'core-sw1')?.cli?.config.interfaces['GigabitEthernet0/1']?.stpRootGuard),
      },
      {
        id: 'pt5-t3',
        title: 'Enable PortFast & BPDU Guard on Access-SW2 Fa0/1',
        instruction: 'On Access-SW2 FastEthernet0/1, enable spanning-tree portfast and spanning-tree bpduguard enable.',
        hint: 'int fa0/1 -> spanning-tree portfast -> spanning-tree bpduguard enable',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'acc-sw2')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i?.stpPortFast && i?.stpBpduGuard);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[4].initialTopology();
      const sw1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'spanning-tree mode rapid-pvst', 'spanning-tree vlan 1 priority 4096', 'int gi0/1', 'spanning-tree guard root', 'end'],
        base.nodes,
      );
      const sw2 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'spanning-tree mode rapid-pvst', 'int fa0/1', 'spanning-tree portfast', 'spanning-tree bpduguard enable', 'end'],
        base.nodes,
      );
      return { topology: { nodes: [sw1, sw2, base.nodes[2]], links: base.links } };
    },
  },
  {
    id: 'pt-lab-ospf-wan',
    lessonId: 'unit7-routing',
    domainId: 'connectivity',
    title: 'Lab 06: Multi-Router Serial WAN & Single-Area OSPFv2',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    summary:
      'Wire HQ-R1 and Branch-R2 over a red Serial DCE WAN link, bring up 10.0.12.0/30, form an OSPFv2 Area 0 adjacency with explicit Router IDs, and verify end-to-end ping.',
    initialTopology: () => ({
      nodes: [
        createPtNode('isr-4331', 30, 50, { id: 'hq-r1', name: 'HQ-R1' }),
        createPtNode('isr-4331', 70, 50, { id: 'br-r2', name: 'Branch-R2' }),
      ],
      links: [
        { id: 'lo-1', fromNodeId: 'hq-r1', fromPort: 'Serial0/0/0', toNodeId: 'br-r2', toPort: 'Serial0/0/0', cableType: 'serial-dce', clockRate: 64000 },
      ],
    }),
    objectives: [
      {
        id: 'pt6-t1',
        title: 'Configure Serial0/0/0 (10.0.12.1/30) on HQ-R1 & No Shut',
        instruction: 'Assign 10.0.12.1 255.255.255.252 on HQ-R1 Serial0/0/0 and bring it up.',
        hint: 'en -> conf t -> int se0/0/0 -> ip address 10.0.12.1 255.255.255.252 -> no shut',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'hq-r1')?.cli?.config.interfaces['Serial0/0/0'];
          return Boolean(i?.ip === '10.0.12.1' && !i.shutdown);
        },
      },
      {
        id: 'pt6-t2',
        title: 'Configure Serial0/0/0 (10.0.12.2/30) on Branch-R2 & No Shut',
        instruction: 'Assign 10.0.12.2 255.255.255.252 on Branch-R2 Serial0/0/0 and bring it up.',
        hint: 'en -> conf t -> int se0/0/0 -> ip address 10.0.12.2 255.255.255.252 -> no shut',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'br-r2')?.cli?.config.interfaces['Serial0/0/0'];
          return Boolean(i?.ip === '10.0.12.2' && !i.shutdown);
        },
      },
      {
        id: 'pt6-t3',
        title: 'Form OSPFv2 Area 0 Adjacency (RIDs 1.1.1.1 & 2.2.2.2)',
        instruction: 'Configure router ospf 1 with router-id and network 10.0.12.0 0.0.0.3 area 0 on both routers.',
        hint: 'router ospf 1 -> router-id 1.1.1.1 -> network 10.0.12.0 0.0.0.3 area 0',
        xp: 100,
        check: (s) => {
          const r1 = s.nodes.find((n) => n.id === 'hq-r1')?.cli?.config.ospf;
          const r2 = s.nodes.find((n) => n.id === 'br-r2')?.cli?.config.ospf;
          return Boolean(r1?.routerId === '1.1.1.1' && r2?.routerId === '2.2.2.2' && r1.networks.length > 0 && r2.networks.length > 0);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[5].initialTopology();
      const r1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'int se0/0/0', 'ip address 10.0.12.1 255.255.255.252', 'no shut', 'exit', 'router ospf 1', 'router-id 1.1.1.1', 'network 10.0.12.0 0.0.0.3 area 0', 'end'],
        base.nodes,
      );
      const r2 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'int se0/0/0', 'ip address 10.0.12.2 255.255.255.252', 'no shut', 'exit', 'router ospf 1', 'router-id 2.2.2.2', 'network 10.0.12.0 0.0.0.3 area 0', 'end'],
        base.nodes,
      );
      return {
        topology: { nodes: [r1, r2], links: base.links },
        sampleTrace: { srcId: 'hq-r1', dstId: 'br-r2', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-dhcp-http',
    lessonId: 'unit8-services',
    domainId: 'services',
    title: 'Lab 07: Enterprise DHCP Server, DNS & HTTP Web Browser',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    summary:
      'Enable DHCP on Server0, request an automatic IP lease on PC0 (watch DHCP DORA in Simulation Mode!), then open PC0 → Desktop → Web Browser to load http://corp.local.',
    initialTopology: () => {
      const sw = createPtNode('cat-2960', 50, 32, { id: 'sw0', name: 'LAN-SW0' });
      const srv = createPtNode('server-pt', 74, 70, { id: 'srv0', name: 'Corp-Server', ip: '192.168.1.10', mask: '255.255.255.0', gateway: '192.168.1.1', dns: '192.168.1.10' });
      const pc = createPtNode('pc-pt', 26, 70, { id: 'pc0', name: 'Client-PC0' });
      return {
        nodes: [sw, srv, pc],
        links: [
          { id: 'ld-1', fromNodeId: 'sw0', fromPort: 'FastEthernet0/1', toNodeId: 'pc0', toPort: 'FastEthernet0', cableType: 'straight' },
          { id: 'ld-2', fromNodeId: 'sw0', fromPort: 'FastEthernet0/2', toNodeId: 'srv0', toPort: 'FastEthernet0', cableType: 'straight' },
        ],
      };
    },
    objectives: [
      {
        id: 'pt7-t1',
        title: 'Turn ON the DHCP Service on Corp-Server',
        instruction: 'Click Corp-Server → Services tab → enable DHCP Service.',
        hint: 'Click Corp-Server → Services → toggle DHCP ON',
        xp: 60,
        check: (s) => Boolean(s.nodes.find((n) => n.id === 'srv0')?.services?.dhcpEnabled),
      },
      {
        id: 'pt7-t2',
        title: 'Lease an Automatic IP on Client-PC0 via DHCP',
        instruction: 'Click Client-PC0 → Desktop → IP Configuration → click DHCP (or run ipconfig /renew in Command Prompt).',
        hint: 'Client-PC0 → Desktop → IP Config → DHCP button',
        xp: 80,
        check: (s) => {
          const pc = s.nodes.find((n) => n.id === 'pc0');
          return Boolean(pc?.host?.ipMode === 'dhcp' && pc.host.ip.startsWith('192.168.1.'));
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[6].initialTopology();
      if (base.nodes[1].services) base.nodes[1].services.dhcpEnabled = true;
      if (base.nodes[2].host) {
        base.nodes[2].host.ipMode = 'dhcp';
        base.nodes[2].host.ip = '192.168.1.100';
        base.nodes[2].host.mask = '255.255.255.0';
        base.nodes[2].host.gateway = '192.168.1.1';
        base.nodes[2].host.dns = '192.168.1.10';
      }
      return {
        topology: base,
        sampleTrace: { srcId: 'pc0', dstId: 'srv0', protocol: 'DHCP' },
      };
    },
  },
  {
    id: 'pt-lab-wireless-security',
    lessonId: 'unit8-security',
    domainId: 'security',
    title: 'Lab 08: Extended ACL Firewall, Port Security & Wireless LAN',
    difficulty: 'Exam-Ready',
    mode: 'configure-and-trace',
    summary:
      'Deploy an Extended ACL on Edge-R1, enable Sticky Port Security on SW1, and associate a Wireless Tablet to AP0.',
    initialTopology: () => {
      let r1 = createPtNode('isr-4331', 26, 46, { id: 'edge-r1', name: 'Edge-R1' });
      r1 = applyCommands(r1, ['enable', 'conf t', 'int gi0/0/0', 'ip address 192.168.20.1 255.255.255.0', 'no shut', 'end'], [r1]);
      const sw1 = createPtNode('cat-2960', 52, 46, { id: 'sec-sw1', name: 'Sec-SW1' });
      const ap0 = createPtNode('ap-pt', 78, 30, { id: 'ap0', name: 'Office-AP0' });
      const tab = createPtNode('tablet-pt', 78, 72, { id: 'tab0', name: 'Tablet0', ip: '192.168.20.30', mask: '255.255.255.0', gateway: '192.168.20.1' });
      return {
        nodes: [r1, sw1, ap0, tab],
        links: [
          { id: 'lw-1', fromNodeId: 'edge-r1', fromPort: 'GigabitEthernet0/0/0', toNodeId: 'sec-sw1', toPort: 'GigabitEthernet0/1', cableType: 'straight' },
          { id: 'lw-2', fromNodeId: 'sec-sw1', fromPort: 'FastEthernet0/2', toNodeId: 'ap0', toPort: 'Port0', cableType: 'straight' },
          { id: 'lw-3', fromNodeId: 'ap0', fromPort: 'Wireless0', toNodeId: 'tab0', toPort: 'Wireless0', cableType: 'wireless' },
        ],
      };
    },
    objectives: [
      {
        id: 'pt8-t1',
        title: 'Create & Apply Named Extended ACL BLOCK_TELNET on Edge-R1',
        instruction: 'Deny TCP port 23, permit ip any any, and bind inbound on Edge-R1 Gig0/0/0.',
        hint: 'ip access-list extended BLOCK_TELNET -> deny tcp any any eq 23 -> permit ip any any -> int gi0/0/0 -> ip access-group BLOCK_TELNET in',
        xp: 90,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'edge-r1')?.cli?.config;
          return Boolean(r?.acls['BLOCK_TELNET']?.length && r.interfaces['GigabitEthernet0/0/0']?.aclIn === 'BLOCK_TELNET');
        },
      },
      {
        id: 'pt8-t2',
        title: 'Enable Sticky Port Security on Sec-SW1 Fa0/1',
        instruction: 'Configure Fa0/1 as access mode with switchport port-security and mac-address sticky.',
        hint: 'int fa0/1 -> switchport mode access -> switchport port-security -> switchport port-security mac-address sticky',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'sec-sw1')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i?.portSecurity && i?.psSticky);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[7].initialTopology();
      const r1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'ip access-list extended BLOCK_TELNET', 'deny tcp any any eq 23', 'permit ip any any', 'exit', 'int gi0/0/0', 'ip access-group BLOCK_TELNET in', 'end'],
        base.nodes,
      );
      const sw1 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'int fa0/1', 'switchport mode access', 'switchport port-security', 'switchport port-security mac-address sticky', 'end'],
        base.nodes,
      );
      return {
        topology: { nodes: [r1, sw1, base.nodes[2], base.nodes[3]], links: base.links },
        sampleTrace: { srcId: 'tab0', dstId: 'edge-r1', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-automation-v11',
    lessonId: 'unit9-automation',
    domainId: 'automation',
    title: 'Lab 09: RESTCONF / NETCONF-YANG Automation Fabric (v1.1)',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    summary:
      'Prepare CORE-AUTO-R1 for Ansible and Terraform (v1.1) controllers by enabling RESTCONF and NETCONF-YANG and verifying reachability from the Automation Controller server.',
    initialTopology: () => ({
      nodes: [
        createPtNode('server-pt', 26, 52, { id: 'ctrl0', name: 'Terraform-Ansible', ip: '10.10.10.10', mask: '255.255.255.0', gateway: '10.10.10.1' }),
        createPtNode('isr-4331', 70, 52, { id: 'auto-r1', name: 'CORE-AUTO-R1' }),
      ],
      links: [
        { id: 'la-1', fromNodeId: 'ctrl0', fromPort: 'FastEthernet0', toNodeId: 'auto-r1', toPort: 'GigabitEthernet0/0/0', cableType: 'crossover' },
      ],
    }),
    objectives: [
      {
        id: 'pt9-t1',
        title: 'Enable RESTCONF & NETCONF-YANG on CORE-AUTO-R1',
        instruction: 'Enter global config on CORE-AUTO-R1 and enable restconf and netconf-yang.',
        hint: 'en -> conf t -> restconf -> netconf-yang',
        xp: 80,
        check: (s) => {
          const c = s.nodes.find((n) => n.id === 'auto-r1')?.cli?.config;
          return Boolean(c?.restconfEnabled && c?.netconfEnabled);
        },
      },
      {
        id: 'pt9-t2',
        title: 'Assign Management IP 10.10.10.1/24 & Verify Ping',
        instruction: 'Assign 10.10.10.1 255.255.255.0 to Gig0/0/0, run no shut, and ping from Terraform-Ansible.',
        hint: 'int gi0/0/0 -> ip address 10.10.10.1 255.255.255.0 -> no shut -> end -> wr',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'auto-r1')?.cli?.config.interfaces['GigabitEthernet0/0/0'];
          return Boolean(i?.ip === '10.10.10.1' && !i.shutdown);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[8].initialTopology();
      const r1 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'restconf', 'netconf-yang', 'int gi0/0/0', 'ip address 10.10.10.1 255.255.255.0', 'no shut', 'end', 'wr'],
        base.nodes,
      );
      return {
        topology: { nodes: [base.nodes[0], r1], links: base.links },
        sampleTrace: { srcId: 'ctrl0', dstId: 'auto-r1', protocol: 'ICMP' },
      };
    },
  },
];
