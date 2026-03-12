import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import {
  createSetupIntent,
  listPaymentMethods,
  detachPaymentMethod,
  constructWebhookEvent,
} from "../../services/stripe";
import type Stripe from "stripe";

export async function getSetupIntent(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    throw new AppError(400, "NO_CUSTOMER", "Stripe customer not configured");
  }

  const intent = await createSetupIntent(user.stripeCustomerId);
  return { clientSecret: intent.client_secret };
}

export async function getPaymentMethods(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    throw new AppError(400, "NO_CUSTOMER", "Stripe customer not configured");
  }

  const methods = await listPaymentMethods(user.stripeCustomerId);
  return methods.map((m) => ({
    id: m.id,
    brand: m.card?.brand,
    last4: m.card?.last4,
    expMonth: m.card?.exp_month,
    expYear: m.card?.exp_year,
  }));
}

export async function removePaymentMethod(userId: string, paymentMethodId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    throw new AppError(400, "NO_CUSTOMER", "Stripe customer not configured");
  }

  // Verify ownership by checking the method belongs to this customer
  const methods = await listPaymentMethods(user.stripeCustomerId);
  const owns = methods.some((m) => m.id === paymentMethodId);
  if (!owns) {
    throw new AppError(403, "FORBIDDEN", "Payment method does not belong to you");
  }

  await detachPaymentMethod(paymentMethodId);
}

export async function handleWebhook(rawBody: Buffer, signature: string) {
  const event = constructWebhookEvent(rawBody, signature);

  switch (event.type) {
    case "payment_intent.succeeded": {
      const pi = event.data.object as Stripe.PaymentIntent;
      await prisma.payment.updateMany({
        where: { stripePaymentIntentId: pi.id },
        data: { status: "CAPTURED" },
      });
      break;
    }

    case "payment_intent.payment_failed": {
      const pi = event.data.object as Stripe.PaymentIntent;
      await prisma.payment.updateMany({
        where: { stripePaymentIntentId: pi.id },
        data: { status: "FAILED" },
      });
      break;
    }

    case "account.updated": {
      const account = event.data.object as Stripe.Account;
      if (account.id) {
        await prisma.driverProfile.updateMany({
          where: { stripeAccountId: account.id },
          data: { payoutsEnabled: account.payouts_enabled ?? false },
        });
      }
      break;
    }

    default:
      // Unhandled event type — ignore silently
      break;
  }
}
