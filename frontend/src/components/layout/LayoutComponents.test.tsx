import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { Topbar } from './Topbar';
import { Sidebar } from './Sidebar';

const mockToggleTheme = vi.fn();
const mockRefreshNotifications = vi.fn();
const mockLogout = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    theme: 'light',
    toggleTheme: mockToggleTheme,
    unreadNotificationCount: 4,
    refreshNotifications: mockRefreshNotifications,
    notifications: [],
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    isNotificationsLoading: false,
    notificationsError: null,
    users: [{ id: 'u1', name: 'Tejas Admin', email: 'tejas@inbox.io', role: 'Admin', supportLevels: ['L1'], avatar: '' }],
    currentUser: { id: 'u1', name: 'Tejas Admin', email: 'tejas@inbox.io', role: 'Admin', supportLevels: ['L1'], avatar: '' },
    switchUser: vi.fn(),
    resetAllData: vi.fn(),
    logout: mockLogout,
    projects: [{ id: 'proj-1', key: 'INB', name: 'Inbox CRM' }],
    issues: [{ id: 'INB-1', title: 'Sample', description: '', status: 'Open', supportLevel: 'L1', isEscalated: true, assigneeId: 'u1', projectId: 'proj-1', labels: [] }],
    sprints: [],
    epics: [],
    toasts: [],
    removeToast: vi.fn(),
    createIssue: vi.fn(() => ({ id: 'INB-2' })),
    settings: { rolePageAccess: undefined },
  }),
}));

describe('Layout Components (AppLayout, Topbar, Sidebar)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Topbar triggers theme toggle, mobile menu, search modal, and create modal', () => {
    const onToggleMenu = vi.fn();
    render(
      <MemoryRouter>
        <Topbar onMobileMenuToggle={onToggleMenu} />
      </MemoryRouter>,
    );

    expect(screen.getByText('4')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Toggle navigation menu'));
    expect(onToggleMenu).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTitle('Switch to Dark Mode'));
    expect(mockToggleTheme).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Search issues, projects...'));
    expect(screen.getByPlaceholderText(/Search tickets by ID/i)).toBeTruthy();

    // Open Create Issue modal via Topbar Create button & Ctrl+K shortcut
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));
    expect(screen.getByText(/Create New Issue/i)).toBeTruthy();

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.click(screen.getByTitle(/Notifications/i));
  });

  it('Sidebar renders workspace navigation, queue counts, and permitted-only toggle', () => {
    render(
      <MemoryRouter>
        <Sidebar isMobileOpen={true} onMobileClose={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kanban Board').length).toBeGreaterThan(0);

    const toggleBtn = screen.getAllByTitle(/Show only pages permitted/i)[0];
    fireEvent.click(toggleBtn);
    expect(screen.getAllByText('Permitted Only').length).toBeGreaterThan(0);
  });

  it('AppLayout wraps children alongside sidebar and topbar', () => {
    render(
      <MemoryRouter>
        <AppLayout>
          <div>Main Workspace Content</div>
        </AppLayout>
      </MemoryRouter>,
    );
    expect(screen.getByText('Main Workspace Content')).toBeTruthy();
  });
});
