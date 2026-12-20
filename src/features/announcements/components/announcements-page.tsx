import { useMemo, useState } from 'react';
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
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';

import {
  CTA_ROUTES,
  KIND_LABELS,
  archiveAnnouncement,
  audienceLabel,
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  liveState,
  publishAnnouncement,
  updateAnnouncement,
  type Announcement,
  type AnnouncementInput,
  type AnnouncementLiveState,
  type AnnouncementStatus,
} from '../api';
import { useAuthStore } from '@/features/auth/auth-store';
import { AppFamilyTabs } from '@/features/navigation/components/app-family-tabs';
import { formatDateTime } from '@/shared/lib/format';
import { StatusBadge, type Tone } from '@/shared/ui/badges';
import { PageHeader } from '@/shared/ui/page-header';

import { AnnouncementFormModal } from './announcement-form-modal';
import { AnnouncementPreview } from './announcement-preview';
import { StoriesPanel } from './stories-panel';

const QUERY_KEY = ['announcements'] as const;

const formatDate = (value?: string | null) => (value ? formatDateTime(value) : null);

const LIVE_BADGES: Record<AnnouncementLiveState, { label: string; tone: Tone }> = {
  live: { label: 'En ligne', tone: 'success' },
  scheduled: { label: 'Programmée', tone: 'info' },
  ended: { label: 'Terminée', tone: 'warning' },
  draft: { label: 'Brouillon', tone: 'warning' },
  archived: { label: 'Archivée', tone: 'neutral' },
};

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'La requête a échoué.');

type Filter = 'all' | AnnouncementStatus;
/** Onglet de la page, gardé dans l'URL (`?vue=nouveautes`). */
type View = 'cartes' | 'nouveautes';
type Confirm = { action: 'archive' | 'delete'; announcement: Announcement } | null;

