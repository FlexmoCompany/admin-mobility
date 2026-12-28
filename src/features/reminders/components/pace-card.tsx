import { useQuery } from '@tanstack/react-query';
import { Alert, NumberInput, Stack, Text } from '@mantine/core';

import { formatNumber } from '@/shared/lib/format';
import { SectionCard } from '@/shared/ui/section-card';

import { getFuelReminderPreview, type ReminderLimits } from '../api';
import { MAX_SEND_MINUTES, sendDuration, sendMinutes } from '../reminder-form';

export const PREVIEW_KEY = ['reminder-settings', 'fuel-preview'];

/** Aperçu du jour, partagé par l'onglet carburant, le rythme et la confirmation. */
export function useFuelPreview() {
  return useQuery({ queryKey: PREVIEW_KEY, queryFn: getFuelReminderPreview, retry: false });
}

export function PaceCard({
  perMinute,
  limits,
  onChange,
}: {
  perMinute: number;
  limits: ReminderLimits['perMinute'];
  onChange: (perMinute: number) => void;
}) {
  const activeDrivers = useFuelPreview().data?.preview.activeDrivers;
  // Champ vidé pendant la saisie : pas d'estimation.
  const drivers = perMinute > 0 ? activeDrivers : undefined;
  const tooLong = drivers !== undefined && sendMinutes(drivers, perMinute) > MAX_SEND_MINUTES;
  const needed = Math.ceil((drivers ?? 0) / MAX_SEND_MINUTES);

  return (
    <SectionCard
      title="Rythme d’envoi"
      description="Les messages partent petit à petit, pour ne pas surcharger le service. Vaut pour tous les messages de cette page."
    >
      <Stack gap="sm">
        <NumberInput
          label="Chauffeurs par minute, au plus"
          description={`Entre ${limits.min} et ${limits.max}.`}
          maw={360}
          min={limits.min}
          max={limits.max}
          allowDecimal={false}
          value={perMinute || ''}
          onChange={(value) => onChange(Number(value) || 0)}
        />
        {drivers !== undefined ? (
          <Text size="sm" c="dimmed">
            {formatNumber(drivers)} chauffeurs actifs : {sendDuration(drivers, perMinute)} pour un message quotidien.
          </Text>
        ) : null}
        {tooLong ? (
          <Alert color="orange" title="Certains chauffeurs ne recevront pas le message">
            Un envoi s’arrête une heure après l’heure prévue.{' '}
            {needed <= limits.max
              ? `Il faut au moins ${formatNumber(needed)} chauffeurs par minute.`
              : 'Même le rythme le plus rapide ne suffit pas.'}
          </Alert>
        ) : null}
      </Stack>
    </SectionCard>
  );
}
