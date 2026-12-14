import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Anchor, Badge, Card, Grid, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';

import { formatDateTime, formatNumber, formatSignedXof, formatXof } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';

import { getFuelPurchaseById } from '../api/fuel-api';
import { FuelLedgerCard } from './fuel-ledger-card';
import type { FuelPurchaseStatus } from '../types';

const STATUS: Record<FuelPurchaseStatus, { label: string; tone: Tone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  processing: { label: 'En cours', tone: 'info' },
  completed: { label: 'Validé', tone: 'success' },
  failed: { label: 'Échec', tone: 'error' },
  cancelled: { label: 'Annulé', tone: 'neutral' },
};

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Manuelle',
  import: 'Import',
  api: 'API',
  totalenergies: 'TotalEnergies',
};

const BACK = { to: '/fuel', label: 'Carburant' };

export function FuelPurchaseDetailPage() {
  const { purchaseId = '' } = useParams();
  const purchaseQuery = useQuery({
    queryKey: ['fuel', purchaseId, 'detail'],
    queryFn: async () => {
      const response = await getFuelPurchaseById(purchaseId);
      if (!response.success || !response.data) {
        throw new Error('Chargement du détail carburant impossible.');
      }
      return response.data;
    },
    enabled: Boolean(purchaseId),
    retry: false,
  });

  const purchase = purchaseQuery.data;

  if (purchaseQuery.isLoading) {
    return (
      <Stack gap="lg">
        <PageHeader title="Achat carburant" back={BACK} />
        <Text c="dimmed">Chargement du détail carburant...</Text>
      </Stack>
    );
  }

  if (purchaseQuery.isError || !purchase) {
    return (
      <Stack gap="lg">
        <PageHeader title="Achat carburant" back={BACK} />
        <Card>
          <Text c="red">Impossible de charger le détail de cet achat carburant.</Text>
          <Anchor component={Link} to="/fuel" size="sm" mt="sm">
            Retour à la liste
          </Anchor>
        </Card>
      </Stack>
    );
  }

  const status = STATUS[purchase.status ?? 'pending'] ?? { label: purchase.status, tone: 'neutral' as Tone };

  return (
    <Stack gap="lg">
      <PageHeader
        title="Achat carburant"
        back={BACK}
        context={purchase.station || undefined}
        status={<StatusBadge tone={status.tone}>{status.label}</StatusBadge>}
      />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            {(() => {
              const bonusXof =
                purchase.driverBonusAmount ??
                (purchase.ruleApplications?.liter?.result?.amountCents != null
                  ? purchase.ruleApplications.liter.result.amountCents / 100
                  : null);
              const receivedXof =
                purchase.totalReceivedAmount ??
                (purchase.ruleApplications?.tier?.result?.amountCents != null
                  ? purchase.ruleApplications.tier.result.amountCents / 100
                  : null);
              const resultXof =
                bonusXof != null && receivedXof != null
                  ? Math.round((receivedXof - bonusXof) * 100) / 100
                  : purchase.flexmoSubsidyAmount != null
                    ? Math.round((-purchase.flexmoSubsidyAmount) * 100) / 100
                    : null;
              const hasMarge = bonusXof != null || receivedXof != null;
              const literV = purchase.ruleApplications?.liter?.version;
              const tierV = purchase.ruleApplications?.tier?.version;
              if (!hasMarge) return null;
              return (
                <SectionCard
                  title="Marge de ce plein"
                  description="Total ne finance pas les 20 F/L ; palier à part. FlexMo doit toujours le bonus chauffeur."
                  action={
                    <Group gap="xs">
                      {literV != null ? (
                        <Badge variant="light" color="blue">
                          cashback_liter v{literV}
                        </Badge>
                      ) : null}
                      {tierV != null ? (
                        <Badge variant="light" color="blue">
                          cashback_tier v{tierV}
                        </Badge>
                      ) : null}
                    </Group>
                  }
                >
                  <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
                    <div className="fm-well">
                      <Text size="xs" c="dimmed">
                        Bonus FlexMo
                      </Text>
                      <Text fw={700} className="tabular">{formatXof(bonusXof)}</Text>
                    </div>
                    <div className="fm-well">
                      <Text size="xs" c="dimmed">
                        Reçu Total
                      </Text>
                      <Text fw={700} className="tabular">{formatXof(receivedXof)}</Text>
                    </div>
                    <div className="fm-well">
                      <Text size="xs" c="dimmed">
                        Résultat
                      </Text>
                      <Text
                        fw={700}
                        className="tabular"
                        c={resultXof == null ? undefined : resultXof >= 0 ? 'var(--fm-success-text)' : 'var(--fm-error-text)'}
                      >
                        {formatSignedXof(resultXof)}
                      </Text>
                    </div>
                  </SimpleGrid>
                </SectionCard>
              );
            })()}

            <SectionCard title="Montants et volumes">
              <InfoList
                rows={[
                  { label: 'Produit', value: purchase.product || '—' },
                  { label: 'Litres', value: `${formatNumber(purchase.liters ?? purchase.volume ?? 0, 2)} L` },
                  { label: 'Prix partenaire', value: formatXof(purchase.partnerPricePerLiter) },
                  { label: 'Prix FlexMo', value: formatXof(purchase.flexmoPricePerLiter ?? purchase.unitPrice) },
                  { label: 'Montant total', value: formatXof(purchase.totalAmount) },
                  { label: 'Remise FlexMo', value: formatXof(purchase.flexmoDiscount) },
                  { label: 'Cashback conducteur', value: formatXof(purchase.driverCashback) },
                ]}
              />
            </SectionCard>

            {purchase.tierLedgerApplied ? (
              <SectionCard title="Snapshot paliers">
                <InfoList
                  rows={[
                    { label: 'Palier', value: `P${purchase.tierIndex ?? '-'}` },
                    {
                      label: 'Cumul litres',
                      value: `${formatNumber(purchase.cumulativeLitersBefore ?? 0, 2)} → ${formatNumber(purchase.cumulativeLitersAfter ?? 0, 2)}`,
                    },
                    {
                      label: 'Prix ref / produit',
                      value: `${formatXof(purchase.refPricePerLiter)} (${purchase.productKey || '-'})`,
                    },
                    { label: 'Reçu Total / L', value: formatXof(purchase.totalReceivedPerLiter) },
                    { label: 'Diff FlexMo / L', value: formatXof(purchase.flexmoDiffPerLiter) },
                    { label: 'Bonus chauffeur / L', value: formatXof(purchase.driverBonusPerLiter) },
                    { label: 'Reçu Total (montant)', value: formatXof(purchase.totalReceivedAmount) },
                    { label: 'Subvention FlexMo', value: formatXof(purchase.flexmoSubsidyAmount) },
                    { label: 'Bonus chauffeur', value: formatXof(purchase.driverBonusAmount) },
                  ]}
                />
                {(purchase.segments?.length ?? 0) > 1 ? (
                  <>
                    <Title order={4} mt="lg" mb="sm">
                      Segments multi-paliers
                    </Title>
                    <Table.ScrollContainer minWidth={520}>
                      <Table>
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th>Palier</Table.Th>
                            <Table.Th ta="right">Litres</Table.Th>
                            <Table.Th ta="right">Taux</Table.Th>
                            <Table.Th ta="right">Reçu Total</Table.Th>
                            <Table.Th ta="right">Diff FlexMo</Table.Th>
                            <Table.Th ta="right">Bonus</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {purchase.segments?.map((s, i) => (
                            <Table.Tr key={i}>
                              <Table.Td>P{s.tierIndex}</Table.Td>
                              <Table.Td ta="right">{formatNumber(s.liters, 2)}</Table.Td>
                              <Table.Td ta="right">{formatNumber(s.ratePct, 2)} %</Table.Td>
                              <Table.Td ta="right">{formatXof(s.totalReceivedAmount)}</Table.Td>
                              <Table.Td ta="right">{formatXof(s.flexmoSubsidyAmount)}</Table.Td>
                              <Table.Td ta="right">{formatXof(s.driverBonusAmount)}</Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </Table.ScrollContainer>
                  </>
                ) : null}
              </SectionCard>
            ) : null}

            {purchase.status === 'completed' ? <FuelLedgerCard purchaseId={purchaseId} /> : null}
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Résumé achat">
              <InfoList
                rows={[
                  { label: 'Référence', value: purchase.reference || '—' },
                  { label: 'Transaction', value: purchase.transactionId || purchase.externalTransactionId || '—' },
                  { label: 'Date', value: formatDateTime(purchase.date) },
                  { label: 'Station', value: purchase.station || '—' },
                  { label: 'Source', value: purchase.source ? SOURCE_LABELS[purchase.source] ?? purchase.source : '—' },
                  { label: 'Statut', value: purchase.status ? status.label : '—' },
                ]}
              />
            </SectionCard>

            <SectionCard title="Conducteur">
              {purchase.driver ? (
                <InfoList
                  rows={[
                    {
                      label: 'Nom',
                      value: purchase.driver._id ? (
                        <Anchor component={Link} to={`/drivers/${purchase.driver._id}`} inherit>
                          {purchase.driver.name || '—'}
                        </Anchor>
                      ) : (
                        purchase.driver.name || '—'
                      ),
                    },
                    { label: 'Référence', value: purchase.driver.reference || '—' },
                    { label: 'Téléphone', value: purchase.driver.phone || '—' },
                    { label: 'Email', value: purchase.driver.email || '—' },
                  ]}
                />
              ) : (
                <Text size="sm" c="dimmed">
                  Aucun conducteur lié à cet achat.
                </Text>
              )}
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
