import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Drawer,
  Group,
  Loader,
  Progress,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconCash, IconEye, IconPlus, IconSettings } from '@tabler/icons-react';

import {
  createCollector,
  getCollector,
  getCollectorsSummary,
  isStandAgentRole,
  listCollectors,
  recordHandover,
  updateCollector,
  type CollectorWithTill,
  type CreateCollectorPayload,
  type UpdateCollectorPayload,
} from '../api/collectors-api';
import { CollectorFormModal, HandoverModal } from './collector-modals';
import { DEFAULT_CEILING, dateTime, money, tillColor } from './format';

const statusBadge: Record<string, { label: string; color: string }> = {
  active: { label: 'Actif', color: 'green' },
  suspended: { label: 'Suspendu', color: 'red' },
  inactive: { label: 'Inactif', color: 'gray' },
};

const roleBadge: Record<string, { label: string; color: string }> = {
  recruiter: { label: 'Recruteur', color: 'blue' },
  collector: { label: 'Collecteur', color: 'teal' },
  mixte: { label: 'Mixte', color: 'violet' },
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Action impossible.');

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card withBorder radius="md" padding="lg">
      <Text size="xs" c="dimmed" fw={700}>
        {label}
      </Text>
      <Text fw={800} size="xl" mt={4}>
        {value}
      </Text>
      {hint ? (
        <Text size="xs" c="dimmed" mt={2}>
          {hint}
        </Text>
      ) : null}
    </Card>
  );
}

function GapBadge({ gap }: { gap: number }) {
  if (gap === 0) {
    return (
      <Badge color="green" variant="light">
        Sans écart
      </Badge>
    );
  }
  return (
    <Badge color="red" variant="light" leftSection={<IconAlertTriangle size={12} />} style={{ flexShrink: 0, overflow: 'visible' }}>
      Écart {gap > 0 ? '+' : '−'}
      {money(Math.abs(gap))}
    </Badge>
  );
}

function TillCell({ c }: { c: CollectorWithTill }) {
  if (!c.till) {
    return (
      <Text size="sm" c="dimmed">
        —
      </Text>
    );
  }
  const { cashOnHand, ceiling } = c.till;
  return (
    <Stack gap={4} miw={150}>
      <Group justify="space-between" gap={6}>
        <Text size="sm" fw={700}>
          {money(cashOnHand)}
        </Text>
        <Text size="xs" c="dimmed">
          / {money(ceiling)}
        </Text>
      </Group>
      <Progress value={Math.min(100, (cashOnHand / Math.max(1, ceiling)) * 100)} color={tillColor(cashOnHand, ceiling)} size="sm" />
    </Stack>
  );
}

