/**
 * Writes of the Admin API on orders, invoices and credit notes (Admin API phase A2), and a customer's prepaid credit. Each runs the same action as the
 * admin pages, with the key as actor, and answers with the record as its read shows it.
 *
 * Every method takes `RequestOptions`: `idempotencyKey` makes a retry safe (one is generated when left out), `ifMatch`
 * with a record's `$meta.etag` refuses the change (412) when the record changed since it was read. The answer's
 * `$meta.executionId` names the execution in the admin's execution log. A refusal is an `OminityApiError` with the
 * action's code (`invoice.not_draft`, `order.lines_locked`, ...).
 */

import type { WithMeta } from "../kit/meta.js";
import type { EmptyResponse, Requester } from "../kit/requester.js";
import type { BinaryResponse, RequestOptions } from "../kit/transport.js";
import type { Page } from "../kit/page.js";
import { path } from "../kit/query.js";
import type { CreditEntriesParams, CreditEntry, CustomerCredit } from "../channel/types/metering.js";
import type { AdminRecord, AdminRecords } from "./client.js";

/** A line of an invoice or credit note draft. Amounts exclude VAT; `id` keeps an existing line. */
export interface AdminDocumentLineInput {
  id?: number | undefined;
  title: string;
  description?: string | null | undefined;
  quantity: number;
  unitAmount: number;
  taxGroupId?: number | null | undefined;
}

/** The fields an invoice and a credit note draft share: who it is for, the billing address and the lines. */
export interface AdminBillingDocumentInput {
  customerId?: number | null | undefined;
  currencyId?: number | null | undefined;
  email?: string | null | undefined;
  companyName?: string | null | undefined;
  companyVat?: string | null | undefined;
  taxExempt?: boolean | undefined;
  firstName: string;
  lastName: string;
  addressStreet: string;
  addressNumber: string;
  addressAdditional?: string | null | undefined;
  addressPostalCode: string;
  addressCity: string;
  addressRegion?: string | null | undefined;
  addressCountryId: number;
  notes?: string | null | undefined;
  items: AdminDocumentLineInput[];
}

export interface AdminInvoiceInput extends AdminBillingDocumentInput {
  invoicedAt?: string | null | undefined;
  dueAt?: string | null | undefined;
}

export interface AdminCreditNoteInput extends AdminBillingDocumentInput {
  invoiceDate: string;
}

/** A line of the invoice to credit: `check` selects it, with the quantity and amount to credit. */
export interface AdminCreditLineInput {
  id: number;
  check?: boolean | undefined;
  quantity?: number | undefined;
  unitAmount?: number | undefined;
}

export interface AdminCreditInvoiceInput {
  /** `issue` issues the credit note; `credit_balance` and `credit_invoice` say how the credit is used. */
  action: "issue" | "credit_balance" | "credit_invoice";
  items: AdminCreditLineInput[];
  notify?: boolean | undefined;
}

export interface AdminRefundInvoiceInput {
  action: "refund" | "credit" | "manual";
  notify?: boolean | undefined;
  credit?: { check?: boolean; amount?: number } | undefined;
  payments?: Array<{ id: number; check?: boolean; amount?: number }> | undefined;
  creditnoteAction?: "issue" | "none" | undefined;
  items?: AdminCreditLineInput[] | undefined;
  orderAction?: "cancel" | "none" | undefined;
}

export interface AdminRecordPaymentInput {
  amount: number;
  paymentMethodId?: number | null | undefined;
  reference?: string | null | undefined;
  paidAt?: string | null | undefined;
  description?: string | null | undefined;
}

export interface AdminOrderInput {
  customerId?: number | null | undefined;
  userId?: number | null | undefined;
  email?: string | null | undefined;
  companyName?: string | null | undefined;
  companyVat?: string | null | undefined;
  currencyId?: number | null | undefined;
  taxExempt?: boolean | undefined;
  notes?: string | null | undefined;
  /** The sales channel; the default channel when left out. */
  channelId?: number | null | undefined;
}

/** Contact, channel, language and the billing and shipping addresses (`billingAddressStreet`, `shippingFirstName`, ...). */
export type AdminOrderUpdate = Record<string, string | number | boolean | null | undefined>;

