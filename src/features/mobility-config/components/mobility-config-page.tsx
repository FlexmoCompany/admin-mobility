import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Grid, Group, NumberInput, SimpleGrid, Stack, Table, Tabs, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { formatDateTime, formatNumber, formatXof } from '@/shared/lib/format';
import { StatusBadge } from '@/shared/ui/badges';
import { ConfirmModal } from '@/shared/ui/confirm-modal';
import { KpiCard, KpiGrid } from '@/shared/ui/kpi-card';
import { PageHeader } from '@/shared/ui/page-header';
import { SectionCard } from '@/shared/ui/section-card';
import { TableCard } from '@/shared/ui/table-card';

import {
  getCockpitCashbackTotals,
  getMobilityConfig,
  listRuleVersions,
  listTierTransitions,
  putAgentConfig,
  putCashbackConfig,
  putReferralConfig,
  putWelcomeConfig,
  type MobilityTier,
} from '../api';
import { TeTreasuryTab } from './te-treasury-tab';

const TABS = ['cashback', 'referral', 'welcome', 'agent', 'treasury', 'journal'] as const;

function toastOk(msg: string) {
  notifications.show({ message: msg, color: 'green' });
}
function toastErr(error: Error) {
  notifications.show({ message: error.message || 'Erreur', color: 'red' });
}

function CashbackTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['mobility-config'], queryFn: getMobilityConfig });
  const versionsQuery = useQuery({
    queryKey: ['rule-versions', 'cashback_liter'],
    queryFn: () => listRuleVersions('cashback_liter'),
  });
  const totalsQuery = useQuery({
    queryKey: ['mobility-config', 'cockpit-totals'],
    queryFn: getCockpitCashbackTotals,
    retry: false,
  });
  const [bonus, setBonus] = useState<number | string>(20);
  const [minPayout, setMinPayout] = useState<number | string>(5000);
  const [gasoil, setGasoil] = useState<number | string>(725);
  const [essence, setEssence] = useState<number | string>(905);
  const [tiers, setTiers] = useState<MobilityTier[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const c = query.data?.config?.cashback;
    if (!c) return;
    setBonus(c.driverBonusPerLiter);
    setMinPayout(c.minPayout);
    setGasoil(c.products.find((p) => p.key === 'gasoil')?.refPricePerLiter ?? 725);
    setEssence(c.products.find((p) => p.key === 'essence')?.refPricePerLiter ?? 905);
    setTiers(c.tiers.map((t) => ({ ...t })));
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      putCashbackConfig({
        driverBonusPerLiter: Number(bonus),
        minPayout: Number(minPayout),
        products: [
          { key: 'gasoil', refPricePerLiter: Number(gasoil) },
          { key: 'essence', refPricePerLiter: Number(essence) },
        ],
        tiers: tiers.map((t) => ({
          fromLiters: Number(t.fromLiters),
          toLiters: t.toLiters == null ? null : Number(t.toLiters),
          ratePct: Number(t.ratePct),
        })),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mobility-config'] });
      void queryClient.invalidateQueries({ queryKey: ['rule-versions'] });
      setConfirmOpen(false);
      toastOk('Versions publiées (cashback, paliers, seuil)');
    },
    onError: toastErr,
  });

  const updateTier = (i: number, patch: Partial<MobilityTier>) => {
    setTiers((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  };

  const resetDraft = () => {
    const c = query.data?.config?.cashback;
    if (!c) return;
    setBonus(c.driverBonusPerLiter);
    setMinPayout(c.minPayout);
    setGasoil(c.products.find((p) => p.key === 'gasoil')?.refPricePerLiter ?? 725);
    setEssence(c.products.find((p) => p.key === 'essence')?.refPricePerLiter ?? 905);
    setTiers(c.tiers.map((t) => ({ ...t })));
  };

  const rv = query.data?.ruleVersions;
  const literV = rv?.cashback_liter?.version;
  const tierV = rv?.cashback_tier?.version;
  const thrV = rv?.bonus_threshold?.version;
  const totals = totalsQuery.data;
  const avgMargin =
    totals && totals.liters > 0
      ? (totals.totalReceivedFromPartner - totals.driverBonusPaid) / totals.liters
      : null;

  const versions = versionsQuery.data?.items ?? [];

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Publication versionnée">
        Publier crée la version N+1. Les pleins passés restent attachés à la version N. Total ne paie
        pas les 20 F/L ; le palier est un flux à part.
      </Alert>

      <Group gap="xs">
        <Badge color="blue">cashback_liter v{literV ?? '-'}</Badge>
        <Badge color="blue">cashback_tier v{tierV ?? '-'}</Badge>
        <Badge color="blue">bonus_threshold v{thrV ?? '-'}</Badge>
      </Group>

      <KpiGrid>
        <KpiCard label="Bonus chauffeur" value={`${formatNumber(Number(bonus), 2)} F/L`} />
        <KpiCard label="Seuil de déblocage de la jauge" value={formatXof(Number(minPayout))} />
        {totals && !totalsQuery.isError ? (
          <KpiCard label="Volume (cockpit)" value={`${formatNumber(totals.liters, 2)} L`} />
        ) : null}
        {avgMargin != null ? (
          <KpiCard
            label="Marge nette moyenne par litre"
            value={`${avgMargin >= 0 ? '+' : ''}${formatNumber(avgMargin, 2)} F`}
            tone={avgMargin >= 0 ? 'success' : 'error'}
          />
        ) : null}
      </KpiGrid>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="lg">
            <SectionCard
              title="Paliers de rétrocession"
              description="Taux reversé selon le volume de litres."
              action={
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => setTiers((prev) => [...prev, { fromLiters: 0, toLiters: null, ratePct: 0 }])}
                >
                  Ajouter un palier
                </Button>
              }
            >
              <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="md">
                {tiers.map((t, i) => (
                  <div className="fm-well" key={i}>
                    <Text size="xs" fw={600} tt="uppercase" c="var(--fm-text-caption)">
                      Palier {i + 1}
                    </Text>
                    <Text ff="var(--fm-font-title)" fz="lg" fw={700} className="tabular" mb="sm">
                      {t.toLiters == null
                        ? `Dès ${formatNumber(t.fromLiters)} L`
                        : `${formatNumber(t.fromLiters)} → ${formatNumber(t.toLiters)} L`}
                    </Text>
                    <Stack gap="xs">
                      <Group grow gap="xs">
                        <NumberInput
                          label="De (L)"
                          min={0}
                          allowDecimal={false}
                          value={t.fromLiters}
                          onChange={(v) => updateTier(i, { fromLiters: Number(v) || 0 })}
                        />
                        <NumberInput
                          label="À (L)"
                          min={0}
                          allowDecimal={false}
                          placeholder="∞"
                          value={t.toLiters ?? ''}
                          onChange={(v) =>
                            updateTier(i, { toLiters: v === '' || v == null ? null : Number(v) })
                          }
                        />
                      </Group>
                      <NumberInput
                        label="Taux (%)"
                        min={0}
                        decimalScale={2}
                        value={t.ratePct}
                        onChange={(v) => updateTier(i, { ratePct: Number(v) || 0 })}
                      />
                    </Stack>
                  </div>
                ))}
              </SimpleGrid>
            </SectionCard>

            <SectionCard title="Bonus chauffeur et seuil">
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <NumberInput label="Bonus chauffeur (F/L)" min={0} value={bonus} onChange={setBonus} />
                <NumberInput
                  label="Seuil de reversement (F)"
                  min={0}
                  allowDecimal={false}
                  value={minPayout}
                  onChange={setMinPayout}
                />
              </SimpleGrid>
            </SectionCard>

            <SectionCard title="Prix officiels de référence">
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <NumberInput label="Prix de référence gasoil (F/L)" min={0} value={gasoil} onChange={setGasoil} />
                <NumberInput label="Prix de référence essence (F/L)" min={0} value={essence} onChange={setEssence} />
              </SimpleGrid>
            </SectionCard>

            <Group justify="flex-end">
              <Button variant="default" onClick={resetDraft}>
                Réinitialiser la saisie
              </Button>
              <Button loading={save.isPending} onClick={() => setConfirmOpen(true)} disabled={query.isLoading}>
                Publier la nouvelle version
              </Button>
            </Group>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <SectionCard title="Journal des versions" description="cashback_liter">
            {versions.length === 0 ? (
              <Text c="dimmed" size="sm">
                Aucune version listée (la v1 est créée au premier démarrage du moteur).
              </Text>
            ) : (
              <Stack gap="sm">
                {versions.map((row) => (
                  <div className="fm-well" key={row._id}>
                    <Group justify="space-between" mb={4}>
                      <Text fw={600} className="tabular">
                        v{row.version}
                      </Text>
                      <StatusBadge tone={row.validTo ? 'neutral' : 'success'}>
                        {row.validTo ? 'Archivée' : 'Active'}
                      </StatusBadge>
                    </Group>
                    <Text size="sm" c="dimmed" className="tabular">
                      {row.validTo
                        ? `Du ${formatDateTime(row.validFrom)} au ${formatDateTime(row.validTo)}`
                        : `Depuis le ${formatDateTime(row.validFrom)}`}
                    </Text>
                  </div>
                ))}
              </Stack>
            )}
          </SectionCard>
        </Grid.Col>
      </Grid>

      <ConfirmModal
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Publier le cashback et les paliers"
        body="La nouvelle version s’applique dès maintenant."
        details={[
          { label: 'Bonus chauffeur', value: `${formatNumber(Number(bonus), 2)} F/L` },
          { label: 'Seuil de reversement', value: formatXof(Number(minPayout)) },
          { label: 'Paliers', value: tiers.length },
        ]}
        confirmLabel="Confirmer la publication"
        loading={save.isPending}
        onConfirm={() => save.mutate()}
      />
    </Stack>
  );
}

function ReferralTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['mobility-config'], queryFn: getMobilityConfig });
  const [reward, setReward] = useState<number | string>(250);
  const [cap, setCap] = useState<number | string>(4000);

  useEffect(() => {
    const r = query.data?.config?.referral;
    if (!r) return;
    setReward(r.reward);
    setCap(r.cap);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => putReferralConfig({ reward: Number(reward), cap: Number(cap) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mobility-config'] });
      toastOk('Parrainage enregistré');
    },
    onError: toastErr,
  });

  const refV = query.data?.ruleVersions?.referral?.version;

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Parrainage">
        Récompense versée au parrain. Publication versionnée : le passé reste figé.
      </Alert>
      {refV != null ? (
        <Badge color="blue" w="fit-content">
          referral v{refV}
        </Badge>
      ) : null}
      <KpiGrid cols={2}>
        <KpiCard label="Récompense" value={formatXof(Number(reward))} />
        <KpiCard label="Plafond" value={formatXof(Number(cap))} />
      </KpiGrid>
      <SectionCard title="Paramètres">
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <NumberInput label="Récompense (F)" min={0} allowDecimal={false} value={reward} onChange={setReward} />
            <NumberInput label="Plafond (F)" min={0} allowDecimal={false} value={cap} onChange={setCap} />
          </SimpleGrid>
          <Group justify="flex-end">
            <Button loading={save.isPending} onClick={() => save.mutate()} disabled={query.isLoading}>
              Enregistrer le parrainage
            </Button>
          </Group>
        </Stack>
      </SectionCard>
    </Stack>
  );
}

function WelcomeTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['mobility-config'], queryFn: getMobilityConfig });
  const [amount, setAmount] = useState<number | string>(2000);
  const [cap, setCap] = useState<number | string>(4000);

  useEffect(() => {
    const w = query.data?.config?.welcome;
    if (!w) return;
    setAmount(w.amount);
    setCap(w.cap);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => putWelcomeConfig({ amount: Number(amount), cap: Number(cap) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mobility-config'] });
      toastOk('Bienvenue enregistré');
    },
    onError: toastErr,
  });

  const welV = query.data?.ruleVersions?.welcome?.version;

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Bienvenue">
        Bonus au premier plein. Le plafond limite le bonus aux N premiers chauffeurs. Publication
        versionnée.
      </Alert>
      {welV != null ? (
        <Badge color="blue" w="fit-content">
          welcome v{welV}
        </Badge>
      ) : null}
      <KpiGrid cols={2}>
        <KpiCard label="Montant" value={formatXof(Number(amount))} />
        <KpiCard label="Plafond (N premiers)" value={formatNumber(Number(cap))} />
      </KpiGrid>
      <SectionCard title="Paramètres">
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <NumberInput label="Montant (F)" min={0} allowDecimal={false} value={amount} onChange={setAmount} />
            <NumberInput label="Plafond (N premiers)" min={0} allowDecimal={false} value={cap} onChange={setCap} />
          </SimpleGrid>
          <Group justify="flex-end">
            <Button loading={save.isPending} onClick={() => save.mutate()} disabled={query.isLoading}>
              Enregistrer la bienvenue
            </Button>
          </Group>
        </Stack>
      </SectionCard>
    </Stack>
  );
}

function AgentTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['mobility-config'], queryFn: getMobilityConfig });
  const [dailyBase, setDailyBase] = useState<number | string>(2000);
  const [dailyQuota, setDailyQuota] = useState<number | string>(5);
  const [extra, setExtra] = useState<number | string>(300);

  useEffect(() => {
    const a = query.data?.config?.agent;
    if (!a) return;
    setDailyBase(a.dailyBase);
    setDailyQuota(a.dailyQuota);
    setExtra(a.extraPerDriver);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      putAgentConfig({
        dailyBase: Number(dailyBase),
        dailyQuota: Number(dailyQuota),
        extraPerDriver: Number(extra),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['mobility-config'] });
      toastOk('Barème agents enregistré');
    },
    onError: toastErr,
  });

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Barème agents">
        Configuration hors grand livre. Base journalière, puis prime par effectif au-delà du quota.
      </Alert>
      <Badge color="gray" w="fit-content">
        hors grand livre
      </Badge>
      <KpiGrid cols={3}>
        <KpiCard label="Effectifs minimum par jour" value={formatNumber(Number(dailyQuota))} />
        <KpiCard label="Base du jour" value={formatXof(Number(dailyBase))} />
        <KpiCard label="Par effectif au-delà" value={formatXof(Number(extra))} />
      </KpiGrid>
      <SectionCard title="Paramètres">
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            <NumberInput
              label="Effectifs minimum par jour"
              min={0}
              allowDecimal={false}
              value={dailyQuota}
              onChange={setDailyQuota}
            />
            <NumberInput label="Base du jour (F)" min={0} allowDecimal={false} value={dailyBase} onChange={setDailyBase} />
            <NumberInput
              label="Par effectif au-delà (F)"
              min={0}
              allowDecimal={false}
              value={extra}
              onChange={setExtra}
            />
          </SimpleGrid>
          <Group justify="flex-end">
            <Button loading={save.isPending} onClick={() => save.mutate()} disabled={query.isLoading}>
              Enregistrer le barème
            </Button>
          </Group>
        </Stack>
      </SectionCard>
    </Stack>
  );
}

function JournalTab() {
  const query = useQuery({
    queryKey: ['tier-transitions'],
    queryFn: () => listTierTransitions({ limit: 100 }),
  });

  const total = query.data?.total ?? query.data?.items?.length ?? 0;

  return (
    <Stack gap="lg">
      <Alert color="blue" title="Journal des paliers">
        Passages de palier détectés à l’achat (lecture seule). Lien vers la fiche du plein.
      </Alert>
      <KpiGrid>
        <KpiCard label="Passages listés" value={query.isLoading ? '…' : formatNumber(total)} />
      </KpiGrid>
      <TableCard
        title="Historique"
        loading={query.isLoading}
        error={query.isError ? 'Impossible de charger le journal.' : null}
        empty={(query.data?.items?.length ?? 0) === 0}
        emptyMessage="Aucun passage de palier pour l’instant."
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Quand</Table.Th>
              <Table.Th>De → À</Table.Th>
              <Table.Th>Taux</Table.Th>
              <Table.Th ta="right">Au litre</Table.Th>
              <Table.Th>Achat</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(query.data?.items || []).map((row) => (
              <Table.Tr key={row._id}>
                <Table.Td>{formatDateTime(row.occurredAt)}</Table.Td>
                <Table.Td>
                  P{row.fromTierIndex} → P{row.toTierIndex}
                </Table.Td>
                <Table.Td>
                  {formatNumber(row.ratePctFrom, 2)} % → {formatNumber(row.ratePctTo, 2)} %
                </Table.Td>
                <Table.Td ta="right">{formatNumber(row.crossedAtLiters, 2)} L</Table.Td>
                <Table.Td>
                  <Text component={Link} to={`/fuel/${row.purchaseId}`} size="sm" c="blue">
                    {String(row.purchaseId).slice(-8)}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </TableCard>
    </Stack>
  );
}

export function MobilityConfigPage() {
  // `?tab=treasury` : lien direct depuis le bandeau du fonds TotalEnergies.
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = TABS.find((t) => t === requested) ?? 'cashback';
  const changeTab = (value: string | null) => {
    if (!value) return;
    setSearchParams(value === 'cashback' ? {} : { tab: value }, { replace: true });
  };

  return (
    <Stack gap="lg">
      <PageHeader title="Config Mobility" context="Règles de calcul" superadmin />
      <Text c="dimmed" size="sm">
        Cashback, parrainage et bienvenue : publication de versions, le passé reste figé. Agents et
        fonds TotalEnergies : configuration hors grand livre.
      </Text>
      <Tabs value={tab} onChange={changeTab}>
        <Tabs.List>
          <Tabs.Tab value="cashback">Cashback et paliers</Tabs.Tab>
          <Tabs.Tab value="referral">Parrainage</Tabs.Tab>
          <Tabs.Tab value="welcome">Bienvenue</Tabs.Tab>
          <Tabs.Tab value="agent">Agents</Tabs.Tab>
          <Tabs.Tab value="treasury">Fonds TotalEnergies</Tabs.Tab>
          <Tabs.Tab value="journal">Journal des paliers</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="cashback" pt="lg">
          <CashbackTab />
        </Tabs.Panel>
        <Tabs.Panel value="referral" pt="lg">
          <ReferralTab />
        </Tabs.Panel>
        <Tabs.Panel value="welcome" pt="lg">
          <WelcomeTab />
        </Tabs.Panel>
        <Tabs.Panel value="agent" pt="lg">
          <AgentTab />
        </Tabs.Panel>
        <Tabs.Panel value="treasury" pt="lg">
          <TeTreasuryTab />
        </Tabs.Panel>
        <Tabs.Panel value="journal" pt="lg">
          <JournalTab />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
