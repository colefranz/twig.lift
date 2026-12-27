'use client';

import { useSyncExternalStore } from 'react';

const DISPLAY_MODE_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: fullscreen)',
  '(display-mode: minimal-ui)',
] as const;

const IOS_USER_AGENT = /iPad|iPhone|iPod/;
const ANDROID_USER_AGENT = /Android/i;

export function isIos(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const navigator = window.navigator;
  return (
    IOS_USER_AGENT.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isIosStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const navigator = window.navigator;
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (isIos() && window.matchMedia('(display-mode: standalone)').matches)
  );
}

export function isMobile(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return isIos() || ANDROID_USER_AGENT.test(window.navigator.userAgent);
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return (
    isIosStandalone() ||
    DISPLAY_MODE_QUERIES.some((query) => window.matchMedia(query).matches)
  );
}

function subscribe(callback: () => void): () => void {
  const queries = DISPLAY_MODE_QUERIES.map((query) => window.matchMedia(query));

  for (const query of queries) {
    query.addEventListener('change', callback);
  }
  window.addEventListener('appinstalled', callback);

  return () => {
    for (const query of queries) {
      query.removeEventListener('change', callback);
    }
    window.removeEventListener('appinstalled', callback);
  };
}

const subscribeNoop = () => () => {};

export function useIsStandalone(): boolean {
  return useSyncExternalStore(subscribe, isStandalone, () => false);
}

export function useIsIos(): boolean {
  return useSyncExternalStore(subscribeNoop, isIos, () => false);
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribeNoop, isMobile, () => false);
}
