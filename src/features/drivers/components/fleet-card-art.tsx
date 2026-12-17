import { useId, type CSSProperties } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconEye, IconEyeOff } from '@tabler/icons-react';

import { TE_LOGO_RATIO, TE_LOGO_SRC } from './total-energies-logo';

/**
 * Recto de la carte carburant physique TotalEnergies « Fleet » prépayée,
 * identique à celui de l'app Mobility (mobility/src/components/fleet/FleetCardArt.tsx).
 *
 * Mise en page dessinée sur une base de 350 px de large (format ISO ID-1,
 * 85,6 × 54 mm) : chaque cote est convertie en `cqw` pour suivre la largeur
 * réelle du conteneur, sans mesure en JavaScript.
 */

/** Couleurs de la carte physique (charte TotalEnergies, pas celle de l'admin). */
const CARD = {
  tealTop: '#93DBD3',
  tealBottom: '#69C3BB',
  white: '#FFFFFF',
  whiteShade: '#F1F5F7',
  arcInside: '#DCE7EC',
  ink: '#1E2733',
} as const;

const BASE_WIDTH = 350;
const RATIO = 85.6 / 54;

/** Début du numéro, commun à toutes les cartes du lot FlexMo. */
export const FLEET_PAN_PREFIX = '791318 000011';

/** Cote de la maquette (base 350 px) → unité relative à la largeur de la carte. */
const u = (value: number) => `${(value / BASE_WIDTH) * 100}cqw`;

/**
 * Numéro de carte groupé comme sur la carte imprimée :
 * 18 chiffres → « 791318 000011 0342 0 5 ». Sinon, groupes de 4.
 */
export function formatFleetCardNumber(raw?: string | null): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 18) {
    return `${digits.slice(0, 6)} ${digits.slice(6, 12)} ${digits.slice(12, 16)} ${digits.slice(16, 17)} ${digits.slice(17)}`;
  }
  return digits.replace(/(.{4})(?=.)/g, '$1 ');
}

/** Date de fin « MM/AA » : accepte « MM/YY », « MM/YYYY » ou une date ISO. */
export function formatFleetCardExpiry(raw?: string | null): string | null {
  const value = (raw || '').trim();
  if (!value) return null;
  const short = /^(\d{1,2})\/(\d{2}|\d{4})$/.exec(value);
  if (short) return `${short[1].padStart(2, '0')}/${short[2].slice(-2)}`;
  const iso = /^(\d{4})-(\d{2})/.exec(value);
  if (iso) return `${iso[2]}/${iso[1].slice(-2)}`;
  return value;
}

const OUTER_ARCS: [number, number, number][] = [
  [706, 0.55, 7],
  [724, 0.4, 6],
  [746, 0.3, 9],
  [774, 0.22, 7],
  [806, 0.14, 10],
  [846, 0.1, 8],
];
const INNER_ARCS: [number, number][] = [
  [664, 5],
  [640, 3],
  [612, 4],
];

interface FleetCardArtProps {
  /** Code imprimé, ex. « FlexMo-KOFD-2408 » (affiché en majuscules). */
  code: string;
  /** Numéro complet déjà formaté. Absent : préfixe du lot + points masqués. */
  cardNumber?: string | null;
  /** Date de fin « MM/AA ». Absente : le bloc n'est pas affiché. */
  expiry?: string | null;
  /** PIN déjà mis en forme pour l'affichage. Absent : pas de pastille PIN. */
  pinValue?: string;
  pinHidden?: boolean;
  onTogglePin?: () => void;
  'data-testid'?: string;
}

const layer = (extra: CSSProperties): CSSProperties => ({
  position: 'absolute',
  whiteSpace: 'nowrap',
  color: CARD.ink,
  ...extra,
});

const text = (size: number, extra: CSSProperties = {}): CSSProperties =>
  layer({ fontSize: u(size), lineHeight: 1.2, fontWeight: 700, ...extra });

