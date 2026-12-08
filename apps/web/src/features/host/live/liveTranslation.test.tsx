import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HostView } from '@power-quiz/shared';
import { setLocale } from '../../../lib/i18n';
import { LiveScreenPage } from './LiveScreen';
import { RevealStage } from './stages';

const mocks = vi.hoisted(() => ({ host: null as unknown }));
vi.mock('./useHostSession', () => ({ useHostSession: () => mocks.host }));
vi.mock('../RequireHost', () => ({ RequireHost: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('../../../sound/useSound', () => ({
  useSound: () => ({
    unlock: vi.fn(),
    setMusic: vi.fn(),
    play: vi.fn(),
    toggleMuted: vi.fn(),
    muted: false,
  }),
}));

function view(overrides: Partial<HostView> = {}): HostView {
  return {
    sessionId: 'session',
    pin: '123456',
    quizTitle: 'Original quiz',
    phase: 'reveal',
    locked: false,
    questionIndex: 0,
    questionCount: 2,
    playerCount: 2,
    connectedCount: 2,
    players: [],
    question: { index: 0, id: 'q', type: 'open', text: 'Original question', options: null, timeLimitSec: 20 },
    countdown: null,
    timer: null,
    answeredCount: 2,
    reveal: {
      type: 'open',
      answeredCount: 2,
      playerCount: 2,
      answers: [
        { playerId: 'private-id-1', text: 'Visible response', hidden: false },
        { playerId: 'private-id-2', text: 'Secret response', hidden: true },
      ],
    },
    scoreboard: null,
    final: null,
    ...overrides,
  };
}

afterEach(() => {
  setLocale('en');
  vi.useRealTimers();
});

describe('host live translations', () => {
  it('keeps the open-answer wall anonymous and hidden text out of accessible labels in both languages', () => {
    const hide = vi.fn();
    const { container } = render(<RevealStage view={view()} onHide={hide} />);
    expect(screen.getByText('Visible response')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show answer' })).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('Secret response');
    expect(container.innerHTML).not.toContain('private-id');
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
    expect(hide).toHaveBeenCalledWith('private-id-2', false);

    act(() => {
      setLocale('de');
    });
    expect(screen.getByText('Original question')).toBeInTheDocument();
    expect(screen.getByText('Visible response')).toBeInTheDocument();
    expect(screen.getByText('Von der Spielleitung ausgeblendet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Antwort anzeigen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Antwort „Visible response“ ausblenden' })).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('Secret response');
    expect(container.innerHTML).not.toContain('private-id');
  });

  it('announces phase changes without rewriting the announcement on timer ticks', () => {
    vi.useFakeTimers();
    setLocale('de');
    const questionView = view({
      phase: 'question',
      reveal: null,
      timer: { remainingMs: 5000, totalMs: 5000 },
    });
    mocks.host = {
      timed: { view: questionView, receivedAt: performance.now() },
      connection: 'online',
      error: null,
      clearError: vi.fn(),
    };
    const { rerender } = render(
      <MemoryRouter>
        <LiveScreenPage />
      </MemoryRouter>,
    );
    const status = screen.getByText('Frage 1 von 2 ist offen');
    const onMutation = vi.fn();
    const observer = new MutationObserver(onMutation);
    observer.observe(status, { childList: true, characterData: true, subtree: true });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(observer.takeRecords()).toHaveLength(0);
    expect(onMutation).not.toHaveBeenCalled();
    mocks.host = { ...(mocks.host as object), timed: { view: view(), receivedAt: performance.now() } };
    rerender(
      <MemoryRouter>
        <LiveScreenPage />
      </MemoryRouter>,
    );
    expect(status).toHaveTextContent('Antworten auf Frage 1 aufgedeckt');
    observer.disconnect();
  });
});
