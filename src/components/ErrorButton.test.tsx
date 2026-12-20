import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorButton from './ErrorButton';
import * as sentryLib from '../lib/sentry';

describe('ErrorButton Component', () => {
  it('renders the test telemetry button without throwing', () => {
    render(<ErrorButton />);
    expect(screen.getByRole('button', { name: /Test Sentry Telemetry/i })).toBeInTheDocument();
  });

  it('safely dispatches test error to Sentry without throwing unhandled exceptions', () => {
    const captureSpy = vi.spyOn(sentryLib, 'captureException').mockImplementation(() => 'test-event-id');

    render(<ErrorButton />);
    const button = screen.getByRole('button', { name: /Test Sentry Telemetry/i });

    expect(() => {
      fireEvent.click(button);
    }).not.toThrow();

    expect(captureSpy).toHaveBeenCalledTimes(1);
    expect(captureSpy.mock.calls[0][0]).toBeInstanceOf(Error);
    expect((captureSpy.mock.calls[0][0] as Error).message).toBe('This is your first error!');

    expect(screen.getByText(/Error Logged to Sentry/i)).toBeInTheDocument();

    captureSpy.mockRestore();
  });
});
