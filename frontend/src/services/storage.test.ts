import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  storage,
  getUserById,
  getProjectById,
  getSprintById,
  getEpicById,
  calculateSLAInfo,
  resetAllDataToSeed,
  exportAllDataAsJSON,
  importDataFromJSON,
} from './storage';
import { INITIAL_PROJECTS, INITIAL_USERS } from '../data/seedData';
import type { Issue } from '../types';

describe('storage service & helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('storage.init() populates seed data when empty and backfills missing passwords on existing users', () => {
    storage.init();
    expect(storage.getProjects().length).toBeGreaterThan(0);
    expect(storage.getUsers().length).toBeGreaterThan(0);
    expect(storage.getSavedFilters().length).toBe(3);

    // Simulate user stored without password
    const userWithoutPass = { ...INITIAL_USERS[0], password: '' };
    storage.saveUsers([userWithoutPass]);
    storage.init();
    expect(storage.getUsers()[0].password).toBe(INITIAL_USERS[0].password);
  });

  it('handles corrupted JSON, null values, array mismatches, and storage errors safely', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    localStorage.setItem('inbox_projects', '{invalid-json');
    expect(storage.getProjects()).toEqual(INITIAL_PROJECTS);

    localStorage.setItem('inbox_projects', JSON.stringify({ notAnArray: true }));
    expect(storage.getProjects()).toEqual(INITIAL_PROJECTS);

    localStorage.setItem('inbox_settings', 'null');
    expect(storage.getSettings().appName).toBeDefined();

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => storage.saveCurrentUserId('u1')).not.toThrow();

    expect(warnSpy).toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
  });

  it('manages auth session, CRUD accessors, and deduplicates activity/notifications', () => {
    storage.saveAuthSession({ isAuthenticated: true, userId: 'user-1' });
    expect(storage.getAuthSession()).toEqual({ isAuthenticated: true, userId: 'user-1' });
    storage.clearAuthSession();
    expect(storage.getAuthSession()).toEqual({ isAuthenticated: false });

    storage.saveIssues([]);
    expect(storage.getIssues()).toEqual([]);
    storage.saveSprints([]);
    expect(storage.getSprints()).toEqual([]);
    storage.saveEpics([]);
    expect(storage.getEpics()).toEqual([]);
    storage.saveComments([]);
    expect(storage.getComments()).toEqual([]);
    storage.saveSettings({ ...storage.getSettings(), appName: 'Custom Inbox' });
    expect(storage.getSettings().appName).toBe('Custom Inbox');
    storage.saveSavedFilters([{ id: 'f1', name: 'Filter', filters: {} }]);
    expect(storage.getSavedFilters()).toHaveLength(1);

    storage.saveActivity([
      { id: 'a1', issueId: 'I-1', userId: 'u1', action: 'created', details: 'x', timestamp: '2026-01-01' },
      { id: 'a1', issueId: 'I-1', userId: 'u1', action: 'created', details: 'dup', timestamp: '2026-01-01' },
    ]);
    expect(storage.getActivity()).toHaveLength(1);
    storage.saveActivity(null as any);
    expect(storage.getActivity()).toEqual([]);

    storage.saveNotifications([
      { id: 'n1', title: 'T', message: 'M', type: 'system', read: false, createdAt: '2026-01-01' },
      { id: 'n1', title: 'T', message: 'Dup', type: 'system', read: false, createdAt: '2026-01-01' },
    ]);
    expect(storage.getNotifications()).toHaveLength(1);
    storage.saveNotifications(null as any);
    expect(storage.getNotifications()).toEqual([]);
  });

  it('resolves relational entities with safe fallbacks', () => {
    expect(getUserById(INITIAL_USERS).name).toBe('Unassigned');
    expect(getUserById(INITIAL_USERS, INITIAL_USERS[0].id).id).toBe(INITIAL_USERS[0].id);
    expect(getUserById(INITIAL_USERS, 'missing-id').name).toBe('Unknown User');

    expect(getProjectById(INITIAL_PROJECTS).name).toBe('Inbox Project');
    expect(getProjectById(INITIAL_PROJECTS, INITIAL_PROJECTS[0].id).id).toBe(INITIAL_PROJECTS[0].id);
    expect(getProjectById(INITIAL_PROJECTS, 'missing-proj').name).toBe('Unknown Project');

    expect(getSprintById([{ id: 's1' } as any], 's1')?.id).toBe('s1');
    expect(getSprintById([], undefined)).toBeUndefined();
    expect(getEpicById([{ id: 'e1' } as any], 'e1')?.id).toBe('e1');
    expect(getEpicById([], undefined)).toBeUndefined();
  });

  it('calculateSLAInfo accurately evaluates Within SLA, At Risk, Breached, and Resolved issues', () => {
    const now = Date.now();
    const base: Issue = {
      id: 'INB-1',
      title: 'SLA Issue',
      description: '',
      type: 'Bug',
      status: 'In Progress',
      priority: 'High',
      supportLevel: 'L1',
      reporterId: 'u1',
      projectId: 'p1',
      labels: [],
      createdDate: new Date(now - 30 * 60 * 1000).toISOString(),
      updatedDate: new Date(now).toISOString(),
      responseSLAHours: 2,
      resolutionSLAHours: 8,
      escalationHistory: [],
      attachments: [],
    };

    const within = calculateSLAInfo(base);
    expect(within.status).toBe('Within SLA');
    expect(within.resolutionText).toContain('remaining');

    const atRisk = calculateSLAInfo({
      ...base,
      createdDate: new Date(now - 7 * 3600 * 1000).toISOString(),
      firstRespondedAt: new Date(now - 6.5 * 3600 * 1000).toISOString(),
    });
    expect(atRisk.status).toBe('At Risk');

    const breachedOpen = calculateSLAInfo({
      ...base,
      createdDate: new Date(now - 10 * 3600 * 1000).toISOString(),
    });
    expect(breachedOpen.status).toBe('Breached');
    expect(breachedOpen.resolutionText).toContain('Exceeded by');

    const resolvedOk = calculateSLAInfo({
      ...base,
      status: 'Resolved',
      firstRespondedAt: new Date(now - 20 * 60 * 1000).toISOString(),
      resolvedAt: new Date(now - 10 * 60 * 1000).toISOString(),
    });
    expect(resolvedOk.status).toBe('Within SLA');
    expect(resolvedOk.resolutionText).toBe('Resolved within SLA');

    const resolvedBreached = calculateSLAInfo({
      ...base,
      status: 'Closed',
      createdDate: new Date(now - 20 * 3600 * 1000).toISOString(),
      resolvedAt: new Date(now - 1 * 3600 * 1000).toISOString(),
    });
    expect(resolvedBreached.status).toBe('Breached');
    expect(resolvedBreached.resolutionText).toBe('Breached before resolution');
  });

  it('exports, imports, and resets all data cleanly', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    storage.init();
    const json = exportAllDataAsJSON();
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe('1.0.0');
    expect(Array.isArray(parsed.projects)).toBe(true);

    localStorage.clear();
    expect(importDataFromJSON(json)).toBe(true);
    expect(storage.getProjects().length).toBe(parsed.projects.length);

    expect(importDataFromJSON('not-valid-json')).toBe(false);
    expect(importDataFromJSON('null')).toBe(false);

    resetAllDataToSeed();
    expect(storage.getAuthSession()).toEqual({ isAuthenticated: false });
    expect(errSpy).toHaveBeenCalled();
  });

  it('applies Support Level SLA Policies and warningThresholdHours in calculateSLAInfo', () => {
    const now = Date.now();
    const issue: Issue = {
      id: 'WEB-99',
      title: 'Policy test',
      description: '',
      type: 'Bug',
      status: 'In Progress',
      priority: 'Medium',
      supportLevel: 'L1',
      reporterId: 'u1',
      projectId: 'p1',
      labels: [],
      createdDate: new Date(now - 5 * 3600 * 1000).toISOString(),
      updatedDate: new Date(now).toISOString(),
      firstRespondedAt: new Date(now - 4.5 * 3600 * 1000).toISOString(),
      responseSLAHours: 4,
      resolutionSLAHours: 24,
      escalationHistory: [],
      attachments: [],
    };

    // With custom L1 resolution = 10h and warningThresholdHours = 6h (remaining = 5h < 6h -> At Risk)
    const customAtRisk = calculateSLAInfo(issue, {
      l1ResponseHours: 2,
      l1ResolutionHours: 10,
      l2ResponseHours: 4,
      l2ResolutionHours: 24,
      l3ResponseHours: 8,
      l3ResolutionHours: 48,
      warningThresholdHours: 6,
    });
    expect(customAtRisk.status).toBe('At Risk');

    // Response breached while resolution still has time remaining
    const responseOnlyBreached = calculateSLAInfo({
      ...issue,
      firstRespondedAt: undefined,
      responseSLAHours: 2,
      resolutionSLAHours: 24,
    });
    expect(responseOnlyBreached.status).toBe('Breached');
    expect(responseOnlyBreached.resolutionText).toContain('Response breached');
    expect(responseOnlyBreached.resolutionText).toContain('remaining');
  });
});
