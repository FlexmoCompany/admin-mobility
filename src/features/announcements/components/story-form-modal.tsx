import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  FileButton,
  Grid,
  Group,
  Modal,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { IconArrowDown, IconArrowUp, IconEye, IconPlus, IconTrash, IconUpload } from '@tabler/icons-react';
import dayjs from 'dayjs';

import { toIsoDateTime } from '@/shared/lib/date-input';

import {
  APP_LABELS,
  STORY_LIMITS,
  audiencesFor,
  uploadStoryMedia,
  ctaRoutesFor,
  type Announcement,
  type AnnouncementApp,
  type AnnouncementAudience,
  type StoryInput,
  type StoryMediaType,
} from '../api';
import {
  changeApp,
  countErrors,
  emptySlide,
  emptyStoryForm,
  formToStoryInput,
  hasErrors,
  moveSlide,
  slideToApi,
  storyToForm,
  validateStory,
  type CtaMode,
  type SlideFormValues,
  type StoryFormValues,
} from '../story-form';
import { StoryPlayer, type StoryPlayerCta } from './story-player';

interface StoryFormModalProps {
  opened: boolean;
  /** Nouveauté à modifier ; absente pour une création. */
  story: Announcement | null;
  /** App proposée à la création (filtre courant de la liste). */
  defaultApp: AnnouncementApp;
  isSubmitting: boolean;
  canPublish: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: StoryInput, options: { publish: boolean }) => Promise<void>;
}

// Les liens http locaux ne servent qu'au développement (serveur factice) ;
// support-service n'accepte que du https.
const VALIDATE_OPTIONS = { allowLocalHttp: import.meta.env.DEV };

const MEDIA_TYPES: { value: StoryMediaType; label: string }[] = [
  { value: 'video', label: 'Vidéo' },
  { value: 'image', label: 'Image' },
  { value: 'none', label: 'Aucun' },
];

/** Destination lisible du bouton, pour la liste et l'aperçu. */
export function ctaTarget(app: AnnouncementApp, route: string | null | undefined, url: string | null | undefined) {
  if (route) return ctaRoutesFor(app).find((r) => r.value === route)?.label ?? route;
  return url ?? '';
}

