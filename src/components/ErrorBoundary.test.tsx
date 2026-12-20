import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary';

const GoodComponent = () => <div>Normal Application Content</div>;

const BuggyComponent = () => {
  throw new Error('Test explosive crash error');
};

describe('ErrorBoundary Component', () => {
  it('renders children when there is no runtime error', () => {
    render(
      <ErrorBoundary>
        <GoodComponent />
      </ErrorBoundary>
    );

    expect(screen.getByText('Normal Application Content')).toBeInTheDocument();
  });

  it('catches render error and displays fallback crash UI', () => {
    // Suppress console.error during expected throw
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <BuggyComponent />
      </ErrorBoundary>
    );

    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/The application encountered an unexpected runtime error/i)).toBeInTheDocument();
    expect(screen.getByText(/Test explosive crash error/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload App/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Go Home/i })).toBeInTheDocument();

    spy.mockRestore();
  });
});
