import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  LIMITS,
  type AckResponse,
  type AnswerPayload,
  type PlayerView,
  type QuestionPublic,
  type SelectPayload,
} from '@power-quiz/shared';
import { answerStyle } from '../../design/answers';
import { Button } from '../../design/Button';
import { TextField } from '../../design/Field';
import { Notice } from '../../design/Panel';
import { StartingLine } from '../../design/Scenery';
import { Icon, Kart } from '../../design/sprites/Sprites';
import { Confetti, TimerBar, TrafficLight, lightStateFor } from '../../design/Widgets';
import { ThemeSelect } from '../../design/ThemeSelect';
import { cx } from '../../lib/cx';
import { formatPoints, ordinal } from '../../lib/format';
import { translateError, useTranslation } from '../../lib/i18n';
import { useRemainingMs, type Timed } from '../../lib/socket';

type Select = (payload: SelectPayload) => Promise<AckResponse>;
type Answer = (payload: AnswerPayload) => Promise<AckResponse>;

export function PlayerHeader({ view, online }: { view: PlayerView; online: boolean }) {
  const { t, locale } = useTranslation();
  // Until the first answers are scored, ranks only reflect join order.
  const showRank =
    view.me.rank > 0 &&
    view.phase !== 'lobby' &&
    !(view.questionIndex === 0 && (view.phase === 'countdown' || view.phase === 'question'));
  return (
    <header className="race-header sticky top-0 z-20">
      <div className="mx-auto flex max-w-lg flex-wrap items-center gap-3 px-4 py-3">
        <Kart kart={view.me.kart} scale={2} title={false} />
        <div className="min-w-20 flex-1">
          <p className="truncate text-lg font-bold leading-tight">{view.me.nickname}</p>
          <p className="truncate text-xs text-mist">{view.quizTitle}</p>
        </div>
        <div className="text-right">
          <p className="font-pixel text-sm text-sun-dark">{points(view.me.score, locale)}</p>
          {showRank && (
            <p className="text-xs text-mist">{t('{rank} place', { rank: rank(view.me.rank, locale) })}</p>
          )}
        </div>
        <ThemeSelect />
      </div>
      {!online && (
        <p role="status" className="bg-flame-soft px-3 py-2 text-center text-sm font-bold text-flame-dark">
          {t('Connection lost – reconnecting…')}
        </p>
      )}
    </header>
  );
}

function points(value: number, locale: string) {
  return locale === 'de' ? value.toLocaleString('de-DE') : formatPoints(value);
}

function rank(value: number, locale: string) {
  return locale === 'de' ? `${value}.` : ordinal(value);
}

function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6', className)}>
      {children}
    </div>
  );
}

function QuestionLabel({ view }: { view: PlayerView }) {
  const { t } = useTranslation();
  return (
    <p className="font-pixel text-[10px] uppercase tracking-wide text-mist">
      {t('Question {number} of {count}', { number: view.questionIndex + 1, count: view.questionCount })}
    </p>
  );
}

function Lobby({ view }: { view: PlayerView }) {
  const { t } = useTranslation();
  return (
    <Screen className="items-center justify-center text-center">
      <p className="font-display text-4xl font-bold text-sky-dark">{t('You’re on the grid!')}</p>
      <div className="kart-showcase flex w-full flex-col items-center px-5 pt-8">
        <div className="animate-bob py-4">
          <Kart kart={view.me.kart} scale={8} className="max-w-full" title={false} />
        </div>
        <StartingLine className="mb-6" />
      </div>
      <p className="text-3xl font-bold">{view.me.nickname}</p>
      <p className="text-lg text-mist">{t('Look at the big screen – the host starts the race soon.')}</p>
      <p className="rounded-full bg-lime-soft px-4 py-2 text-sm font-bold text-leaf">
        {t(view.playerCount === 1 ? '{count} racer ready' : '{count} racers ready', {
          count: view.playerCount,
        })}
      </p>
    </Screen>
  );
}

function Countdown({ timed }: { timed: Timed<PlayerView> }) {
  const { view } = timed;
  const remaining = useRemainingMs(view.countdown, timed.receivedAt);
  return (
    <Screen className="items-center justify-center text-center">
      <QuestionLabel view={view} />
      <TrafficLight state={lightStateFor(remaining)} size="md" />
      {view.question && <p className="text-2xl font-bold leading-snug">{view.question.text}</p>}
    </Screen>
  );
}

