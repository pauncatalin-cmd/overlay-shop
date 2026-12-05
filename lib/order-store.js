const memory = {
  orders: new Map(),
  ids: [],
  hits: new Map(),
  seen: new Map()
};

export function resetOrderStore() {
  memory.orders.clear();
  memory.ids.length = 0;
  memory.hits.clear();
  memory.seen.clear();
}

export function storeKind() {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) return 'redis';
  if (process.env.KIP_ORDER_STORE === 'memory') return 'memory';
  return 'off';
}

function redisConfig() {
  return {
    url: String(process.env.UPSTASH_REDIS_REST_URL).replace(/\/$/, ''),
    token: String(process.env.UPSTASH_REDIS_REST_TOKEN)
  };
}

async function redis(command) {
  const { url, token } = redisConfig();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify(command)
  });
  if (!response.ok) throw new Error('store');
  const data = await response.json();
  if (data.error) throw new Error('store');
  return data.result;
}

function orderKey(id) {
  return `kip:order:${id}`;
}

export async function rememberLimit(ip) {
  const key = `kip:rate:${String(ip).slice(0, 80)}`;
  if (storeKind() === 'redis') {
    const count = Number(await redis(['INCR', key]));
    if (count === 1) await redis(['EXPIRE', key, 600]);
    return count;
  }
  const now = Date.now();
  const hit = memory.hits.get(key);
  if (!hit || hit.reset < now) {
    memory.hits.set(key, { count: 1, reset: now + 600000 });
    return 1;
  }
  hit.count += 1;
  return hit.count;
}

export async function findRecent(fingerprint) {
  const key = `kip:seen:${fingerprint}`;
  if (storeKind() === 'redis') {
    const id = await redis(['GET', key]);
    return id ? String(id) : '';
  }
  const hit = memory.seen.get(key);
  if (!hit || hit.exp < Date.now()) return '';
  return hit.id;
}

export async function rememberRecent(fingerprint, id) {
  const key = `kip:seen:${fingerprint}`;
  if (storeKind() === 'redis') {
    await redis(['SET', key, id, 'EX', 120]);
    return;
  }
  memory.seen.set(key, { id, exp: Date.now() + 120000 });
}

function randomId() {
  return `KIP-${1000 + Math.floor(Math.random() * 9000)}`;
}

export async function createOrder(order) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = randomId();
    const stored = { ...order, id };
    if (storeKind() === 'redis') {
      const claimed = await redis(['SET', orderKey(id), JSON.stringify(stored), 'NX']);
      if (claimed !== 'OK') continue;
      await redis(['LPUSH', 'kip:order-ids', id]);
      return stored;
    }
    if (memory.orders.has(id)) continue;
    memory.orders.set(id, stored);
    memory.ids.unshift(id);
    return stored;
  }
  throw new Error('store');
}

export async function getOrder(id) {
  if (!/^KIP-\d{4}$/.test(id)) return null;
  if (storeKind() === 'redis') {
    const raw = await redis(['GET', orderKey(id)]);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return memory.orders.get(id) || null;
}

export async function saveOrder(order) {
  if (storeKind() === 'redis') {
    await redis(['SET', orderKey(order.id), JSON.stringify(order)]);
    return order;
  }
  memory.orders.set(order.id, order);
  return order;
}

export async function listOrders() {
  if (storeKind() === 'redis') {
    const ids = await redis(['LRANGE', 'kip:order-ids', 0, 99]);
    const orders = [];
    for (const id of ids || []) {
      const order = await getOrder(String(id));
      if (order) orders.push(order);
    }
    return orders;
  }
  return memory.ids.map((id) => memory.orders.get(id)).filter(Boolean).slice(0, 100);
}
