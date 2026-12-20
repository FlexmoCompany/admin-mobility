import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, NumberInput, SimpleGrid, Stack, TagsInput, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { ApiError } from '@/shared/api/http';
import { formatDateTime, formatXof } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { SectionCard } from '@/shared/ui/section-card';

import {
  getMobilityConfig,
  putTreasuryConfig,
  refreshTeTreasury,
  type TeTreasuryResponse,
  type TeTreasurySettings,
} from '../api';
import { computeThreshold, parseAlertPhones, TREASURY_DEFAULTS } from '../te-treasury';
import { TE_TREASURY_QUERY_KEY, useTeTreasuryQuery } from './te-treasury-banner';

/** 502 : TotalEnergies illisible, mais la réponse porte quand même l'état à jour. */
function treasuryFromPayload(error: unknown): TeTreasuryResponse | null {
  if (!(error instanceof ApiError)) return null;
  const payload = error.payload as Partial<TeTreasuryResponse> | null;
  return payload && typeof payload === 'object' && payload.treasury ? (payload as TeTreasuryResponse) : null;
}

export function TeTreasuryTab() {
  const queryClient = useQueryClient();
  const configQuery = useQuery({ queryKey: ['mobility-config'], queryFn: getMobilityConfig });
  const treasuryQuery = useTeTreasuryQuery();
  const treasury = treasuryQuery.data?.treasury;
  const notDeployed = treasuryQuery.error instanceof ApiError && treasuryQuery.error.status === 404;

  const [floor, setFloor] = useState<number | string>(TREASURY_DEFAULTS.floorAmount);
  const [reference, setReference] = useState<number | string>(TREASURY_DEFAULTS.referenceAmount);
  const [lowPct, setLowPct] = useState<number | string>(TREASURY_DEFAULTS.lowPct);
  const [delay, setDelay] = useState<number | string>(TREASURY_DEFAULTS.delayMinutes);
  const [phones, setPhones] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Réglages enregistrés : config Mobility, sinon ceux renvoyés avec l'état du fonds.
  const saved: TeTreasurySettings | undefined = configQuery.data?.config?.treasury ?? treasury?.settings;

  const resetDraft = () => {
    const s = saved ?? TREASURY_DEFAULTS;
    setFloor(s.floorAmount);
    setReference(s.referenceAmount);
    setLowPct(s.lowPct);
    setDelay(s.delayMinutes);
    setPhones([...(s.alertPhones ?? [])]);
  };

  // Recharger la saisie quand les réglages enregistrés changent (pas à chaque relecture du solde).
  const savedKey = JSON.stringify(saved ?? null);
  useEffect(() => {
    if (saved) resetDraft();
  }, [savedKey]);

  const threshold = computeThreshold(Number(floor), Number(reference), Number(lowPct));
  const parsedPhones = useMemo(() => parseAlertPhones(phones), [phones]);

  const refresh = useMutation({
    mutationFn: refreshTeTreasury,
    onSuccess: (data) => {
      queryClient.setQueryData(TE_TREASURY_QUERY_KEY, data);
      notifications.show({ message: 'Solde TotalEnergies relu', color: 'green' });
    },
    onError: (error: Error) => {
      if (error instanceof ApiError && error.status === 429) {
        notifications.show({ message: 'Patientez une minute avant de relire', color: 'orange' });
        return;
      }
      const withState = treasuryFromPayload(error);
      if (withState) queryClient.setQueryData(TE_TREASURY_QUERY_KEY, withState);
      notifications.show({
        message:
          error instanceof ApiError && error.status === 502
            ? 'TotalEnergies ne répond pas : solde illisible'
            : error.message || 'Erreur',
        color: 'red',
      });
    },
  });

  const save = useMutation({
    mutationFn: () =>
      putTreasuryConfig({
        floorAmount: Number(floor),
        referenceAmount: Number(reference),
        lowPct: Number(lowPct),
        delayMinutes: Number(delay),
        alertPhones: parsedPhones.phones,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mobility-config'] });
      void queryClient.invalidateQueries({ queryKey: TE_TREASURY_QUERY_KEY });
      setConfirmOpen(false);
      notifications.show({ message: 'Réglages du fonds TotalEnergies enregistrés', color: 'green' });
    },
    onError: (error: Error) => notifications.show({ message: error.message || 'Erreur', color: 'red' }),
  });

  const pct = Number(lowPct);
  const invalidForm =
    parsedPhones.invalid.length > 0 ||
    Number(floor) < 0 ||
    Number(reference) < 0 ||
    Number(delay) < 0 ||
    pct < 0 ||
    pct > 100;

  const delayed = treasury?.mode === 'delayed';
  const lowTone = treasury?.low ? 'error' : treasury?.unreadable ? 'warning' : 'success';

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Fonds prépayé chez TotalEnergies">
        Argent versé à TotalEnergies et pas encore alloué aux cartes. Sous le seuil, ou si le solde est
        illisible, les recharges des chauffeurs repassent avec un délai et l’équipe est alertée (e-mail,
        SMS et bandeau dans l’admin).
      </Alert>

      <SectionCard
        title="État du fonds"
        description="Relu automatiquement toutes les 5 minutes."
        action={
          <Button
            size="xs"
            variant="default"
            loading={refresh.isPending}
            disabled={notDeployed}
            onClick={() => refresh.mutate()}
          >
            Relire le solde
          </Button>
        }
      >
        {notDeployed ? (
          <Text c="dimmed" size="sm">
            La surveillance du fonds n’est pas encore disponible sur ce serveur.
          </Text>
        ) : treasuryQuery.isError && !treasury ? (
          <Alert color="red">Impossible de charger l’état du fonds TotalEnergies.</Alert>
        ) : (
          <Stack gap="md">
            <Group gap="xs">
              {treasury ? (
                <StatusBadge tone={delayed ? (treasury.low ? 'error' : 'warning') : 'success'} size="lg">
                  {delayed ? `Recharges retardées de ${treasury.delayMinutes} min` : 'Recharges instantanées'}
                </StatusBadge>
              ) : null}
              {treasury?.unreadable ? <StatusBadge tone="warning">Solde illisible</StatusBadge> : null}
            </Group>
            <KpiGrid>
              <KpiCard
                label="Solde actuel"
                value={treasuryQuery.isLoading ? '…' : formatXof(treasury?.balance)}
                tone={treasury ? lowTone : 'neutral'}
              />
              <KpiCard label="Dernière lecture" value={formatDateTime(treasury?.readAt)} />
              <KpiCard label="Seuil en vigueur" value={formatXof(treasury?.threshold)} />
              <KpiCard
                label="Délai quand le fonds est bas"
                value={treasury ? `${treasury.settings?.delayMinutes ?? treasury.delayMinutes} min` : '—'}
              />
            </KpiGrid>
            {treasury?.readError ? (
              <Text size="sm" c="var(--fm-warning-text)">
                Dernière erreur de lecture : {treasury.readError}
              </Text>
            ) : null}
          </Stack>
        )}
      </SectionCard>

      <SectionCard title="Paramètres" description="Seuil = le plus grand entre le plancher et le pourcentage de la référence.">
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <NumberInput
              label="Plancher (F)"
              description="Seuil minimum, quelle que soit la référence"
              min={0}
              allowDecimal={false}
              thousandSeparator=" "
              value={floor}
              onChange={setFloor}
            />
            <NumberInput
              label="Montant de référence (F)"
              description="0 = désactivé"
              min={0}
              allowDecimal={false}
              thousandSeparator=" "
              value={reference}
              onChange={setReference}
            />
            <NumberInput
              label="Pourcentage d’alerte (%)"
              description="Part du montant de référence"
              min={0}
              max={100}
              decimalScale={2}
              value={lowPct}
              onChange={setLowPct}
              error={pct < 0 || pct > 100 ? 'Entre 0 et 100 %' : null}
            />
            <NumberInput
              label="Délai quand le fonds est bas (min)"
              description="Délai appliqué aux recharges des chauffeurs"
              min={0}
              allowDecimal={false}
              value={delay}
              onChange={setDelay}
            />
          </SimpleGrid>
          <TagsInput
            label="Numéros SMS d’alerte"
            description="Format +225 suivi de 10 chiffres. Entrée ou virgule pour ajouter un numéro."
            placeholder="+2250700000000"
            value={phones}
            // Chaque numéro est ramené au format +225… dès sa saisie.
            onChange={(values) => setPhones(parseAlertPhones(values).phones)}
            splitChars={[',', ';']}
            clearable
            error={
              parsedPhones.invalid.length
                ? `Numéro invalide : ${parsedPhones.invalid.join(', ')}`
                : null
            }
          />
          <div className="fm-well">
            <Text size="xs" fw={600} tt="uppercase" c="var(--fm-text-caption)">
              Seuil calculé
            </Text>
            <Text ff="var(--fm-font-title)" fz="lg" fw={700} className="tabular">
              {formatXof(threshold)}
            </Text>
            <Text size="sm" c="dimmed">
              {Number(reference) > 0
                ? `max(${formatXof(Number(floor))} ; ${formatXof(Number(reference))} × ${Number(lowPct)} %)`
                : 'Montant de référence désactivé : le seuil est le plancher.'}
            </Text>
          </div>
          <Group justify="flex-end">
            <Button variant="default" onClick={resetDraft}>
              Réinitialiser la saisie
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => setConfirmOpen(true)}
              disabled={configQuery.isLoading || invalidForm}
            >
              Enregistrer le fonds TotalEnergies
            </Button>
          </Group>
        </Stack>
      </SectionCard>

      <ConfirmModal
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Enregistrer les réglages du fonds TotalEnergies"
        body="Ces réglages remplacent ceux du fonds TotalEnergies en vigueur."
        details={[
          { label: 'Plancher', value: formatXof(Number(floor)) },
          {
            label: 'Montant de référence',
            value: Number(reference) > 0 ? formatXof(Number(reference)) : 'Désactivé',
          },
          { label: 'Pourcentage d’alerte', value: `${Number(lowPct)} %` },
          { label: 'Seuil calculé', value: formatXof(threshold) },
          { label: 'Délai quand le fonds est bas', value: `${Number(delay)} min` },
          {
            label: 'Numéros SMS',
            value: parsedPhones.phones.length ? parsedPhones.phones.join(', ') : 'Aucun',
          },
        ]}
        confirmLabel="Confirmer l’enregistrement"
        loading={save.isPending}
        onConfirm={() => save.mutate()}
      />
    </Stack>
  );
}
