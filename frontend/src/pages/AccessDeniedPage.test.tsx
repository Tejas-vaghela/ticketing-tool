import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccessDeniedPage } from './AccessDeniedPage';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'u5', name: 'Viewer Guest', email: 'viewer@inbox.io', role: 'Viewer' },
    settings: { rolePageAccess: undefined },
  }),
}));

describe('AccessDeniedPage', () => {
  it('displays restricted page diagnostics and allows navigating back to dashboard or docs', () => {
    mockNavigate.mockClear();
    render(
      <MemoryRouter>
        <AccessDeniedPage pageId="admin" />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Permission Denied for Admin Panel/i)).toBeTruthy();
    expect(screen.getByText('Viewer Guest')).toBeTruthy();

    fireEvent.click(screen.getByText('Return to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/');

    fireEvent.click(screen.getByText('View Access Guidelines'));
    expect(mockNavigate).toHaveBeenCalledWith('/docs');
  });
});
