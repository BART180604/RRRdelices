"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CircleDollarSign,
  ClipboardList,
  Loader2,
  LogOut,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Tags,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { CatalogAdminPanel } from "@/components/staff/CatalogAdminPanel";
import { DiscoveryReveal } from "@/components/ProInteractions";
import { formatXof } from "@/data/menu";
import {
  fetchStaffApi,
  loginStaff,
  logoutStaff,
  StaffApiError,
  useStaffProfile,
} from "@/lib/staff-session";

type OrderStatus =
  "PENDING" | "CONFIRMED" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";

interface StaffOrder {
  id: string;
  referenceCode: string;
  orderStatus: OrderStatus;
  paymentStatus: string;
  fulfillmentMode: "PICKUP" | "DELIVERY";
  totalXof: string;
  placedAt: string;
  customer: {
    name: string;
    phone: string;
    email: string | null;
  };
  notes: string | null;
  pickupInstructions: string | null;
  items: Array<{
    productNameSnapshot: string;
    productImageUrl: string | null;
    quantity: number;
    lineTotalXof: string;
    notes: string | null;
    options: Array<{
      optionGroupNameSnapshot: string;
      optionNameSnapshot: string;
      priceDeltaXof: string;
    }>;
  }>;
  delivery: {
    id: string;
    status: string | null;
    addressLine: string;
    zone: string | null;
    instructions: string | null;
  } | null;
}

interface StaffDelivery {
  id: string;
  orderId: string;
  status: string;
  addressLine: string;
  zone: string | null;
  instructions: string | null;
  assignedToStaffUserId: string | null;
}

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roles: string[];
}

interface StaffPayment {
  id: string;
  orderId: string;
  kind: string;
  amountXof: string;
  originPaymentId: string | null;
  method: string;
  evidence: string | null;
  reason: string | null;
  notes: string | null;
  createdAt: string;
}

interface OrderPayments {
  payments: StaffPayment[];
  netCollectedXof: string;
  confirmedXof: string;
  refundedXof: string;
  paymentStatus: string;
}

type OperationsTab = "orders" | "deliveries" | "catalog";
type PaymentMethod = "CASH" | "MOBILE_MONEY_MANUAL" | "OTHER_MANUAL";

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY"],
  READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

const DELIVERY_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_TRANSIT", "FAILED", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "FAILED"],
  DELIVERED: [],
  FAILED: [],
  CANCELLED: [],
};

const ORDER_LABELS: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  PREPARING: "En préparation",
  READY: "Prête",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

const DELIVERY_LABELS: Record<string, string> = {
  PENDING: "À assigner",
  ASSIGNED: "Assignée",
  IN_TRANSIT: "En route",
  DELIVERED: "Livrée",
  FAILED: "Incident",
  CANCELLED: "Annulée",
};

function statusStyle(status: string): string {
  if (status === "COMPLETED" || status === "DELIVERED" || status === "PAID") {
    return "border-emerald-200/20 bg-emerald-200/10 text-emerald-100";
  }
  if (status === "CANCELLED" || status === "FAILED") {
    return "border-red-200/20 bg-red-200/10 text-red-100";
  }
  return "border-[#FFE0B8]/20 bg-[#FFE0B8]/10 text-[#FFE0B8]";
}

function readableStatus(status: string): string {
  return (
    ORDER_LABELS[status] ??
    DELIVERY_LABELS[status] ??
    status.replaceAll("_", " ")
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof StaffApiError && error.status === 403) {
    return "Votre compte ne dispose pas de la permission nécessaire.";
  }
  return error instanceof Error ? error.message : "La demande n’a pas abouti.";
}

function paymentMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    CASH: "Espèces · saisie manuelle",
    MOBILE_MONEY_MANUAL: "Mobile money · vérification manuelle",
    OTHER_MANUAL: "Autre · saisie manuelle",
  };
  return labels[method] ?? "Méthode non disponible";
}

