import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotificationPanel } from './NotificationPanel';

const mockNavigate = vi.fn();
const mockMarkRead = vi.fn();
const mockMarkAllRead = vi.fn();
const mockRefresh = vi.fn();
const mockUseApp = vi.fn();

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

describe('NotificationPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, error, and empty states', () => {
    mockUseApp.mockReturnValue({
      notifications: [],
      markNotificationRead: mockMarkRead,
      markAllNotificationsRead: mockMarkAllRead,
      isNotificationsLoading: true,
      notificationsError: null,
      refreshNotifications: mockRefresh,
    });
    const { rerender } = render(
      <MemoryRouter>
        <NotificationPanel isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Loading notifications...')).toBeTruthy();
    expect(mockRefresh).toHaveBeenCalledTimes(1);

    mockUseApp.mockReturnValue({
      notifications: [],
      markNotificationRead: mockMarkRead,
      markAllNotificationsRead: mockMarkAllRead,
      isNotificationsLoading: false,
      notificationsError: 'Failed to sync notifications',
      refreshNotifications: mockRefresh,
    });
    rerender(
      <MemoryRouter>
        <NotificationPanel isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Failed to sync notifications')).toBeTruthy();

    mockUseApp.mockReturnValue({
      notifications: [],
      markNotificationRead: mockMarkRead,
      markAllNotificationsRead: mockMarkAllRead,
      isNotificationsLoading: false,
      notificationsError: null,
      refreshNotifications: mockRefresh,
    });
    rerender(
      <MemoryRouter>
        <NotificationPanel isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText('No notifications right now.')).toBeTruthy();
  });

  it('deduplicates notifications, handles item click navigation, and marks all as read', () => {
    const onClose = vi.fn();
    mockUseApp.mockReturnValue({
      notifications: [
        { id: 'n1', title: 'Assigned', message: 'INB-1 assigned', type: 'assignment', read: false, issueId: 'INB-1', createdAt: new Date().toISOString() },
        { id: 'n1', title: 'Assigned', message: 'Duplicate', type: 'assignment', read: false, issueId: 'INB-1', createdAt: new Date().toISOString() },
        { id: 'n2', title: 'Escalation', message: 'Moved to L2', type: 'escalation', read: true, createdAt: new Date().toISOString() },
      ],
      markNotificationRead: mockMarkRead,
      markAllNotificationsRead: mockMarkAllRead,
      isNotificationsLoading: false,
      notificationsError: null,
      refreshNotifications: mockRefresh,
    });

    render(
      <MemoryRouter>
        <NotificationPanel isOpen={true} onClose={onClose} />
      </MemoryRouter>,
    );

    expect(screen.getByText('1 new')).toBeTruthy();
    fireEvent.click(screen.getByText('Mark all as read'));
    expect(mockMarkAllRead).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Assigned'));
    expect(mockMarkRead).toHaveBeenCalledWith('n1');
    expect(mockNavigate).toHaveBeenCalledWith('/issues/INB-1');
    expect(onClose).toHaveBeenCalled();
  });
});