export interface AdminOrderLineInput {
  type: "product" | "custom";
  productId?: number | null | undefined;
  productOfferId?: number | null | undefined;
  name?: string | null | undefined;
  description?: string | null | undefined;
  sku?: string | null | undefined;
  quantity: number;
  unitAmount: number;
  discountAmount?: number | null | undefined;
  taxGroupId?: number | null | undefined;
  /** A rate in percent instead of the tax group's. */
  taxRateOverride?: number | null | undefined;
}

export interface AdminPdfParams {
  /** `original` for the file as issued; the current copy by default. */
  rendition?: "original" | undefined;
  /** The language of the current copy. */
  lang?: string | undefined;
}

type Id = number | string;
type Answer<T = AdminRecord> = Promise<WithMeta<T>>;

const id = (value: Id): string => encodeURIComponent(String(value));

export interface AdminOrders extends AdminRecords {
  /** A draft order for a customer or an email address. */
  create(input: AdminOrderInput, options?: RequestOptions): Answer;
  update(order: Id, input: AdminOrderUpdate, options?: RequestOptions): Answer;
  changeStatus(order: Id, input: { status: string; automations?: boolean }, options?: RequestOptions): Answer;
  cancel(order: Id, options?: RequestOptions): Answer;
  /** Places a draft; with a mandate request the answer has `mandateRequestId` and `mandateRequestUrl`. */
  confirm(order: Id, input?: { mandateId?: number; paymentMethodId?: number; redirectUrl?: string; language?: string }, options?: RequestOptions): Answer<AdminRecord & { mandateRequestId?: number | null; mandateRequestUrl?: string }>;
  addLine(order: Id, line: AdminOrderLineInput, options?: RequestOptions): Answer;
  updateLine(order: Id, line: Id, input: AdminOrderLineInput, options?: RequestOptions): Answer;
  removeLine(order: Id, line: Id, options?: RequestOptions): Answer;
  setShipping(order: Id, input: { shippingMethodId?: number | null; shippingAmountOverride?: number | null }, options?: RequestOptions): Answer;
}

export interface AdminInvoices extends AdminRecords {
  create(input: AdminInvoiceInput, options?: RequestOptions): Answer;
  update(invoice: Id, input: AdminInvoiceInput, options?: RequestOptions): Answer;
  /** Deletes a draft that was never issued. */
  delete(invoice: Id, options?: RequestOptions): Promise<WithMeta<EmptyResponse>>;
  /** Numbers and issues a draft; `send` also emails it (needs the `commerce.invoices.send` scope). */
  issue(invoice: Id, input?: { send?: boolean }, options?: RequestOptions): Answer;
  reopen(invoice: Id, input: { reason: string; acknowledged?: boolean }, options?: RequestOptions): Answer;
  changeStatus(invoice: Id, input: { status: "unpaid" | "paid" | "credited" | "refunded" | "cancelled"; automations?: boolean }, options?: RequestOptions): Answer;
  send(invoice: Id, input: { type: "reminder" | "overdue" | "paid" | "credited" | "refunded" | "cancelled" }, options?: RequestOptions): Answer;
  recordPayment(invoice: Id, input: AdminRecordPaymentInput, options?: RequestOptions): Answer<AdminRecord & { paymentId: number | null }>;
  createPaymentLink(invoice: Id, input: { paymentMethodId: number; amount: number; redirectUrl?: string }, options?: RequestOptions): Answer<AdminRecord & { paymentId: number | null; checkoutUrl: string | null }>;
  chargeMandate(invoice: Id, input: { mandateId: number; amount: number }, options?: RequestOptions): Answer<AdminRecord & { paymentId: number | null }>;
  /** Credits lines of the invoice; answers with the credit note. */
  credit(invoice: Id, input: AdminCreditInvoiceInput, options?: RequestOptions): Answer;
  refund(invoice: Id, input: AdminRefundInvoiceInput, options?: RequestOptions): Answer;
  pdf(invoice: Id, params?: AdminPdfParams, options?: RequestOptions): Promise<BinaryResponse>;
}

export interface AdminCreditNotes extends AdminRecords {
  create(input: AdminCreditNoteInput, options?: RequestOptions): Answer;
  update(creditNote: Id, input: AdminCreditNoteInput, options?: RequestOptions): Answer;
  delete(creditNote: Id, options?: RequestOptions): Promise<WithMeta<EmptyResponse>>;
  issue(creditNote: Id, input?: { send?: boolean }, options?: RequestOptions): Answer;
  send(creditNote: Id, options?: RequestOptions): Answer;
  pdf(creditNote: Id, params?: AdminPdfParams, options?: RequestOptions): Promise<BinaryResponse>;
}

