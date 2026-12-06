import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CreateIssueModal } from './CreateIssueModal';

const mockNavigate = vi.fn();
const mockCreateIssue = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin', supportLevels: ['L1', 'L2'] }],
    sprints: [{ id: 'sprint-1', projectId: 'proj-1', name: 'Sprint 1', status: 'active' }],
    epics: [{ id: 'epic-1', projectId: 'proj-1', name: 'Auth Epic' }],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    createIssue: mockCreateIssue,
  }),
}));

describe('CreateIssueModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when closed', () => {
    const { container } = render(
      <MemoryRouter>
        <CreateIssueModal isOpen={false} onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('creates an issue with parsed labels and navigates to issue detail page', () => {
    mockCreateIssue.mockReturnValue({ id: 'INB-1099' });
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <CreateIssueModal isOpen={true} onClose={onClose} defaultProjectId="proj-1" />
      </MemoryRouter>,
    );

    const titleInput = screen.getByPlaceholderText(/Payment API returns 500/i);
    fireEvent.change(titleInput, { target: { value: 'Fix OAuth redirect' } });

    const descInput = screen.getByPlaceholderText(/Describe customer impact/i);
    fireEvent.change(descInput, { target: { value: 'Callback fails on Safari' } });

    const labelsInput = screen.getByPlaceholderText(/payment, api, critical/i);
    fireEvent.change(labelsInput, { target: { value: 'Auth, OAuth2, Urgent' } });

    fireEvent.submit(titleInput.closest('form')!);

    expect(mockCreateIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Fix OAuth redirect',
        description: 'Callback fails on Safari',
        projectId: 'proj-1',
        labels: ['auth', 'oauth2', 'urgent'],
      }),
    );
    expect(onClose).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/issues/INB-1099');
  });
});
