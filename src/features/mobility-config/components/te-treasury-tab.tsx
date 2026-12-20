import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, NumberInput, Stack, TagsInput, Text } from '@mantine/core';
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
import { parseAlertPhones, TREASURY_DEFAULTS } from '../te-treasury';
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
  const [phones, setPhones] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Réglages enregistrés : config Mobility, sinon ceux renvoyés avec l'état du fonds.
  const saved: TeTreasurySettings | undefined = configQuery.data?.config?.treasury ?? treasury?.settings;

  const resetDraft = () => {
    const s = saved ?? TREASURY_DEFAULTS;
    setFloor(s.floorAmount);
    setPhones([...(s.alertPhones ?? [])]);
  };

  // Recharger la saisie quand les réglages enregistrés changent (pas à chaque relecture du solde).
  const savedKey = JSON.stringify(saved ?? null);
  useEffect(() => {
    if (saved) resetDraft();
  }, [savedKey]);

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
        // Seuil unique (montant fixe). Référence, % et délai ne servent plus :
        // valeurs neutres gardées pour l'API.
        floorAmount: Number(floor),
        referenceAmount: 0,
        lowPct: TREASURY_DEFAULTS.lowPct,
        delayMinutes: 0,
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

  const invalidForm = parsedPhones.invalid.length > 0 || floor === '' || Number(floor) < 0;

  const lowTone = treasury?.low ? 'error' : treasury?.unreadable ? 'warning' : 'success';

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Fonds prépayé chez TotalEnergies">
        Argent versé à TotalEnergies et pas encore alloué aux cartes. Les recharges sont toujours
        instantanées (chauffeur, agent, back-office). Quand le solde est égal ou inférieur au seuil
        d’alerte, ou s’il est illisible,
        l’équipe est alertée (e-mail, SMS et bandeau dans l’admin) pour réapprovisionner le compte.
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
                <StatusBadge tone={treasury.low ? 'error' : 'success'} size="lg">
                  {treasury.low ? 'Fonds au seuil ou en dessous' : 'Fonds au-dessus du seuil'}
                </StatusBadge>
              ) : null}
              {treasury?.unreadable ? <StatusBadge tone="warning">Solde illisible</StatusBadge> : null}
            </Group>
            <KpiGrid cols={3}>
              <KpiCard
                label="Solde actuel"
                value={treasuryQuery.isLoading ? '…' : formatXof(treasury?.balance)}
                tone={treasury ? lowTone : 'neutral'}
              />
              <KpiCard label="Dernière lecture" value={formatDateTime(treasury?.readAt)} />
              <KpiCard label="Seuil d’alerte en vigueur" value={formatXof(treasury?.threshold)} />
            </KpiGrid>
            {treasury?.readError ? (
              <Text size="sm" c="var(--fm-warning-text)">
                Dernière erreur de lecture : {treasury.readError}
              </Text>
            ) : null}
          </Stack>
        )}
      </SectionCard>

      <SectionCard title="Paramètres" description="L’équipe est alertée dès que le solde atteint ce montant.">
        <Stack>
          <NumberInput
            label="Seuil d’alerte (F)"
            description="Alerte (e-mail, SMS, bandeau) quand le solde est égal ou inférieur à ce montant."
            min={0}
            allowDecimal={false}
            thousandSeparator=" "
            value={floor}
            onChange={setFloor}
            maw={420}
          />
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
          { label: 'Seuil d’alerte', value: formatXof(Number(floor)) },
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
