import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { QuizSummary } from '@power-quiz/shared';
import { Button } from '../../design/Button';
import { Badge, Heading, Notice, Panel } from '../../design/Panel';
import { Icon, Kart } from '../../design/sprites/Sprites';
import { Spinner } from '../../design/Widgets';
import { localizeApiError } from '../../lib/api';
import { formatDateTime, formatPin } from '../../lib/format';
import { useTranslation } from '../../lib/i18n';
import {
  useDeleteQuiz,
  useDuplicateQuiz,
  useLiveSessions,
  useQuizzes,
  useSaveQuiz,
  useStartSession,
} from '../../lib/queries';
import { sampleQuiz } from './sampleQuiz';

const PHASE_LABELS: Record<string, string> = {
  lobby: 'Waiting for racers',
  countdown: 'Starting',
  question: 'Question open',
  reveal: 'Showing answers',
  scoreboard: 'Standings',
  final: 'Podium',
  ended: 'Finished',
};

function LiveRaces() {
  const live = useLiveSessions();
  const navigate = useNavigate();
  const { t } = useTranslation();
  if (!live.data?.length) return null;
  return (
    <Panel title={t('Live now')}>
      <ul className="grid gap-2">
        {live.data.map((race) => (
          <li
            key={race.sessionId}
            className="flex flex-wrap items-center gap-3 rounded-xl bg-sky-soft px-4 py-3"
          >
            <span className="h-3 w-3 animate-blink rounded-full bg-leaf" aria-hidden />
            <span className="flex-1 text-lg font-bold">{race.quizTitle}</span>
            <Badge>PIN {formatPin(race.pin)}</Badge>
            <Badge>
              {race.playerCount === 1 ? t('1 racer') : t('{count} racers', { count: race.playerCount })}
            </Badge>
            <Badge>{t(PHASE_LABELS[race.phase] ?? race.phase)}</Badge>
            <Button size="sm" icon="fullscreen" onClick={() => navigate(`/host/live/${race.sessionId}`)}>
              {t('Open big screen')}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function QuizCard({ quiz }: { quiz: QuizSummary }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const start = useStartSession();
  const duplicate = useDuplicateQuiz();
  const remove = useDeleteQuiz();
  const [error, setError] = useState<string | null>(null);

  const startRace = () => {
    setError(null);
    start.mutate(quiz.id, {
      onSuccess: ({ sessionId }) => navigate(`/host/live/${sessionId}`),
      onError: (startError) => setError(localizeApiError(startError, 'Starting failed.')),
    });
  };

  return (
    <li className="game-panel flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <Icon name="flag" size={2.5} className="mt-1 shrink-0 text-sky" />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-xl font-bold leading-tight">{quiz.title}</h3>
          {quiz.description && <p className="mt-1 line-clamp-2 text-mist">{quiz.description}</p>}
        </div>
      </div>
      <p className="text-sm text-mist">
        {quiz.questionCount === 1
          ? `1 ${t('question')}`
          : `${quiz.questionCount} ${t('questions')}`} · {t('updated')}{' '}
        {formatDateTime(quiz.updatedAt)}
      </p>
      {error && <Notice tone="error">{t(error)}</Notice>}
      <div className="mt-auto flex flex-wrap gap-1">
        <Button
          size="sm"
          icon="play"
          onClick={startRace}
          disabled={start.isPending || quiz.questionCount === 0}
        >
          {start.isPending ? t('Starting…') : t('Start race')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon="pencil"
          onClick={() => navigate(`/host/quizzes/${quiz.id}`)}
        >
          {t('Edit')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon="copy"
          aria-label={t('Duplicate {title}', { title: quiz.title })}
          onClick={() => duplicate.mutate(quiz.id)}
          disabled={duplicate.isPending}
        >
          {t('Copy')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon="trash"
          aria-label={t('Delete {title}', { title: quiz.title })}
          onClick={() => {
            if (
              window.confirm(
                t('Delete “{title}”? Past race results are kept.', { title: quiz.title }),
              )
            )
              remove.mutate(quiz.id);
          }}
          disabled={remove.isPending}
        >
          {t('Delete')}
        </Button>
      </div>
    </li>
  );
}

export function Dashboard() {
  const quizzes = useQuizzes();
  const save = useSaveQuiz();
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading className="text-4xl sm:text-5xl">{t('Your quizzes')}</Heading>
        <div className="flex flex-wrap gap-1">
          <Button
            variant="secondary"
            icon="star"
            disabled={save.isPending}
            onClick={() => save.mutate({ input: sampleQuiz() })}
          >
            {t('Add sample quiz')}
          </Button>
          <Button icon="plus" onClick={() => navigate('/host/quizzes/new')}>
            {t('New quiz')}
          </Button>
        </div>
      </div>

      <LiveRaces />

      {quizzes.isPending ? (
        <Spinner />
      ) : quizzes.isError ? (
        <Notice tone="error">
          {t('Could not load your quizzes: {error}', {
            error: localizeApiError(quizzes.error, 'Loading failed.'),
          })}
        </Notice>
      ) : quizzes.data.length === 0 ? (
        <Panel className="flex flex-col items-center gap-4 py-10 text-center">
          <Kart kart={{ model: 'classic', color: 'yellow' }} scale={6} className="animate-bob" />
          <p className="font-display text-3xl font-bold text-sky-dark">{t('The garage is empty')}</p>
          <p className="max-w-md text-lg text-mist">
            {t('Create your first quiz, or add the sample quiz to take Power Quiz for a test drive.')}
          </p>
          <div className="flex flex-wrap justify-center gap-1">
            <Button icon="plus" onClick={() => navigate('/host/quizzes/new')}>
              {t('New quiz')}
            </Button>
            <Button variant="secondary" icon="star" onClick={() => save.mutate({ input: sampleQuiz() })}>
              {t('Add sample quiz')}
            </Button>
          </div>
        </Panel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {quizzes.data.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} />
          ))}
        </ul>
      )}

      <p className="text-center text-sm text-mist">
        {t('Looking for results of earlier races?')}{' '}
        <Link to="/host/history" className="text-sky underline underline-offset-4">
          {t('Open past races')}
        </Link>
      </p>
    </div>
  );
}
