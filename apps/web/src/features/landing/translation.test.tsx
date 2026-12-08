import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { Spinner, TimerBar, TrafficLight } from '../../design/Widgets';
import { DogReferee, Kart } from '../../design/sprites/Sprites';
import { setLocale } from '../../lib/i18n';
import { Landing } from './Landing';
import { NotFound } from './NotFound';

afterEach(() => {
  act(() => setLocale('en'));
});

describe('shared translations', () => {
  it('updates the landing page and validation when the language changes', async () => {
    act(() => setLocale('en'));
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Join race' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the 6-digit PIN');

    act(() => setLocale('de'));
    expect(screen.getByLabelText('Power Quiz Startseite')).toBeInTheDocument();
    expect(screen.getByLabelText('Renn-PIN')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Gib die sechsstellige PIN');
    expect(screen.getByRole('button', { name: 'Rennen beitreten' })).toBeInTheDocument();
  });

  it('localizes shared defaults but preserves supplied sprite titles', () => {
    act(() => setLocale('de'));
    render(
      <>
        <Spinner />
        <TimerBar remainingMs={5000} totalMs={10000} />
        <TrafficLight state="go" />
        <Kart kart={{ color: 'red', model: 'rocket' }} />
        <Kart kart={{ color: 'blue', model: 'classic' }} title="Ada's kart" />
        <DogReferee />
      </>,
    );
    expect(screen.getByText('Laden…')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Verbleibende Zeit' })).toBeInTheDocument();
    expect(screen.getByText('Los!')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Kart: Rakete, Rot' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: "Ada's kart" })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Hunde-Schiedsrichter mit karierter Zielflagge' })).toBeInTheDocument();
  });

  it('translates the not-found screen', () => {
    act(() => setLocale('de'));
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Falsch abgebogen!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zurück zum Start' })).toHaveAttribute('href', '/');
  });
});
