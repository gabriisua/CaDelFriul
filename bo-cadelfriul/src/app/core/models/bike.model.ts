export type BikeType = 'GRAVEL' | 'ELECTRIC';
export type BikeStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';
export type RentalStatus = 'BOOKED' | 'PICKED_UP' | 'RETURNED' | 'CANCELLED';
export type DepositStatus = 'NOT_RECEIVED' | 'HELD' | 'RETURNED' | 'RETAINED';
export type MaintenanceAction = 'OUT_OF_SERVICE' | 'COMPLETE' | 'RETIRE' | 'NOTE';

export interface BikeRate {
  type: BikeType;
  displayName: string;
  description: string | null;
  pricePerDay: number;
  depositAmount: number;
  imageUrl: string | null;
  fleetSize: number;
}

export interface Bike {
  id: string;
  frameNumber: string;
  label: string;
  type: BikeType;
  size: string | null;
  status: BikeStatus;
  totalKm: number;
  kmSinceService: number;
  daysSinceService: number;
  serviceIntervalKm: number;
  serviceIntervalDays: number;
  serviceDue: boolean;
  lastServiceDate: string | null;
  notes: string | null;
}

export interface BikeRequest {
  frameNumber: string;
  label: string;
  type: BikeType;
  size: string | null;
  totalKm?: number | null;
  serviceIntervalKm: number;
  serviceIntervalDays: number;
  notes: string | null;
}

export interface MaintenanceEntry {
  id: string;
  type: 'OUT_OF_SERVICE' | 'DAMAGE' | 'SERVICE_COMPLETED' | 'RETIRED' | 'NOTE';
  description: string | null;
  kmAtEvent: number;
  cost: number | null;
  recordedBy: string;
  createdAt: string;
}

export interface BikeRental {
  id: string;
  reservationId: string;
  roomName: string;
  checkInDate: string;
  checkOutDate: string;
  userId: string;
  type: BikeType;
  bikeId: string | null;
  bikeLabel: string | null;
  bikeFrameNumber: string | null;
  startDate: string;
  endDate: string;
  days: number;
  pricePerDay: number;
  totalPrice: number;
  depositAmount: number;
  status: RentalStatus;
  paid: boolean;
  depositStatus: DepositStatus;
  depositRetained: number | null;
  kmDriven: number | null;
  returnNotes: string | null;
  pickedUpAt: string | null;
  returnedAt: string | null;
  createdAt: string;
}
