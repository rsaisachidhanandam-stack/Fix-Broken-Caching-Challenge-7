class CacheService {
  constructor(defaultTTL = 60000) { // Default TTL 60 seconds
    this.cache = new Map();
    this.defaultTTL = defaultTTL;
  }

  set(key, value, ttl = this.defaultTTL) {
    const expiry = Date.now() + ttl;
    this.cache.set(key, { value, expiry });
  }

  get(key) {
    const cachedItem = this.cache.get(key);
    if (!cachedItem) return null;

    if (Date.now() > cachedItem.expiry) {
      this.cache.delete(key);
      return null;
    }

    return cachedItem.value;
  }

  delete(key) {
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  // Helper to delete multiple keys based on a pattern/namespace
  invalidateNamespace(namespace) {
    for (const key of this.cache.keys()) {
      if (key.startsWith(namespace)) {
        this.cache.delete(key);
      }
    }
  }
}

module.exports = new CacheService();
