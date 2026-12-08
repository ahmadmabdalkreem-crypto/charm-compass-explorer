const ALERT_STORAGE_KEY = "admin-order-alerts";

export function readAlertsEnabled(): boolean {
  try {
    return window.localStorage.getItem(ALERT_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function writeAlertsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(ALERT_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Private mode or a blocked storage API: alerts simply stay per-session.
  }
}

/** Order ids present now that were not part of the previous snapshot, oldest list order kept. */
export function collectNewOrderIds(known: ReadonlySet<string>, orders: ReadonlyArray<{ id: string }>): string[] {
  return orders.filter((order) => !known.has(order.id)).map((order) => order.id);
}

let audioContext: AudioContext | null = null;

/** Must run inside a user gesture so the browser allows later playback. */
export function primeAlertSound(): void {
  if (typeof window === "undefined") return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  audioContext ??= new Ctor();
  void audioContext.resume().catch(() => undefined);
}

/** Two short tones; silently no-ops where audio is unavailable. */
export function playAlertSound(): void {
  if (typeof window === "undefined" || !audioContext) return;
  try {
    const context = audioContext;
    const now = context.currentTime;
    [880, 1174.7].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * 0.16;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.15);
    });
  } catch {
    // Ignore audio failures; the toast still informs the admin.
  }
}

export function browserNotificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!browserNotificationsSupported()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string): void {
  if (!browserNotificationsSupported() || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, tag: "new-order", icon: "/favicon.ico" });
  } catch {
    // Some browsers require a service worker; the toast covers that case.
  }
}
