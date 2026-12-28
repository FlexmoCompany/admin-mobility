import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Accordion,
  Alert,
  Button,
  Group,
  Loader,
  NumberInput,
  Pill,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
} from '@mantine/core';

import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { SectionCard } from '@/shared/ui/section-card';

import {
  getFuelReminderPreview,
  type FuelSituation,
  type ReminderLimits,
  type ReminderSettings,
  type ReminderText,
} from '../api';
import { addStep, sendTimes } from '../reminder-form';
import { MessageEditor } from './message-editor';

export const PREVIEW_KEY = ['reminder-settings', 'fuel-preview'];

const SITUATIONS: { key: FuelSituation; label: string; hint: string }[] = [
  { key: 'firstRecharge', label: 'Première recharge', hint: 'Carte associée, mais jamais de recharge ni de plein.' },
  { key: 'refuel', label: 'Solde suffisant', hint: 'Le solde permet déjà de faire un plein.' },
  { key: 'recharge', label: 'Solde bas', hint: 'Il faut recharger avant de faire un plein.' },
];

interface FuelTabProps {
  fuel: ReminderSettings['fuel'];
  limits: ReminderLimits;
  dirty: boolean;
  onChange: (patch: Partial<ReminderSettings['fuel']>) => void;
}

function Steps({ fuel, limits, onChange }: Omit<FuelTabProps, 'dirty'>) {
  const [day, setDay] = useState<number | string>('');
  const { maxCount, minDay, maxDay } = limits.steps;
  const next = addStep(fuel.steps, String(day), limits.steps);
  const full = fuel.steps.length >= maxCount;

  const add = () => {
    if (next === fuel.steps) return;
    onChange({ steps: next });
    setDay('');
  };

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        Jours sans plein où un rappel part
      </Text>
      <Group gap="xs">
        {fuel.steps.map((step) => (
          <Pill
            key={step}
            size="lg"
            withRemoveButton
            removeButtonProps={{ 'aria-label': `Retirer le jour ${step}`, 'aria-hidden': false, tabIndex: 0 }}
            onRemove={() => onChange({ steps: fuel.steps.filter((value) => value !== step) })}
          >
            Jour {step}
          </Pill>
        ))}
        {fuel.steps.length === 0 ? (
          <Text size="sm" c="red">
            Aucun jour : ajoutez-en au moins un.
          </Text>
        ) : null}
      </Group>
      <Group gap="xs" align="flex-end">
        <NumberInput
          aria-label="Jour à ajouter"
          placeholder="Ex. 21"
          w={120}
          min={minDay}
          max={maxDay}
          allowDecimal={false}
          hideControls
          disabled={full}
          value={day}
          onChange={setDay}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add();
          }}
        />
        <Button variant="default" disabled={next === fuel.steps} onClick={add}>
          Ajouter un jour
        </Button>
      </Group>
      <Text size="xs" c="dimmed">
        {full ? `${maxCount} jours au plus : retirez-en un pour en ajouter.` : `Entre ${minDay} et ${maxDay}, ${maxCount} jours au plus.`}
      </Text>
    </Stack>
  );
}

