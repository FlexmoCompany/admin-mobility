import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Grid,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPhoto, IconPlayerPlayFilled } from '@tabler/icons-react';

import { formatDateTime, formatNumber } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';

import {
  APP_LABELS,
  archiveAnnouncement,
  audienceLabel,
  createStory,
  deleteAnnouncement,
  getAnnouncementStats,
  listAnnouncements,
  liveState,
  publishAnnouncement,
  updateStory,
  type Announcement,
  type AnnouncementApp,
  type AnnouncementLiveState,
  type AnnouncementStatus,
  type StoryInput,
} from '../api';
import { statsRates, storyCover } from '../story-form';
import { StoryFormModal, ctaTarget } from './story-form-modal';
import { StoryPlayer } from './story-player';

const QUERY_KEY = ['announcements'] as const;

const LIVE_BADGES: Record<AnnouncementLiveState, { label: string; tone: Tone }> = {
  live: { label: 'En ligne', tone: 'success' },
  scheduled: { label: 'Programmée', tone: 'info' },
  ended: { label: 'Terminée', tone: 'warning' },
  draft: { label: 'Brouillon', tone: 'warning' },
  archived: { label: 'Archivée', tone: 'neutral' },
};

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'La requête a échoué.');
const formatDate = (value?: string | null) => (value ? formatDateTime(value) : null);
const appOf = (a: Announcement): AnnouncementApp => (a.app === 'agent' ? 'agent' : 'driver');
const homeOf = (app: AnnouncementApp) => (app === 'agent' ? 'des agents' : 'des chauffeurs');

type Filter = 'all' | AnnouncementStatus;
type Confirm = { action: 'archive' | 'delete'; story: Announcement } | null;

interface StoriesPanelProps {
  canPublish: boolean;
  /** Incrémenté par le bouton de l'en-tête de page : ouvre une création. */
  createSignal: number;
}