export function StoryFormModal({
  opened,
  story,
  defaultApp,
  isSubmitting,
  canPublish,
  error,
  onClose,
  onSubmit,
}: StoryFormModalProps) {
  const [values, setValues] = useState<StoryFormValues>(() => emptyStoryForm(defaultApp));
  const [attempted, setAttempted] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewTick, setPreviewTick] = useState(0);

  useEffect(() => {
    if (!opened) return;
    setValues(story ? storyToForm(story) : emptyStoryForm(defaultApp));
    setAttempted(false);
    setPreviewIndex(0);
    setPreviewTick((t) => t + 1);
  }, [opened, story, defaultApp]);

  const set = <K extends keyof StoryFormValues>(key: K, value: StoryFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const setSlide = (index: number, patch: Partial<SlideFormValues>) =>
    setValues((v) => ({ ...v, slides: v.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));

  const errors = useMemo(() => validateStory(values, VALIDATE_OPTIONS), [values]);
  const invalid = hasErrors(errors);
  // Les champs obligatoires restés vides ne s'affichent en rouge qu'après un essai d'envoi.
  const show = (message: string | undefined, value: unknown) =>
    attempted || (typeof value === 'string' ? value.trim() !== '' : value !== '' && value !== null) ? message : undefined;

  const previewSlides = useMemo(() => values.slides.map(slideToApi), [values.slides]);
  const previewCta: StoryPlayerCta | null =
    values.ctaMode === 'none'
      ? null
      : { label: values.ctaLabel.trim(), target: ctaTarget(values.app, values.ctaMode === 'route' ? values.ctaRoute : null, values.ctaUrl.trim()) || '—' };
  const safePreviewIndex = Math.min(previewIndex, values.slides.length - 1);

  const showSlide = (index: number) => {
    setPreviewIndex(index);
    setPreviewTick((t) => t + 1);
  };

  const addSlide = () => {
    // Un nouvel écran reprend le type du précédent : une suite de vidéos reste une suite de vidéos.
    setValues((v) => ({ ...v, slides: [...v.slides, emptySlide(v.slides[v.slides.length - 1]?.mediaType ?? 'video')] }));
    showSlide(values.slides.length);
  };
  const removeSlide = (index: number) => {
    setValues((v) => ({ ...v, slides: v.slides.filter((_, i) => i !== index) }));
    showSlide(Math.max(0, Math.min(index, values.slides.length - 2)));
  };
  const move = (index: number, delta: -1 | 1) => {
    setValues((v) => ({ ...v, slides: moveSlide(v.slides, index, delta) }));
    showSlide(index + delta);
  };

  const endInPast = Boolean(values.endsAt && !dayjs(values.endsAt).isAfter(dayjs()));
  const isPublished = story?.status === 'published';

  const submit = (publish: boolean) => {
    setAttempted(true);
    if (invalid) return;
    void onSubmit(formToStoryInput(values), { publish });
  };

  const routes = ctaRoutesFor(values.app);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={story ? 'Modifier la nouveauté' : 'Nouvelle nouveauté (plein écran)'}
      centered
      size={1140}
    >
      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="lg">
            <Stack gap="sm">
              <TextInput
                label="Titre interne"
                placeholder="Lancement du paiement OTP"
                value={values.title}
                maxLength={STORY_LIMITS.title}
                description={`${values.title.length}/${STORY_LIMITS.title} — visible seulement dans l'admin`}
                onChange={(e) => set('title', e.currentTarget.value)}
                error={show(errors.title, values.title)}
                required
              />
              <div>
                <Text size="sm" fw={500} mb={4}>
                  App
                </Text>
                <SegmentedControl
                  fullWidth
                  value={values.app}
                  onChange={(v) => setValues((cur) => changeApp(cur, v as AnnouncementApp))}
                  data={(['driver', 'agent'] as AnnouncementApp[]).map((value) => ({
                    value,
                    label: value === 'driver' ? 'Chauffeurs (Mobility Pay)' : 'Agents (FlexMo Agent)',
                  }))}
                  data-testid="story-app"
                />
              </div>
              <Select
                label="Audience"
                data={audiencesFor(values.app)}
                value={values.audience}
                onChange={(v) => v && set('audience', v as AnnouncementAudience)}
                allowDeselect={false}
                error={errors.audience}
                description={values.app === 'agent' ? 'Un agent « mixte » est à la fois collecteur et recruteur.' : undefined}
              />
              <Group grow align="flex-start">
                <DateTimePicker
                  valueFormat="DD/MM/YYYY HH:mm"
                  clearable
                  label="Début (facultatif)"
                  description="Vide : dès la publication"
                  placeholder="Dès la publication"
                  value={values.startsAt || null}
                  maxDate={values.endsAt || undefined}
                  onChange={(value) => set('startsAt', toIsoDateTime(value))}
                />
                <DateTimePicker
                  valueFormat="DD/MM/YYYY HH:mm"
                  clearable
                  label="Fin (facultatif)"
                  description="Vide : jusqu'à l'archivage"
                  placeholder="Jusqu'à l'archivage"
                  value={values.endsAt || null}
                  minDate={values.startsAt || undefined}
                  onChange={(value) => set('endsAt', toIsoDateTime(value))}
                  error={errors.endsAt ?? (endInPast ? 'Date déjà passée.' : undefined)}
                />
              </Group>
            </Stack>

            <Stack gap="sm">
              <Group justify="space-between">
                <Title order={4}>
                  Écrans ({values.slides.length}/{STORY_LIMITS.maxSlides})
                </Title>
                <Button
                  size="xs"
                  variant="light"
                  leftSection={<IconPlus size={14} />}
                  onClick={addSlide}
                  disabled={values.slides.length >= STORY_LIMITS.maxSlides}
                >
                  Ajouter un écran
                </Button>
              </Group>
              {errors.slides ? (
                <Text size="sm" c="red">
                  {errors.slides}
                </Text>
              ) : null}

              {values.slides.map((slide, i) => (
                <SlideEditor
                  key={slide.key}
                  index={i}
                  slide={slide}
                  isLast={i === values.slides.length - 1}
                  count={values.slides.length}
                  previewed={i === safePreviewIndex}
                  errors={errors.slideErrors[i] ?? {}}
                  show={show}
                  onChange={(patch) => setSlide(i, patch)}
                  onFocus={() => {
                    if (i !== safePreviewIndex) showSlide(i);
                  }}
                  onPreview={() => showSlide(i)}
                  onMove={(delta) => move(i, delta)}
                  onRemove={() => removeSlide(i)}
                />
              ))}
            </Stack>

            <Stack gap="sm">
              <div>
                <Title order={4}>Bouton d’action</Title>
                <Text size="xs" c="dimmed">
                  Affiché sur le dernier écran.
                </Text>
              </div>
              <SegmentedControl
                fullWidth
                value={values.ctaMode}
                onChange={(v) => set('ctaMode', v as CtaMode)}
                data={[
                  { value: 'none', label: 'Aucun' },
                  { value: 'route', label: "Écran de l'app" },
                  { value: 'url', label: 'Lien web' },
                ]}
              />
              {values.ctaMode !== 'none' ? (
                <Group grow align="flex-start">
                  <TextInput
                    label="Libellé du bouton"
                    placeholder="Essayer"
                    value={values.ctaLabel}
                    maxLength={STORY_LIMITS.ctaLabel}
                    description={`${values.ctaLabel.length}/${STORY_LIMITS.ctaLabel}`}
                    onChange={(e) => set('ctaLabel', e.currentTarget.value)}
                    error={show(errors.ctaLabel, values.ctaLabel)}
                    required
                  />
                  {values.ctaMode === 'route' ? (
                    <Select
                      label={`Écran ouvert (app ${APP_LABELS[values.app].toLowerCase()})`}
                      placeholder="Choisir un écran"
                      data={routes}
                      value={values.ctaRoute}
                      onChange={(v) => set('ctaRoute', v)}
                      error={show(errors.ctaRoute, values.ctaRoute)}
                      required
                    />
                  ) : (
                    <TextInput
                      label="Lien"
                      placeholder="https://…"
                      value={values.ctaUrl}
                      onChange={(e) => set('ctaUrl', e.currentTarget.value)}
                      error={show(errors.ctaUrl, values.ctaUrl)}
                      required
                    />
                  )}
                </Group>
              ) : null}
            </Stack>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 5 }}>
          {/* Reste visible sous l'en-tête collant du modal (60 px) pendant le défilement des écrans. */}
          <Stack gap="xs" className="fm-well" style={{ position: 'sticky', top: 76 }}>
            <Group justify="space-between">
              <Text size="sm" fw={500}>
                Aperçu {values.app === 'agent' ? 'FlexMo Agent' : 'Mobility Pay'}
              </Text>
              <Badge variant="light" size="sm">
                Lecture réelle
              </Badge>
            </Group>
            <StoryPlayer slides={previewSlides} cta={previewCta} startIndex={safePreviewIndex} resetKey={previewTick} />
            <Text size="xs" c="dimmed">
              Clic à droite : écran suivant · à gauche : précédent · appui long : pause. Le bouton d’action ne quitte pas
              l’aperçu : il indique où il mène. La story s’ouvre seule une fois à l’ouverture de l’app, puis reste dans le
              rond « Nouveautés » de l’accueil.
            </Text>
          </Stack>
        </Grid.Col>
      </Grid>

      {attempted && invalid ? (
        <Alert color="red" mt="md" variant="light" data-testid="story-form-errors">
          {countErrors(errors) > 1 ? `${countErrors(errors)} champs à corriger` : '1 champ à corriger'} (en rouge).
        </Alert>
      ) : null}
      {error ? (
        <Alert color="red" mt="md" variant="light">
          {error}
        </Alert>
      ) : null}

      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onClose} disabled={isSubmitting}>
          Annuler
        </Button>
        {isPublished ? (
          <Button onClick={() => submit(false)} loading={isSubmitting}>
            Enregistrer (en ligne)
          </Button>
        ) : (
          <>
            <Button variant="light" onClick={() => submit(false)} loading={isSubmitting}>
              Enregistrer le brouillon
            </Button>
            {canPublish ? (
              <Button onClick={() => submit(true)} loading={isSubmitting} disabled={endInPast}>
                Enregistrer et publier
              </Button>
            ) : null}
          </>
        )}
      </Group>
    </Modal>
  );
}

