import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ToastContainer } from './ToastContainer';

const mockRemoveToast = vi.fn();
const mockUseApp = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

describe('ToastContainer', () => {
  it('renders nothing when there are no toasts', () => {
    mockUseApp.mockReturnValue({ toasts: [], removeToast: mockRemoveToast });
    const { container } = render(<ToastContainer />);
    expect(container.firstChild).toBeNull();
  });

  it('renders success, error, warning, and info toasts and dismisses on click', () => {
    mockRemoveToast.mockClear();
    mockUseApp.mockReturnValue({
      toasts: [
        { id: 't1', type: 'success', title: 'Saved', message: 'Item updated' },
        { id: 't2', type: 'error', title: 'Failed', message: 'Network error' },
        { id: 't3', type: 'warning', title: 'Warning' },
        { id: 't4', type: 'info', title: 'Heads up', message: 'Sync complete' },
      ],
      removeToast: mockRemoveToast,
    });

    render(<ToastContainer />);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('Item updated')).toBeTruthy();
    expect(screen.getByText('Failed')).toBeTruthy();
    expect(screen.getByText('Warning')).toBeTruthy();
    expect(screen.getByText('Heads up')).toBeTruthy();

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    expect(mockRemoveToast).toHaveBeenCalledWith('t1');
  });
});
