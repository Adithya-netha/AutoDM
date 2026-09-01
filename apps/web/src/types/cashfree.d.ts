// apps/web/src/types/cashfree.d.ts
// Type declarations for Cashfree SDKs (@cashfreepayments/cashfree-js and cashfree-pg).

declare module "@cashfreepayments/cashfree-js" {
  export interface CashfreeInstance {
    checkout(options: {
      paymentSessionId: string;
      redirectTarget?: "_self" | "_blank" | "_top" | "_modal";
      values?: Record<string, string>;
    }): Promise<{
      error?: { message: string; code?: string };
      redirect?: boolean;
      paymentDetails?: any;
    }>;
  }

  export function load(options: {
    mode: "sandbox" | "production";
  }): Promise<CashfreeInstance>;
}

declare module "cashfree-pg" {
  export enum CFEnvironment {
    SANDBOX = 1,
    PRODUCTION = 2,
  }

  export class Cashfree {
    static XClientId: string | undefined;
    static XClientSecret: string | undefined;
    static XEnvironment: CFEnvironment | number;
    static XApiVersion: string;
    static Environment: {
      SANDBOX: CFEnvironment | number;
      PRODUCTION: CFEnvironment | number;
    };

    static PGCreateOrder(
      apiVersion: string,
      orderRequest: any,
      requestId?: string,
      idempotencyKey?: string,
      options?: any
    ): Promise<{ data: any; status: number }>;

    static PGOrderFetchPayments(
      apiVersion: string,
      orderId: string,
      requestId?: string,
      idempotencyKey?: string,
      options?: any
    ): Promise<{ data: any; status: number }>;
  }
}
