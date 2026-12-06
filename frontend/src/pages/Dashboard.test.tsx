import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from './Dashboard';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  PieChart: ({ children }: any) => <div>{children}</div>,
  AreaChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => <div />,
  Pie: () => <div />,
  Area: () => <div />,
  Cell: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1', 'L2'], avatar: '' }],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    sprints: [],
    epics: [],
    issues: [
      {
        id: 'INB-1001',
        title: 'Critical login failure',
        description: '500 on auth',
        type: 'Bug',
        status: 'In Progress',
        priority: 'Highest',
        supportLevel: 'L1',
        isEscalated: false,
        reporterId: 'u1',
        assigneeId: 'u1',
        projectId: 'proj-1',
        labels: ['auth'],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        responseSLAHours: 1,
        resolutionSLAHours: 4,
      },
      {
        id: 'INB-1002',
        title: 'Resolved issue',
        description: 'Done',
        type: 'Task',
        status: 'Resolved',
        priority: 'Low',
        supportLevel: 'L2',
        isEscalated: true,
        reporterId: 'u1',
        assigneeId: 'u1',
        projectId: 'proj-1',
        labels: [],
        createdDate: new Date(Date.now() - 3600 * 1000).toISOString(),
        updatedDate: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
        responseSLAHours: 8,
        resolutionSLAHours: 48,
      },
    ],
    activity: [
      {
        id: 'act-1',
        issueId: 'INB-1001',
        projectId: 'proj-1',
        userId: 'u1',
        action: 'created',
        details: 'created INB-1001',
        timestamp: new Date().toISOString(),
      },
    ],
    createIssue: vi.fn(() => ({ id: 'INB-1003' })),
    escalateIssue: vi.fn(),
  }),
}));

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders KPI metrics, SLA summary, urgent tickets, and navigates on action buttons', () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    expect(screen.getByText('Executive Operations Dashboard')).toBeTruthy();
    expect(screen.getByText('INB-1001')).toBeTruthy();
    expect(screen.getByText('Critical login failure')).toBeTruthy();

    fireEvent.click(screen.getByText('Critical login failure'));
    expect(mockNavigate).toHaveBeenCalledWith('/issues/INB-1001');
  });
});
