import type { DeviceCliState, DomainId } from '../types';

export type PtMainCategory = 'network' | 'end' | 'connections';

export type PtSubCategory =
  | 'routers'
  | 'switches'
  | 'hubs'
  | 'wireless'
  | 'security'
  | 'wan'
  | 'end-devices'
  | 'cables';

export type PtPortMedia = 'ethernet' | 'fiber' | 'serial' | 'console' | 'rs232' | 'coax' | 'phone' | 'wireless';

export type PtCableType =
  | 'auto'
  | 'console'
  | 'straight'
  | 'crossover'
  | 'fiber'
  | 'phone'
  | 'coaxial'
  | 'serial-dce'
  | 'serial-dte'
  | 'wireless';

export type PtDeviceModelId =
  | 'isr-4331'
  | 'isr-4321'
  | 'cisco-2911'
  | 'cisco-1941'
  | 'cisco-2811'
  | 'pt-router'
  | 'cat-2960'
  | 'cat-3560'
  | 'cat-3650'
  | 'cat-2950'
  | 'pt-switch'
  | 'pt-bridge'
  | 'pt-hub'
  | 'pt-repeater'
  | 'wlc-3504'
  | 'lap-pt'
  | 'ap-pt'
  | 'wrt300n'
  | 'asa-5506'
  | 'asa-5505'
  | 'cloud-pt'
  | 'dsl-modem'
  | 'cable-modem'
  | 'pc-pt'
  | 'laptop-pt'
  | 'server-pt'
  | 'printer-pt'
  | 'ip-phone'
  | 'tablet-pt'
  | 'smartphone-pt'
  | 'tv-pt';

export interface PtPortSpec {
  name: string;
  shortName: string;
  media: PtPortMedia;
  speedMbps: number;
}

export interface PtModuleOption {
  id: string;
  name: string;
  description: string;
  addsPorts: PtPortSpec[];
}

export interface PtDeviceCatalogItem {
  modelId: PtDeviceModelId;
  displayName: string;
  shortLabel: string;
  mainCategory: 'network' | 'end';
  subCategory: Exclude<PtSubCategory, 'cables'>;
  osiLayer: 1 | 2 | 3 | 7;
  autoMdix: boolean;
  hasCli: boolean;
  hasDesktop: boolean;
  hasServices: boolean;
  defaultPrefix: string;
  description: string;
  ports: PtPortSpec[];
  moduleSlots: string[];
  availableModules: PtModuleOption[];
}

export interface PtCableCatalogItem {
  id: PtCableType;
  name: string;
  shortName: string;
  color: string;
  dashed?: boolean;
  description: string;
}

export interface PtHostConfig {
  ipMode: 'static' | 'dhcp';
  ip: string;
  mask: string;
  gateway: string;
  dns: string;
  mac: string;
  ssid?: string;
  notes?: string;
  arpTable: { ip: string; mac: string; type: 'dynamic' | 'static' }[];
  cmdHistory: { command: string; output: string }[];
}

export interface PtWirelessConfig {
  ssid: string;
  channel: number;
  security: 'WPA2-PSK' | 'Open';
  passphrase: string;
  lanIp: string;
  dhcpEnabled: boolean;
}

export interface PtServerServices {
  httpEnabled: boolean;
  httpTitle: string;
  httpBody: string;
  dhcpEnabled: boolean;
  dhcpPoolName: string;
  dhcpStartIp: string;
  dhcpMask: string;
  dhcpGateway: string;
  dhcpDns: string;
  dnsEnabled: boolean;
  dnsRecords: { domain: string; ip: string }[];
  syslogEnabled: boolean;
  syslogEntries: string[];
}

export interface PtNode {
  id: string;
  modelId: PtDeviceModelId;
  name: string;
  x: number; // percentage 6..94
  y: number; // percentage 10..88
  powerOn: boolean;
  installedModules: Record<string, string | null>;
  ports: PtPortSpec[];
  cli?: DeviceCliState;
  host?: PtHostConfig;
  services?: PtServerServices;
  wirelessConfig?: PtWirelessConfig;
}

export interface PtLink {
  id: string;
  fromNodeId: string;
  fromPort: string;
  toNodeId: string;
  toPort: string;
  cableType: Exclude<PtCableType, 'auto'>;
  clockRate?: number;
}

export type PtSimProtocol =
  | 'ICMP'
  | 'ARP'
  | 'DHCP'
  | 'DNS'
  | 'HTTP'
  | 'STP'
  | 'OSPF'
  | 'TCP'
  | 'UDP';

export interface PtOsiLayerDetail {
  layer: number;
  name: string;
  summary: string;
}

export interface PtSimEvent {
  id: string;
  timeSec: number;
  protocol: PtSimProtocol;
  color: string;
  lastNodeId: string | null;
  atNodeId: string;
  nextNodeId: string | null;
  status: 'in-transit' | 'delivered' | 'dropped';
  info: string;
  inLayers: PtOsiLayerDetail[];
  outLayers: PtOsiLayerDetail[];
  pduDetails: {
    srcMac: string;
    dstMac: string;
    vlanTag?: number;
    srcIp: string;
    dstIp: string;
    ttl: number;
    l4Info: string;
  };
}

export interface PtSubnetZone {
  id: string;
  label: string;
  sublabel?: string;
  x: number; // left % 0..100
  y: number; // top % 0..100
  width: number; // width % 0..100
  height: number; // height % 0..100
  tone: 'sage' | 'sand' | 'amber' | 'slate';
}

export interface PtTopologyState {
  nodes: PtNode[];
  links: PtLink[];
  zones?: PtSubnetZone[];
}

export interface PtGuidedObjective {
  id: string;
  title: string;
  why?: string;
  instruction: string;
  hint: string;
  focusNodeId?: string;
  focusTool?: 'select' | 'pdu' | 'simulation' | 'cable' | 'tray';
  xp: number;
  check: (state: PtTopologyState, events: PtSimEvent[]) => boolean;
}

export interface PtGuidedLab {
  id: string;
  lessonId?: string;
  domainId: DomainId;
  title: string;
  difficulty: 'Foundation' | 'Associate' | 'Exam-Ready';
  summary: string;
  plainGoal?: string;
  mode: 'build-from-scratch' | 'configure-and-trace';
  recommendedDevices?: PtDeviceModelId[];
  initialTopology: () => PtTopologyState;
  objectives: PtGuidedObjective[];
  autoBuild: () => { topology: PtTopologyState; sampleTrace?: { srcId: string; dstId: string; protocol: 'ICMP' | 'HTTP' | 'DHCP' } };
}
