import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProjectsPage } from './ProjectsPage';

const mockCreateProject = vi.fn();
const mockUpdateProject = vi.fn();
const mockDeleteProject = vi.fn();
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    projects: [
      {
        id: 'proj-1',
        key: 'INB',
        name: 'Inbox CRM',
        description: 'Main CRM',
        category: 'Software',
        leadId: 'u1',
        memberIds: ['u1'],
        status: 'Active',
        createdDate: '2026-01-01T00:00:00Z',
      },
    ],
    issues: [{ id: 'INB-1', projectId: 'proj-1', status: 'Open' }],
    users: [{ id: 'u1', name: 'Tejas Admin', role: 'Admin' }],
    createProject: mockCreateProject,
    updateProject: mockUpdateProject,
    deleteProject: mockDeleteProject,
  }),
}));

describe('ProjectsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters projects and creates a new project via modal form', async () => {
    mockCreateProject.mockResolvedValue({ id: 'proj-2' });
    render(
      <MemoryRouter>
        <ProjectsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Inbox CRM')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Filter projects by name or key/i), {
      target: { value: 'NONEXISTENT' },
    });
    expect(screen.queryByText('Inbox CRM')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText(/Filter projects by name or key/i), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByText('Create Project'));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Mobile Application/i), {
      target: { value: 'Billing Desk' },
    });
    fireEvent.change(screen.getByPlaceholderText(/^e\.g\. MOB$/i), {
      target: { value: 'BIL' },
    });

    fireEvent.submit(screen.getByPlaceholderText(/e\.g\. Mobile Application/i).closest('form')!);
    await waitFor(() => {
      expect(mockCreateProject).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Billing Desk',
          key: 'BIL',
        }),
      );
    });
  });
});
