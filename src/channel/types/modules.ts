/**
 * Resources of the modules that ship with every installation (Blog, Knowledgebase, Bookings, Subscriptions,
 * Affiliates, Partners). Forms has its own package, `@ominity/api-module-forms`.
 */

import type { HalResource, Id, Money, RouteRefs } from "./common.js";

export interface BlogPost extends HalResource {
  id: number;
  title: string;
  slug: string;
  image: unknown;
  teaser: string | null;
  teaserImage: unknown;
  content: unknown;
  categoryId: number | null;
  meta: Record<string, unknown> | null;
  og: Record<string, unknown> | null;
  timeToRead: number | null;
  routes: RouteRefs;
  publishedAt: string | null;
  updatedAt: string;
  publisher?: { id: number; name: string; avatar: string | null } | null | undefined;
}

export interface BlogCategory extends HalResource {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  parentId: number | null;
  routes: RouteRefs;
  updatedAt: string;
}

export interface BlogTag extends HalResource {
  id: number;
  name: string;
  slug: string;
  routes: RouteRefs;
  updatedAt: string;
}

export interface KnowledgebaseArticle extends HalResource {
  id: number;
  title: string;
  slug: string;
  summary: string | null;
  content: unknown;
  categoryId: number | null;
  meta: Record<string, unknown> | null;
  og: Record<string, unknown> | null;
  tags: unknown[];
  promoted: boolean;
  feedbackEnabled: boolean;
  order: number;
  timeToRead: number | null;
  routes: RouteRefs;
  publishedAt: string | null;
  updatedAt: string;
}

export interface KnowledgebaseCategory extends HalResource {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  parentId: number | null;
  order: number;
  routes: RouteRefs;
  articlesCount?: number | undefined;
  childrenCount?: number | undefined;
  updatedAt: string;
}

export interface KnowledgebaseTag extends HalResource {
  id: number;
  name: string;
  slug: string;
  routes: RouteRefs;
  articlesCount?: number | undefined;
  updatedAt: string;
}

export interface KnowledgebasePassage extends HalResource {
  id: number;
  articleId: number;
  locale: string;
  heading: string | null;
  anchor: string | null;
  content: string;
  position: number;
  wordCount: number;
  relevance?: number | undefined;
}

export interface KnowledgebaseFeedbackInput {
  type: "like" | "dislike" | "rating";
  /** 1–5, required for `rating`. */
  rating?: number | undefined;
  reason?: "outdated" | "unclear" | "incomplete" | "incorrect" | "not_what_i_looked_for" | "other" | undefined;
  comment?: string | undefined;
  /** A UUID identifying the visitor. */
  visitorId?: string | undefined;
}

export interface KnowledgebaseFeedback extends HalResource {
  id: number;
  articleId: number;
  type: string;
  rating: number | null;
  reason: string | null;
  language: string | null;
  comment: string | null;
  createdAt: string;
}

export interface BookingsEvent extends HalResource {
  id: number;
  locationId: number | null;
  type: string;
  name: string;
  description: string | null;
  startAt: string | null;
  endAt: string | null;
  prices: unknown;
  updatedAt: string;
}

export interface BookingsOccurrence extends HalResource {
  /** A UUID. */
  id: string;
  eventId: number;
  locationId: number | null;
  status: string;
  startAt: string;
  endAt: string;
  bookings: unknown;
  participants: unknown;
}

export interface BookingsLocation extends HalResource {
  id: number;
  parentId: number | null;
  type: string;
  name: string;
  address: unknown;
}

/** A booking of a customer account. `status`: pending, confirmed, pending_reschedule, rescheduled, cancelled, completed. */
export interface Booking extends HalResource {
  id: number;
  status: string;
  eventId: number | null;
  eventOccurrenceId: string;
  number: string;
  customerId: number | null;
  orderId: number | null;
  participantsCount: number | null;
  updatedAt: string;
  createdAt: string;
}

