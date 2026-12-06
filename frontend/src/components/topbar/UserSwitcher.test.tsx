import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { UserSwitcher } from './UserSwitcher';

const mockNavigate = vi.fn();
const mockSwitchUser = vi.fn();
const mockResetAllData = vi.fn();
const mockLogout = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    users: [
      { id: 'u1', name: 'Tejas Admin', email: 'tejas@inbox.io', role: 'Admin', supportLevels: ['L1', 'L2'], avatar: '' },
      { id: 'u2', name: 'Riya Dev', email: 'riya@inbox.io', role: 'Developer', supportLevels: ['L2'], avatar: '' },
    ],
    currentUser: { id: 'u1', name: 'Tejas Admin', email: 'tejas@inbox.io', role: 'Admin', supportLevels: ['L1', 'L2'], avatar: '' },
    switchUser: mockSwitchUser,
    resetAllData: mockResetAllData,
    logout: mockLogout,
  }),
}));

describe('UserSwitcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens dropdown, switches users, navigates to admin/profile/settings, and signs out', () => {
    render(
      <MemoryRouter>
        <UserSwitcher />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTitle('Switch active user / view profile'));
    expect(screen.getByText('Switch Active User (Demo)')).toBeTruthy();

    fireEvent.click(screen.getByText('Riya Dev'));
    expect(mockSwitchUser).toHaveBeenCalledWith('u2');

    // Reopen and test navigation & logout
    fireEvent.click(screen.getByTitle('Switch active user / view profile'));
    fireEvent.click(screen.getByText('My Profile & Stats'));
    expect(mockNavigate).toHaveBeenCalledWith('/profile');

    fireEvent.click(screen.getByTitle('Switch active user / view profile'));
    fireEvent.click(screen.getByText('Sign Out Session'));
    expect(mockLogout).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/login');

    // Reset data with confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByTitle('Switch active user / view profile'));
    fireEvent.click(screen.getByText('Reset Data to Default'));
    expect(mockResetAllData).toHaveBeenCalled();
  });
});
