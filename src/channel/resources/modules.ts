/**
 * The modules that ship with every installation, under `/api/channel/v1/extensions/{alias}/…`
 * (`modules/core/{Module}/routes/api/channel.php`). Forms has its own package, `@ominity/api-module-forms`.
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { GetParams, getQuery, ListParams, path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import type { Id } from "../types/common.js";
import type {
  AffiliateRelationship,
  BlogCategory,
  BlogPost,
  BlogTag,
  Booking,
  BookingParticipant,
  BookingParticipantInput,
  BookingRescheduleRequest,
  BookingsEvent,
  BookingsLocation,
  BookingsOccurrence,
  KnowledgebaseArticle,
  KnowledgebaseCategory,
  KnowledgebaseFeedback,
  KnowledgebaseFeedbackInput,
  KnowledgebasePassage,
  KnowledgebaseTag,
  ModuleBody,
  Partner,
  PartnerAccessGrant,
  Subscription,
  SubscriptionChange,
  SubscriptionChangeInput,
  SubscriptionChangeQuoteInput,
  SubscriptionTransition,
} from "../types/modules.js";
import type { ChannelInternals } from "./internals.js";

/** List and get of one public module resource. */
class ReadOnly<T> {
  constructor(
    private readonly c: ChannelInternals,
    private readonly base: string,
    private readonly key: string,
  ) {}

  list(params?: ListParams, options?: RequestOptions): Promise<Page<T>> {
    return this.c.http.list(this.base, this.key, params, undefined, options);
  }

  get(id: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<T>> {
    return this.c.http.get(`${this.base}/${encodeURIComponent(String(id))}`, getQuery(params), options);
  }
}

/** Blog: `extensions/blog/posts`, `extensions/blog/categories`, `extensions/blog/tags` (public). */
export class Blog {
  readonly posts: ReadOnly<BlogPost>;
  readonly categories: ReadOnly<BlogCategory>;
  readonly tags: ReadOnly<BlogTag>;

  constructor(c: ChannelInternals) {
    this.posts = new ReadOnly(c, "extensions/blog/posts", "blogPosts");
    this.categories = new ReadOnly(c, "extensions/blog/categories", "blogCategories");
    this.tags = new ReadOnly(c, "extensions/blog/tags", "blogTags");
  }
}

export class KnowledgebaseArticles extends ReadOnly<KnowledgebaseArticle> {
  constructor(private readonly ch: ChannelInternals) {
    super(ch, "extensions/knowledgebase/articles", "knowledgebaseArticles");
  }

  /** `POST extensions/knowledgebase/articles/{article}/feedbacks` (limited per visitor). */
  feedback(article: Id, input: KnowledgebaseFeedbackInput, options?: RequestOptions): Promise<WithMeta<KnowledgebaseFeedback>> {
    return this.ch.http.post(path`extensions/knowledgebase/articles/${article}/feedbacks`, input, options);
  }
}

/** Knowledgebase (public; a user token widens what is read). */
export class Knowledgebase {
  readonly articles: KnowledgebaseArticles;
  readonly categories: ReadOnly<KnowledgebaseCategory>;
  readonly tags: ReadOnly<KnowledgebaseTag>;

  constructor(private readonly c: ChannelInternals) {
    this.articles = new KnowledgebaseArticles(c);
    this.categories = new ReadOnly(c, "extensions/knowledgebase/categories", "knowledgebaseCategories");
    this.tags = new ReadOnly(c, "extensions/knowledgebase/tags", "knowledgebaseTags");
  }

  /** `GET extensions/knowledgebase/passages?question=`: passages that answer a question. */
  passages(question: string, params?: ListParams, options?: RequestOptions): Promise<Page<KnowledgebasePassage>> {
    return this.c.http.list("extensions/knowledgebase/passages", "knowledgebasePassages", params, { question }, options);
  }
}

/**
 * Bookings: events, their occurrences and locations (public), a customer account's bookings (user), and the reschedule
 * link from the reschedule email (public, the token is the access). Booking itself goes through the cart.
 */
export class Bookings {
  readonly events: ReadOnly<BookingsEvent>;
  readonly locations: ReadOnly<BookingsLocation>;

  constructor(private readonly c: ChannelInternals) {
    this.events = new ReadOnly(c, "extensions/bookings/events", "bookingsEvents");
    this.locations = new ReadOnly(c, "extensions/bookings/locations", "bookingsLocations");
  }

  /** `GET extensions/bookings/customers/{customer}/bookings`: the customer's bookings (`bookings.bookings.view`). */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Booking>> {
    return this.c.http.list(path`extensions/bookings/customers/${customer}/bookings`, "bookings", params, undefined, options);
  }

