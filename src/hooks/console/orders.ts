import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { get } from '@/src/hooks/useConsole';

/** Console: orders, SLA queues, failed deliveries and drivers. Mirrors Kuwana_BE/src/modules/console. */

export type Risk = 'BREACHED' | 'AT_RISK' | null;

export interface OrderRow {
  id: string; reference: string; createdAt: string; status: string; paymentStatus: string; paymentMethod: string; paymentCurrency: string;
  totalUsd: number; totalZwg: number; buyer: string; city: string; suburb: string | null; mode: string; stores: string[]; parcels: number;
  stage: string | null; risk: Risk;
}
export interface Paged<T> { total: number; page: number; pageSize: number; items: T[] }

export interface OrderFilters {
  q?: string; status?: string; payment?: string; cityId?: string; suburb?: string; risk?: string; page: number;
}

export interface PinState { set: boolean; attempts: number; used: boolean }
export interface OrderDetail {
  id: string; reference: string; status: string; paymentStatus: string; paymentMethod: string; paymentCurrency: string; rate: number;
  createdAt: string; confirmedAt: string | null; cancelledAt: string | null; cancelReason: string | null; payoutHoldAt: string | null; payoutHoldReason: string | null;
  totals: { itemsUsd: number; deliveryUsd: number; codFeeUsd: number; discountUsd: number; totalUsd: number; totalZwg: number; depositUsd: number; cashDueUsd: number };
  buyer: { id: string; name: string; email: string; phone: string | null; phoneVerified: boolean; codTrustScore: number };
  recipient: { name: string; phone: string };
  delivery: { mode: string; speed: string; city: string; address: Record<string, unknown> | null; pickupPoint: { name: string; code: string } | null };
  collectionPin: { set: boolean; attempts: number } | null;
  items: {
    id: string; title: string; sku: string; imageUrl: string | null; quantity: number; unitPriceUsd: number; lineTotalUsd: number; commissionUsd: number; sellerNetUsd: number;
    seller: string; branch: string | null; productSlug: string;
    buyBox: { offerCount: number; boughtFromWinner: boolean; winner: { seller: string; priceUsd: number } | null; cheapestNowUsd: number | null; rank: number | null };
  }[];
  shipments: {
    id: string; reference: string; status: string; tier: string; store: { id: string; name: string; phone: string | null } | null; hub: string | null;
    acceptBy: string | null; acceptedAt: string | null; risk: Risk; reassignCount: number; canCancel: boolean; canReassign: boolean;
    job: {
      id: string; reference: string; status: string; distanceKm: number; driverFeeUsd: number; codAmountUsd: number;
      driver: { id: string; name: string; phone: string | null; vehicleReg: string | null } | null;
      pickupPin: PinState; deliveryCode: PinState; failReason: string | null; failNote: string | null;
    } | null;
  }[];
  returns: { id: string; reference: string; status: string; reason: string; refundUsd: number | null; refundDestination: string; refundManual: boolean; manualRefundPaidAt: string | null; createdAt: string; resolvedAt: string | null }[];
  payments: { id: string; gateway: string; method: string; status: string; amount: number; currency: string; gatewayRef: string | null; failureCode: string | null; createdAt: string }[];
  ledger: { id: string; type: string; grossUsd: number; walletDeltaUsd: number; platformRevenueUsd: number; memo: string | null; createdAt: string }[];
  timeline: { at: string; text: string; who?: string; tone?: 'good' | 'bad' | 'info' }[];
}

export interface AcceptRow {
  id: string; reference: string; orderId: string; orderRef: string; totalUsd: number; store: string; branchId: string | null; phone: string | null;
  acceptBy: string | null; minutesLeft: number | null; risk: Risk; reassignCount: number;
}
export interface FailedRow {
  id: string; reference: string; status: string; failedAt: string | null; returnedAt: string | null; reason: string | null; note: string | null;
  parcelValueUsd: number; codAmountUsd: number; shipmentId: string; parcel: string; parcelStatus: string; orderId: string; orderRef: string;
  store: string; driver: string; driverId: string | null; hoursOut: number | null;
}
export interface Candidate { id: string; name: string; isPaused: boolean; canFill: boolean }

export interface DriverRow {
  id: string; name: string; phone: string | null; email: string; accountStatus: string; kycStatus: string; vehicle: string; vehicleReg: string | null; city: string | null;
  isOnline: boolean; lastSeen: string | null; rating: number; ratingCount: number; completedJobs: number; maxParcelValueUsd: number | null; activeJobs: number;
  sla: { jobs30d: number; delivered30d: number; failed30d: number; onTimePct: number | null; successPct: number | null };
  wallet: { floatUsd: number; collateralUsd: number; earningsUsd: number };
}
export interface JobBoard { awaitingStore: number; open: number; claimed: number; inTransit: number; returning: number }
export interface DriverDetail {
  id: string; name: string; phone: string | null; email: string; accountStatus: string; kycStatus: string; vehicle: string; vehicleReg: string | null;
  vehicleDescription: string | null; licenseExpiry: string | null;
  wallet: { floatUsd: number; collateralUsd: number; earningsUsd: number };
  entries: { id: string; type: string; at: string; floatDelta: number; collateralDelta: number; earningsDelta: number; memo: string | null; reference: string | null }[];
  jobs: { id: string; reference: string; status: string; claimedAt: string | null; deliveredAt: string | null; failedAt: string | null; failReason: string | null; driverFeeUsd: number; codAmountUsd: number; orderId: string }[];
}

const clean = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));

export const useConsoleOrders = (f: OrderFilters) =>
  useQuery({ queryKey: ['console', 'orders', f], queryFn: () => get<Paged<OrderRow>>('/console/orders', clean(f)), placeholderData: keepPreviousData });
export const useConsoleOrder = (id: string | null) =>
  useQuery({ queryKey: ['console', 'order', id], queryFn: () => get<OrderDetail>(`/console/orders/${id}`), enabled: !!id });
export const useAcceptQueue = () =>
  useQuery({ queryKey: ['console', 'sla', 'accept'], queryFn: () => get<{ slaMinutes: number; items: AcceptRow[] }>('/console/sla/accept'), refetchInterval: 30_000 });
export const useFailedDeliveries = (days: number) =>
  useQuery({ queryKey: ['console', 'failed', days], queryFn: () => get<FailedRow[]>('/console/failed-deliveries', { days }), placeholderData: keepPreviousData });
export const useCandidates = (shipmentId: string | null) =>
  useQuery({ queryKey: ['console', 'candidates', shipmentId], queryFn: () => get<Candidate[]>(`/control/dispatch/${shipmentId}/candidates`), enabled: !!shipmentId });
export const useConsoleDrivers = (f: { q?: string; status?: string; page: number }) =>
  useQuery({ queryKey: ['console', 'drivers', f], queryFn: () => get<Paged<DriverRow> & { jobBoard: JobBoard }>('/console/drivers', clean(f)), placeholderData: keepPreviousData, refetchInterval: 60_000 });
export const useConsoleDriver = (id: string | null) =>
  useQuery({ queryKey: ['console', 'driver', id], queryFn: () => get<DriverDetail>(`/console/drivers/${id}`), enabled: !!id });
