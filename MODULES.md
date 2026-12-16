# Modules

Platform modules that add Channel API routes (under `/api/channel/v1/extensions/{alias}/…`) get their own npm package, built on
the **module kit**: `@ominity/api-typescript/module-kit`. Modules import from the kit only; deep imports of SDK
internals are not part of the public API and are not exported in 2.0.

## Using a module

```ts
import { ChannelClient } from "@ominity/api-typescript/channel";
import { formsModule } from "@ominity/api-module-forms";

const ominity = new ChannelClient({ baseUrl, key, modules: [formsModule()] });
// or: ominity.use(formsModule());

await ominity.modules.forms.submit(3, { data: { email: "ann@example.test" } });
```

A module shares the client's key, user token, context headers, retries and errors. A client derived with
`withContext()` gets its own instances of the registered modules.

## Writing a module

```ts
import {
  type ChannelModuleDefinition,
  type ListParams,
  type Page,
  type Requester,
  type RequestOptions,
  type WithMeta,
  path,
} from "@ominity/api-typescript/module-kit";

export interface BookingsEvent { id: number; name: string; [key: string]: unknown }

export class Bookings {
  constructor(private readonly http: Requester) {}

  list(params?: ListParams, options?: RequestOptions): Promise<Page<BookingsEvent>> {
    // Paths are relative to /api/channel/v1/ and start with `extensions/` and the module's alias.
    return this.http.list("extensions/bookings/events", "bookingsEvents", params, undefined, options);
  }

  get(event: number, options?: RequestOptions): Promise<WithMeta<BookingsEvent>> {
    return this.http.get(path`extensions/bookings/events/${event}`, undefined, options);
  }
}

export function bookingsModule(): ChannelModuleDefinition<"bookings", Bookings> {
  return { name: "bookings", init: (context) => new Bookings(context.http) };
}

declare module "@ominity/api-typescript/module-kit" {
  interface ChannelModules {
    bookings: Bookings;
  }
}
```

## The kit

| Export | What |
| --- | --- |
| `ChannelModuleDefinition`, `ChannelModuleInput`, `ChannelModuleContext`, `ChannelModules` | Registration; augment `ChannelModules` to type `client.modules.{name}` |
| `Requester` | `get`, `list`, `post`, `put`, `patch`, `delete`, `binary`, `request` with the client's credentials |
| `Page`, `WithMeta`, `ResponseMeta`, `EmptyResponse`, `BinaryResponse` | Answers |
| `OminityApiError` | The one error class |
| `path`, `encodeQuery`, `listQuery`, `getQuery` | Encoding (`path` URL-encodes each interpolated segment) |
| `ListParams`, `GetParams`, `RequestOptions`, `RequestSpec` | Parameters |
| `HalResource`, `Money`, `PostalAddress`, `RouteRef`, `RouteRefs`, `Id`, `Links` | Shared resource shapes |
| `MODULE_KIT_VERSION`, `SDK_VERSION` | Versions |

The kit follows semver with the SDK: additions in minors, removals only in a major. Declare the SDK as a peer
dependency (`"@ominity/api-typescript": "^2.0.0"`).

## Conventions

- Paths match the platform's module route files (`modules/{Group}/{Module}/routes/api/channel.php`) exactly.
- Writes go through `post`/`put`/`patch`/`delete`, which add an `Idempotency-Key`.
- Answers are returned as the API sends them (HAL keys kept), typed from the resource's `channelFields()`, with an
  index signature for fields added later. No runtime schema validation.
- Lists return a `Page` (pass the `_embedded` key of the collection).
- Tests: `node:test` against the build with a `fetcher` mock, one test per route.
