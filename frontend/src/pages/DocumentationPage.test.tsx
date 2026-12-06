import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DocumentationPage } from './DocumentationPage';

const mockToggleTheme = vi.fn();

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    settings: {
      slaSettings: {
        l1ResponseHours: 4,
        l1ResolutionHours: 24,
        l2ResponseHours: 2,
        l2ResolutionHours: 12,
        l3ResponseHours: 1,
        l3ResolutionHours: 6,
      },
    },
    theme: 'light',
    toggleTheme: mockToggleTheme,
  }),
}));

describe('DocumentationPage', () => {
  it('renders manual sections, switches tabs, and toggles theme', () => {
    render(<DocumentationPage />);

    expect(screen.getByText(/Official System Documentation/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Toggle'));
    expect(mockToggleTheme).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /2\. Support Escalation/i }));
    expect(screen.getByText(/Support Agent \/ Helpdesk/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /6\. Common Questions & FAQ/i }));
    expect(screen.getAllByText(/FAQ/i).length).toBeGreaterThan(0);
  });
});
