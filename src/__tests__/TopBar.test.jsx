import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import TopBar from '../components/TopBar';

describe('TopBar', () => {
  it('displays the explicit Simulated Data badge', () => {
    render(
      <TopBar
        searchQuery=""
        onSearchChange={vi.fn()}
        isStreaming={true}
        onToggleStreaming={vi.fn()}
        lastUpdated={new Date('2026-12-02T10:00:00Z')}
        theme="light"
        onToggleTheme={vi.fn()}
        onOpenMobileMenu={vi.fn()}
        onOpenCommandPalette={vi.fn()}
        onSimulateFault={vi.fn()}
      />
    );

    expect(screen.getByText('Simulated Data')).toBeInTheDocument();
  });
});
