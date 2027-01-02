import { requestJson } from '@/shared/api/http';

import type {
  AssignFleetCardResponse,
  AvailableFleetCardsResponse,
  CreateDriverPayload,
  DriverBonusCashOutResponse,
  DriverBonusResponse,
  DriverDetailedDataResponse,
  DriverDetailResponse,
  DriverFleetCardResponse,
  DriverMutationResponse,
  DriverStatsResponse,
  DriversListResponse,
  DriverStatus,
  FuelCardStatus,
  ListDriversParams,
  SetDriverPinResponse,
  UpdateDriverPayload,
} from '../types';

export function listDrivers(params: ListDriversParams = {}) {
  const {
    page = 1,
    limit = 10,
    searchTerm = '',
    status = '',
    companyRef = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = params;

  return requestJson<DriversListResponse>('tiersService', '/admin/drivers/', {
    method: 'GET',
    query: {
      page,
      limit,
      searchTerm,
      status,
      companyRef,
      sortBy,
      sortOrder,
    },
  });
}

export function getDriversStats() {
  return requestJson<DriverStatsResponse>('tiersService', '/admin/drivers/stats');
}

export function getDriverById(driverId: string) {
  return requestJson<DriverDetailResponse>('tiersService', `/admin/driver/${driverId}`);
}

export function getDriverDetailedData(driverId: string) {
  return requestJson<DriverDetailedDataResponse>(
    'tiersService',
    `/admin/driver/${driverId}/detailed-data`
  );
}

export function createDriver(payload: CreateDriverPayload) {
  return requestJson<DriverMutationResponse>('tiersService', '/admin/driver/create', {
    method: 'POST',
    body: payload,
  });
}

export function updateDriver(driverId: string, payload: UpdateDriverPayload) {
  return requestJson<DriverMutationResponse>('tiersService', `/admin/driver/${driverId}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteDriver(driverId: string) {
  return requestJson<DriverMutationResponse>('tiersService', `/admin/driver/${driverId}`, {
    method: 'DELETE',
  });
}

export function updateDriverStatus(driverId: string, status: DriverStatus) {
  return requestJson<DriverMutationResponse>('tiersService', `/admin/driver/${driverId}/status`, {
    method: 'PUT',
    body: {status},
  });
}

export function updateDriverFuelCard(driverId: string, fuelCardStatus: FuelCardStatus) {
  return requestJson<DriverMutationResponse>(
    'tiersService',
    `/admin/driver/${driverId}/fuel-card`,
    {
      method: 'PUT',
      body: {fuelCardStatus},
    }
  );
}

export function syncFuelCardBalance(driverId: string) {
  return requestJson<DriverMutationResponse>(
    'tiersService',
    `/admin/driver/${driverId}/fuel-card/sync`,
    {
      method: 'POST',
    }
  );
}

export function resetDriverPin(driverId: string) {
  return requestJson<DriverMutationResponse>('tiersService', `/admin/driver/${driverId}/reset-pin`, {
    method: 'POST',
  });
}

/** Choisit le code PIN de connexion du conducteur (superadmin). */
export function setDriverPin(driverId: string, pin: string) {
  return requestJson<SetDriverPinResponse>('tiersService', `/admin/driver/${driverId}/pin`, {
    method: 'PUT',
    body: {pin},
  });
}

export function getDriverFleetCard(driverId: string) {
  return requestJson<DriverFleetCardResponse>('tiersService', `/admin/driver/${driverId}/fleet-card`, {
    method: 'GET',
  });
}

/** Cartes Fleet libres, 20 au plus (superadmin). */
export function searchAvailableFleetCards(q: string) {
  return requestJson<AvailableFleetCardsResponse>('tiersService', '/admin/fleet-cards/available', {
    method: 'GET',
    query: {q},
  });
}

/** Associe une carte Fleet libre au conducteur (superadmin). */
export function assignDriverFleetCard(driverId: string, holderName: string) {
  return requestJson<AssignFleetCardResponse>('tiersService', `/admin/driver/${driverId}/fleet-card`, {
    method: 'POST',
    body: {holderName},
  });
}

export function getDriverBonus(driverId: string) {
  return requestJson<DriverBonusResponse>('tiersService', `/admin/drivers/${driverId}/bonus`, {
    method: 'GET',
  });
}

/** Reverse tout le bonus disponible sur le solde principal (la carte) du conducteur. */
export function cashOutDriverBonus(driverId: string) {
  return requestJson<DriverBonusCashOutResponse>(
    'tiersService',
    `/admin/drivers/${driverId}/bonus/cash-out`,
    {
      method: 'POST',
    }
  );
}
