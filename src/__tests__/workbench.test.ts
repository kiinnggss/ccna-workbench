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
import { MULTI_DEVICE_LABS } from '../data/labs';
import { EXAM_QUESTIONS, scoreExamAttempt } from '../data/examQuestions';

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
    expect(res?.winner?.id).toBe('r5'); // /26 OSPF beats /24 Static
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

describe('Multi-device Cisco IOS CLI labs', () => {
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
