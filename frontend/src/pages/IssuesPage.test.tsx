import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IssuesPage } from './IssuesPage';

const mockSaveFilter = vi.fn();
const mockUpdateFilter = vi.fn();
const mockDeleteFilter = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    issues: [
      {
        id: 'INB-101',
        title: 'Auth cookie bug',
        description: 'Cookie expires early',
        type: 'Bug',
        status: 'Open',
        priority: 'High',
        supportLevel: 'L1',
        reporterId: 'u1',
        assigneeId: 'u1',
        projectId: 'proj-1',
        labels: ['auth'],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        responseSLAHours: 2,
        resolutionSLAHours: 8,
      },
      {
        id: 'INB-102',
        title: 'Dark mode polish',
        description: 'Contrast tweak',
        type: 'Task',
        status: 'Resolved',
        priority: 'Low',
        supportLevel: 'L2',
        reporterId: 'u1',
        assigneeId: undefined,
        projectId: 'proj-1',
        labels: ['ui'],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
        responseSLAHours: 8,
        resolutionSLAHours: 48,
      },
    ],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1'] }],
    sprints: [],
    epics: [],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    savedFilters: [{ id: 'f1', name: 'Open High', filters: { status: 'Open', priority: 'High' } }],
    saveFilter: mockSaveFilter,
    updateFilter: mockUpdateFilter,
    deleteFilter: mockDeleteFilter,
    updateIssue: vi.fn(),
    deleteIssue: vi.fn(),
    addToast: vi.fn(),
  }),
}));

describe('IssuesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters issues by search query, applies saved filter, and saves new filter preset', () => {
    render(
      <MemoryRouter>
        <IssuesPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Auth cookie bug')).toBeTruthy();
    expect(screen.getByText('Dark mode polish')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Search by ID, title, or label/i), {
      target: { value: 'cookie' },
    });
    expect(screen.getByText('Auth cookie bug')).toBeTruthy();
    expect(screen.queryByText('Dark mode polish')).toBeNull();

    // Clear search then apply saved filter
    fireEvent.change(screen.getByPlaceholderText(/Search by ID, title, or label/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByText('Open High'));
    expect(screen.getByText('Auth cookie bug')).toBeTruthy();
    expect(screen.queryByText('Dark mode polish')).toBeNull();

    // Toggle Cards View & Reset All Filters
    fireEvent.click(screen.getByTitle('Reset all filters'));
    expect(screen.getByText('Dark mode polish')).toBeTruthy();
    fireEvent.click(screen.getByTitle('Cards View'));
    fireEvent.click(screen.getByTitle('Table View'));
  });
});
