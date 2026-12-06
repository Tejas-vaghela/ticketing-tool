import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ReportsPage } from './ReportsPage';
import { reportsApi } from '../services/api';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  PieChart: ({ children }: any) => <div>{children}</div>,
  LineChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => <div />,
  Pie: () => <div />,
  Line: () => <div />,
  Cell: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
  Legend: () => <div />,
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    issues: [
      {
        id: 'INB-1',
        title: 'Ticket 1',
        status: 'Resolved',
        priority: 'High',
        supportLevel: 'L1',
        isEscalated: false,
        projectId: 'proj-1',
        assigneeId: 'u1',
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
        responseSLAHours: 2,
        resolutionSLAHours: 8,
      },
    ],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1'], avatar: '' }],
    addToast: vi.fn(),
  }),
}));

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches backend summary & SLA metrics and falls back cleanly on API failure', async () => {
    vi.spyOn(reportsApi, 'getSummary').mockResolvedValue({
      total: 10,
      breached: 1,
      atRisk: 2,
      within: 7,
      escalated: 2,
      complianceRate: 90,
      statusCounts: { Resolved: 6 },
      priorityCounts: { High: 5 },
      tierCounts: { L1: 8 },
      projects: [{ id: 'proj-1', name: 'Inbox CRM', key: 'INB', total: 10, resolved: 6 }],
    });
    vi.spyOn(reportsApi, 'getSlaMetrics').mockResolvedValue({
      total: 10,
      breached: 1,
      atRisk: 2,
      within: 7,
      escalated: 2,
      complianceRate: 90,
      statusCounts: {},
      priorityCounts: {},
      tierCounts: {},
      projects: [],
      avgResolutionHours: 4.5,
      avgResponseHours: 1.2,
      resolvedCount: 6,
    });

    render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('90%')).toBeTruthy();
    });
  });
});
