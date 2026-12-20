import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button, Group, Stack, Text } from '@mantine/core';
import { IconPlayerPauseFilled, IconPlayerPlayFilled, IconRotateClockwise } from '@tabler/icons-react';
import { Pause, Volume2, VolumeX, X } from 'lucide-react';

import { STORY_LIMITS, type StorySlide } from '../api';

/**
 * Lecteur de nouveautés dans un cadre de téléphone : reproduit le lecteur des
 * apps (contrat docs/nouveautes-stories-contrat.md, section « Lecteur ») pour
 * que l'admin vérifie la story avant de la publier.
 *
 * - barres de progression, défilement automatique (image / aucun : durée de
 *   l'écran ; vidéo : sa vraie progression, plafonnée à `durationMs`) ;
 * - clic à droite = écran suivant, à gauche = précédent, appui long = pause,
 *   flèches et Échap au clavier ;
 * - vidéo muette si le navigateur refuse le son ; si elle ne charge pas en
 *   6 s, le poster s'affiche et l'écran avance 6 s plus tard ;
 * - bouton d'action sur le dernier écran (simulé : il indique où il mène).
 */

/** Délai de chargement d'une vidéo avant de passer au poster (contrat). */
const VIDEO_LOAD_TIMEOUT_MS = 6000;
const HOLD_DELAY_MS = 250;

export interface StoryPlayerCta {
  label: string;
  /** Destination lisible : « Recharger », « https://… ». */
  target: string;
}

interface StoryPlayerProps {
  slides: StorySlide[];
  cta: StoryPlayerCta | null;
  /** Écran de départ ; le changer relance la lecture à cet écran. */
  startIndex?: number;
  /** Change pour relancer la lecture depuis `startIndex`. */
  resetKey?: string | number;
  width?: number;
}

type EndState = null | 'end' | 'closed';

