export type WorkspaceView = 'overview' | 'curriculum' | 'lab' | 'visualizers' | 'exam';

export type VisualizerTab = 'osi' | 'dora' | 'lpm' | 'acl' | 'stp' | 'subnet';

export type DomainId =
  | 'foundations'
  | 'fundamentals'
  | 'access'
  | 'connectivity'
  | 'services'
  | 'security'
  | 'automation';

export interface LessonCheckpoint {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonStoryCard {
  tag: string;
  title: string;
  body: string;
  analogy?: string;
  takeaway?: string;
}

export interface DecodedCliLine {
  command: string;
  plain: string;
}

export interface LessonBlock {
  id: string;
  heading: string;
  eli5: string;
  summary: string;
  keyPoints: string[];
  storyCards?: LessonStoryCard[];
  decodedCli?: DecodedCliLine[];
  showVisualSubnetLab?: boolean;
  cliSnippet?: {
    title: string;
    lines: string[];
  };
  examTrap?: string;
  isV11New?: boolean;
  checkpoint?: LessonCheckpoint;
  ptLabId?: string;
  ptLabAction?: string;
}

export interface ConceptCard {
  id: string;
  title: string;
  highlight: string;
  summary: string;
  formula?: string;
  examTip: string;
  isV11New?: boolean;
}

export interface Flashcard {
  id: string;
  domainId: DomainId;
  front: string;
  back: string;
  tag: string;
}

export interface CurriculumModule {
  id: DomainId;
  code: string;
  title: string;
  shortTitle: string;
  examWeight: number;
  summary: string;
  v11Highlights: string[];
  lessons: LessonBlock[];
  concepts: ConceptCard[];
  flashcards: Flashcard[];
}

// ── Multi-Device Cisco IOS CLI Engine ──

export type CliMode =
  | 'user_exec'
  | 'privileged_exec'
  | 'global_config'
  | 'if_config'
  | 'subif_config'
  | 'line_config'
  | 'router_ospf'
  | 'vlan_config'
  | 'dhcp_pool'
  | 'acl_config';

export type DeviceRole = 'router' | 'switch' | 'firewall' | 'pc' | 'server';

export interface InterfaceState {
  name: string;
  ip: string | null;
  mask: string | null;
  ipv6: string | null;
  shutdown: boolean;
  description: string;
  encapsulationVlan: number | null;
  switchportMode: 'access' | 'trunk' | null;
  accessVlan: number;
  voiceVlan: number | null;
  nativeVlan: number;
  trunkAllowedVlans: string;
  portSecurity: boolean;
  psMax: number;
  psViolation: 'shutdown' | 'restrict' | 'protect';
  psSticky: boolean;
  stpPortFast: boolean;
  stpBpduGuard: boolean;
  stpRootGuard: boolean;
  stpLoopGuard: boolean;
  channelGroup: number | null;
  channelMode: 'active' | 'passive' | 'on' | null;
  natInside: boolean;
  natOutside: boolean;
  aclIn: string | null;
  aclOut: string | null;
  ospfArea: string | null;
  ospfCost: number | null;
}

export interface LineState {
  execTimeout: string | null;
  loggingSync: boolean;
  loginLocal: boolean;
  transportSsh: boolean;
  password: string | null;
}

export interface OspfState {
  processId: number | null;
  routerId: string | null;
  passiveDefault: boolean;
  passiveInterfaces: string[];
  networks: { network: string; wildcard: string; area: string }[];
  defaultOriginate: boolean;
}

export interface DhcpPoolState {
  name: string;
  network: string | null;
  mask: string | null;
  defaultRouter: string | null;
  dnsServer: string | null;
  domainName: string | null;
}

export interface AclRule {
  seq: number;
  action: 'permit' | 'deny';
  protocol: string;
  source: string;
  destination: string;
  port: string | null;
  raw: string;
}

export interface StaticRoute {
  network: string;
  mask: string;
  nextHop: string;
  ad: number;
}

export interface DeviceConfig {
  hostname: string;
  domainName: string;
  domainLookupDisabled: boolean;
  enableSecret: string | null;
  users: Record<string, string>;
  sshVersion2: boolean;
  rsaKeyBits: number;
  passwordEncryption: boolean;
  ipv6UnicastRouting: boolean;
  bannerMotd: string | null;
  stpMode: 'pvst' | 'rapid-pvst';
  stpPriority: number;
  savedStartup: boolean;
  interfaces: Record<string, InterfaceState>;
  lines: Record<string, LineState>;
  vlans: Record<number, { name: string }>;
  ospf: OspfState;
  staticRoutes: StaticRoute[];
  dhcpExcluded: string[];
  dhcpPools: Record<string, DhcpPoolState>;
  natInsideSource: {
    acl: string;
    interfaceName: string;
    overload: boolean;
  } | null;
  acls: Record<string, AclRule[]>;
  restconfEnabled: boolean;
  netconfEnabled: boolean;
}

export interface DeviceCliState {
  id: string;
  role: DeviceRole;
  mode: CliMode;
  currentInterface: string | null;
  currentLine: string | null;
  currentVlan: number | null;
  currentDhcpPool: string | null;
  currentAcl: string | null;
  config: DeviceConfig;
  history: string[];
  transcript: { prompt: string; command: string; output: string; isError?: boolean }[];
}

export interface LabTopologyNode {
  id: string;
  label: string;
  role: DeviceRole;
  x: number;
  y: number;
  subtitle: string;
  configurable: boolean;
  fixedIp?: string;
}

export interface LabTopologyLink {
  id: string;
  from: string;
  to: string;
  fromIf: string;
  toIf: string;
  kind: 'copper' | 'fiber' | 'trunk' | 'serial';
  label?: string;
}

export interface LabTask {
  id: string;
  deviceId: string;
  title: string;
  instruction: string;
  hint: string;
  xp: number;
  check: (devices: Record<string, DeviceCliState>) => boolean;
}

export interface MultiDeviceLab {
  id: string;
  domainId: DomainId;
  title: string;
  difficulty: 'Foundation' | 'Associate' | 'Exam-Ready';
  summary: string;
  estimatedMinutes: number;
  nodes: LabTopologyNode[];
  links: LabTopologyLink[];
  initialDevices: () => Record<string, DeviceCliState>;
  tasks: LabTask[];
  solutionSteps: { deviceId: string; commands: string[] }[];
}

// ── Exam Engine ──

export interface ExamQuestion {
  id: string;
  domainId: Exclude<DomainId, 'foundations'>;
  topic: string;
  question: string;
  codeBlock?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isV11New?: boolean;
}

export interface ExamAttemptRecord {
  id: string;
  dateIso: string;
  mode: 'full' | 'sprint' | 'domain';
  totalQuestions: number;
  correctCount: number;
  scaledScore: number;
  passed: boolean;
  durationSeconds: number;
  domainBreakdown: Record<Exclude<DomainId, 'foundations'>, { correct: number; total: number }>;
}

export interface WorkbenchProgress {
  completedLessonIds: string[];
  completedLabTaskIds: string[];
  masteredFlashcardIds: string[];
  subnetSolved: number;
  subnetStreak: number;
  bestSubnetStreak: number;
  examHistory: ExamAttemptRecord[];
  totalXp: number;
}
