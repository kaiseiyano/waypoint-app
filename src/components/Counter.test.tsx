import { render, fireEvent } from '@solidjs/testing-library';
import {
  captureArtifact,
  expectNoDiagnostics,
  expectRerunBudget,
} from '@solidjs/diagnostics';
import { flush } from 'solid-js';
import { describe, expect, test } from 'vitest';

import Counter from './Counter';

describe('<Counter />', () => {
  test('it increments on click', () => {
    const { getByRole } = render(() => <Counter />);
    const button = getByRole('button');
    expect(button).toHaveTextContent('Clicks: 0');
    fireEvent.click(button);
    // Solid batches DOM updates; flush() applies them synchronously.
    flush();
    expect(button).toHaveTextContent('Clicks: 1');
  });

  test('a click re-runs one scope and trips no diagnostic', async () => {
    // Solid UI checks the button's attributes on mount. Measure that separately
    // so the click budget covers only the update.
    const { artifact: mount, result: button } = await captureArtifact(
      () => render(() => <Counter />).getByRole('button'),
      { scenario: 'counter-mount' },
    );
    expectNoDiagnostics(mount);
    const { artifact } = await captureArtifact(
      () => {
        fireEvent.click(button);
        flush();
        expect(button).toHaveTextContent('Clicks: 1');
      },
      { scenario: 'counter-click' },
    );
    // Correctness gate: nothing fired. Each code maps to its repair in
    // node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md.
    expectNoDiagnostics(artifact);
    // Granularity gate: one click re-runs exactly one scope — the button's
    // text binding — and nothing else. Raise the budget only with a reason;
    // `artifact.attribution.reruns` says what ran and what caused it.
    expectRerunBudget(artifact, 1);
    expect(artifact.attribution?.reruns).toHaveLength(1);
  });
});
