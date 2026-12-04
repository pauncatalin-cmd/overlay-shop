import { handle } from '../lib/studio-handler.js';

export default {
  async fetch(request) {
    return handle(request);
  }
};
