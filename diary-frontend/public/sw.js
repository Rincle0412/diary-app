// 日記録の Service Worker。
// ホーム画面に追加したアプリとして起動できるようにするためのもので、ファイルのキャッシュはしない
// （キャッシュすると、デプロイ後も古い画面が表示され続けることがあるため）。
// 画面の読み込み（ページ遷移）だけを仲介し、通信できないときは案内を表示する。
// Firestore などほかの通信には一切関わらない。

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const OFFLINE_HTML = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>日記録</title></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#1a0b07;color:#d4af37;font-family:serif;text-align:center">
<div><div style="font-size:1.4rem;margin-bottom:12px">通信できません</div>
<div style="color:#a67b5b;font-size:0.9rem;line-height:1.8">インターネットに接続してから、もう一度開いてください。</div></div>
</body></html>`;

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  );
});