/** Onglet « Nouveautés (plein écran) » de la page Annonces. */
export function StoriesPanel({ canPublish, createSignal }: StoriesPanelProps) {
  const queryClient = useQueryClient();
  const [app, setApp] = useState<AnnouncementApp>('driver');
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirm, setConfirmState] = useState<Confirm>(null);
  const [confirmOpened, setConfirmOpened] = useState(false);
  const setConfirm = (next: Confirm) => {
    if (next) setConfirmState(next);
    setConfirmOpened(next !== null);
  };

  useEffect(() => {
    if (createSignal === 0) return;
    setEditing(null);
    setFormError(null);
    setIsFormOpen(true);
  }, [createSignal]);

  const query = useQuery({
    queryKey: [...QUERY_KEY, 'story', app, filter],
    queryFn: () =>
      listAnnouncements({ format: 'story', app, status: filter === 'all' ? undefined : filter, limit: 100 }),
  });

  // Double filet : un serveur pas encore à jour ignorerait `format` / `app`.
  const items = useMemo(
    () => (query.data?.items ?? []).filter((a) => a.format === 'story' && appOf(a) === app),
    [query.data, app]
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const saveMutation = useMutation({
    mutationFn: async ({ input, publish }: { input: StoryInput; publish: boolean }) => {
      const saved = editing ? (await updateStory(editing._id, input)).announcement : (await createStory(input)).announcement;
      return publish ? (await publishAnnouncement(saved._id)).announcement : saved;
    },
    onSuccess: (saved, { input, publish }) => {
      void invalidate();
      setIsFormOpen(false);
      setSelectedId(saved._id);
      if (input.app !== app) setApp(input.app);
      notifications.show({
        color: 'green',
        title: publish ? 'Nouveauté publiée' : 'Nouveauté enregistrée',
        message: publish ? `« ${saved.title} » s'ouvrira à l'ouverture de l'app ${homeOf(input.app)}.` : `« ${saved.title} »`,
      });
    },
    onError: (error) => {
      void invalidate();
      setFormError(errorMessage(error));
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ action, id }: { action: 'publish' | 'archive' | 'delete'; id: string }) => {
      if (action === 'publish') return publishAnnouncement(id);
      if (action === 'archive') return archiveAnnouncement(id);
      return deleteAnnouncement(id);
    },
    onSuccess: (_data, { action }) => {
      void invalidate();
      setConfirm(null);
      notifications.show({
        color: action === 'delete' ? 'gray' : 'green',
        title: { publish: 'Nouveauté publiée', archive: 'Nouveauté archivée', delete: 'Nouveauté supprimée' }[action],
        message:
          action === 'archive'
            ? "Elle ne s'affiche plus dans l'app."
            : action === 'publish'
              ? `Elle s'ouvrira à l'ouverture de l'app ${homeOf(app)}.`
              : '',
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Action impossible', message: errorMessage(error) }),
  });

  const openEdit = (a: Announcement) => {
    setEditing(a);
    setFormError(null);
    setIsFormOpen(true);
  };

  const previewed = items.find((a) => a._id === selectedId) ?? items[0] ?? null;
  const liveCount = items.filter((a) => liveState(a) === 'live').length;

  return (
    <>
      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card padding={0}>
            <Group justify="space-between" gap="sm" className="fm-card-head">
              <div>
                <Title order={3}>Nouveautés plein écran</Title>
                <Text size="sm" c="dimmed">
                  {liveCount
                    ? `${liveCount} en ligne dans l’app ${homeOf(app)} (rond « Nouveautés » de l’accueil).`
                    : `Aucune nouveauté en ligne : le rond « Nouveautés » est masqué dans l’app ${homeOf(app)}.`}
                </Text>
              </div>
              <Group gap="sm">
                <SegmentedControl
                  value={app}
                  onChange={(v) => {
                    setApp(v as AnnouncementApp);
                    setSelectedId(null);
                  }}
                  data={[
                    { value: 'driver', label: 'Chauffeurs' },
                    { value: 'agent', label: 'Agents' },
                  ]}
                  data-testid="stories-app-filter"
                />
                <SegmentedControl
                  value={filter}
                  onChange={(v) => setFilter(v as Filter)}
                  data={[
                    { value: 'all', label: 'Toutes' },
                    { value: 'published', label: 'Publiées' },
                    { value: 'draft', label: 'Brouillons' },
                    { value: 'archived', label: 'Archivées' },
                  ]}
                />
              </Group>
            </Group>

            {query.isError ? (
              <Alert color="red" m="md">
                {errorMessage(query.error)}
              </Alert>
            ) : null}
            {query.isLoading ? (
              <Group justify="center" p="xl">
                <Loader size="sm" />
              </Group>
            ) : null}
            {!query.isLoading && items.length === 0 ? (
              <Text c="dimmed" ta="center" p="xl">
                Aucune nouveauté pour l’app {APP_LABELS[app].toLowerCase()}
                {filter === 'all' ? '' : ' avec ce filtre'}.
              </Text>
            ) : null}

            {items.map((a) => {
              const state = liveState(a);
              const badge = LIVE_BADGES[state];
              const busy = actionMutation.isPending && actionMutation.variables?.id === a._id;
              const cover = storyCover(a.slides);
              const slideCount = a.slides?.length ?? 0;
              return (
                <div
                  key={a._id}
                  className="fm-list-row"
                  data-selected={previewed?._id === a._id || undefined}
                  data-testid={`story-row-${a._id}`}
                  onClick={() => setSelectedId(a._id)}
                >
                  <Group justify="space-between" align="flex-start" gap="md" wrap="nowrap">
                    <Group align="flex-start" gap="md" wrap="nowrap" style={{ flex: 1, minWidth: 240 }}>
                      <StoryThumb cover={cover} video={a.slides?.[0]?.mediaType === 'video'} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Group gap="xs" mb={4}>
                          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                          <Text size="xs" c="dimmed">
                            {slideCount} écran{slideCount > 1 ? 's' : ''} · {audienceLabel(appOf(a), a.audience)}
                          </Text>
                        </Group>
                        <Button
                          variant="transparent"
                          p={0}
                          h="auto"
                          c="var(--mantine-color-text)"
                          fz="lg"
                          ta="left"
                          styles={{ label: { whiteSpace: 'normal' } }}
                          aria-pressed={previewed?._id === a._id}
                          onClick={() => setSelectedId(a._id)}
                        >
                          {a.title}
                        </Button>
                        {a.slides?.[0]?.title ? (
                          <Text size="sm" c="var(--fm-text-secondary)" lineClamp={1}>
                            {a.slides.map((s) => s.title).filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                        {a.ctaLabel ? (
                          <Text size="xs" c="var(--fm-brand-text)" mt={4}>
                            {a.ctaLabel} → {ctaTarget(appOf(a), a.ctaRoute, a.ctaUrl)}
                          </Text>
                        ) : null}
                        <Text size="xs" c="dimmed" mt={4}>
                          {a.startsAt ? `Du ${formatDate(a.startsAt)}` : 'Dès publication'}
                          {a.endsAt ? ` au ${formatDate(a.endsAt)}` : ', jusqu’à archivage'}
                          {a.publishedAt && a.status === 'published' ? ` · publiée le ${formatDate(a.publishedAt)}` : ''}
                        </Text>
                        {a.status !== 'draft' ? <StoryStatsLine id={a._id} /> : null}
                      </div>
                    </Group>
                    <Group gap="xs" wrap="nowrap" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() => openEdit(a)}
                        disabled={a.status === 'published' && !canPublish}
                        title={
                          a.status === 'published' && !canPublish
                            ? 'Nouveauté en ligne : modification réservée aux superadmins'
                            : undefined
                        }
                      >
                        Modifier
                      </Button>
                      {canPublish && a.status !== 'published' && state !== 'ended' ? (
                        <Button
                          size="xs"
                          loading={busy && actionMutation.variables?.action === 'publish'}
                          onClick={() => actionMutation.mutate({ action: 'publish', id: a._id })}
                          disabled={Boolean(a.endsAt && new Date(a.endsAt) <= new Date())}
                        >
                          Publier
                        </Button>
                      ) : null}
                      {a.status === 'published' ? (
                        <Button size="xs" variant="default" onClick={() => setConfirm({ action: 'archive', story: a })}>
                          Archiver
                        </Button>
                      ) : (
                        <Button size="xs" variant="subtle" color="red" onClick={() => setConfirm({ action: 'delete', story: a })}>
                          Supprimer
                        </Button>
                      )}
                    </Group>
                  </Group>
                </div>
              );
            })}
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Card style={{ position: 'sticky', top: 'calc(var(--app-shell-header-height, 64px) + 24px)' }}>
            <Group justify="space-between" mb="md">
              <Title order={3}>Aperçu {app === 'agent' ? 'FlexMo Agent' : 'Mobility Pay'}</Title>
              <Text size="xs" c="var(--fm-text-caption)">
                Lecteur plein écran
              </Text>
            </Group>
            {previewed ? (
              <Stack gap="md">
                <StoryPlayer
                  slides={previewed.slides ?? []}
                  cta={
                    previewed.ctaLabel
                      ? { label: previewed.ctaLabel, target: ctaTarget(appOf(previewed), previewed.ctaRoute, previewed.ctaUrl) }
                      : null
                  }
                  resetKey={previewed._id}
                />
                {previewed.status !== 'draft' ? <StoryStatsTiles id={previewed._id} /> : null}
              </Stack>
            ) : (
              <Text c="dimmed">Créez une nouveauté pour voir son aperçu.</Text>
            )}
          </Card>
        </Grid.Col>
      </Grid>

      <StoryFormModal
        opened={isFormOpen}
        story={editing}
        defaultApp={app}
        isSubmitting={saveMutation.isPending}
        canPublish={canPublish}
        error={formError}
        onClose={() => setIsFormOpen(false)}
        onSubmit={async (input, { publish }) => {
          setFormError(null);
          await saveMutation.mutateAsync({ input, publish }).catch(() => undefined);
        }}
      />

      <Modal
        opened={confirmOpened}
        onClose={() => setConfirm(null)}
        title={confirm?.action === 'archive' ? 'Archiver la nouveauté ?' : 'Supprimer la nouveauté ?'}
      >
        <Text size="sm">
          {confirm?.action === 'archive'
            ? `« ${confirm.story.title} » ne s'affichera plus dans l'app ${homeOf(appOf(confirm.story))}. Vous pourrez la republier.`
            : `« ${confirm?.story.title ?? ''} » sera supprimée définitivement.`}
        </Text>
        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={() => setConfirm(null)}>
            Annuler
          </Button>
          <Button
            color="red"
            loading={actionMutation.isPending}
            onClick={() => confirm && actionMutation.mutate({ action: confirm.action, id: confirm.story._id })}
          >
            {confirm?.action === 'archive' ? 'Archiver' : 'Supprimer'}
          </Button>
        </Group>
      </Modal>
    </>
  );
}

function StoryThumb({ cover, video }: { cover: string | null; video: boolean }) {
  return (
    <div
      aria-hidden
      style={{
        position: 'relative',
        width: 54,
        height: 96,
        flexShrink: 0,
        borderRadius: 10,
        overflow: 'hidden',
        background: cover ? `#000 center / cover no-repeat url("${cover}")` : 'linear-gradient(160deg, #1B47C4, #3F6AF4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
      }}
    >
      {video ? <IconPlayerPlayFilled size={18} style={{ opacity: 0.9 }} /> : cover ? null : <IconPhoto size={18} />}
    </div>
  );
}

function useStoryStats(id: string) {
  return useQuery({
    queryKey: [...QUERY_KEY, 'stats', id],
    queryFn: () => getAnnouncementStats(id),
    staleTime: 60_000,
    select: (data) => data.stats,
  });
}

const pctText = (pct: number | null) => (pct === null ? '' : ` (${pct} %)`);

/** Ligne de statistiques dans la liste. */
function StoryStatsLine({ id }: { id: string }) {
  const { data, isError } = useStoryStats(id);
  if (isError) return <Text size="xs" c="dimmed" mt={4}>Statistiques indisponibles.</Text>;
  if (!data) return null;
  const rates = statsRates(data);
  return (
    <Text size="xs" mt={4} className="tabular" data-testid={`story-stats-${id}`}>
      <b>{formatNumber(data.seen)}</b> vue{data.seen > 1 ? 's' : ''} · <b>{formatNumber(data.completed)}</b> jusqu’au bout
      {pctText(rates.completedPct)} · <b>{formatNumber(data.ctaTaps)}</b> touche{data.ctaTaps > 1 ? 's' : ''} sur le bouton
      {pctText(rates.ctaPct)}
    </Text>
  );
}

/** Tuiles de statistiques sous l'aperçu. */
function StoryStatsTiles({ id }: { id: string }) {
  const { data, isLoading, isError } = useStoryStats(id);
  if (isLoading) return <Loader size="xs" />;
  if (isError || !data) return <Text size="sm" c="dimmed">Statistiques indisponibles.</Text>;
  const rates = statsRates(data);
  const tiles = [
    { label: 'Vues', value: formatNumber(data.seen), hint: 'personnes uniques' },
    { label: 'Jusqu’au bout', value: formatNumber(data.completed), hint: rates.completedPct === null ? '—' : `${rates.completedPct} % des vues` },
    { label: 'Touches bouton', value: formatNumber(data.ctaTaps), hint: rates.ctaPct === null ? '—' : `${rates.ctaPct} % des vues` },
  ];
  return (
    <SimpleGrid cols={3} spacing="xs" data-testid="story-stats-tiles">
      {tiles.map((t) => (
        <div key={t.label} className="fm-well" style={{ padding: 10 }}>
          <Text size="xs" c="var(--fm-text-caption)">
            {t.label}
          </Text>
          <Text fw={700} fz="lg" className="tabular">
            {t.value}
          </Text>
          <Text size="xs" c="dimmed">
            {t.hint}
          </Text>
        </div>
      ))}
    </SimpleGrid>
  );
}
