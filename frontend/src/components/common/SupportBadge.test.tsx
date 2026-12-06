import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SupportBadge } from './SupportBadge';

describe('SupportBadge', () => {
  it('renders L1, L2, and L3 levels with labels', () => {
    const { rerender } = render(<SupportBadge level="L1" />);
    expect(screen.getByText('L1')).toBeTruthy();
    expect(screen.getByText('First Level')).toBeTruthy();

    rerender(<SupportBadge level="L2" size="lg" />);
    expect(screen.getByText('L2')).toBeTruthy();
    expect(screen.getByText('Technical')).toBeTruthy();

    rerender(<SupportBadge level="L3" size="sm" showLabel={false} />);
    expect(screen.getByText('L3')).toBeTruthy();
    expect(screen.queryByText('Engineering')).toBeNull();
  });
});
