/**
 * Thème Mantine du design system « FlexMo Fuel Ops » (voir DESIGN.md).
 * Les couleurs sombres sont dérivées des mêmes rampes : le design system ne
 * définit que le mode clair.
 */
import {
  Badge,
  Button,
  Card,
  Drawer,
  Modal,
  Paper,
  Table,
  Tabs,
  createTheme,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

const brand: MantineColorsTuple = [
  '#F0F4FF', '#E0E8FE', '#B9C9FB', '#8BA5F8', '#4C77FF',
  '#3F6AF4', '#2E57DB', '#1B47C4', '#17399C', '#122B75',
];
const success: MantineColorsTuple = [
  '#E7F8F1', '#CFF1E3', '#A1E5C9', '#6ED6AC', '#3EC896',
  '#10B981', '#059669', '#047857', '#065F46', '#064E3B',
];
const warning: MantineColorsTuple = [
  '#FEF3C7', '#FDE8A0', '#FCD66B', '#FBBF3C', '#F59E0B',
  '#E8890A', '#D97706', '#B45309', '#92400E', '#78350F',
];
const error: MantineColorsTuple = [
  '#FEE2E2', '#FECACA', '#FCA5A5', '#F87171', '#EF4444',
  '#E53535', '#DC2626', '#B91C1C', '#991B1B', '#7F1D1D',
];
/** Rangs alignés sur l'usage Mantine : 3 = bordure de carte, 4 = bordure de champ. */
const slate: MantineColorsTuple = [
  '#F8FAFC', '#F1F5F9', '#EAEFF5', '#E2E8F0', '#CBD5E1',
  '#94A3B8', '#64748B', '#475569', '#334155', '#0F172A',
];
const dark: MantineColorsTuple = [
  '#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#334155',
  '#273449', '#1A2436', '#121A29', '#0D1422', '#090F1A',
];

const BODY_FONT = "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, system-ui, sans-serif";
const TITLE_FONT = "Ubuntu, 'Segoe UI', system-ui, sans-serif";

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 7, dark: 5 },
  black: '#0F172A',
  colors: {
    brand,
    success,
    warning,
    error,
    slate,
    dark,
    // Les noms Mantine déjà utilisés dans les pages pointent vers la palette.
    blue: brand,
    green: success,
    teal: success,
    red: error,
    orange: warning,
    yellow: warning,
    gray: slate,
  },
  fontFamily: BODY_FONT,
  headings: {
    fontFamily: TITLE_FONT,
    fontWeight: '700',
    sizes: {
      h1: { fontSize: '1.5rem', lineHeight: '1.875rem' },
      h2: { fontSize: '1.25rem', lineHeight: '1.625rem' },
      h3: { fontSize: '1.125rem', lineHeight: '1.5rem', fontWeight: '500' },
      h4: { fontSize: '0.9375rem', lineHeight: '1.25rem' },
    },
  },
  fontSizes: { xs: '0.75rem', sm: '0.8125rem', md: '0.875rem', lg: '0.9375rem', xl: '1.125rem' },
  spacing: { xs: '0.5rem', sm: '0.75rem', md: '1rem', lg: '1.5rem', xl: '2rem' },
  radius: { xs: '4px', sm: '8px', md: '10px', lg: '12px', xl: '16px' },
  defaultRadius: 'sm',
  components: {
    Card: Card.extend({ defaultProps: { withBorder: true, radius: 'lg', padding: 'lg' } }),
    Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
    Button: Button.extend({ defaultProps: { fw: 600 } }),
    Badge: Badge.extend({
      // `miw` : sans lui, un badge placé dans une colonne étroite est tronqué (« Vali… »).
      defaultProps: { variant: 'light', radius: 'xl', tt: 'none', fw: 600, size: 'lg', miw: 'max-content' },
    }),
    Table: Table.extend({
      defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md', highlightOnHover: true },
    }),
    Tabs: Tabs.extend({ defaultProps: { keepMounted: false } }),
    Modal: Modal.extend({ defaultProps: { centered: true, radius: 'lg' } }),
    Drawer: Drawer.extend({ defaultProps: { position: 'right' } }),
  },
});

const tone = (ramp: MantineColorsTuple, name: string, scheme: 'light' | 'dark') => ({
  [`--mantine-color-${name}-light`]: scheme === 'light' ? ramp[0] : `${ramp[5]}29`,
  [`--mantine-color-${name}-light-hover`]: scheme === 'light' ? ramp[1] : `${ramp[5]}3d`,
  [`--mantine-color-${name}-light-color`]: scheme === 'light' ? ramp[7] : ramp[3],
});

const softTones = (scheme: 'light' | 'dark') => ({
  ...tone(brand, 'brand', scheme),
  ...tone(brand, 'blue', scheme),
  ...tone(success, 'success', scheme),
  ...tone(success, 'green', scheme),
  ...tone(success, 'teal', scheme),
  ...tone(warning, 'warning', scheme),
  ...tone(warning, 'orange', scheme),
  ...tone(warning, 'yellow', scheme),
  ...tone(error, 'error', scheme),
  ...tone(error, 'red', scheme),
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--fm-font-title': TITLE_FONT,
  },
  light: {
    ...softTones('light'),
    '--mantine-color-gray-light': '#E9EEF5',
    '--mantine-color-gray-light-color': '#334155',
    '--mantine-color-brand-filled-hover': '#4C77FF',
    '--mantine-color-blue-filled-hover': '#4C77FF',
    '--mantine-color-text': '#0F172A',
    '--mantine-color-dimmed': '#475569',
    '--fm-canvas': '#F5F7FA',
    '--fm-surface': '#FFFFFF',
    '--fm-surface-subtle': '#F8FAFC',
    '--fm-segment': '#E9EEF5',
    '--fm-border': '#E2E8F0',
    '--fm-border-strong': '#CBD5E1',
    '--fm-border-faint': '#F1F5F9',
    '--fm-text-secondary': '#334155',
    '--fm-text-caption': '#64748B',
    '--fm-icon': '#94A3B8',
    '--fm-brand-soft': '#F0F4FF',
    '--fm-brand-text': '#1B47C4',
    '--fm-success-text': '#047857',
    '--fm-warning-text': '#B45309',
    '--fm-error-text': '#B91C1C',
    '--fm-superadmin-bg': '#0F172A',
    '--fm-superadmin-fg': '#FFFFFF',
  },
  dark: {
    ...softTones('dark'),
    '--mantine-color-body': '#121A29',
    '--mantine-color-text': '#E2E8F0',
    '--mantine-color-dimmed': '#94A3B8',
    '--fm-canvas': '#0D1422',
    '--fm-surface': '#121A29',
    '--fm-surface-subtle': '#1A2436',
    '--fm-segment': '#273449',
    '--fm-border': '#273449',
    '--fm-border-strong': '#334155',
    '--fm-border-faint': '#1E293B',
    '--fm-text-secondary': '#CBD5E1',
    '--fm-text-caption': '#94A3B8',
    '--fm-icon': '#64748B',
    '--fm-brand-soft': '#3F6AF429',
    '--fm-brand-text': '#8BA5F8',
    '--fm-success-text': '#6ED6AC',
    '--fm-warning-text': '#FBBF3C',
    '--fm-error-text': '#F87171',
    '--fm-superadmin-bg': '#E2E8F0',
    '--fm-superadmin-fg': '#0F172A',
  },
});
