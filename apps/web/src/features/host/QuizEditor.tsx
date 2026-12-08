import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { LIMITS, TIME_LIMIT_CHOICES_SEC, type Question, type Quiz, type QuizInput } from '@power-quiz/shared';
import { answerStyle } from '../../design/answers';
import { Button } from '../../design/Button';
import { FieldError, SelectField, TextAreaField, TextField } from '../../design/Field';
import { Heading, Notice, Panel } from '../../design/Panel';
import { Icon } from '../../design/sprites/Sprites';
import type { IconName } from '../../design/sprites/icons';
import { Spinner } from '../../design/Widgets';
import { localizeApiError } from '../../lib/api';
import { cx } from '../../lib/cx';
import { useTranslation } from '../../lib/i18n';
import { useQuiz, useSaveQuiz, useStartSession } from '../../lib/queries';
import {
  changeQuestionType,
  duplicateQuestion,
  emptyDraft,
  moveItem,
  newMcQuestion,
  newOpenQuestion,
  newOption,
  toDraft,
  validateDraft,
  type DraftErrors,
} from './editorModel';

function IconButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-mist transition-colors hover:bg-sky-soft hover:text-sky disabled:opacity-30"
    >
      <Icon name={icon} size={2} />
    </button>
  );
}

function TypeToggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cx(
        'min-h-11 rounded-lg px-3 py-2 text-sm font-bold transition-colors',
        active ? 'bg-sun text-on-accent' : 'bg-surface text-mist hover:text-sky',
      )}
    >
      {children}
    </button>
  );
}

