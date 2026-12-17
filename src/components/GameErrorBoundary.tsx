import React from 'react';
import { Home, RefreshCw } from 'lucide-react';
import { Language, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from './Mascots';
import { playPop } from '../audio/sfx';

interface GameErrorBoundaryProps {
  mascot: MascotId;
  lang: Language;
  resetKey: string;
  onGoHome: () => void;
  children: React.ReactNode;
}

interface GameErrorBoundaryState {
  hasError: boolean;
}

export class GameErrorBoundary extends React.Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  state: GameErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GameErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: GameErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { mascot, lang, onGoHome } = this.props;

    return (
      <div className="flex flex-col items-center justify-center h-full w-full p-6 text-center">
        <div className="animate-pop-in w-full max-w-md rounded-[2rem] bg-white/95 border-4 border-amber-300 shadow-xl p-6 flex flex-col items-center gap-4">
          <MascotSvg id={mascot} mood="encourage" size={96} />
          <div className="text-lg sm:text-xl font-black text-slate-800">
            {tUi('tryAgainShort', lang)}
          </div>
          <div className="grid grid-cols-2 gap-3 w-full">
            <button
              type="button"
              onClick={() => {
                playPop(2);
                this.setState({ hasError: false });
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black py-3 px-4 border-3 border-emerald-500 cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" />
              <span>{tUi('retryBtn', lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPop(0);
                onGoHome();
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-sky-400 hover:bg-sky-300 text-white font-black py-3 px-4 border-3 border-sky-500 cursor-pointer"
            >
              <Home className="w-5 h-5" />
              <span>{tUi('backToMain', lang)}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
