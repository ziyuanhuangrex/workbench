/**
 * Central session-expiry notification channel. A latched notification keeps a
 * burst of concurrent 401 responses from clearing state or prompting twice.
 * Explicit re-authentication resets the latch for the next session attempt.
 */
export function createSessionExpiryChannel() {
  const listeners = new Set()
  let notified = false

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    notify() {
      if (notified) return false
      notified = true
      listeners.forEach((listener) => listener())
      return true
    },
    reset() {
      notified = false
    },
  }
}

const sessionExpiryChannel = createSessionExpiryChannel()

export const subscribeSessionExpiry = sessionExpiryChannel.subscribe
export const notifySessionExpired = sessionExpiryChannel.notify
export const resetSessionExpiry = sessionExpiryChannel.reset
