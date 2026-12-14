import { Anchor, Breadcrumbs, Text } from '@mantine/core';
import { Link } from 'react-router-dom';

interface TerritoryBreadcrumbsProps {
  current?: string;
}

export function TerritoryBreadcrumbs({ current }: TerritoryBreadcrumbsProps) {
  const items = [
    <Anchor component={Link} to="/settings" key="settings" size="sm">
      Paramètres
    </Anchor>,
    current ? (
      <Anchor component={Link} to="/settings/territory" key="territory" size="sm">
        Territoire
      </Anchor>
    ) : (
      <Text key="territory" size="sm" c="dimmed">
        Territoire
      </Text>
    ),
  ];
  if (current) {
    items.push(
      <Text key="current" size="sm" c="dimmed">
        {current}
      </Text>
    );
  }
  return <Breadcrumbs mb="sm">{items}</Breadcrumbs>;
}
