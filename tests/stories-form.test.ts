import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  createStory,
  getAnnouncementStats,
  listAnnouncements,
  updateStory,
  type Announcement,
} from '@/features/announcements/api';
import {
  changeApp,
  countErrors,
  emptySlide,
  emptyStoryForm,
  formToStoryInput,
  hasErrors,
  isMediaUrl,
  moveSlide,
  slideToApi,
  statsRates,
  storyCover,
  storyToForm,
  validateStory,
  type SlideFormValues,
  type StoryFormValues,
} from '@/features/announcements/story-form';

import { stubFetch } from './helpers/fetch-mock';

afterEach(() => {
  vi.unstubAllGlobals();
});

const slide = (patch: Partial<SlideFormValues> = {}): SlideFormValues => ({
  ...emptySlide('video'),
  mediaUrl: 'https://flexmo-media.pages.dev/stories/otp/1.mp4',
  posterUrl: 'https://flexmo-media.pages.dev/stories/otp/1.jpg',
  title: 'Payez sans carte',
  ...patch,
});

const validForm = (patch: Partial<StoryFormValues> = {}): StoryFormValues => ({
  ...emptyStoryForm('driver'),
  title: 'Lancement OTP',
  slides: [slide()],
  ...patch,
});

describe('conversion formulaire -> API', () => {
  test('vidéo sans durée = toute la vidéo (null), image sans durée = 6000 ms', () => {
    const input = formToStoryInput(
      validForm({
        slides: [
          slide({ durationSec: '' }),
          slide({ mediaType: 'image', mediaUrl: ' https://x.test/a.jpg ', posterUrl: '', durationSec: '' }),
          slide({ mediaType: 'none', durationSec: 4.5, hasSound: true }),
        ],
      })
    );
    expect(input.format).toBe('story');
    expect(input.slides.map((s) => s.durationMs)).toEqual([null, 6000, 4500]);
    expect(input.slides[1]).toMatchObject({ mediaUrl: 'https://x.test/a.jpg', posterUrl: null });
    // Écran sans média : aucun lien, jamais de son.
    expect(input.slides[2]).toMatchObject({ mediaUrl: null, posterUrl: null, hasSound: false });
  });

  test('le son ne vaut que pour la vidéo', () => {
    expect(slideToApi(slide({ hasSound: true })).hasSound).toBe(true);
    expect(slideToApi(slide({ mediaType: 'image', hasSound: true })).hasSound).toBe(false);
  });

  test('bouton : libellé + écran OU lien, jamais les deux ; aucun = tout à null', () => {
    const route = formToStoryInput(validForm({ ctaMode: 'route', ctaLabel: ' Essayer ', ctaRoute: 'Recharge', ctaUrl: 'https://a.b' }));
    expect(route).toMatchObject({ ctaLabel: 'Essayer', ctaRoute: 'Recharge', ctaUrl: null });
    const url = formToStoryInput(validForm({ ctaMode: 'url', ctaLabel: 'Voir', ctaRoute: 'Recharge', ctaUrl: ' https://flexmo.ci ' }));
    expect(url).toMatchObject({ ctaLabel: 'Voir', ctaRoute: null, ctaUrl: 'https://flexmo.ci' });
    const none = formToStoryInput(validForm({ ctaMode: 'none', ctaLabel: 'Voir', ctaRoute: 'Recharge' }));
    expect(none).toMatchObject({ ctaLabel: null, ctaRoute: null, ctaUrl: null });
  });

  test("n'envoie pas de body (facultatif pour une story) et garde l'app / l'audience", () => {
    const input = formToStoryInput(validForm({ app: 'agent', audience: 'collector' }));
    expect(input).not.toHaveProperty('body');
    expect(input).toMatchObject({ app: 'agent', audience: 'collector', title: 'Lancement OTP' });
  });

  test('dates vides = null, dates saisies = ISO', () => {
    expect(formToStoryInput(validForm()).startsAt).toBeNull();
    const iso = formToStoryInput(validForm({ startsAt: '2026-12-21 08:00:00' })).startsAt;
    expect(iso && new Date(iso).getTime()).toBe(new Date(2026, 11, 21, 8, 0, 0).getTime());
  });
});

