import { canLockLandscape, enterLandscapeFullscreen, useViewport } from './useViewport';

// スマホを縦向きで持っているときに、アプリの上に重ねて表示する案内。
// アプリ自体は裏で動いたままなので、横向きに戻せば入力途中の内容もそのまま残る。
export default function RotateDeviceNotice() {
  const { isPortraitHandheld } = useViewport();
  if (!isPortraitHandheld) return null;

  return (
    <div
      role="alertdialog"
      aria-label="端末を横向きにしてください"
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: '#1a0b07',
        backgroundImage: 'radial-gradient(circle at 50% 40%, #3a1c15 0%, #1a0b07 70%)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: '28px', padding: '24px', boxSizing: 'border-box', textAlign: 'center', fontFamily: 'serif',
      }}
    >
      <style>{`
        @keyframes rotate-hint { 0%, 25% { transform: rotate(0deg); } 55%, 80% { transform: rotate(-90deg); } 100% { transform: rotate(0deg); } }
      `}</style>
      <div
        aria-hidden="true"
        style={{
          width: '56px', height: '96px', border: '3px solid #d4af37', borderRadius: '10px', position: 'relative',
          animation: 'rotate-hint 2.6s ease-in-out infinite',
        }}
      >
        <div style={{ position: 'absolute', bottom: '6px', left: '50%', width: '14px', height: '3px', marginLeft: '-7px', borderRadius: '2px', backgroundColor: '#d4af37' }} />
      </div>
      <div style={{ color: '#d4af37', fontSize: '1.3rem', textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>端末を横向きにしてください</div>
      <div style={{ color: '#a67b5b', fontSize: '0.9rem', lineHeight: 1.8 }}>
        日記録は、見開きの本として<br />横向きの画面で表示します。
      </div>
      {canLockLandscape() && (
        <button
          onClick={enterLandscapeFullscreen}
          style={{ background: 'transparent', border: '1px solid rgba(166,123,91,0.6)', color: '#d4af37', fontFamily: 'serif', fontSize: '1rem', padding: '10px 22px', cursor: 'pointer' }}
        >◆ 全画面・横向きで開く</button>
      )}
    </div>
  );
}
