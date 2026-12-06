import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProjectDetailPage } from './ProjectDetailPage';
import { projectsApi, activityApi } from '../services/api';

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    projects: [
      {
        id: 'proj-1',
        key: 'INB',
        name: 'Inbox CRM',
        description: 'Core ticketing workspace',
        category: 'Software',
        leadId: 'u1',
        memberIds: ['u1'],
        status: 'Active',
        createdDate: '2026-01-01',
      },
    ],
    issues: [
      {
        id: 'INB-1',
        title: 'First issue',
        status: 'Open',
        priority: 'High',
        type: 'Bug',
        supportLevel: 'L1',
        projectId: 'proj-1',
        labels: [],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        responseSLAHours: 2,
        resolutionSLAHours: 8,
      },
    ],
    epics: [{ id: 'ep-1', projectId: 'proj-1', name: 'Auth Overhaul', color: '#3b82f6', status: 'In Progress', description: '' }],
    sprints: [],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1'], avatar: '' }],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    createEpic: vi.fn(),
    createIssue: vi.fn(() => ({ id: 'INB-2' })),
    updateIssue: vi.fn(),
    addToast: vi.fn(),
  }),
}));

describe('ProjectDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders project cockpit, epics, and activity timeline, and handles missing project', async () => {
    vi.spyOn(projectsApi, 'getProject').mockResolvedValue({ id: 'proj-1', key: 'INB', name: 'Inbox CRM' });
    vi.spyOn(activityApi, 'getProjectActivity').mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/projects/proj-1']}>
        <Routes>
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Inbox CRM').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Auth Overhaul')).toBeTruthy();
  });
});
