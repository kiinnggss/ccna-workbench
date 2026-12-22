import { describe, expect, it } from 'vitest';
import {
  calculateStpElection,
  calculateSubnet,
  DEFAULT_ACL_101,
  DEFAULT_ROUTING_TABLE,
  evaluateAclPacket,
  evaluateLpm,
} from '../engine/networkMath';
import { executeIosCommand } from '../engine/iosEngine';
import {
  createPtNode,
  evaluateLinkStatus,
  executeHostCommand,
  findConsoleTarget,
  isPortCompatibleWithCable,
  PT_CABLE_CATALOG,
  PT_DEVICE_CATALOG,
  requestDhcpLease,
  resolveAutoConnection,
  simulatePduTrace,
  validateManualConnection,
} from '../engine/packetTracerEngine';
import { MULTI_DEVICE_LABS } from '../data/labs';
import { PT_GUIDED_LABS } from '../data/ptLabs';
import { EXAM_QUESTIONS, scoreExamAttempt } from '../data/examQuestions';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { CCNA_GLOSSARY, lookupGlossaryTerm } from '../data/glossary';

describe('Networking math & protocol visualizers', () => {
  it('calculates IPv4 subnet boundaries and wildcard masks accurately', () => {
    const info = calculateSubnet('10.14.67.130', 26);
    expect(info).not.toBeNull();
    expect(info!.networkAddress).toBe('10.14.67.128');
    expect(info!.broadcastAddress).toBe('10.14.67.191');
    expect(info!.firstHost).toBe('10.14.67.129');
    expect(info!.lastHost).toBe('10.14.67.190');
    expect(info!.usableHosts).toBe(62);
    expect(info!.wildcardMask).toBe('0.0.0.63');
    expect(info!.isPrivate).toBe(true);
  });

  it('enforces Longest Prefix Match over Administrative Distance', () => {
    const res = evaluateLpm('10.1.5.42', DEFAULT_ROUTING_TABLE);
    expect(res?.winner?.id).toBe('r5');
    const fallback = evaluateLpm('8.8.8.8', DEFAULT_ROUTING_TABLE);
    expect(fallback?.winner?.code).toBe('S*');
  });

  it('evaluates Extended ACL 101 top-down with implicit deny', () => {
    const blocked = evaluateAclPacket(
      { protocol: 'tcp', srcIp: '192.168.10.50', dstIp: '10.20.0.10', port: 22 },
      DEFAULT_ACL_101,
    );
    expect(blocked?.verdict).toBe('DENY');
    expect(blocked?.matchedSeq).toBe(10);

    const allowed = evaluateAclPacket(
      { protocol: 'tcp', srcIp: '192.168.10.25', dstIp: '10.20.0.10', port: 22 },
      DEFAULT_ACL_101,
    );
    expect(allowed?.verdict).toBe('PERMIT');
    expect(allowed?.matchedSeq).toBe(30);

    const implicit = evaluateAclPacket(
      { protocol: 'tcp', srcIp: '192.168.10.25', dstIp: '10.20.0.10', port: 23 },
      DEFAULT_ACL_101,
    );
    expect(implicit?.verdict).toBe('DENY');
    expect(implicit?.implicitDeny).toBe(true);
  });

  it('elects STP Root Bridge by lowest priority and assigns blocking Alternate port', () => {
    const result = calculateStpElection(
      [
        { id: 'SW1', priority: 4096, mac: '0011.1111.1111' },
        { id: 'SW2', priority: 32768, mac: '0022.2222.2222' },
        { id: 'SW3', priority: 32768, mac: '0033.3333.3333' },
      ],
      [
        { id: 'SW1-SW2', a: 'SW1', b: 'SW2', cost: 4 },
        { id: 'SW1-SW3', a: 'SW1', b: 'SW3', cost: 4 },
        { id: 'SW2-SW3', a: 'SW2', b: 'SW3', cost: 4 },
      ],
    );
    expect(result.rootBridgeId).toBe('SW1');
    expect(result.linkRoles['SW2-SW3'].roleA).toBe('Designated');
    expect(result.linkRoles['SW2-SW3'].roleB).toBe('Alternate (Blocking)');
  });
});

