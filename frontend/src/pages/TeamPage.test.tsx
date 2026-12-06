import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TeamPage } from './TeamPage';

const mockAddUser = vi.fn();
const mockUpdateUser = vi.fn();
const mockDeleteUser = vi.fn();
const mockSetCurrentUser = vi.fn();
const mockRefreshUsers = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    users: [
      {
        id: 'u1',
        name: 'Tejas Admin',
        email: 'tejas@inbox.io',
        role: 'Admin',
        supportLevels: ['L1', 'L2'],
        department: 'Engineering',
        avatar: '',
        timezone: 'UTC',
        status: 'Active',
      },
      {
        id: 'u2',
        name: 'Riya Support',
        email: 'riya@inbox.io',
        role: 'Support Agent',
        supportLevels: ['L1'],
        department: 'Support',
        avatar: '',
        timezone: 'UTC',
        status: 'Active',
      },
    ],
    issues: [],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    setCurrentUser: mockSetCurrentUser,
    addUser: mockAddUser,
    updateUser: mockUpdateUser,
    deleteUser: mockDeleteUser,
    isUsersLoading: false,
    usersError: null,
    refreshUsers: mockRefreshUsers,
    addToast: vi.fn(),
  }),
}));

describe('TeamPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters members, refreshes user list, and adds a new member', async () => {
    mockAddUser.mockResolvedValue({ id: 'u3', name: 'New Member' });

    render(
      <MemoryRouter>
        <TeamPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Tejas Admin')).toBeTruthy();
    expect(screen.getByText('Riya Support')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Search members/i), {
      target: { value: 'Riya' },
    });
    expect(screen.queryByText('Tejas Admin')).toBeNull();
    expect(screen.getByText('Riya Support')).toBeTruthy();

    fireEvent.click(screen.getByText('Add Member'));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Rachel Adams/i), {
      target: { value: 'Karan Dev' },
    });
    fireEvent.change(screen.getByPlaceholderText(/rachel@acme\.inc/i), {
      target: { value: 'karan@inbox.io' },
    });
    fireEvent.submit(screen.getByPlaceholderText(/rachel@acme\.inc/i).closest('form')!);

    await waitFor(() => {
      expect(mockAddUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Karan Dev',
          email: 'karan@inbox.io',
        }),
      );
    });

    // Clear search and test Refresh button
    fireEvent.change(screen.getByPlaceholderText(/Search members/i), { target: { value: '' } });
    fireEvent.click(screen.getByTitle(/Reload team members from database/i));
    expect(mockRefreshUsers).toHaveBeenCalledTimes(1);
  });
});