interface QuestionCardProps {
  question: Question;
  index: number;
  total: number;
  errors: DraftErrors;
  onChange: (updater: (question: Question) => Question) => void;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function QuestionCard({
  question,
  index,
  total,
  errors,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: QuestionCardProps) {
  const { t } = useTranslation();
  const error = (field: string) => errors[`question:${question.id}:${field}`];
  return (
    <Panel aria-label={t('Question {number}', { number: index + 1 })}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="font-display text-3xl font-bold text-sky">Q{index + 1}</span>
        <div role="radiogroup" aria-label={t('Question type')} className="flex rounded-xl bg-surface p-1">
          <TypeToggle
            active={question.type === 'mc'}
            onClick={() => onChange((q) => changeQuestionType(q, 'mc'))}
          >
            {t('Multiple choice')}
          </TypeToggle>
          <TypeToggle
            active={question.type === 'open'}
            onClick={() => onChange((q) => changeQuestionType(q, 'open'))}
          >
            {t('Open')}
          </TypeToggle>
        </div>
        <SelectField
          aria-label={t('Time limit')}
          className="w-28"
          value={question.timeLimitSec}
          onChange={(event) => onChange((q) => ({ ...q, timeLimitSec: Number(event.target.value) }))}
        >
          {TIME_LIMIT_CHOICES_SEC.map((seconds) => (
            <option key={seconds} value={seconds}>
              {t('{seconds} s', { seconds })}
            </option>
          ))}
        </SelectField>
        <div className="ml-auto flex">
          <IconButton icon="arrowUp" label={t('Move up')} disabled={index === 0} onClick={() => onMove(-1)} />
          <IconButton
            icon="arrowDown"
            label={t('Move down')}
            disabled={index === total - 1}
            onClick={() => onMove(1)}
          />
          <IconButton icon="copy" label={t('Duplicate question')} onClick={onDuplicate} />
          <IconButton icon="trash" label={t('Delete question')} onClick={onRemove} />
        </div>
      </div>

      <TextAreaField
        label={t('Question')}
        hint={`${question.text.length}/${LIMITS.questionTextMax}`}
        rows={2}
        maxLength={LIMITS.questionTextMax}
        value={question.text}
        placeholder={t('Type your question…')}
        error={error('text') ? t(error('text')!) : undefined}
        onChange={(event) => onChange((q) => ({ ...q, text: event.target.value }))}
      />

      {question.type === 'mc' ? (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-mist">
            {t('Answers – tap')}{' '}
            <Icon name="check" size={1.4} className="inline" />{' '}
            {t('to mark the correct one. Empty answers are skipped.')}
          </p>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {question.options.map((option, optionIndex) => {
              const style = answerStyle(optionIndex);
              const correct = option.id === question.correctOptionId;
              const optionError = errors[`option:${option.id}`];
              return (
                <div key={option.id}>
                  <div
                    className={cx(
                      'px-frame m-1 flex items-center gap-2 p-2',
                      style.className,
                      correct && '[--px-color:var(--color-lime)]',
                    )}
                  >
                    <Icon name={style.icon} size={2.4} />
                    <input
                      aria-label={t('Answer {label}', { label: style.label })}
                      value={option.text}
                      maxLength={LIMITS.optionTextMax}
                      placeholder={
                        optionIndex >= LIMITS.optionsMin
                          ? t('Answer {label} (optional)', { label: style.label })
                          : t('Answer {label}', { label: style.label })
                      }
                      className="min-w-0 flex-1 rounded-lg bg-panel px-2 py-2 text-base text-ink placeholder:text-mist"
                      onChange={(event) =>
                        onChange((q) =>
                          q.type === 'mc'
                            ? {
                                ...q,
                                options: q.options.map((o) =>
                                  o.id === option.id ? { ...o, text: event.target.value } : o,
                                ),
                              }
                            : q,
                        )
                      }
                    />
                    <button
                      type="button"
                      aria-pressed={correct}
                      aria-label={t('Mark answer {label} as correct', { label: style.label })}
                      title={t('Correct answer')}
                      onClick={() =>
                        onChange((q) => (q.type === 'mc' ? { ...q, correctOptionId: option.id } : q))
                      }
                      className={cx(
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                        correct
                          ? 'bg-leaf text-panel'
                          : 'bg-panel text-mist hover:bg-lime-soft hover:text-leaf',
                      )}
                    >
                      <Icon name="check" size={2} />
                    </button>
                    {question.options.length > LIMITS.optionsMin && (
                      <button
                        type="button"
                        aria-label={t('Remove answer {label}', { label: style.label })}
                        title={t('Remove answer')}
                        onClick={() =>
                          onChange((q) => {
                            if (q.type !== 'mc') return q;
                            const options = q.options.filter((o) => o.id !== option.id);
                            const correctOptionId =
                              q.correctOptionId === option.id ? (options[0]?.id ?? '') : q.correctOptionId;
                            return { ...q, options, correctOptionId };
                          })
                        }
                        className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-panel"
                      >
                        <Icon name="cross" size={1.6} />
                      </button>
                    )}
                  </div>
                  <FieldError>{optionError ? t(optionError) : undefined}</FieldError>
                </div>
              );
            })}
          </div>
          {question.options.length < LIMITS.optionsMax && (
            <Button
              variant="ghost"
              size="sm"
              icon="plus"
              onClick={() =>
                onChange((q) => (q.type === 'mc' ? { ...q, options: [...q.options, newOption()] } : q))
              }
            >
              {t('Add answer')}
            </Button>
          )}
          <FieldError>
            {error('options') ?? error('correctOptionId')
              ? t((error('options') ?? error('correctOptionId'))!)
              : undefined}
          </FieldError>
        </div>
      ) : (
        <p className="mt-4 text-mist">
          {t(
            'Players type a short answer (up to {max} characters). Open questions aren’t scored – the answers appear anonymously on the big screen for discussion.',
            { max: LIMITS.openAnswerMax },
          )}
        </p>
      )}
    </Panel>
  );
}

function QuizEditor({ quizId, initial }: { quizId?: string; initial: QuizInput }) {
  const navigate = useNavigate();
  const location = useLocation();
  const save = useSaveQuiz();
  const start = useStartSession();
  const { t } = useTranslation();
  const [draft, setDraft] = useState<QuizInput>(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(() =>
    (location.state as { saved?: boolean } | null)?.saved
      ? { tone: 'success', text: t('Quiz saved!') }
      : null,
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (updater: (current: QuizInput) => QuizInput) => {
    setDraft(updater);
    setDirty(true);
    setMessage(null);
  };
  const updateQuestions = (updater: (questions: Question[]) => Question[]) =>
    update((current) => ({ ...current, questions: updater(current.questions) }));

  const persist = async (): Promise<Quiz | null> => {
    const { data, errors: found } = validateDraft(draft);
    setErrors(found);
    if (!data) {
      setMessage({ tone: 'error', text: t('Almost there – please fix the highlighted fields.') });
      return null;
    }
    try {
      const saved = await save.mutateAsync({ id: quizId, input: data });
      setDraft(toDraft(saved));
      setDirty(false);
      if (!quizId) {
        navigate(`/host/quizzes/${saved.id}`, { replace: true, state: { saved: true } });
      } else {
        setMessage({ tone: 'success', text: t('Quiz saved!') });
      }
      return saved;
    } catch (error) {
      setMessage({ tone: 'error', text: localizeApiError(error, 'Saving failed.') });
      return null;
    }
  };

  const startRace = async () => {
    const saved = dirty || !quizId ? await persist() : { id: quizId };
    if (!saved) return;
    start.mutate(saved.id, {
      onSuccess: ({ sessionId }) => navigate(`/host/live/${sessionId}`),
      onError: (error) =>
        setMessage({ tone: 'error', text: localizeApiError(error, 'Starting failed.') }),
    });
  };

  const busy = save.isPending || start.isPending;

  return (
    <div className="flex flex-col gap-6 pb-28">
      <div className="flex flex-wrap items-center gap-4">
        <Link to="/host" className="inline-flex items-center gap-2 text-mist hover:text-sky">
          <Icon name="back" size={1.6} /> {t('Quizzes')}
        </Link>
        <Heading className="text-3xl sm:text-4xl">{quizId ? t('Edit quiz') : t('New quiz')}</Heading>
      </div>

      <Panel>
        <div className="grid gap-4">
          <TextField
            label={t('Title')}
            value={draft.title}
            maxLength={LIMITS.quizTitleMax}
            placeholder={t('e.g. Friday team quiz')}
            error={errors.title ? t(errors.title) : undefined}
            onChange={(event) => update((current) => ({ ...current, title: event.target.value }))}
          />
          <TextAreaField
            label={t('Description (optional)')}
            rows={2}
            value={draft.description}
            maxLength={LIMITS.quizDescriptionMax}
            error={errors.description ? t(errors.description) : undefined}
            onChange={(event) => update((current) => ({ ...current, description: event.target.value }))}
          />
        </div>
      </Panel>

      {draft.questions.map((question, index) => (
        <QuestionCard
          key={question.id}
          question={question}
          index={index}
          total={draft.questions.length}
          errors={errors}
          onChange={(updater) =>
            updateQuestions((questions) => questions.map((q) => (q.id === question.id ? updater(q) : q)))
          }
          onMove={(delta) => updateQuestions((questions) => moveItem(questions, index, index + delta))}
          onDuplicate={() =>
            updateQuestions((questions) => {
              const next = [...questions];
              next.splice(index + 1, 0, duplicateQuestion(question));
              return next;
            })
          }
          onRemove={() => updateQuestions((questions) => questions.filter((q) => q.id !== question.id))}
        />
      ))}

      {draft.questions.length === 0 && <Notice>{t('No questions yet – add your first one below.')}</Notice>}
      <FieldError>{errors.questions ? t(errors.questions) : undefined}</FieldError>

      {draft.questions.length < LIMITS.questionsPerQuizMax && (
        <div className="flex flex-wrap gap-1">
          <Button
            variant="secondary"
            icon="plus"
            onClick={() => updateQuestions((questions) => [...questions, newMcQuestion()])}
          >
            {t('Multiple choice question')}
          </Button>
          <Button
            variant="secondary"
            icon="plus"
            onClick={() => updateQuestions((questions) => [...questions, newOpenQuestion()])}
          >
            {t('Open question')}
          </Button>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            {message ? (
              <span className={cx('font-bold', message.tone === 'error' ? 'text-flame' : 'text-leaf')}>
                {message.text}
              </span>
            ) : (
              <span className="text-sm text-mist">
                {draft.questions.length === 1
                  ? `1 ${t('question')}`
                  : `${draft.questions.length} ${t('questions')}`}
                {dirty ? ` ${t('· unsaved changes')}` : ''}
              </span>
            )}
          </div>
          <Button variant="secondary" icon="download" onClick={() => void persist()} disabled={busy}>
            {save.isPending ? t('Saving…') : t('Save')}
          </Button>
          <Button
            icon="play"
            onClick={() => void startRace()}
            disabled={busy || draft.questions.length === 0}
          >
            {start.isPending ? t('Starting…') : t('Start race')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function QuizEditorPage() {
  const { quizId } = useParams();
  const quiz = useQuiz(quizId);
  const { t } = useTranslation();
  if (quizId && quiz.isPending) return <Spinner />;
  if (quizId && quiz.isError)
    return (
      <Notice tone="error">
        {t('Could not load this quiz: {error}', {
          error: localizeApiError(quiz.error, 'Loading failed.'),
        })}
      </Notice>
    );
  const initial = quizId && quiz.data ? toDraft(quiz.data) : emptyDraft();
  return <QuizEditor key={quizId ?? 'new'} quizId={quizId} initial={initial} />;
}
