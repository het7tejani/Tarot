/*
 * Meta (Facebook/Instagram) Pixel for The Psychic Studio.
 *
 * The pixel is off until META_PIXEL_ID in src/data/metaPixelConfig.ts holds a real
 * Pixel ID. With that value empty no script is downloaded, no cookie is set and no
 * event leaves the browser.
 *
 * Consent: the pixel waits for the same Accept choice as Google Analytics and
 * Microsoft Clarity (see /studio-consent.js). Nothing loads before Accept.
 * Owner pages (admin, orders, cms, preview/test checkout) and the internal=1 opt-out
 * are excluded. The live checkout is deliberately included, because InitiateCheckout and
 * Purchase happen there; only value, currency and content ids are sent, never personal data.
 *
 * Events: PageView (initial load and every route change), ViewContent on a reading
 * and on a pact, InitiateCheckout when the Razorpay window opens, Purchase when the
 * checkout page shows the order as paid. No personal data is sent to Meta: no name,
 * no email, no question, no date of birth.
 */
import { META_PIXEL_ID } from './data/metaPixelConfig';

type MetaParam = string | number | boolean | string[] | undefined;
export type MetaParams = Record<string, MetaParam>;

const CONSENT_KEY = 'psychic-studio-clarity-consent-v1';
const INTERNAL_KEY = 'psychic-studio-internal';
const PRIVATE_PATH = /^\/(admin|cms|boundary-preview-test|orders|orders-test|orders-preview|checkout-preview|checkout-test)(\/|$)/;

type Fbq = ((...args: unknown[]) => void) & {
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
  callMethod?: (...args: unknown[]) => void;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

let installed = false;
let lastPageKey = '';

function pixelId(): string {
  const id = (META_PIXEL_ID || '').trim();
  return /^\d{10,20}$/.test(id) ? id : '';
}

/** True when a real Pixel ID is configured. Nothing else turns the pixel on. */
export function metaPixelConfigured(): boolean {
  return pixelId() !== '';
}

function isPrivate(): boolean {
  try {
    if (window.localStorage.getItem(INTERNAL_KEY) === '1') return true;
  } catch {
    /* storage unavailable */
  }
  return PRIVATE_PATH.test(window.location.pathname);
}

function hasConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}

function installStub() {
  if (window.fbq) return;
  const stub = function (...args: unknown[]) {
    if (stub.callMethod) stub.callMethod.apply(stub, args);
    else stub.queue!.push(args);
  } as Fbq;
  stub.queue = [];
  stub.loaded = true;
  stub.version = '2.0';
  window.fbq = stub;
  window._fbq = stub;
}

/**
 * Loads fbevents.js and sends the first PageView. Safe to call more than once.
 * Returns true only when the pixel is actually running.
 */
export function initMetaPixel(): boolean {
  try {
    const id = pixelId();
    if (!id || installed || isPrivate() || !hasConsent()) return false;
    installed = true;
    installStub();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
    window.fbq!('init', id);
    lastPageKey = window.location.pathname + window.location.search;
    window.fbq!('track', 'PageView');
    return true;
  } catch {
    return false;
  }
}

/** Sends one standard event. Returns true only when it was handed to the pixel. */
export function trackMeta(event: string, params: MetaParams = {}, eventId?: string): boolean {
  try {
    if (!pixelId() || isPrivate()) return false;
    if (!installed && !initMetaPixel()) return false;
    const fbq = window.fbq;
    if (!fbq) return false;
    if (eventId) fbq('track', event, params, { eventID: eventId });
    else fbq('track', event, params);
    return true;
  } catch {
    return false;
  }
}

/** One PageView per URL. The first one is sent by initMetaPixel. */
export function trackMetaPageView(): void {
  try {
    if (!pixelId() || isPrivate()) return;
    if (!installed && !initMetaPixel()) return;
    const key = window.location.pathname + window.location.search;
    if (key === lastPageKey) return;
    lastPageKey = key;
    window.fbq?.('track', 'PageView');
  } catch {
    /* analytics must never interrupt the visit */
  }
}

function once(storage: 'session' | 'local', key: string, run: () => boolean): boolean {
  let store: Storage;
  try {
    store = storage === 'local' ? window.localStorage : window.sessionStorage;
    if (store.getItem(key) === '1') return false;
  } catch {
    return run();
  }
  const fired = run();
  if (fired) {
    try {
      store.setItem(key, '1');
    } catch {
      /* storage unavailable */
    }
  }
  return fired;
}

/** Once per order: the buyer can reopen the payment window several times. */
export function trackMetaInitiateCheckout(orderId: string, params: MetaParams): boolean {
  if (!orderId) return false;
  return once('session', 'ps-meta-ic-' + orderId, () => trackMeta('InitiateCheckout', params, orderId + '-ic'));
}

/**
 * Once per order, for good: the paid state stays readable for 30 days, so a reload or
 * a return visit must not count the same sale twice. The event ID is the order ID, so
 * a future server-side Purchase (Conversions API) for the same order deduplicates.
 */
export function trackMetaPurchase(orderId: string, params: MetaParams): boolean {
  if (!orderId) return false;
  return once('local', 'ps-meta-purchase-' + orderId, () => trackMeta('Purchase', params, orderId));
}
