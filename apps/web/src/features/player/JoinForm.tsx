import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  nicknameSchema,
  randomKart,
  type AckResponse,
  type Kart,
  type PlayerCredentials,
} from '@power-quiz/shared';
import { ApiError, fetchJoinInfo } from '../../lib/api';
import { loadLastPlayer } from '../../lib/storage';
import { translateError, useTranslation } from '../../lib/i18n';
import { Button } from '../../design/Button';
import { TextField } from '../../design/Field';
import { Heading, Notice, Panel } from '../../design/Panel';
import { Spinner } from '../../design/Widgets';
import { ThemeSelect } from '../../design/ThemeSelect';
import { MessageScreen } from '../landing/NotFound';
import { KartGarage } from './KartGarage';

const linkClass = 'font-semibold text-sky underline underline-offset-4 hover:text-sky-dark';

export function JoinForm({
  pin,
  onJoin,
}: {
  pin: string;
  onJoin: (nickname: string, kart: Kart) => Promise<AckResponse<{ credentials: PlayerCredentials }>>;
}) {
  const { t } = useTranslation();
  const info = useQuery({ queryKey: ['join-info', pin], queryFn: () => fetchJoinInfo(pin), retry: false });
  const [last] = useState(loadLastPlayer);
  const [nickname, setNickname] = useState(last?.nickname ?? '');
  const [kart, setKart] = useState<Kart>(() => last?.kart ?? randomKart());
  const [error, setError] = useState<{ code?: string; fallback: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (info.isPending) return <Spinner className="min-h-dvh" label={t('Finding your race…')} />;
  if (info.isError && info.error instanceof ApiError && info.error.status === 429) {
    return (
      <MessageScreen
        icon="clock"
        title={t('Slow down, racer!')}
        action={
          <button type="button" className={linkClass} onClick={() => void info.refetch()}>
            {t('Try again')}
          </button>
        }
      >
        {t('Too many wrong PINs were tried from your network. Please wait a minute and try again.')}
      </MessageScreen>
    );
  }
  if (info.isError) {
    return (
      <MessageScreen
        icon="cone"
        title={t('Race not found')}
        action={
          <Link to="/join" className={linkClass}>
            {t('Try another PIN')}
          </Link>
        }
      >
        {t('There is no race with PIN {pin}. Check the number on the big screen.', { pin })}
      </MessageScreen>
    );
  }

  const race = info.data;
  if (!race.joinable) {
    const over = race.phase === 'final' || race.phase === 'ended';
    return (
      <MessageScreen
        icon={over ? 'flag' : 'lock'}
        title={t(over ? 'This race is over' : race.locked ? 'Race locked' : 'Race full')}
        action={
          <Link to="/" className={linkClass}>
            {t('Back to the start')}
          </Link>
        }
      >
        {t(
          over
            ? 'The checkered flag has already dropped. Ask the host for the next race!'
            : race.locked
              ? 'The host has locked this race. Ask them to unlock it so you can join.'
              : 'There is no space left on the starting grid.',
        )}
      </MessageScreen>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = nicknameSchema.safeParse(nickname);
    if (!parsed.success) {
      setError({ fallback: parsed.error.issues[0]?.message ?? 'Choose another nickname.' });
      return;
    }
    setBusy(true);
    setError(null);
    const response = await onJoin(parsed.data, kart);
    setBusy(false);
    if (!response.ok) setError({ code: response.code, fallback: response.error });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-3 py-6">
      <div className="self-end">
        <ThemeSelect />
      </div>
      <div className="text-center">
        <p className="font-pixel text-[10px] text-mist">{t('RACE PIN {pin}', { pin })}</p>
        <Heading className="mt-3 text-3xl">{race.quizTitle}</Heading>
      </div>
      <Panel>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <TextField
            label={t('Your racer name')}
            hint={t('max. 20 characters')}
            value={nickname}
            maxLength={20}
            autoComplete="nickname"
            autoCapitalize="words"
            enterKeyHint="go"
            onChange={(event) => {
              setNickname(event.target.value);
              setError(null);
            }}
            placeholder={t('e.g. Turbo Tina')}
          />
          <KartGarage value={kart} onChange={setKart} />
          {error && (
            <Notice tone="error">
              {error.code ? translateError(error.code, error.fallback) : t(error.fallback)}
            </Notice>
          )}
          <Button type="submit" size="lg" icon="flag" disabled={busy}>
            {t(busy ? 'Joining…' : 'Join the race')}
          </Button>
          <p className="text-xs leading-relaxed text-mist">
            {t('Your nickname and kart appear on the host’s big screen; open answers are shown there without names. The host’s race results keep your nickname and answers for up to 90 days.')}
          </p>
        </form>
      </Panel>
    </main>
  );
}
