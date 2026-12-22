import { createDeviceState, executeIosCommand } from './iosEngine';
import { isValidIpv4, sameSubnet } from './networkMath';
import type {
  PtCableCatalogItem,
  PtCableType,
  PtDeviceCatalogItem,
  PtDeviceModelId,
  PtLink,
  PtNode,
  PtOsiLayerDetail,
  PtPortSpec,
  PtSimEvent,
  PtSimProtocol,
  PtTopologyState,
} from './packetTracerTypes';

export const PT_CABLE_CATALOG: PtCableCatalogItem[] = [
  { id: 'auto', name: 'Automatically Choose Connection Type', shortName: 'Auto', color: '#D97706', description: 'Smartly selects the correct cable and ports between two devices.' },
  { id: 'console', name: 'Console (Rollover)', shortName: 'Console', color: '#0284C7', description: 'Connects PC/Laptop RS-232 to Router/Switch Console port for OOB CLI access.' },
  { id: 'straight', name: 'Copper Straight-Through', shortName: 'Straight', color: '#1C201E', description: 'Connects unlike OSI-layer devices (Switch to PC, Server, Printer, or Router).' },
  { id: 'crossover', name: 'Copper Cross-Over', shortName: 'Cross-Over', color: '#3F4742', dashed: true, description: 'Connects like OSI-layer devices (Switch to Switch, Router to Router, PC to PC).' },
  { id: 'fiber', name: 'Fiber (Optical)', shortName: 'Fiber', color: '#EA580C', description: 'High-speed optical link between Fiber/SFP Gigabit or 10G ports.' },
  { id: 'phone', name: 'Phone', shortName: 'Phone', color: '#15803D', description: 'Connects DSL Modem to WAN Cloud phone line.' },
  { id: 'coaxial', name: 'Coaxial', shortName: 'Coaxial', color: '#475569', description: 'Connects Cable Modem or TV to coaxial broadband cloud.' },
  { id: 'serial-dce', name: 'Serial DCE (Clock)', shortName: 'Serial DCE', color: '#DC2626', description: 'WAN serial link providing clock rate (64000 bps) on the DCE end.' },
  { id: 'serial-dte', name: 'Serial DTE', shortName: 'Serial DTE', color: '#B91C1C', description: 'WAN serial link receiving clock signal from a DCE peer.' },
  { id: 'wireless', name: 'Wireless 802.11 Association', shortName: 'Wireless', color: '#7E22CE', dashed: true, description: 'Associates Wi-Fi endpoints (Laptop, Tablet, Smartphone) to an AP or Wireless Router.' },
];

const ROUTER_MODULES = [
  {
    id: 'nim-2t',
    name: 'NIM-2T (2-Port Serial)',
    description: 'Adds 2 high-speed WAN Serial ports (Serial0/1/0, Serial0/1/1).',
    addsPorts: [
      { name: 'Serial0/1/0', shortName: 'Se0/1/0', media: 'serial' as const, speedMbps: 2 },
      { name: 'Serial0/1/1', shortName: 'Se0/1/1', media: 'serial' as const, speedMbps: 2 },
    ],
  },
  {
    id: 'nim-es2-4',
    name: 'NIM-ES2-4 (Fiber SFP)',
    description: 'Adds Gigabit optical fiber uplink port (GigabitEthernet0/2/0).',
    addsPorts: [
      { name: 'GigabitEthernet0/2/0', shortName: 'Gi0/2/0', media: 'fiber' as const, speedMbps: 1000 },
    ],
  },
];

const HOST_MODULES = [
  {
    id: 'wmp300n',
    name: 'WMP300N Wireless-N NIC',
    description: 'Adds 802.11n Wireless0 interface for Wi-Fi association.',
    addsPorts: [{ name: 'Wireless0', shortName: 'WiFi0', media: 'wireless' as const, speedMbps: 300 }],
  },
  {
    id: 'pt-host-nm-1fge',
    name: 'PT-HOST-NM-1FGE (Fiber)',
    description: 'Adds Gigabit optical fiber NIC (GigabitEthernet1).',
    addsPorts: [{ name: 'GigabitEthernet1', shortName: 'Gi1', media: 'fiber' as const, speedMbps: 1000 }],
  },
];