export function AnnouncementsPage() {
  const queryClient = useQueryClient();
  // Publier et modifier une annonce en ligne : superadmin (verifie aussi par support-service).
  const canPublish = useAuthStore((state) => state.operator?.role === 'superadmin');
  const [searchParams, setSearchParams] = useSearchParams();
  const view: View = searchParams.get('vue') === 'nouveautes' ? 'nouveautes' : 'cartes';
  const setView = (next: View) =>
    setSearchParams(
      (params) => {
        if (next === 'nouveautes') params.set('vue', next);
        else params.delete('vue');
        return params;
      },
      { replace: true }
    );
  const [storyCreateSignal, setStoryCreateSignal] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Le contenu reste en place pendant l'animation de fermeture du modal.
  const [confirm, setConfirmState] = useState<Confirm>(null);
  const [confirmOpened, setConfirmOpened] = useState(false);
  const setConfirm = (next: Confirm) => {
    if (next) setConfirmState(next);
    setConfirmOpened(next !== null);
  };

  const query = useQuery({
    queryKey: [...QUERY_KEY, 'card', filter],
    queryFn: () => listAnnouncements({ format: 'card', status: filter === 'all' ? undefined : filter, limit: 100 }),
  });

  // Les nouveautés plein écran ont leur onglet : seules les cartes restent ici.
  const items = useMemo(() => (query.data?.items ?? []).filter((a) => (a.format ?? 'card') === 'card'), [query.data]);
  // Celle que voit un chauffeur visé par « tous » : la plus récemment publiée en ligne.
  const current = useMemo(
    () =>
      items
        .filter((a) => liveState(a) === 'live' && a.audience === 'all')
        .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))[0] ?? null,
    [items]
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const saveMutation = useMutation({
    mutationFn: async ({ input, publish }: { input: AnnouncementInput; publish: boolean }) => {
      const saved = editing
        ? (await updateAnnouncement(editing._id, input)).announcement
        : (await createAnnouncement(input)).announcement;
      return publish ? (await publishAnnouncement(saved._id)).announcement : saved;
    },
    onSuccess: (saved, { publish }) => {
      void invalidate();
      setIsFormOpen(false);
      notifications.show({
        color: 'green',
        title: publish ? 'Annonce publiée' : 'Annonce enregistrée',
        message: publish ? `« ${saved.title} » est visible sur l'accueil des chauffeurs.` : `« ${saved.title} »`,
      });
    },
    onError: (error) => {
      // Une creation reussie suivie d'une publication refusee laisse un brouillon : rafraichir.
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
        title: { publish: 'Annonce publiée', archive: 'Annonce archivée', delete: 'Annonce supprimée' }[action],
        message:
          action === 'archive' ? "Elle n'apparaît plus sur l'accueil des chauffeurs." : action === 'publish' ? 'Visible sur l\'accueil des chauffeurs.' : '',
      });
    },
    onError: (error) => notifications.show({ color: 'red', title: 'Action impossible', message: errorMessage(error) }),
  });

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setIsFormOpen(true);
  };
  const openEdit = (a: Announcement) => {
    setEditing(a);
    setFormError(null);
    setIsFormOpen(true);
  };

  const ctaText = (a: Announcement) => {
    if (!a.ctaLabel) return null;
    const target = a.ctaRoute ? CTA_ROUTES.find((r) => r.value === a.ctaRoute)?.label ?? a.ctaRoute : a.ctaUrl;
    return `${a.ctaLabel} → ${target}`;
  };

  // L'aperçu suit la ligne choisie, sinon l'annonce en ligne.
  const previewed = items.find((a) => a._id === selectedId) ?? current ?? items[0] ?? null;

  return (
    <Stack gap="lg">
      <PageHeader
        title="Annonces"
        context={view === 'nouveautes' ? 'Apps chauffeur et agent' : 'App chauffeur'}
        actions={
          view === 'nouveautes' ? (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setStoryCreateSignal((n) => n + 1)}>
              Nouvelle nouveauté
            </Button>
          ) : (
            <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
              Nouvelle annonce
            </Button>
          )
        }
      />
      <AppFamilyTabs />

      <Tabs value={view} onChange={(value) => value && setView(value as View)} variant="pills">
        <Tabs.List>
          <Tabs.Tab value="cartes" data-testid="announcements-view-cards">
            Cartes d’accueil
          </Tabs.Tab>
          <Tabs.Tab value="nouveautes" data-testid="announcements-view-stories">
            Nouveautés (plein écran)
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>

      {!canPublish ? (
        <Alert color="blue" data-testid="announcements-superadmin-notice">
          Vous pouvez préparer des brouillons et archiver une annonce ou une nouveauté. La publication, et la
          modification d&apos;une annonce ou d&apos;une nouveauté en ligne, sont réservées aux superadmins.
        </Alert>
      ) : null}

      {view === 'nouveautes' ? <StoriesPanel canPublish={canPublish} createSignal={storyCreateSignal} /> : null}

      <Grid gutter="lg" display={view === 'cartes' ? undefined : 'none'}>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card padding={0}>
            <Group justify="space-between" gap="sm" className="fm-card-head">
              <div>
                <Title order={3}>Cartes d’accueil</Title>
                <Text size="sm" c="dimmed">
                  {current
                    ? `En ce moment sur l’accueil : « ${current.title} »`
                    : 'Aucune annonce en ligne : la carte est masquée dans l’app.'}
                </Text>
              </div>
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
                Aucune annonce{filter === 'all' ? '' : ' pour ce filtre'}.
              </Text>
            ) : null}

            {items.map((a) => {
              const state = liveState(a);
              const badge = LIVE_BADGES[state];
              const busy = actionMutation.isPending && actionMutation.variables?.id === a._id;
              return (
                <div
                  key={a._id}
                  className="fm-list-row"
                  data-selected={previewed?._id === a._id || undefined}
                  data-testid={`announcement-row-${a._id}`}
                  onClick={() => setSelectedId(a._id)}
                >
                  <Group justify="space-between" align="flex-start" gap="md">
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <Group gap="xs" mb={4}>
                        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                        <Text size="xs" c="dimmed">
                          {KIND_LABELS[a.kind]} · {audienceLabel('driver', a.audience)}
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
                      <Text size="sm" c="var(--fm-text-secondary)" lineClamp={2}>
                        {a.body}
                      </Text>
                      {ctaText(a) ? (
                        <Text size="xs" c="var(--fm-brand-text)" mt={4}>
                          {ctaText(a)}
                        </Text>
                      ) : null}
                      <Text size="xs" c="dimmed" mt={4}>
                        {a.startsAt ? `Du ${formatDate(a.startsAt)}` : 'Dès publication'}
                        {a.endsAt ? ` au ${formatDate(a.endsAt)}` : ', jusqu’à archivage'}
                        {a.publishedAt && a.status === 'published' ? ` · publiée le ${formatDate(a.publishedAt)}` : ''}
                      </Text>
                    </div>
                    <Group gap="xs" wrap="nowrap">
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() => openEdit(a)}
                        disabled={a.status === 'published' && !canPublish}
                        title={
                          a.status === 'published' && !canPublish
                            ? 'Annonce en ligne : modification réservée aux superadmins'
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
                        <Button size="xs" variant="default" onClick={() => setConfirm({ action: 'archive', announcement: a })}>
                          Archiver
                        </Button>
                      ) : (
                        <Button size="xs" variant="subtle" color="red" onClick={() => setConfirm({ action: 'delete', announcement: a })}>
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
              <Title order={3}>Aperçu Mobility Pay</Title>
              <Text size="xs" c="var(--fm-text-caption)">
                Écran d’accueil
              </Text>
            </Group>
            {previewed ? (
              <AnnouncementPreview
                kind={previewed.kind}
                title={previewed.title}
                body={previewed.body}
                ctaLabel={previewed.ctaLabel}
                hasTarget={Boolean(previewed.ctaRoute || previewed.ctaUrl)}
              />
            ) : (
              <Text c="dimmed">Créez une annonce pour voir son aperçu.</Text>
            )}
          </Card>
        </Grid.Col>
      </Grid>

      <AnnouncementFormModal
        opened={isFormOpen}
        announcement={editing}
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
        title={confirm?.action === 'archive' ? "Archiver l'annonce ?" : "Supprimer l'annonce ?"}
      >
        <Text size="sm">
          {confirm?.action === 'archive'
            ? `« ${confirm.announcement.title} » disparaîtra de l'accueil des chauffeurs. Vous pourrez la republier.`
            : `« ${confirm?.announcement.title ?? ''} » sera supprimée définitivement.`}
        </Text>
        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={() => setConfirm(null)}>
            Annuler
          </Button>
          <Button
            color="red"
            loading={actionMutation.isPending}
            onClick={() => confirm && actionMutation.mutate({ action: confirm.action, id: confirm.announcement._id })}
          >
            {confirm?.action === 'archive' ? 'Archiver' : 'Supprimer'}
          </Button>
        </Group>
      </Modal>
    </Stack>
  );
}