/** Bouton « Téléverser » : envoie le fichier au files-service et remplit le lien. */
function UploadLink({
  accept,
  label,
  onUploaded,
}: {
  accept: string;
  label: string;
  onUploaded: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onUploaded(await uploadStoryMedia(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Téléversement échoué');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Group gap="xs" wrap="nowrap" align="center">
      <FileButton accept={accept} onChange={(f) => void pick(f)} disabled={busy}>
        {(props) => (
          <Button {...props} size="xs" variant="light" leftSection={<IconUpload size={14} />} loading={busy}>
            {label}
          </Button>
        )}
      </FileButton>
      {error ? (
        <Text size="xs" c="red" role="alert">
          {error}
        </Text>
      ) : null}
    </Group>
  );
}

interface SlideEditorProps {
  index: number;
  slide: SlideFormValues;
  isLast: boolean;
  count: number;
  previewed: boolean;
  errors: Partial<Record<'mediaUrl' | 'posterUrl' | 'durationSec' | 'title' | 'text', string>>;
  show: (message: string | undefined, value: unknown) => string | undefined;
  onChange: (patch: Partial<SlideFormValues>) => void;
  onFocus: () => void;
  onPreview: () => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}

function SlideEditor({
  index,
  slide,
  isLast,
  count,
  previewed,
  errors,
  show,
  onChange,
  onFocus,
  onPreview,
  onMove,
  onRemove,
}: SlideEditorProps) {
  const isVideo = slide.mediaType === 'video';
  const maxSec = (isVideo ? STORY_LIMITS.maxVideoDurationMs : STORY_LIMITS.maxStillDurationMs) / 1000;

  return (
    <Paper
      withBorder
      p="sm"
      radius="md"
      onFocusCapture={onFocus}
      data-testid={`story-slide-${index}`}
      style={previewed ? { borderColor: 'var(--mantine-primary-color-filled)' } : undefined}
    >
      <Group justify="space-between" mb="xs" wrap="nowrap">
        <Group gap="xs">
          <Text fw={600}>Écran {index + 1}</Text>
          {isLast ? (
            <Badge variant="light" color="gray" size="sm">
              Dernier écran
            </Badge>
          ) : null}
        </Group>
        <Group gap={4} wrap="nowrap">
          <Tooltip label="Voir dans l'aperçu">
            <ActionIcon variant="subtle" color="gray" onClick={onPreview} aria-label={`Voir l'écran ${index + 1} dans l'aperçu`}>
              <IconEye size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Monter">
            <ActionIcon variant="subtle" color="gray" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Monter l'écran ${index + 1}`}>
              <IconArrowUp size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Descendre">
            <ActionIcon
              variant="subtle"
              color="gray"
              onClick={() => onMove(1)}
              disabled={index === count - 1}
              aria-label={`Descendre l'écran ${index + 1}`}
            >
              <IconArrowDown size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Supprimer l'écran">
            <ActionIcon
              variant="subtle"
              color="red"
              onClick={onRemove}
              disabled={count <= STORY_LIMITS.minSlides}
              aria-label={`Supprimer l'écran ${index + 1}`}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      <Stack gap="xs">
        <SegmentedControl
          size="xs"
          value={slide.mediaType}
          onChange={(v) => onChange({ mediaType: v as StoryMediaType })}
          data={MEDIA_TYPES}
        />
        {slide.mediaType !== 'none' ? (
          <>
            <TextInput
              label={isVideo ? 'Lien de la vidéo (MP4)' : "Lien de l'image"}
              placeholder="https://…"
              value={slide.mediaUrl}
              onChange={(e) => onChange({ mediaUrl: e.currentTarget.value })}
              error={show(errors.mediaUrl, slide.mediaUrl)}
              description={isVideo ? 'Vertical 720×1280, 8 à 15 s, ~1 Mo, texte incrusté lisible sans le son.' : 'Vertical 720×1280.'}
              required
            />
            <UploadLink
              accept={isVideo ? 'video/mp4' : 'image/jpeg,image/png,image/webp'}
              label={isVideo ? 'Téléverser la vidéo' : "Téléverser l'image"}
              onUploaded={(url) => onChange({ mediaUrl: url })}
            />
            <TextInput
              label="Image d'attente (poster, facultatif)"
              placeholder="https://…/poster.jpg"
              value={slide.posterUrl}
              onChange={(e) => onChange({ posterUrl: e.currentTarget.value })}
              error={show(errors.posterUrl, slide.posterUrl)}
              description={isVideo ? 'Affichée pendant le chargement, et si la vidéo ne charge pas.' : undefined}
            />
            <UploadLink
              accept="image/jpeg,image/png,image/webp"
              label="Téléverser le poster"
              onUploaded={(url) => onChange({ posterUrl: url })}
            />
          </>
        ) : null}
        <Group grow align="flex-start">
          <NumberInput
            label={isVideo ? 'Durée max (s)' : 'Durée (s)'}
            placeholder={isVideo ? 'Toute la vidéo' : String(STORY_LIMITS.defaultDurationMs / 1000)}
            description={isVideo ? `Vide : toute la vidéo · ${maxSec} s max` : `Vide : ${STORY_LIMITS.defaultDurationMs / 1000} s · ${maxSec} s max`}
            value={slide.durationSec}
            min={1}
            max={maxSec}
            step={0.5}
            decimalScale={1}
            onChange={(v) => onChange({ durationSec: v === '' ? '' : Number(v) })}
            error={show(errors.durationSec, slide.durationSec)}
          />
          {isVideo ? (
            <Switch
              mt={30}
              label="Avec son"
              checked={slide.hasSound}
              onChange={(e) => onChange({ hasSound: e.currentTarget.checked })}
              description="Démarre muette si le téléphone refuse le son."
            />
          ) : (
            <div />
          )}
        </Group>
        <TextInput
          label="Titre (facultatif)"
          placeholder="Payez sans carte"
          value={slide.title}
          maxLength={STORY_LIMITS.slideTitle}
          description={`${slide.title.length}/${STORY_LIMITS.slideTitle} — laissez vide si le texte est déjà dans la vidéo`}
          onChange={(e) => onChange({ title: e.currentTarget.value })}
          error={show(errors.title, slide.title)}
        />
        <Textarea
          label="Texte (facultatif)"
          placeholder="Un code à usage unique suffit à la pompe."
          autosize
          minRows={2}
          value={slide.text}
          maxLength={STORY_LIMITS.slideText}
          description={`${slide.text.length}/${STORY_LIMITS.slideText}`}
          onChange={(e) => onChange({ text: e.currentTarget.value })}
          error={show(errors.text, slide.text)}
        />
      </Stack>
    </Paper>
  );
}