  /** `GET extensions/bookings/{booking}`. Include `eventOccurrence.event` and `participants` to show it in full. */
  get(booking: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Booking>> {
    return this.c.http.get(path`extensions/bookings/${booking}`, getQuery(params), options);
  }

  /**
   * `POST extensions/bookings/{booking}/cancellation`: a pending or confirmed booking without an order, before its occurrence
   * starts. 422 `booking.cancel_through_order` (cancel the order instead), `booking.not_cancellable` or
   * `booking.occurrence_started`.
   */
  cancel(booking: Id, options?: RequestOptions): Promise<WithMeta<Booking>> {
    return this.c.http.post(path`extensions/bookings/${booking}/cancellation`, {}, options);
  }

  /** `GET extensions/bookings/{booking}/participants`. */
  participants(booking: Id, params?: ListParams, options?: RequestOptions): Promise<Page<BookingParticipant>> {
    return this.c.http.list(path`extensions/bookings/${booking}/participants`, "bookingsParticipants", params, undefined, options);
  }

  /** `PATCH extensions/bookings/{booking}/participants/{participant}`; 422 `booking.not_editable` once the booking is closed. */
  updateParticipant(booking: Id, participant: Id, input: BookingParticipantInput, options?: RequestOptions): Promise<WithMeta<BookingParticipant>> {
    return this.c.http.patch(path`extensions/bookings/${booking}/participants/${participant}`, input, options);
  }

  /** `GET extensions/bookings/reschedule-requests/token/{token}`, with the booking to move embedded as `oldBooking`. */
  rescheduleRequest(token: string, options?: RequestOptions): Promise<WithMeta<BookingRescheduleRequest>> {
    return this.c.http.get(path`extensions/bookings/reschedule-requests/token/${token}`, undefined, options);
  }

  /**
   * `POST extensions/bookings/reschedule-requests/token/{token}/complete`: moves the booking to another open occurrence of the
   * same event. 422 `booking.reschedule_expired`, `booking.reschedule_closed`, `booking.reschedule_other_event`,
   * `booking.same_occurrence` or `booking.occurrence_not_open`.
   */
  completeReschedule(token: string, eventOccurrenceId: string, options?: RequestOptions): Promise<WithMeta<BookingRescheduleRequest>> {
    return this.c.http.post(path`extensions/bookings/reschedule-requests/token/${token}/complete`, { eventOccurrenceId }, options);
  }

  /** `GET extensions/bookings/events/{event}/occurrences`. */
  occurrences(event: Id, params?: ListParams, options?: RequestOptions): Promise<Page<BookingsOccurrence>> {
    return this.c.http.list(path`extensions/bookings/events/${event}/occurrences`, "bookingsEventOccurrences", params, undefined, options);
  }

  /** `GET extensions/bookings/events/{event}/occurrences/{occurrence}`. */
  occurrence(event: Id, occurrence: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<BookingsOccurrence>> {
    return this.c.http.get(path`extensions/bookings/events/${event}/occurrences/${occurrence}`, getQuery(params), options);
  }
}

/** Subscriptions of a customer (user). */
export class Subscriptions {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET extensions/subscriptions/customers/{customer}`. */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Subscription>> {
    return this.c.http.list(path`extensions/subscriptions/customers/${customer}`, "subscriptions", params, undefined, options);
  }

  /** `GET extensions/subscriptions/customers/{customer}/{subscription}`. */
  get(customer: Id, subscription: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Subscription>> {
    return this.c.http.get(path`extensions/subscriptions/customers/${customer}/${subscription}`, getQuery(params), options);
  }

  /** `POST …/{subscription}/cancellation` without a quote: a cancellation quote. */
  quoteCancellation(customer: Id, subscription: Id, input: { timing?: "immediate" | "period_end" } = {}, options?: RequestOptions): Promise<WithMeta<SubscriptionChange>> {
    return this.c.http.post(path`extensions/subscriptions/customers/${customer}/${subscription}/cancellation`, input, options);
  }

  /** `POST …/{subscription}/cancellation` with `quoteId`: schedules that quote. */
  cancel(customer: Id, subscription: Id, input: { quoteId: Id; timing?: "immediate" | "period_end" }, options?: RequestOptions): Promise<WithMeta<SubscriptionChange>> {
    return this.c.http.post(path`extensions/subscriptions/customers/${customer}/${subscription}/cancellation`, input, options);
  }

  /** `DELETE …/{subscription}/cancellation`: withdraws the cancellation. */
  withdrawCancellation(customer: Id, subscription: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`extensions/subscriptions/customers/${customer}/${subscription}/cancellation`, options);
  }

  /**
   * `GET …/{subscription}/options`: the products and offers the customer may change to, each with the quote at the
   * default timing (direction, when, what it charges, whether it is allowed).
   */
  options(customer: Id, subscription: Id, options?: RequestOptions): Promise<Page<SubscriptionTransition>> {
    return this.c.http.list(path`extensions/subscriptions/customers/${customer}/${subscription}/options`, "transitions", undefined, undefined, options);
  }

  /**
   * `POST …/{subscription}/changes/quote` (201): prices a change to another offer (one of the options) or to another
   * number of seats. Valid while the subscription is unchanged and until `quoteExpiresAt`.
   */
  quoteChange(customer: Id, subscription: Id, input: SubscriptionChangeQuoteInput, options?: RequestOptions): Promise<WithMeta<SubscriptionChange>> {
    return this.c.http.post(path`extensions/subscriptions/customers/${customer}/${subscription}/changes/quote`, input, options);
  }

  /**
   * `POST …/{subscription}/changes`: confirms a quote. An immediate upgrade answers its order as the `checkout` link:
   * charged on a valid mandate, else waiting for `commerce.orders.payments.create()`.
   */
  change(customer: Id, subscription: Id, input: SubscriptionChangeInput, options?: RequestOptions): Promise<WithMeta<SubscriptionChange>> {
    return this.c.http.post(path`extensions/subscriptions/customers/${customer}/${subscription}/changes`, input, options);
  }

  /** `DELETE …/{subscription}/changes/{change}` (204): withdraws a quoted or scheduled change, or an unpaid upgrade. */
  cancelChange(customer: Id, subscription: Id, change: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`extensions/subscriptions/customers/${customer}/${subscription}/changes/${change}`, options);
  }
}

/** Affiliates (user): a customer's affiliate, and a customer as an affiliate with its clients. Bodies are camelCase. */
export class Affiliates {
  constructor(private readonly c: ChannelInternals) {}

  private base(customer: Id): string {
    return path`extensions/affiliates/customers/${customer}`;
  }

  /** `GET extensions/affiliates/customers/{customer}/affiliate`. */
  getAffiliate(customer: Id, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.get(`${this.base(customer)}/affiliate`, undefined, options);
  }

  /** `POST …/affiliate`. */
  setAffiliate(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.post(`${this.base(customer)}/affiliate`, input, options);
  }

  /** `DELETE …/affiliate`. */
  removeAffiliate(customer: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.delete(`${this.base(customer)}/affiliate`, options);
  }

  /** `GET …/affiliate/lookup`. */
  lookupAffiliate(customer: Id, query: Record<string, string>, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.get(`${this.base(customer)}/affiliate/lookup`, query, options);
  }

  /** `GET …/affiliate/invitations`. */
  invitations(customer: Id, options?: RequestOptions): Promise<Page<AffiliateRelationship>> {
    return this.c.http.list(`${this.base(customer)}/affiliate/invitations`, "relationships", undefined, undefined, options);
  }

  /** `POST …/affiliate/invitations/{relationship}/accept`. */
  acceptInvitation(customer: Id, relationship: Id, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.post(`${this.base(customer)}/affiliate/invitations/${encodeURIComponent(String(relationship))}/accept`, undefined, options);
  }

  /** `POST …/affiliate/invitations/{relationship}/decline`. */
  declineInvitation(customer: Id, relationship: Id, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.post(`${this.base(customer)}/affiliate/invitations/${encodeURIComponent(String(relationship))}/decline`, undefined, options);
  }

  /** `GET …/affiliate-settlement`. */
  settlement(customer: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.get(`${this.base(customer)}/affiliate-settlement`, undefined, options);
  }

  /** `PUT …/affiliate-settlement`. */
  updateSettlement(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.put(`${this.base(customer)}/affiliate-settlement`, input, options);
  }

  /** `GET …/affiliate-clients`. */
  listClients(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<AffiliateRelationship>> {
    return this.c.http.list(`${this.base(customer)}/affiliate-clients`, "relationships", params, undefined, options);
  }

  /** `POST …/affiliate-clients` (`clientCode` or `clientEmail`). */
  addClient(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.post(`${this.base(customer)}/affiliate-clients`, input, options);
  }

  /** `POST …/affiliate-clients/accounts`: creates a client account. */
  createClientAccount(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.post(`${this.base(customer)}/affiliate-clients/accounts`, input, options);
  }

  /** `POST …/affiliate-clients/accounts/{client}/owner-invitation`. */
  inviteClientOwner(customer: Id, client: Id, input: ModuleBody = {}, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.post(`${this.base(customer)}/affiliate-clients/accounts/${encodeURIComponent(String(client))}/owner-invitation`, input, options);
  }

  /** `GET …/affiliate-clients/{relationship}`. */
  getClient(customer: Id, relationship: Id, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.get(`${this.base(customer)}/affiliate-clients/${encodeURIComponent(String(relationship))}`, undefined, options);
  }

  /** `DELETE …/affiliate-clients/{relationship}`. */
  removeClient(customer: Id, relationship: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.delete(`${this.base(customer)}/affiliate-clients/${encodeURIComponent(String(relationship))}`, options);
  }

  /** `PUT …/affiliate-clients/{relationship}/billing`. */
  updateClientBilling(customer: Id, relationship: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<AffiliateRelationship>> {
    return this.c.http.put(`${this.base(customer)}/affiliate-clients/${encodeURIComponent(String(relationship))}/billing`, input, options);
  }
}

/** Partners (user): a customer as a partner, and the partners with access to a customer. Bodies are camelCase. */
export class Partners {
  constructor(private readonly c: ChannelInternals) {}

  private base(customer: Id): string {
    return path`extensions/partners/customers/${customer}`;
  }

  private seg(id: Id): string {
    return encodeURIComponent(String(id));
  }

  /** `GET extensions/partners/customers/{customer}/partner`. */
  getPartner(customer: Id, options?: RequestOptions): Promise<WithMeta<Partner>> {
    return this.c.http.get(`${this.base(customer)}/partner`, undefined, options);
  }

  /** `POST …/partner`: becomes a partner. */
  becomePartner(customer: Id, input: ModuleBody = {}, options?: RequestOptions): Promise<WithMeta<Partner>> {
    return this.c.http.post(`${this.base(customer)}/partner`, input, options);
  }

  /** `GET …/partner/access-grants`: grants the partner holds. */
  listPartnerGrants(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<PartnerAccessGrant>> {
    return this.c.http.list(`${this.base(customer)}/partner/access-grants`, "accessGrants", params, undefined, options);
  }

  /** `POST …/partner/access-grants`: asks a client for access. */
  requestAccess(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.post(`${this.base(customer)}/partner/access-grants`, input, options);
  }

  /** `GET …/partner/access-grants/{grant}`. */
  getPartnerGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.get(`${this.base(customer)}/partner/access-grants/${this.seg(grant)}`, undefined, options);
  }

  /** `PUT …/partner/access-grants/{grant}/assignments`. */
  assignPartnerGrant(customer: Id, grant: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.put(`${this.base(customer)}/partner/access-grants/${this.seg(grant)}/assignments`, input, options);
  }

  /** `DELETE …/partner/access-grants/{grant}`. */
  deletePartnerGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.delete(`${this.base(customer)}/partner/access-grants/${this.seg(grant)}`, options);
  }

  /** `POST …/partner/clients`: creates a client account. */
  createClient(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.post(`${this.base(customer)}/partner/clients`, input, options);
  }

  /** `POST …/partner/clients/{client}/owner-invitation`. */
  inviteClientOwner(customer: Id, client: Id, input: ModuleBody = {}, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.post(`${this.base(customer)}/partner/clients/${this.seg(client)}/owner-invitation`, input, options);
  }

  /** `GET …/access-grants`: partners with access to this customer. */
  listGrants(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<PartnerAccessGrant>> {
    return this.c.http.list(`${this.base(customer)}/access-grants`, "accessGrants", params, undefined, options);
  }

  /** `POST …/access-grants`: grants a partner access. */
  grantAccess(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.post(`${this.base(customer)}/access-grants`, input, options);
  }

  /** `GET …/access-grants/partner-lookup`. */
  lookupPartner(customer: Id, query: Record<string, string>, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.get(`${this.base(customer)}/access-grants/partner-lookup`, query, options);
  }

  /** `GET …/access-grants/{grant}`. */
  getGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.get(`${this.base(customer)}/access-grants/${this.seg(grant)}`, undefined, options);
  }

  /** `POST …/access-grants/{grant}/approve`. */
  approveGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.post(`${this.base(customer)}/access-grants/${this.seg(grant)}/approve`, undefined, options);
  }

  /** `POST …/access-grants/{grant}/decline`. */
  declineGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.post(`${this.base(customer)}/access-grants/${this.seg(grant)}/decline`, undefined, options);
  }

  /** `POST …/access-grants/{grant}/narrow`: `{ permissions: [...] }`. */
  narrowGrant(customer: Id, grant: Id, input: { permissions: string[] }, options?: RequestOptions): Promise<WithMeta<PartnerAccessGrant>> {
    return this.c.http.post(`${this.base(customer)}/access-grants/${this.seg(grant)}/narrow`, input, options);
  }

  /** `DELETE …/access-grants/{grant}`. */
  deleteGrant(customer: Id, grant: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.delete(`${this.base(customer)}/access-grants/${this.seg(grant)}`, options);
  }

  /** `GET …/access-request-policy`. */
  accessRequestPolicy(customer: Id, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.get(`${this.base(customer)}/access-request-policy`, undefined, options);
  }

  /** `PUT …/access-request-policy`. */
  updateAccessRequestPolicy(customer: Id, input: ModuleBody, options?: RequestOptions): Promise<WithMeta<ModuleBody>> {
    return this.c.http.put(`${this.base(customer)}/access-request-policy`, input, options);
  }
}
