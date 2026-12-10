import { customInstance } from "@/lib/api/custom-instance";

export const warehouseRequest = customInstance;

export type WarehousePage<T> = { data: T[]; total: number; totalAmountVnd?: number | null };
export type WarehouseTeamAccess = { id: string; name: string; canManage: boolean };

export type WarehouseOrderPhase =
  | "AT_CENTRAL"
  | "NEEDS_STOCK"
  | "AT_LEADER"
  | "AT_VOLUNTEER"
  | "DELIVERED"
  | "CANCELLED"
  | "NOT_BATCHED";

export type WarehouseOrder = {
  id: string;
  code: string;
  customerName: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  paymentSource?: string | null;
  phase: WarehouseOrderPhase;
  deliveryStatus?: string | null;
  dispatchStatus?: "WAITING" | "NEEDS_STOCK" | null;
  deliveryAttempts?: number;
  deliveryFailedAt?: string | null;
  deliveryFailedReason?: string | null;
  canReportDeliveryFailure?: boolean;
  canRetryDelivery?: boolean;
  canReportPaidRefusal?: boolean;
  volunteerId: string | null;
  volunteerName: string | null;
  batchId?: string | null;
  amountVnd?: number | null;
  teamId?: string;
  teamName?: string;
  createdAt?: string;
  updatedAt?: string | null;
  cancelledReason?: string | null;
  refusalReason?: string | null;
  suggestedVolunteerId?: string | null;
  suggestedVolunteerName?: string | null;
  leaderHandedOverAt?: string | null;
  volunteerHandedOverAt?: string | null;
  customerHandedOverAt?: string | null;
  bombedAt?: string | null;
  canCancelBomb?: boolean;
  canRecover?: boolean;
  canConfirmPayment?: boolean;
  canDeliver?: boolean;
  canRecordDeliveryBeforeHandover?: boolean;
  deliveryHandoverPending?: boolean;
  reconcileHandoverVolunteerId?: string | null;
  reconcileHandoverVolunteerName?: string | null;
  items: {
    variantId: string;
    name: string;
    sku: string | null;
    quantity: number;
    teamSupply: number;
    centralRemaining?: number;
    leaderHeld?: number;
    volunteerHeld: number;
    recoverableQty?: number;
  }[];
};

export type WarehouseBatchSummary = {
  id: string;
  name: string;
  createdAt: string;
  teamId: string;
  teamName: string;
  leaderId: string;
  leaderName: string;
  totalOrders: number;
  atCentral: number;
  atLeader: number;
  atVolunteer: number;
  delivered: number;
  cancelled: number;
};

export type WarehousePickLine = {
  variantId: string;
  name: string;
  sku: string | null;
  quantity: number;
  teamSupply: number;
  centralRequired: number;
  centralRemaining: number;
};

export type WarehouseBatchDetail = WarehouseBatchSummary & {
  orders: WarehouseOrder[];
  pickList: WarehousePickLine[];
};

export type WarehouseStockLine = {
  teamId: string;
  teamName: string;
  leaderId: string;
  leaderName: string;
  variantId: string;
  name: string;
  sku: string | null;
  atLeader: number;
  available: number;
  atVolunteer: number;
  pendingRecovery: number;
  damaged: number;
};
