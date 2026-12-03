import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import RotateDeviceNotice from './RotateDeviceNotice.tsx'
import InputSheet from './InputSheet.tsx'

// ホーム画面に追加してアプリとして起動できるよう、公開版でだけ Service Worker を登録する
// （開発中に登録すると、ファイルを変えても反映されないように見えることがあるため）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => console.warn('Service Worker の登録に失敗しました', err))
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <InputSheet />
    <RotateDeviceNotice />
  </StrictMode>,
)
