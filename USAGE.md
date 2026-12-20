<!-- Start SDK Example Usage [usage] -->
```typescript
import { ChannelClient } from "@ominity/api-typescript/channel";

const ominity = new ChannelClient({
  baseUrl: "https://shop.example.test",
  key: process.env["OMINITY_PUBLISHABLE_KEY"] ?? "",
  language: "en",
});

async function run() {
  const products = await ominity.commerce.products.list({ include: "offers" });

  for await (const product of products) {
    console.log(product.title);
  }
}

run();

```
<!-- End SDK Example Usage [usage] -->

### Usage-based billing

```typescript
import { ChannelClient } from "@ominity/api-typescript/channel";
import { IngestClient } from "@ominity/api-typescript/ingest";

// Storefront or app: a customer's usage, forecast and spending limits.
const ominity = new ChannelClient({ baseUrl: "https://shop.example.test", key: "pk_live_…", accessToken: userToken });
const usage = await ominity.metering.usage(customerId);
console.log(usage.totals); // [{ currency: "EUR", estimatedAmount: "61.2", forecastAmount: "172.8" }]
await ominity.metering.spendingLimits.create(customerId, { currency: "EUR", amount: "200.00", onReach: "stop" });

// Your server: send usage and ask before using a feature (a metering source key, never in a browser).
const ingest = new IngestClient({ baseUrl: "https://shop.example.test", key: process.env["OMINITY_INGEST_KEY"] ?? "" });
await ingest.events.send([{ id: "req-8f2c", source: "//api.example.test", type: "api.request", subject: "workspace_42" }]);
const decision = await ingest.entitlements.check({ subject: "workspace_42", feature: "api_requests" });
if (!decision.allowed) {
  console.log(decision.reason); // limit_reached, spending_limit_reached, no_entitlement, …
}
```
