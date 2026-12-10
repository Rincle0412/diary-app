import { useRef } from 'react';
import type React from 'react';

// 指に追従してページをめくるためのタッチ操作。
// ライブラリ標準のタッチ処理（useMouseEvents）は、本の拡大（transform: scale）を考慮せず、
// 触れた位置へページの角を瞬間移動させるため、指の動きをここで変換してから描画処理（fold）に渡す。

type Point = { x: number; y: number };
export type FlipDirection = 'forward' | 'back';

type PageFlipApi = {
  getFlipController(): {
    start(pos: Point): boolean;
    fold(pos: Point): void;
    stopMove(): void;
    getCalculation(): { getPosition(): Point } | null;
  };
  getBoundsRect(): { left: number; top: number; width: number; height: number; pageWidth: number };
  getUI(): { getDistElement(): HTMLElement };
  getSettings(): { flippingTime: number; drawShadow: boolean; maxShadowOpacity: number };
};

type Gesture = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  phase: 'pending' | 'cover' | 'fold';
  direction: FlipDirection | null;
  // 以下は phase === 'fold' のときだけ使う
  flip: PageFlipApi | null;
  gain: number;
  edgeX: number;
  cornerBottom: boolean;
  lastPos: Point | null;
  lastClientX: number;
  lastMoveTime: number;
  velocityX: number; // 画面上の速度（px/ms）
};

const SLOP_PX = 10; // これより小さい動きはタップとして扱う
const COVER_SWIPE_PX = 40; // 表紙を開閉するのに必要なスワイプ距離
const FLICK_PX_PER_MS = 0.5; // これより速く払って離したら、位置に関係なくその方向へめくる
const FLICK_MAX_IDLE_MS = 80; // 指を止めてから離した場合はフリックとして扱わない
const FLICK_FINISH_MS = 90;
const RELEASE_FLIPPING_TIME = 1000; // ライブラリの設定値。実際の時間は残りの移動距離に比例する
const FOLD_SHADOW_OPACITY = 0.5;
const LIFT_RATIO = 0.1; // めくっている途中で角を持ち上げる量（ページの高さに対する比率）

const INTERACTIVE_SELECTOR = 'input, textarea, select, button, a, [contenteditable="true"]';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const enableFoldShadow = (flip: PageFlipApi) => {
  const settings = flip.getSettings();
  settings.drawShadow = true;
  settings.maxShadowOpacity = FOLD_SHADOW_OPACITY;
};

