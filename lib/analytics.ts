/**
 * Métricas vía Google Tag Manager (ver docs/metricas.md).
 *
 * REGLA DE ORO: en el código solo va GTM. GA4 se configura dentro del
 * contenedor de GTM; nunca instalar gtag.js ni el ID G-XXXX acá, o cada
 * visita se cuenta doble.
 *
 * La app solo empuja eventos al dataLayer; GTM decide qué reenviar a GA4.
 * Nunca mandar datos personales (email, nombre) ni montos o descripciones de
 * las transacciones del usuario.
 */

import type { Plan } from "./plans";

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

type EventParams = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

function push(data: Record<string, unknown>) {
  if (!GTM_ID || typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push(data);
}

/** Envía un evento al dataLayer. No hace nada si GTM no está configurado. */
export function trackEvent(event: string, params: EventParams = {}) {
  push({ event, ...params });
}

/**
 * Igual que trackEvent pero espera a que GTM procese el evento antes de
 * resolver: usar justo antes de salir de la página (redirección a Mercado
 * Pago). Resuelve igual tras `timeoutMs` si GTM está bloqueado o no cargó.
 */
export function trackEventBeforeRedirect(
  event: string,
  params: EventParams = {},
  timeoutMs = 800,
): Promise<void> {
  if (!GTM_ID || typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    setTimeout(finish, timeoutMs);
    push({ event, ...params, eventCallback: finish, eventTimeout: timeoutMs });
  });
}

/** Asocia los eventos al ID interno del usuario (nunca el email). */
export function setAnalyticsUser(userId: string | null) {
  push({ event: "set_user", user_id: userId ?? undefined });
}

// ---------------------------------------------------------------------------
// Compra pendiente: se guarda al salir hacia Mercado Pago y se consume en
// /suscripcion/resultado cuando la suscripción queda activa. Así `purchase`
// lleva plan, monto e ID, y se manda una sola vez aunque se recargue.
// ---------------------------------------------------------------------------

const PENDING_PURCHASE_KEY = "finanzasp:pending-purchase";
const PENDING_PURCHASE_TTL_MS = 24 * 60 * 60 * 1000;

export interface PendingPurchase {
  transactionId: string;
  plan: Plan;
  billingCycle: "monthly" | "yearly";
  value: number;
  currency: "ARS";
  savedAt: number;
}

export function savePendingPurchase(p: Omit<PendingPurchase, "savedAt">) {
  try {
    localStorage.setItem(
      PENDING_PURCHASE_KEY,
      JSON.stringify({ ...p, savedAt: Date.now() }),
    );
  } catch {
    // Sin localStorage solo se pierde el evento `purchase` de esta compra.
  }
}

/** Devuelve la compra pendiente (si no venció) y la borra. */
export function consumePendingPurchase(): PendingPurchase | null {
  try {
    const raw = localStorage.getItem(PENDING_PURCHASE_KEY);
    if (!raw) return null;
    localStorage.removeItem(PENDING_PURCHASE_KEY);
    const p = JSON.parse(raw) as PendingPurchase;
    if (Date.now() - p.savedAt > PENDING_PURCHASE_TTL_MS) return null;
    return p;
  } catch {
    return null;
  }
}