/** Détail d'un collecteur : recharges espèces, remises à la patrouille, clôtures. */
function CollectorDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['collectors', 'detail', id],
    queryFn: () => getCollector(id as string),
    enabled: Boolean(id),
  });
  const d = query.data;

  return (
    <Drawer
      opened={Boolean(id)}
      onClose={onClose}
      position="right"
      size="xl"
      title={
        d
          ? `${d.collector.firstName} ${d.collector.lastName} · ${d.collector.zoneName ?? d.collector.station ?? d.collector.role}`
          : 'Agent'
      }
    >
      {query.isLoading ? <Loader /> : null}
      {query.error ? <Alert color="red">{errorText(query.error)}</Alert> : null}
      {d ? (
        <Stack>
          <SimpleGrid cols={{ base: 2, sm: 4 }}>
            {d.till ? (
              <>
                <Stat label="En caisse" value={money(d.till.cashOnHand)} hint={`Plafond ${money(d.till.ceiling)}`} />
                <Stat label="Encaissé (total)" value={money(d.till.totalCollected)} />
                <Stat label="Remis à la patrouille" value={money(d.till.totalHandedOver)} />
              </>
            ) : (
              <Stat label="Rôle" value={d.collector.role} />
            )}
            <Stat label="Chauffeurs inscrits" value={String(d.registeredDrivers)} />
          </SimpleGrid>
          <Text size="sm" c="dimmed">
            Identifiant app : {d.collector.phoneNumber} · réf. {d.collector.reference} · dernière connexion{' '}
            {dateTime(d.collector.lastLoginAt)}
          </Text>
          <Tabs defaultValue="recharges">
            <Tabs.List>
              <Tabs.Tab value="recharges">Recharges ({d.recharges.length})</Tabs.Tab>
              <Tabs.Tab value="handovers">Remises ({d.handovers.length})</Tabs.Tab>
              <Tabs.Tab value="closures">Clôtures ({d.closures.length})</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="recharges" pt="sm">
              {d.recharges.length === 0 ? (
                <Text c="dimmed">Aucune recharge espèces.</Text>
              ) : (
                <Table striped>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Date</Table.Th>
                      <Table.Th>Chauffeur</Table.Th>
                      <Table.Th>Montant</Table.Th>
                      <Table.Th>Référence</Table.Th>
                      <Table.Th>Reçu SMS</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {d.recharges.map((r) => (
                      <Table.Tr key={r.id}>
                        <Table.Td>{dateTime(r.createdAt)}</Table.Td>
                        <Table.Td>
                          <Text size="sm" fw={600}>
                            {r.driverName ?? '—'}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {r.driverPhone}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" fw={700}>
                            {money(r.amount)}
                          </Text>
                          {r.bonusAmount ? (
                            <Text size="xs" c="green">
                              + {money(r.bonusAmount)} bonus
                            </Text>
                          ) : null}
                          {r.status === 'cancelled' ? (
                            <Badge color="red" variant="light" size="xs">
                              Annulée
                            </Badge>
                          ) : null}
                        </Table.Td>
                        <Table.Td>
                          <Text size="xs" ff="monospace">
                            {r.reference}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            variant="light"
                            color={r.receiptSms === 'sent' ? 'green' : r.receiptSms === 'failed' ? 'red' : 'gray'}
                          >
                            {r.receiptSms === 'sent' ? 'Envoyé' : r.receiptSms === 'failed' ? 'Échec' : 'Inactif'}
                          </Badge>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Tabs.Panel>
            <Tabs.Panel value="handovers" pt="sm">
              {d.handovers.length === 0 ? (
                <Text c="dimmed">Aucune remise à la patrouille.</Text>
              ) : (
                <Table striped>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Date</Table.Th>
                      <Table.Th>Montant</Table.Th>
                      <Table.Th>Caisse avant → après</Table.Th>
                      <Table.Th>Enregistrée par</Table.Th>
                      <Table.Th>Note</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {d.handovers.map((h) => (
                      <Table.Tr key={h._id}>
                        <Table.Td>{dateTime(h.createdAt)}</Table.Td>
                        <Table.Td fw={700}>{money(h.amount)}</Table.Td>
                        <Table.Td>
                          {money(h.cashBefore)} → {money(h.cashAfter)}
                        </Table.Td>
                        <Table.Td>{h.receivedBy?.name ?? '—'}</Table.Td>
                        <Table.Td>{h.note ?? '—'}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Tabs.Panel>
            <Tabs.Panel value="closures" pt="sm">
              {d.closures.length === 0 ? (
                <Text c="dimmed">Aucune clôture de journée.</Text>
              ) : (
                <Table striped>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Date</Table.Th>
                      <Table.Th>Compté</Table.Th>
                      <Table.Th>Attendu</Table.Th>
                      <Table.Th>Écart</Table.Th>
                      <Table.Th>Remarque</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {d.closures.map((c) => (
                      <Table.Tr key={c._id}>
                        <Table.Td>{dateTime(c.createdAt)}</Table.Td>
                        <Table.Td>{money(c.declared)}</Table.Td>
                        <Table.Td>{money(c.expected)}</Table.Td>
                        <Table.Td>
                          <GapBadge gap={c.gap} />
                        </Table.Td>
                        <Table.Td>{c.note ?? '—'}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Tabs.Panel>
          </Tabs>
        </Stack>
      ) : null}
    </Drawer>
  );
}

export function CollectorsPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CollectorWithTill | null>(null);
  const [handoverFor, setHandoverFor] = useState<CollectorWithTill | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const summaryQuery = useQuery({ queryKey: ['collectors', 'summary'], queryFn: getCollectorsSummary });
  const listQuery = useQuery({ queryKey: ['collectors', 'list'], queryFn: listCollectors });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['collectors'] });

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateCollectorPayload) => createCollector(payload),
    onSuccess: async ({ collector }) => {
      closeForm();
      await refresh();
      notifications.show({
        color: 'green',
        title: 'Agent créé',
        message: `${collector.firstName} ${collector.lastName} peut se connecter à FlexMo Agent avec ${collector.phoneNumber}.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Création impossible', message: errorText(error) }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCollectorPayload }) => updateCollector(id, payload),
    onSuccess: async () => {
      closeForm();
      await refresh();
      notifications.show({ color: 'green', title: 'Agent mis à jour', message: 'Réglages enregistrés.' });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Mise à jour impossible', message: errorText(error) }),
  });

  const handoverMutation = useMutation({
    mutationFn: ({ id, amount, note }: { id: string; amount: number; note?: string }) => recordHandover(id, amount, note),
    onSuccess: async ({ handover, till }) => {
      setHandoverFor(null);
      await refresh();
      notifications.show({
        color: 'green',
        title: 'Remise enregistrée',
        message: `${money(handover.amount)} récupérés. Reste en caisse : ${money(till.cashOnHand)}.`,
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Remise impossible', message: errorText(error) }),
  });

  const s = summaryQuery.data;
  const collectors = listQuery.data ?? [];

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Text size="xs" fw={800} tt="uppercase" c="dimmed">
            Terrain
          </Text>
          <Title order={2}>Agents</Title>
          <Text c="dimmed" mt="sm">
            Recruteurs, collecteurs et mixtes — caisses stand et remises à la patrouille.
          </Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setFormOpen(true)}>
          Nouvel agent
        </Button>
      </Group>

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <Stat label="Stands actifs" value={s ? String(s.collectors) : '—'} hint="Collecteurs + mixtes" />
        <Stat label="Espèces dans les stands" value={s ? money(s.cashOnHand) : '—'} hint="À récupérer par la patrouille" />
        <Stat
          label="Encaissé sur 24 h"
          value={s ? money(s.last24h.amount) : '—'}
          hint={s ? `${s.last24h.count} recharge(s)` : undefined}
        />
        <Stat label="Remis à la patrouille" value={s ? money(s.handedOver) : '—'} hint="Depuis le début" />
      </SimpleGrid>

      <Card withBorder radius="md" padding={0}>
        {listQuery.isLoading ? (
          <Group p="lg">
            <Loader size="sm" />
          </Group>
        ) : null}
        {listQuery.error ? (
          <Alert color="red" m="md">
            {errorText(listQuery.error)}
          </Alert>
        ) : null}
        {listQuery.data && collectors.length === 0 ? (
          <Text c="dimmed" p="lg">
            Aucun agent. Créez le premier recruteur, collecteur ou mixte.
          </Text>
        ) : null}
        {collectors.length > 0 ? (
          <Table.ScrollContainer minWidth={1240}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Agent</Table.Th>
                  <Table.Th>Rôle</Table.Th>
                  <Table.Th>Zone</Table.Th>
                  <Table.Th>Stand</Table.Th>
                  <Table.Th>Caisse</Table.Th>
                  <Table.Th>Aujourd’hui</Table.Th>
                  <Table.Th>Dernière remise</Table.Th>
                  <Table.Th>Dernière clôture</Table.Th>
                  <Table.Th>Statut</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {collectors.map((c) => {
                  const st = statusBadge[c.status] ?? { label: c.status, color: 'gray' };
                  const rb = roleBadge[c.role] ?? { label: c.role || '—', color: 'gray' };
                  const stand = isStandAgentRole(c.role) && c.till;
                  return (
                    <Table.Tr key={c.id}>
                      <Table.Td>
                        <Text size="sm" fw={600}>
                          {c.firstName} {c.lastName}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {c.phoneNumber}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Badge color={rb.color} variant="light">
                          {rb.label}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{c.zoneName ?? 'Non rattaché'}</Text>
                      </Table.Td>
                      <Table.Td>{c.station ?? '—'}</Table.Td>
                      <Table.Td>
                        <TillCell c={c} />
                      </Table.Td>
                      <Table.Td>
                        {stand ? (
                          <>
                            <Text size="sm" fw={600}>
                              {money(c.till!.today.amount)}
                            </Text>
                            <Text size="xs" c="dimmed">
                              {c.till!.today.count} recharge(s)
                            </Text>
                          </>
                        ) : (
                          <Text size="sm" c="dimmed">
                            —
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {stand && c.till!.lastHandover ? (
                          <>
                            <Text size="sm">{money(c.till!.lastHandover.amount)}</Text>
                            <Text size="xs" c="dimmed">
                              {dateTime(c.till!.lastHandover.at)}
                            </Text>
                          </>
                        ) : (
                          <Text size="sm" c="dimmed">
                            —
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {stand && c.till!.lastClosure ? (
                          <Stack gap={2}>
                            <GapBadge gap={c.till!.lastClosure.gap} />
                            <Text size="xs" c="dimmed">
                              {dateTime(c.till!.lastClosure.at)}
                            </Text>
                          </Stack>
                        ) : (
                          <Text size="sm" c="dimmed">
                            —
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Badge color={st.color} variant="light">
                          {st.label}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap" justify="flex-end">
                          {stand ? (
                            <Button
                              size="xs"
                              variant="light"
                              leftSection={<IconCash size={14} />}
                              disabled={c.till!.cashOnHand <= 0}
                              onClick={() => setHandoverFor(c)}
                            >
                              Remise
                            </Button>
                          ) : null}
                          <Tooltip label="Détail">
                            <ActionIcon variant="subtle" onClick={() => setDetailId(c.id)} aria-label="Détail">
                              <IconEye size={18} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Réglages">
                            <ActionIcon
                              variant="subtle"
                              onClick={() => {
                                setEditing(c);
                                setFormOpen(true);
                              }}
                              aria-label="Réglages"
                            >
                              <IconSettings size={18} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        ) : null}
      </Card>

      <CollectorFormModal
        opened={formOpen}
        collector={editing}
        defaultCeiling={DEFAULT_CEILING}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={closeForm}
        onCreate={(payload) => createMutation.mutate(payload)}
        onUpdate={(id, payload) => updateMutation.mutate({ id, payload })}
      />
      <HandoverModal
        collector={
          handoverFor?.till ? { ...handoverFor, cashOnHand: handoverFor.till.cashOnHand } : null
        }
        isSubmitting={handoverMutation.isPending}
        onClose={() => setHandoverFor(null)}
        onSubmit={(id, amount, note) => handoverMutation.mutate({ id, amount, note })}
      />
      <CollectorDrawer id={detailId} onClose={() => setDetailId(null)} />
    </Stack>
  );
}
