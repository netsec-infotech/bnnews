'use client';

import { useEffect, useState } from 'react';
import api from './api';

export type SiteLanguage = 'gu' | 'hi';

const STORAGE_KEY = 'bn_site_language';
const EVENT_NAME = 'bn-language-change';
const clientHiCache = new Map<string, string>();

// Micro-batch queue so multiple NewsCards on screen share one /translate/hindi request
let pendingTexts: string[] = [];
let pendingResolvers: Array<() => void> = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function enqueueHindiTranslation(text: string): Promise<string> {
  const clean = (text || '').trim();
  if (!clean) return Promise.resolve('');
  const hit = clientHiCache.get(clean);
  if (hit) return Promise.resolve(hit);

  return new Promise((resolve) => {
    if (!pendingTexts.includes(clean)) {
      pendingTexts.push(clean);
    }
    pendingResolvers.push(() => {
      resolve(clientHiCache.get(clean) || clean);
    });

    if (!flushTimer) {
      flushTimer = setTimeout(async () => {
        const batch = pendingTexts.splice(0, 35);
        const resolvers = pendingResolvers.splice(0);
        flushTimer = null;
        try {
          if (batch.length > 0) {
            const res = await api.post('/translate/hindi', { texts: batch });
            const arr: string[] = Array.isArray(res.data?.data) ? res.data.data : [];
            batch.forEach((orig, idx) => {
              if (arr[idx]) clientHiCache.set(orig, arr[idx]);
            });
          }
        } catch {
          // Graceful fallback to original Gujarati text
        } finally {
          resolvers.forEach((r) => r());
        }
      }, 60);
    }
  });
}

export function useSiteLanguage() {
  const [lang, setLangState] = useState<SiteLanguage>('gu');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SiteLanguage | null;
      if (saved === 'gu' || saved === 'hi') {
        setLangState(saved);
      }
    } catch {
      // Ignore SSR/storage restrictions
    }

    const onChange = (e: Event) => {
      const next = (e as CustomEvent<SiteLanguage>).detail;
      if (next === 'gu' || next === 'hi') {
        setLangState(next);
      }
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, []);

  const setLanguage = (next: SiteLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
      window.dispatchEvent(new CustomEvent<SiteLanguage>(EVENT_NAME, { detail: next }));
    } catch {
      // ignore
    }
  };

  return { lang, setLanguage };
}

export function useHindiText(text?: string | null): string {
  const { lang } = useSiteLanguage();
  const clean = (text || '').trim();
  const [translated, setTranslated] = useState<string>(clean);

  useEffect(() => {
    if (lang !== 'hi' || !clean) {
      setTranslated(clean);
      return;
    }
    const cached = clientHiCache.get(clean);
    if (cached) {
      setTranslated(cached);
      return;
    }
    let cancelled = false;
    enqueueHindiTranslation(clean).then((res) => {
      if (!cancelled) setTranslated(res);
    });
    return () => {
      cancelled = true;
    };
  }, [lang, clean]);

  return lang === 'hi' ? translated || clean : clean;
}
