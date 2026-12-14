import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('App', () => {
  it('shows the login form when logged out', () => {
    localStorage.clear();
    render(<App />);
    expect(screen.getByText('TeamHub')).toBeTruthy();
    expect(screen.getByPlaceholderText('Email')).toBeTruthy();
    expect(screen.getByText('Log in')).toBeTruthy();
  });
});