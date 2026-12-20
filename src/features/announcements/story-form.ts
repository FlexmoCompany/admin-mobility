import dayjs from 'dayjs';

import {
  STORY_LIMITS,
  audiencesFor,
  ctaRoutesFor,
  type Announcement,
  type AnnouncementApp,
  type AnnouncementAudience,
  type StoryInput,
  type StoryMediaType,
  type StorySlide,
} from './api';

/**
 * Formulaire d'une nouveauté (stories plein écran) : état saisi, conversion
 * vers / depuis le corps de support-service, et validation selon le contrat
 * docs/nouveautes-stories-contrat.md. Sans React, pour être testé seul.
 */

export type CtaMode = 'none' | 'route' | 'url';

export interface SlideFormValues {
  /** Clé locale stable pour la liste React (jamais envoyée). */
  key: string;
  mediaType: StoryMediaType;
  mediaUrl: string;
  posterUrl: string;
  /** Secondes saisies ; vide = défaut (6 s) ou, pour une vidéo, sa durée. */
  durationSec: number | '';
  title: string;
  text: string;
  hasSound: boolean;
}

export interface StoryFormValues {
  title: string;
  app: AnnouncementApp;
  audience: AnnouncementAudience;
  /** « AAAA-MM-JJ HH:mm[:ss] » en heure locale, vide = pas de borne. */
  startsAt: string;
  endsAt: string;
  slides: SlideFormValues[];
  ctaMode: CtaMode;
  ctaLabel: string;
  ctaRoute: string | null;
  ctaUrl: string;
}

let keySeq = 0;
const nextKey = () => `ecran-${Date.now().toString(36)}-${(keySeq += 1)}`;

export function emptySlide(mediaType: StoryMediaType = 'video'): SlideFormValues {
  return {
    key: nextKey(),
    mediaType,
    mediaUrl: '',
    posterUrl: '',
    durationSec: '',
    title: '',
    text: '',
    hasSound: false,
  };
}

export function emptyStoryForm(app: AnnouncementApp = 'driver'): StoryFormValues {
  return {
    title: '',
    app,
    audience: 'all',
    startsAt: '',
    endsAt: '',
    slides: [emptySlide()],
    ctaMode: 'none',
    ctaLabel: '',
    ctaRoute: null,
    ctaUrl: '',
  };
}

/** ISO -> valeur locale du sélecteur date-heure. */
export const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return dayjs(d).format('YYYY-MM-DD HH:mm:ss');
};

const fromLocalInput = (value: string) => (value ? dayjs(value).toISOString() : null);

const msToSec = (ms: number | null | undefined): number | '' =>
  typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms / 100) / 10 : '';

/** Nouveauté renvoyée par l'API -> valeurs du formulaire. */
export function storyToForm(a: Announcement): StoryFormValues {
  const app: AnnouncementApp = a.app === 'agent' ? 'agent' : 'driver';
  const slides = (a.slides ?? []).map<SlideFormValues>((s) => ({
    key: nextKey(),
    mediaType: s.mediaType ?? 'none',
    mediaUrl: s.mediaUrl ?? '',
    posterUrl: s.posterUrl ?? '',
    durationSec: msToSec(s.durationMs),
    title: s.title ?? '',
    text: s.text ?? '',
    hasSound: Boolean(s.hasSound),
  }));
  return {
    title: a.title ?? '',
    app,
    audience: audiencesFor(app).some((o) => o.value === a.audience) ? a.audience : 'all',
    startsAt: toLocalInput(a.startsAt),
    endsAt: toLocalInput(a.endsAt),
    slides: slides.length ? slides : [emptySlide()],
    ctaMode: a.ctaRoute ? 'route' : a.ctaUrl ? 'url' : 'none',
    ctaLabel: a.ctaLabel ?? '',
    ctaRoute: a.ctaRoute ?? null,
    ctaUrl: a.ctaUrl ?? '',
  };
}

const trimOrNull = (value: string) => {
  const t = value.trim();
  return t ? t : null;
};

