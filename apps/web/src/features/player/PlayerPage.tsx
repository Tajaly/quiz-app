import { Link, useParams } from 'react-router';
import { pinSchema } from '@power-quiz/shared';
import { Panel } from '../../design/Panel';
import { RaceScene } from '../../design/Scenery';
import { Logo, Spinner } from '../../design/Widgets';
import { ThemeSelect } from '../../design/ThemeSelect';
import { useTranslation } from '../../lib/i18n';
import { PinForm } from '../landing/Landing';
import { MessageScreen } from '../landing/NotFound';
import { JoinForm } from './JoinForm';
import { PlayerHeader, PlayerStage } from './PlayerStage';
import { usePlayerSession } from './usePlayerSession';

function PinEntry({ error }: { error?: string }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-8">
      <Link to="/" className="self-center" aria-label={t('Power Quiz home')}>
        <Logo />
      </Link>
      <div className="self-end">
        <ThemeSelect />
      </div>
      <Panel title={t('Join a race')}>
        <PinForm initialError={error} />
      </Panel>
      <RaceScene />
    </main>
  );
}

function PlayerGame({ pin }: { pin: string }) {
  const { t } = useTranslation();
  const session = usePlayerSession(pin);

  if (session.status === 'kicked') {
    return (
      <MessageScreen
        icon="cross"
        title={t('Removed from the race')}
        action={
          <Link to="/" className="font-pixel text-xs text-sky underline underline-offset-4">
            {t('Back to the start')}
          </Link>
        }
      >
        {t('The host removed you from this race.')}
      </MessageScreen>
    );
  }
  if (session.status === 'over') {
    return (
      <MessageScreen
        icon="flag"
        title={t('This race is over')}
        action={
          <Link to="/join" className="font-pixel text-xs text-sky underline underline-offset-4">
            {t('Join another race')}
          </Link>
        }
      >
        {t('The checkered flag has dropped. Ask the host for the PIN of the next race!')}
      </MessageScreen>
    );
  }
  if (session.status === 'connecting') return <Spinner className="min-h-dvh" label={t('Connecting…')} />;
  if (session.status === 'join') return <JoinForm pin={pin} onJoin={session.join} />;
  if (!session.timed) return <Spinner className="min-h-dvh" label={t('Rolling onto the grid…')} />;

  return (
    <div className="flex min-h-dvh flex-col">
      <PlayerHeader view={session.timed.view} online={session.online} />
      <PlayerStage timed={session.timed} onSelect={session.select} onAnswer={session.answer} />
    </div>
  );
}

export function PlayerPage() {
  const { pin } = useParams();
  const { t } = useTranslation();
  if (!pin) return <PinEntry />;
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) return <PinEntry error={t('That PIN doesn’t look right – it has 6 digits.')} />;
  return <PlayerGame key={parsed.data} pin={parsed.data} />;
}
