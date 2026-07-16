import Dexie from 'dexie';

// ── Database definition ─────────────────────────────────────────────────────
const db = new Dexie('ServiceMarketDB');

// v1 → v2: Add notifications + avis_drafts tables
db.version(1).stores({
  reservations: 'id, service_id, date_res, statut',
  messages: 'id, conversation_id, timestamp',
  categories: 'id, nom',
  services: 'id, nom, prix',
  pendingActions: '++id, type, url, data, timestamp',
});

db.version(2).stores({
  reservations: 'id, service_id, date_res, statut, cached_at',
  messages: 'id, conversation_id, timestamp, cached_at',
  categories: 'id, nom, cached_at',
  services: 'id, nom, prix, cached_at',
  pendingActions: '++id, type, url, data, timestamp',
  // NEW tables
  notifications: '++id, user_id, notif_type, created_at, read',
  avis_drafts: '++id, reservation_id, note, contenu, saved_at',
  stats_cache: 'key, data, cached_at',
});

// ─── Generic helpers ────────────────────────────────────────────────────────

/**
 * Cache items in a Dexie table with a timestamp.
 * Uses bulkPut to upsert (insert or replace).
 */
export async function cacheItems(tableName, items) {
  try {
    if (!db[tableName]) return;
    const now = Date.now();
    const list = (Array.isArray(items) ? items : [items]).map(item => ({
      ...item,
      cached_at: now,
    }));
    if (list.length === 0) return;
    await db[tableName].bulkPut(list);
  } catch (error) {
    console.error(`[OfflineDB] Cache put error in ${tableName}:`, error);
  }
}

/**
 * Retrieve cached items from a Dexie table with optional filter.
 * @param {string} tableName
 * @param {Function|null} filterFn  — optional filter predicate
 * @param {number|null}   maxAgeMs  — if set, discard items older than maxAgeMs
 */
export async function getCachedItems(tableName, filterFn, maxAgeMs = null) {
  try {
    if (!db[tableName]) return [];
    let all = await db[tableName].toArray();
    if (maxAgeMs !== null) {
      const threshold = Date.now() - maxAgeMs;
      all = all.filter(item => !item.cached_at || item.cached_at >= threshold);
    }
    return filterFn ? all.filter(filterFn) : all;
  } catch (error) {
    console.error(`[OfflineDB] Cache read error in ${tableName}:`, error);
    return [];
  }
}

/**
 * Clear stale items older than maxAgeMs from a table.
 */
export async function evictStaleItems(tableName, maxAgeMs) {
  try {
    if (!db[tableName]) return;
    const threshold = Date.now() - maxAgeMs;
    await db[tableName]
      .where('cached_at')
      .below(threshold)
      .delete();
  } catch (error) {
    console.error(`[OfflineDB] Eviction error in ${tableName}:`, error);
  }
}

// ─── Pending Actions ────────────────────────────────────────────────────────

/**
 * Queue a pending action to be synchronized later when online.
 */
export async function queuePendingAction(type, url, data, method = 'post') {
  try {
    await db.pendingActions.add({
      type,
      url,
      data,
      method,
      timestamp: Date.now(),
    });
    console.log(`[OfflineDB] Action queued: ${type} → ${url}`);
    // Tell the SW to schedule a Background Sync if supported
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      const reg = await navigator.serviceWorker.ready;
      await reg.sync.register('sync-pending-actions');
    }
  } catch (error) {
    console.error('[OfflineDB] Error queuing action:', error);
  }
}

// ─── Notifications cache ────────────────────────────────────────────────────

/**
 * Save a notification locally (useful for offline browsing of history).
 */
export async function cacheNotification(notification) {
  try {
    await db.notifications.add({
      ...notification,
      read: false,
      created_at: Date.now(),
    });
  } catch (error) {
    console.error('[OfflineDB] Error caching notification:', error);
  }
}

export async function getUnreadNotificationsCount() {
  try {
    return await db.notifications.where('read').equals(0).count();
  } catch {
    return 0;
  }
}

// ─── Avis drafts ────────────────────────────────────────────────────────────

/**
 * Save an evaluation draft locally so it can be submitted when back online.
 */
export async function saveAvisDraft(reservationId, note, contenu) {
  try {
    // Upsert: remove previous draft for same reservation
    await db.avis_drafts
      .where('reservation_id')
      .equals(reservationId)
      .delete();
    await db.avis_drafts.add({
      reservation_id: reservationId,
      note,
      contenu,
      saved_at: Date.now(),
    });
    console.log(`[OfflineDB] Avis draft saved for reservation ${reservationId}`);
  } catch (error) {
    console.error('[OfflineDB] Error saving avis draft:', error);
  }
}

export async function getAvisDraft(reservationId) {
  try {
    return await db.avis_drafts
      .where('reservation_id')
      .equals(reservationId)
      .first();
  } catch {
    return null;
  }
}

export async function deleteAvisDraft(reservationId) {
  try {
    await db.avis_drafts
      .where('reservation_id')
      .equals(reservationId)
      .delete();
  } catch (error) {
    console.error('[OfflineDB] Error deleting avis draft:', error);
  }
}

// ─── Stats / generic key-value cache ────────────────────────────────────────

export async function cacheKeyValue(key, data) {
  try {
    await db.stats_cache.put({ key, data, cached_at: Date.now() });
  } catch (error) {
    console.error('[OfflineDB] Error caching key-value:', error);
  }
}

export async function getCachedKeyValue(key, maxAgeMs = 10 * 60 * 1000) {
  try {
    const entry = await db.stats_cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.cached_at > maxAgeMs) return null;
    return entry.data;
  } catch {
    return null;
  }
}

export default db;
