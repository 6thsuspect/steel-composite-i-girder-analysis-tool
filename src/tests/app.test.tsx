// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import App from '../App';
import { useStore } from '../store/useStore';

beforeEach(() => {
  const wasm = readFileSync(resolve(process.cwd(), 'public/engine.wasm'));
  vi.stubGlobal('fetch', async () => new Response(wasm, { status: 200 }));
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  window.HTMLElement.prototype.setPointerCapture = () => {};
  useStore.setState({ activeTab: 'composite' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Application UI smoke tests', () => {
  it('loads the Rust/WASM engine and displays computed composite results', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Rust\/WASM ready/)).toBeTruthy(), { timeout: 5000 });
    expect(screen.getByText('Input Parameters')).toBeTruthy();
    expect(screen.getByText('Numerical Results')).toBeTruthy();
    expect(screen.getByText('Critical Fibre Stresses')).toBeTruthy();
    expect(screen.getAllByText('Composite Girder Stress Analysis').length).toBeGreaterThan(0);
  });

  it('switches tabs to shrinkage, properties, report and settings without errors', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Rust\/WASM ready/)).toBeTruthy(), { timeout: 5000 });

    fireEvent.click(screen.getByRole('button', { name: /Concrete Shrinkage Analysis/ }));
    expect(screen.getByText('Shrinkage Input Parameters')).toBeTruthy();
    expect(screen.getByText('Shrinkage Results')).toBeTruthy();
    expect(screen.getByText(/Equivalent force P/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Section Properties/ }));
    expect(screen.getByText('Steel-only')).toBeTruthy();
    expect(screen.getByText('Transformed composite')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Calculation Report/ }));
    expect(screen.getByText('Engineering Calculation Report')).toBeTruthy();
    expect(screen.getByText(/Export PDF/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Settings$/ }));
    expect(screen.getByText('Stress Colour Scale')).toBeTruthy();
  });

  it('reacts to geometry changes and flags invalid dimensions', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Rust\/WASM ready/)).toBeTruthy(), { timeout: 5000 });
    const before = useStore.getState().result!.composite_section.neutral_axis_y;

    useStore.getState().setField('tc', 220);
    await waitFor(() => expect(useStore.getState().result!.composite_section.neutral_axis_y).not.toBeCloseTo(before, 3));

    useStore.getState().setField('tw', 0);
    await waitFor(() => expect(useStore.getState().result!.valid).toBe(false));
    expect(screen.getByText(/Input errors/)).toBeTruthy();
  });

  it('toggles the diagram grid on and off from the canvas toolbar', async () => {
    useStore.getState().setField('tw', 12); // undo previous test's invalid input
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Rust\/WASM ready/)).toBeTruthy(), { timeout: 5000 });

    expect(useStore.getState().appSettings.showGrid).toBe(true);
    fireEvent.click(screen.getByTitle('Hide Grid'));
    expect(useStore.getState().appSettings.showGrid).toBe(false);
    expect(screen.getByTitle('Show Grid')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Show Grid'));
    expect(useStore.getState().appSettings.showGrid).toBe(true);
    expect(screen.getByTitle('Hide Grid')).toBeTruthy();
  });

  it('Fit Screen restores 100% zoom after wheel zooming the canvas', async () => {
    useStore.getState().setField('tw', 12);
    const { container } = render(<App />);
    await waitFor(() => expect(screen.getByText(/Rust\/WASM ready/)).toBeTruthy(), { timeout: 5000 });

    const zoomBadge = () => {
      const el = screen.getAllByText(/^\d+(\.\d+)?%$/).find((n) => n.className.includes('font-mono'));
      return el?.textContent ?? '';
    };
    await waitFor(() => expect(zoomBadge()).toBe('100%'));

    const svg = container.querySelector('svg.select-none');
    expect(svg).toBeTruthy();
    fireEvent.wheel(svg!, { deltaY: -600 });
    fireEvent.wheel(svg!, { deltaY: -600 });
    fireEvent.wheel(svg!, { deltaY: -600 });
    await waitFor(() => expect(zoomBadge()).not.toBe('100%'));

    fireEvent.click(screen.getByTitle('Fit Screen'));
    await waitFor(() => expect(zoomBadge()).toBe('100%'));
  });

  it('shows JSON export/import controls in the header', async () => {
    render(<App />);
    expect(screen.getByTitle('Export project as JSON')).toBeTruthy();
    expect(screen.getByTitle('Import project from JSON')).toBeTruthy();
    expect(screen.getByAltText('Steel composite I-girder logo')).toBeTruthy();
  });
});