export const PT_DEVICE_CATALOG: PtDeviceCatalogItem[] = [
  // ── Network: Routers ──
  {
    modelId: 'isr-4331',
    displayName: 'ISR 4331',
    shortLabel: '4331',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Enterprise Cisco ISR 4331 Router with 3 GigE, 2 Serial, and Console.',
    ports: [
      { name: 'GigabitEthernet0/0/0', shortName: 'Gi0/0/0', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/0/1', shortName: 'Gi0/0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/0/2', shortName: 'Gi0/0/2', media: 'fiber', speedMbps: 1000 },
      { name: 'Serial0/0/0', shortName: 'Se0/0/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['Slot 0', 'Slot 1'],
    availableModules: ROUTER_MODULES,
  },
  {
    modelId: 'isr-4321',
    displayName: 'ISR 4321',
    shortLabel: '4321',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Branch Cisco ISR 4321 Router with 2 GigE, Serial, and Console.',
    ports: [
      { name: 'GigabitEthernet0/0/0', shortName: 'Gi0/0/0', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/0/1', shortName: 'Gi0/0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'Serial0/0/0', shortName: 'Se0/0/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['Slot 0'],
    availableModules: ROUTER_MODULES,
  },
  {
    modelId: 'cisco-2911',
    displayName: 'Cisco 2911',
    shortLabel: '2911',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Classic CCNA 2911 Integrated Services Router with 3 GigE ports.',
    ports: [
      { name: 'GigabitEthernet0/0', shortName: 'Gi0/0', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/1', shortName: 'Gi0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/2', shortName: 'Gi0/2', media: 'ethernet', speedMbps: 1000 },
      { name: 'Serial0/0/0', shortName: 'Se0/0/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['HWIC 0'],
    availableModules: ROUTER_MODULES,
  },
  {
    modelId: 'cisco-1941',
    displayName: 'Cisco 1941',
    shortLabel: '1941',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Compact 1941 Branch Router with 2 GigE and Serial WAN port.',
    ports: [
      { name: 'GigabitEthernet0/0', shortName: 'Gi0/0', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/1', shortName: 'Gi0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'Serial0/0/0', shortName: 'Se0/0/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['HWIC 0'],
    availableModules: ROUTER_MODULES,
  },
  {
    modelId: 'cisco-2811',
    displayName: 'Cisco 2811',
    shortLabel: '2811',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: false,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Legacy 2811 Router (no Auto-MDIX — requires Crossover to peer routers/PCs).',
    ports: [
      { name: 'FastEthernet0/0', shortName: 'Fa0/0', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/1', shortName: 'Fa0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'Serial0/0/0', shortName: 'Se0/0/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['WIC 0'],
    availableModules: ROUTER_MODULES,
  },
  {
    modelId: 'pt-router',
    displayName: 'PT-Router',
    shortLabel: 'PT-Rtr',
    mainCategory: 'network',
    subCategory: 'routers',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Router',
    description: 'Modular Packet Tracer Router with Copper, Fiber, and Serial ports.',
    ports: [
      { name: 'FastEthernet0/0', shortName: 'Fa0/0', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet1/0', shortName: 'Fa1/0', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet4/0', shortName: 'Fib4/0', media: 'fiber', speedMbps: 1000 },
      { name: 'Serial2/0', shortName: 'Se2/0', media: 'serial', speedMbps: 2 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: ['Slot 0'],
    availableModules: ROUTER_MODULES,
  },

  // ── Network: Switches ──
  {
    modelId: 'cat-2960',
    displayName: '2960-24TT',
    shortLabel: '2960',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 2,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Switch',
    description: 'Cisco Catalyst 2960 Layer 2 Access Switch with VLANs, 802.1Q, STP, and Port Security.',
    ports: [
      { name: 'FastEthernet0/1', shortName: 'Fa0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/2', shortName: 'Fa0/2', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/3', shortName: 'Fa0/3', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/4', shortName: 'Fa0/4', media: 'ethernet', speedMbps: 100 },
      { name: 'GigabitEthernet0/1', shortName: 'Gi0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/2', shortName: 'Gi0/2', media: 'ethernet', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'cat-3560',
    displayName: '3560-24PS (L3)',
    shortLabel: '3560 L3',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'MLS',
    description: 'Catalyst 3560 Multilayer Switch supporting SVI Inter-VLAN routing and OSPF.',
    ports: [
      { name: 'FastEthernet0/1', shortName: 'Fa0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/2', shortName: 'Fa0/2', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/3', shortName: 'Fa0/3', media: 'ethernet', speedMbps: 100 },
      { name: 'GigabitEthernet0/1', shortName: 'Gi0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet0/2', shortName: 'Gi0/2', media: 'fiber', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'cat-3650',
    displayName: '3650-24PS (L3)',
    shortLabel: '3650 L3',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'MLS',
    description: 'Catalyst 3650 IOS XE Multilayer Switch with Fiber SFP+ uplinks.',
    ports: [
      { name: 'GigabitEthernet1/0/1', shortName: 'Gi1/0/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet1/0/2', shortName: 'Gi1/0/2', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet1/0/3', shortName: 'Gi1/0/3', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet1/1/1', shortName: 'SFP1/1', media: 'fiber', speedMbps: 1000 },
      { name: 'GigabitEthernet1/1/2', shortName: 'SFP1/2', media: 'fiber', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'cat-2950',
    displayName: '2950-24',
    shortLabel: '2950',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 2,
    autoMdix: false,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Switch',
    description: 'Legacy 2950 L2 Switch (no Auto-MDIX — requires Crossover cable to another switch).',
    ports: [
      { name: 'FastEthernet0/1', shortName: 'Fa0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/2', shortName: 'Fa0/2', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/3', shortName: 'Fa0/3', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet0/4', shortName: 'Fa0/4', media: 'ethernet', speedMbps: 100 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'pt-switch',
    displayName: 'PT-Switch',
    shortLabel: 'PT-Sw',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 2,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Switch',
    description: 'Modular Packet Tracer Switch with Copper and Optical Fiber slots.',
    ports: [
      { name: 'FastEthernet0/1', shortName: 'Fa0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet1/1', shortName: 'Fa1/1', media: 'ethernet', speedMbps: 100 },
      { name: 'FastEthernet4/1', shortName: 'Fib4/1', media: 'fiber', speedMbps: 1000 },
      { name: 'FastEthernet5/1', shortName: 'Fib5/1', media: 'fiber', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'pt-bridge',
    displayName: 'PT-Bridge',
    shortLabel: 'Bridge',
    mainCategory: 'network',
    subCategory: 'switches',
    osiLayer: 2,
    autoMdix: false,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Bridge',
    description: '2-port Layer 2 Bridge separating collision domains.',
    ports: [
      { name: 'Port0', shortName: 'P0', media: 'ethernet', speedMbps: 100 },
      { name: 'Port1', shortName: 'P1', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },

  // ── Network: Hubs ──
  {
    modelId: 'pt-hub',
    displayName: 'PT-Hub',
    shortLabel: 'Hub',
    mainCategory: 'network',
    subCategory: 'hubs',
    osiLayer: 1,
    autoMdix: false,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Hub',
    description: 'Layer 1 Multi-Port Hub: repeats every frame out all ports (shared collision domain).',
    ports: [
      { name: 'Port0', shortName: 'P0', media: 'ethernet', speedMbps: 10 },
      { name: 'Port1', shortName: 'P1', media: 'ethernet', speedMbps: 10 },
      { name: 'Port2', shortName: 'P2', media: 'ethernet', speedMbps: 10 },
      { name: 'Port3', shortName: 'P3', media: 'ethernet', speedMbps: 10 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'pt-repeater',
    displayName: 'PT-Repeater',
    shortLabel: 'Repeater',
    mainCategory: 'network',
    subCategory: 'hubs',
    osiLayer: 1,
    autoMdix: false,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Repeater',
    description: 'Layer 1 Signal Repeater extending physical cable reach.',
    ports: [
      { name: 'Port0', shortName: 'P0', media: 'ethernet', speedMbps: 100 },
      { name: 'Port1', shortName: 'P1', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },

  // ── Network: Wireless ──
  {
    modelId: 'wlc-3504',
    displayName: 'WLC-3504',
    shortLabel: 'WLC',
    mainCategory: 'network',
    subCategory: 'wireless',
    osiLayer: 2,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'WLC',
    description: 'Cisco 3504 Wireless LAN Controller managing Lightweight APs via CAPWAP.',
    ports: [
      { name: 'GigabitEthernet1', shortName: 'Gi1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet2', shortName: 'Gi2', media: 'ethernet', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'ap-pt',
    displayName: 'AP-PT',
    shortLabel: 'AP',
    mainCategory: 'network',
    subCategory: 'wireless',
    osiLayer: 2,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'AP',
    description: 'Autonomous 802.11 Wireless Access Point bridging Wi-Fi hosts to Ethernet.',
    ports: [
      { name: 'Port0', shortName: 'Eth0', media: 'ethernet', speedMbps: 1000 },
      { name: 'Wireless0', shortName: 'WiFi', media: 'wireless', speedMbps: 300 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'lap-pt',
    displayName: 'LAP-PT (CAPWAP)',
    shortLabel: 'LAP',
    mainCategory: 'network',
    subCategory: 'wireless',
    osiLayer: 2,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'LAP',
    description: 'Lightweight Access Point tunneling traffic to a WLC over UDP 5246/5247.',
    ports: [
      { name: 'GigabitEthernet0', shortName: 'Gi0', media: 'ethernet', speedMbps: 1000 },
      { name: 'Wireless0', shortName: 'WiFi', media: 'wireless', speedMbps: 300 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'wrt300n',
    displayName: 'Home Router (WRT300N)',
    shortLabel: 'WRT300N',
    mainCategory: 'network',
    subCategory: 'wireless',
    osiLayer: 3,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'WirelessRtr',
    description: 'SOHO Wireless Router with WAN port, 4 LAN switchports, and 802.11n Wi-Fi.',
    ports: [
      { name: 'Internet', shortName: 'WAN', media: 'ethernet', speedMbps: 1000 },
      { name: 'Ethernet1', shortName: 'Eth1', media: 'ethernet', speedMbps: 100 },
      { name: 'Ethernet2', shortName: 'Eth2', media: 'ethernet', speedMbps: 100 },
      { name: 'Wireless0', shortName: 'WiFi', media: 'wireless', speedMbps: 300 },
    ],
    moduleSlots: [],
    availableModules: [],
  },

  // ── Network: Security ──
  {
    modelId: 'asa-5506',
    displayName: 'ASA 5506-X',
    shortLabel: 'ASA 5506',
    mainCategory: 'network',
    subCategory: 'security',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'ASA',
    description: 'Cisco ASA 5506-X Next-Gen Firewall with stateful packet inspection and ACLs.',
    ports: [
      { name: 'GigabitEthernet1/1', shortName: 'Gi1/1', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet1/2', shortName: 'Gi1/2', media: 'ethernet', speedMbps: 1000 },
      { name: 'GigabitEthernet1/3', shortName: 'Gi1/3', media: 'ethernet', speedMbps: 1000 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'asa-5505',
    displayName: 'ASA 5505',
    shortLabel: 'ASA 5505',
    mainCategory: 'network',
    subCategory: 'security',
    osiLayer: 3,
    autoMdix: true,
    hasCli: true,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'ASA',
    description: 'Compact Cisco ASA 5505 Security Appliance.',
    ports: [
      { name: 'Ethernet0/0', shortName: 'Eth0/0', media: 'ethernet', speedMbps: 100 },
      { name: 'Ethernet0/1', shortName: 'Eth0/1', media: 'ethernet', speedMbps: 100 },
      { name: 'Console', shortName: 'Con0', media: 'console', speedMbps: 0 },
    ],
    moduleSlots: [],
    availableModules: [],
  },

  // ── Network: WAN Emulation ──
  {
    modelId: 'cloud-pt',
    displayName: 'Cloud-PT',
    shortLabel: 'Cloud',
    mainCategory: 'network',
    subCategory: 'wan',
    osiLayer: 2,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'ISP-Cloud',
    description: 'WAN / ISP Emulation Cloud supporting Ethernet, Serial, Coaxial, and DSL Phone.',
    ports: [
      { name: 'Ethernet6', shortName: 'Eth6', media: 'ethernet', speedMbps: 1000 },
      { name: 'Serial0', shortName: 'Se0', media: 'serial', speedMbps: 2 },
      { name: 'Coaxial7', shortName: 'Coax7', media: 'coax', speedMbps: 100 },
      { name: 'Modem4', shortName: 'Ph4', media: 'phone', speedMbps: 10 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'dsl-modem',
    displayName: 'DSL-Modem-PT',
    shortLabel: 'DSL',
    mainCategory: 'network',
    subCategory: 'wan',
    osiLayer: 1,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'DSL',
    description: 'Bridges RJ-11 Phone WAN line to Ethernet.',
    ports: [
      { name: 'Port0', shortName: 'Phone0', media: 'phone', speedMbps: 10 },
      { name: 'Port1', shortName: 'Eth1', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'cable-modem',
    displayName: 'Cable-Modem-PT',
    shortLabel: 'Cable',
    mainCategory: 'network',
    subCategory: 'wan',
    osiLayer: 1,
    autoMdix: true,
    hasCli: false,
    hasDesktop: false,
    hasServices: false,
    defaultPrefix: 'Modem',
    description: 'Bridges Coaxial broadband line to Ethernet.',
    ports: [
      { name: 'Port0', shortName: 'Coax0', media: 'coax', speedMbps: 100 },
      { name: 'Port1', shortName: 'Eth1', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },

  // ── End Devices ──
  {
    modelId: 'pc-pt',
    displayName: 'PC-PT (Desktop)',
    shortLabel: 'Desktop PC',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: false,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'PC',
    description: 'Desktop workstation with IP Config, Command Prompt, Console Terminal, and Web Browser.',
    ports: [
      { name: 'FastEthernet0', shortName: 'Fa0', media: 'ethernet', speedMbps: 100 },
      { name: 'RS-232', shortName: 'RS232', media: 'rs232', speedMbps: 0 },
    ],
    moduleSlots: ['PCI Slot 0'],
    availableModules: HOST_MODULES,
  },
  {
    modelId: 'laptop-pt',
    displayName: 'Laptop-PT',
    shortLabel: 'Laptop',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: false,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'Laptop',
    description: 'Portable laptop with Ethernet, RS-232 Console port, and Wi-Fi NIC.',
    ports: [
      { name: 'FastEthernet0', shortName: 'Fa0', media: 'ethernet', speedMbps: 100 },
      { name: 'RS-232', shortName: 'RS232', media: 'rs232', speedMbps: 0 },
      { name: 'Wireless0', shortName: 'WiFi0', media: 'wireless', speedMbps: 300 },
    ],
    moduleSlots: ['Expansion Bay'],
    availableModules: HOST_MODULES,
  },
  {
    modelId: 'server-pt',
    displayName: 'Server-PT',
    shortLabel: 'Server',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: false,
    hasCli: false,
    hasDesktop: true,
    hasServices: true,
    defaultPrefix: 'Server',
    description: 'Network Server hosting HTTP Web, DHCP Pool, DNS Records, and Syslog services.',
    ports: [
      { name: 'FastEthernet0', shortName: 'Fa0', media: 'ethernet', speedMbps: 1000 },
      { name: 'RS-232', shortName: 'RS232', media: 'rs232', speedMbps: 0 },
    ],
    moduleSlots: ['NIC Slot 0'],
    availableModules: HOST_MODULES,
  },
  {
    modelId: 'printer-pt',
    displayName: 'Printer-PT',
    shortLabel: 'Printer',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: false,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'Printer',
    description: 'Networked enterprise printer reachable over IPv4 LAN.',
    ports: [{ name: 'FastEthernet0', shortName: 'Fa0', media: 'ethernet', speedMbps: 100 }],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'ip-phone',
    displayName: '7960 IP Phone',
    shortLabel: 'IP Phone',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: true,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'IP-Phone',
    description: 'Cisco 7960 VoIP Phone supporting Voice VLAN and PC pass-through port.',
    ports: [
      { name: 'Switch', shortName: 'SW', media: 'ethernet', speedMbps: 100 },
      { name: 'PC', shortName: 'PC', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'tablet-pt',
    displayName: 'Wireless Tablet',
    shortLabel: 'Tablet',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: true,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'Tablet',
    description: '802.11 Wireless Tablet with IP Config, Browser, and Command Prompt.',
    ports: [{ name: 'Wireless0', shortName: 'WiFi0', media: 'wireless', speedMbps: 300 }],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'smartphone-pt',
    displayName: 'Smartphone-PT',
    shortLabel: 'Phone',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: true,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'Smartphone',
    description: 'Wireless Smartphone associating with AP-PT or WRT300N.',
    ports: [{ name: 'Wireless0', shortName: 'WiFi0', media: 'wireless', speedMbps: 300 }],
    moduleSlots: [],
    availableModules: [],
  },
  {
    modelId: 'tv-pt',
    displayName: 'TV-PT',
    shortLabel: 'TV',
    mainCategory: 'end',
    subCategory: 'end-devices',
    osiLayer: 7,
    autoMdix: true,
    hasCli: false,
    hasDesktop: true,
    hasServices: false,
    defaultPrefix: 'TV',
    description: 'Coaxial / Ethernet Smart Display endpoint.',
    ports: [
      { name: 'Coaxial0', shortName: 'Coax0', media: 'coax', speedMbps: 100 },
      { name: 'FastEthernet0', shortName: 'Fa0', media: 'ethernet', speedMbps: 100 },
    ],
    moduleSlots: [],
    availableModules: [],
  },
];

export function getCatalogItem(modelId: PtDeviceModelId): PtDeviceCatalogItem {
  return PT_DEVICE_CATALOG.find((d) => d.modelId === modelId) ?? PT_DEVICE_CATALOG[0];
}

function generateMac(seed: number): string {
  const hex = (n: number) => ((n * 2654435761) >>> 0).toString(16).padStart(8, '0').toUpperCase();
  const h = hex(seed + 17);
  return `00D0.${h.slice(0, 4)}.${h.slice(4, 8)}`;
}

let nodeSeq = 1;

export function createPtNode(
  modelId: PtDeviceModelId,
  x: number,
  y: number,
  overrides?: { id?: string; name?: string; ip?: string; mask?: string; gateway?: string; dns?: string },
): PtNode {
  const spec = getCatalogItem(modelId);
  const seq = nodeSeq++;
  const id = overrides?.id ?? `${modelId}-${seq}`;
  const name = overrides?.name ?? `${spec.defaultPrefix}${seq - 1}`;
  const ports: PtPortSpec[] = spec.ports.map((p) => ({ ...p }));

  const node: PtNode = {
    id,
    modelId,
    name,
    x: Math.max(8, Math.min(92, x)),
    y: Math.max(12, Math.min(86, y)),
    powerOn: true,
    installedModules: Object.fromEntries(spec.moduleSlots.map((s) => [s, null])),
    ports,
  };

  if (spec.hasCli) {
    const role = spec.subCategory === 'switches' ? 'switch' : spec.subCategory === 'security' ? 'firewall' : 'router';
    const cliPortNames = ports.filter((p) => p.media !== 'console').map((p) => p.name);
    if (role === 'switch' && !cliPortNames.includes('Vlan1')) cliPortNames.push('Vlan1');
    node.cli = createDeviceState(id, name, role, cliPortNames);
  }

  if (spec.hasDesktop) {
    node.host = {
      ipMode: 'static',
      ip: overrides?.ip ?? '',
      mask: overrides?.mask ?? '255.255.255.0',
      gateway: overrides?.gateway ?? '',
      dns: overrides?.dns ?? '',
      mac: generateMac(seq),
      notes: `# ${name} local config notes\n`,
      arpTable: [],
      cmdHistory: [],
    };
  }

  if (spec.subCategory === 'wireless') {
    node.wirelessConfig = {
      ssid: modelId === 'wrt300n' ? 'HomeOffice-WiFi' : 'Campus-WLAN',
      channel: 6,
      security: 'WPA2-PSK',
      passphrase: 'CiscoLab2026',
      lanIp: '192.168.0.1',
      dhcpEnabled: modelId === 'wrt300n',
    };
  }

  if (spec.hasServices) {
    node.services = {
      httpEnabled: true,
      httpTitle: `${name} — Cisco Packet Tracer Web Server`,
      httpBody: 'HTTP/1.1 200 OK — Welcome to your CCNA Workbench Enterprise Intranet Server.',
      dhcpEnabled: false,
      dhcpPoolName: 'serverPool',
      dhcpStartIp: '192.168.1.100',
      dhcpMask: '255.255.255.0',
      dhcpGateway: '192.168.1.1',
      dhcpDns: overrides?.ip ?? '192.168.1.10',
      dnsEnabled: true,
      dnsRecords: [{ domain: 'corp.local', ip: overrides?.ip ?? '192.168.1.10' }],
      syslogEnabled: true,
      syslogEntries: ['Syslog daemon initialized on UDP 514'],
    };
  }

  return node;
}

export function getUsedPorts(links: PtLink[], nodeId: string): Set<string> {
  const used = new Set<string>();
  for (const l of links) {
    if (l.fromNodeId === nodeId && l.cableType !== 'wireless') used.add(l.fromPort);
    if (l.toNodeId === nodeId && l.cableType !== 'wireless') used.add(l.toPort);
  }
  return used;
}

function isLikeDevicePair(a: PtDeviceCatalogItem, b: PtDeviceCatalogItem): boolean {
  const group = (d: PtDeviceCatalogItem) => {
    if (d.subCategory === 'switches' || d.subCategory === 'hubs' || d.subCategory === 'wireless') return 'l2-infra';
    return 'l3-host'; // Routers, PCs, Servers, Printers, ASA all share NIC MDI pinout
  };
  return group(a) === group(b);
}

export function resolveAutoConnection(
  nodeA: PtNode,
  nodeB: PtNode,
  links: PtLink[],
): { ok: true; portA: string; portB: string; cableType: Exclude<PtCableType, 'auto'> } | { ok: false; error: string } {
  const specA = getCatalogItem(nodeA.modelId);
  const specB = getCatalogItem(nodeB.modelId);
  const usedA = getUsedPorts(links, nodeA.id);
  const usedB = getUsedPorts(links, nodeB.id);
  const freeA = nodeA.ports.filter((p) => !usedA.has(p.name));
  const freeB = nodeB.ports.filter((p) => !usedB.has(p.name));

  // 1. Wireless if either is Wi-Fi-only or AP <-> wireless host
  const wifiA = freeA.find((p) => p.media === 'wireless');
  const wifiB = freeB.find((p) => p.media === 'wireless');
  if (wifiA && wifiB && (specA.subCategory === 'wireless' || specB.subCategory === 'wireless')) {
    return { ok: true, portA: wifiA.name, portB: wifiB.name, cableType: 'wireless' };
  }

  // 2. Ethernet copper
  const ethA = freeA.find((p) => p.media === 'ethernet');
  const ethB = freeB.find((p) => p.media === 'ethernet');
  if (ethA && ethB) {
    const cableType = isLikeDevicePair(specA, specB) ? 'crossover' : 'straight';
    return { ok: true, portA: ethA.name, portB: ethB.name, cableType };
  }

  // 3. Fiber
  const fibA = freeA.find((p) => p.media === 'fiber');
  const fibB = freeB.find((p) => p.media === 'fiber');
  if (fibA && fibB) {
    return { ok: true, portA: fibA.name, portB: fibB.name, cableType: 'fiber' };
  }

  // 4. Serial
  const serA = freeA.find((p) => p.media === 'serial');
  const serB = freeB.find((p) => p.media === 'serial');
  if (serA && serB) {
    return { ok: true, portA: serA.name, portB: serB.name, cableType: 'serial-dce' };
  }

  // 5. Coaxial / Phone
  const coaxA = freeA.find((p) => p.media === 'coax');
  const coaxB = freeB.find((p) => p.media === 'coax');
  if (coaxA && coaxB) return { ok: true, portA: coaxA.name, portB: coaxB.name, cableType: 'coaxial' };

  const phA = freeA.find((p) => p.media === 'phone');
  const phB = freeB.find((p) => p.media === 'phone');
  if (phA && phB) return { ok: true, portA: phA.name, portB: phB.name, cableType: 'phone' };

  // 6. Console fallback
  const rsA = freeA.find((p) => p.media === 'rs232');
  const conB = freeB.find((p) => p.media === 'console');
  if (rsA && conB) return { ok: true, portA: rsA.name, portB: conB.name, cableType: 'console' };
  const conA = freeA.find((p) => p.media === 'console');
  const rsB = freeB.find((p) => p.media === 'rs232');
  if (conA && rsB) return { ok: true, portA: conA.name, portB: rsB.name, cableType: 'console' };

  return { ok: false, error: `No compatible free ports between ${nodeA.name} and ${nodeB.name}.` };
}

export function isPortCompatibleWithCable(
  portMedia: PtPortSpec['media'],
  cableType: PtCableType,
): { ok: boolean; reason?: string } {
  if (cableType === 'auto') return { ok: true };
  if (cableType === 'straight' || cableType === 'crossover') {
    return portMedia === 'ethernet'
      ? { ok: true }
      : { ok: false, reason: 'Needs RJ-45 Ethernet' };
  }
  if (cableType === 'console') {
    return portMedia === 'console' || portMedia === 'rs232'
      ? { ok: true }
      : { ok: false, reason: 'Needs Console or RS-232' };
  }
  if (cableType === 'fiber') {
    return portMedia === 'fiber'
      ? { ok: true }
      : { ok: false, reason: 'Needs Optical Fiber SFP' };
  }
  if (cableType === 'serial-dce' || cableType === 'serial-dte') {
    return portMedia === 'serial'
      ? { ok: true }
      : { ok: false, reason: 'Needs Serial WAN' };
  }
  if (cableType === 'coaxial') {
    return portMedia === 'coax'
      ? { ok: true }
      : { ok: false, reason: 'Needs Coaxial F-port' };
  }
  if (cableType === 'phone') {
    return portMedia === 'phone'
      ? { ok: true }
      : { ok: false, reason: 'Needs RJ-11 Phone' };
  }
  if (cableType === 'wireless') {
    return portMedia === 'wireless'
      ? { ok: true }
      : { ok: false, reason: 'Needs Wireless NIC' };
  }
  return { ok: true };
}

export function validateManualConnection(
  nodeA: PtNode,
  portAName: string,
  nodeB: PtNode,
  portBName: string,
  cableType: Exclude<PtCableType, 'auto'>,
): { ok: true } | { ok: false; error: string } {
  const portA = nodeA.ports.find((p) => p.name === portAName);
  const portB = nodeB.ports.find((p) => p.name === portBName);
  if (!portA || !portB) return { ok: false, error: 'Selected port does not exist on device.' };

  if (cableType === 'console') {
    const valid =
      (portA.media === 'rs232' && portB.media === 'console') ||
      (portA.media === 'console' && portB.media === 'rs232');
    if (!valid) return { ok: false, error: 'Console cable must connect RS-232 to a Console port.' };
    return { ok: true };
  }
  if (cableType === 'straight' || cableType === 'crossover') {
    if (portA.media !== 'ethernet' || portB.media !== 'ethernet') {
      return { ok: false, error: 'Copper Ethernet cable requires Ethernet ports on both ends.' };
    }
    return { ok: true };
  }
  if (cableType === 'fiber') {
    if (portA.media !== 'fiber' || portB.media !== 'fiber') {
      return { ok: false, error: 'Fiber cable requires optical Fiber/SFP ports on both ends.' };
    }
    return { ok: true };
  }
  if (cableType === 'serial-dce' || cableType === 'serial-dte') {
    if (portA.media !== 'serial' || portB.media !== 'serial') {
      return { ok: false, error: 'Serial cable requires Serial WAN ports on both ends.' };
    }
    return { ok: true };
  }
  if (cableType === 'coaxial') {
    if (portA.media !== 'coax' || portB.media !== 'coax') return { ok: false, error: 'Coaxial requires Coax ports.' };
    return { ok: true };
  }
  if (cableType === 'phone') {
    if (portA.media !== 'phone' || portB.media !== 'phone') return { ok: false, error: 'Phone requires Phone ports.' };
    return { ok: true };
  }
  if (cableType === 'wireless') {
    if (portA.media !== 'wireless' || portB.media !== 'wireless') {
      return { ok: false, error: 'Wireless association requires Wi-Fi interfaces on both ends.' };
    }
    return { ok: true };
  }
  return { ok: true };
}

export type LinkEndpointStatus = 'up' | 'blocking' | 'down';

export function evaluateLinkStatus(
  link: PtLink,
  nodes: PtNode[],
): { fromStatus: LinkEndpointStatus; toStatus: LinkEndpointStatus; reason?: string } {
  const nodeA = nodes.find((n) => n.id === link.fromNodeId);
  const nodeB = nodes.find((n) => n.id === link.toNodeId);
  if (!nodeA || !nodeB) return { fromStatus: 'down', toStatus: 'down', reason: 'Missing device' };

  if (!nodeA.powerOn || !nodeB.powerOn) {
    return { fromStatus: 'down', toStatus: 'down', reason: 'Device powered off' };
  }

  if (link.cableType === 'console') {
    return { fromStatus: 'up', toStatus: 'up' };
  }

  // Cable pinout validation when neither side supports Auto-MDIX
  const specA = getCatalogItem(nodeA.modelId);
  const specB = getCatalogItem(nodeB.modelId);
  if ((link.cableType === 'straight' || link.cableType === 'crossover') && !specA.autoMdix && !specB.autoMdix) {
    const likePair = isLikeDevicePair(specA, specB);
    if (likePair && link.cableType === 'straight') {
      return { fromStatus: 'down', toStatus: 'down', reason: 'Wrong cable: like devices without Auto-MDIX require Copper Cross-Over' };
    }
    if (!likePair && link.cableType === 'crossover') {
      return { fromStatus: 'down', toStatus: 'down', reason: 'Wrong cable: unlike devices without Auto-MDIX require Copper Straight-Through' };
    }
  }

  const ifA = nodeA.cli?.config.interfaces[link.fromPort];
  const ifB = nodeB.cli?.config.interfaces[link.toPort];
  const aDown = Boolean(ifA?.shutdown);
  const bDown = Boolean(ifB?.shutdown);

  if (aDown || bDown) {
    return {
      fromStatus: 'down',
      toStatus: 'down',
      reason: aDown ? `${nodeA.name} ${link.fromPort} is administratively down (run no shutdown)` : `${nodeB.name} ${link.toPort} is administratively down`,
    };
  }

  return { fromStatus: 'up', toStatus: 'up' };
}

export function findConsoleTarget(pcNode: PtNode, state: PtTopologyState): PtNode | null {
  const link = state.links.find(
    (l) => l.cableType === 'console' && (l.fromNodeId === pcNode.id || l.toNodeId === pcNode.id),
  );
  if (!link) return null;
  const peerId = link.fromNodeId === pcNode.id ? link.toNodeId : link.fromNodeId;
  const peer = state.nodes.find((n) => n.id === peerId);
  if (!peer || !peer.powerOn || !peer.cli) return null;
  return peer;
}

export function findReachableCliTarget(
  hostNode: PtNode,
  targetIpOrName: string,
  state: PtTopologyState,
): { ok: true; target: PtNode } | { ok: false; error: string } {
  const query = targetIpOrName.trim().toLowerCase();
  if (!query) return { ok: false, error: 'Specify a target IPv4 address or device name.' };
  const target = state.nodes.find(
    (n) =>
      n.cli &&
      (n.name.toLowerCase() === query ||
        Object.values(n.cli.config.interfaces).some((iface) => iface.ip?.toLowerCase() === query && !iface.shutdown)),
  );
  if (!target) {
    return {
      ok: false,
      error: `No active Router, Switch, or ASA matched '${targetIpOrName}'. Verify the interface IP and "no shutdown".`,
    };
  }
  if (!target.powerOn) {
    return { ok: false, error: `${target.name} is powered OFF.` };
  }
  const path = findActivePath(hostNode.id, target.id, state);
  if (!path) {
    return { ok: false, error: `No active network link path from ${hostNode.name} to ${target.name}.` };
  }
  return { ok: true, target };
}

function getNodePrimaryIp(node: PtNode): { ip: string; mask: string; gateway: string; mac: string } {
  if (node.host) {
    return { ip: node.host.ip, mask: node.host.mask, gateway: node.host.gateway, mac: node.host.mac };
  }
  if (node.cli) {
    const activeIf = Object.values(node.cli.config.interfaces).find((i) => i.ip && i.mask && !i.shutdown);
    return {
      ip: activeIf?.ip ?? '',
      mask: activeIf?.mask ?? '255.255.255.0',
      gateway: '',
      mac: `00C0.${node.id.slice(-4).toUpperCase().padStart(4, '0')}.0001`,
    };
  }
  return { ip: '', mask: '', gateway: '', mac: '0000.0000.0000' };
}

function findNodeVlan(nodeId: string, state: PtTopologyState): number | null {
  for (const link of state.links) {
    if (link.cableType === 'console') continue;
    const isFrom = link.fromNodeId === nodeId;
    const isTo = link.toNodeId === nodeId;
    if (!isFrom && !isTo) continue;
    const peerId = isFrom ? link.toNodeId : link.fromNodeId;
    const peerPort = isFrom ? link.toPort : link.fromPort;
    const peer = state.nodes.find((n) => n.id === peerId);
    const peerIf = peer?.cli?.config.interfaces[peerPort];
    if (peer && getCatalogItem(peer.modelId).subCategory === 'switches' && peerIf) {
      return peerIf.accessVlan || 1;
    }
  }
  return null;
}

// Find shortest active L1/L2/L3 path between two nodes
function findActivePath(
  srcId: string,
  dstId: string,
  state: PtTopologyState,
): { path: PtNode[]; linksUsed: PtLink[] } | null {
  const queue: { id: string; path: string[]; linksUsed: PtLink[] }[] = [{ id: srcId, path: [srcId], linksUsed: [] }];
  const visited = new Set<string>([srcId]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.id === dstId) {
      const pathNodes = cur.path
        .map((id) => state.nodes.find((n) => n.id === id))
        .filter((n): n is PtNode => Boolean(n));
      return { path: pathNodes, linksUsed: cur.linksUsed };
    }
    for (const link of state.links) {
      if (link.cableType === 'console') continue;
      if (link.fromNodeId !== cur.id && link.toNodeId !== cur.id) continue;
      const status = evaluateLinkStatus(link, state.nodes);
      if (status.fromStatus === 'down' || status.toStatus === 'down') continue;

      const nextId = link.fromNodeId === cur.id ? link.toNodeId : link.fromNodeId;
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push({ id: nextId, path: [...cur.path, nextId], linksUsed: [...cur.linksUsed, link] });
      }
    }
  }
  return null;
}

function buildOsiLayers(
  proto: PtSimProtocol,
  srcIp: string,
  dstIp: string,
  srcMac: string,
  dstMac: string,
  l4Info: string,
  vlanTag?: number,
): PtOsiLayerDetail[] {
  const layers: PtOsiLayerDetail[] = [
    { layer: 1, name: 'Physical', summary: 'Transmits encoded bits over active physical link' },
    {
      layer: 2,
      name: 'Data Link',
      summary: `Ethernet II Src ${srcMac} -> Dst ${dstMac}${vlanTag ? ` (802.1Q VLAN ${vlanTag})` : ''}`,
    },
  ];
  if (proto === 'ARP') {
    layers.push({ layer: 3, name: 'Network (ARP)', summary: `ARP resolution for ${dstIp}` });
    return layers;
  }
  layers.push({ layer: 3, name: 'Network', summary: `IPv4 Src ${srcIp || '0.0.0.0'} -> Dst ${dstIp || '255.255.255.255'}` });
  layers.push({ layer: 4, name: 'Transport', summary: l4Info });
  if (proto === 'HTTP' || proto === 'DNS' || proto === 'DHCP') {
    layers.push({ layer: 7, name: 'Application', summary: `${proto} payload processing` });
  }
  return layers;
}

export function simulatePduTrace(
  state: PtTopologyState,
  srcNodeId: string,
  dstNodeId: string,
  protocol: 'ICMP' | 'HTTP' | 'DHCP' = 'ICMP',
): { success: boolean; summary: string; events: PtSimEvent[] } {
  const srcNode = state.nodes.find((n) => n.id === srcNodeId);
  const dstNode = state.nodes.find((n) => n.id === dstNodeId);
  if (!srcNode || !dstNode) {
    return { success: false, summary: 'Source or destination device missing.', events: [] };
  }

  const srcInfo = getNodePrimaryIp(srcNode);
  const dstInfo = getNodePrimaryIp(dstNode);
  const events: PtSimEvent[] = [];
  let t = 0;

  if (!srcNode.powerOn || !dstNode.powerOn) {
    return { success: false, summary: 'Cannot send PDU: source or destination is powered off.', events: [] };
  }

  // Handle DHCP DORA trace
  if (protocol === 'DHCP') {
    const foundPath = findActivePath(srcNodeId, dstNodeId, state);
    if (!foundPath) {
      return { success: false, summary: `No active path from ${srcNode.name} to DHCP server ${dstNode.name}.`, events: [] };
    }
    const doraStages: { label: string; fromSrc: boolean; dstMac: string; srcIp: string; dstIp: string }[] = [
      { label: 'DHCP Discover (Broadcast)', fromSrc: true, dstMac: 'FF:FF:FF:FF:FF:FF', srcIp: '0.0.0.0', dstIp: '255.255.255.255' },
      { label: 'DHCP Offer', fromSrc: false, dstMac: srcInfo.mac, srcIp: dstInfo.ip || '192.168.1.1', dstIp: '255.255.255.255' },
      { label: 'DHCP Request (Broadcast)', fromSrc: true, dstMac: 'FF:FF:FF:FF:FF:FF', srcIp: '0.0.0.0', dstIp: '255.255.255.255' },
      { label: 'DHCP Acknowledge (Lease Bound)', fromSrc: false, dstMac: srcInfo.mac, srcIp: dstInfo.ip || '192.168.1.1', dstIp: srcInfo.ip || '192.168.1.100' },
    ];
    for (const stage of doraStages) {
      const hopList = stage.fromSrc ? foundPath.path : [...foundPath.path].reverse();
      for (let i = 0; i < hopList.length; i++) {
        const cur = hopList[i];
        const prev = i > 0 ? hopList[i - 1] : null;
        const next = i < hopList.length - 1 ? hopList[i + 1] : null;
        const layers = buildOsiLayers('DHCP', stage.srcIp, stage.dstIp, srcInfo.mac, stage.dstMac, 'UDP Src 68 -> Dst 67');
        events.push({
          id: `ev-${events.length + 1}`,
          timeSec: Number(t.toFixed(3)),
          protocol: 'DHCP',
          color: '#7E22CE',
          lastNodeId: prev?.id ?? null,
          atNodeId: cur.id,
          nextNodeId: next?.id ?? null,
          status: !next ? 'delivered' : 'in-transit',
          info: `${stage.label} at ${cur.name}`,
          inLayers: prev ? layers : [],
          outLayers: next ? layers : layers,
          pduDetails: {
            srcMac: srcInfo.mac,
            dstMac: stage.dstMac,
            srcIp: stage.srcIp,
            dstIp: stage.dstIp,
            ttl: 128 - i,
            l4Info: 'UDP 68 / 67 (BOOTP/DHCP)',
          },
        });
        t += 0.002;
      }
    }
    return { success: true, summary: `DHCP DORA succeeded between ${srcNode.name} and ${dstNode.name}.`, events };
  }

  // Validate IPs for ICMP / HTTP
  if (!isValidIpv4(srcInfo.ip) || !isValidIpv4(dstInfo.ip)) {
    return {
      success: false,
      summary: `IP not configured: ${!isValidIpv4(srcInfo.ip) ? srcNode.name : dstNode.name} needs an IPv4 address first.`,
      events: [],
    };
  }

  const foundPath = findActivePath(srcNodeId, dstNodeId, state);
  if (!foundPath) {
    return {
      success: false,
      summary: `No active physical/link path between ${srcNode.name} and ${dstNode.name}. Check cables and run "no shutdown" on router interfaces.`,
      events: [],
    };
  }

  const { path } = foundPath;
  const hasRouterInPath = path.some((n) => {
    const s = getCatalogItem(n.modelId);
    return s.subCategory === 'routers' || s.osiLayer === 3;
  });

  // Check VLAN mismatch across pure L2 path
  const srcVlan = findNodeVlan(srcNode.id, state);
  const dstVlan = findNodeVlan(dstNode.id, state);
  if (srcVlan && dstVlan && srcVlan !== dstVlan && !hasRouterInPath) {
    const swNode = path.find((n) => getCatalogItem(n.modelId).subCategory === 'switches') ?? srcNode;
    const layers = buildOsiLayers(protocol, srcInfo.ip, dstInfo.ip, srcInfo.mac, dstInfo.mac, 'ICMP Type 8 Echo Request', srcVlan);
    events.push({
      id: 'ev-1',
      timeSec: 0,
      protocol,
      color: '#30D158',
      lastNodeId: null,
      atNodeId: srcNode.id,
      nextNodeId: swNode.id,
      status: 'in-transit',
      info: `${srcNode.name} sends ${protocol} on VLAN ${srcVlan}`,
      inLayers: [],
      outLayers: layers,
      pduDetails: { srcMac: srcInfo.mac, dstMac: dstInfo.mac, vlanTag: srcVlan, srcIp: srcInfo.ip, dstIp: dstInfo.ip, ttl: 128, l4Info: 'ICMP Echo Request' },
    });
    events.push({
      id: 'ev-2',
      timeSec: 0.002,
      protocol,
      color: '#FF453A',
      lastNodeId: srcNode.id,
      atNodeId: swNode.id,
      nextNodeId: null,
      status: 'dropped',
      info: `DROPPED at ${swNode.name}: VLAN ${srcVlan} cannot reach VLAN ${dstVlan} without Layer 3 routing`,
      inLayers: layers,
      outLayers: [],
      pduDetails: { srcMac: srcInfo.mac, dstMac: dstInfo.mac, vlanTag: srcVlan, srcIp: srcInfo.ip, dstIp: dstInfo.ip, ttl: 128, l4Info: 'Dropped (VLAN Isolation)' },
    });
    return {
      success: false,
      summary: `Dropped at ${swNode.name}: ${srcNode.name} (VLAN ${srcVlan}) and ${dstNode.name} (VLAN ${dstVlan}) are in separate broadcast domains.`,
      events,
    };
  }

  // Check subnet & gateway reachability when on different subnets
  const sameNet = sameSubnet(srcInfo.ip, srcInfo.mask, dstInfo.ip, dstInfo.mask);
  if (!sameNet) {
    if (!hasRouterInPath) {
      return {
        success: false,
        summary: `Dropped: ${srcNode.name} (${srcInfo.ip}) and ${dstNode.name} (${dstInfo.ip}) are on different subnets with no Layer 3 router in path.`,
        events: [],
      };
    }
    if (srcNode.host && !isValidIpv4(srcInfo.gateway)) {
      return {
        success: false,
        summary: `Dropped at ${srcNode.name}: Destination ${dstInfo.ip} is on a remote subnet, but no Default Gateway is set on ${srcNode.name}.`,
        events: [],
      };
    }
  }

  // Check Extended ACL block on routers in path
  for (const hop of path) {
    if (!hop.cli) continue;
    const denyIcmp = Object.values(hop.cli.config.acls).some((rules) =>
      rules.some((r) => r.action === 'deny' && (r.protocol === protocol.toLowerCase() || (protocol === 'HTTP' && r.port === '80'))),
    );
    const hasAclApplied = Object.values(hop.cli.config.interfaces).some((i) => i.aclIn || i.aclOut);
    if (denyIcmp && hasAclApplied) {
      const layers = buildOsiLayers(protocol, srcInfo.ip, dstInfo.ip, srcInfo.mac, dstInfo.mac, `${protocol} Request`);
      events.push({
        id: 'ev-acl-1',
        timeSec: 0,
        protocol,
        color: '#0C6E52',
        lastNodeId: null,
        atNodeId: srcNode.id,
        nextNodeId: hop.id,
        status: 'in-transit',
        info: `${srcNode.name} initiates ${protocol} to ${dstInfo.ip}`,
        inLayers: [],
        outLayers: layers,
        pduDetails: { srcMac: srcInfo.mac, dstMac: dstInfo.mac, srcIp: srcInfo.ip, dstIp: dstInfo.ip, ttl: 128, l4Info: protocol },
      });
      events.push({
        id: 'ev-acl-2',
        timeSec: 0.003,
        protocol,
        color: '#FF453A',
        lastNodeId: srcNode.id,
        atNodeId: hop.id,
        nextNodeId: null,
        status: 'dropped',
        info: `DROPPED at ${hop.name}: Matched Extended ACL deny rule`,
        inLayers: layers,
        outLayers: [],
        pduDetails: { srcMac: srcInfo.mac, dstMac: dstInfo.mac, srcIp: srcInfo.ip, dstIp: dstInfo.ip, ttl: 127, l4Info: 'ACL Deny' },
      });
      return { success: false, summary: `Blocked by Extended ACL on ${hop.name}.`, events };
    }
  }

  // Step 1: ARP Resolution on first hop
  const arpLayers = buildOsiLayers('ARP', srcInfo.ip, dstInfo.ip, srcInfo.mac, 'FF:FF:FF:FF:FF:FF', 'ARP Who-Has');
  events.push({
    id: `ev-${events.length + 1}`,
    timeSec: Number(t.toFixed(3)),
    protocol: 'ARP',
    color: '#FFB340',
    lastNodeId: null,
    atNodeId: srcNode.id,
    nextNodeId: path[1]?.id ?? null,
    status: 'in-transit',
    info: `${srcNode.name} broadcasts ARP Request for ${sameNet ? dstInfo.ip : srcInfo.gateway}`,
    inLayers: [],
    outLayers: arpLayers,
    pduDetails: { srcMac: srcInfo.mac, dstMac: 'FF:FF:FF:FF:FF:FF', srcIp: srcInfo.ip, dstIp: sameNet ? dstInfo.ip : srcInfo.gateway, ttl: 1, l4Info: 'ARP Opcode 1 (Request)' },
  });
  t += 0.002;

  if (path.length > 1) {
    const arpTarget = path[1];
    events.push({
      id: `ev-${events.length + 1}`,
      timeSec: Number(t.toFixed(3)),
      protocol: 'ARP',
      color: '#FFB340',
      lastNodeId: srcNode.id,
      atNodeId: arpTarget.id,
      nextNodeId: srcNode.id,
      status: 'delivered',
      info: `${arpTarget.name} resolves ARP and caches ${srcNode.name} MAC (${srcInfo.mac})`,
      inLayers: arpLayers,
      outLayers: buildOsiLayers('ARP', dstInfo.ip, srcInfo.ip, dstInfo.mac, srcInfo.mac, 'ARP Reply'),
      pduDetails: { srcMac: dstInfo.mac, dstMac: srcInfo.mac, srcIp: dstInfo.ip, dstIp: srcInfo.ip, ttl: 1, l4Info: 'ARP Opcode 2 (Reply)' },
    });
    t += 0.002;
  }

  // Step 2: Forward Request hop-by-hop
  const l4Req = protocol === 'HTTP' ? 'TCP Ephemeral -> Port 80 (HTTP GET /)' : 'ICMP Type 8 (Echo Request)';
  const l4Rep = protocol === 'HTTP' ? 'TCP Port 80 -> Ephemeral (HTTP 200 OK)' : 'ICMP Type 0 (Echo Reply)';
  const protoColor = protocol === 'HTTP' ? '#0C6E52' : '#16A34A';

  for (let i = 0; i < path.length; i++) {
    const cur = path[i];
    const prev = i > 0 ? path[i - 1] : null;
    const next = i < path.length - 1 ? path[i + 1] : null;
    const ttl = Math.max(1, 128 - i);
    const layers = buildOsiLayers(protocol, srcInfo.ip, dstInfo.ip, srcInfo.mac, dstInfo.mac, l4Req, srcVlan ?? undefined);
    events.push({
      id: `ev-${events.length + 1}`,
      timeSec: Number(t.toFixed(3)),
      protocol,
      color: protoColor,
      lastNodeId: prev?.id ?? null,
      atNodeId: cur.id,
      nextNodeId: next?.id ?? null,
      status: !next ? 'delivered' : 'in-transit',
      info: !next
        ? `${cur.name} receives ${protocol} Request from ${srcInfo.ip}`
        : `${cur.name} forwards ${protocol} Request toward ${next.name}`,
      inLayers: prev ? layers : [],
      outLayers: next ? layers : [],
      pduDetails: { srcMac: srcInfo.mac, dstMac: dstInfo.mac, vlanTag: srcVlan ?? undefined, srcIp: srcInfo.ip, dstIp: dstInfo.ip, ttl, l4Info: l4Req },
    });
    t += 0.002;
  }

  // Step 3: Return Reply hop-by-hop
  const rev = [...path].reverse();
  for (let i = 0; i < rev.length; i++) {
    const cur = rev[i];
    const prev = i > 0 ? rev[i - 1] : null;
    const next = i < rev.length - 1 ? rev[i + 1] : null;
    const ttl = Math.max(1, 128 - i);
    const layers = buildOsiLayers(protocol, dstInfo.ip, srcInfo.ip, dstInfo.mac, srcInfo.mac, l4Rep, dstVlan ?? undefined);
    events.push({
      id: `ev-${events.length + 1}`,
      timeSec: Number(t.toFixed(3)),
      protocol,
      color: protoColor,
      lastNodeId: prev?.id ?? null,
      atNodeId: cur.id,
      nextNodeId: next?.id ?? null,
      status: !next ? 'delivered' : 'in-transit',
      info: !next
        ? `${cur.name} receives ${protocol} Reply — Successful!`
        : `${cur.name} forwards ${protocol} Reply toward ${next.name}`,
      inLayers: prev ? layers : [],
      outLayers: next ? layers : [],
      pduDetails: { srcMac: dstInfo.mac, dstMac: srcInfo.mac, vlanTag: dstVlan ?? undefined, srcIp: dstInfo.ip, dstIp: srcInfo.ip, ttl, l4Info: l4Rep },
    });
    t += 0.002;
  }

  return {
    success: true,
    summary: `Successful: ${srcNode.name} (${srcInfo.ip}) ↔ ${dstNode.name} (${dstInfo.ip}) in ${path.length - 1} hop(s).`,
    events,
  };
}

export function requestDhcpLease(
  hostNode: PtNode,
  state: PtTopologyState,
): { ok: boolean; ip?: string; mask?: string; gateway?: string; dns?: string; serverName?: string; events: PtSimEvent[]; message: string } {
  // Search reachable servers or routers with DHCP configured
  for (const candidate of state.nodes) {
    if (candidate.id === hostNode.id || !candidate.powerOn) continue;
    const path = findActivePath(hostNode.id, candidate.id, state);
    if (!path) continue;

    if (candidate.services?.dhcpEnabled) {
      const usedIps = new Set(state.nodes.map((n) => n.host?.ip).filter(Boolean));
      const baseParts = candidate.services.dhcpStartIp.split('.').map(Number);
      let leasedIp = candidate.services.dhcpStartIp;
      for (let last = baseParts[3] || 100; last < 250; last++) {
        const tryIp = `${baseParts[0]}.${baseParts[1]}.${baseParts[2]}.${last}`;
        if (!usedIps.has(tryIp)) {
          leasedIp = tryIp;
          break;
        }
      }
      const trace = simulatePduTrace(state, hostNode.id, candidate.id, 'DHCP');
      return {
        ok: true,
        ip: leasedIp,
        mask: candidate.services.dhcpMask,
        gateway: candidate.services.dhcpGateway,
        dns: candidate.services.dhcpDns,
        serverName: candidate.name,
        events: trace.events,
        message: `DHCP request successful from ${candidate.name}: leased ${leasedIp}`,
      };
    }

    if (candidate.cli && Object.keys(candidate.cli.config.dhcpPools).length > 0) {
      const pool = Object.values(candidate.cli.config.dhcpPools)[0];
      const net = pool.network ?? '192.168.10.0';
      const prefix3 = net.split('.').slice(0, 3).join('.');
      const usedIps = new Set(state.nodes.map((n) => n.host?.ip).filter(Boolean));
      let leasedIp = `${prefix3}.20`;
      for (let last = 20; last < 250; last++) {
        const tryIp = `${prefix3}.${last}`;
        if (!usedIps.has(tryIp)) {
          leasedIp = tryIp;
          break;
        }
      }
      const trace = simulatePduTrace(state, hostNode.id, candidate.id, 'DHCP');
      return {
        ok: true,
        ip: leasedIp,
        mask: pool.mask ?? '255.255.255.0',
        gateway: pool.defaultRouter ?? `${prefix3}.1`,
        dns: pool.dnsServer ?? '8.8.8.8',
        serverName: candidate.name,
        events: trace.events,
        message: `DHCP request successful from router ${candidate.name} (pool ${pool.name}): leased ${leasedIp}`,
      };
    }
  }

  return {
    ok: false,
    events: [],
    message: 'DHCP Failed. APIPA 169.254.x.x is being used. Configure a DHCP Server or Router DHCP pool first.',
  };
}

export function executeHostCommand(
  hostNode: PtNode,
  rawCmd: string,
  state: PtTopologyState,
): {
  output: string;
  traceEvents?: PtSimEvent[];
  updatedHost?: Partial<NonNullable<PtNode['host']>>;
  clearScreen?: boolean;
  sshTargetId?: string;
} {
  const cmd = rawCmd.trim();
  const args = cmd.split(/\s+/);
  const root = args[0]?.toLowerCase() ?? '';
  const h = hostNode.host;
  if (!h) return { output: 'No host OS installed.' };

  if (root === 'cls' || root === 'clear') {
    return { output: '', clearScreen: true };
  }

  if (root === 'hostname') {
    return { output: hostNode.name };
  }

  if (root === 'help' || root === '?') {
    return {
      output:
        'Available commands:\n  ipconfig             Show IPv4 configuration\n  ipconfig /all        Show full adapter and MAC details\n  ipconfig /renew      Request DHCP lease\n  ipconfig /release    Release current DHCP lease\n  ping <ip|domain>     Send ICMP Echo requests\n  tracert <ip|domain>  Trace Layer 3/2 path hops\n  arp -a               Show ARP cache table\n  nslookup <domain>    Query DNS server\n  ssh <ip|device>      Open remote Cisco IOS CLI session\n  telnet <ip|device>   Open remote Telnet IOS session\n  hostname             Display host name\n  cls                  Clear terminal output',
    };
  }

  if (root === 'ipconfig') {
    const sub = args[1]?.toLowerCase();
    if (sub === '/release') {
      return {
        output: `IP configuration released on ${hostNode.name}. Address reset to 0.0.0.0.`,
        updatedHost: { ip: '', gateway: '', dns: '' },
      };
    }
    if (sub === '/renew') {
      const lease = requestDhcpLease(hostNode, state);
      if (lease.ok && lease.ip) {
        return {
          output: `FastEthernet0 Connection:\n   IPv4 Address. . . . : ${lease.ip}\n   Subnet Mask . . . . : ${lease.mask}\n   Default Gateway . . : ${lease.gateway}\n   DNS Server. . . . . : ${lease.dns}\n(${lease.message})`,
          traceEvents: lease.events,
          updatedHost: {
            ipMode: 'dhcp',
            ip: lease.ip,
            mask: lease.mask ?? '255.255.255.0',
            gateway: lease.gateway ?? '',
            dns: lease.dns ?? '',
          },
        };
      }
      return { output: lease.message };
    }
    if (sub === '/all') {
      return {
        output: `Host Name . . . . . . : ${hostNode.name}\nEthernet adapter FastEthernet0:\n   Physical Address. . : ${h.mac}\n   DHCP Enabled. . . . : ${h.ipMode === 'dhcp' ? 'Yes' : 'No'}\n   IPv4 Address. . . . : ${h.ip || '0.0.0.0'}\n   Subnet Mask . . . . : ${h.mask || '0.0.0.0'}\n   Default Gateway . . : ${h.gateway || '0.0.0.0'}\n   DNS Servers . . . . : ${h.dns || '0.0.0.0'}`,
      };
    }
    return {
      output: `FastEthernet0 Connection (${hostNode.name}):\n   Physical Address. . : ${h.mac}\n   DHCP Enabled. . . . : ${h.ipMode === 'dhcp' ? 'Yes' : 'No'}\n   IPv4 Address. . . . : ${h.ip || '0.0.0.0'}\n   Subnet Mask . . . . : ${h.mask || '0.0.0.0'}\n   Default Gateway . . : ${h.gateway || '0.0.0.0'}\n   DNS Server. . . . . : ${h.dns || '0.0.0.0'}`,
    };
  }

  if (root === 'ssh' || root === 'telnet') {
    const targetArg = args[1] === '-l' ? args[3] : args[1];
    if (!targetArg) {
      return { output: `Usage: ${root} [-l username] <target-ip-or-device>` };
    }
    const found = findReachableCliTarget(hostNode, targetArg, state);
    if (!found.ok) {
      return { output: `% Connection refused: ${found.error}` };
    }
    return {
      output: `Connected to ${found.target.name} over ${root.toUpperCase()}... opening remote Cisco IOS console.`,
      sshTargetId: found.target.id,
    };
  }

  if (root === 'arp' && args[1] === '-a') {
    if (h.arpTable.length === 0) return { output: 'No ARP Entries Found.' };
    const rows = h.arpTable.map((e) => `  ${e.ip.padEnd(18)} ${e.mac.padEnd(18)} ${e.type}`);
    return { output: `Internet Address   Physical Address   Type\n${rows.join('\n')}` };
  }

  if (root === 'nslookup' && args[1]) {
    const query = args[1].toLowerCase();
    for (const n of state.nodes) {
      if (n.services?.dnsEnabled) {
        const rec = n.services.dnsRecords.find((r) => r.domain.toLowerCase() === query);
        if (rec) {
          return { output: `Server: ${n.name} (${n.host?.ip || 'DNS'})\nName:   ${rec.domain}\nAddress: ${rec.ip}` };
        }
      }
    }
    return { output: `*** DNS request timed out or record '${args[1]}' not found.` };
  }

  if (root === 'ping' && args[1]) {
    let targetIp = args[1];
    if (!isValidIpv4(targetIp)) {
      for (const n of state.nodes) {
        const rec = n.services?.dnsEnabled
          ? n.services.dnsRecords.find((r) => r.domain.toLowerCase() === targetIp.toLowerCase())
          : null;
        if (rec) {
          targetIp = rec.ip;
          break;
        }
      }
    }
    const targetNode = state.nodes.find(
      (n) =>
        n.host?.ip === targetIp ||
        (n.cli && Object.values(n.cli.config.interfaces).some((i) => i.ip === targetIp && !i.shutdown)),
    );
    if (!targetNode) {
      return { output: `Pinging ${targetIp} with 32 bytes of data:\nRequest timed out.\nRequest timed out.\nPackets: Sent = 2, Received = 0, Lost = 2 (100% loss)` };
    }
    const trace = simulatePduTrace(state, hostNode.id, targetNode.id, 'ICMP');
    if (trace.success) {
      const peerMac = getNodePrimaryIp(targetNode).mac;
      const nextArp = h.arpTable.some((a) => a.ip === targetIp)
        ? h.arpTable
        : [...h.arpTable, { ip: targetIp, mac: peerMac, type: 'dynamic' as const }];
      return {
        output: `Pinging ${targetIp} with 32 bytes of data:\nReply from ${targetIp}: bytes=32 time=2ms TTL=128\nReply from ${targetIp}: bytes=32 time=1ms TTL=128\nReply from ${targetIp}: bytes=32 time=2ms TTL=128\nReply from ${targetIp}: bytes=32 time=1ms TTL=128\n\nPing statistics for ${targetIp}:\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss)`,
        traceEvents: trace.events,
        updatedHost: { arpTable: nextArp },
      };
    }
    return {
      output: `Pinging ${targetIp} with 32 bytes of data:\n${trace.summary}\nPackets: Sent = 4, Received = 0, Lost = 4 (100% loss)`,
      traceEvents: trace.events,
    };
  }

  if (root === 'tracert' && args[1]) {
    let targetIp = args[1];
    if (!isValidIpv4(targetIp)) {
      for (const n of state.nodes) {
        const rec = n.services?.dnsEnabled
          ? n.services.dnsRecords.find((r) => r.domain.toLowerCase() === targetIp.toLowerCase())
          : null;
        if (rec) {
          targetIp = rec.ip;
          break;
        }
      }
    }
    const targetNode = state.nodes.find(
      (n) =>
        n.host?.ip === targetIp ||
        (n.cli && Object.values(n.cli.config.interfaces).some((i) => i.ip === targetIp && !i.shutdown)),
    );
    if (!targetNode) return { output: `Unable to resolve target system ${targetIp}.` };
    const found = findActivePath(hostNode.id, targetNode.id, state);
    if (!found) return { output: `Tracing route to ${targetIp}:\n  1   *   *   *   Request timed out.` };
    const lines = found.path.slice(1).map((hop, idx) => {
      const ip = getNodePrimaryIp(hop).ip || hop.name;
      return `  ${idx + 1}    2 ms    1 ms    2 ms  ${ip} [${hop.name}]`;
    });
    return { output: `Tracing route to ${targetIp} over a maximum of 30 hops:\n${lines.join('\n')}\nTrace complete.` };
  }

  return { output: `'${args[0]}' is not recognized. Type 'help' for valid Packet Tracer commands.` };
}

export function runIosOnPtNode(node: PtNode, command: string, allNodes: PtNode[]): { node: PtNode; output: string; isError: boolean } {
  if (!node.cli) return { node, output: '% Device does not support Cisco IOS CLI.', isError: true };
  const cliMap: Record<string, NonNullable<PtNode['cli']>> = {};
  for (const n of allNodes) {
    if (n.cli) cliMap[n.id] = n.cli;
  }
  const res = executeIosCommand(node.cli, command, cliMap);
  return {
    node: { ...node, name: res.updated.config.hostname, cli: res.updated },
    output: res.output,
    isError: res.isError,
  };
}
