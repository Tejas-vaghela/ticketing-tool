import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminPanelPage } from './AdminPanelPage';
import { systemApi, notificationsApi } from '../services/api';

const mockAddToast = vi.fn();
const mockUpdateSettings = vi.fn();
const mockAddUser = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    users: [
      {
        id: 'u1',
        name: 'Tejas Admin',
        email: 'tejas@inbox.io',
        role: 'Admin',
        supportLevels: ['L1', 'L2'],
        department: 'Engineering',
        avatar: '',
        timezone: 'UTC',
        status: 'Active',
      },
    ],
    currentUser: { id: 'u1', name: 'Tejas Admin', role: 'Admin' },
    addUser: mockAddUser,
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
    updateUserPassword: vi.fn(),
    isUsersLoading: false,
    usersError: null,
    refreshUsers: vi.fn(),
    settings: {
      appName: 'Inbox',
      workspaceName: 'Acme',
      theme: 'light',
      slaSettings: { l1ResponseHours: 4, l1ResolutionHours: 24 },
      slaRules: {
        Highest: { responseHours: 1, resolutionHours: 4 },
        High: { responseHours: 2, resolutionHours: 8 },
        Medium: { responseHours: 4, resolutionHours: 24 },
        Low: { responseHours: 8, resolutionHours: 48 },
        Lowest: { responseHours: 24, resolutionHours: 72 },
      },
      notifications: { emailOnAssign: true, emailOnEscalate: true, emailOnSLABreach: true, inAppNotifications: true },
      preferences: { defaultPriority: 'Medium', defaultSupportLevel: 'L1', autoAssignOnEscalate: true },
    },
    updateSettings: mockUpdateSettings,
    issues: [],
    projects: [],
    sprints: [],
    activity: [
      { id: 'a1', userId: 'u1', action: 'created', details: 'created issue', timestamp: new Date().toISOString() },
    ],
    addToast: mockAddToast,
  }),
}));

describe('AdminPanelPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(systemApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      database: 'connected',
      uptimeSeconds: 120,
      timestamp: new Date().toISOString(),
    } as any);
    vi.spyOn(systemApi, 'getInfo').mockResolvedValue({
      appName: 'Inbox API',
      version: '1.0.0',
      environment: 'test',
      nodeVersion: 'v20.0.0',
      memoryRssMb: 64,
      database: 'connected',
    } as any);
  });

  it('switches across Users, Role Permissions, SLA Rules, Audit Log, and System tabs', async () => {
    render(
      <MemoryRouter>
        <AdminPanelPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Tejas Admin').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Role Page Access/i }));
    expect(screen.getByText(/Role-Based Page Access/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /SLA Policies & Tiers/i }));
    expect(screen.getAllByText(/L1/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /System Audit Log/i }));
    expect(screen.getAllByText(/created/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Database & Snapshots/i }));
    expect(screen.getAllByText(/System/i).length).toBeGreaterThan(0);

    // Send System Alert & Export DB on Database & Snapshots tab
    vi.spyOn(systemApi, 'exportDatabase').mockResolvedValue({ version: '1.0.0', data: {} });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:admin-bak');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: /Export JSON Database/i }));
    await waitFor(() => expect(systemApi.exportDatabase).toHaveBeenCalled());

    vi.spyOn(notificationsApi, 'sendSystemAlert').mockResolvedValue({ success: true, count: 3, recipients: ['u1', 'u2', 'u3'] });
    fireEvent.change(screen.getByPlaceholderText(/Alert title/i), { target: { value: 'Maintenance' } });
    fireEvent.change(screen.getByPlaceholderText(/Announcement message/i), { target: { value: 'Upgrading DB at 02:00 UTC' } });
    fireEvent.click(screen.getByRole('button', { name: /Send System Alert/i }));
    await waitFor(() => {
      expect(notificationsApi.sendSystemAlert).toHaveBeenCalledWith({
        title: 'Maintenance',
        message: 'Upgrading DB at 02:00 UTC',
      });
    });
  });

  it('creates a new user and saves role permissions & SLA rules', async () => {
    mockAddUser.mockResolvedValue({ id: 'u2', name: 'Anand Varma' });
    mockUpdateSettings.mockResolvedValue({});

    render(
      <MemoryRouter>
        <AdminPanelPage />
      </MemoryRouter>,
    );

    // Open Add User modal and submit
    fireEvent.click(screen.getByRole('button', { name: /Add Team Member/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Anand Varma/i), { target: { value: 'Anand Varma' } });
    fireEvent.change(screen.getByPlaceholderText(/anand@inbox/i), { target: { value: 'anand@inbox.io' } });
    fireEvent.submit(screen.getByPlaceholderText(/anand@inbox/i).closest('form')!);
    await waitFor(() => {
      expect(mockAddUser).toHaveBeenCalledWith(expect.objectContaining({ name: 'Anand Varma', email: 'anand@inbox.io' }));
    });

    // Save & Reset Role Permissions
    fireEvent.click(screen.getByRole('button', { name: /Role Page Access/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Permissions Matrix/i }));
    expect(mockUpdateSettings).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Restore Defaults/i }));

    // Update SLA Policies
    fireEvent.click(screen.getByRole('button', { name: /SLA Policies & Tiers/i }));
    fireEvent.submit(screen.getByRole('button', { name: /Save SLA Matrix/i }).closest('form')!);
    expect(mockUpdateSettings).toHaveBeenCalled();
  });
});
