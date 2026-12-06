import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EscalateModal } from './EscalateModal';

const mockEscalateIssue = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    users: [
      { id: 'u1', name: 'Alice L2', role: 'Technical', supportLevels: ['L2'] },
      { id: 'u2', name: 'Bob Admin', role: 'Admin', supportLevels: ['L1', 'L3'] },
    ],
    escalateIssue: mockEscalateIssue,
  }),
}));

const sampleIssue: any = {
  id: 'INB-1001',
  title: 'Checkout 500 error',
  supportLevel: 'L1',
  assigneeId: 'u1',
};

describe('EscalateModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <EscalateModal isOpen={false} issue={sampleIssue} onClose={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('validates mandatory escalation reason and submits escalation to L3', () => {
    mockEscalateIssue.mockClear();
    const onClose = vi.fn();

    render(<EscalateModal isOpen={true} issue={sampleIssue} onClose={onClose} />);
    expect(screen.getByText('Escalate Ticket INB-1001')).toBeTruthy();

    // Submit with blank reason -> error message
    const form = screen.getByPlaceholderText(/Basic troubleshooting/i).closest('form')!;
    fireEvent.submit(form);
    expect(screen.getByText(/Please provide a specific technical or investigative reason/i)).toBeTruthy();
    expect(mockEscalateIssue).not.toHaveBeenCalled();

    // Switch target level to L3 and enter reason
    const l3Radio = screen.getByDisplayValue('L3');
    fireEvent.click(l3Radio);

    fireEvent.change(screen.getByPlaceholderText(/Basic troubleshooting/i), {
      target: { value: 'Kernel panic on production worker' },
    });

    fireEvent.submit(form);
    expect(mockEscalateIssue).toHaveBeenCalledWith(
      'INB-1001',
      'L3',
      'Kernel panic on production worker',
      'u1',
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
