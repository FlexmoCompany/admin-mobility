import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Group, NumberInput, SimpleGrid, Stack, Switch, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { formatDateTime, formatXof } from '@/shared/lib/format';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { SectionCard } from '@/shared/ui/section-card';

import { putPenaltyRule, type PenaltyRuleInfo, type PenaltyRuleInput } from '../api';

const toInput = (rule: NonNullable<PenaltyRuleInfo>): PenaltyRuleInput => ({
  enabled: rule.active,
  perDayXof: (rule.body.perDayCents ?? 0) / 100,
  afterDays: rule.body.afterDays ?? 0,
});

/** Réglage de la pénalité. Séparé des rappels : ici, de l'argent est retiré. */
export function PenaltyRuleCard({ rule }: { rule: NonNullable<PenaltyRuleInfo> }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => toInput(rule));
  const [confirmOpen, setConfirmOpen] = useState(false);

  const savedKey = JSON.stringify(toInput(rule));
  useEffect(() => setDraft(JSON.parse(savedKey) as PenaltyRuleInput), [savedKey]);

  const save = useMutation({
    mutationFn: putPenaltyRule,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['penalties'] });
      setConfirmOpen(false);
      notifications.show({ message: 'Réglage de la pénalité enregistré', color: 'green' });
    },
    onError: (error: Error) => {
      setConfirmOpen(false);
      notifications.show({ message: error.message || 'Erreur', color: 'red' });
    },
  });

  const dirty = JSON.stringify(draft) !== savedKey;
  const valid = draft.perDayXof >= 1 && draft.afterDays >= 1;

  return (
    <SectionCard
      title="Réglage de la pénalité"
      description="Éteinte, rien n’est retiré aux chauffeurs. Un changement ne compte que les jours suivants."
      action={
        <Switch
          color="red"
          label={draft.enabled ? 'Active' : 'Éteinte'}
          aria-label="Activer la pénalité"
          checked={draft.enabled}
          onChange={(e) => setDraft({ ...draft, enabled: e.currentTarget.checked })}
        />
      }
    >
      <Stack gap="md">
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <NumberInput
            label="Montant retiré par jour (F)"
            min={1}
            max={5000}
            allowDecimal={false}
            value={draft.perDayXof}
            onChange={(value) => setDraft({ ...draft, perDayXof: Number(value) || 0 })}
          />
          <NumberInput
            label="Jours sans plein avant la première retenue"
            min={1}
            max={60}
            allowDecimal={false}
            value={draft.afterDays}
            onChange={(value) => setDraft({ ...draft, afterDays: Number(value) || 0 })}
          />
        </SimpleGrid>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {rule.updatedBy && rule.validFrom
              ? `Dernier changement le ${formatDateTime(rule.validFrom)}, par ${rule.updatedBy}.`
              : null}
          </Text>
          <Button
            disabled={!dirty || !valid}
            loading={save.isPending}
            onClick={() => (draft.enabled ? setConfirmOpen(true) : save.mutate(draft))}
          >
            Enregistrer
          </Button>
        </Group>
      </Stack>

      <ConfirmModal
        opened={confirmOpen}
        title="Retirer de l’argent aux chauffeurs"
        body="Avec ce réglage, le bonus des chauffeurs qui n’achètent pas de carburant sera réduit chaque jour."
        details={[
          { label: 'Retiré par jour', value: formatXof(draft.perDayXof) },
          { label: 'À partir du', value: `${draft.afterDays}e jour sans plein` },
        ]}
        confirmLabel="Activer la pénalité"
        danger
        loading={save.isPending}
        onConfirm={() => save.mutate(draft)}
        onClose={() => setConfirmOpen(false)}
      />
    </SectionCard>
  );
}
