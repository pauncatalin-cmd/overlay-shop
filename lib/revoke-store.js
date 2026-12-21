const memory = new Set();

function redisReady() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

export function revokeStoreKind() {
  if (redisReady()) return 'redis';
  if (process.env.KIP_ORDER_STORE === 'memory') return 'memory';
  return 'env';
}

export function resetRevokeStore() {
  memory.clear();
}

function envRevoked() {
  return String(process.env.OVERLAY_REVOKED_IDS || '')
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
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

function revokeRedisKey(id) {
  return `kip:revoked:${id}`;
}

export async function isRevoked(id) {
  const key = String(id || '').trim();
  if (!key) return false;
  if (envRevoked().includes(key)) return true;
  if (revokeStoreKind() === 'redis') {
    const found = await redis(['GET', revokeRedisKey(key)]);
    return Boolean(found);
  }
  if (revokeStoreKind() === 'memory') return memory.has(key);
  return false;
}

export async function revokeId(id) {
  const key = String(id || '').trim();
  if (!key || key.length > 220) return false;
  if (revokeStoreKind() === 'redis') {
    await redis(['SET', revokeRedisKey(key), '1']);
    return true;
  }
  if (revokeStoreKind() === 'memory') {
    memory.add(key);
    return true;
  }
  return false;
}
