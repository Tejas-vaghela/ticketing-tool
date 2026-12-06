import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  apiRequest,
  tokenStorage,
  toBackendRole,
  toFrontendRole,
  normalizeBackendUser,
  normalizeBackendProject,
  normalizeBackendIssue,
  normalizeBackendEpic,
  authApi,
  usersApi,
  projectsApi,
  attachmentsApi,
  notificationsApi,
  issuesApi,
  epicsApi,
  sprintsApi,
  kanbanApi,
  searchApi,
  activityApi,
  savedFiltersApi,
  systemApi,
  settingsApi,
  reportsApi,
} from './api';

const mockJsonResponse = (body: any, ok = true, status = 200, statusText = 'OK') => ({
  ok,
  status,
  statusText,
  headers: { get: () => 'application/json' },
  json: async () => body,
});

describe('Frontend API Service Layer', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('tokenStorage & apiRequest', () => {
    it('stores, retrieves, and clears JWT tokens cleanly', () => {
      expect(tokenStorage.getToken()).toBeNull();
      tokenStorage.setToken('jwt-123');
      expect(tokenStorage.getToken()).toBe('jwt-123');
      tokenStorage.clearToken();
      expect(tokenStorage.getToken()).toBeNull();
    });

    it('attaches Bearer token and parses array/string/statusText HTTP errors', async () => {
      tokenStorage.setToken('tok-abc');
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(mockJsonResponse({ ok: true }))
        .mockResolvedValueOnce(mockJsonResponse({ message: ['Field A invalid', 'Field B required'] }, false, 400))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Unauthorized access' }, false, 401))
        .mockResolvedValueOnce({
          ok: false,
          status: 502,
          statusText: 'Bad Gateway',
          json: async () => {
            throw new Error('non-json');
          },
        });
      globalThis.fetch = fetchMock as any;

      expect(await apiRequest('/ping')).toEqual({ ok: true });
      expect(fetchMock.mock.calls[0][1].headers['Authorization']).toBe('Bearer tok-abc');

      await expect(apiRequest('bad')).rejects.toThrow('Field A invalid, Field B required');
      await expect(apiRequest('/secret')).rejects.toThrow('Unauthorized access');
      await expect(apiRequest('/down')).rejects.toThrow('Bad Gateway');
    });
  });

  describe('role & entity normalizers', () => {
    it('translates backend underscored enums and normalizes entities', () => {
      expect(toBackendRole('Project Manager')).toBe('Project_Manager');
      expect(toBackendRole('Support Agent')).toBe('Support_Agent');
      expect(toBackendRole('Admin')).toBe('Admin');
      expect(toFrontendRole('Project_Manager')).toBe('Project Manager');
      expect(toFrontendRole('Support_Agent')).toBe('Support Agent');
      expect(toFrontendRole('Developer')).toBe('Developer');

      expect(normalizeBackendUser({ id: 'u1', name: 'A', email: 'a@b.c', role: 'Support_Agent' })).toMatchObject({
        role: 'Support Agent',
        supportLevels: ['L1'],
        timezone: 'UTC',
        status: 'Active',
      });

      expect(
        normalizeBackendProject({
          id: 'p1',
          key: 'INB',
          name: 'Inbox',
          leadId: 'u1',
          members: [{ id: 'u1' }, { id: 'u2' }],
          status: 'On_Hold',
          createdDate: '2026-01-01',
        }),
      ).toMatchObject({
        status: 'On Hold',
        memberIds: ['u1', 'u2'],
      });

      expect(normalizeBackendIssue({ id: 'INB-1', status: 'In_Progress', type: 'Sub_task' })).toMatchObject({
        status: 'In Progress',
        type: 'Sub-task',
        escalationHistory: [],
        attachments: [],
      });
      expect(normalizeBackendEpic({ id: 'ep-1', status: 'In_Progress' }).status).toBe('In Progress');
      expect(normalizeBackendEpic(null as any)).toBeNull();
    });
  });

  describe('authApi & usersApi', () => {
    it('handles login, getMe, logout, forgotPassword, resetPassword', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          mockJsonResponse({ accessToken: 'jwt', user: { id: 'u1', role: 'Project_Manager', name: 'PM', email: 'pm@x.io' } }),
        )
        .mockResolvedValueOnce(mockJsonResponse({ id: 'u1', role: 'Admin', name: 'A', email: 'a@x.io' }))
        .mockResolvedValueOnce(mockJsonResponse({ success: true, message: 'Logged out' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Sent' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Reset done' }));
      globalThis.fetch = fetchMock as any;

      const loginRes = await authApi.login('pm@x.io', 'pass');
      expect(loginRes.user.role).toBe('Project Manager');
      expect((await authApi.getMe()).role).toBe('Admin');
      expect((await authApi.logout()).success).toBe(true);
      expect((await authApi.forgotPassword('a@x.io')).message).toBe('Sent');
      expect((await authApi.resetPassword('tok', 'Pass123!', 'Pass123!')).message).toBe('Reset done');
    });

    it('handles usersApi list, get, create, update, delete, changePassword', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(mockJsonResponse({ data: [{ id: 'u1', role: 'Support_Agent' }] }))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'u1', role: 'Developer' }))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'u2', role: 'Project_Manager' }))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'u2', role: 'Admin', name: 'Renamed' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Deleted' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Password updated' }));
      globalThis.fetch = fetchMock as any;

      expect((await usersApi.listUsers())[0].role).toBe('Support Agent');
      expect((await usersApi.getUser('u1')).role).toBe('Developer');
      expect(
        (
          await usersApi.createUser({
            name: 'PM',
            email: 'pm@x.io',
            password: 'Pass123!',
            role: 'Project Manager',
            department: 'Ops',
            supportLevels: ['L1'],
            avatar: '',
            timezone: 'UTC',
            status: 'Active',
          })
        ).role,
      ).toBe('Project Manager');
      expect((await usersApi.updateUser('u2', { name: 'Renamed', role: 'Admin', status: 'Active' })).name).toBe('Renamed');
      expect((await usersApi.deleteUser('u2')).message).toBe('Deleted');
      expect((await usersApi.changePassword('u2', 'NewPass123!', 'OldPass123!')).message).toBe('Password updated');
    });
  });

  describe('projectsApi & attachmentsApi', () => {
    it('covers projectsApi CRUD and On Hold status normalization', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(mockJsonResponse([{ id: 'p1', key: 'INB', leadId: 'u1', status: 'On_Hold' }]))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'p1', key: 'INB' }))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'p2', key: 'OPS', leadId: 'u1', status: 'Active' }))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'p2', key: 'OPS', leadId: 'u1', status: 'On_Hold' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Deleted' }));
      globalThis.fetch = fetchMock as any;

      const list = await projectsApi.listProjects({ q: 'inb', status: 'On Hold', category: 'Software' });
      expect(list[0].status).toBe('On Hold');
      expect(fetchMock.mock.calls[0][0]).toContain('status=On_Hold');

      expect((await projectsApi.getProject('INB')).id).toBe('p1');
      expect(
        (
          await projectsApi.createProject({
            key: 'ops',
            name: 'Ops',
            description: 'desc',
            leadId: 'u1',
            memberIds: ['u1'],
            status: 'On Hold',
          })
        ).key,
      ).toBe('OPS');
      expect((await projectsApi.updateProject('p2', { name: 'Ops 2', status: 'On Hold' })).status).toBe('On Hold');
      expect((await projectsApi.deleteProject('p2')).message).toBe('Deleted');
    });

    it('covers attachmentsApi upload, 413 serverless limit, list 404 fallback, download, and delete', async () => {
      tokenStorage.setToken('tok-up');
      const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
      const blobMock = new Blob(['hello']);
      const createUrlSpy = vi.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:mock');
      const revokeSpy = vi.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => undefined);

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(mockJsonResponse({ id: 'att-1', filename: 'note.txt' }))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Too large' }, false, 413))
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Issue not found' }, false, 404))
        .mockResolvedValueOnce(mockJsonResponse({ id: 'att-1' }))
        .mockResolvedValueOnce({ ok: true, status: 200, blob: async () => blobMock })
        .mockResolvedValueOnce(mockJsonResponse({ message: 'Deleted', id: 'att-1' }));
      globalThis.fetch = fetchMock as any;

      expect((await attachmentsApi.uploadAttachment('INB-1', file)).id).toBe('att-1');
      await expect(attachmentsApi.uploadAttachment('INB-1', file)).rejects.toThrow('4.5 MB');
      expect(await attachmentsApi.listAttachments('MISSING')).toEqual([]);
      expect((await attachmentsApi.getAttachment('att-1')).id).toBe('att-1');
      await attachmentsApi.downloadAttachment('att-1', 'note.txt');
      expect(createUrlSpy).toHaveBeenCalled();
      expect((await attachmentsApi.deleteAttachment('INB-1', 'att-1')).id).toBe('att-1');
      revokeSpy.mockRestore();
    });
  });

  describe('issues, epics, sprints, kanban, notifications, activity, savedFilters, search, settings, reports, system', () => {
    it('exercises all remaining domain API wrappers', async () => {
      const fetchMock = vi.fn().mockImplementation(async (url: string, opts?: RequestInit) => {
        if (url.includes('/system/health')) {
          return mockJsonResponse({
            status: 'ok',
            uptime: 99,
            timestamp: '2026-12-03T00:00:00Z',
            services: { database: { status: 'up' } },
          });
        }
        if (url.includes('/system/info')) {
          return mockJsonResponse({
            data: {
              application: { name: 'Inbox API', version: '1.0.0', environment: 'test' },
              runtime: { nodeVersion: 'v22', platform: 'win32', uptimeSeconds: 50, memory: { rssMb: 80 } },
              database: { connectionStatus: 'connected' },
            },
          });
        }
        if (url.includes('/search')) {
          return mockJsonResponse({ data: { query: 'auth', total: 1, results: [{ id: 'INB-1', type: 'issue', title: 'Auth' }] } });
        }
        if (url.includes('/kanban/board')) {
          return mockJsonResponse({
            columns: [{ id: 'Blocked', title: 'Blocked', color: 'rose', order: 5 }],
            issues: [{ id: 'INB-9', status: 'Blocked', type: 'Sub_task' }],
            groupedIssues: { Blocked: [{ id: 'INB-9', status: 'Blocked', type: 'Sub_task' }] },
            totalCount: 1,
          });
        }
        if (url.includes('/issues?')) {
          return mockJsonResponse({ data: [{ id: 'INB-1', status: 'To_Do', type: 'Sub_task' }] });
        }
        if (url.includes('/epics') && !url.includes('/issues/') && (!opts?.method || opts.method === 'GET')) {
          return mockJsonResponse([{ id: 'ep-1', status: 'In_Progress' }]);
        }
        if (
          (!opts?.method || opts.method === 'GET') &&
          (url.includes('/comments') || url.endsWith('/issues'))
        ) {
          return mockJsonResponse([{ id: 'item-1', status: 'To_Do', type: 'Bug' }]);
        }
        return mockJsonResponse({ id: 'res-1', status: 'In_Progress', type: 'Sub_task', success: true, count: 1 });
      });
      globalThis.fetch = fetchMock as any;

      expect((await issuesApi.listIssues({ projectId: 'INB', status: 'Open', assigneeId: 'u1', search: 'bug' }))[0].status).toBe('To Do');
      expect((await issuesApi.getIssue('INB-1')).status).toBe('In Progress');
      expect((await issuesApi.createIssue({ title: 'X' })).type).toBe('Sub-task');
      expect((await issuesApi.updateIssue('INB-1', { title: 'Y' })).id).toBe('res-1');
      expect((await issuesApi.updateStatus('INB-1', 'In Progress')).id).toBe('res-1');
      expect((await issuesApi.escalateIssue('INB-1', { toLevel: 'L2', reason: 'Help' })).id).toBe('res-1');
      expect(await issuesApi.addComment('INB-1', { content: 'Hi' })).toBeDefined();
      expect(await issuesApi.editComment('INB-1', 'c1', 'Edit')).toBeDefined();
      expect(await issuesApi.deleteComment('INB-1', 'c1')).toBeDefined();
      expect(await issuesApi.listComments('INB-1')).toHaveLength(1);
      expect(await issuesApi.deleteIssue('INB-1')).toBeDefined();

      expect((await epicsApi.listEpics({ projectId: 'INB', status: 'To_Do', search: 'e' }))[0].status).toBe('In Progress');
      await epicsApi.getEpic('ep-1');
      await epicsApi.createEpic({ name: 'E1' });
      await epicsApi.updateEpic('ep-1', { name: 'E2' });
      await epicsApi.deleteEpic('ep-1');
      await epicsApi.getEpicIssues('ep-1');
      await epicsApi.assignIssue('ep-1', 'INB-1');
      await epicsApi.removeIssue('ep-1', 'INB-1');

      await sprintsApi.listSprints({ projectId: 'INB', status: 'active' });
      await sprintsApi.getSprint('s1');
      await sprintsApi.createSprint({ name: 'S1' });
      await sprintsApi.updateSprint('s1', { name: 'S2' });
      await sprintsApi.startSprint('s1');
      await sprintsApi.completeSprint('s1', 's2');
      await sprintsApi.deleteSprint('s1');
      await sprintsApi.getSprintIssues('s1');
      await sprintsApi.getSprintProgress('s1');

      await kanbanApi.getColumns();
      const board = await kanbanApi.getBoard({ projectId: 'INB', sprintId: 's1', supportLevel: 'L1', assigneeId: 'u1', search: 'x' });
      expect(board.groupedIssues['Blocked']).toHaveLength(1);
      await kanbanApi.updateStatus('INB-9', 'In Progress');
      await kanbanApi.moveIssue('INB-9', { status: 'Testing', targetSprintId: 's2' });

      await notificationsApi.getNotifications();
      await notificationsApi.getUnreadCount();
      await notificationsApi.markAsRead('n1');
      await notificationsApi.markAllAsRead();
      await notificationsApi.sendSystemAlert({ title: 'Alert', message: 'Maintenance', targetUserIds: ['u2'] });

      await activityApi.getFeed({ limit: 10, cursor: 'c1', projectId: 'INB', issueId: 'INB-1', action: 'created' });
      await activityApi.getIssueActivity('INB-1');
      await activityApi.getProjectActivity('INB');

      await savedFiltersApi.listFilters();
      await savedFiltersApi.getFilter('f1');
      await savedFiltersApi.createFilter({ name: 'Open', filters: { status: 'Open' } });
      await savedFiltersApi.updateFilter('f1', { name: 'Updated' });
      await savedFiltersApi.deleteFilter('f1');

      const sr = await searchApi.search({ q: 'auth', type: 'issues', projectId: 'INB', limit: 5, page: 1 });
      expect(sr.total).toBe(1);

      expect((await systemApi.getHealth()).database).toBe('connected');
      expect((await systemApi.getInfo()).version).toBe('1.0.0');
      await systemApi.exportDatabase();
      await systemApi.importDatabase({ version: '1.0.0', data: {} });
      await systemApi.resetFactory();

      await settingsApi.getSettings();
      await settingsApi.updateSettings({ appName: 'Inbox' });
      await settingsApi.resetSettings();

      await reportsApi.getSummary('proj-1');
      await reportsApi.getSlaMetrics('proj-1');
    });

    it('handles HTTP error messages, listComments, and attachment upload/download errors', async () => {
      tokenStorage.setToken('expired-jwt');
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 401,
          json: async () => ({ message: 'Token expired' }),
        })
        .mockResolvedValueOnce(mockJsonResponse([{ id: 'c1', content: 'Hi' }])) as any;

      await expect(authApi.getMe()).rejects.toThrow('Token expired');
      expect((await issuesApi.listComments('INB-1'))[0].id).toBe('c1');

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: async () => {
          throw new Error('not json');
        },
      }) as any;
      await expect(attachmentsApi.downloadAttachment('att-1', 'x.txt')).rejects.toThrow(
        'Failed to download attachment (502)',
      );

      globalThis.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      }) as any;
      const badFile = new File(['abc'], 'a.txt', { type: 'text/plain' });
      await expect(attachmentsApi.uploadAttachment('INB-1', badFile)).rejects.toThrow('Server error');
    });
  });
});