/** Un écran saisi -> écran du contrat. Le média et le son suivent le type choisi. */
export function slideToApi(s: SlideFormValues): StorySlide {
  const sec = s.durationSec === '' ? null : Number(s.durationSec);
  const ms = sec === null || !Number.isFinite(sec) ? null : Math.round(sec * 1000);
  return {
    mediaType: s.mediaType,
    mediaUrl: s.mediaType === 'none' ? null : trimOrNull(s.mediaUrl),
    posterUrl: s.mediaType === 'none' ? null : trimOrNull(s.posterUrl),
    // Image / aucun : défaut 6 s ; vidéo : null = toute la vidéo.
    durationMs: s.mediaType === 'video' ? ms : (ms ?? STORY_LIMITS.defaultDurationMs),
    title: s.title.trim(),
    text: s.text.trim(),
    hasSound: s.mediaType === 'video' ? s.hasSound : false,
  };
}

/** Valeurs du formulaire -> corps POST / PUT de support-service. */
export function formToStoryInput(v: StoryFormValues): StoryInput {
  const withCta = v.ctaMode !== 'none';
  return {
    format: 'story',
    app: v.app,
    title: v.title.trim(),
    audience: v.audience,
    slides: v.slides.map(slideToApi),
    ctaLabel: withCta ? v.ctaLabel.trim() : null,
    ctaRoute: v.ctaMode === 'route' ? v.ctaRoute : null,
    ctaUrl: v.ctaMode === 'url' ? v.ctaUrl.trim() : null,
    startsAt: fromLocalInput(v.startsAt),
    endsAt: fromLocalInput(v.endsAt),
  };
}

/** Passer d'une app à l'autre : l'audience et l'écran cible doivent rester valides. */
export function changeApp(v: StoryFormValues, app: AnnouncementApp): StoryFormValues {
  if (app === v.app) return v;
  const audienceOk = audiencesFor(app).some((o) => o.value === v.audience);
  const routeOk = v.ctaRoute !== null && ctaRoutesFor(app).some((r) => r.value === v.ctaRoute);
  return { ...v, app, audience: audienceOk ? v.audience : 'all', ctaRoute: routeOk ? v.ctaRoute : null };
}

/** Déplace l'écran `index` d'un cran (-1 vers le haut, +1 vers le bas). */
export function moveSlide<T>(slides: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= slides.length || target < 0 || target >= slides.length) return slides;
  const next = slides.slice();
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export interface ValidateOptions {
  /**
   * Accepte aussi `http://localhost` et `http://127.0.0.1` (développement
   * local uniquement : support-service n'accepte que du https).
   */
  allowLocalHttp?: boolean;
  now?: Date;
}

export function isMediaUrl(value: string, { allowLocalHttp = false }: ValidateOptions = {}): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return Boolean(url.hostname);
  return allowLocalHttp && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
}

export type SlideErrors = Partial<Record<'mediaUrl' | 'posterUrl' | 'durationSec' | 'title' | 'text', string>>;

export interface StoryErrors {
  title?: string;
  audience?: string;
  slides?: string;
  slideErrors: SlideErrors[];
  ctaLabel?: string;
  ctaRoute?: string;
  ctaUrl?: string;
  endsAt?: string;
}

const HTTPS_MSG = 'Adresse https:// attendue.';

const VIDEO_EXT = /\.(mp4|m4v|mov|webm)(\?.*)?$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif)(\?.*)?$/i;

