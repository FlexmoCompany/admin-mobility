import { useQuery } from '@tanstack/react-query';
import { Table, Text } from '@mantine/core';

import { ApiError } from '@/shared/api/http';
import { getLedger, type LedgerResponse } from '@/features/treasury/api/treasury-api';
import { formatXof } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { SectionCard } from '@/shared/ui/section-card';

const ACCOUNT_LABELS: Record<string, string> = {
  PREPAID: 'Prépayé chauffeur',
  SOLDE: 'Solde',
  BONUS: 'Bonus chauffeur',
  INCOME_TIER: 'Marge paliers',
  INCOME_PENALTY: 'Pénalités',
  EXPENSE_CASHBACK: 'Cashback',
  CASHBACK_DUE: 'Cashback dû',
  TOTAL: 'Total',
  WAVE: 'Wave',
  FLEXMO: 'FlexMo',
  CARD: 'Carte',
};

function accountLabel(code: string) {
  const [base, owner] = code.split(':');
  const label = ACCOUNT_LABELS[base] ?? base;
  return owner ? `${label} · ${owner.slice(-6)}` : label;
}

const formatCents = (cents: number) => formatXof(cents / 100);

/**
 * Ecriture comptable de l'achat, telle que passee au grand livre finance.
 * Absente tant que le relais outbox tiers -> finance ne l'a pas transmise.
 */
export function FuelLedgerCard({ purchaseId }: { purchaseId: string }) {
  // tiers-service passe l'achat au grand livre avec son identifiant comme
  // cle d'idempotence (models/driver/fuel.js -> postFuel).
  const eventId = purchaseId;
  const ledgerQuery = useQuery<LedgerResponse | null>({
    queryKey: ['ledger', eventId],
    queryFn: async () => {
      try {
        return await getLedger(eventId);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    retry: false,
  });

  const ledger = ledgerQuery.data;
  const lines = ledger?.lines ?? [];

  return (
    <SectionCard
      title="Grand livre"
      action={
        ledgerQuery.isLoading ? null : ledger ? (
          <StatusBadge tone="success">Écriture passée</StatusBadge>
        ) : ledgerQuery.isError ? (
          <StatusBadge tone="error">Indisponible</StatusBadge>
        ) : (
          <StatusBadge tone="warning">En attente</StatusBadge>
        )
      }
    >
      {ledgerQuery.isLoading ? (
        <Text c="dimmed">Chargement de l&apos;écriture...</Text>
      ) : ledgerQuery.isError ? (
        <Text c="red">
          {ledgerQuery.error instanceof Error
            ? ledgerQuery.error.message
            : 'Grand livre injoignable.'}
        </Text>
      ) : !ledger ? (
        <Text c="dimmed">
          Pas encore au grand livre. L&apos;écriture est transmise par tiers-service
          quelques secondes après la validation de l&apos;achat.
        </Text>
      ) : (
        <Table horizontalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Compte</Table.Th>
              <Table.Th ta="right">Débit</Table.Th>
              <Table.Th ta="right">Crédit</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {lines.map((line, index) => (
              <Table.Tr key={`${line.accountCode}-${line.direction}-${index}`}>
                <Table.Td>{accountLabel(line.accountCode)}</Table.Td>
                <Table.Td ta="right">
                  {line.direction === 'debit' ? formatCents(line.amount) : ''}
                </Table.Td>
                <Table.Td ta="right">
                  {line.direction === 'credit' ? formatCents(line.amount) : ''}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </SectionCard>
  );
}
