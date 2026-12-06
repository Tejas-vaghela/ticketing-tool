import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

const mockUseApp = vi.fn();

vi.mock('./context/AppContext', () => ({
  AppProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useApp: () => mockUseApp(),
}));

describe('App Router & Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading indicator while auth state is resolving', () => {
    window.history.pushState({}, '', '/');
    mockUseApp.mockReturnValue({
      isAuthenticated: false,
      isAuthLoading: true,
      currentUser: { id: 'u1', role: 'Viewer' },
      settings: {},
    });

    render(<App />);
    expect(screen.getByText('Verifying session...')).toBeTruthy();
  });

  it('redirects unauthenticated users to /login and renders LoginPage', async () => {
    window.history.pushState({}, '', '/');
    mockUseApp.mockReturnValue({
      isAuthenticated: false,
      isAuthLoading: false,
      currentUser: { id: 'u1', role: 'Viewer' },
      settings: {},
      users: [],
      login: vi.fn(),
    });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign in/i })).toBeTruthy();
    });
  });

  it('shows AccessDeniedPage when authenticated role lacks permission for /admin', async () => {
    window.history.pushState({}, '', '/admin');
    mockUseApp.mockReturnValue({
      isAuthenticated: true,
      isAuthLoading: false,
      currentUser: { id: 'u2', name: 'Viewer User', role: 'Viewer', supportLevels: ['L1'] },
      settings: {},
      theme: 'light',
      toggleTheme: vi.fn(),
      unreadNotificationCount: 0,
      refreshNotifications: vi.fn(),
      notifications: [],
      markNotificationRead: vi.fn(),
      markAllNotificationsRead: vi.fn(),
      isNotificationsLoading: false,
      notificationsError: null,
      users: [],
      projects: [],
      issues: [],
      sprints: [],
      epics: [],
      toasts: [],
      removeToast: vi.fn(),
      switchUser: vi.fn(),
      resetAllData: vi.fn(),
      logout: vi.fn(),
      createIssue: vi.fn(),
    });

    render(<App />);
    await waitFor(
      () => {
        expect(screen.getByText(/Permission Denied for/i)).toBeTruthy();
      },
      { timeout: 4000 },
    );
  });
});
