"use client";

import { useState } from "react";
import { Plus, CreditCard } from "lucide-react";
import type {
  Order,
  Payment,
  PaymentMethod,
  PaymentStatus,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaymentStatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export interface PaymentWithOrder extends Payment {
  orders?: { order_number: string; customer_name: string } | null;
}

export function PaymentsManager({
  initialPayments,
  orders,
  currencySymbol,
}: {
  initialPayments: PaymentWithOrder[];
  orders: Order[];
  currencySymbol: string;
}) {
  const [payments, setPayments] = useState<PaymentWithOrder[]>(initialPayments);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id ?? "");
  const [amount, setAmount] = useState(
    orders[0] ? String(orders[0].grand_total) : "0"
  );
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [status, setStatus] = useState<PaymentStatus>("paid");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleOrderSelect = (id: string) => {
    setSelectedOrderId(id);
    const found = orders.find((o) => o.id === id);
    if (found) setAmount(String(found.grand_total));
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: selectedOrderId,
          amount: Number(amount),
          payment_method: method,
          payment_status: status,
          transaction_reference: reference || null,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setPayments((prev) => [json.payment, ...prev]);
      setDialogOpen(false);
      setReference("");
      setNotes("");
      toast({ title: "Payment recorded", type: "success" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Payments</h1>
          <p className="text-sm text-stone-500">
            Record counter, cash, and delivery payments &amp; refunds
          </p>
        </div>
        <Button
          onClick={() => setDialogOpen(true)}
          disabled={orders.length === 0}
        >
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <CreditCard className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">
            No payment records yet
          </h3>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500 uppercase">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50">
                    <td className="py-3 px-4 font-semibold text-stone-900">
                      #{p.orders?.order_number ?? p.order_id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4 text-stone-700">
                      {p.orders?.customer_name ?? "—"}
                    </td>
                    <td className="py-3 px-4 capitalize text-stone-600">
                      {p.payment_method.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 font-semibold text-stone-900">
                      {formatCurrency(p.amount, currencySymbol)}
                    </td>
                    <td className="py-3 px-4">
                      <PaymentStatusBadge status={p.payment_status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-500">
                      {p.transaction_reference || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-500">
                      {formatDateTime(p.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader onClose={() => setDialogOpen(false)}>
          <DialogTitle>Record Manual Payment / Refund</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Order *</Label>
            <select
              required
              value={selectedOrderId}
              onChange={(e) => handleOrderSelect(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  #{o.order_number} — {o.customer_name} (
                  {formatCurrency(o.grand_total, currencySymbol)}) [{o.payment_status}]
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Amount ({currencySymbol}) *</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Status</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="paid">Paid</option>
                <option value="unpaid">Unpaid</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Method</Label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
            >
              <option value="cash">Cash</option>
              <option value="card_counter">Card at Counter</option>
              <option value="upi_counter">UPI at Counter</option>
              <option value="pay_at_counter">Pay at Counter</option>
              <option value="cash_on_delivery">Cash on Delivery</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Transaction Reference (Optional)</Label>
            <Input
              placeholder="Receipt / UTR / POS ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Notes (Optional)</Label>
            <Input
              placeholder="Collected at counter..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Payment"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