export interface AdminCustomers extends AdminRecords {
  /** `GET commerce/customers/{customer}/credit`: prepaid credit per currency (balance, held, available). */
  credit(customer: Id, options?: RequestOptions): Answer<CustomerCredit>;
  /** `GET commerce/customers/{customer}/credit/entries`: the credit ledger, newest first (`currency`, `page`, `limit`). */
  creditEntries(customer: Id, params?: CreditEntriesParams, options?: RequestOptions): Promise<Page<CreditEntry>>;
}

export function adminCustomers(http: Requester, records: AdminRecords): AdminCustomers {
  return {
    ...records,
    credit: (customer, options) => http.get(path`commerce/customers/${customer}/credit`, undefined, options),
    creditEntries: (customer, params, options) => http.list(path`commerce/customers/${customer}/credit/entries`, "creditEntries", { page: params?.page, limit: params?.limit }, { currency: params?.currency }, options),
  };
}

export function adminOrders(http: Requester, records: AdminRecords): AdminOrders {
  const base = "commerce/orders";
  return {
    ...records,
    create: (input, options) => http.post(base, input, options),
    update: (order, input, options) => http.patch(`${base}/${id(order)}`, input, options),
    changeStatus: (order, input, options) => http.post(`${base}/${id(order)}/status`, input, options),
    cancel: (order, options) => http.post(`${base}/${id(order)}/cancel`, {}, options),
    confirm: (order, input, options) => http.post(`${base}/${id(order)}/confirm`, input ?? {}, options),
    addLine: (order, line, options) => http.post(`${base}/${id(order)}/lines`, line, options),
    updateLine: (order, line, input, options) => http.patch(`${base}/${id(order)}/lines/${id(line)}`, input, options),
    removeLine: (order, line, options) => http.delete(`${base}/${id(order)}/lines/${id(line)}`, options),
    setShipping: (order, input, options) => http.put(`${base}/${id(order)}/shipping`, input, options),
  };
}

export function adminInvoices(http: Requester, records: AdminRecords): AdminInvoices {
  const base = "commerce/invoices";
  return {
    ...records,
    create: (input, options) => http.post(base, input, options),
    update: (invoice, input, options) => http.put(`${base}/${id(invoice)}`, input, options),
    delete: (invoice, options) => http.delete(`${base}/${id(invoice)}`, options),
    issue: (invoice, input, options) => http.post(`${base}/${id(invoice)}/issue`, input ?? {}, options),
    reopen: (invoice, input, options) => http.post(`${base}/${id(invoice)}/reopen`, input, options),
    changeStatus: (invoice, input, options) => http.post(`${base}/${id(invoice)}/status`, input, options),
    send: (invoice, input, options) => http.post(`${base}/${id(invoice)}/send`, input, options),
    recordPayment: (invoice, input, options) => http.post(`${base}/${id(invoice)}/payments`, input, options),
    createPaymentLink: (invoice, input, options) => http.post(`${base}/${id(invoice)}/payment-links`, input, options),
    chargeMandate: (invoice, input, options) => http.post(`${base}/${id(invoice)}/mandate-charges`, input, options),
    credit: (invoice, input, options) => http.post(`${base}/${id(invoice)}/credit-notes`, input, options),
    refund: (invoice, input, options) => http.post(`${base}/${id(invoice)}/refund`, input, options),
    pdf: (invoice, params, options) => http.binary(`${base}/${id(invoice)}/pdf`, "application/pdf", { ...params }, options),
  };
}

export function adminCreditNotes(http: Requester, records: AdminRecords): AdminCreditNotes {
  const base = "commerce/credit-notes";
  return {
    ...records,
    create: (input, options) => http.post(base, input, options),
    update: (creditNote, input, options) => http.put(`${base}/${id(creditNote)}`, input, options),
    delete: (creditNote, options) => http.delete(`${base}/${id(creditNote)}`, options),
    issue: (creditNote, input, options) => http.post(`${base}/${id(creditNote)}/issue`, input ?? {}, options),
    send: (creditNote, options) => http.post(`${base}/${id(creditNote)}/send`, {}, options),
    pdf: (creditNote, params, options) => http.binary(`${base}/${id(creditNote)}/pdf`, "application/pdf", { ...params }, options),
  };
}
