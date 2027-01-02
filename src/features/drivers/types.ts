export type DriverStatus = 'active' | 'inactive' | 'suspended';
export type FuelCardStatus = 'active' | 'inactive';
export type FuelCardCreationStatus = 'idle' | 'queued' | 'processing' | 'success' | 'failed';
/** Aligné tiers-service enum (9) + mobility inscription (6 exposés). */
export type DriverVehicleType =
  | 'gbaka'
  | 'taxi'
  | 'woro_woro'
  | 'vtc'
  | 'cargo'
  | 'heavy_truck'
  | 'two_wheels'
  | 'three_wheels'
  | 'personal';

/** Types proposés à la création / édition (comme mobility VehicleStepView). */
export const CURRENT_VEHICLE_TYPES: DriverVehicleType[] = [
  'gbaka',
  'taxi',
  'woro_woro',
  'vtc',
  'cargo',
  'heavy_truck',
];

export const VEHICLE_TYPE_LABELS: Record<DriverVehicleType, string> = {
  gbaka: 'Gbaka',
  taxi: 'Taxi',
  woro_woro: 'Woro-woro',
  vtc: 'VTC',
  cargo: 'Cargo',
  heavy_truck: 'Poids lourd',
  two_wheels: 'Moto (legacy)',
  three_wheels: 'Tricycle (legacy)',
  personal: 'Voiture (legacy)',
};

export function labelVehicleType(type?: string | null): string {
  if (!type) return '-';
  return VEHICLE_TYPE_LABELS[type as DriverVehicleType] ?? type;
}

export interface DriverCompany {
  _id?: string;
  reference?: string;
  companyInfos?: {
    name?: string;
  };
}

export interface DriverAssignedProduct {
  _id?: string;
  name?: string;
  price?: number;
}

export interface DriverAgent {
  _id?: string;
  firstName?: string;
  lastName?: string;
  reference?: string;
  phoneNumber?: string;
  email?: string;
  status?: DriverStatus;
}

export interface DriverVehicle {
  _id?: string;
  reference?: string;
  make?: string;
  model?: string;
  year?: number;
  licensePlate?: string;
  vin?: string;
  status?: 'available' | 'assigned' | 'maintenance' | 'out_of_service';
  fuelType?: 'gasoline' | 'diesel' | 'electric' | 'hybrid';
  mileage?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DriverFuelPurchase {
  _id?: string;
  station?: string;
  liters?: number;
  totalAmount?: number;
  status?: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  paymentMethod?: 'cash' | 'card' | 'mobile_money' | 'account';
  source?: 'manual' | 'import' | 'api' | 'totalenergies';
  product?: string;
  cardNumber?: string;
  rechargedBy?: 'driver' | 'company';
  createdAt?: string;
  updatedAt?: string;
}

export interface DriverRecord {
  _id: string;
  firstName?: string;
  lastName?: string;
  reference?: string;
  email?: string;
  phoneNumber?: string;
  gender?: 'male' | 'female' | 'other';
  avatar?: string | null;
  status?: DriverStatus;
  vehicleType?: DriverVehicleType;
  company?: DriverCompany | null;
  fuelCard?: {
    status?: FuelCardStatus;
    creationStatus?: FuelCardCreationStatus;
    attempts?: number;
    lastAttemptAt?: string;
    lastError?: string;
    cardNumber?: string;
    externalReference?: string;
  };
  fuelCardStatus?: FuelCardStatus;
  createdAt?: string;
  updatedAt?: string;
  totalConsumption?: number;
  totalLiters?: number;
  cashbackAvailable?: number;
  cashbackUsed?: number;
  assignedProducts?: DriverAssignedProduct[];
  agent?: DriverAgent | null;
  assignedVehicle?: DriverVehicle | null;
}

export interface DriversPagination {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface DriversListResponse {
  success: boolean;
  data: {
    drivers: DriverRecord[];
    pagination: DriversPagination;
  };
}

export interface DriverStatsResponse {
  success: boolean;
  data: {
    totalDrivers: number;
    activeDrivers: number;
    newDrivers: number;
    adoptionRate: number;
    activeFuelCards: number;
    averageCashback: number;
    growthRate: number;
  };
}

export interface DriverDetailResponse {
  success: boolean;
  data: DriverRecord;
}

export interface DriverDetailedDataResponse {
  success: boolean;
  data: {
    totalConsumption: number;
    totalLiters: number;
    cashbackAvailable: number;
    cashbackUsed: number;
    fuelCardStatus: FuelCardStatus;
    vehicles: DriverVehicle[];
    purchases: DriverFuelPurchase[];
  };
}

export interface DriverMutationResponse {
  success: boolean;
  message?: string;
  data?: DriverRecord | {pinCode?: string; emailSent?: boolean};
}

/** PIN de connexion choisi par un superadmin : la réponse ne contient pas le PIN. */
export interface SetDriverPinResponse {
  success: boolean;
  message?: string;
  data?: { emailSent: boolean };
}

export interface ListDriversParams {
  page?: number;
  limit?: number;
  searchTerm?: string;
  status?: DriverStatus | '';
  companyRef?: string;
  sortBy?: 'createdAt' | 'firstName' | 'lastName' | 'reference';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateDriverPayload {
  companyRef: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  password: string;
  reference?: string;
  gender?: 'male' | 'female' | 'other';
  status?: DriverStatus;
  vehicleType?: DriverVehicleType;
  /** Carte Fleet libre à associer dès la création (superadmin). */
  cardRef?: string;
}

export interface UpdateDriverPayload {
  companyRef?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  email?: string;
  reference?: string;
  gender?: 'male' | 'female' | 'other';
  status?: DriverStatus;
  vehicleType?: DriverVehicleType;
}

/** Carte Fleet TotalEnergies attribuée au conducteur (route admin `/admin/driver/:id/fleet-card`). */
export interface DriverFleetCard {
  holderName: string;
  teCardNumber: string | null;
  status: string;
  assignedAt: string | null;
  expiredDate: string | null;
  /** Seul un superadmin reçoit le PIN ; les autres rôles reçoivent `null`. */
  pin: string | null;
  pinRestricted: boolean;
}

export interface DriverFleetCardResponse {
  success: boolean;
  message?: string;
  card: DriverFleetCard | null;
}

/** Carte Fleet libre, proposée à l'association (`/admin/fleet-cards/available`). */
export interface AvailableFleetCard {
  holderName: string;
  /** Quatre derniers chiffres du numéro TotalEnergies, pour vérifier la carte en main. */
  lastDigits: string | null;
}

export interface AvailableFleetCardsResponse {
  success: boolean;
  message?: string;
  cards: AvailableFleetCard[];
}

export interface AssignFleetCardResponse {
  success: boolean;
  message?: string;
  card?: { holderName: string };
}

/** Jauge du bonus carburant mensuel (montants en F CFA). */
export interface DriverBonusState {
  availableBonus: number;
  targetBonus: number;
  canCashOut: boolean;
  /** 1er du mois suivant, minuit UTC (= Abidjan). */
  autoPayoutAt: string;
}

export interface DriverBonusResponse extends DriverBonusState {
  success: boolean;
  message?: string;
}

export interface DriverBonusCashOutResponse {
  success: boolean;
  message?: string;
  amount: number;
  eventId: string;
  allocationId: string | null;
  state: DriverBonusState;
}
