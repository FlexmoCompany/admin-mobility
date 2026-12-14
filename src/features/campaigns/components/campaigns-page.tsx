import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Image, Stack, Table, Text, TextInput } from '@mantine/core';
import { campaignCoverSrc } from '../cover';
import { notifications } from '@mantine/notifications';
import { IconPlus, IconSearch } from '@tabler/icons-react';

import { AppFamilyTabs } from '@/features/navigation/components/app-family-tabs';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { TableCard } from '@/shared/ui/table-card';

import type { Campaign, CampaignFormValues, CampaignStatus } from '../types';
import { KIND_LABEL, MECHANIC_LABEL, STATUS_LABEL } from '../labels';
import { createCampaign, formToCreateBody, listCampaigns } from '../api';
import { CampaignFormModal } from './campaign-form-modal';

const statusTone: Record<CampaignStatus, Tone> = {
  draft: 'neutral',
  scheduled: 'info',
  active: 'success',
  closed: 'warning',
  drawn: 'info',
  archived: 'neutral',
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return <StatusBadge tone={statusTone[status]}>{STATUS_LABEL[status]}</StatusBadge>;
}

export function CampaignsPage() {
  const [rows, setRows] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      setRows(await listCampaigns());
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Erreur',
        message: e instanceof Error ? e.message : 'Chargement impossible',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      (c) =>
        c.title.toLowerCase().includes(term) ||
        c.kind.toLowerCase().includes(term) ||
        c.status.toLowerCase().includes(term)
    );
  }, [rows, search]);

  const handleCreate = async (values: CampaignFormValues) => {
    setSubmitting(true);
    try {
      const campaign = await createCampaign(formToCreateBody(values));
      setRows((prev) => [campaign, ...prev]);
      setModalOpen(false);
      notifications.show({
        color: 'green',
        title: 'Défi créé',
        message: `${campaign.title} — brouillon`,
      });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Création échouée',
        message: e instanceof Error ? e.message : 'Erreur',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Indicateurs sur la liste complète, indépendants de la recherche.
  const kpi = (value: number) => (loading ? '—' : formatNumber(value));
  const countStatus = (status: CampaignStatus) => rows.filter((c) => c.status === status).length;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Défis et campagnes"
        superadmin
        actions={
          <>
            <Button component={Link} to="/campaigns/draws" variant="default">
              Résultats
            </Button>
            <Button component={Link} to="/campaigns/fulfillment" variant="default">
              Livraison
            </Button>
            <Button leftSection={<IconPlus size={16} />} onClick={() => setModalOpen(true)}>
              Nouveau défi
            </Button>
          </>
        }
      />
      <AppFamilyTabs />

      <KpiGrid>
        <KpiCard label="Campagnes" value={kpi(rows.length)} />
        <KpiCard label="Ouvertes" value={kpi(countStatus('active'))} tone="success" />
        <KpiCard label="Brouillons" value={kpi(countStatus('draft'))} />
        <KpiCard label="Inscriptions" value={kpi(rows.reduce((sum, c) => sum + c.entriesCount, 0))} />
      </KpiGrid>

      <TableCard
        toolbar={
          <TextInput
            placeholder="Rechercher…"
            aria-label="Rechercher une campagne"
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            w={320}
          />
        }
        loading={loading}
        empty={filtered.length === 0}
        emptyMessage="Aucune campagne."
        minWidth={880}
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Couverture</Table.Th>
              <Table.Th>Titre</Table.Th>
              <Table.Th>Catégorie</Table.Th>
              <Table.Th>Comment on gagne</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th>Dates</Table.Th>
              <Table.Th ta="right">Inscrits</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {filtered.map((c) => (
              <Table.Tr key={c.id}>
                <Table.Td>
                  <Image src={campaignCoverSrc(c)} alt="" w={56} h={36} radius="sm" fit="cover" />
                </Table.Td>
                <Table.Td>
                  <Text component={Link} to={`/campaigns/${c.id}`} size="sm" fw={600} c="var(--fm-brand-text)">
                    {c.title}
                  </Text>
                </Table.Td>
                <Table.Td>{KIND_LABEL[c.kind]}</Table.Td>
                <Table.Td>{MECHANIC_LABEL[c.mechanic || 'lottery']}</Table.Td>
                <Table.Td>
                  <CampaignStatusBadge status={c.status} />
                </Table.Td>
                <Table.Td className="tabular">
                  {formatDate(c.startsAt)} → {formatDate(c.endsAt)}
                </Table.Td>
                <Table.Td ta="right">
                  {formatNumber(c.entriesCount)}
                  {c.maxEntries ? ` / ${formatNumber(c.maxEntries)}` : ''}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <CampaignFormModal
        opened={modalOpen}
        isSubmitting={submitting}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
      />
    </Stack>
  );
}
