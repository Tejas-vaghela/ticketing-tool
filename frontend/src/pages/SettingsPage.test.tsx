import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SettingsPage } from './SettingsPage';
import { systemApi } from '../services/api';

const mockUpdateSettings = vi.fn();
const mockResetSettings = vi.fn();
const mockAddToast = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    settings: {
      appName: 'Inbox',
      workspaceName: 'Acme Global Workspace',
      notificationsEnabled: true,
      theme: 'light',
      slaSettings: {
        l1ResponseHours: 4,
        l1ResolutionHours: 24,
        l2ResponseHours: 2,
        l2ResolutionHours: 12,
        l3ResponseHours: 1,
        l3ResolutionHours: 6,
        warningThresholdHours: 2,
      },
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
    resetSettings: mockResetSettings,
    theme: 'light',
    setTheme: vi.fn(),
    addToast: mockAddToast,
  }),
}));

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('saves SLA and workspace settings and exports JSON backup', async () => {
    mockUpdateSettings.mockResolvedValue({});
    vi.spyOn(systemApi, 'exportDatabase').mockResolvedValue({ version: '1.0.0', data: {} });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const saveBtn = screen.getByText(/Save All Configuration/i);
    fireEvent.submit(saveBtn.closest('form')!);

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceName: 'Acme Global Workspace',
          slaSettings: expect.objectContaining({ l1ResponseHours: 4, l3ResolutionHours: 6 }),
        }),
      );
    });

    fireEvent.click(screen.getByText(/Export Backup JSON/i));
    await waitFor(() => {
      expect(systemApi.exportDatabase).toHaveBeenCalled();
    });

    // Switch appearance mode buttons
    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));

    // Import Backup JSON (valid backend path + invalid fallback)
    vi.spyOn(systemApi, 'importDatabase').mockRejectedValue(new Error('offline'));
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = new File([JSON.stringify({ version: '1.0.0', data: { projects: [] } })], 'backup.json', {
      type: 'application/json',
    });
    const origFileReader = globalThis.FileReader;
    class MockFileReader {
      onload: ((ev: any) => void) | null = null;
      readAsText() {
        this.onload?.({ target: { result: '{"badJson' } });
      }
    }
    globalThis.FileReader = MockFileReader as any;
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    await waitFor(() => {
      expect(mockAddToast).toHaveBeenCalledWith('Import Failed', 'Invalid JSON backup format.', 'error');
    });
    globalThis.FileReader = origFileReader;

    // Reset Demo Seed confirmation modal
    fireEvent.click(screen.getByText(/Reset Demo Seed Data/i));
    expect(screen.getByText(/Reset All Workspace Data\?/i)).toBeTruthy();
    fireEvent.click(screen.getByText('Cancel'));
  });
});