describe('Cisco Packet Tracer Engine', () => {
  it('provides full Cisco device and cable catalogs', () => {
    expect(PT_DEVICE_CATALOG.length).toBeGreaterThanOrEqual(25);
    expect(PT_CABLE_CATALOG.length).toBe(10);
    expect(PT_DEVICE_CATALOG.some((d) => d.modelId === 'cat-2960')).toBe(true);
    expect(PT_DEVICE_CATALOG.some((d) => d.modelId === 'printer-pt')).toBe(true);
    expect(PT_DEVICE_CATALOG.some((d) => d.modelId === 'isr-4331')).toBe(true);
  });

  it('enforces real cable compatibility, legacy crossover rules, and power switches', () => {
    const pc = createPtNode('pc-pt', 20, 50, { id: 'p1', name: 'PC0' });
    const rtr = createPtNode('isr-4321', 60, 50, { id: 'r1', name: 'R1' });
    expect(validateManualConnection(pc, 'RS-232', rtr, 'Console', 'console').ok).toBe(true);
    expect(validateManualConnection(pc, 'FastEthernet0', rtr, 'Console', 'console').ok).toBe(false);

    const swA = createPtNode('cat-2950', 20, 50, { id: 's1', name: 'SW1' });
    const swB = createPtNode('cat-2950', 60, 50, { id: 's2', name: 'SW2' });
    const wrongLink = { id: 'l-wrong', fromNodeId: 's1', fromPort: 'FastEthernet0/1', toNodeId: 's2', toPort: 'FastEthernet0/1', cableType: 'straight' as const };
    expect(evaluateLinkStatus(wrongLink, [swA, swB]).fromStatus).toBe('down');

    const rightLink = { ...wrongLink, cableType: 'crossover' as const };
    expect(evaluateLinkStatus(rightLink, [swA, swB]).fromStatus).toBe('up');

    swA.powerOn = false;
    expect(evaluateLinkStatus(rightLink, [swA, swB]).fromStatus).toBe('down');
  });

  it('checks physical port shape compatibility across all 8 port media types', () => {
    expect(isPortCompatibleWithCable('ethernet', 'straight').ok).toBe(true);
    expect(isPortCompatibleWithCable('ethernet', 'crossover').ok).toBe(true);
    expect(isPortCompatibleWithCable('ethernet', 'fiber').ok).toBe(false);

    expect(isPortCompatibleWithCable('console', 'console').ok).toBe(true);
    expect(isPortCompatibleWithCable('rs232', 'console').ok).toBe(true);
    expect(isPortCompatibleWithCable('console', 'straight').ok).toBe(false);
    expect(isPortCompatibleWithCable('rs232', 'straight').ok).toBe(false);

    expect(isPortCompatibleWithCable('fiber', 'fiber').ok).toBe(true);
    expect(isPortCompatibleWithCable('fiber', 'straight').ok).toBe(false);

    expect(isPortCompatibleWithCable('serial', 'serial-dce').ok).toBe(true);
    expect(isPortCompatibleWithCable('serial', 'serial-dte').ok).toBe(true);
    expect(isPortCompatibleWithCable('serial', 'crossover').ok).toBe(false);

    expect(isPortCompatibleWithCable('coax', 'coaxial').ok).toBe(true);
    expect(isPortCompatibleWithCable('coax', 'phone').ok).toBe(false);

    expect(isPortCompatibleWithCable('phone', 'phone').ok).toBe(true);
    expect(isPortCompatibleWithCable('phone', 'coaxial').ok).toBe(false);

    expect(isPortCompatibleWithCable('wireless', 'wireless').ok).toBe(true);
    expect(isPortCompatibleWithCable('wireless', 'straight').ok).toBe(false);
    expect(isPortCompatibleWithCable('ethernet', 'auto').ok).toBe(true);
  });

  it('resolves auto connections, console terminal targets, DHCP DORA leases, and Desktop ping', () => {
    const sw = createPtNode('cat-2960', 50, 30, { id: 'sw0', name: 'SW0' });
    const pc = createPtNode('pc-pt', 20, 70, { id: 'pc0', name: 'PC0' });
    const srv = createPtNode('server-pt', 80, 70, { id: 'srv0', name: 'Server0', ip: '192.168.1.10', mask: '255.255.255.0' });
    srv.services!.dhcpEnabled = true;

    const auto1 = resolveAutoConnection(sw, pc, []);
    expect(auto1.ok).toBe(true);
    if (!auto1.ok) return;
    expect(auto1.cableType).toBe('straight');

    const state = {
      nodes: [sw, pc, srv],
      links: [
        { id: 'l1', fromNodeId: 'sw0', fromPort: 'FastEthernet0/1', toNodeId: 'pc0', toPort: 'FastEthernet0', cableType: 'straight' as const },
        { id: 'l2', fromNodeId: 'sw0', fromPort: 'FastEthernet0/2', toNodeId: 'srv0', toPort: 'FastEthernet0', cableType: 'straight' as const },
        { id: 'l3', fromNodeId: 'pc0', fromPort: 'RS-232', toNodeId: 'sw0', toPort: 'Console', cableType: 'console' as const },
      ],
    };

    expect(findConsoleTarget(pc, state)?.id).toBe('sw0');

    const lease = requestDhcpLease(pc, state);
    expect(lease.ok).toBe(true);
    expect(lease.ip).toBe('192.168.1.100');
    expect(lease.events.some((e) => e.protocol === 'DHCP' && e.status === 'delivered')).toBe(true);

    pc.host!.ip = lease.ip!;
    const cmdRes = executeHostCommand(pc, 'ping 192.168.1.10', state);
    expect(cmdRes.output).toContain('0% loss');

    const ipAll = executeHostCommand(pc, 'ipconfig /all', state);
    expect(ipAll.output).toContain('Host Name');
    expect(ipAll.output).toContain('192.168.1.100');

    expect(executeHostCommand(pc, 'hostname', state).output).toBe('PC0');
    expect(executeHostCommand(pc, 'cls', state).clearScreen).toBe(true);

    const sshRes = executeHostCommand(pc, 'ssh SW0', state);
    expect(sshRes.sshTargetId).toBe('sw0');

    const rel = executeHostCommand(pc, 'ipconfig /release', state);
    expect(rel.updatedHost?.ip).toBe('');
  });

  it('verifies all 9 curriculum-linked Packet Tracer guided labs pass when auto-built', () => {
    for (const lab of PT_GUIDED_LABS) {
      expect(lab.plainGoal).toBeTruthy();
      const built = lab.autoBuild();
      expect((built.topology.zones ?? []).length).toBeGreaterThan(0);
      const events = built.sampleTrace
        ? simulatePduTrace(built.topology, built.sampleTrace.srcId, built.sampleTrace.dstId, built.sampleTrace.protocol).events
        : [];
      for (const obj of lab.objectives) {
        expect(obj.check(built.topology, events), `PT lab ${lab.id} objective ${obj.id} failed`).toBe(true);
      }
    }
  });
});

