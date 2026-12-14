import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Grid, Image, Loader, Center, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { formatDate, formatNumber } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import type { Campaign, CampaignFormValues } from '../types';
import {
  KIND_LABEL,
  MECHANIC_LABEL,
  METRIC_LABEL,
  PAYOUT_LABEL,
  PRIZE_KIND_LABEL,
  PRIZE_ROLE_LABEL,
  STATUS_LABEL,
} from '../labels';
import {
  drawCampaign,
  finalizeRanking,
  formToUpdateBody,
  getCampaign,
  publishWinners,
  updateCampaign,
} from '../api';
import { campaignCoverSrc } from '../cover';
import { CampaignFormModal } from './campaign-form-modal';
import { CampaignStatusBadge } from './campaigns-page';

export function CampaignDetailPage() {
  const { campaignId = '' } = useParams();
  const [campaign, setCampaign] = useState<Campaign | undefined>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      setCampaign(await getCampaign(campaignId));
    } catch {
      setCampaign(undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [campaignId]);

  const enabledCriteria = useMemo(
    () => campaign?.criteria.filter((c) => c.enabled) ?? [],
    [campaign]
  );

  const back = { to: '/campaigns', label: 'Campagnes' };

  if (loading) {
    return (
      <Stack>
        <PageHeader title="Campagne" superadmin back={back} />
        <Center p="xl">
          <Loader size="sm" />
        </Center>
      </Stack>
    );
  }

  if (!campaign) {
    return (
      <Stack>
        <PageHeader title="Campagne" superadmin back={back} />
        <Card>
          <Stack align="flex-start">
            <Text>Campagne introuvable.</Text>
            <Button component={Link} to="/campaigns" variant="light">
              Retour
            </Button>
          </Stack>
        </Card>
      </Stack>
    );
  }

  const setStatus = async (status: Campaign['status']) => {
    try {
      const next = await updateCampaign(campaign.id, { status });
      setCampaign(next);
      notifications.show({
        color: 'green',
        title: 'Mis à jour',
        message: STATUS_LABEL[status],
      });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Erreur',
        message: e instanceof Error ? e.message : 'Échec',
      });
    }
  };

  const handleEdit = async (values: CampaignFormValues) => {
    setSaving(true);
    try {
      const next = await updateCampaign(
        campaign.id,
        formToUpdateBody(values) as Partial<Campaign>
      );
      setCampaign(next);
      setEditOpen(false);
      notifications.show({
        color: 'green',
        title: 'Enregistré',
        message: campaign.title,
      });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Échec enregistrement',
        message: e instanceof Error ? e.message : 'Erreur',
      });
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (
    label: string,
    fn: () => Promise<Campaign>
  ) => {
    setBusy(true);
    try {
      const next = await fn();
      setCampaign(next);
      notifications.show({ color: 'green', title: label, message: 'OK' });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: label,
        message: e instanceof Error ? e.message : 'Échec',
      });
    } finally {
      setBusy(false);
    }
  };

  const mechanic = campaign.mechanic || 'lottery';
  const board = campaign.leaderboard?.length
    ? campaign.leaderboard
    : campaign.participants.map((p, i) => ({
        enrollmentId: p.id,
        driverId: p.id,
        driverName: p.driverName,
        phone: p.phone,
        score: p.score ?? 0,
        position: p.position ?? i + 1,
        rank: p.rank,
        isWinner: p.isWinner,
        prizeLabel: p.prizeLabel,
        enrolledAt: p.enrolledAt,
      }));

  const canPublish = campaign.status === 'draft' || campaign.status === 'scheduled';
  const canClose = campaign.status === 'active';
  const canDraw = campaign.status === 'closed';
  const canAnnounce = campaign.status === 'drawn' && !campaign.winnersPublished;

  const summaryRows = [
    { label: 'Catégorie', value: KIND_LABEL[campaign.kind] },
    { label: 'Comment on gagne', value: MECHANIC_LABEL[mechanic] },
    { label: 'Début', value: formatDate(campaign.startsAt) },
    { label: 'Fin', value: formatDate(campaign.endsAt) },
    {
      label: 'Inscrits',
      value: `${formatNumber(campaign.entriesCount)}${
        campaign.maxEntries ? ` / ${formatNumber(campaign.maxEntries)}` : ''
      }`,
    },
    { label: 'Public concerné', value: campaign.coverage },
    {
      label: mechanic === 'incentive' ? 'Récompense' : 'Lots',
      value:
        mechanic === 'incentive'
          ? campaign.incentive?.rewardLabel || '—'
          : formatNumber(campaign.prizes.length),
    },
    ...(mechanic === 'ranking' && campaign.scoreMetric
      ? [{ label: 'On compte', value: METRIC_LABEL[campaign.scoreMetric] }]
      : []),
    ...(mechanic === 'incentive' && campaign.incentive
      ? [
          { label: 'Versement', value: PAYOUT_LABEL[campaign.incentive.payoutMode] },
          { label: 'On compte', value: METRIC_LABEL[campaign.incentive.metric] },
          ...(campaign.incentive.payoutMode === 'once_threshold'
            ? [{ label: 'Objectif', value: formatNumber(campaign.incentive.threshold, 2) }]
            : []),
        ]
      : []),
  ];

  return (
    <Stack gap="lg">
      <PageHeader
        title={campaign.title}
        superadmin
        back={back}
        status={
          <>
            <CampaignStatusBadge status={campaign.status} />
            {campaign.winnersPublished ? (
              <StatusBadge tone="success">Gagnants publiés</StatusBadge>
            ) : null}
          </>
        }
        actions={
          <Button variant="default" onClick={() => setEditOpen(true)}>
            Modifier
          </Button>
        }
      />

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <Image src={campaignCoverSrc(campaign)} alt={campaign.title} h={180} radius="lg" fit="cover" />

            <SectionCard title="Critères actifs">
              {enabledCriteria.map((c) => (
                <Text key={c.key} size="sm">
                  · {c.label}
                  {c.value != null ? ` : ${c.value}` : ''}
                </Text>
              ))}
              <Text size="sm" mt="md" c="dimmed">
                {campaign.rules}
              </Text>
            </SectionCard>

            {mechanic !== 'incentive' ? (
              <TableCard title="Lots" minWidth={480} empty={campaign.prizes.length === 0} emptyMessage="Aucun lot.">
                <Table>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Image</Table.Th>
                      <Table.Th>Libellé</Table.Th>
                      <Table.Th>Type</Table.Th>
                      <Table.Th>Rôle</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {campaign.prizes.map((prize) => (
                      <Table.Tr key={prize.id}>
                        <Table.Td>
                          {prize.imageUrl ? (
                            <Image src={prize.imageUrl} alt={prize.label} w={48} h={48} radius="sm" fit="cover" />
                          ) : (
                            <Text size="xs" c="dimmed">
                              —
                            </Text>
                          )}
                        </Table.Td>
                        <Table.Td>{prize.label}</Table.Td>
                        <Table.Td>{PRIZE_KIND_LABEL[prize.kind]}</Table.Td>
                        <Table.Td>{PRIZE_ROLE_LABEL[prize.role]}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </TableCard>
            ) : null}

            <TableCard
              title={`${mechanic === 'ranking' ? 'Classement' : 'Participants'} (${formatNumber(board.length)})`}
              minWidth={600}
              empty={board.length === 0}
              emptyMessage="Aucun participant."
            >
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    {mechanic === 'ranking' ? <Table.Th ta="right">#</Table.Th> : null}
                    <Table.Th>Chauffeur</Table.Th>
                    <Table.Th>Téléphone</Table.Th>
                    {mechanic === 'ranking' ? <Table.Th ta="right">Score</Table.Th> : null}
                    <Table.Th>Inscrit le</Table.Th>
                    <Table.Th>Résultat</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {board.map((p) => (
                    <Table.Tr key={p.enrollmentId}>
                      {mechanic === 'ranking' ? <Table.Td ta="right">{p.position}</Table.Td> : null}
                      <Table.Td>{p.driverName}</Table.Td>
                      <Table.Td className="tabular">{p.phone}</Table.Td>
                      {mechanic === 'ranking' ? <Table.Td ta="right">{formatNumber(p.score, 2)}</Table.Td> : null}
                      <Table.Td className="tabular">{formatDate(p.enrolledAt)}</Table.Td>
                      <Table.Td>
                        {p.isWinner || p.rank ? (
                          <StatusBadge tone="success">
                            {p.rank ? `#${p.rank} · ` : ''}
                            {p.prizeLabel || 'Gagnant'}
                          </StatusBadge>
                        ) : (
                          '—'
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </TableCard>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <SectionCard title="Actions">
              <Stack gap="xs">
                <Button
                  variant={canPublish ? 'filled' : 'default'}
                  disabled={!canPublish}
                  onClick={() => void setStatus('active')}
                >
                  Publier
                </Button>
                <Button
                  variant={canClose ? 'filled' : 'default'}
                  disabled={!canClose}
                  onClick={() => void setStatus('closed')}
                >
                  Clôturer
                </Button>
                {mechanic === 'lottery' ? (
                  <Button
                    variant={canDraw ? 'filled' : 'default'}
                    loading={busy}
                    disabled={!canDraw}
                    onClick={() => void runAction('Tirage au sort', () => drawCampaign(campaign.id))}
                  >
                    Lancer le tirage
                  </Button>
                ) : null}
                {mechanic === 'ranking' ? (
                  <Button
                    variant={canDraw ? 'filled' : 'default'}
                    loading={busy}
                    disabled={!canDraw}
                    onClick={() => void runAction('Classement figé', () => finalizeRanking(campaign.id))}
                  >
                    Figer le classement
                  </Button>
                ) : null}
                {mechanic === 'lottery' || mechanic === 'ranking' ? (
                  <Button
                    variant={canAnnounce ? 'filled' : 'default'}
                    loading={busy}
                    disabled={!canAnnounce}
                    onClick={() => void runAction('Gagnants publiés', () => publishWinners(campaign.id))}
                  >
                    Annoncer les gagnants
                  </Button>
                ) : null}
              </Stack>
            </SectionCard>

            <SectionCard title="Résumé">
              <InfoList rows={summaryRows} />
            </SectionCard>
          </Stack>
        </Grid.Col>
      </Grid>

      <CampaignFormModal
        opened={editOpen}
        mode="edit"
        initial={campaign}
        isSubmitting={saving}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEdit}
      />
    </Stack>
  );
}
