import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GlobalSearchModal } from './GlobalSearchModal';
import { searchApi } from '../../services/api';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    issues: [
      {
        id: 'INB-101',
        title: 'Payment gateway timeout',
        description: 'Stripe timeout',
        status: 'In Progress',
        priority: 'High',
        supportLevel: 'L2',
        projectId: 'proj-1',
        assigneeId: 'u1',
        labels: ['billing'],
      },
    ],
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox Billing' }],
    epics: [{ id: 'epic-1', name: 'Checkout Overhaul', description: 'Billing rewrite', projectId: 'proj-1', color: '#3b82f6', status: 'In Progress' }],
    users: [{ id: 'u1', name: 'Alice' }],
  }),
}));

describe('GlobalSearchModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when closed and shows local + remote results when open', async () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <GlobalSearchModal isOpen={false} onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(container.firstChild).toBeNull();

    vi.spyOn(searchApi, 'search').mockResolvedValue({
      query: 'payment',
      total: 1,
      results: [{ id: 'INB-999', type: 'issue', title: 'Remote Payment Issue', subtitle: 'DB match' }],
    });

    const onClose = vi.fn();
    rerender(
      <MemoryRouter>
        <GlobalSearchModal isOpen={true} onClose={onClose} />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText(/Search tickets by ID/i);
    fireEvent.change(input, { target: { value: 'payment' } });

    expect(screen.getByText('Payment gateway timeout')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Remote Payment Issue')).toBeTruthy();
    });

    fireEvent.click(screen.getByText('Payment gateway timeout'));
    expect(mockNavigate).toHaveBeenCalledWith('/issues/INB-101');
    expect(onClose).toHaveBeenCalled();
  });
});
