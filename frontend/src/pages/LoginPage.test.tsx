import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from './LoginPage';

const mockNavigate = vi.fn();
const mockLogin = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    login: mockLogin,
    users: [
      { id: 'user-1', name: 'Tejas Admin', email: 'tejas@inbox.GoldMine.io', role: 'Admin', password: 'admin123' },
      { id: 'user-2', name: 'Rahul Support', email: 'rahul.s@inbox.GoldMine.io', role: 'Support Agent', password: 'support123' },
    ],
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows validation/auth error on failed login and navigates to / on success', async () => {
    const { container } = render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const pwdInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    const form = emailInput.closest('form')!;

    mockLogin.mockResolvedValueOnce({ success: false, error: 'Invalid credentials' });
    fireEvent.change(emailInput, { target: { value: 'tejas@inbox.GoldMine.io' } });
    fireEvent.change(pwdInput, { target: { value: 'wrong' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeTruthy();
    });

    // Test empty email / password validation plus quick demo fill buttons and user dropdown selector
    fireEvent.change(emailInput, { target: { value: '' } });
    fireEvent.submit(form);
    expect(screen.getByText(/Please enter your email/i)).toBeTruthy();

    fireEvent.click(screen.getByText(/Rahul \(Support L1\)/i));
    expect(emailInput.value).toBe('rahul.s@inbox.GoldMine.io');
    fireEvent.click(screen.getByText(/Tejas \(Admin\)/i));
    expect(emailInput.value).toBe('tejas@inbox.GoldMine.io');

    const userSelect = container.querySelector('select') as HTMLSelectElement;
    fireEvent.change(userSelect, { target: { value: 'user-1' } });

    mockLogin.mockResolvedValueOnce({ success: true });
    const toggleBtn = pwdInput.parentElement?.querySelector('button[type="button"]') as HTMLButtonElement;
    fireEvent.click(toggleBtn);
    expect(pwdInput.type).toBe('text');

    fireEvent.change(pwdInput, { target: { value: 'admin123' } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true });
    });
  });
});
