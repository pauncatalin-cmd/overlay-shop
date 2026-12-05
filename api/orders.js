import { handleOrders } from '../lib/orders-handler.js';

export default {
  async fetch(request) {
    return handleOrders(request);
  }
};
