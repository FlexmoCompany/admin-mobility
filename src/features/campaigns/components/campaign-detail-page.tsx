import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Group,
  Image,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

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

  if (loading) {
    return <Text c="dimmed">Chargement…</Text>;
  }

  if (!campaign) {
    return (
      <Stack>
        <Text>Campagne introuvable.</Text>
        <Button component={Link} to="/campaigns" variant="light">
          Retour
        </Button>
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

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <div>
          <Button component={Link} to="/campaigns" variant="subtle" size="compact-sm" mb={4}>
            ← Campagnes
          </Button>
          <Title order={2}>{campaign.title}</Title>
          <Group gap="xs" mt={4}>
            <Badge>{KIND_LABEL[campaign.kind]}</Badge>
            <Badge color="blue">{MECHANIC_LABEL[mechanic]}</Badge>
            <Badge color="gray">{STATUS_LABEL[campaign.status]}</Badge>
            {campaign.winnersPublished ? (
              <Badge color="green">Gagnants publiés</Badge>
            ) : null}
          </Group>
        </div>
        <Group>
          <Button variant="default" onClick={() => setEditOpen(true)}>
            Modifier
          </Button>
          <Button
            variant="light"
            disabled={campaign.status !== 'draft' && campaign.status !== 'scheduled'}
            onClick={() => void setStatus('active')}
          >
            Publier
          </Button>
          <Button
            variant="light"
            color="orange"
            disabled={campaign.status !== 'active'}
            onClick={() => void setStatus('closed')}
          >
            Clôturer
          </Button>
          {mechanic === 'lottery' ? (
            <Button
              variant="light"
              color="violet"
              loading={busy}
              disabled={campaign.status !== 'closed'}
              onClick={() =>
                void runAction('Tirage au sort', () => drawCampaign(campaign.id))
              }
            >
              Lancer le tirage
            </Button>
          ) : null}
          {mechanic === 'ranking' ? (
            <Button
              variant="light"
              color="violet"
              loading={busy}
              disabled={campaign.status !== 'closed'}
              onClick={() =>
                void runAction('Classement figé', () => finalizeRanking(campaign.id))
              }
            >
              Figer le classement
            </Button>
          ) : null}
          {mechanic === 'lottery' || mechanic === 'ranking' ? (
            <Button
              loading={busy}
              disabled={campaign.status !== 'drawn' || campaign.winnersPublished}
              onClick={() =>
                void runAction('Gagnants publiés', () => publishWinners(campaign.id))
              }
            >
              Annoncer les gagnants
            </Button>
          ) : null}
        </Group>
      </Group>

      <Image
        src={campaignCoverSrc(campaign)}
        alt={campaign.title}
        h={180}
        radius="md"
        fit="cover"
      />

      <Group grow align="stretch">
        <Card withBorder>
          <Text size="sm" c="dimmed">
            Inscrits
          </Text>
          <Title order={3}>
            {campaign.entriesCount}
            {campaign.maxEntries ? ` / ${campaign.maxEntries}` : ''}
          </Title>
        </Card>
        <Card withBorder>
          <Text size="sm" c="dimmed">
            Couverture
          </Text>
          <Title order={3}>{campaign.coverage}</Title>
        </Card>
        <Card withBorder>
          <Text size="sm" c="dimmed">
            {mechanic === 'incentive' ? 'Récompense' : 'Lots'}
          </Text>
          <Title order={3}>
            {mechanic === 'incentive'
              ? campaign.incentive?.rewardLabel || '—'
              : campaign.prizes.length}
          </Title>
        </Card>
      </Group>

      {mechanic === 'ranking' && campaign.scoreMetric ? (
        <Text size="sm">
          On compte : <b>{METRIC_LABEL[campaign.scoreMetric]}</b>
        </Text>
      ) : null}
      {mechanic === 'incentive' && campaign.incentive ? (
        <Text size="sm">
          {PAYOUT_LABEL[campaign.incentive.payoutMode]} ·{' '}
          {METRIC_LABEL[campaign.incentive.metric]}
          {campaign.incentive.payoutMode === 'once_threshold'
            ? ` · objectif ${campaign.incentive.threshold}`
            : ''}
        </Text>
      ) : null}

      <Card withBorder>
        <Title order={4} mb="sm">
          Critères actifs
        </Title>
        {enabledCriteria.map((c) => (
          <Text key={c.key} size="sm">
            · {c.label}
            {c.value != null ? ` : ${c.value}` : ''}
          </Text>
        ))}
        <Text size="sm" mt="md" c="dimmed">
          {campaign.rules}
        </Text>
      </Card>

      {mechanic !== 'incentive' ? (
        <div>
          <Title order={4} mb="sm">
            Lots
          </Title>
          <Table striped withTableBorder>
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
                      <Image
                        src={prize.imageUrl}
                        alt={prize.label}
                        w={48}
                        h={48}
                        radius="sm"
                        fit="cover"
                      />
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
        </div>
      ) : null}

      <div>
        <Title order={4} mb="sm">
          {mechanic === 'ranking' ? 'Classement' : 'Participants'} ({board.length})
        </Title>
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              {mechanic === 'ranking' ? <Table.Th>#</Table.Th> : null}
              <Table.Th>Chauffeur</Table.Th>
              <Table.Th>Téléphone</Table.Th>
              {mechanic === 'ranking' ? <Table.Th>Score</Table.Th> : null}
              <Table.Th>Inscrit le</Table.Th>
              <Table.Th>Résultat</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {board.map((p) => (
              <Table.Tr key={p.enrollmentId}>
                {mechanic === 'ranking' ? <Table.Td>{p.position}</Table.Td> : null}
                <Table.Td>{p.driverName}</Table.Td>
                <Table.Td>{p.phone}</Table.Td>
                {mechanic === 'ranking' ? <Table.Td>{p.score}</Table.Td> : null}
                <Table.Td>
                  {p.enrolledAt
                    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(
                        new Date(p.enrolledAt)
                      )
                    : '—'}
                </Table.Td>
                <Table.Td>
                  {p.isWinner || p.rank ? (
                    <Badge color="green">
                      {p.rank ? `#${p.rank} · ` : ''}
                      {p.prizeLabel || 'Gagnant'}
                    </Badge>
                  ) : (
                    '—'
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </div>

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
