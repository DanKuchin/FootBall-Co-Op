import type { ConnState } from './connection';
import { voice } from './voice';

/**
 * Everything about a sitting that is worth sending to whoever is fixing the
 * game, as plain text: what was played, who was where, whether voice
 * connected, what each person waited for and looked at, and the minutes.
 * Built in the browser from what this seat can already see.
 */
export function sessionReport(state: ConnState): string {
  const room = state.room;
  const you = state.you;
  if (!room || !you) return 'Not in a room.';
  const m = room.meta;
  const name = (id: string) => room.members.find((x) => x.id === id)?.name ?? '?';
  const lines: string[] = [];
  lines.push('Co-op Football Management: test report');
  lines.push(`Room ${room.code} | ${m.scenario} v${m.scenarioVersion} | save ${m.saveVersion} | engine ${m.engine} | seeds ${m.seeds.tuesday}/${m.seeds.saturday} | spell ${m.spellSec}s, deadline ${m.deadlineSec}s, club day ${m.daySec}s`);
  lines.push(`Stage when copied: ${room.phase}${room.phase === 'matchday' ? ` (match ${room.fixture})` : ''} | results so far: ${m.results.join(' | ') || 'none'}`);
  lines.push(`Copied by ${you.name} | ${navigator.userAgent}`);
  lines.push('');
  lines.push('The board');
  for (const x of room.members) {
    lines.push(`- ${x.name}${x.id === you.memberId ? ' (this seat)' : ''}: ${x.roles.join(' + ') || 'no department'} | ${x.connected ? 'connected' : 'away'} | ${x.at ?? 'walking'} | microphone ${x.mic}`);
  }
  lines.push('');
  lines.push(`Voice: this seat is "${voice.status}"${voice.blocked ? ', sound was blocked by the browser' : ''}; the room is in "${room.voice.mode}" mode; relay configured: ${voice.hasRelay() ? 'yes' : 'no'}`);
  if (room.voice.links.length === 0) lines.push('- no pair of members has joined voice');
  for (const l of room.voice.links) lines.push(`- ${name(l.a)} and ${name(l.b)}: ${l.state}`);
  lines.push('');
  lines.push('Waiting and reading');
  for (const u of m.usage) lines.push(`- ${u.name}: waited ${u.waitedSec} s on someone else; opened ${u.lookedOwn} of their own reports and ${u.lookedOthers} of another department's`);
  lines.push('');
  lines.push('Decisions');
  for (const d of room.decisions) lines.push(`- ${d.label}: ${d.voided ? 'approved but could not be done' : d.passed ? 'approved' : 'not approved'} ${d.yes}–${d.no}, proposed by ${d.proposer}`);
  if (room.week.length) {
    lines.push('');
    lines.push('The week');
    for (const w of room.week) lines.push(`- ${w}`);
  }
  lines.push('');
  lines.push('Minutes (newest first)');
  for (const e of room.log.slice(0, 60)) lines.push(`${e.stamp} ${e.text}`);
  return lines.join('\n');
}
