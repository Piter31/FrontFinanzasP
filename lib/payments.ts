import { api } from "./api";
import {
  savePendingPurchase,
  trackEvent,
  trackEventBeforeRedirect,
} from "./analytics";
import type { Plan } from "./plans";

export type BillingPeriod = "monthly" | "yearly";

export interface CheckoutResponse {
  initPoint: string;
  preapprovalId: string;
  amountUsd: number;
  amountArs: number;
  reused: boolean;
  /** Fecha del primer cobro si se difirió (volver a suscribirse con días pagos). */
  startsAt: string | null;
}

export interface MySubscription {
  plan: Plan;
  subscriptionStatus: string;
  currentPeriodEnd: string | null;
  /** Período facturado en Mercado Pago (null sin suscripción vinculada). */
  period: BillingPeriod | null;
  /** true si hay una suscripción autorizada: habilita cambio de plan y baja. */
  canManage: boolean;
  mercadoPago: {
    status: string | null;
    nextPaymentDate: string | null;
    paymentMethodId: string | null;
    amount: number | null;
  } | null;
}

/**
 * Crea la suscripción en Mercado Pago y redirige al checkout hosted de MP.
 * La activación la confirma el webhook; al volver, el usuario cae en
 * /suscripcion/resultado (back_url configurada en el backend).
 */
export async function startCheckout(
  plan: Plan,
  period: BillingPeriod,
  token: string,
): Promise<void> {
  const res = await api<CheckoutResponse>("/payments/checkout", {
    method: "POST",
    body: JSON.stringify({ plan, period }),
    token,
  });
  await trackCheckout(res.preapprovalId, plan, period, res.amountArs);
  window.location.href = res.initPoint;
}

/**
 * Métricas: `begin_checkout` antes de ir a MP y compra pendiente para que
 * /suscripcion/resultado mande `purchase` al confirmarse.
 */
async function trackCheckout(
  preapprovalId: string,
  plan: Plan,
  period: BillingPeriod,
  amountArs: number,
): Promise<void> {
  savePendingPurchase({
    transactionId: preapprovalId,
    plan,
    billingCycle: period,
    value: amountArs,
    currency: "ARS",
  });
  await trackEventBeforeRedirect("begin_checkout", {
    plan,
    billing_cycle: period,
    value: amountArs,
    currency: "ARS",
  });
}

/** Estado de la suscripción y del cobro en MP para la pantalla Mi suscripción. */
export function getMySubscription(token: string): Promise<MySubscription> {
  return api<MySubscription>("/payments/me", { token });
}

interface ChangePlanBase {
  plan: Plan;
  period: BillingPeriod;
  amountUsd: number;
  amountArs: number;
  previousAmountArs: number | null;
  /** Fecha del próximo cobro, desde la que rige el monto nuevo. */
  effectiveFrom: string | null;
}

/**
 * Mismo período: el cambio ya quedó aplicado. Cambio de período (mensual ↔
 * anual): hay que autorizar una suscripción nueva en Mercado Pago
 * (initPoint); el primer cobro es en effectiveFrom y, al autorizarla, se da
 * de baja la anterior.
 */
export type ChangePlanResponse =
  | (ChangePlanBase & { requiresCheckout: false })
  | (ChangePlanBase & {
      requiresCheckout: true;
      initPoint: string;
      preapprovalId: string;
      reused: boolean;
    });

/**
 * Cambia el plan de la suscripción vigente. Con el mismo período el acceso
 * al plan nuevo es inmediato y el monto nuevo se cobra desde el próximo
 * período; con otro período devuelve el checkout de MP a autorizar.
 */
export async function changePlan(
  plan: Plan,
  period: BillingPeriod,
  token: string,
): Promise<ChangePlanResponse> {
  const res = await api<ChangePlanResponse>("/payments/change-plan", {
    method: "POST",
    body: JSON.stringify({ plan, period }),
    token,
  });
  if (res.requiresCheckout) {
    // El que llama redirige a MP: el cambio se confirma como `purchase`.
    await trackCheckout(res.preapprovalId, plan, period, res.amountArs);
  } else {
    trackEvent("change_plan", { plan, billing_cycle: period });
  }
  return res;
}

/** Da de baja la suscripción: el acceso sigue hasta el fin del período pago. */
export async function cancelSubscription(
  token: string,
): Promise<{ subscriptionStatus: string; accessUntil: string | null }> {
  const res = await api<{
    subscriptionStatus: string;
    accessUntil: string | null;
  }>("/payments/cancel", { method: "POST", token });
  trackEvent("cancel_subscription");
  return res;
}
