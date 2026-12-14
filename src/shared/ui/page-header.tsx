import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Badge, Group, Text, Title } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconArrowLeft } from '@tabler/icons-react';

import { SuperadminBadge } from './badges';

export const PAGE_HEADER_SLOT = 'page-header-slot';

interface PageHeaderProps {
  title: string;
  /** Puce grise à côté du titre (domaine, périmètre). */
  context?: string;
  superadmin?: boolean;
  back?: { to: string; label: string };
  /** Statut ou badge propre à la fiche. */
  status?: ReactNode;
  actions?: ReactNode;
}

/**
 * Titre et actions d'une page, affichés dans la barre haute de la coque.
 * Sur mobile, le retour et les actions restent dans la page : la barre haute
 * n'a de place que pour le titre et le statut.
 */
export function PageHeader({ title, context, superadmin, back, status, actions }: PageHeaderProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const mobile = useMediaQuery('(max-width: 48em)');

  useEffect(() => {
    setSlot(document.getElementById(PAGE_HEADER_SLOT));
  }, []);

  if (!slot) return null;

  const backLink = back ? (
    <Text component={Link} to={back.to} size="sm" fw={600} c="dimmed" td="none">
      <Group gap={4} wrap="nowrap">
        <IconArrowLeft size={15} />
        {back.label}
      </Group>
    </Text>
  ) : null;

  const header = createPortal(
    <Group justify="space-between" wrap="nowrap" gap="md" h="100%">
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        {backLink && !mobile ? (
          <>
            {backLink}
            <Text c="dimmed" aria-hidden>
              /
            </Text>
          </>
        ) : null}
        <Title order={1} fz="h2" lineClamp={1}>
          {title}
        </Title>
        {status}
        {context ? (
          <Badge color="gray" visibleFrom="lg">
            {context}
          </Badge>
        ) : null}
        {superadmin ? <SuperadminBadge /> : null}
      </Group>
      {actions && !mobile ? (
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          {actions}
        </Group>
      ) : null}
    </Group>,
    slot
  );

  return (
    <>
      {header}
      {mobile && (backLink || actions) ? (
        <Group justify="space-between" gap="sm">
          {backLink ?? <span />}
          {actions ? <Group gap="xs">{actions}</Group> : null}
        </Group>
      ) : null}
    </>
  );
}
