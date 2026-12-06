import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IssueDetailPage } from './IssueDetailPage';
import { attachmentsApi, activityApi, issuesApi } from '../services/api';

const mockUpdateIssue = vi.fn();
const mockAddComment = vi.fn();

const stableIssues = [
  {
    id: 'INB-101',
    title: 'Webhook Retry Issue',
    description: 'Retries fail after 3 attempts',
    type: 'Bug' as const,
    status: 'Open' as const,
    priority: 'High' as const,
    supportLevel: 'L1' as const,
    reporterId: 'u1',
    assigneeId: 'u1',
    projectId: 'proj-1',
    labels: ['webhook'],
    attachments: [],
    escalationHistory: [],
    createdDate: '2026-12-03T00:00:00Z',
    updatedDate: '2026-12-03T00:00:00Z',
    responseSLAHours: 2,
    resolutionSLAHours: 8,
  },
];
const stableProjects = [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }];
const stableUsers = [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1', 'L2'], avatar: '' }];
const stableComments = [
  { id: 'c1', issueId: 'INB-101', authorId: 'u1', content: 'Initial triage done', type: 'public' as const, createdAt: '2026-12-03T01:00:00Z' },
];

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    issues: stableIssues,
    projects: stableProjects,
    users: stableUsers,
    sprints: [],
    epics: [],
    comments: stableComments,
    activity: [],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    updateIssue: mockUpdateIssue,
    deleteIssue: vi.fn(),
    addComment: mockAddComment,
    editComment: vi.fn(),
    deleteComment: vi.fn(),
    refreshIssueComments: vi.fn(),
    addAttachment: vi.fn(),
    deleteAttachment: vi.fn(),
    addToast: vi.fn(),
  }),
}));

describe('IssueDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads issue details, attachments, activity, and submits a public comment', async () => {
    vi.spyOn(issuesApi, 'getIssue').mockResolvedValue(stableIssues[0] as any);
    vi.spyOn(attachmentsApi, 'listAttachments').mockResolvedValue([
      { id: 'att-1', issueId: 'INB-101', filename: 'trace.log', fileType: 'text/plain', fileSize: 2048, uploadDate: new Date().toISOString() },
    ]);
    vi.spyOn(attachmentsApi, 'downloadAttachment').mockResolvedValue(undefined);
    vi.spyOn(activityApi, 'getIssueActivity').mockResolvedValue([
      { id: 'act-1', issueId: 'INB-101', userId: 'u1', action: 'created', details: 'Created ticket INB-101', timestamp: new Date().toISOString() },
    ]);

    render(
      <MemoryRouter initialEntries={['/issues/INB-101']}>
        <Routes>
          <Route path="/issues/:id" element={<IssueDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Webhook Retry Issue')).toBeTruthy();
    });
    expect(screen.getByText('Initial triage done')).toBeTruthy();
    expect(screen.getByText('trace.log')).toBeTruthy();

    // Download attachment & change status
    fireEvent.click(screen.getByTitle(/Download attachment binary/i));
    expect(attachmentsApi.downloadAttachment).toHaveBeenCalledWith('att-1', 'trace.log');

    fireEvent.change(screen.getByDisplayValue('Open'), { target: { value: 'In Progress' } });
    expect(mockUpdateIssue).toHaveBeenCalledWith('INB-101', { status: 'In Progress' });

    // Edit description
    fireEvent.click(screen.getAllByText('Edit')[0]);
    const descArea = screen.getByDisplayValue('Retries fail after 3 attempts');
    fireEvent.change(descArea, { target: { value: 'Retries fail consistently' } });
    fireEvent.click(screen.getByText(/Save Description/i));
    expect(mockUpdateIssue).toHaveBeenCalledWith('INB-101', { description: 'Retries fail consistently' });

    // Submit public comment & switch to Audit History tab
    const commentBox = screen.getByPlaceholderText(/Write a public response to the reporter/i);
    fireEvent.change(commentBox, { target: { value: 'Investigating webhook queue' } });
    fireEvent.submit(commentBox.closest('form')!);
    expect(mockAddComment).toHaveBeenCalledWith('INB-101', 'Investigating webhook queue', 'public');

    fireEvent.click(screen.getByRole('button', { name: /Audit History/i }));
    expect(screen.getByText(/Created ticket INB-101/i)).toBeTruthy();
  });

  it('shows Issue Not Found state when id does not match any issue', async () => {
    vi.spyOn(attachmentsApi, 'listAttachments').mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/issues/MISSING-999']}>
        <Routes>
          <Route path="/issues/:id" element={<IssueDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Issue Not Found|Ticket Not Found/i)).toBeTruthy();
    });
  });
});
