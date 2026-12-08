/** Compile-time opt-in, never a URL, credential or sample path. Production is always off. */
export function isLocalSnapshotConfigured(): boolean {
  return (
    import.meta.env.DEV &&
    typeof __AUCTIS_LOCAL_SNAPSHOT__ !== 'undefined' &&
    __AUCTIS_LOCAL_SNAPSHOT__ &&
    location.protocol === 'http:' &&
    location.hostname === '127.0.0.1'
  );
}
