import { Badge } from "@/components/ui/badge";
import type { OrderStatus, PaymentStatus } from "@/types/database";

const ORDER_STATUS_VARIANT: Record<
  OrderStatus,
  "warning" | "info" | "default" | "success" | "destructive" | "secondary"
> = {
  pending: "warning",
  accepted: "info",
  preparing: "default",
  ready: "success",
  completed: "secondary",
  rejected: "destructive",
  cancelled: "destructive",
};

const PAYMENT_STATUS_VARIANT: Record<
  PaymentStatus,
  "warning" | "success" | "secondary"
> = {
  unpaid: "warning",
  paid: "success",
  refunded: "secondary",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge variant={ORDER_STATUS_VARIANT[status] ?? "secondary"} className="capitalize">
      {status}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge variant={PAYMENT_STATUS_VARIANT[status] ?? "secondary"} className="capitalize">
      {status}
    </Badge>
  );
}
