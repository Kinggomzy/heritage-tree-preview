export type BillingPeriod = 'monthly' | 'annual';

export type CheckoutRequest = {
  userId: string;
  planId: string;
  billingPeriod: BillingPeriod;
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutResult = { checkoutUrl: string; providerSubscriptionId?: string };

export type SubscriptionProvider = {
  createCheckout(request: CheckoutRequest): Promise<CheckoutResult>;
  requestPlanChange(input: {
    providerSubscriptionId: string;
    planId: string;
    billingPeriod: BillingPeriod;
  }): Promise<void>;
  cancelSubscription(input: {
    providerSubscriptionId: string;
    atPeriodEnd: boolean;
  }): Promise<void>;
};

/**
 * The application depends on this contract rather than a provider SDK. Deployments
 * register their chosen adapter when billing credentials and commercial terms exist.
 */
export function unavailableSubscriptionProvider(): SubscriptionProvider {
  const unavailable = () => Promise.reject(new Error('A payment provider is not configured.'));
  return {
    createCheckout: unavailable as SubscriptionProvider['createCheckout'],
    requestPlanChange: unavailable as SubscriptionProvider['requestPlanChange'],
    cancelSubscription: unavailable as SubscriptionProvider['cancelSubscription'],
  };
}
