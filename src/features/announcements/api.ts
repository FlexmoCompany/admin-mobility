import { requestJson } from '@/shared/api/http';
import { runtimeConfig, serviceConfig } from '@/shared/api/config';
import { readToken } from '@/shared/api/session';

/**
 * Annonces de l'accueil de l'app chauffeur (support-service).
 * Une seule est visible a la fois : la plus recemment publiee parmi celles
 * actives pour le chauffeur.
 */
export type AnnouncementKind = 'info' | 'update' | 'news';
export type AnnouncementStatus = 'draft' | 'published' | 'archived';
/** Cartes de l'accueil (historique) ou nouveautés plein écran façon statuts. */
export type AnnouncementFormat = 'card' | 'story';
export type AnnouncementApp = 'driver' | 'agent';
export type DriverAudience = 'all' | 'no_card' | 'with_card';
/** Un agent de rôle `mixte` est à la fois collecteur et recruteur. */
export type AgentAudience = 'all' | 'collector' | 'recruiter';
export type AnnouncementAudience = DriverAudience | AgentAudience;

export type StoryMediaType = 'video' | 'image' | 'none';

/** Un écran d'une nouveauté (contrat docs/nouveautes-stories-contrat.md). */
export interface StorySlide {
  mediaType: StoryMediaType;
  mediaUrl: string | null;
  /** Image affichée pendant le chargement de la vidéo. */
  posterUrl: string | null;
  /** Image / aucun : 6000 par défaut. Vidéo : null = durée de la vidéo. */
  durationMs: number | null;
  title: string;
  text: string;
  hasSound: boolean;
}

