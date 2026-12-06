import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BacklogPage } from './BacklogPage';
import { sprintsApi } from '../services/api';

const mockCreateSprint = vi.fn();
const mockStartSprint = vi.fn();
const mockCompleteSprint = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    sprints: [
      {
        id: 'sprint-1',
        projectId: 'proj-1',
        name: 'Sprint 1 (Active)',
        startDate: '2026-12-01',
        endDate: '2026-12-15',
        status: 'active',
        goal: 'Ship backlog tests',
      },
      {
        id: 'sprint-2',
        projectId: 'proj-1',
        name: 'Sprint 2 (Planned)',
        startDate: '2026-12-16',
        endDate: '2026-12-30',
        status: 'planned',
      },
    ],
    issues: [
      {
        id: 'INB-101',
        title: 'Sprint Task',
        status: 'In Progress',
        priority: 'High',
        type: 'Task',
        supportLevel: 'L1',
        projectId: 'proj-1',
        sprintId: 'sprint-1',
        labels: [],
      },
      {
        id: 'INB-102',
        title: 'Backlog Task',
        status: 'Open',
        priority: 'Medium',
        type: 'Bug',
        supportLevel: 'L1',
        projectId: 'proj-1',
        sprintId: undefined,
        labels: [],
      },
    ],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin' }],
    epics: [],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    createSprint: mockCreateSprint,
    startSprint: mockStartSprint,
    completeSprint: mockCompleteSprint,
    deleteSprint: vi.fn(),
    updateIssue: vi.fn(),
    createIssue: vi.fn(() => ({ id: 'INB-103' })),
  }),
}));

describe('BacklogPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches active sprint progress, displays backlog issues, and starts planned sprint', async () => {
    vi.spyOn(sprintsApi, 'getSprintIssues').mockResolvedValue([]);
    vi.spyOn(sprintsApi, 'getSprintProgress').mockResolvedValue({
      totalIssues: 1,
      completedIssues: 0,
      openIssues: 1,
      totalStoryPoints: 5,
      completedStoryPoints: 0,
      remainingStoryPoints: 5,
      progressPercentage: 0,
    });

    render(
      <MemoryRouter>
        <BacklogPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Sprint 1 (Active)').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Backlog Task')).toBeTruthy();

    fireEvent.click(screen.getByText('Start Sprint'));
    expect(mockStartSprint).toHaveBeenCalledWith('sprint-2');

    // Open Create Sprint modal and submit new sprint
    fireEvent.click(screen.getByRole('button', { name: /New Sprint|Create Sprint/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Sprint 25/i), { target: { value: 'Sprint 3 (Next)' } });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Modernize auth/i), { target: { value: 'Improve coverage' } });
    fireEvent.submit(screen.getByPlaceholderText(/e\.g\. Sprint 25/i).closest('form')!);
    expect(mockCreateSprint).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sprint 3 (Next)' }));

    // Open Complete Sprint modal
    fireEvent.click(screen.getByText('Complete Sprint'));
    expect(screen.getByText(/Complete Sprint 1 \(Active\)/i)).toBeTruthy();
  });
});
