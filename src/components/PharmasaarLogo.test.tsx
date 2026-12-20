import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PharmasaarLogo from './PharmasaarLogo';

describe('PharmasaarLogo Component', () => {
  it('renders logo image with proper attributes', () => {
    render(<PharmasaarLogo size="md" />);
    const img = screen.getByAltText('PHARMASAAR Logo');
    expect(img).toBeInTheDocument();
  });

  it('renders text when showText is true', () => {
    render(<PharmasaarLogo showText={true} />);
    expect(screen.getByText('PHARMASAAR')).toBeInTheDocument();
    expect(screen.getByText(/AI Drug Safety & Clinical EHR/i)).toBeInTheDocument();
  });

  it('does not render text by default when showText is false', () => {
    render(<PharmasaarLogo showText={false} />);
    expect(screen.queryByText('PHARMASAAR')).not.toBeInTheDocument();
  });

  it('opens zoom lightbox when clicked if allowZoom is true', () => {
    render(<PharmasaarLogo allowZoom={true} />);
    const logoContainer = screen.getByTitle('Click to enlarge logo');
    fireEvent.click(logoContainer);

    expect(screen.getByText('PHARMASAAR Emblem')).toBeInTheDocument();
    expect(screen.getByAltText('PHARMASAAR Expanded Logo')).toBeInTheDocument();

    // Close button dismisses modal
    const closeBtn = screen.getByRole('button');
    fireEvent.click(closeBtn);
    expect(screen.queryByText('PHARMASAAR Emblem')).not.toBeInTheDocument();
  });
});