describe('conversion API -> formulaire', () => {
  const story: Announcement = {
    _id: 's1',
    kind: 'news',
    format: 'story',
    app: 'agent',
    title: 'Pointage',
    body: '',
    audience: 'recruiter',
    status: 'published',
    startsAt: null,
    endsAt: null,
    publishedAt: '2026-12-20T10:00:00Z',
    archivedAt: null,
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-20T10:00:00Z',
    ctaLabel: 'Pointer',
    ctaRoute: '/pointage',
    ctaUrl: null,
    slides: [
      { mediaType: 'video', mediaUrl: 'https://m/1.mp4', posterUrl: null, durationMs: null, title: '', text: '', hasSound: true },
      { mediaType: 'image', mediaUrl: 'https://m/2.jpg', posterUrl: null, durationMs: 7500, title: 'B', text: 'T', hasSound: false },
    ],
  };

  test('aller-retour sans perte', () => {
    const form = storyToForm(story);
    expect(form).toMatchObject({ app: 'agent', audience: 'recruiter', ctaMode: 'route', ctaRoute: '/pointage' });
    expect(form.slides.map((s) => s.durationSec)).toEqual(['', 7.5]);
    const back = formToStoryInput(form);
    expect(back.slides).toEqual(story.slides);
    expect(back).toMatchObject({ ctaLabel: 'Pointer', ctaRoute: '/pointage', ctaUrl: null, audience: 'recruiter' });
  });

  test("une ancienne annonce sans app est une story chauffeur ; audience inconnue -> « tous »", () => {
    const form = storyToForm({ ...story, app: undefined, audience: 'collector', slides: [] });
    expect(form.app).toBe('driver');
    expect(form.audience).toBe('all');
    expect(form.slides).toHaveLength(1);
  });
});

describe('validation (contrat)', () => {
  test('un formulaire complet est valide', () => {
    expect(hasErrors(validateStory(validForm()))).toBe(false);
  });

  test('titre interne obligatoire, 1 à 8 écrans', () => {
    const e = validateStory(validForm({ title: ' ', slides: [] }));
    expect(e.title).toBeTruthy();
    expect(e.slides).toBeTruthy();
    const nine = validateStory(validForm({ slides: Array.from({ length: 9 }, () => slide()) }));
    expect(nine.slides).toMatch(/8 écrans/);
  });

  test('média obligatoire en https pour vidéo et image ; poster facultatif mais https', () => {
    const e = validateStory(
      validForm({
        slides: [
          slide({ mediaUrl: '' }),
          slide({ mediaType: 'image', mediaUrl: 'http://exemple.com/a.jpg' }),
          slide({ posterUrl: 'ftp://x/y.jpg' }),
          slide({ mediaType: 'none', mediaUrl: 'nimporte', posterUrl: 'quoi' }),
        ],
      })
    );
    expect(e.slideErrors[0].mediaUrl).toMatch(/obligatoire/);
    expect(e.slideErrors[1].mediaUrl).toMatch(/https/);
    expect(e.slideErrors[2].posterUrl).toMatch(/https/);
    expect(e.slideErrors[3]).toEqual({});
  });

  test('http local accepté seulement en développement', () => {
    expect(isMediaUrl('http://127.0.0.1:4791/media/a.mp4')).toBe(false);
    expect(isMediaUrl('http://127.0.0.1:4791/media/a.mp4', { allowLocalHttp: true })).toBe(true);
    expect(isMediaUrl('http://exemple.com/a.mp4', { allowLocalHttp: true })).toBe(false);
  });

  test('durées : image / aucun 15 s max, vidéo 30 s max, au moins 1 s', () => {
    const e = validateStory(
      validForm({
        slides: [
          slide({ mediaType: 'image', mediaUrl: 'https://m/a.jpg', durationSec: 16 }),
          slide({ durationSec: 30 }),
          slide({ durationSec: 31 }),
          slide({ mediaType: 'none', durationSec: 0.5 }),
        ],
      })
    );
    expect(e.slideErrors[0].durationSec).toMatch(/15/);
    expect(e.slideErrors[1].durationSec).toBeUndefined();
    expect(e.slideErrors[2].durationSec).toMatch(/30/);
    expect(e.slideErrors[3].durationSec).toMatch(/1 seconde/);
  });

  test("titre et texte d'écran facultatifs, mais bornés à 60 / 200", () => {
    const ok = validateStory(validForm({ slides: [slide({ title: '', text: '' })] }));
    expect(hasErrors(ok)).toBe(false);
    const e = validateStory(validForm({ slides: [slide({ title: 'x'.repeat(61), text: 'y'.repeat(201) })] }));
    expect(e.slideErrors[0]).toMatchObject({ title: expect.stringMatching(/60/), text: expect.stringMatching(/200/) });
  });

  test("bouton : libellé ≤ 24, écran de la liste de l'app, lien https", () => {
    const tooLong = validateStory(validForm({ ctaMode: 'route', ctaLabel: 'x'.repeat(25), ctaRoute: 'Recharge' }));
    expect(tooLong.ctaLabel).toMatch(/24/);
    // `/stand` est un chemin de l'app agent, pas un écran chauffeur.
    expect(validateStory(validForm({ ctaMode: 'route', ctaLabel: 'Go', ctaRoute: '/stand' })).ctaRoute).toBeTruthy();
    expect(validateStory(validForm({ app: 'agent', ctaMode: 'route', ctaLabel: 'Go', ctaRoute: '/stand' })).ctaRoute).toBeUndefined();
    expect(validateStory(validForm({ ctaMode: 'url', ctaLabel: 'Go', ctaUrl: 'http://flexmo.ci' })).ctaUrl).toMatch(/https/);
    expect(validateStory(validForm({ ctaMode: 'url', ctaLabel: 'Go', ctaUrl: '' })).ctaUrl).toMatch(/obligatoire/);
  });

  test("audience selon l'app ; la fin doit suivre le début", () => {
    expect(validateStory(validForm({ audience: 'collector' })).audience).toBeTruthy();
    expect(validateStory(validForm({ app: 'agent', audience: 'collector' })).audience).toBeUndefined();
    const e = validateStory(validForm({ startsAt: '2026-12-22 10:00:00', endsAt: '2026-12-22 09:00:00' }));
    expect(e.endsAt).toBeTruthy();
    expect(countErrors(e)).toBe(1);
  });
});

