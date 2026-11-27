import { customerOrdersCancel, customerOrdersCreate, customerOrdersGet, customerOrdersList, customerOrdersUpdate } from "../../funcs/commerce/index.js";
import { ClientSDK, RequestOptions } from "../../lib/sdks.js";
import * as operations from "../../models/operations/index.js";
import { unwrapAsync } from "../../types/fp.js";
export class CustomerOrders extends ClientSDK {
  async list(request: operations.ListCustomerOrdersRequest, options?: RequestOptions): Promise<operations.ListCustomerOrdersResponse> { return unwrapAsync(customerOrdersList(this, request, options)); }
  async get(request: operations.GetCustomerOrderRequest, options?: RequestOptions): Promise<operations.GetCustomerOrderResponse> { return unwrapAsync(customerOrdersGet(this, request, options)); }
  async create(request: operations.CreateCustomerOrderRequest, options?: RequestOptions): Promise<operations.CreateCustomerOrderResponse> { return unwrapAsync(customerOrdersCreate(this, request, options)); }
  async update(request: operations.UpdateCustomerOrderRequest, options?: RequestOptions): Promise<operations.UpdateCustomerOrderResponse> { return unwrapAsync(customerOrdersUpdate(this, request, options)); }
  /**
   * Cancel an order of the customer that is not paid yet: a draft, or an order
   * waiting for payment without a payment in progress. Returns the cancelled
   * order. Refused (422) for a paid, shipped or completed order
   * (`order.not_cancellable`) or a payment in progress (`order.payment_in_progress`).
   */
  async cancel(request: operations.CancelCustomerOrderRequest, options?: RequestOptions): Promise<operations.CancelCustomerOrderResponse> { return unwrapAsync(customerOrdersCancel(this, request, options)); }
  /** @deprecated Use `cancel`: orders are cancelled, not deleted, and the cancelled order is returned. */
  async delete(request: operations.DeleteCustomerOrderRequest, options?: RequestOptions): Promise<operations.DeleteCustomerOrderResponse> { return this.cancel(request, options); }
}
