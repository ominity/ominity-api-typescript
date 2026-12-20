// Compile-time checks of the public surface (run by `npm run test:types` after the build).
import type { ChannelClient as ChannelClientType, Product, WithMeta } from "@ominity/api-typescript";
import { ChannelClient as RootChannelClient } from "@ominity/api-typescript";
import type { CustomerUsage, ReserveResult, SpendingLimit } from "@ominity/api-typescript";
import { AdminClient } from "@ominity/api-typescript/admin";
import { IngestClient } from "@ominity/api-typescript/ingest";
import { ChannelClient, OminityApiError, type Page } from "@ominity/api-typescript/channel";
import { Ominity } from "@ominity/api-typescript/legacy";
import type { ChannelModuleDefinition, Requester } from "@ominity/api-typescript/module-kit";

// @ts-expect-error The root exports types only (C5): a 1.x value import fails at compile time.
import { Ominity as RootOminity } from "@ominity/api-typescript";

// @ts-expect-error Types only: the root ChannelClient cannot be constructed.
export const notAValue = new RootChannelClient({ baseUrl: "https://shop.example.test", key: "pk_test" });
export const legacy: unknown = [Ominity, RootOminity];

class Bookings {
  constructor(readonly http: Requester) {}
}

declare module "@ominity/api-typescript/module-kit" {
  interface ChannelModules {
    bookings: Bookings;
  }
}

const bookingsModule: ChannelModuleDefinition<"bookings", Bookings> = { name: "bookings", init: (context) => new Bookings(context.http) };

export async function check(): Promise<void> {
  const client: ChannelClientType = new ChannelClient({ baseUrl: "https://shop.example.test", key: "pk_test", accessToken: async () => "token", modules: [bookingsModule] });
  const page: Page<Product> = await client.commerce.products.list({ filter: { price: { gte: 10 } }, include: ["offers"] });
  const product: WithMeta<Product> = await client.commerce.products.get(page.items[0]?.id ?? 1);
  const executionId: string | undefined = product.$meta.executionId;
  const http: Requester = client.modules.bookings.http;
  const cart = await client.commerce.carts.create({ country: "BE" });
  const token: string = cart.token;
  try {
    await new AdminClient({ baseUrl: "https://shop.example.test", key: "admin" }).whoami();
  } catch (error) {
    if (error instanceof OminityApiError) {
      const fields: Record<string, string[]> | undefined = error.fields;
      void fields;
    }
  }
  const usage: WithMeta<CustomerUsage> = await client.metering.usage(7);
  const forecast: string | null | undefined = usage.totals[0]?.forecastAmount;
  const limits: Page<SpendingLimit> = await client.metering.spendingLimits.list(7);
  const ingest = new IngestClient({ baseUrl: "https://shop.example.test", key: "omi_ing_test" });
  const reserved: ReserveResult = await ingest.entitlements.reserve({ subject: "ws_1", feature: "api_requests", quantity: "1" });
  const reservationId: string | undefined = reserved.allowed ? reserved.id : undefined;
  void [executionId, http, token, forecast, limits, reservationId];
}
