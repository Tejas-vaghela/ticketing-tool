import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { authApi } from '../services/api';

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates email format and submits forgotPassword request with success and rate-limit error states', async () => {
    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText(/Work Email Address/i);
    const form = input.closest('form')!;

    // Blank email
    fireEvent.submit(form);
    expect(screen.getByText('Please enter your email address.')).toBeTruthy();

    // Invalid email format
    fireEvent.change(input, { target: { value: 'invalid-email' } });
    fireEvent.submit(form);
    expect(screen.getByText('Please enter a valid email address.')).toBeTruthy();

    // Rate-limit 429 error
    vi.spyOn(authApi, 'forgotPassword').mockRejectedValueOnce(new Error('HTTP 429 Too many requests'));
    fireEvent.change(input, { target: { value: 'tejas@inbox.io' } });
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByText(/Too many requests/i)).toBeTruthy();
    });

    // Success state
    vi.spyOn(authApi, 'forgotPassword').mockResolvedValueOnce({
      message: 'If an account exists for that email, a reset link has been sent.',
    });
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByText('Request Received')).toBeTruthy();
    });
  });
});
