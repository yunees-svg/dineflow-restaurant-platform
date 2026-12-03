"use client";

import { useState } from "react";
import { jsPDF } from "jspdf";
import { FileText, Download, Plus } from "lucide-react";
import type { Invoice, OrderWithDetails } from "@/types/database";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export function InvoicesManager({
  initialInvoices,
  orders,
  currencySymbol,
}: {
  initialInvoices: Invoice[];
  orders: OrderWithDetails[];
  currencySymbol: string;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id ?? "");
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  const orderMap = new Map(orders.map((o) => [o.id, o]));

  const handleGenerate = async () => {
    if (!selectedOrderId) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: selectedOrderId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setInvoices((prev) => {
        if (prev.some((i) => i.id === json.invoice.id)) return prev;
        return [json.invoice, ...prev];
      });
      toast({ title: "Invoice ready", type: "success" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const downloadPdf = (inv: Invoice) => {
    const order = orderMap.get(inv.order_id);
    const doc = new jsPDF();
    const cur = currencySymbol === "₹" ? "INR " : `${currencySymbol} `;

    let y = 18;
    doc.setFontSize(16);
    doc.text(inv.restaurant_name_snapshot, 14, y);
    y += 6;

    doc.setFontSize(9);
    if (inv.restaurant_address_snapshot) {
      doc.text(inv.restaurant_address_snapshot, 14, y);
      y += 5;
    }
    if (inv.gstin_snapshot) {
      doc.text(`GSTIN: ${inv.gstin_snapshot}`, 14, y);
      y += 5;
    }

    y += 4;
    doc.setFontSize(12);
    doc.text(`TAX INVOICE #${inv.invoice_number}`, 14, y);
    y += 6;

    doc.setFontSize(9);
    doc.text(`Issued: ${formatDateTime(inv.issued_at)}`, 14, y);
    if (order) {
      doc.text(`Order #: ${order.order_number}`, 120, y);
    }
    y += 5;
    doc.text(
      `Customer: ${inv.customer_name_snapshot} (${inv.customer_phone_snapshot || ""})`,
      14,
      y
    );
    if (order) {
      doc.text(
        `Payment: ${order.payment_method.replace(/_/g, " ")} (${order.payment_status})`,
        120,
        y
      );
    }
    y += 8;

    doc.line(14, y, 196, y);
    y += 6;
    doc.setFontSize(10);
    doc.text("Item", 14, y);
    doc.text("Qty", 130, y);
    doc.text("Amount", 170, y);
    y += 3;
    doc.line(14, y, 196, y);
    y += 6;

    doc.setFontSize(9);
    if (order?.order_items) {
      for (const item of order.order_items) {
        const label = `${item.product_name_snapshot}${
          item.variant_name_snapshot ? ` (${item.variant_name_snapshot})` : ""
        }`;
        doc.text(label.slice(0, 55), 14, y);
        doc.text(String(item.quantity), 132, y);
        doc.text(`${cur}${Number(item.line_total).toFixed(2)}`, 170, y);
        y += 5;

        if (item.order_item_modifiers && item.order_item_modifiers.length > 0) {
          const mods = item.order_item_modifiers
            .map((m) => m.option_name_snapshot)
            .join(", ");
          doc.setFontSize(8);
          doc.text(`  + ${mods}`.slice(0, 65), 14, y);
          doc.setFontSize(9);
          y += 4;
        }
      }
    }

    y += 4;
    doc.line(14, y, 196, y);
    y += 6;

    const addTotalRow = (label: string, val: number, bold = false) => {
      doc.setFontSize(bold ? 11 : 9);
      doc.text(label, 125, y);
      doc.text(`${cur}${Number(val).toFixed(2)}`, 170, y);
      y += 6;
    };

    addTotalRow("Subtotal:", Number(inv.subtotal));
    if (Number(inv.tax_amount) > 0) {
      addTotalRow(`Tax (${inv.tax_rate}%):`, Number(inv.tax_amount));
    }
    if (Number(inv.service_charge_amount) > 0) {
      addTotalRow("Service Charge:", Number(inv.service_charge_amount));
    }
    if (Number(inv.delivery_charge_amount) > 0) {
      addTotalRow("Delivery Charge:", Number(inv.delivery_charge_amount));
    }
    if (Number(inv.discount_amount) > 0) {
      addTotalRow("Discount:", -Number(inv.discount_amount));
    }
    addTotalRow("Grand Total:", Number(inv.grand_total), true);

    doc.save(`${inv.invoice_number}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Invoices &amp; Billing
          </h1>
          <p className="text-sm text-stone-500">
            Generate GST-ready invoices and download PDFs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm max-w-xs"
          >
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                #{o.order_number} — {o.customer_name} (
                {formatCurrency(o.grand_total, currencySymbol)})
              </option>
            ))}
          </select>
          <Button
            onClick={handleGenerate}
            disabled={generating || !selectedOrderId}
          >
            <Plus className="h-4 w-4" />
            {generating ? "Generating..." : "Generate Invoice"}
          </Button>
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <FileText className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">
            No invoices generated yet
          </h3>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500 uppercase">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Tax</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Issued</th>
                  <th className="py-3 px-4 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {invoices.map((inv) => {
                  const order = orderMap.get(inv.order_id);
                  return (
                    <tr key={inv.id} className="hover:bg-stone-50">
                      <td className="py-3 px-4 font-semibold text-stone-900">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3 px-4 text-stone-700">
                        {inv.customer_name_snapshot}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {formatCurrency(inv.tax_amount, currencySymbol)}
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900">
                        {formatCurrency(inv.grand_total, currencySymbol)}
                      </td>
                      <td className="py-3 px-4">
                        {order ? (
                          <PaymentStatusBadge status={order.payment_status} />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-stone-500">
                        {formatDateTime(inv.issued_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadPdf(inv)}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PDF
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
