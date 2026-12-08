import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { pinSchema } from '@power-quiz/shared';
import { Button } from '../../design/Button';
import { TextField } from '../../design/Field';
import { RaceScene } from '../../design/Scenery';
import { Icon } from '../../design/sprites/Sprites';
import { Logo } from '../../design/Widgets';
import { ThemeSelect } from '../../design/ThemeSelect';
import { useTranslation } from '../../lib/i18n';

export function PinForm({ initialError }: { initialError?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>(initialError);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = pinSchema.safeParse(pin);
    if (!parsed.success) {
      setError('Enter the 6-digit PIN shown on the big screen.');
      return;
    }
    navigate(`/join/${parsed.data}`);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TextField
        label={t('Race PIN')}
        name="pin"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        placeholder="000000"
        value={pin}
        onChange={(event) => {
          setPin(event.target.value.replace(/\D/g, ''));
          setError(undefined);
        }}
        error={error === 'Enter the 6-digit PIN shown on the big screen.' ? t(error) : error}
        className="pin-input"
      />
      <Button type="submit" size="lg" icon="play">
        {t('Join race')}
      </Button>
    </form>
  );
}

export function Landing() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <div className="landing-page flex min-h-dvh flex-col">
      <header className="landing-header">
        <Link to="/" aria-label={t('Power Quiz home')}>
          <Logo />
        </Link>
        <div className="flex items-center gap-4">
          <p className="hidden items-center gap-2 text-sm font-semibold text-sky sm:flex">
            <Icon name="trophy" size={1.5} />
            {t('A quiz. A race. A good time.')}
          </p>
          <ThemeSelect />
        </div>
      </header>
      <main className="landing-layout flex-1">
        <div className="landing-intro">
          <h1 className="landing-title">
            {t('Ready, set,')} <span>{t('quiz!')}</span>
          </h1>
          <p className="landing-copy">
            {t('The pixel-kart quiz race. Answer fast, overtake your friends and drive home the trophy!')}
          </p>
        </div>
        <div className="landing-actions">
          <section className="game-panel join-ticket" aria-labelledby="join-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="join-heading">{t('Join a race')}</h2>
              <Icon name="flag" size={2.2} className="text-sky" />
            </div>
            <p className="mb-6 text-sm leading-relaxed text-mist">
              {t('Your starting line is right here. Enter the PIN from the big screen.')}
            </p>
            <PinForm />
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-mist">
              <Icon name="check" size={1} className="text-leaf" />
              {t('No account needed. Just your game face.')}
            </p>
          </section>
          <section className="host-entry" aria-labelledby="host-heading">
            <h2 id="host-heading" className="font-display text-2xl font-bold">
              {t('Running the show?')}
            </h2>
            <p className="mb-4 mt-2 text-sm leading-relaxed text-mist">
              {t(
                'Build quizzes, put the big screen on the projector and lead the race. Players join with their phones.',
              )}
            </p>
            <Button
              variant="secondary"
              icon="flag"
              className="w-[calc(100%-8px)]"
              onClick={() => navigate('/host')}
            >
              {t('Host a quiz')}
            </Button>
          </section>
        </div>
        <div className="landing-circuit">
          <RaceScene />
          <ol className="race-steps" aria-label={t('How to race')}>
            <li>
              <Icon name="tire" size={1.4} /> {t('Pick your kart')}
            </li>
            <li>
              <Icon name="bolt" size={1.4} /> {t('Answer fast')}
            </li>
            <li>
              <Icon name="trophy" size={1.4} /> {t('Chase the podium')}
            </li>
          </ol>
        </div>
      </main>
      <footer className="landing-footer">
        {t('Made for friendly competition. Bring your team, your class, or your whole crew.')}
      </footer>
    </div>
  );
}