export function FuelTab({ fuel, limits, dirty, onChange }: FuelTabProps) {
  const [situation, setSituation] = useState<FuelSituation>('firstRecharge');
  const query = useQuery({ queryKey: PREVIEW_KEY, queryFn: getFuelReminderPreview, retry: false });
  const preview = query.data?.preview;
  const counts = preview && !preview.suspended ? preview.counts : null;
  const current = SITUATIONS.find(({ key }) => key === situation)!;

  const setMessage = (patch: Partial<ReminderText>) =>
    onChange({ messages: { ...fuel.messages, [situation]: { ...fuel.messages[situation], ...patch } } });

  return (
    <Stack gap="lg">
      <SectionCard
        title="Quand envoyer"
        description="Pour les chauffeurs actifs avec une carte associée. Un nouveau plein remet le compte à zéro. Ce rappel ne touche jamais à leur argent."
        action={
          <Switch
            label={fuel.enabled ? 'Actif' : 'Éteint'}
            aria-label="Activer le rappel carburant"
            checked={fuel.enabled}
            onChange={(e) => onChange({ enabled: e.currentTarget.checked })}
          />
        }
      >
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          <Steps fuel={fuel} limits={limits} onChange={onChange} />
          <Select
            label="Heure d’envoi"
            description="Heure d’Abidjan."
            data={sendTimes(limits.sendAt)}
            value={fuel.sendAt}
            allowDeselect={false}
            onChange={(value) => value && onChange({ sendAt: value })}
          />
        </SimpleGrid>
      </SectionCard>

      <SectionCard title="Que dit le message" description="Le texte dépend de la situation du chauffeur.">
        <Stack gap="md">
          <SegmentedControl
            fullWidth
            orientation="horizontal"
            aria-label="Situation du chauffeur"
            value={situation}
            onChange={(value) => setSituation(value as FuelSituation)}
            data={SITUATIONS.map(({ key, label }) => ({
              value: key,
              label: (
                <Text size="sm" style={{ whiteSpace: 'normal' }}>
                  {label}
                  {counts ? ` (${formatNumber(counts[key])})` : ''}
                </Text>
              ),
            }))}
          />
          <Text size="sm" c="dimmed">
            {current.hint}
          </Text>
          {situation !== 'firstRecharge' ? (
            <NumberInput
              label="Solde suffisant à partir de (F)"
              description="À partir de ce solde : « Solde suffisant ». En dessous : « Solde bas »."
              maw={360}
              min={limits.minBalance.min}
              max={limits.minBalance.max}
              allowDecimal={false}
              thousandSeparator=" "
              value={fuel.minBalance}
              onChange={(value) => onChange({ minBalance: Number(value) || 0 })}
            />
          ) : null}
          <MessageEditor key={situation} value={fuel.messages[situation]} limits={limits} onChange={setMessage} />
        </Stack>
      </SectionCard>

      <SectionCard
        title="Qui le recevrait aujourd’hui"
        description="Selon les réglages enregistrés. Rien n’est envoyé."
        action={
          <Button size="xs" variant="default" loading={query.isFetching} onClick={() => void query.refetch()}>
            Recalculer
          </Button>
        }
      >
        <Stack gap="md">
          {dirty ? (
            <Alert color="orange">Ces chiffres ne tiennent pas encore compte de votre saisie. Enregistrez d’abord.</Alert>
          ) : null}
          {query.isError ? <Alert color="red">Aperçu indisponible : {query.error.message}</Alert> : null}
          {preview?.suspended ? (
            <Alert color="orange" title="Rappels suspendus">
              {preview.latestPurchaseAt
                ? `Dernier plein reçu de TotalEnergies : ${formatDateTime(preview.latestPurchaseAt)}. `
                : 'Aucun plein reçu de TotalEnergies. '}
              Sans pleins récents, tous les chauffeurs sembleraient inactifs.
            </Alert>
          ) : null}
          {preview && counts ? (
            <>
              <KpiGrid>
                <KpiCard label="Total aujourd’hui" value={formatNumber(preview.total)} />
                {SITUATIONS.map(({ key, label }) => (
                  <KpiCard key={key} label={label} value={formatNumber(counts[key])} />
                ))}
              </KpiGrid>
              <Text size="sm" c="dimmed">
                Sur {formatNumber(preview.audience)} chauffeurs actifs avec une carte associée.
              </Text>
            </>
          ) : null}
          {query.isLoading ? <Loader size="sm" /> : null}
          <Accordion variant="contained">
            <Accordion.Item value="protection">
              <Accordion.Control>Protection en cas de panne TotalEnergies</Accordion.Control>
              <Accordion.Panel>
                <NumberInput
                  label="Suspendre sans plein reçu depuis (heures)"
                  description="Si la synchro TotalEnergies tombe, aucun rappel ne part."
                  maw={360}
                  min={limits.staleAfterHours.min}
                  max={limits.staleAfterHours.max}
                  allowDecimal={false}
                  value={fuel.staleAfterHours}
                  onChange={(value) => onChange({ staleAfterHours: Number(value) || limits.staleAfterHours.min })}
                />
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Stack>
      </SectionCard>
    </Stack>
  );
}
