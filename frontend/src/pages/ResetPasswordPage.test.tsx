import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ResetPasswordPage } from './ResetPasswordPage';
import { authApi } from '../services/api';

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows invalid_token view when ?token is missing', () => {
    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Link Invalid or Expired')).toBeTruthy();
  });

  it('validates password strength/match and resets password successfully', async () => {
    vi.spyOn(authApi, 'resetPassword').mockResolvedValueOnce({ message: 'Success' });

    render(
      <MemoryRouter initialEntries={['/reset-password?token=valid-tok-123']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    const newPwd = screen.getByPlaceholderText(/Minimum 8 characters/i);
    const confirmPwd = screen.getByPlaceholderText(/Repeat the password above/i);
    const form = newPwd.closest('form')!;

    fireEvent.change(newPwd, { target: { value: 'short' } });
    fireEvent.submit(form);
    expect(screen.getByText('Password must be at least 8 characters.')).toBeTruthy();

    fireEvent.change(newPwd, { target: { value: 'StrongPass123!' } });
    fireEvent.change(confirmPwd, { target: { value: 'Mismatch123!' } });
    fireEvent.submit(form);
    expect(screen.getAllByText('Passwords do not match.').length).toBeGreaterThan(0);

    fireEvent.change(confirmPwd, { target: { value: 'StrongPass123!' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('Password Reset!')).toBeTruthy();
    });
    expect(authApi.resetPassword).toHaveBeenCalledWith('valid-tok-123', 'StrongPass123!', 'StrongPass123!');
  });
});