export interface Announcement {
  _id: string;
  kind: AnnouncementKind;
  title: string;
  body: string;
  ctaLabel?: string | null;
  ctaRoute?: string | null;
  ctaUrl?: string | null;
  status: AnnouncementStatus;
  startsAt: string | null;
  endsAt: string | null;
  audience: AnnouncementAudience;
  /** Absent sur les annonces créées avant les nouveautés : `card`. */
  format?: AnnouncementFormat;
  /** Absent sur les annonces créées avant les nouveautés : `driver`. */
  app?: AnnouncementApp;
  slides?: StorySlide[];
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementInput {
  kind: AnnouncementKind;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaRoute: string | null;
  ctaUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  audience: DriverAudience;
}

/** Corps envoyé pour créer ou modifier une nouveauté (`body` n'est pas requis). */
export interface StoryInput {
  format: 'story';
  app: AnnouncementApp;
  title: string;
  audience: AnnouncementAudience;
  slides: StorySlide[];
  ctaLabel: string | null;
  ctaRoute: string | null;
  ctaUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
}

export interface StoryStats {
  seen: number;
  completed: number;
  ctaTaps: number;
}

/** Limites appliquees par support-service (models/announcement). */
export const ANNOUNCEMENT_LIMITS = { title: 80, body: 300, ctaLabel: 24 } as const;

export const KIND_LABELS: Record<AnnouncementKind, string> = {
  news: 'Nouveauté',
  update: 'Mise à jour',
  info: 'Info',
};

export const STATUS_LABELS: Record<AnnouncementStatus, string> = {
  draft: 'Brouillon',
  published: 'Publiée',
  archived: 'Archivée',
};

export const AUDIENCE_LABELS: Record<DriverAudience, string> = {
  all: 'Tous les chauffeurs',
  no_card: 'Chauffeurs sans carte',
  with_card: 'Chauffeurs avec carte',
};

export const AGENT_AUDIENCE_LABELS: Record<AgentAudience, string> = {
  all: 'Tous les agents',
  collector: 'Collecteurs (stands)',
  recruiter: 'Recruteurs',
};

export const APP_LABELS: Record<AnnouncementApp, string> = {
  driver: 'Chauffeurs',
  agent: 'Agents',
};

/** Libellé d'audience selon l'app visée. */
export function audienceLabel(app: AnnouncementApp, audience: AnnouncementAudience): string {
  const labels: Record<string, string> = app === 'agent' ? AGENT_AUDIENCE_LABELS : AUDIENCE_LABELS;
  return labels[audience] ?? audience;
}

/** Audiences permises pour une app. */
export function audiencesFor(app: AnnouncementApp): { value: AnnouncementAudience; label: string }[] {
  const labels: Record<string, string> = app === 'agent' ? AGENT_AUDIENCE_LABELS : AUDIENCE_LABELS;
  return Object.entries(labels).map(([value, label]) => ({ value: value as AnnouncementAudience, label }));
}

/** Ecrans de l'app ouvrables par le bouton (liste blanche de support-service). */
export const CTA_ROUTES: { value: string; label: string }[] = [
  { value: 'StationFinder', label: 'Trouver une station' },
  { value: 'Recharge', label: 'Recharger' },
  { value: 'Referral', label: 'Parrainage' },
  { value: 'FuelHistory', label: 'Historique carburant' },
  { value: 'GuidePompiste', label: 'Guide pompiste' },
  { value: 'AssociateFleetCard', label: 'Associer ma carte' },
  { value: 'HelpCenter', label: "Centre d'aide" },
  { value: 'Notifications', label: 'Notifications' },
  { value: 'History', label: 'Historique (onglet)' },
  { value: 'FuelBonus', label: 'Bonus carburant (onglet)' },
  { value: 'Profile', label: 'Profil (onglet)' },
];

/** Chemins de l'app agent (FlexMo Agent) ouvrables par le bouton d'une nouveauté. */
export const AGENT_CTA_ROUTES: { value: string; label: string }[] = [
  { value: '/', label: 'Accueil' },
  { value: '/stand', label: 'Mon stand (caisse)' },
  { value: '/stand/search', label: 'Stand : chercher un chauffeur' },
  { value: '/drivers', label: 'Mes chauffeurs' },
  { value: '/drivers/new', label: 'Inscrire un chauffeur' },
  { value: '/alerts', label: 'Alertes' },
  { value: '/pointage', label: 'Pointage' },
  { value: '/profile', label: 'Profil' },
  { value: '/earnings', label: 'Mes gains' },
  { value: '/competition', label: 'Compétition' },
];

export const ctaRoutesFor = (app: AnnouncementApp) => (app === 'agent' ? AGENT_CTA_ROUTES : CTA_ROUTES);

/** Limites d'une nouveauté appliquées par support-service. */
export const STORY_LIMITS = {
  title: ANNOUNCEMENT_LIMITS.title,
  ctaLabel: ANNOUNCEMENT_LIMITS.ctaLabel,
  minSlides: 1,
  maxSlides: 8,
  slideTitle: 60,
  slideText: 200,
  /** Image ou écran sans média. */
  defaultDurationMs: 6000,
  maxStillDurationMs: 15000,
  maxVideoDurationMs: 30000,
} as const;

const BASE = '/admin/announcements';

type One = { success: boolean; announcement: Announcement };

export function listAnnouncements(
  params: {
    status?: AnnouncementStatus;
    format?: AnnouncementFormat;
    app?: AnnouncementApp;
    page?: number;
    limit?: number;
  } = {}
) {
  return requestJson<{ success: boolean; items: Announcement[]; total: number; page: number; limit: number }>(
    'supportService',
    BASE,
    { query: params }
  );
}

export function createAnnouncement(body: AnnouncementInput) {
  return requestJson<One>('supportService', BASE, { method: 'POST', body });
}

export function updateAnnouncement(id: string, body: AnnouncementInput) {
  return requestJson<One>('supportService', `${BASE}/${id}`, { method: 'PUT', body });
}

export function createStory(body: StoryInput) {
  return requestJson<One>('supportService', BASE, { method: 'POST', body });
}

export function updateStory(id: string, body: StoryInput) {
  return requestJson<One>('supportService', `${BASE}/${id}`, { method: 'PUT', body });
}

/** Vues, vues jusqu'au bout et touches sur le bouton d'une nouveauté. */
export function getAnnouncementStats(id: string) {
  return requestJson<{ success: boolean; stats: StoryStats }>('supportService', `${BASE}/${id}/stats`);
}

export function publishAnnouncement(id: string) {
  return requestJson<One>('supportService', `${BASE}/${id}/publish`, { method: 'POST' });
}

export function archiveAnnouncement(id: string) {
  return requestJson<One>('supportService', `${BASE}/${id}/archive`, { method: 'POST' });
}

export function deleteAnnouncement(id: string) {
  return requestJson<{ success: boolean }>('supportService', `${BASE}/${id}`, { method: 'DELETE' });
}

/**
 * Etat affiche dans la liste : une annonce publiee peut encore attendre son
 * debut ou etre deja terminee.
 */
export type AnnouncementLiveState = 'draft' | 'scheduled' | 'live' | 'ended' | 'archived';

export function liveState(a: Pick<Announcement, 'status' | 'startsAt' | 'endsAt'>, now = new Date()): AnnouncementLiveState {
  if (a.status === 'draft') return 'draft';
  if (a.status === 'archived') return 'archived';
  if (a.startsAt && new Date(a.startsAt) > now) return 'scheduled';
  if (a.endsAt && new Date(a.endsAt) <= now) return 'ended';
  return 'live';
}

/** Poids max d'un fichier téléversé pour une nouveauté (vidéo ~1 Mo attendue). */
export const STORY_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;

/**
 * Téléverse une vidéo ou une image de nouveauté sur le files-service de FlexMo
 * (stockage Backblaze, dossier « stories »). Retourne l'URL publique du fichier.
 */
export async function uploadStoryMedia(file: File): Promise<string> {
  if (file.size > STORY_UPLOAD_MAX_BYTES) {
    throw new Error('Fichier trop lourd : 20 Mo maximum (une vidéo de nouveauté fait ~1 Mo).');
  }
  const token = readToken();
  const url = new URL(`${serviceConfig.filesService}/file/upload/stories`, serviceConfig.apiGateway);
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(url.toString(), {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Env: runtimeConfig.env,
      product: runtimeConfig.product,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload ? String((payload as { error: string }).error) : null;
    throw new Error(message === 'Folder not found' ? 'Le dossier des nouveautés n’existe pas encore sur le serveur de fichiers.' : message || 'Téléversement échoué');
  }
  const fileUrl = payload?.filesData?.[0]?.fileUrl;
  if (!fileUrl) throw new Error('Téléversement échoué : le serveur de fichiers n’a pas renvoyé de lien.');
  return String(fileUrl);
}
