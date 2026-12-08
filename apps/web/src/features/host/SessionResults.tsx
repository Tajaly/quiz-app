import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { QuestionAnswersRecord, SessionDetail } from '@power-quiz/shared';
import { answerStyle } from '../../design/answers';
import { Button } from '../../design/Button';
import { Badge, Heading, Notice, Panel } from '../../design/Panel';
import { Icon, Kart } from '../../design/sprites/Sprites';
import { Spinner } from '../../design/Widgets';
import { localizeApiError, useApi } from '../../lib/api';
import { cx } from '../../lib/cx';
import { formatDateTime, formatPoints, formatSeconds, percent } from '../../lib/format';
import { useTranslation } from '../../lib/i18n';
import { useDeleteSession, useSessionDetail } from '../../lib/queries';

function QuestionBreakdown({ detail, index }: { detail: SessionDetail; index: number }) {
  const { t } = useTranslation();
  const question = detail.session.questions[index];
  const stat = detail.session.questionStats.find((candidate) => candidate.questionIndex === index);
  const answers: QuestionAnswersRecord | undefined = detail.answers.find(
    (record) => record.questionIndex === index,
  );
  if (!question) return null;
  return (
    <Panel>
      <p className="font-pixel text-[10px] uppercase text-mist">
        Q{index + 1} · {question.type === 'mc' ? t('Multiple choice') : t('Open question')}
      </p>
      <h3 className="mt-2 text-xl font-bold">{question.text}</h3>
      {!stat ? (
        <p className="mt-3 text-mist">{t('Not played – the race ended before this question.')}</p>
      ) : question.type === 'mc' ? (
        <div className="mt-4 grid gap-2">
          {question.options.map((option, optionIndex) => {
            const count = stat.distribution?.find((entry) => entry.optionId === option.id)?.count ?? 0;
            const share = percent(count, stat.answeredCount);
            const correct = option.id === question.correctOptionId;
            const style = answerStyle(optionIndex);
            return (
              <div key={option.id} className="flex items-center gap-3">
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center', style.className)}>
                  <Icon name={style.icon} size={1.8} />
                </span>
                <div className="relative min-h-9 min-w-0 flex-1 overflow-hidden rounded-lg bg-surface">
                  <div
                    className="absolute inset-y-0 left-0"
                    style={{ width: `${share}%`, backgroundColor: style.barColor }}
                  />
                  <span className="relative z-10 flex min-h-9 items-center gap-2 break-words px-3 py-1 font-bold text-ink">
                    {option.text}{' '}
                    {correct && (
                      <Icon
                        name="check"
                        size={1.6}
                        className="shrink-0 text-leaf"
                        title={t('Correct')}
                      />
                    )}
                  </span>
                </div>
                <span className="w-24 text-right tabular-nums">
                  {count} · {share}%
                </span>
              </div>
            );
          })}
          <p className="mt-2 text-sm text-mist">
            {percent(stat.correctCount ?? 0, stat.answeredCount)}% {t('correct')} ·{' '}
            {stat.answeredCount === 1
              ? `1 ${t('answer')}`
              : t('{count} answers', { count: stat.answeredCount })}
            {stat.avgResponseMs !== null && ` ${t('· avg {time}', { time: formatSeconds(stat.avgResponseMs) })}`}
          </p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {(answers?.answers ?? []).map((answer) => (
            <li
              key={answer.playerId}
              className={cx('rounded-xl bg-surface p-3', answer.hidden && 'text-mist')}
            >
              <p className="text-sm font-bold text-sky-dark">{answer.nickname}</p>
              <p className="break-words">{answer.text}</p>
              {answer.hidden && <p className="text-xs text-mist">{t('Hidden on the big screen')}</p>}
            </li>
          ))}
          {(answers?.answers.length ?? 0) === 0 && <li className="text-mist">{t('No answers.')}</li>}
        </ul>
      )}
    </Panel>
  );
}

export function SessionResultsPage() {
  const { sessionId = '' } = useParams();
  const detail = useSessionDetail(sessionId);
  const remove = useDeleteSession();
  const api = useApi();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);

  if (detail.isPending) return <Spinner />;
  if (detail.isError)
    return (
      <Notice tone="error">
        {t('Could not load these results: {error}', {
          error: localizeApiError(detail.error, 'Loading failed.'),
        })}
      </Notice>
    );
  const { session } = detail.data;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/host/history" className="inline-flex items-center gap-2 text-mist hover:text-sky">
        <Icon name="back" size={1.6} /> {t('Past races')}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Heading className="text-3xl sm:text-4xl">{session.quizTitle}</Heading>
          <div className="mt-3 flex flex-wrap gap-1">
            <Badge>{formatDateTime(session.startedAt)}</Badge>
            <Badge>
              {session.players.length === 1
                ? t('1 racer')
                : t('{count} racers', { count: session.players.length })}
            </Badge>
            <Badge>
              {session.status === 'completed'
                ? t('Finished')
                : session.status === 'live'
                  ? t('Live')
                  : t('Ended early')}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button
            icon="download"
            onClick={() => {
              setError(null);
              api.downloadResultsCsv(session.id).catch((downloadError: unknown) => {
                setError(localizeApiError(downloadError, 'Download failed.'));
              });
            }}
          >
            {t('Download CSV')}
          </Button>
          <Button
            variant="ghost"
            icon="trash"
            disabled={remove.isPending}
            onClick={() => {
              if (!window.confirm(t('Delete these race results permanently?'))) return;
              remove.mutate(session.id, { onSuccess: () => navigate('/host/history') });
            }}
          >
            {t('Delete')}
          </Button>
        </div>
      </div>
      {error && <Notice tone="error">{error}</Notice>}

      <Panel title={t('Hitlist')}>
        {session.players.length === 0 ? (
          <p className="text-mist">{t('Nobody joined this race.')}</p>
        ) : (
          <ol className="grid gap-2">
            {session.players.map((player) => (
              <li
                key={player.playerId}
                className={cx(
                  'flex items-center gap-2 rounded-xl px-3 py-3 sm:gap-3',
                  player.rank === 1 ? 'bg-sun-soft' : player.rank <= 3 ? 'bg-sky-soft' : 'bg-surface',
                )}
              >
                <span className="w-7 shrink-0 font-pixel text-xs">{player.rank}.</span>
                <Kart kart={player.kart} scale={1.5} className="shrink-0" title={false} />
                <span className="min-w-0 flex-1 truncate font-bold sm:text-lg">{player.nickname}</span>
                <span className="hidden text-sm sm:inline">
                  {player.correctCount === 1
                    ? t('1 correct')
                    : t('{count} correct', { count: player.correctCount })}
                </span>
                <span className="w-20 shrink-0 text-right font-pixel text-xs">
                  {formatPoints(player.score)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <h2 className="font-display text-3xl font-bold text-ink">{t('Question by question')}</h2>
      {session.questions.map((question, index) => (
        <QuestionBreakdown key={question.id} detail={detail.data} index={index} />
      ))}
    </div>
  );
}