describe('aides du formulaire', () => {
  test("changer d'app remet l'audience et l'écran cible s'ils n'existent pas dans l'autre app", () => {
    const v = validForm({ audience: 'with_card', ctaMode: 'route', ctaRoute: 'Recharge' });
    expect(changeApp(v, 'agent')).toMatchObject({ app: 'agent', audience: 'all', ctaRoute: null });
    const all = validForm({ audience: 'all' });
    expect(changeApp(all, 'agent').audience).toBe('all');
  });

  test('monter / descendre un écran, sans sortir de la liste', () => {
    expect(moveSlide(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveSlide(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveSlide(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveSlide(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });

  test('couverture = poster, sinon image du 1er écran', () => {
    const base = { mediaUrl: 'https://m/1.jpg', durationMs: null, title: '', text: '', hasSound: false };
    expect(storyCover([{ ...base, mediaType: 'video', posterUrl: 'https://m/p.jpg' }])).toBe('https://m/p.jpg');
    expect(storyCover([{ ...base, mediaType: 'image', posterUrl: null }])).toBe('https://m/1.jpg');
    expect(storyCover([{ ...base, mediaType: 'video', posterUrl: null }])).toBeNull();
    expect(storyCover([])).toBeNull();
  });

  test('taux des statistiques', () => {
    expect(statsRates({ seen: 200, completed: 150, ctaTaps: 9 })).toEqual({ completedPct: 75, ctaPct: 5 });
    expect(statsRates({ seen: 0, completed: 0, ctaTaps: 0 })).toEqual({ completedPct: null, ctaPct: null });
  });
});

describe('client nouveautés (support-service)', () => {
  test('liste filtrée par format et app, stats, création et modification', async () => {
    const one = { json: { success: true, announcement: { _id: 's1' } } };
    const stub = stubFetch({
      '/admin/announcements/s1/stats': { json: { success: true, stats: { seen: 3, completed: 2, ctaTaps: 1 } } },
      '/admin/announcements/s1': one,
      '/admin/announcements': { json: { success: true, items: [], total: 0 } },
    });
    await listAnnouncements({ format: 'story', app: 'agent' });
    const q = stub.queryFor('/admin/announcements');
    expect(q.get('format')).toBe('story');
    expect(q.get('app')).toBe('agent');

    const stats = await getAnnouncementStats('s1');
    expect(stats.stats).toEqual({ seen: 3, completed: 2, ctaTaps: 1 });

    await createStory(formToStoryInput(validForm()));
    await updateStory('s1', formToStoryInput(validForm()));
    expect(stub.calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      'GET /v1/support-service/admin/announcements',
      'GET /v1/support-service/admin/announcements/s1/stats',
      'POST /v1/support-service/admin/announcements',
      'PUT /v1/support-service/admin/announcements/s1',
    ]);
    expect(stub.calls[2].body).toMatchObject({ format: 'story', app: 'driver', slides: [{ mediaType: 'video' }] });
  });
});

describe('type de média cohérent avec le lien', () => {
  test('refuse une vidéo déclarée comme image, et inversement', async () => {
    const { validateSlide, emptySlide } = await import('../src/features/announcements/story-form');
    const img = { ...emptySlide('image'), mediaUrl: 'https://flexmo-media.pages.dev/stories/A2.mp4' };
    expect(validateSlide(img).mediaUrl).toMatch(/choisissez « Vidéo »/);
    const vid = { ...emptySlide('video'), mediaUrl: 'https://flexmo-media.pages.dev/stories/A2.jpg' };
    expect(validateSlide(vid).mediaUrl).toMatch(/choisissez « Image »/);
    const ok = { ...emptySlide('video'), mediaUrl: 'https://flexmo-media.pages.dev/stories/A2.mp4' };
    expect(validateSlide(ok).mediaUrl).toBeUndefined();
  });
});