function OptionButton({
  question,
  index,
  selected,
  disabled,
  onPick,
}: {
  question: QuestionPublic;
  index: number;
  selected: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const option = question.options?.[index];
  const style = answerStyle(index);
  if (!option) return null;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-pressed={selected}
      className={cx(
        'answer-button px-frame-raised m-1 flex min-h-20 items-center gap-3 px-4 py-3 text-left text-xl font-bold transition-transform active:translate-y-0.5',
        style.className,
        disabled && !selected && 'opacity-40',
      )}
    >
      <Icon name={style.icon} size={3} />
      <span className="flex-1 break-words">{option.text}</span>
      {selected && <Icon name="check" size={2.5} />}
    </button>
  );
}

function Question({
  timed,
  onSelect,
  onAnswer,
}: {
  timed: Timed<PlayerView>;
  onSelect: Select;
  onAnswer: Answer;
}) {
  const { t } = useTranslation();
  const { view } = timed;
  const question = view.question;
  const remaining = useRemainingMs(view.timer, timed.receivedAt);
  const [pending, setPending] = useState<{ index: number; optionId?: string; text?: string } | null>(null);
  // This phone's latest pick wins over the server's copy while a switch is still on its way.
  const [picked, setPicked] = useState<string | null>(null);
  const pickRequest = useRef(0);
  const [text, setText] = useState('');
  const [error, setError] = useState<{ code?: string; fallback: string } | null>(null);

  // Reset local state whenever a new question starts.
  const [questionIndex, setQuestionIndex] = useState(view.questionIndex);
  if (questionIndex !== view.questionIndex) {
    setQuestionIndex(view.questionIndex);
    setPending(null);
    setPicked(null);
    setText('');
    setError(null);
  }

  if (!question) return null;
  const submitted = view.myAnswer ?? (pending?.index === question.index ? pending : null);
  const selection = submitted ? (submitted.optionId ?? null) : (picked ?? view.selectedOptionId);
  // The server keeps the pick so it still counts if time runs out before the player submits.
  const pickSaved = picked === null || picked === view.selectedOptionId;
  const timeUp = remaining <= 0;
  const locked = !!submitted || timeUp;

  const pick = async (optionId: string) => {
    if (locked || optionId === selection) return;
    const request = ++pickRequest.current;
    setPicked(optionId);
    setError(null);
    const response = await onSelect({ questionIndex: question.index, optionId });
    // Only the latest pick decides; on failure fall back to the pick the server confirmed.
    if (!response.ok && request === pickRequest.current) {
      setPicked(null);
      setError({ code: response.code, fallback: response.error });
    }
  };

  const send = async (payload: AnswerPayload) => {
    setPending({ index: payload.questionIndex, optionId: payload.optionId, text: payload.text });
    setError(null);
    const response = await onAnswer(payload);
    if (!response.ok && response.code !== 'ALREADY_ANSWERED') {
      setPending(null);
      setError({ code: response.code, fallback: response.error });
    }
  };

  const submitText = (event: FormEvent) => {
    event.preventDefault();
    const value = text.replace(/\s+/g, ' ').trim();
    if (!value) {
      setError({ fallback: 'Type an answer first.' });
      return;
    }
    void send({ questionIndex: question.index, text: value });
  };

  return (
    <Screen>
      <QuestionLabel view={view} />
      {view.timer && <TimerBar remainingMs={remaining} totalMs={view.timer.totalMs} />}
      <h2 className="text-2xl font-bold leading-snug">{question.text}</h2>

      {question.type === 'mc' ? (
        <div className="flex flex-col gap-3">
          <div className="grid gap-2">
            {question.options?.map((option, index) => (
              <OptionButton
                key={option.id}
                question={question}
                index={index}
                selected={selection === option.id}
                disabled={locked}
                onPick={() => void pick(option.id)}
              />
            ))}
          </div>
          {!submitted && (
            <Button
              size="lg"
              icon="play"
              disabled={!selection || timeUp}
              onClick={() => {
                if (selection) void send({ questionIndex: question.index, optionId: selection });
              }}
            >
              {t('Submit answer')}
            </Button>
          )}
        </div>
      ) : submitted ? (
        <div className="px-frame m-1 bg-panel p-4 text-xl font-bold text-ink">“{submitted.text}”</div>
      ) : (
        <form onSubmit={submitText} className="flex flex-col gap-3">
          <TextField
            label={t('Your answer')}
            value={text}
            maxLength={LIMITS.openAnswerMax}
            hint={`${text.length}/${LIMITS.openAnswerMax}`}
            onChange={(event) => setText(event.target.value)}
            disabled={timeUp}
            autoComplete="off"
            enterKeyHint="send"
          />
          <Button type="submit" size="lg" icon="play" disabled={timeUp}>
            {t('Submit answer')}
          </Button>
        </form>
      )}

      {error && (
        <Notice tone="error">
          {error.code ? translateError(error.code, error.fallback) : t(error.fallback)}
        </Notice>
      )}
      {submitted ? (
        <p role="status" className="animate-pop text-center text-base font-bold text-leaf">
          {t('Locked in! Waiting for the others…')}
        </p>
      ) : timeUp ? (
        <p className="text-center font-pixel text-sm text-flame">
          {t(selection ? 'Time’s up! Your pick counts.' : 'Time’s up!')}
        </p>
      ) : (
        question.type === 'mc' && (
          <p className="text-center text-sm text-mist">
            {t(
              !selection
                ? 'Tap an answer, then submit it.'
                : pickSaved
                  ? 'You can switch until you submit. If time runs out, your pick counts.'
                  : 'Saving your pick…',
            )}
          </p>
        )
      )}
    </Screen>
  );
}