export function StoryPlayer({ slides, cta, startIndex = 0, resetKey, width = 260 }: StoryPlayerProps) {
  const count = slides.length;
  const [index, setIndex] = useState(startIndex);
  // Incrémenté à chaque (re)démarrage d'un écran, même s'il s'agit du même.
  const [playId, setPlayId] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [ended, setEnded] = useState<EndState>(null);
  const [muted, setMuted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const elapsedRef = useRef(0);
  const readyRef = useRef(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const holdActive = useRef(false);

  const current = Math.min(index, Math.max(0, count - 1));
  const slide: StorySlide | undefined = slides[current];
  const isLast = current === count - 1;
  const isVideo = slide?.mediaType === 'video' && Boolean(slide.mediaUrl) && !mediaFailed;
  const running = Boolean(slide) && !paused && !holding && ended === null;

  const go = useCallback((i: number) => {
    setIndex(i);
    setPlayId((p) => p + 1);
    setEnded(null);
  }, []);

  const next = useCallback(() => {
    if (current < count - 1) go(current + 1);
    else setEnded('end');
  }, [current, count, go]);

  const prev = useCallback(() => go(Math.max(0, current - 1)), [current, go]);

  const restart = useCallback(() => {
    setPaused(false);
    go(0);
  }, [go]);

  // Relance demandée par le parent (écran choisi dans le formulaire, autre story).
  useEffect(() => {
    setPaused(false);
    go(Math.max(0, Math.min(startIndex, count - 1)));
    // `count` change à chaque ajout d'écran : ne pas relancer pour autant.
  }, [resetKey, startIndex, go]);

  // Début d'un écran : tout repart de zéro.
  useEffect(() => {
    elapsedRef.current = 0;
    readyRef.current = false;
    setProgress(0);
    setVideoReady(false);
    setMediaFailed(false);
    setToast(null);
  }, [playId, slide?.mediaUrl, slide?.mediaType]);

  // Vidéo trop lente : poster puis avance après 6 s.
  useEffect(() => {
    if (slide?.mediaType !== 'video' || !slide.mediaUrl) return;
    const timer = window.setTimeout(() => {
      if (!readyRef.current) setMediaFailed(true);
    }, VIDEO_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [playId, slide?.mediaType, slide?.mediaUrl]);

  // Horloge de l'écran.
  useEffect(() => {
    if (!running || !slide) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      const video = videoRef.current;
      if (isVideo) {
        if (video && videoReady) {
          const natural = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : STORY_LIMITS.maxVideoDurationMs / 1000;
          const cap = slide.durationMs ? slide.durationMs / 1000 : natural;
          const total = Math.min(cap, natural, STORY_LIMITS.maxVideoDurationMs / 1000);
          const p = total > 0 ? video.currentTime / total : 0;
          setProgress(Math.min(1, p));
          if (p >= 1 || video.ended) {
            next();
            return;
          }
        }
      } else {
        const duration = slide.mediaType === 'video' ? VIDEO_LOAD_TIMEOUT_MS : (slide.durationMs ?? STORY_LIMITS.defaultDurationMs);
        elapsedRef.current += dt;
        const p = elapsedRef.current / duration;
        setProgress(Math.min(1, p));
        if (p >= 1) {
          next();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, slide, isVideo, videoReady, next, playId]);

  // Lecture / pause de la vidéo et son.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;
    if (!running) {
      video.pause();
      return;
    }
    video.muted = muted || !slide?.hasSound;
    video.play().catch(() => {
      // Autoplay avec son refusé : on repart muet, comme dans l'app web.
      if (!video.muted) {
        video.muted = true;
        setMuted(true);
        void video.play().catch(() => undefined);
      }
    });
  }, [running, muted, isVideo, slide?.hasSound, playId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const onPointerDown = () => {
    holdActive.current = false;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdActive.current = true;
      setHolding(true);
    }, HOLD_DELAY_MS);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    window.clearTimeout(holdTimer.current);
    if (holdActive.current) {
      holdActive.current = false;
      setHolding(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  const onPointerLeave = () => {
    window.clearTimeout(holdTimer.current);
    if (holdActive.current) {
      holdActive.current = false;
      setHolding(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === 'Escape') setEnded('closed');
    else if (e.key === ' ') setPaused((p) => !p);
    else return;
    e.preventDefault();
  };

  const height = Math.round((width * 19.5) / 9);
  const showPoster = Boolean(slide?.posterUrl) && (slide?.mediaType !== 'video' || !videoReady || mediaFailed);

  return (
    <Stack gap="xs" align="center" data-testid="story-player">
      <div
        style={{
          width: width + 20,
          padding: 10,
          borderRadius: 40,
          background: '#0F172A',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.25)',
        }}
      >
        <div
          role="region"
          aria-label="Aperçu de la nouveauté"
          tabIndex={0}
          onKeyDown={onKeyDown}
          style={{
            position: 'relative',
            width,
            height,
            borderRadius: 30,
            overflow: 'hidden',
            background: '#000',
            color: '#fff',
            userSelect: 'none',
            outline: 'none',
          }}
        >
          {slide ? (
            <>
              {showPoster ? (
                <img src={slide.posterUrl ?? undefined} alt="" style={coverStyle} draggable={false} />
              ) : null}
              {slide.mediaType === 'image' && slide.mediaUrl ? (
                <img key={`img-${playId}`} src={slide.mediaUrl} alt="" style={coverStyle} draggable={false} />
              ) : null}
              {isVideo ? (
                <video
                  key={`video-${playId}`}
                  ref={videoRef}
                  src={slide.mediaUrl ?? undefined}
                  poster={slide.posterUrl ?? undefined}
                  playsInline
                  muted
                  preload="auto"
                  style={{ ...coverStyle, opacity: videoReady ? 1 : 0 }}
                  onPlaying={() => {
                    readyRef.current = true;
                    setVideoReady(true);
                  }}
                  onError={() => setMediaFailed(true)}
                  onEnded={next}
                />
              ) : null}
              {slide.mediaType === 'none' ? (
                <div style={{ ...coverStyle, background: 'linear-gradient(160deg, #1B47C4 0%, #3F6AF4 55%, #0F172A 100%)' }} />
              ) : null}

              {/* Texte en bas sur un dégradé sombre, seulement s'il y a du contenu. */}
              {slide.title || slide.text ? (
                <div
                  data-testid="story-caption"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    padding: `72px 18px ${isLast && cta ? 84 : 28}px`,
                    background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 100%)',
                    pointerEvents: 'none',
                  }}
                >
                  {slide.title ? (
                    <div
                      style={{
                        fontFamily: "Ubuntu, 'Segoe UI', sans-serif",
                        fontWeight: 700,
                        fontSize: 20,
                        lineHeight: '25px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {slide.title}
                    </div>
                  ) : null}
                  {slide.text ? (
                    <div
                      style={{
                        marginTop: slide.title ? 6 : 0,
                        fontSize: 14,
                        lineHeight: '19px',
                        opacity: 0.92,
                        whiteSpace: 'pre-line',
                        wordBreak: 'break-word',
                      }}
                    >
                      {slide.text}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Zones de toucher : gauche = précédent, droite = suivant, appui long = pause. */}
              <div
                data-testid="story-tap-zone"
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerLeave}
                onContextMenu={(e) => e.preventDefault()}
                style={{ position: 'absolute', inset: 0, cursor: 'pointer' }}
              />

              {/* Barres de progression + fermer + son. */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '14px 10px 0', pointerEvents: 'none' }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  {slides.map((_, i) => (
                    <div
                      key={i}
                      data-testid={`story-bar-${i}`}
                      style={{ flex: 1, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.35)', overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          height: '100%',
                          background: '#fff',
                          width: `${(i < current ? 1 : i === current ? (ended ? 1 : progress) : 0) * 100}%`,
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 8, pointerEvents: 'auto' }}>
                  {slide.hasSound && slide.mediaType === 'video' ? (
                    <button
                      type="button"
                      aria-label={muted ? 'Activer le son' : 'Couper le son'}
                      onClick={() => setMuted((m) => !m)}
                      style={roundButton}
                    >
                      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>
                  ) : null}
                  <button type="button" aria-label="Fermer" onClick={() => setEnded('closed')} style={roundButton}>
                    <X size={20} />
                  </button>
                </div>
              </div>

              {isLast && cta ? (
                <button
                  type="button"
                  data-testid="story-cta"
                  onClick={() => setToast(`Ouvrirait : ${cta.target}`)}
                  style={{
                    position: 'absolute',
                    left: 18,
                    right: 18,
                    bottom: 24,
                    height: 46,
                    border: 0,
                    borderRadius: 999,
                    background: '#3F6AF4',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 15,
                    cursor: 'pointer',
                  }}
                >
                  {cta.label || 'Bouton'}
                </button>
              ) : null}

              {(paused || holding) && !ended ? (
                <div style={{ ...centerOverlay, background: 'transparent', pointerEvents: 'none' }}>
                  <div style={{ ...roundButton, width: 54, height: 54, background: 'rgba(0,0,0,0.45)' }}>
                    <Pause size={26} />
                  </div>
                </div>
              ) : null}

              {toast ? (
                <div
                  role="status"
                  style={{
                    position: 'absolute',
                    left: 18,
                    right: 18,
                    top: 70,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(15,23,42,0.88)',
                    fontSize: 13,
                    textAlign: 'center',
                    wordBreak: 'break-all',
                  }}
                >
                  {toast}
                </div>
              ) : null}

              {ended ? (
                <div style={centerOverlay}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {ended === 'end' ? 'Fin de la nouveauté' : 'Lecteur fermé'}
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.8, padding: '0 24px' }}>
                    Dans l’app : nouveauté suivante non vue, sinon retour à l’accueil.
                  </div>
                  <button type="button" onClick={restart} style={{ ...pillButton, marginTop: 8 }}>
                    Rejouer
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div style={centerOverlay}>
              <div style={{ fontSize: 13, opacity: 0.8 }}>Ajoutez un écran pour voir l’aperçu.</div>
            </div>
          )}
        </div>
      </div>

      <Group gap="xs" justify="center">
        <Button
          size="xs"
          variant="default"
          leftSection={paused ? <IconPlayerPlayFilled size={14} /> : <IconPlayerPauseFilled size={14} />}
          onClick={() => setPaused((p) => !p)}
          disabled={!slide || ended !== null}
        >
          {paused ? 'Lecture' : 'Pause'}
        </Button>
        <Button size="xs" variant="default" leftSection={<IconRotateClockwise size={14} />} onClick={restart} disabled={!slide}>
          Rejouer
        </Button>
        <Text size="xs" c="dimmed" className="tabular" data-testid="story-player-position">
          Écran {count ? current + 1 : 0}/{count}
        </Text>
      </Group>
      {mediaFailed && slide?.mediaType === 'video' ? (
        <Text size="xs" c="var(--fm-warning-text)" ta="center" maw={width + 20}>
          La vidéo de l’écran {current + 1} n’a pas pu être lue : {slide.posterUrl ? 'le poster est affiché' : 'écran noir'}, avance au bout
          de 6 s. Vérifiez le lien.
        </Text>
      ) : null}
    </Stack>
  );
}

const coverStyle = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
} as const;

const centerOverlay = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  textAlign: 'center',
  background: 'rgba(0,0,0,0.72)',
} as const;

const roundButton = {
  width: 34,
  height: 34,
  borderRadius: 999,
  border: 0,
  background: 'rgba(0,0,0,0.35)',
  color: '#fff',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
} as const;

const pillButton = {
  height: 38,
  padding: '0 20px',
  borderRadius: 999,
  border: 0,
  background: '#fff',
  color: '#0F172A',
  fontWeight: 700,
  fontSize: 14,
  cursor: 'pointer',
} as const;
