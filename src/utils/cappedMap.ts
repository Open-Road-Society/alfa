/**
 * Sets a key on a session-long cache, then drops the oldest entries past `cap`.
 * A Map keeps insertion order, so its first key is the oldest. For the module-level
 * caches of photo shapes and sizes: one entry per photo seen, which on a phone
 * left running for days would otherwise only grow. Losing an old one only costs
 * reading that photo's shape again.
 */
export function setCapped<K, V>(map: Map<K, V>, key: K, value: V, cap = 3000): void {
  map.set(key, value);
  while (map.size > cap) {
    const oldest = map.keys().next();
    if (oldest.done) break;
    map.delete(oldest.value);
  }
}