function Standing({ view }: { view: PlayerView }) {
  const { t, locale } = useTranslation();
  const result = view.result;
  if (!result) return null;
  return (
    <div className="game-panel flex flex-col items-center gap-2 p-6 text-center">
      <p className="font-pixel text-xs text-mist">{t('You’re in')}</p>
      <p className="font-display text-6xl font-bold text-sky-dark">{rank(result.rank, locale)}</p>
      <p className="text-lg">{t('{points} points', { points: points(result.totalScore, locale) })}</p>
      <p className="text-sm text-mist">
        {result.rank === 1
          ? t('You’re leading the race!')
          : result.gapToNext !== null && result.nextNickname
            ? t('{points} points behind {nickname}', {
                points: points(result.gapToNext, locale),
                nickname: result.nextNickname,
              })
            : ''}
      </p>
    </div>
  );
}

function Result({ view }: { view: PlayerView }) {
  const { t, locale } = useTranslation();
  const result = view.result;
  if (!result) return null;
  let card: ReactNode;
  if (result.type === 'open') {
    card = result.answered ? (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-sky-soft p-6 text-center text-sky-dark">
        <Icon name="check" size={5} />
        <p className="font-pixel text-lg">{t('Answer sent!')}</p>
        {result.myAnswer?.text && <p className="text-xl">“{result.myAnswer.text}”</p>}
        <p className="text-sm leading-relaxed">
          {t('Open questions aren’t scored – see what everyone said on the big screen.')}
        </p>
      </div>
    ) : (
      <div className="game-panel flex flex-col items-center gap-3 p-6 text-center">
        <Icon name="clock" size={5} />
        <p className="font-pixel text-lg">{t('No answer this time')}</p>
      </div>
    );
  } else if (result.correct) {
    card = (
      <div className="animate-pop flex flex-col items-center gap-3 rounded-2xl bg-lime p-6 text-center text-on-accent">
        <Icon name="check" size={6} />
        <p className="font-pixel text-xl">{t('Correct!')}</p>
        <p className="font-pixel text-3xl">+{points(result.points, locale)}</p>
      </div>
    );
  } else {
    card = (
      <div
        className={cx(
          'flex flex-col items-center gap-3 rounded-2xl p-6 text-center',
          result.answered ? 'animate-shake bg-flame-soft text-flame-dark' : 'bg-surface-strong',
        )}
      >
        <Icon name={result.answered ? 'cross' : 'clock'} size={6} />
        <p className="font-pixel text-xl">{t(result.answered ? 'Not this time' : 'Time’s up!')}</p>
        {result.correctOption && (
          <p className="text-lg">
            {t('Correct answer:')} <strong>{result.correctOption.text}</strong>
          </p>
        )}
      </div>
    );
  }
  return (
    <Screen className="justify-center">
      <QuestionLabel view={view} />
      {card}
      <Standing view={view} />
    </Screen>
  );
}

