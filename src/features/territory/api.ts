import { requestJson } from '@/shared/api/http';

export interface TerritoryStand {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  agents: number;
  cashOnHand: number;
}

export interface TerritoryZoneAgents {
  recruiter: number;
  collector: number;
  mixte: number;
  total: number;
}

export interface TerritoryZone {
  id: string;
  name: string;
  agents: TerritoryZoneAgents;
  stands: TerritoryStand[];
}

export interface TerritoryCommune {
  id: string;
  name: string;
  zones: TerritoryZone[];
}

export interface TerritoryVille {
  id: string;
  name: string;
  communes: TerritoryCommune[];
}

export const getTerritory = async () =>
  (await requestJson<{ territory: TerritoryVille[] }>('tiersService', '/admin/territory')).territory;

export const createVille = (name: string) =>
  requestJson<{ ville: { id: string; name: string } }>('tiersService', '/admin/villes', {
    method: 'POST',
    body: { name },
  });

export const renameVille = (id: string, name: string) =>
  requestJson<{ ville: { id: string; name: string } }>('tiersService', `/admin/villes/${id}`, {
    method: 'PATCH',
    body: { name },
  });

export const createCommune = (villeId: string, name: string) =>
  requestJson<{ commune: { id: string; name: string; villeId: string } }>('tiersService', '/admin/communes', {
    method: 'POST',
    body: { villeId, name },
  });

export const renameCommune = (id: string, name: string) =>
  requestJson<{ commune: { id: string; name: string; villeId: string } }>(
    'tiersService',
    `/admin/communes/${id}`,
    { method: 'PATCH', body: { name } }
  );

export const createZone = (communeId: string, name: string) =>
  requestJson<{ zone: { id: string; name: string; communeId: string } }>('tiersService', '/admin/zones', {
    method: 'POST',
    body: { communeId, name },
  });

export const renameZone = (id: string, name: string) =>
  requestJson<{ zone: { id: string; name: string; communeId: string } }>('tiersService', `/admin/zones/${id}`, {
    method: 'PATCH',
    body: { name },
  });

export const createStand = (zoneId: string, name: string) =>
  requestJson<{ stand: { id: string; name: string; zoneId: string; status: string } }>(
    'tiersService',
    '/admin/stands',
    { method: 'POST', body: { zoneId, name } }
  );

export const updateStand = (
  id: string,
  payload: { name?: string; status?: 'active' | 'inactive'; zoneId?: string }
) =>
  requestJson<{ stand: { id: string; name: string; zoneId: string; status: string } }>(
    'tiersService',
    `/admin/stands/${id}`,
    { method: 'PATCH', body: payload }
  );

/** Options plates pour les selects agent : zone + stands actifs. */
export function flattenTerritory(territory: TerritoryVille[]) {
  const zones: { value: string; label: string }[] = [];
  const standsByZone = new Map<string, { value: string; label: string }[]>();

  for (const ville of territory) {
    for (const commune of ville.communes) {
      for (const zone of commune.zones) {
        zones.push({
          value: zone.id,
          label: `${ville.name} · ${commune.name} · ${zone.name}`,
        });
        standsByZone.set(
          zone.id,
          zone.stands
            .filter((s) => s.status === 'active')
            .map((s) => ({ value: s.id, label: s.name }))
        );
      }
    }
  }

  return { zones, standsByZone };
}

export type FlatVille = { id: string; name: string; communesCount: number };
export type FlatCommune = {
  id: string;
  name: string;
  villeId: string;
  villeName: string;
  zonesCount: number;
};
export type FlatZone = {
  id: string;
  name: string;
  communeId: string;
  communeName: string;
  villeId: string;
  villeName: string;
  standsCount: number;
  agents: TerritoryZoneAgents;
};
export type FlatStand = {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  zoneId: string;
  zoneName: string;
  communeName: string;
  villeName: string;
  agents: number;
  cashOnHand: number;
  path: string;
};

export function flattenVilles(territory: TerritoryVille[]): FlatVille[] {
  return territory.map((v) => ({
    id: v.id,
    name: v.name,
    communesCount: v.communes.length,
  }));
}

export function flattenCommunes(territory: TerritoryVille[]): FlatCommune[] {
  return territory.flatMap((v) =>
    v.communes.map((c) => ({
      id: c.id,
      name: c.name,
      villeId: v.id,
      villeName: v.name,
      zonesCount: c.zones.length,
    }))
  );
}

export function flattenZones(territory: TerritoryVille[]): FlatZone[] {
  return territory.flatMap((v) =>
    v.communes.flatMap((c) =>
      c.zones.map((z) => ({
        id: z.id,
        name: z.name,
        communeId: c.id,
        communeName: c.name,
        villeId: v.id,
        villeName: v.name,
        standsCount: z.stands.length,
        agents: z.agents,
      }))
    )
  );
}

export function flattenStands(territory: TerritoryVille[]): FlatStand[] {
  return territory.flatMap((v) =>
    v.communes.flatMap((c) =>
      c.zones.flatMap((z) =>
        z.stands.map((s) => ({
          id: s.id,
          name: s.name,
          status: s.status,
          zoneId: z.id,
          zoneName: z.name,
          communeName: c.name,
          villeName: v.name,
          agents: s.agents,
          cashOnHand: s.cashOnHand,
          path: `${v.name} · ${c.name} · ${z.name}`,
        }))
      )
    )
  );
}

export const moneyXof = (n: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(n || 0);
