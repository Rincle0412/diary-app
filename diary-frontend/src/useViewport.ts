import { useEffect, useState } from 'react';

// 画面の大きさと向き。スマホ対応の判定はすべてここに集める。

// 縦向きのスマホ・小さめのタブレット（この向きでは本を表示せず、横向きにするよう案内する）
const PORTRAIT_HANDHELD_QUERY = '(orientation: portrait) and (max-width: 900px) and (pointer: coarse)';
// これより背の低い画面（スマホの横画面など）は、余白や部品を詰めて表示する
const COMPACT_MAX_HEIGHT = 500;

// タッチ操作の端末で、背の低い画面のとき（画面キーボードで入力欄が隠れてしまう状況）
export const isCompactTouchScreen = () =>
  window.innerHeight < COMPACT_MAX_HEIGHT && window.matchMedia('(pointer: coarse)').matches;

export type Viewport = {
  width: number;
  height: number;
  isCompact: boolean;
  isPortraitHandheld: boolean;
};

const read = (): Viewport => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  return {
    width,
    height,
    isCompact: height < COMPACT_MAX_HEIGHT,
    isPortraitHandheld: window.matchMedia(PORTRAIT_HANDHELD_QUERY).matches,
  };
};

export function useViewport(): Viewport {
  const [viewport, setViewport] = useState(read);

  useEffect(() => {
    const update = () => {
      const next = read();
      setViewport(prev =>
        prev.width === next.width && prev.height === next.height && prev.isPortraitHandheld === next.isPortraitHandheld ? prev : next);
    };
    const query = window.matchMedia(PORTRAIT_HANDHELD_QUERY);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    query.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      query.removeEventListener('change', update);
    };
  }, []);

  return viewport;
}

// Android の Chrome などでは、全画面表示にすると画面の向きを横に固定できる（iPhone の Safari は非対応）
type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> };

export const canLockLandscape = () =>
  typeof document !== 'undefined' && !!document.fullscreenEnabled &&
  typeof (screen.orientation as LockableOrientation | undefined)?.lock === 'function';

export async function enterLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await (screen.orientation as LockableOrientation).lock?.('landscape');
  } catch (err) {
    // 対応していない端末・ブラウザでは何もしない（縦向きの案内が表示されたままになる）
    console.warn('横向きの固定に失敗しました', err);
  }
}
