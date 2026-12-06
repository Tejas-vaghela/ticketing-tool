import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProfilePage } from './ProfilePage';
import { usersApi } from '../services/api';

const mockUpdateUser = vi.fn();
const mockAddToast = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    currentUser: {
      id: 'u1',
      name: 'Tejas Admin',
      email: 'tejas@inbox.io',
      role: 'Admin',
      avatar: '',
      supportLevels: ['L1', 'L2'],
      department: 'Engineering',
      timezone: 'UTC',
      status: 'Active',
    },
    setCurrentUser: vi.fn(),
    updateUser: mockUpdateUser,
    issues: [
      {
        id: 'INB-1',
        assigneeId: 'u1',
        status: 'Resolved',
        createdDate: new Date().toISOString(),
        updatedDate: new Date().toISOString(),
        resolvedAt: new Date().toISOString(),
        responseSLAHours: 2,
        resolutionSLAHours: 8,
      },
    ],
    addToast: mockAddToast,
  }),
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('updates profile and validates/submits password change', async () => {
    mockUpdateUser.mockResolvedValue({});
    vi.spyOn(usersApi, 'changePassword').mockResolvedValue({ message: 'Password updated' });

    const { container } = render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    );

    expect(screen.getByDisplayValue('Tejas Admin')).toBeTruthy();

    const nameInput = screen.getByDisplayValue('Tejas Admin');
    fireEvent.change(nameInput, { target: { value: 'Tejas Updated' } });
    fireEvent.submit(nameInput.closest('form')!);
    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith('u1', expect.objectContaining({ name: 'Tejas Updated' }));
    });

    const pwdInputs = container.querySelectorAll('input[type="password"]');
    expect(pwdInputs.length).toBeGreaterThanOrEqual(3);
    fireEvent.change(pwdInputs[0], { target: { value: 'OldPass123!' } });
    fireEvent.change(pwdInputs[1], { target: { value: 'NewStrong123!' } });
    fireEvent.change(pwdInputs[2], { target: { value: 'NewStrong123!' } });
    fireEvent.submit(pwdInputs[0].closest('form')!);

    await waitFor(() => {
      expect(usersApi.changePassword).toHaveBeenCalledWith('u1', 'NewStrong123!', 'OldPass123!');
    });
  });
});