describe('Plain-English CCNA Academy & Inline Glossary', () => {
  it('provides plain-English glossary definitions for core networking terms', () => {
    expect(CCNA_GLOSSARY.length).toBeGreaterThanOrEqual(40);
    expect(lookupGlossaryTerm('VLAN')?.plainEnglish).toBeTruthy();
    expect(lookupGlossaryTerm('Subnet')?.analogy).toBeTruthy();
    expect(lookupGlossaryTerm('Default Gateway')?.plainEnglish).toBeTruthy();
    expect(lookupGlossaryTerm('OSPF')?.plainEnglish).toBeTruthy();
  });

  it('gives every curriculum lesson progressive plain-English story cards', () => {
    for (const mod of CURRICULUM_MODULES) {
      for (const lesson of mod.lessons) {
        expect((lesson.storyCards ?? []).length, `Lesson ${lesson.id} missing storyCards`).toBeGreaterThanOrEqual(3);
      }
    }
    const subnetLesson = CURRICULUM_MODULES.flatMap((m) => m.lessons).find((l) => l.id === 'fun-2');
    expect(subnetLesson?.showVisualSubnetLab).toBe(true);
  });
});

describe('Legacy multi-device Cisco IOS CLI labs', () => {
  it('passes all auto-graded objectives when each lab solution runs', () => {
    for (const lab of MULTI_DEVICE_LABS) {
      let devices = lab.initialDevices();
      for (const step of lab.solutionSteps) {
        let dev = devices[step.deviceId];
        expect(dev).toBeDefined();
        for (const cmd of step.commands) {
          const res = executeIosCommand(dev, cmd, devices);
          expect(res.isError, `${lab.id} (${step.deviceId}) failed on "${cmd}": ${res.output}`).toBe(false);
          dev = res.updated;
          devices = { ...devices, [step.deviceId]: dev };
        }
      }
      for (const task of lab.tasks) {
        expect(task.check(devices), `Lab ${lab.id} task ${task.id} failed`).toBe(true);
      }
    }
  });
});

describe('CCNA 200-301 v1.1 Exam Bank', () => {
  it('contains 60 questions weighted to official Cisco domain percentages', () => {
    expect(EXAM_QUESTIONS).toHaveLength(60);
    const counts = EXAM_QUESTIONS.reduce<Record<string, number>>((acc, q) => {
      acc[q.domainId] = (acc[q.domainId] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({
      fundamentals: 12,
      access: 12,
      connectivity: 15,
      services: 6,
      security: 9,
      automation: 6,
    });
  });

  it('computes Cisco 300-1000 scaled score and 825 pass mark', () => {
    const perfectAnswers = Object.fromEntries(EXAM_QUESTIONS.map((q) => [q.id, q.correctIndex]));
    const perfect = scoreExamAttempt(EXAM_QUESTIONS, perfectAnswers);
    expect(perfect.scaledScore).toBe(1000);
    expect(perfect.passed).toBe(true);

    const zero = scoreExamAttempt(EXAM_QUESTIONS, {});
    expect(zero.scaledScore).toBe(300);
    expect(zero.passed).toBe(false);
  });
});
