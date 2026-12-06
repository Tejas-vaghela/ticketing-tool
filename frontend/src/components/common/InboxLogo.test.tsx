import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InboxLogo } from './InboxLogo';

describe('InboxLogo', () => {
  it('renders brand title, tag, and subtitle across sizes and iconOnly mode', () => {
    const { rerender } = render(<InboxLogo size="lg" />);
    expect(screen.getByLabelText('Inbox Infotech Logo Icon')).toBeTruthy();
    expect(screen.getByText('Inbox')).toBeTruthy();
    expect(screen.getByText('Gold mine')).toBeTruthy();
    expect(screen.getByText('Infotech Pvt.Ltd.')).toBeTruthy();

    rerender(<InboxLogo size="sm" iconOnly={true} />);
    expect(screen.queryByText('Inbox')).toBeNull();
  });
});