export interface BookingParticipantAddress {
  street: string | null;
  number: string | null;
  additional: string | null;
  postalCode: string | null;
  city: string | null;
  region: string | null;
  /** ISO 3166-1 alpha-2. */
  country: string | null;
}

export interface BookingParticipant extends HalResource {
  id: number;
  bookingId: number;
  status: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  /** E.164. */
  phone: string | null;
  dateOfBirth: string | null;
  address: BookingParticipantAddress;
  customFields: Record<string, unknown>;
  updatedAt: string;
  createdAt: string;
}

/** Only the fields sent are changed. `phone` is international; `customFields` takes participant custom field keys. */
export interface BookingParticipantInput {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  /** YYYY-MM-DD. */
  dateOfBirth?: string | null;
  address?: Partial<BookingParticipantAddress>;
  customFields?: Record<string, unknown>;
}

/** A request to move a booking to another date. `status`: pending, completed, cancelled, expired. */
export interface BookingRescheduleRequest extends HalResource {
  id: number;
  status: string;
  oldBookingId: number;
  newBookingId: number | null;
  reason: string | null;
  tokenExpiresAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface Subscription extends HalResource {
  id: number;
  reference: string | null;
  customerId: number;
  productId: number | null;
  intervalId: number | null;
  status: string;
  firstAmount: Money | null;
  recurringAmount: Money | null;
  seats: number | null;
  currentPeriod: unknown;
  startedAt: string | null;
  endsAt: string | null;
  daysLeft: number | null;
  isPausable: boolean;
  expiresAt: string | null;
  dueAt: string | null;
  updatedAt: string;
}

/** A change of a subscription: a cancellation or a change of offer or seats, quoted or scheduled. */
export interface SubscriptionChange extends HalResource {
  id: number;
  subscriptionId: number;
  type: string;
  direction: string | null;
  status: string;
  timing: string | null;
  effectiveAt: string | null;
  from: unknown;
  to: unknown;
  quote: unknown;
  quoteExpiresAt: string | null;
  orderId: number | null;
  payment: unknown;
  createdAt: string;
}

/** A change option of a subscription (`GET …/{subscription}/options`, `_embedded.transitions`). */
export interface SubscriptionTransition {
  productId: number;
  offerId: number;
  direction: "upgrade" | "downgrade" | "crossgrade" | (string & {});
  timing: "immediate" | "period_end" | (string & {});
  effectiveAt: string | null;
  allowed: boolean;
  reasons: string[];
  charge: Money | null;
  product?: Record<string, unknown> | undefined;
  [key: string]: unknown;
}

/** `POST …/{subscription}/changes/quote`. */
export interface SubscriptionChangeQuoteInput {
  /** The subscription offer to change to. */
  toOfferId: number;
  /** Seats after the change, for an offer priced by seats. */
  seats?: number | undefined;
  /** Where the merchant allows a choice. */
  timing?: "immediate" | "period_end" | undefined;
}

/** `POST …/{subscription}/changes`. */
export interface SubscriptionChangeInput {
  /** The id of the quoted change. */
  quoteId: Id;
  /** Promotion codes for the order of an immediate upgrade. */
  promotionCodes?: string[] | undefined;
}

export interface AffiliateRelationship extends HalResource {
  id: number;
  status: string;
  startedVia: string | null;
  affiliate: unknown;
  client: unknown;
  invitedAt: string | null;
  startedAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  billing: unknown;
  createdAt: string;
}

export interface Partner extends HalResource {
  id: number;
  customerId: number;
  status: string;
  activatedAt: string | null;
  suspendedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface PartnerAccessGrant extends HalResource {
  id: number;
  name: string;
  status: string;
  partner: unknown;
  client: unknown;
  roleIds: number[];
  permissions: string[];
  removedPermissions: string[];
  durationDays: number | null;
  expiresAt: string | null;
  autoExtend: boolean;
  grantedVia: string | null;
  managedBy: unknown;
  approvedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  createdAt: string;
}

/** An open-ended body or answer of a module endpoint (camelCase, like every Channel API body). */
export type ModuleBody = Record<string, unknown>;
