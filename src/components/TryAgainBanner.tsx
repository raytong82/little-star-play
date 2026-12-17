import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';

interface TryAgainBannerProps {
  visible: boolean;
  detailText?: string | null;
}

export const TryAgainBanner: React.FC<TryAgainBannerProps> = ({ visible, detailText }) => {
  const { lang } = useLanguage();

  if (!visible) return null;

  return (
    <div
      role="status"
      data-testid="try-again-banner"
      className="animate-pop-in inline-flex items-center justify-center gap-2 rounded-full bg-amber-100 border-4 border-amber-400 shadow-md px-5 py-2 text-amber-950 font-black text-lg sm:text-2xl shrink-0"
    >
      <span aria-hidden="true">💛</span>
      <span>{detailText ? `${detailText} · ${tUi('tryAgainShort', lang)}` : tUi('tryAgainShort', lang)}</span>
    </div>
  );
};
