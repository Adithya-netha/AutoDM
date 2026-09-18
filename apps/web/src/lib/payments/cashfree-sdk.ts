// apps/web/src/lib/payments/cashfree-sdk.ts
// Official Cashfree.js v3 SDK loader and Drop-in Checkout integration for Next.js 15.

export type CashfreeCheckoutResult =
  | { status: "COMPLETED"; details?: unknown }
  | { status: "REDIRECTED" }
  | { status: "DISMISSED"; message: string }
  | { status: "ERROR"; error: string };

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: "_modal" | "_self" | "_top" | "_blank";
  }) => Promise<{
    error?: { message?: string; code?: string };
    redirect?: boolean;
    paymentDetails?: unknown;
  }>;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => CashfreeInstance;
  }
}

let cashfreeLoadPromise: Promise<((options: { mode: "sandbox" | "production" }) => CashfreeInstance) | null> | null = null;
const cashfreeInstances = new Map<"sandbox" | "production", CashfreeInstance>();

/**
 * Loads Cashfree.js v3 SDK dynamically from the official Cashfree CDN.
 * Ensures the SDK script is only injected once per page lifecycle.
 */
export function loadCashfreeSDK(): Promise<((options: { mode: "sandbox" | "production" }) => CashfreeInstance) | null> {
  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }

  // 1. If already loaded, return immediately
  if (window.Cashfree) {
    return Promise.resolve(window.Cashfree);
  }

  // 2. Dynamic loader with clean DOM management
  if (!cashfreeLoadPromise) {
    cashfreeLoadPromise = new Promise((resolve, reject) => {
      if (window.Cashfree) {
        resolve(window.Cashfree);
        return;
      }

      // If an existing failed script tag is in the DOM, remove it so we retry cleanly
      const existingScript = document.getElementById("cashfree-js-sdk");
      if (existingScript) {
        existingScript.remove();
      }

      const script = document.createElement("script");
      script.id = "cashfree-js-sdk";
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.async = true;
      // Do NOT set script.crossOrigin: CloudFront does not return Access-Control-Allow-Origin

      const timeoutId = setTimeout(() => {
        script.remove();
        cashfreeLoadPromise = null;
        reject(new Error("Cashfree SDK loading timed out. Please verify your internet connection."));
      }, 10000);

      script.onload = () => {
        clearTimeout(timeoutId);
        resolve(window.Cashfree || null);
      };

      script.onerror = (event) => {
        clearTimeout(timeoutId);
        script.remove(); // Clean up failed script tag so retries don't hang
        cashfreeLoadPromise = null;
        console.error("Cashfree SDK script loading error:", event);
        reject(new Error("Failed to load Cashfree checkout SDK. Please verify your internet connection."));
      };

      document.head.appendChild(script);
    });
  }

  return cashfreeLoadPromise;
}

/**
 * Retrieves or initializes the Cashfree instance once per mode.
 * Adheres to Cashfree Web SDK rule: Initialize ONCE, never re-instantiate inside click handlers.
 */
export async function getCashfreeInstance(
  mode: "sandbox" | "production" = "sandbox"
): Promise<CashfreeInstance | null> {
  if (cashfreeInstances.has(mode)) {
    return cashfreeInstances.get(mode)!;
  }

  const CashfreeConstructor = await loadCashfreeSDK();
  if (!CashfreeConstructor) {
    return null;
  }

  const instance = CashfreeConstructor({ mode });
  cashfreeInstances.set(mode, instance);
  return instance;
}

/**
 * Launches Cashfree Drop-in Modal checkout with proper 3-state promise handling:
 * 1. result.error -> User closed modal or SDK error (dismissed / not failed)
 * 2. result.redirect -> In-app browser or 3DS navigating away
 * 3. result.paymentDetails -> Submission completed, proceed to server-side verification
 */
export async function openCashfreeDropInCheckout(params: {
  paymentSessionId: string;
  mode?: "sandbox" | "production";
  redirectTarget?: "_modal" | "_self";
}): Promise<CashfreeCheckoutResult> {
  const mode = params.mode || "sandbox";
  const cashfree = await getCashfreeInstance(mode);

  if (!cashfree) {
    return {
      status: "ERROR",
      error: "Cashfree checkout is not available in browser.",
    };
  }

  try {
    if (process.env.NODE_ENV !== 'production') {
      console.info('[DropAutopilot.Cashfree] Launching Drop-in checkout', {
        mode,
        sessionId: params.paymentSessionId.slice(0, 15) + '...',
        redirectTarget: params.redirectTarget || '_modal',
      });
    }

    const result = await cashfree.checkout({
      paymentSessionId: params.paymentSessionId,
      redirectTarget: params.redirectTarget || '_modal',
    });

    if (process.env.NODE_ENV !== 'production') {
      console.info('[DropAutopilot.Cashfree] Checkout resolved', result);
    }

    if (result.error) {
      // User closed modal or canceled attempt (NOT a payment failure)
      return {
        status: "DISMISSED",
        message: result.error.message || "Payment was not completed.",
      };
    }

    if (result.redirect) {
      return { status: "REDIRECTED" };
    }

    if (result.paymentDetails) {
      return {
        status: "COMPLETED",
        details: result.paymentDetails,
      };
    }

    return { status: "DISMISSED", message: "Checkout window closed." };
  } catch (err: unknown) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[DropAutopilot.Cashfree] Checkout exception', err);
    }
    const msg = err instanceof Error ? err.message : "Payment checkout failed.";
    return { status: "ERROR", error: msg };
  }
}
