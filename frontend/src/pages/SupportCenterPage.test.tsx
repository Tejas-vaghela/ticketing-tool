import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SupportCenterPage } from './SupportCenterPage';

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    issues: [
      {
        id: 'INB-1',
        title: 'L1 Onboarding Question',
        status: 'Open',
        priority: 'Low',
        type: 'Task',
        supportLevel: 'L1',
        isEscalated: false,
        projectId: 'proj-1',
        assigneeId: 'u1',
        labels: [],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        responseSLAHours: 8,
        resolutionSLAHours: 48,
      },
      {
        id: 'INB-2',
        title: 'L3 Memory Leak',
        status: 'In Progress',
        priority: 'Highest',
        type: 'Bug',
        supportLevel: 'L3',
        isEscalated: true,
        projectId: 'proj-1',
        assigneeId: 'u1',
        labels: [],
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        responseSLAHours: 1,
        resolutionSLAHours: 4,
      },
    ],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1', 'L3'], avatar: '' }],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    sprints: [],
    epics: [],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    createIssue: vi.fn(() => ({ id: 'INB-3' })),
    escalateIssue: vi.fn(),
  }),
}));

describe('SupportCenterPage', () => {
  it('renders L1/L2/L3 escalation queues and filters by queue card', () => {
    render(
      <MemoryRouter>
        <SupportCenterPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Support Escalation Center')).toBeTruthy();
    expect(screen.getByText('L1 Onboarding Question')).toBeTruthy();
    expect(screen.getByText('L3 Memory Leak')).toBeTruthy();

    fireEvent.click(screen.getByText(/L3 Engineering/i));
    expect(screen.getByText('L3 Memory Leak')).toBeTruthy();
    expect(screen.queryByText('L1 Onboarding Question')).toBeNull();

    // Switch back to L1 queue and open Escalate modal
    fireEvent.click(screen.getByText(/L1 Frontline/i));
    expect(screen.getByText('L1 Onboarding Question')).toBeTruthy();
  });
});