export function FleetCardArt({
  code,
  cardNumber,
  expiry,
  pinValue,
  pinHidden,
  onTogglePin,
  'data-testid': testId,
}: FleetCardArtProps) {
  const uid = useId().replace(/:/g, '');
  const label = [
    'Carte carburant TotalEnergies Fleet prépayée',
    cardNumber ? `numéro ${cardNumber}` : null,
    `code ${code}`,
    expiry ? `valable jusqu'au ${expiry}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      data-testid={testId}
      role="img"
      aria-label={label}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: String(RATIO),
        containerType: 'inline-size',
        borderRadius: 0,
        overflow: 'hidden',
        background: CARD.tealBottom,
        boxShadow: '0 10px 28px rgba(30, 39, 51, 0.25)',
        fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
        userSelect: 'none',
      }}
    >
      <CardBackground uid={uid} />

      <span style={text(27, { left: u(22), top: u(14), fontFamily: "Ubuntu, 'Segoe UI', system-ui, sans-serif" })}>
        Fleet
      </span>
      <img
        src={TE_LOGO_SRC}
        alt=""
        aria-hidden
        style={layer({ right: u(24), top: u(9), width: u(90), height: u(90 * TE_LOGO_RATIO) })}
      />
      <span style={text(13.5, { right: u(30), top: u(82), letterSpacing: u(0.3) })}>PRÉPAYÉE</span>

      <svg
        aria-hidden
        viewBox="0 0 10 24"
        style={layer({ left: u(8), top: u(82), width: u(9), height: u(22) })}
      >
        <path
          d="M8 2 2 12l6 10"
          fill="none"
          stroke={CARD.white}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <Chip uid={uid} style={layer({ left: u(26), top: u(76), width: u(42) })} />

      <span style={text(19, { left: u(24), top: u(116), letterSpacing: u(0.6) })}>
        {cardNumber ?? (
          <>
            {FLEET_PAN_PREFIX}
            <span style={{ color: 'rgba(30,39,51,0.35)' }}> •••• • •</span>
          </>
        )}
      </span>

      <span style={text(8, { left: u(25), top: u(145), letterSpacing: u(0.3) })}>FLEXMO</span>
      <span
        data-testid="fleet-card-code"
        style={text(12.5, { left: u(23), top: u(154), letterSpacing: u(0.4) })}
      >
        {code.toUpperCase()}
      </span>

      <span style={text(6.5, { right: u(30), top: u(146), letterSpacing: u(0.2) })}>IMMATRICULATION</span>
      {expiry ? (
        <div style={layer({ right: u(30), top: u(160), display: 'flex', flexDirection: 'column', alignItems: 'flex-end' })}>
          <span style={text(12.5, { position: 'static' })}>{expiry}</span>
          <span style={text(6, { position: 'static', letterSpacing: u(0.2) })}>DATE FIN</span>
        </div>
      ) : null}

      {pinValue !== undefined ? (
        <div
          style={layer({
            right: u(18),
            bottom: u(14),
            display: 'flex',
            alignItems: 'center',
            gap: u(6),
            padding: `${u(5)} ${u(8)}`,
            borderRadius: u(8),
            background: 'rgba(255,255,255,0.72)',
          })}
        >
          <span style={text(8, { position: 'static', fontWeight: 600, opacity: 0.7 })}>Code</span>
          <span
            data-testid="fleet-card-pin-value"
            style={text(12, { position: 'static', letterSpacing: u(1.2) })}
          >
            {pinValue}
          </span>
          {onTogglePin ? (
            <UnstyledButton
              data-testid="fleet-card-pin-eye"
              aria-label={pinHidden ? 'Afficher le code secret' : 'Masquer le code secret'}
              aria-pressed={!pinHidden}
              onClick={onTogglePin}
              style={{ display: 'flex', color: CARD.ink, minWidth: 16, minHeight: 16 }}
            >
              {pinHidden ? (
                <IconEye stroke={2.2} style={{ width: u(14), height: u(14) }} />
              ) : (
                <IconEyeOff stroke={2.2} style={{ width: u(14), height: u(14) }} />
              )}
            </UnstyledButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Fond turquoise, zone blanche circulaire à droite et arcs concentriques. */
function CardBackground({ uid }: { uid: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1000 630"
      preserveAspectRatio="none"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    >
      <defs>
        <linearGradient id={`${uid}-teal`} x1="0" y1="0" x2="0.55" y2="1">
          <stop offset="0" stopColor={CARD.tealTop} />
          <stop offset="1" stopColor={CARD.tealBottom} />
        </linearGradient>
        <linearGradient id={`${uid}-white`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CARD.white} />
          <stop offset="1" stopColor={CARD.whiteShade} />
        </linearGradient>
      </defs>
      <rect width={1000} height={630} fill={`url(#${uid}-teal)`} />
      {OUTER_ARCS.map(([r, opacity, width]) => (
        <circle
          key={r}
          cx={1180}
          cy={260}
          r={r}
          fill="none"
          stroke={CARD.white}
          strokeOpacity={opacity}
          strokeWidth={width}
        />
      ))}
      <circle cx={1180} cy={260} r={690} fill={`url(#${uid}-white)`} />
      {INNER_ARCS.map(([r, width]) => (
        <circle key={r} cx={1180} cy={260} r={r} fill="none" stroke={CARD.arcInside} strokeWidth={width} />
      ))}
    </svg>
  );
}

/** Puce dorée de la carte. */
function Chip({ uid, style }: { uid: string; style: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 44 34" style={style}>
      <defs>
        <linearGradient id={`${uid}-chip`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6DE8D" />
          <stop offset="0.5" stopColor="#E2B957" />
          <stop offset="1" stopColor="#C99A35" />
        </linearGradient>
      </defs>
      <rect x={0.5} y={0.5} width={43} height={33} rx={6} fill={`url(#${uid}-chip)`} stroke="#B88A2E" strokeWidth={1} />
      <path
        d="M0 11H14M0 23H14M30 11H44M30 23H44M14 0V34M30 0V34M14 17H30"
        fill="none"
        stroke="#A97C25"
        strokeWidth={1.2}
        opacity={0.7}
      />
      <rect x={14} y={8} width={16} height={18} rx={4} fill="none" stroke="#A97C25" strokeWidth={1.2} opacity={0.7} />
    </svg>
  );
}
