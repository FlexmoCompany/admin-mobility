import { useMemo, useState } from 'react';
import { Badge, Button, Select, Stack, Table, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus, IconSearch } from '@tabler/icons-react';

import { AppFamilyTabs } from '@/features/navigation/components/app-family-tabs';
import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { InfoList, SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import { MOCK_APP_VERSIONS, MOCK_VERSION_ADOPTIONS } from '../mocks';
import type {
  AppVersion,
  PublishVersionPayload,
  VersionAdoption,
} from '../types';
import { PublishVersionModal } from './publish-version-modal';

const formatSize = (bytes: number) => `${formatNumber(bytes / 1_000_000, 1)} Mo`;

export function AppVersionsPage() {
  const [versions, setVersions] = useState<AppVersion[]>(MOCK_APP_VERSIONS);
  const [adoptions] = useState<VersionAdoption[]>(MOCK_VERSION_ADOPTIONS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [versionFilter, setVersionFilter] = useState<string | null>('');

  const currentVersion = useMemo(
    () => versions.find((item) => item.isCurrent) ?? versions[0],
    [versions]
  );

  const versionFilterOptions = useMemo(
    () => [
      { value: '', label: 'Toutes les versions' },
      ...versions.map((item) => ({
        value: item.version,
        label: `v${item.version}`,
      })),
    ],
    [versions]
  );

  const filteredAdoptions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return adoptions.filter((item) => {
      if (versionFilter && item.installedVersion !== versionFilter) {
        return false;
      }
      if (!term) return true;
      return (
        item.driverName.toLowerCase().includes(term) ||
        item.phone.toLowerCase().includes(term) ||
        item.installedVersion.includes(term)
      );
    });
  }, [adoptions, searchTerm, versionFilter]);

  const handlePublish = async (payload: PublishVersionPayload) => {
    setIsSubmitting(true);
    try {
      // ponytail: mock until files-service + versions API
      await new Promise((resolve) => setTimeout(resolve, 400));
      setVersions((prev) => [
        {
          id: `ver-${Date.now()}`,
          version: payload.version,
          changelog: payload.changelog,
          apkFileName: payload.apkFileName,
          apkSizeBytes: payload.apkSizeBytes,
          publishedAt: new Date().toISOString(),
          downloadCount: 0,
          isCurrent: true,
        },
        ...prev.map((item) => ({ ...item, isCurrent: false })),
      ]);
      notifications.show({
        title: 'Version ajoutée (mock)',
        message: 'LOCK — upload files-service / API bientôt.',
        color: 'blue',
      });
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetCurrent = (versionId: string) => {
    setVersions((prev) =>
      prev.map((item) => ({
        ...item,
        isCurrent: item.id === versionId,
      }))
    );
    notifications.show({
      title: 'Version courante mise à jour',
      message: 'LOCK — pas encore persisté côté API.',
      color: 'green',
    });
  };

  const totalDownloads = versions.reduce((sum, item) => sum + item.downloadCount, 0);
  const upToDateCount = adoptions.filter(
    (item) => item.installedVersion === currentVersion?.version
  ).length;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Versions app"
        superadmin
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setIsModalOpen(true)}>
            Publier une version
          </Button>
        }
      />
      <AppFamilyTabs />

      <Text c="dimmed" size="sm">
        Secours Play Store — publier des APK OTP Pay + suivre les téléchargements.
      </Text>

      <KpiGrid>
        <KpiCard label="Version courante" value={`v${currentVersion?.version ?? '—'}`} tone="info" />
        <KpiCard label="Versions publiées" value={formatNumber(versions.length)} />
        <KpiCard label="Téléchargements (toutes versions)" value={formatNumber(totalDownloads)} />
        <KpiCard
          label="Chauffeurs sur la version courante"
          value={`${formatNumber(upToDateCount)} / ${formatNumber(adoptions.length)}`}
        />
      </KpiGrid>

      <SectionCard
        title={`Version courante : v${currentVersion?.version ?? '—'}`}
        action={<StatusBadge tone="success">Courante</StatusBadge>}
      >
        <Stack gap="sm">
          <InfoList
            rows={[
              { label: 'Publiée le', value: formatDateTime(currentVersion?.publishedAt) },
              { label: 'Taille', value: currentVersion ? formatSize(currentVersion.apkSizeBytes) : '—' },
              { label: 'Fichier', value: currentVersion?.apkFileName ?? '—' },
            ]}
          />
          <Text size="sm" c="dimmed">
            {currentVersion?.changelog}
          </Text>
        </Stack>
      </SectionCard>

      <TableCard title="Historique des versions">
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Version</Table.Th>
              <Table.Th>Date</Table.Th>
              <Table.Th>Changelog</Table.Th>
              <Table.Th ta="right">Téléchargements</Table.Th>
              <Table.Th>Statut</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {versions.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>
                  <Text size="sm" fw={600}>
                    v{item.version}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {item.apkFileName}
                  </Text>
                </Table.Td>
                <Table.Td className="tabular">{formatDateTime(item.publishedAt)}</Table.Td>
                <Table.Td>
                  <Text size="sm" lineClamp={2} maw={320}>
                    {item.changelog}
                  </Text>
                </Table.Td>
                <Table.Td ta="right">{formatNumber(item.downloadCount)}</Table.Td>
                <Table.Td>
                  <StatusBadge tone={item.isCurrent ? 'success' : 'neutral'}>
                    {item.isCurrent ? 'Courante' : 'Ancienne'}
                  </StatusBadge>
                </Table.Td>
                <Table.Td ta="right">
                  {!item.isCurrent ? (
                    <Button size="xs" variant="default" onClick={() => handleSetCurrent(item.id)}>
                      Marquer courante
                    </Button>
                  ) : null}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <TableCard
        title="Adoptions chauffeurs"
        toolbar={
          <>
            <TextInput
              placeholder="Rechercher chauffeur / téléphone"
              leftSection={<IconSearch size={16} />}
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.currentTarget.value)}
              w={260}
            />
            <Select
              data={versionFilterOptions}
              value={versionFilter}
              onChange={setVersionFilter}
              w={200}
              clearable={false}
            />
          </>
        }
        empty={filteredAdoptions.length === 0}
        emptyMessage="Aucune adoption pour ce filtre."
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Chauffeur</Table.Th>
              <Table.Th>Téléphone</Table.Th>
              <Table.Th>Version installée</Table.Th>
              <Table.Th>Dernier téléchargement</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {filteredAdoptions.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>{item.driverName}</Table.Td>
                <Table.Td className="tabular">{item.phone}</Table.Td>
                <Table.Td>
                  <Badge variant="outline">v{item.installedVersion}</Badge>
                </Table.Td>
                <Table.Td className="tabular">{formatDateTime(item.lastDownloadAt)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>

      <PublishVersionModal
        opened={isModalOpen}
        isSubmitting={isSubmitting}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handlePublish}
      />
    </Stack>
  );
}
