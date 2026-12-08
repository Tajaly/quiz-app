import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeSelect } from '../design/ThemeSelect';
import { formatDateTime, formatPoints, formatSeconds, ordinal } from './format';
import { setLocale, translate, translateError } from './i18n';

afterEach(() => {
  setLocale('en');
});

describe('language selection', () => {
  it('updates all selectors, document language, translations and formatting', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ThemeSelect />
        <ThemeSelect />
      </>,
    );
    const [first, second] = screen.getAllByRole('combobox', { name: 'Language' });
    await user.selectOptions(first!, 'de');
    expect(second).toHaveValue('de');
    expect(document.documentElement.lang).toBe('de');
    expect(localStorage.getItem('pq:language')).toBe('de');
    expect(screen.getAllByRole('combobox', { name: 'Farbschema' })).toHaveLength(2);
    expect(translate('Join race')).toBe('Rennen beitreten');
    expect(translateError('NAME_TAKEN', 'English error')).toBe('Dieser Name ist bereits vergeben.');
    expect(translateError(undefined, 'Quiz not found.')).toBe('Quiz nicht gefunden.');
    expect(formatPoints(1234)).toBe('1.234');
    expect(formatSeconds(1500)).toBe('1,5 s');
    expect(ordinal(2)).toBe('2.');
    expect(formatDateTime('2024-01-02T12:00:00Z')).toContain('2024');
  });

  it('synchronizes language changes from other tabs', () => {
    render(<ThemeSelect />);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'pq:language', newValue: 'de' }));
    });
    expect(screen.getByRole('combobox', { name: 'Sprache' })).toHaveValue('de');
    expect(document.documentElement.lang).toBe('de');
  });
});
