import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { initMetaPixel, trackMetaPageView } from '../metaPixel';

/**
 * Runs the Meta Pixel: loads it once consent is given and sends one PageView per URL.
 * Renders nothing. Mounted inside the router in src/main.tsx.
 */
export const MetaPixelTracker: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    initMetaPixel();
  }, []);
  useEffect(() => {
    trackMetaPageView();
  }, [pathname]);
  useEffect(() => {
    const onConsent = () => {
      initMetaPixel();
      trackMetaPageView();
    };
    window.addEventListener('studio-consent-changed', onConsent);
    return () => window.removeEventListener('studio-consent-changed', onConsent);
  }, []);
  return null;
};