export function validateSlide(s: SlideFormValues, options: ValidateOptions = {}): SlideErrors {
  const e: SlideErrors = {};
  if (s.mediaType !== 'none') {
    if (!s.mediaUrl.trim()) e.mediaUrl = s.mediaType === 'video' ? 'Lien de la vidéo obligatoire.' : "Lien de l'image obligatoire.";
    else if (!isMediaUrl(s.mediaUrl, options)) e.mediaUrl = HTTPS_MSG;
    else if (s.mediaType === 'image' && VIDEO_EXT.test(s.mediaUrl.trim()))
      e.mediaUrl = 'Ce lien est une vidéo : choisissez « Vidéo » comme type de média.';
    else if (s.mediaType === 'video' && IMAGE_EXT.test(s.mediaUrl.trim()))
      e.mediaUrl = 'Ce lien est une image : choisissez « Image » comme type de média.';
    if (s.posterUrl.trim() && !isMediaUrl(s.posterUrl, options)) e.posterUrl = HTTPS_MSG;
  }
  if (s.durationSec !== '') {
    const sec = Number(s.durationSec);
    const maxMs = s.mediaType === 'video' ? STORY_LIMITS.maxVideoDurationMs : STORY_LIMITS.maxStillDurationMs;
    if (!Number.isFinite(sec) || sec < 1) e.durationSec = 'Au moins 1 seconde.';
    else if (sec * 1000 > maxMs) e.durationSec = `${maxMs / 1000} secondes au plus.`;
  }
  // Titre et texte facultatifs : une vidéo porte souvent son texte incrusté.
  if (s.title.trim().length > STORY_LIMITS.slideTitle) e.title = `${STORY_LIMITS.slideTitle} caractères au plus.`;
  if (s.text.trim().length > STORY_LIMITS.slideText) e.text = `${STORY_LIMITS.slideText} caractères au plus.`;
  return e;
}

export function validateStory(v: StoryFormValues, options: ValidateOptions = {}): StoryErrors {
  const errors: StoryErrors = { slideErrors: v.slides.map((s) => validateSlide(s, options)) };

  if (!v.title.trim()) errors.title = 'Titre interne obligatoire.';
  else if (v.title.trim().length > STORY_LIMITS.title) errors.title = `${STORY_LIMITS.title} caractères au plus.`;

  if (!audiencesFor(v.app).some((o) => o.value === v.audience)) errors.audience = 'Audience inconnue pour cette app.';

  if (v.slides.length < STORY_LIMITS.minSlides) errors.slides = 'Ajoutez au moins un écran.';
  else if (v.slides.length > STORY_LIMITS.maxSlides) errors.slides = `${STORY_LIMITS.maxSlides} écrans au plus.`;

  if (v.ctaMode !== 'none') {
    if (!v.ctaLabel.trim()) errors.ctaLabel = 'Libellé obligatoire.';
    else if (v.ctaLabel.trim().length > STORY_LIMITS.ctaLabel) errors.ctaLabel = `${STORY_LIMITS.ctaLabel} caractères au plus.`;
    if (v.ctaMode === 'route' && !ctaRoutesFor(v.app).some((r) => r.value === v.ctaRoute)) {
      errors.ctaRoute = 'Choisissez un écran de l’app.';
    }
    if (v.ctaMode === 'url') {
      try {
        if (new URL(v.ctaUrl.trim()).protocol !== 'https:') errors.ctaUrl = HTTPS_MSG;
      } catch {
        errors.ctaUrl = v.ctaUrl.trim() ? HTTPS_MSG : 'Lien obligatoire.';
      }
    }
  }

  if (v.startsAt && v.endsAt && !dayjs(v.endsAt).isAfter(dayjs(v.startsAt))) errors.endsAt = 'La fin doit suivre le début.';

  return errors;
}

export function hasErrors(e: StoryErrors): boolean {
  const { slideErrors, ...rest } = e;
  return Object.values(rest).some(Boolean) || slideErrors.some((s) => Object.keys(s).length > 0);
}

/** Nombre de champs en erreur, pour le message au-dessus des boutons. */
export function countErrors(e: StoryErrors): number {
  const { slideErrors, ...rest } = e;
  return Object.values(rest).filter(Boolean).length + slideErrors.reduce((n, s) => n + Object.keys(s).length, 0);
}

/** Image de couverture d'une nouveauté, comme `coverUrl` côté app. */
export function storyCover(slides: StorySlide[] | undefined): string | null {
  const first = slides?.[0];
  if (!first) return null;
  return first.posterUrl || (first.mediaType === 'image' ? first.mediaUrl : null);
}

/** Part des vues allées jusqu'au bout / ayant touché le bouton, en % entiers (null sans vue). */
export function statsRates(stats: { seen: number; completed: number; ctaTaps: number }) {
  const pct = (n: number) => (stats.seen > 0 ? Math.round((n / stats.seen) * 100) : null);
  return { completedPct: pct(stats.completed), ctaPct: pct(stats.ctaTaps) };
}