export function useBookTouchFlip({ getPageFlip, isBusy, setBusy, getCoverAction, onCoverSwipe }: {
  getPageFlip: () => PageFlipApi | null | undefined;
  isBusy: () => boolean;
  setBusy: (busy: boolean) => void;
  // 指定の方向にめくるとき、表紙の開閉になるか（cover）、それ以上めくれないか（none）、通常のページか（page）
  getCoverAction: (direction: FlipDirection) => 'page' | 'cover' | 'none';
  onCoverSwipe: (direction: FlipDirection, e: React.PointerEvent) => void;
}) {
  const gestureRef = useRef<Gesture | null>(null);
  const suppressClickRef = useRef(false);

  // 画面上の座標を、拡大前の本の座標に変換する
  const toBookCoords = (flip: PageFlipApi, clientX: number, clientY: number): Point => {
    const el = flip.getUI().getDistElement();
    const rect = el.getBoundingClientRect();
    const scale = el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1;
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  };

  // 指の位置から、めくっているページの角の位置を求める
  const cornerPosition = (g: Gesture, clientX: number, clientY: number): Point => {
    const flip = g.flip!;
    const rect = flip.getBoundsRect();
    const finger = toBookCoords(flip, clientX, clientY);
    const start = toBookCoords(flip, g.startClientX, g.startClientY);
    const dx = finger.x - start.x;
    const dy = finger.y - start.y;

    const x = clamp(g.edgeX + dx * g.gain, rect.left, rect.left + rect.width);
    const progress = clamp(Math.abs(x - g.edgeX) / rect.width, 0, 1);
    const lift = Math.sin(Math.PI * progress) * rect.height * LIFT_RATIO;
    const y = g.cornerBottom
      ? rect.top + rect.height - lift + dy * 0.35
      : rect.top + lift + dy * 0.35;

    return { x, y: clamp(y, rect.top, rect.top + rect.height) };
  };

  const beginFold = (g: Gesture, direction: FlipDirection, flip: PageFlipApi): boolean => {
    const rect = flip.getBoundsRect();
    const start = toBookCoords(flip, g.startClientX, g.startClientY);
    const spineX = rect.left + rect.pageWidth;

    // ページは背を軸に回転するので、背から遠い場所をつかむほど指とページの端が一致する。
    // 背の近くや反対側のページをつかんだときは、倍率を抑えて急に動きすぎないようにする。
    const isGrabbingTurningPage = direction === 'forward' ? start.x > spineX : start.x < spineX;
    const grabDistance = isGrabbingTurningPage
      ? Math.max(Math.abs(start.x - spineX), rect.pageWidth * 0.35)
      : rect.pageWidth * 0.4;

    g.flip = flip;
    g.direction = direction;
    g.gain = rect.pageWidth / grabDistance;
    g.edgeX = direction === 'forward' ? rect.left + rect.width : rect.left;
    g.cornerBottom = start.y >= rect.top + rect.height / 2;

    const settings = flip.getSettings();
    settings.flippingTime = RELEASE_FLIPPING_TIME;
    enableFoldShadow(flip);

    const startCorner = { x: g.edgeX + (direction === 'forward' ? -1 : 1), y: g.cornerBottom ? rect.top + rect.height - 1 : rect.top + 1 };
    if (!flip.getFlipController().start(startCorner)) {
      settings.drawShadow = false;
      return false;
    }
    setBusy(true);
    g.phase = 'fold';
    return true;
  };

  const release = (g: Gesture, useFlick: boolean) => {
    const flip = g.flip!;
    // めくっている途中で本が作り直された場合（他の著者の記録追加など）は、古い本を操作しない
    if (flip !== getPageFlip()) { setBusy(false); return; }

    const controller = flip.getFlipController();
    const calc = controller.getCalculation();
    if (!calc) { flip.getSettings().drawShadow = false; setBusy(false); return; }

    const isPastSpine = calc.getPosition().x <= 0;
    let shouldTurn = isPastSpine;
    const isRecent = performance.now() - g.lastMoveTime < FLICK_MAX_IDLE_MS;
    if (useFlick && isRecent && Math.abs(g.velocityX) > FLICK_PX_PER_MS) {
      shouldTurn = (g.velocityX < 0) === (g.direction === 'forward');
    }

    if (shouldTurn === isPastSpine || !g.lastPos) {
      controller.stopMove();
      return;
    }

    // フリックの向きと現在の位置が食い違うときは、背を越えるところまで短く動かしてから手を離す
    const rect = flip.getBoundsRect();
    const spineX = rect.left + rect.pageWidth;
    const towardFarSide = g.direction === 'forward' ? -2 : 2;
    const targetX = spineX + (shouldTurn ? towardFarSide : -towardFarSide);
    const from = g.lastPos;
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / FLICK_FINISH_MS);
      controller.fold({ x: from.x + (targetX - from.x) * t, y: from.y });
      if (t < 1) requestAnimationFrame(step);
      else controller.stopMove();
    };
    requestAnimationFrame(step);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse') return;
    if (!e.isPrimary) {
      // 2本目の指が触れたら、拡大などの操作とみなしてめくり始めない
      if (gestureRef.current?.phase === 'pending') gestureRef.current = null;
      return;
    }
    suppressClickRef.current = false;
    if (gestureRef.current || isBusy()) return;
    if ((e.target as HTMLElement).closest(INTERACTIVE_SELECTOR)) return;

    gestureRef.current = {
      pointerId: e.pointerId, startClientX: e.clientX, startClientY: e.clientY,
      phase: 'pending', direction: null, flip: null, gain: 1, edgeX: 0, cornerBottom: false,
      lastPos: null, lastClientX: e.clientX, lastMoveTime: performance.now(), velocityX: 0,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    if (g.phase === 'pending') {
      const dx = e.clientX - g.startClientX;
      const dy = e.clientY - g.startClientY;
      if (Math.hypot(dx, dy) < SLOP_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) { gestureRef.current = null; return; } // 縦の動きはスクロールに任せる

      const direction: FlipDirection = dx < 0 ? 'forward' : 'back';
      const action = getCoverAction(direction);
      const flip = getPageFlip();
      if (action === 'none' || !flip || isBusy()) { gestureRef.current = null; return; }

      if (action === 'cover') {
        g.phase = 'cover';
        g.direction = direction;
      } else if (!beginFold(g, direction, flip)) {
        gestureRef.current = null;
        return;
      }
      suppressClickRef.current = true;
      // 指の下の要素が再描画で置き換えられても、指の動きを受け取り続ける
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    if (g.phase === 'fold') {
      const now = performance.now();
      const elapsed = now - g.lastMoveTime;
      if (elapsed > 0) {
        const velocity = (e.clientX - g.lastClientX) / elapsed;
        g.velocityX = g.velocityX * 0.5 + velocity * 0.5;
      }
      g.lastClientX = e.clientX;
      g.lastMoveTime = now;

      g.lastPos = cornerPosition(g, e.clientX, e.clientY);
      g.flip!.getFlipController().fold(g.lastPos);
    }
  };

  const finish = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;

    if (g.phase === 'fold') {
      release(g, !cancelled);
    } else if (g.phase === 'cover' && !cancelled) {
      const dx = e.clientX - g.startClientX;
      const isSameDirection = (dx < 0) === (g.direction === 'forward');
      if (isSameDirection && Math.abs(dx) >= COVER_SWIPE_PX) onCoverSwipe(g.direction!, e);
    }
  };

  return {
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => finish(e, false),
      onPointerCancel: (e: React.PointerEvent<HTMLElement>) => finish(e, true),
      // ページをめくった指を離したときに、指の下の項目がクリックされないようにする
      onClickCapture: (e: React.MouseEvent<HTMLElement>) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          e.stopPropagation();
          e.preventDefault();
        }
      },
    },
    // 1ページずつめくるとき（矢印ボタン）にも、指でめくるときと同じ影を付ける
    enableFoldShadow: () => {
      const flip = getPageFlip();
      if (flip) enableFoldShadow(flip);
    },
    // めくり終わって本が静止したときに呼ぶ（遠くへ飛ぶときや表紙の開閉には影を付けない）
    onBookSettled: () => {
      const settings = getPageFlip()?.getSettings();
      if (settings) settings.drawShadow = false;
    },
  };
}
