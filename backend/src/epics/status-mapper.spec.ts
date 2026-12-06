import { EpicStatus } from '@prisma/client';
import { normalizeEpicStatus } from './status-mapper.js';

describe('Epics status-mapper', () => {
  it('should normalize valid label, enum, lowercase, and uppercase variants', () => {
    expect(normalizeEpicStatus('To Do')).toBe(EpicStatus.To_Do);
    expect(normalizeEpicStatus('In Progress')).toBe(EpicStatus.In_Progress);
    expect(normalizeEpicStatus('Done')).toBe(EpicStatus.Done);
    expect(normalizeEpicStatus('To_Do')).toBe(EpicStatus.To_Do);
    expect(normalizeEpicStatus('In_Progress')).toBe(EpicStatus.In_Progress);
    expect(normalizeEpicStatus('todo')).toBe(EpicStatus.To_Do);
    expect(normalizeEpicStatus('inprogress')).toBe(EpicStatus.In_Progress);
    expect(normalizeEpicStatus('  DONE  ')).toBe(EpicStatus.Done);
  });

  it('should return null for non-strings, empty strings, or unknown statuses', () => {
    expect(normalizeEpicStatus(null)).toBeNull();
    expect(normalizeEpicStatus(123)).toBeNull();
    expect(normalizeEpicStatus('   ')).toBeNull();
    expect(normalizeEpicStatus('Blocked')).toBeNull();
  });
});