function Final({ view }: { view: PlayerView }) {
  const { t, locale } = useTranslation();
  const final = view.final;
  if (!final) return null;
  const podium = final.rank <= 3;
  return (
    <Screen className="items-center justify-center text-center">
      {final.rank === 1 && <Confetti pieces={40} />}
      <p className="font-pixel text-sm text-mist">{t('Race finished')}</p>
      {podium && <Icon name="trophy" size={9} className="animate-pop text-sun" />}
      <p className="font-display text-7xl font-bold text-sky-dark">{rank(final.rank, locale)}</p>
      <p className="text-xl">
        {t(final.totalPlayers === 1 ? 'of {count} racer' : 'of {count} racers', { count: final.totalPlayers })}
      </p>
      <div className="game-panel grid w-full grid-cols-2 gap-2 p-4">
        <div>
          <p className="font-pixel text-lg text-sun-dark">{points(final.score, locale)}</p>
          <p className="text-sm text-mist">{t('points')}</p>
        </div>
        <div>
          <p className="font-pixel text-lg text-sun-dark">{final.correctCount}</p>
          <p className="text-sm text-mist">{t('correct answers')}</p>
        </div>
      </div>
      <ol className="w-full space-y-2 text-left">
        {final.podium.map((player) => (
          <li
            key={player.playerId}
            className={cx(
              'flex items-center gap-3 rounded-xl px-3 py-3',
              player.playerId === view.me.id ? 'bg-sun-soft' : 'bg-panel',
            )}
          >
            <span className="w-8 font-pixel text-sm text-sun-dark">{player.rank}.</span>
            <Kart kart={player.kart} scale={2} title={false} />
            <span className="flex-1 truncate font-bold">{player.nickname}</span>
            <span className="font-pixel text-xs">{points(player.score, locale)}</span>
          </li>
        ))}
      </ol>
      <Link to="/" className="font-pixel text-xs text-sky underline underline-offset-4">
        {t('Back to the start')}
      </Link>
    </Screen>
  );
}

export function PlayerStage({
  timed,
  onSelect,
  onAnswer,
}: {
  timed: Timed<PlayerView>;
  onSelect: Select;
  onAnswer: Answer;
}) {
  const { t } = useTranslation();
  const { view } = timed;
  const announcement =
    view.phase === 'question' && view.question
      ? t('Question {number}: {question}', { number: view.questionIndex + 1, question: view.question.text })
      : view.phase === 'reveal' || view.phase === 'scoreboard'
        ? t('Results for question {number}', { number: view.questionIndex + 1 })
        : view.phase === 'final' || (view.phase === 'ended' && view.final)
          ? t('Race finished')
          : '';
  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <PlayerStageContent timed={timed} onSelect={onSelect} onAnswer={onAnswer} />
    </>
  );
}

function PlayerStageContent({
  timed,
  onSelect,
  onAnswer,
}: {
  timed: Timed<PlayerView>;
  onSelect: Select;
  onAnswer: Answer;
}) {
  const { t } = useTranslation();
  const { view } = timed;
  switch (view.phase) {
    case 'lobby':
      return <Lobby view={view} />;
    case 'countdown':
      return <Countdown timed={timed} />;
    case 'question':
      return <Question timed={timed} onSelect={onSelect} onAnswer={onAnswer} />;
    case 'reveal':
    case 'scoreboard':
      return <Result view={view} />;
    case 'final':
      return <Final view={view} />;
    case 'ended':
      return view.final ? (
        <Final view={view} />
      ) : (
        <Screen className="items-center justify-center text-center">
          <Icon name="flag" size={6} className="text-sun" />
          <p className="font-pixel text-lg">{t('Race cancelled')}</p>
          <p className="text-mist">{t('The host ended the race before it started.')}</p>
          <Link to="/" className="font-pixel text-xs text-sky underline underline-offset-4">
            {t('Back to the start')}
          </Link>
        </Screen>
      );
  }
}
