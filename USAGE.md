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
