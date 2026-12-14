import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Grid, NumberInput, SegmentedControl, Stack, Table, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconLock, IconShieldLock } from '@tabler/icons-react';

import { formatXof } from '@/shared/lib/format';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';

import {
  getLedger,
  postCashbackSettle,
  postProvision,
  postSweep,
  type LedgerLine,
  type TreasuryActionResult,
} from '../api/treasury-api';

type ActionKind = 'provision' | 'settle' | 'sweep';

const formatCents = (cents?: number) => formatXof((cents ?? 0) / 100);

const ACTIONS: Record<
  ActionKind,
  { tab: string; operation: string; description: string; verb: string }
> = {
  sweep: {
    tab: 'Sweep',
    operation: 'Sweep Wave → FlexMo',
    description: 'Déplace du cash du compte Wave vers le compte FlexMo.',
    verb: 'Confirmer le sweep',
  },
  provision: {
    tab: 'Approvisionnement',
    operation: 'Approvisionnement Wave → Total',
    description: '0,5 % de frais Wave (50 points de base). Le montant saisi est le brut.',
    verb: 'Confirmer l’approvisionnement',
  },
  settle: {
    tab: 'Encaissement',
    operation: 'Encaissement Total → Wave',
    description: 'Baisse la créance de cashback due et crédite Wave.',
    verb: 'Confirmer l’encaissement',
  },
};

export function TreasuryPage() {
  const [kind, setKind] = useState<ActionKind>('sweep');
  const [amounts, setAmounts] = useState<Record<ActionKind, number | string>>({
    provision: '',
    settle: '',
    sweep: '',
  });
  const [last, setLast] = useState<TreasuryActionResult | null>(null);
  const [lines, setLines] = useState<LedgerLine[]>([]);
  const [pendingKind, setPendingKind] = useState<ActionKind | null>(null);

  const feePreview = useMemo(() => {
    const n = Number(amounts.provision);
    if (!Number.isFinite(n) || n <= 0) return null;
    const cents = Math.round(n * 100);
    const fee = Math.round((cents * 50) / 10000);
    return { fee, net: cents - fee };
  }, [amounts.provision]);

  const run = useMutation({
    mutationFn: async (kind: ActionKind) => {
      const n = Number(amounts[kind]);
      if (!Number.isFinite(n) || n <= 0) throw new Error('Montant invalide');
      setPendingKind(kind);
      if (kind === 'provision') return postProvision(n);
      if (kind === 'settle') return postCashbackSettle(n);
      if (kind === 'sweep') return postSweep(n);
      throw new Error('Action inconnue');
    },
    onSuccess: async (result, kind) => {
      setLast(result);
      setAmounts((prev) => ({ ...prev, [kind]: '' }));
      notifications.show({ message: `OK · ${result.eventId}`, color: 'green' });
      try {
        const ledger = await getLedger(result.eventId);
        setLines(ledger.lines ?? result.lines ?? []);
      } catch {
        setLines(result.lines ?? []);
      }
    },
    onError: (error: Error) => {
      notifications.show({ message: error.message || 'Erreur treasury', color: 'red' });
    },
    onSettled: () => setPendingKind(null),
  });

  const action = ACTIONS[kind];
  const amount = Number(amounts[kind]);
  const isValid = Number.isFinite(amount) && amount > 0;

  return (
    <Stack gap="lg">
      <PageHeader title="Trésorerie Mobility" superadmin />

      <Alert color="yellow" icon={<IconShieldLock size={20} />} title="Zone critique Superadmin">
        Les approvisionnements, encaissements et sweeps sont irréversibles et enregistrés au grand livre.
      </Alert>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <SectionCard
            h="100%"
            title="Nouvelle écriture de trésorerie"
            description="Choisissez le type de mouvement et le montant exact en F CFA."
          >
            <Stack gap="md">
              <SegmentedControl
                fullWidth
                value={kind}
                onChange={(value) => setKind(value as ActionKind)}
                disabled={run.isPending}
                data={(Object.keys(ACTIONS) as ActionKind[]).map((value) => ({
                  value,
                  label: ACTIONS[value].tab,
                }))}
              />
              <Text c="dimmed">{action.description}</Text>
              <NumberInput
                label="Montant (F CFA)"
                size="md"
                min={1}
                allowDecimal={false}
                thousandSeparator=" "
                value={amounts[kind]}
                onChange={(v) => setAmounts((prev) => ({ ...prev, [kind]: v }))}
              />
            </Stack>
          </SectionCard>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Card h="100%" style={{ borderColor: 'var(--mantine-color-red-6)', borderWidth: 2 }}>
            <Stack gap="md">
              <Title order={3}>Confirmation requise</Title>
              <div className="fm-well">
                <InfoList
                  rows={[
                    { label: 'Opération', value: action.operation },
                    {
                      label: 'Montant',
                      value: (
                        <Text span fw={700} size="lg" c="var(--fm-error-text)">
                          {isValid ? formatXof(amount) : '—'}
                        </Text>
                      ),
                    },
                    ...(kind === 'provision' && feePreview
                      ? [
                          { label: 'Frais Wave (0,5 %)', value: formatCents(feePreview.fee) },
                          { label: 'Net versé à Total', value: formatCents(feePreview.net) },
                        ]
                      : []),
                  ]}
                />
              </div>
              <Button
                fullWidth
                size="md"
                color="red"
                leftSection={<IconLock size={16} />}
                disabled={!isValid}
                loading={run.isPending && pendingKind === kind}
                onClick={() => run.mutate(kind)}
              >
                {action.verb}
                {isValid ? ` (${formatXof(amount)})` : ''}
              </Button>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>

      {last ? (
        <SectionCard
          title="Dernière écriture"
          description={
            <>
              Identifiant : <code>{last.eventId}</code>
              {last.fee != null ? ` · Frais ${formatCents(last.fee)} · Net ${formatCents(last.net)}` : ''}
            </>
          }
        >
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Compte</Table.Th>
                <Table.Th>Sens</Table.Th>
                <Table.Th ta="right">Montant</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {lines.map((l, i) => (
                <Table.Tr key={`${l.accountCode}-${i}`}>
                  <Table.Td>{l.accountCode}</Table.Td>
                  <Table.Td>{l.direction === 'debit' ? 'Débit' : l.direction === 'credit' ? 'Crédit' : l.direction}</Table.Td>
                  <Table.Td ta="right" fw={600}>
                    {formatCents(l.amount)}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </SectionCard>
      ) : null}
    </Stack>
  );
}
