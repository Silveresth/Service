import api from '../api/axios';
import db from './offlineDb';

let isSyncing = false;

/**
 * Synchronize all queued actions with the backend.
 * Supports toast notifications or fallback to log.
 */
export async function syncPendingActions(showToastFn = console.log) {
  if (isSyncing || !navigator.onLine) return;
  
  const pending = await db.pendingActions.orderBy('id').toArray();
  if (pending.length === 0) return;
  
  isSyncing = true;
  console.log(`[SyncManager] Found ${pending.length} pending actions to sync.`);
  
  for (const action of pending) {
    try {
      // Re-run the API request with the correct HTTP method stored
      const method = (action.method || 'post').toLowerCase();
      
      const response = await api[method](action.url, action.data);
      
      if (response.status >= 200 && response.status < 300) {
        // Success: remove action from queue
        await db.pendingActions.delete(action.id);
        console.log(`[SyncManager] Action synced successfully: ${action.type}`);
        
        // Notify UI dynamically depending on type
        if (action.type === 'create_reservation') {
          showToastFn('Votre réservation hors-ligne a été enregistrée avec succès !');
          window.dispatchEvent(new CustomEvent('offline_sync_completed', { 
            detail: { type: 'reservation', data: response.data } 
          }));
        } else if (action.type === 'send_message') {
          window.dispatchEvent(new CustomEvent('offline_sync_completed', { 
            detail: { type: 'chat', data: response.data } 
          }));
        } else if (action.type === 'create_evaluation') {
          showToastFn('Votre avis hors-ligne a été publié !');
          // Supprimer le brouillon local d'avis s'il existait
          if (action.data?.reservation) {
            const { deleteAvisDraft } = await import('./offlineDb');
            await deleteAvisDraft(action.data.reservation);
          }
          window.dispatchEvent(new CustomEvent('offline_sync_completed', { 
            detail: { type: 'evaluation', data: response.data } 
          }));
        }
      }
    } catch (error) {
      const status = error.response?.status;
      
      if (status && status >= 400 && status < 500) {
        // Validation error / client error: repeating will not solve it. Remove it but log.
        console.warn(`[SyncManager] Discarding invalid action due to client error ${status}:`, error);
        await db.pendingActions.delete(action.id);
      } else {
        // Network error or server error (500): stop syncing, keep remaining actions for later
        console.error('[SyncManager] Network/Server error during sync, halting queue:', error);
        break;
      }
    }
  }
  
  isSyncing = false;
}

// Register global listeners
if (typeof window !== 'undefined') {
  // Listen for recovery of network connection
  window.addEventListener('online', () => {
    console.log('[SyncManager] Browser is online, triggering synchronization...');
    // We delay slightly to allow network stack to fully initialize
    setTimeout(() => {
      syncPendingActions();
    }, 2000);
  });

  // Listen for messages from the service worker (PWA background sync triggers)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'BACKGROUND_SYNC_TRIGGER') {
        console.log('[SyncManager] Background sync trigger received from Service Worker.');
        syncPendingActions();
      }
    });
  }
}
