import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/src/services/api';
import { get } from '@/src/hooks/useConsole';

/** Admin console: payments & ledger, and system & settings. Types mirror Kuwana_BE/src/modules/console. */

// ── Payments & ledger ──
export interface GatewayRow {
  gateway: string; method: string; total: number; succeeded: number; failed: number; pending: number; refunded: number;
  successPct: number | null; usd: number; zwg: number; lastSuccessAt: string | null;
}
export interface PaymentRow {
  id: string; gateway: string; method: string; status: string; amount: number; currency: string; purpose: string;
  gatewayRef: string | null; failureCode: string | null; createdAt: string; orderId: string | null; orderRef: string | null;
}
export interface PaymentsHealth {
  days: number; gateways: GatewayRow[]; stuck: PaymentRow[]; failures: PaymentRow[];
  cod: { status: string; currency: string; count: number; amount: number }[];
}
export interface SellerLedgerRow {
  id: string; name: string; firstParty: boolean; onHold: boolean; holdReason: string | null;
  salesUsd: number; commissionUsd: number; feesUsd: number; netUsd: number; paidOutUsd: number; inPayoutUsd: number;
  availableUsd: number; pendingUsd: number; heldUsd: number;
  lastPayout: { at: string; status: string; amountUsd: number } | null;
  reconciled: boolean; payoutDifferenceUsd: number;
}
export interface WalletEntry { id: string; type: string; deltaUsd: number; memo: string | null; at: string; orderId: string | null; orderRef: string | null; user: { id: string; name: string } | null }
export interface Wallets {
  days: number; total: number; page: number; pageSize: number;
  totals: { issuedUsd: number; usedUsd: number; outstandingUsd: number; holders: number };
  items: WalletEntry[];
}
export interface RefundRow {
  id: string; reference: string; status: string; reason: string; refundUsd: number | null; destination: string;
  manual: boolean; manualPaid: boolean; manualRef: string | null; paidBy: string | null; createdAt: string; resolvedAt: string | null;
  orderId: string; orderRef: string; paymentMethod: string; buyer: string;
}

export const usePaymentsHealth = (days: number) =>
  useQuery({ queryKey: ['console', 'payments', days], queryFn: () => get<PaymentsHealth>('/console/payments', { days }), placeholderData: keepPreviousData });
export const useSellerLedger = (q: string) =>
  useQuery({ queryKey: ['console', 'ledger', q], queryFn: () => get<SellerLedgerRow[]>('/console/ledger/sellers', { q: q || undefined }), placeholderData: keepPreviousData });
export const useWallets = (days: number, page: number) =>
  useQuery({ queryKey: ['console', 'wallets', days, page], queryFn: () => get<Wallets>('/console/wallets', { days, page }), placeholderData: keepPreviousData });
export const useRefunds = (days: number) =>
  useQuery({ queryKey: ['console', 'refunds', days], queryFn: () => get<RefundRow[]>('/console/refunds', { days }), placeholderData: keepPreviousData });

// ── System & settings ──
export type MarketSettings = Record<string, number | boolean>;
export interface PromoCode {
  id: string; code: string; type: 'PERCENT' | 'FIXED'; value: number | string; minSubtotal: number | string;
  maxUses: number | null; usedCount: number; expiresAt: string | null; isActive: boolean; createdAt: string;
}
export interface RateRow { id: string; rate: number; effectiveFrom: string; source: string; note: string | null; setBy: string | null; createdAt: string; status: 'CURRENT' | 'SCHEDULED' | 'PAST' }
export interface AuditRow {
  id: string; at: string; action: string; actor: { id: string; name: string; role: string } | null;
  targetType: string | null; targetId: string | null; method: string | null; path: string | null; reason: string | null;
  changes: Record<string, unknown> | null; ip: string | null;
}
export interface AuditPage { total: number; page: number; pageSize: number; admins: { id: string; name: string }[]; items: AuditRow[] }
export interface AuditFilters { q?: string; action?: string; actorId?: string; from?: string; to?: string; page: number }
export interface TeamMember {
  id: string; name: string; email: string; status: string; scopes: string[]; createdAt: string;
  can: { superAdmin: boolean; readOnly: boolean; ops: boolean; finance: boolean; moderation: boolean; config: boolean };
}

export const useMarketRules = () => useQuery({ queryKey: ['console', 'market-settings'], queryFn: () => get<MarketSettings>('/market/settings') });
export const usePromoCodes = () => useQuery({ queryKey: ['console', 'promo-codes'], queryFn: () => get<PromoCode[]>('/admin/promo-codes') });
export const useRates = () =>
  useQuery({
    queryKey: ['console', 'rates'],
    queryFn: async () => (await api.get<{ data: RateRow[]; meta?: { total: number } }>('/currency/rates', { params: { limit: 20 } })).data,
  });
export const useAudit = (f: AuditFilters) =>
  useQuery({
    queryKey: ['console', 'audit', f],
    queryFn: () => get<AuditPage>('/console/audit', Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined))),
    placeholderData: keepPreviousData,
  });
export const useTeam = () => useQuery({ queryKey: ['console', 'team'], queryFn: () => get<TeamMember[]>('/console/team') });