export default function StaffOperationsPage() {
  const queryClient = useQueryClient();
  const profileQuery = useStaffProfile();
  const profile = profileQuery.data;
  const canReadOrders = profile?.permissions.includes("orders:read") ?? false;
  const canUpdateOrders =
    profile?.permissions.includes("orders:status:update") ?? false;
  const canCancelOrders =
    profile?.permissions.includes("orders:cancel") ?? false;
  const canReadPayments =
    profile?.permissions.includes("payments:read") ?? false;
  const canCreatePayments =
    profile?.permissions.includes("payments:create") ?? false;
  const canRefund = profile?.permissions.includes("payments:refund") ?? false;
  const canReadDeliveries =
    profile?.permissions.includes("deliveries:read") ?? false;
  const canUpdateDeliveries =
    profile?.permissions.includes("deliveries:update") ?? false;
  const canWriteCatalog =
    profile?.permissions.includes("catalog:write") ?? false;
  const canUpdateCatalogAvailability =
    profile?.permissions.includes("catalog:availability:write") ?? false;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState<OperationsTab>("orders");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderReason, setOrderReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [deliveryAssigneeById, setDeliveryAssigneeById] = useState<
    Record<string, string>
  >({});
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("OTHER_MANUAL");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [evidenceByAttempt, setEvidenceByAttempt] = useState<
    Record<string, string>
  >({});
  const [refundAmountByPayment, setRefundAmountByPayment] = useState<
    Record<string, string>
  >({});
  const [refundReasonByPayment, setRefundReasonByPayment] = useState<
    Record<string, string>
  >({});
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(
    null,
  );

  const ordersQuery = useQuery({
    queryKey: ["staff", "orders"],
    queryFn: () =>
      fetchStaffApi<StaffOrder[]>("/admin/orders", { method: "GET" }),
    enabled: canReadOrders,
  });
  const deliveriesQuery = useQuery({
    queryKey: ["staff", "deliveries"],
    queryFn: () =>
      fetchStaffApi<StaffDelivery[]>("/admin/deliveries", { method: "GET" }),
    enabled: canReadDeliveries,
  });
  const staffUsersQuery = useQuery({
    queryKey: ["staff", "users"],
    queryFn: () =>
      fetchStaffApi<StaffUser[]>("/staff/users", { method: "GET" }),
    enabled:
      canReadDeliveries &&
      canUpdateDeliveries &&
      (profile?.permissions.includes("staff:read") ?? false),
  });
  const selectedOrder =
    ordersQuery.data?.find((order) => order.id === selectedOrderId) ?? null;
  const paymentsQuery = useQuery({
    queryKey: ["staff", "payments", selectedOrderId],
    queryFn: () =>
      fetchStaffApi<OrderPayments>(
        `/admin/orders/${encodeURIComponent(selectedOrderId ?? "")}/payments`,
        { method: "GET" },
      ),
    enabled: Boolean(selectedOrderId && canReadPayments),
  });
  const deliveries = useMemo(
    () => deliveriesQuery.data ?? [],
    [deliveriesQuery.data],
  );
  const orders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);
  const availableTabs = useMemo<OperationsTab[]>(
    () => [
      ...(canReadOrders ? ["orders" as const] : []),
      ...(canReadDeliveries ? ["deliveries" as const] : []),
      ...(canWriteCatalog ? ["catalog" as const] : []),
    ],
    [canReadOrders, canReadDeliveries, canWriteCatalog],
  );

  useEffect(() => {
    if (!availableTabs.includes(activeTab) && availableTabs[0]) {
      setActiveTab(availableTabs[0]);
    }
  }, [activeTab, availableTabs]);

  function idempotencyKey(signature: string): string {
    if (idempotencyRef.current?.signature !== signature) {
      idempotencyRef.current = { signature, key: crypto.randomUUID() };
    }
    return idempotencyRef.current.key;
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const staff = await loginStaff(email.trim(), password);
      queryClient.setQueryData(["staff", "profile"], staff);
      setPassword("");
      setSelectedOrderId(null);
      await queryClient.invalidateQueries({ queryKey: ["staff"] });
    } catch (error) {
      setLoginError(getErrorMessage(error));
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setActionError(null);
    try {
      await logoutStaff();
      queryClient.setQueryData(["staff", "profile"], null);
      await queryClient.removeQueries({ queryKey: ["staff", "orders"] });
      await queryClient.removeQueries({ queryKey: ["staff", "deliveries"] });
      await queryClient.removeQueries({ queryKey: ["staff", "payments"] });
      await queryClient.removeQueries({ queryKey: ["staff", "catalog"] });
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setLoggingOut(false);
    }
  }

  async function changeOrderStatus(order: StaffOrder, nextStatus: OrderStatus) {
    setPendingAction(`${order.id}:${nextStatus}`);
    setActionError(null);
    try {
      const isCancel = nextStatus === "CANCELLED";
      await fetchStaffApi(
        `/admin/orders/${encodeURIComponent(order.id)}/${isCancel ? "cancel" : "status"}`,
        {
          method: "POST",
          body: JSON.stringify(
            isCancel
              ? { reason: orderReason.trim() }
              : {
                  toStatus: nextStatus,
                  reason: orderReason.trim() || undefined,
                },
          ),
        },
      );
      setOrderReason("");
      await ordersQuery.refetch();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function changeDeliveryStatus(delivery: StaffDelivery, status: string) {
    setPendingAction(`${delivery.id}:${status}`);
    setActionError(null);
    try {
      await fetchStaffApi(
        `/admin/deliveries/${encodeURIComponent(delivery.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      await deliveriesQuery.refetch();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function assignDelivery(delivery: StaffDelivery) {
    const assignedToStaffUserId = deliveryAssigneeById[delivery.id] ?? "";
    setPendingAction(`${delivery.id}:assign`);
    setActionError(null);
    try {
      await fetchStaffApi(
        `/admin/deliveries/${encodeURIComponent(delivery.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            assignedToStaffUserId: assignedToStaffUserId || null,
          }),
        },
      );
      await deliveriesQuery.refetch();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function submitPaymentAttempt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrder) return;
    const body = {
      kind: "ATTEMPT",
      amountXof: paymentAmount,
      method: paymentMethod,
      ...(paymentNotes.trim() ? { notes: paymentNotes.trim() } : {}),
    };
    const signature = `attempt:${selectedOrder.id}:${JSON.stringify(body)}`;
    setPendingAction("payment-attempt");
    setActionError(null);
    try {
      await fetchStaffApi(
        `/admin/orders/${encodeURIComponent(selectedOrder.id)}/payments`,
        { method: "POST", body: JSON.stringify(body) },
        { "Idempotency-Key": idempotencyKey(signature) },
      );
      idempotencyRef.current = null;
      setPaymentAmount("");
      setPaymentNotes("");
      await Promise.all([paymentsQuery.refetch(), ordersQuery.refetch()]);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function confirmPaymentAttempt(attempt: StaffPayment) {
    const evidence = evidenceByAttempt[attempt.id]?.trim() ?? "";
    const body = {
      kind: "CONFIRMED",
      originPaymentId: attempt.id,
      amountXof: attempt.amountXof,
      method: attempt.method,
      isManualConfirmation: true,
      evidence,
    };
    const signature = `confirm:${attempt.id}:${JSON.stringify(body)}`;
    setPendingAction(`confirm:${attempt.id}`);
    setActionError(null);
    try {
      await fetchStaffApi(
        `/admin/orders/${encodeURIComponent(attempt.orderId)}/payments`,
        { method: "POST", body: JSON.stringify(body) },
        { "Idempotency-Key": idempotencyKey(signature) },
      );
      idempotencyRef.current = null;
      setEvidenceByAttempt((current) => ({ ...current, [attempt.id]: "" }));
      await Promise.all([paymentsQuery.refetch(), ordersQuery.refetch()]);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function refundPayment(payment: StaffPayment) {
    const amountXof = refundAmountByPayment[payment.id] ?? "";
    const reason = refundReasonByPayment[payment.id]?.trim() ?? "";
    const body = { amountXof, reason };
    const signature = `refund:${payment.id}:${JSON.stringify(body)}`;
    setPendingAction(`refund:${payment.id}`);
    setActionError(null);
    try {
      await fetchStaffApi(
        `/admin/payments/${encodeURIComponent(payment.id)}/refund`,
        { method: "POST", body: JSON.stringify(body) },
        { "Idempotency-Key": idempotencyKey(signature) },
      );
      idempotencyRef.current = null;
      setRefundAmountByPayment((current) => ({ ...current, [payment.id]: "" }));
      setRefundReasonByPayment((current) => ({ ...current, [payment.id]: "" }));
      await Promise.all([paymentsQuery.refetch(), ordersQuery.refetch()]);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  if (profileQuery.isPending) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[#120A0C] p-6 text-white"
        role="status"
      >
        <Loader2 className="h-7 w-7 animate-spin text-[#FFE0B8]" />
        <span className="ml-3 text-sm text-white/65">
          Vérification de la session staff…
        </span>
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#120A0C] p-6 text-center text-white">
        <h1 className="font-serif text-3xl">Espace opérations indisponible</h1>
        <p className="mt-3 text-sm text-white/60">
          Le serveur n’a pas pu vérifier votre session.
        </p>
        <button
          type="button"
          onClick={() => void profileQuery.refetch()}
          className="mt-5 rounded-full border border-white/20 px-5 py-2.5 text-xs font-bold hover:bg-white/10"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div
        className="min-h-screen px-5 py-10 text-white"
        style={{
          background:
            "radial-gradient(circle at 50% 12%, #43202C 0%, #1C1014 54%, #120A0C 100%)",
        }}
      >
        <header className="mx-auto flex max-w-5xl items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10"
            aria-label="Retour au site"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
              Accès personnel
            </p>
            <h1 className="font-serif text-lg font-semibold">
              Espace opérations
            </h1>
          </div>
        </header>
        <main className="mx-auto flex max-w-5xl justify-center pt-14">
          <DiscoveryReveal className="w-full max-w-md">
            <form
              onSubmit={handleLogin}
              className="rounded-[2rem] border border-white/15 bg-white/[0.06] p-7 shadow-2xl backdrop-blur-2xl sm:p-9"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE0B8]/10 text-[#FFE0B8]">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-5 font-serif text-3xl font-semibold">
                Connexion staff
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Connectez-vous avec votre compte du restaurant. Chaque action
                reste protégée et vérifiée par le serveur.
              </p>
              <label className="mt-6 block space-y-1.5">
                <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">
                  E-mail professionnel
                </span>
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  autoComplete="username"
                  className="w-full rounded-xl border border-white/12 bg-black/15 px-3.5 py-3 text-sm outline-none focus:border-[#FFE0B8]/50"
                />
              </label>
              <label className="mt-4 block space-y-1.5">
                <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">
                  Mot de passe
                </span>
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-white/12 bg-black/15 px-3.5 py-3 text-sm outline-none focus:border-[#FFE0B8]/50"
                />
              </label>
              {loginError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200/20 bg-red-950/25 p-3 text-xs text-red-100"
                >
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#FFE0B8] px-5 py-3.5 text-xs font-extrabold text-[#2E140B] transition hover:brightness-105 disabled:opacity-55"
              >
                {loggingIn && <Loader2 className="h-4 w-4 animate-spin" />}
                {loggingIn ? "Connexion…" : "Ouvrir les opérations"}
              </button>
            </form>
          </DiscoveryReveal>
        </main>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen pb-12 text-white"
      style={{
        background:
          "radial-gradient(circle at 50% 0%, #48252D 0%, #1C1014 48%, #120A0C 100%)",
      }}
    >
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/30 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 md:px-10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFE0B8] text-[#2E140B]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
                Triple R · opérations
              </p>
              <h1 className="font-serif text-lg font-semibold">
                {profile.fullName}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white/75 transition hover:bg-white/[0.06] disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 pt-7 md:px-10">
        {availableTabs.length === 0 ? (
          <section className="rounded-[2rem] border border-amber-200/15 bg-amber-950/20 p-7">
            <h2 className="font-serif text-2xl">
              Aucune permission opérationnelle
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Votre compte est connecté, mais aucun droit opérationnel ne lui
              est attribué.
            </p>
          </section>
        ) : (
          <>
            <DiscoveryReveal>
              <section className="flex flex-col justify-between gap-5 rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-xl backdrop-blur-xl sm:flex-row sm:items-end">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
                    Console sécurisée
                  </p>
                  <h2 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
                    Le service, en un regard.
                  </h2>
                  <p className="mt-2 text-sm text-white/55">
                    Accès limité aux opérations autorisées pour votre compte.
                  </p>
                </div>
                <nav aria-label="Sections opérations" className="flex flex-wrap gap-2">
                  {availableTabs.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      aria-pressed={activeTab === tab}
                      className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold transition ${activeTab === tab ? "border-[#FFE0B8]/45 bg-[#FFE0B8]/10 text-[#FFE0B8]" : "border-white/10 text-white/60 hover:bg-white/5"}`}
                    >
                      {tab === "orders" ? (
                        <ClipboardList className="h-3.5 w-3.5" />
                      ) : tab === "deliveries" ? (
                        <Truck className="h-3.5 w-3.5" />
                      ) : (
                        <Tags className="h-3.5 w-3.5" />
                      )}
                      {tab === "orders"
                        ? "Commandes"
                        : tab === "deliveries"
                          ? "Livraisons"
                          : "Catalogue"}
                    </button>
                  ))}
                </nav>
              </section>
            </DiscoveryReveal>

            {actionError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200/20 bg-red-950/25 p-3 text-xs text-red-100"
              >
                {actionError}
              </p>
            )}

            {activeTab === "catalog" && canWriteCatalog && (
              <CatalogAdminPanel
                canUpdateAvailability={canUpdateCatalogAvailability}
              />
            )}

            {activeTab === "orders" && canReadOrders && (
              <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                      Commandes · {orders.length}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void ordersQuery.refetch()}
                      aria-label="Actualiser les commandes"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/55 hover:bg-white/5"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${ordersQuery.isFetching ? "animate-spin" : ""}`}
                      />
                    </button>
                  </div>
                  {ordersQuery.isPending ? (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-7 text-sm text-white/55">
                      Chargement des commandes…
                    </div>
                  ) : ordersQuery.isError ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-red-200/20 bg-red-950/25 p-5 text-sm"
                    >
                      {getErrorMessage(ordersQuery.error)}
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-7 text-sm text-white/55">
                      Aucune commande enregistrée.
                    </div>
                  ) : (
                    orders.map((order) => (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`w-full rounded-2xl border p-4 text-left transition ${selectedOrderId === order.id ? "border-[#FFE0B8]/35 bg-[#FFE0B8]/[0.07]" : "border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span>
                            <span className="block text-xs font-extrabold">
                              {order.referenceCode}
                            </span>
                            <span className="mt-1 block text-[10px] text-white/45">
                              {new Date(order.placedAt).toLocaleString("fr-FR")}
                            </span>
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[9px] font-bold ${statusStyle(order.orderStatus)}`}
                          >
                            {readableStatus(order.orderStatus)}
                          </span>
                        </div>
                        <div className="mt-4 flex items-end justify-between">
                          <span className="text-[10px] text-white/55">
                            {order.items.length} ligne(s) ·{" "}
                            {order.fulfillmentMode === "DELIVERY"
                              ? "Livraison"
                              : "À emporter"}
                          </span>
                          <span className="text-sm font-extrabold text-[#FFE0B8]">
                            {formatXof(BigInt(order.totalXof))}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div>
                  {selectedOrder ? (
                    <DiscoveryReveal key={selectedOrder.id}>
                      <section className="space-y-5 rounded-[2rem] border border-white/12 bg-black/20 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-bold tracking-[0.15em] text-[#FFE0B8] uppercase">
                              Détail de commande
                            </p>
                            <h3 className="mt-1 break-all font-serif text-2xl font-semibold">
                              {selectedOrder.referenceCode}
                            </h3>
                          </div>
                          <span
                            className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${statusStyle(selectedOrder.paymentStatus)}`}
                          >
                            Paiement ·{" "}
                            {readableStatus(selectedOrder.paymentStatus)}
                          </span>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                            <p className="text-[10px] font-bold tracking-[0.14em] text-[#FFE0B8] uppercase">
                              Client
                            </p>
                            <p className="mt-2 text-sm font-semibold text-white">
                              {selectedOrder.customer.name}
                            </p>
                            <a
                              href={`tel:${selectedOrder.customer.phone}`}
                              className="mt-1 block text-xs text-white/70 underline decoration-white/25 underline-offset-2"
                            >
                              {selectedOrder.customer.phone}
                            </a>
                            {selectedOrder.customer.email && (
                              <a
                                href={`mailto:${selectedOrder.customer.email}`}
                                className="mt-1 block break-all text-xs text-white/55 underline decoration-white/20 underline-offset-2"
                              >
                                {selectedOrder.customer.email}
                              </a>
                            )}
                          </section>
                          <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                            <p className="text-[10px] font-bold tracking-[0.14em] text-[#FFE0B8] uppercase">
                              {selectedOrder.fulfillmentMode === "DELIVERY"
                                ? "Livraison"
                                : "Retrait"}
                            </p>
                            {selectedOrder.delivery ? (
                              <>
                                <p className="mt-2 text-sm font-semibold text-white">
                                  {selectedOrder.delivery.addressLine}
                                </p>
                                {selectedOrder.delivery.zone && (
                                  <p className="mt-1 text-xs text-white/65">
                                    Zone · {selectedOrder.delivery.zone}
                                  </p>
                                )}
                                {selectedOrder.delivery.instructions && (
                                  <p className="mt-2 text-xs leading-relaxed text-white/70">
                                    {selectedOrder.delivery.instructions}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="mt-2 text-sm text-white/70">
                                Retrait au restaurant
                              </p>
                            )}
                            {selectedOrder.pickupInstructions && (
                              <p className="mt-2 text-xs leading-relaxed text-white/70">
                                {selectedOrder.pickupInstructions}
                              </p>
                            )}
                          </section>
                        </div>
                        {(selectedOrder.notes || selectedOrder.items.some((item) => item.notes)) && (
                          <section className="rounded-2xl border border-[#FFE0B8]/15 bg-[#FFE0B8]/[0.04] p-4">
                            <p className="text-[10px] font-bold tracking-[0.14em] text-[#FFE0B8] uppercase">
                              Notes de préparation
                            </p>
                            {selectedOrder.notes && (
                              <p className="mt-2 text-xs leading-relaxed text-white/75">
                                {selectedOrder.notes}
                              </p>
                            )}
                            {selectedOrder.items.map((item, index) => item.notes && (
                              <p key={`${selectedOrder.id}:note:${index}`} className="mt-2 text-xs leading-relaxed text-white/75">
                                <span className="font-semibold">{item.productNameSnapshot} · </span>
                                {item.notes}
                              </p>
                            ))}
                          </section>
                        )}
                        <ul className="space-y-2 border-y border-white/10 py-4">
                          {selectedOrder.items.map((item, index) => (
                            <li
                              key={`${selectedOrder.id}:${index}`}
                              className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-3"
                            >
                              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#4B2D27] to-[#211519]">
                                {item.productImageUrl ? (
                                  <Image
                                    src={item.productImageUrl}
                                    alt={item.productNameSnapshot}
                                    fill
                                    sizes="80px"
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-[#FFE0B8]/65">
                                    <PackageCheck className="h-7 w-7" aria-hidden="true" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <p className="text-sm font-semibold text-white">
                                    {item.quantity} × {item.productNameSnapshot}
                                  </p>
                                  <span className="shrink-0 text-xs font-semibold text-[#FFE0B8]">
                                    {formatXof(BigInt(item.lineTotalXof))}
                                  </span>
                                </div>
                                {item.options.length > 0 && (
                                  <ul className="mt-2 flex flex-wrap gap-1.5">
                                    {item.options.map((option, optionIndex) => (
                                      <li
                                        key={`${selectedOrder.id}:${index}:option:${optionIndex}`}
                                        className="rounded-full border border-white/10 bg-black/15 px-2.5 py-1 text-[10px] text-white/70"
                                      >
                                        <span className="text-white/45">
                                          {option.optionGroupNameSnapshot} ·{" "}
                                        </span>
                                        {option.optionNameSnapshot}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </li>
                          ))}
                          <li className="flex justify-between pt-2 text-sm font-bold">
                            <span>Total</span>
                            <span className="text-[#FFE0B8]">
                              {formatXof(BigInt(selectedOrder.totalXof))}
                            </span>
                          </li>
                        </ul>

                        {(canUpdateOrders || canCancelOrders) &&
                          ORDER_TRANSITIONS[selectedOrder.orderStatus].length >
                            0 && (
                            <div className="space-y-3">
                              <label className="block space-y-1.5">
                                <span className="text-[10px] font-bold tracking-wider text-white/55 uppercase">
                                  Motif · facultatif, obligatoire pour annuler
                                </span>
                                <input
                                  value={orderReason}
                                  onChange={(event) =>
                                    setOrderReason(event.target.value)
                                  }
                                  maxLength={500}
                                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/45"
                                />
                              </label>
                              <div className="flex flex-wrap gap-2">
                                {ORDER_TRANSITIONS[selectedOrder.orderStatus]
                                  .filter(
                                    (status) =>
                                      status !== "CANCELLED" || canCancelOrders,
                                  )
                                  .filter(
                                    (status) =>
                                      status === "CANCELLED" || canUpdateOrders,
                                  )
                                  .map((status) => (
                                    <button
                                      key={status}
                                      type="button"
                                      disabled={
                                        Boolean(pendingAction) ||
                                        (status === "CANCELLED" &&
                                          orderReason.trim().length < 2)
                                      }
                                      onClick={() =>
                                        void changeOrderStatus(
                                          selectedOrder,
                                          status,
                                        )
                                      }
                                      className={`rounded-full border px-4 py-2 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${status === "CANCELLED" ? "border-red-200/25 text-red-100 hover:bg-red-200/10" : "border-white/15 text-white/80 hover:bg-white/10"}`}
                                    >
                                      {pendingAction ===
                                      `${selectedOrder.id}:${status}` ? (
                                        <Loader2 className="inline h-3 w-3 animate-spin" />
                                      ) : (
                                        `Passer · ${readableStatus(status)}`
                                      )}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          )}

                        {canReadPayments && (
                          <div className="space-y-4 border-t border-white/10 pt-5">
                            <div className="flex items-center gap-2">
                              <CircleDollarSign className="h-4 w-4 text-[#FFE0B8]" />
                              <h4 className="text-xs font-bold tracking-[0.14em] uppercase">
                                Journal des paiements
                              </h4>
                            </div>
                            {paymentsQuery.isPending ? (
                              <p className="text-xs text-white/50">
                                Chargement du journal…
                              </p>
                            ) : paymentsQuery.isError ? (
                              <p role="alert" className="text-xs text-red-100">
                                {getErrorMessage(paymentsQuery.error)}
                              </p>
                            ) : (
                              <>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="rounded-xl bg-white/[0.04] p-3">
                                    <span className="block text-[9px] text-white/45">
                                      Confirmé
                                    </span>
                                    <span className="mt-1 block text-xs font-bold">
                                      {formatXof(
                                        BigInt(paymentsQuery.data.confirmedXof),
                                      )}
                                    </span>
                                  </div>
                                  <div className="rounded-xl bg-white/[0.04] p-3">
                                    <span className="block text-[9px] text-white/45">
                                      Remboursé
                                    </span>
                                    <span className="mt-1 block text-xs font-bold">
                                      {formatXof(
                                        BigInt(paymentsQuery.data.refundedXof),
                                      )}
                                    </span>
                                  </div>
                                  <div className="rounded-xl bg-white/[0.04] p-3">
                                    <span className="block text-[9px] text-white/45">
                                      Net
                                    </span>
                                    <span className="mt-1 block text-xs font-bold">
                                      {formatXof(
                                        BigInt(
                                          paymentsQuery.data.netCollectedXof,
                                        ),
                                      )}
                                    </span>
                                  </div>
                                </div>
                                <ul className="space-y-2">
                                  {paymentsQuery.data.payments.map(
                                    (payment) => {
                                      const terminalExists =
                                        paymentsQuery.data.payments.some(
                                          (entry) =>
                                            entry.originPaymentId ===
                                            payment.id,
                                        );
                                      return (
                                        <li
                                          key={payment.id}
                                          className="rounded-xl border border-white/8 bg-white/[0.035] p-3"
                                        >
                                          <div className="flex flex-wrap justify-between gap-2 text-xs">
                                            <span className="font-bold">
                                              {payment.kind} ·{" "}
                                              {paymentMethodLabel(
                                                payment.method,
                                              )}
                                            </span>
                                            <span>
                                              {formatXof(
                                                BigInt(payment.amountXof),
                                              )}
                                            </span>
                                          </div>
                                          {payment.evidence && (
                                            <p className="mt-2 text-[10px] text-white/55">
                                              Preuve : {payment.evidence}
                                            </p>
                                          )}
                                          {payment.reason && (
                                            <p className="mt-2 text-[10px] text-white/55">
                                              Motif : {payment.reason}
                                            </p>
                                          )}
                                          {canCreatePayments &&
                                            payment.kind === "ATTEMPT" &&
                                            !terminalExists && (
                                              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                                                <input
                                                  value={
                                                    evidenceByAttempt[
                                                      payment.id
                                                    ] ?? ""
                                                  }
                                                  onChange={(event) =>
                                                    setEvidenceByAttempt(
                                                      (current) => ({
                                                        ...current,
                                                        [payment.id]:
                                                          event.target.value,
                                                      }),
                                                    )
                                                  }
                                                  minLength={1}
                                                  maxLength={1000}
                                                  placeholder="Preuve vérifiée (obligatoire)"
                                                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] outline-none focus:border-[#FFE0B8]/40"
                                                />
                                                <button
                                                  type="button"
                                                  disabled={
                                                    Boolean(pendingAction) ||
                                                    !(
                                                      evidenceByAttempt[
                                                        payment.id
                                                      ] ?? ""
                                                    ).trim()
                                                  }
                                                  onClick={() =>
                                                    void confirmPaymentAttempt(
                                                      payment,
                                                    )
                                                  }
                                                  className="rounded-full bg-emerald-200/15 px-4 py-2 text-[10px] font-bold text-emerald-100 disabled:opacity-40"
                                                >
                                                  {pendingAction ===
                                                  `confirm:${payment.id}`
                                                    ? "Enregistrement…"
                                                    : "Confirmer manuellement"}
                                                </button>
                                              </div>
                                            )}
                                          {canRefund &&
                                            payment.kind === "CONFIRMED" && (
                                              <div className="mt-3 grid gap-2 sm:grid-cols-[0.7fr_1fr_auto]">
                                                <input
                                                  value={
                                                    refundAmountByPayment[
                                                      payment.id
                                                    ] ?? ""
                                                  }
                                                  onChange={(event) =>
                                                    setRefundAmountByPayment(
                                                      (current) => ({
                                                        ...current,
                                                        [payment.id]:
                                                          event.target.value,
                                                      }),
                                                    )
                                                  }
                                                  required
                                                  pattern="[1-9][0-9]*"
                                                  inputMode="numeric"
                                                  placeholder="Montant (francs CFA)"
                                                  className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] outline-none focus:border-[#FFE0B8]/40"
                                                />
                                                <input
                                                  value={
                                                    refundReasonByPayment[
                                                      payment.id
                                                    ] ?? ""
                                                  }
                                                  onChange={(event) =>
                                                    setRefundReasonByPayment(
                                                      (current) => ({
                                                        ...current,
                                                        [payment.id]:
                                                          event.target.value,
                                                      }),
                                                    )
                                                  }
                                                  required
                                                  minLength={2}
                                                  maxLength={500}
                                                  placeholder="Motif du remboursement"
                                                  className="rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] outline-none focus:border-[#FFE0B8]/40"
                                                />
                                                <button
                                                  type="button"
                                                  disabled={
                                                    Boolean(pendingAction) ||
                                                    !(
                                                      refundAmountByPayment[
                                                        payment.id
                                                      ] ?? ""
                                                    ).match(/^[1-9][0-9]*$/) ||
                                                    (
                                                      refundReasonByPayment[
                                                        payment.id
                                                      ] ?? ""
                                                    ).trim().length < 2
                                                  }
                                                  onClick={() =>
                                                    void refundPayment(payment)
                                                  }
                                                  className="rounded-full border border-amber-200/20 px-3 py-2 text-[10px] font-bold text-amber-100 disabled:opacity-40"
                                                >
                                                  {pendingAction ===
                                                  `refund:${payment.id}`
                                                    ? "Enregistrement…"
                                                    : "Rembourser"}
                                                </button>
                                              </div>
                                            )}
                                        </li>
                                      );
                                    },
                                  )}
                                </ul>
                                {canCreatePayments && (
                                  <form
                                    onSubmit={submitPaymentAttempt}
                                    className="space-y-3 rounded-2xl border border-white/10 bg-black/10 p-4"
                                  >
                                    <h5 className="text-[10px] font-bold tracking-[0.13em] text-white/65 uppercase">
                                      Enregistrer un nouvel encaissement
                                    </h5>
                                    <p className="text-[10px] leading-relaxed text-white/45">
                                      La création d’une tentative ne confirme
                                      pas un encaissement. Toute confirmation
                                      exige une preuve vérifiée.
                                    </p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <input
                                        value={paymentAmount}
                                        onChange={(event) =>
                                          setPaymentAmount(event.target.value)
                                        }
                                        required
                                        pattern="[1-9][0-9]*"
                                        inputMode="numeric"
                                        placeholder="Montant en francs CFA"
                                        className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                                      />
                                      <select
                                        value={paymentMethod}
                                        onChange={(event) =>
                                          setPaymentMethod(
                                            event.target.value as PaymentMethod,
                                          )
                                        }
                                        className="rounded-xl border border-white/10 bg-[#24171A] px-3 py-2.5 text-xs outline-none"
                                      >
                                        <option value="OTHER_MANUAL">
                                          Autre · saisie manuelle
                                        </option>
                                        <option value="CASH">
                                          Espèces · saisie manuelle
                                        </option>
                                        <option value="MOBILE_MONEY_MANUAL">
                                          Mobile money · vérification manuelle
                                        </option>
                                      </select>
                                    </div>
                                    <input
                                      value={paymentNotes}
                                      onChange={(event) =>
                                        setPaymentNotes(event.target.value)
                                      }
                                      maxLength={500}
                                      placeholder="Note interne · facultatif"
                                      className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                                    />
                                    <button
                                      type="submit"
                                      disabled={Boolean(pendingAction)}
                                      className="rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold hover:bg-white/5 disabled:opacity-40"
                                    >
                                      {pendingAction === "payment-attempt"
                                        ? "Enregistrement…"
                                        : "Enregistrer la tentative"}
                                    </button>
                                  </form>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </section>
                    </DiscoveryReveal>
                  ) : (
                    <section className="flex min-h-64 items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.035] p-8 text-center text-sm text-white/45">
                      Sélectionnez une commande pour consulter son détail et ses
                      opérations.
                    </section>
                  )}
                </div>
              </section>
            )}

            {activeTab === "deliveries" && canReadDeliveries && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                    Livraisons · {deliveries.length}
                  </h3>
                  <button
                    type="button"
                    onClick={() => void deliveriesQuery.refetch()}
                    aria-label="Actualiser les livraisons"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/55 hover:bg-white/5"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${deliveriesQuery.isFetching ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
                {deliveriesQuery.isPending ? (
                  <p className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-white/55">
                    Chargement des livraisons…
                  </p>
                ) : deliveriesQuery.isError ? (
                  <p
                    role="alert"
                    className="rounded-2xl border border-red-200/20 bg-red-950/25 p-5 text-sm"
                  >
                    {getErrorMessage(deliveriesQuery.error)}
                  </p>
                ) : deliveries.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-sm text-white/55">
                    Aucune livraison en cours.
                  </p>
                ) : (
                  deliveries.map((delivery) => {
                    const order = orders.find(
                      (entry) => entry.id === delivery.orderId,
                    );
                    return (
                      <article
                        key={delivery.id}
                        className="grid gap-5 rounded-[1.75rem] border border-white/10 bg-white/[0.045] p-5 shadow-xl backdrop-blur-xl md:grid-cols-[1fr_auto] md:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <PackageCheck className="h-4 w-4 text-[#FFE0B8]" />
                            <h4 className="text-sm font-bold">
                              {order?.referenceCode ?? "Commande"}
                            </h4>
                            <span
                              className={`rounded-full border px-2.5 py-1 text-[9px] font-bold ${statusStyle(delivery.status)}`}
                            >
                              {readableStatus(delivery.status)}
                            </span>
                          </div>
                          <p className="mt-3 text-sm text-white/80">
                            {delivery.addressLine}
                          </p>
                          <p className="mt-1 text-xs text-white/50">
                            {delivery.zone ?? "Zone non renseignée"}
                          </p>
                          {delivery.instructions && (
                            <p className="mt-2 text-xs text-white/60">
                              Instructions : {delivery.instructions}
                            </p>
                          )}
                          {delivery.assignedToStaffUserId && (
                            <p className="mt-2 text-[10px] text-white/50">
                              Assignée à :{" "}
                              {staffUsersQuery.data?.find(
                                (user) =>
                                  user.id === delivery.assignedToStaffUserId,
                              )?.fullName ?? "Membre de l’équipe"}
                            </p>
                          )}
                        </div>
                        {canUpdateDeliveries && (
                          <div className="flex flex-col gap-2">
                            {profile.permissions.includes("staff:read") &&
                              staffUsersQuery.data && (
                                <div className="flex flex-wrap gap-2">
                                  <select
                                    value={
                                      deliveryAssigneeById[delivery.id] ??
                                      delivery.assignedToStaffUserId ??
                                      ""
                                    }
                                    onChange={(event) =>
                                      setDeliveryAssigneeById((current) => ({
                                        ...current,
                                        [delivery.id]: event.target.value,
                                      }))
                                    }
                                    className="min-w-40 rounded-full border border-white/15 bg-[#24171A] px-3 py-2 text-[10px] outline-none"
                                  >
                                    <option value="">
                                      Aucune personne assignée
                                    </option>
                                    {staffUsersQuery.data
                                      .filter((user) => user.isActive)
                                      .map((user) => (
                                        <option key={user.id} value={user.id}>
                                          {user.fullName}
                                        </option>
                                      ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={
                                      Boolean(pendingAction) ||
                                      (deliveryAssigneeById[delivery.id] ??
                                        delivery.assignedToStaffUserId ??
                                        "") ===
                                        (delivery.assignedToStaffUserId ?? "")
                                    }
                                    onClick={() =>
                                      void assignDelivery(delivery)
                                    }
                                    className="rounded-full border border-white/15 px-3.5 py-2 text-[10px] font-bold text-white/75 transition hover:bg-white/10 disabled:opacity-40"
                                  >
                                    {pendingAction ===
                                    `${delivery.id}:assign` ? (
                                      <Loader2 className="inline h-3 w-3 animate-spin" />
                                    ) : (
                                      "Enregistrer l’assignation"
                                    )}
                                  </button>
                                </div>
                              )}
                            {staffUsersQuery.isError && (
                              <p className="text-[10px] text-red-100">
                                Impossible de charger l’équipe à assigner.
                              </p>
                            )}
                            <div className="flex flex-wrap gap-2">
                              {(
                                DELIVERY_TRANSITIONS[delivery.status] ?? []
                              ).map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  disabled={
                                    Boolean(pendingAction) ||
                                    (status === "ASSIGNED" &&
                                      !delivery.assignedToStaffUserId)
                                  }
                                  onClick={() =>
                                    void changeDeliveryStatus(delivery, status)
                                  }
                                  className="rounded-full border border-white/15 px-3.5 py-2 text-[10px] font-bold text-white/75 transition hover:bg-white/10 disabled:opacity-40"
                                >
                                  {pendingAction ===
                                  `${delivery.id}:${status}` ? (
                                    <Loader2 className="inline h-3 w-3 animate-spin" />
                                  ) : (
                                    readableStatus(status)
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {!canReadPayments && (
              <p className="rounded-xl border border-white/8 bg-white/[0.03] p-3 text-[10px] text-white/45">
                Les paiements apparaissent uniquement aux comptes disposant des
                permissions serveur correspondantes. Toute confirmation affichée
                exige une preuve manuelle.
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
