import React, { useEffect, useState, useRef } from 'react';
import HTMLFlipBook from 'react-pageflip';

const formatDate = (date: Date) => {
  if (isNaN(date.getTime())) return '';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};

const formatDateTime = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// --- 1ページ分のUIコンポーネント ---
const Page = React.forwardRef<HTMLDivElement, { 
  title?: string; number?: string; pageIndex: number; currentPage: number; 
  isFlipping: boolean; isLeather?: boolean; keepTextVisible?: boolean; 
  children?: React.ReactNode 
}>((props, ref) => {
  
  const isActive = props.pageIndex === props.currentPage || props.pageIndex === props.currentPage + 1;
  const shouldBeVisible = props.keepTextVisible ? isActive : (isActive && !props.isFlipping);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    if (shouldBeVisible) {
      const timer = setTimeout(() => setShowText(true), 100);
      return () => clearTimeout(timer);
    } else {
      setShowText(false);
    }
  }, [shouldBeVisible]);

  const bgStyle = props.isLeather ? {
    backgroundColor: '#2c140d', backgroundImage: 'radial-gradient(circle at 50% 50%, #3a1c15 0%, #1a0b07 100%)',
    boxShadow: 'inset 0 0 60px rgba(0,0,0,0.8), inset 0 0 10px rgba(0,0,0,0.6)', color: '#d4af37', border: '2px solid #0a0402',
  } : {
    backgroundColor: '#f0e6d2', backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(210, 198, 166, 0.1) 0%, rgba(210, 198, 166, 0) 100%)',
    boxShadow: 'inset 0 0 40px rgba(139, 69, 19, 0.2)', color: '#2c1e16', border: 'none',
  };

  return (
    <div className="page" ref={ref}>
      <div style={{ ...bgStyle, width: '100%', height: '100%', padding: '40px 40px', boxSizing: 'border-box', position: 'relative' }}>
        <div style={{ overflow: 'hidden', height: '100%', opacity: showText ? 1 : 0, transition: showText ? 'opacity 1.5s ease-in-out 0.2s' : 'opacity 0.6s ease-in-out 0s' }}>
          <div className="page-content-wrapper" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: props.isLeather ? 'center' : 'flex-start', alignItems: props.isLeather ? 'center' : 'stretch', textAlign: props.isLeather ? 'center' : 'left', opacity: 1, filter: 'blur(0px)', transform: 'scale(1)', transition: 'all 1.5s cubic-bezier(0.25, 1, 0.5, 1)' }}>
            {props.title && <h2 style={{ color: props.isLeather ? '#d4af37' : '#3a1c15', borderBottom: props.isLeather ? 'none' : '2px solid #a67b5b', paddingBottom: '8px', marginTop: 0, fontSize: props.isLeather ? '2rem' : '1.5rem', fontFamily: 'serif', textShadow: props.isLeather ? '2px 2px 4px rgba(0,0,0,0.8)' : 'none' }}>{props.title}</h2>}
            {props.children && <div style={{ color: props.isLeather ? '#a67b5b' : '#2c1e16', lineHeight: '2', fontSize: '1.05rem', whiteSpace: 'pre-wrap', fontFamily: 'serif', margin: 0, paddingTop: props.isLeather ? '20px' : '16px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>{props.children}</div>}
          </div>
        </div>
        {props.number && <div style={{ position: 'absolute', bottom: '15px', right: '40px', color: '#a67b5b', fontSize: '0.9rem', fontFamily: 'serif' }}>{props.number}</div>}
      </div>
    </div>
  );
});

const ProfileContent = ({ initialProfile, onUpdate }: { initialProfile: any, onUpdate: (newData: any) => void }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempData, setTempData] = useState({ name: initialProfile.name, bio: initialProfile.bio });

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!tempData.name.trim()) { alert("真名を失うことは許されない。"); return; }
    try {
      const res = await fetch('http://localhost:5000/api/user', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: tempData.name, bio: tempData.bio })
      });
      if (res.ok) {
        onUpdate({ ...initialProfile, name: tempData.name, bio: tempData.bio });
        setIsEditing(false);
      }
    } catch (err) { console.error(err); }
  };

  if (!isEditing) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ marginBottom: '15px' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '5px' }}>ユーザー名</div>
          <div style={{ fontSize: '1.2rem', color: '#3a1c15' }}>{initialProfile.name}</div>
        </div>
        <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '8px' }}>自己紹介</div>
          <div style={{ fontSize: '0.95rem', color: '#3a1c15', lineHeight: '1.8', whiteSpace: 'pre-wrap', flexGrow: 1 }}>{initialProfile.bio}</div>
        </div>
        <div style={{ textAlign: 'right', marginTop: '10px' }}>
          <button onClick={(e) => { e.stopPropagation(); setIsEditing(true); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.9rem', cursor: 'pointer' }}>◆ 契約を書き換える</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ marginBottom: '15px' }}>
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '5px' }}>ユーザー名</div>
        <input type="text" value={tempData.name} maxLength={50} onChange={e => setTempData({...tempData, name: e.target.value})} style={{ width: '100%', background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '1.2rem', fontFamily: 'serif', outline: 'none' }} />
      </div>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '8px' }}>自己紹介</div>
        <textarea value={tempData.bio} maxLength={200} onChange={e => setTempData({...tempData, bio: e.target.value})} style={{ width: '100%', flexGrow: 1, background: 'rgba(255,255,255,0.2)', border: '1px dashed rgba(166,123,91,0.5)', color: '#3a1c15', fontSize: '0.95rem', fontFamily: 'serif', lineHeight: '1.8', outline: 'none', resize: 'none', padding: '8px' }} />
        <div style={{ position: 'absolute', bottom: '-20px', right: '0', fontSize: '0.75rem', color: '#a67b5b' }}>{tempData.bio.length} / 200</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '15px', marginTop: '25px' }}>
        <button onClick={(e) => { e.stopPropagation(); setIsEditing(false); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', cursor: 'pointer' }}>破棄</button>
        <button onClick={handleSave} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', padding: '4px 12px', cursor: 'pointer' }}>刻む</button>
      </div>
    </div>
  );
};

// --- メインのアプリケーション ---
function App() {
  const [currentPage, setCurrentPage] = useState(0);
  const [bookState, setBookState] = useState('read');
  const [isZoomed, setIsZoomed] = useState(false);
  const [entries, setEntries] = useState<any[]>([]);
  
  const [userProfile, setUserProfile] = useState({ name: "詠唱中...", bio: "魔導書と交信中...", createdAt: "..." });
  
  // ★ プロフィール編集用のステート
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileData, setEditProfileData] = useState({ name: "", bio: "" });

  const [isLoading, setIsLoading] = useState(true);
  const [isJumping, setIsJumping] = useState(false);
  
  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const bookRef = useRef(null); 
  
  const isAnimating = useRef(false);
  const targetPageRef = useRef<number | null>(null);
  const pendingUpdateRef = useRef<boolean>(false);

  const flipCountRef = useRef(0);
  const maxFlipsRef = useRef(0);

  const fetchEntries = () => {
    return fetch('http://localhost:5000/api/entries')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setEntries(data);
        else setEntries([]); 
      })
      .catch(err => console.error('魔導書との通信が途絶えました:', err));
  };

  const fetchUserProfile = () => {
    return fetch('http://localhost:5000/api/user')
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setUserProfile({ name: data.username, bio: data.bio, createdAt: formatDateTime(data.created_at) });
        }
      })
      .catch(err => console.error('契約者情報の取得に失敗:', err));
  };

  useEffect(() => {
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    Promise.all([fetchEntries(), fetchUserProfile()]).then(() => { setIsLoading(false); });
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  const myPageLeftIndex = 3;
  const myPageRightIndex = 4;
  const diaryStartIndex = 5;
  const createPageIndex = diaryStartIndex + entries.length;
  const settingsPageIndex = createPageIndex + 1;

  let nextIndex = settingsPageIndex + 1;
  const needsBlankPage = nextIndex % 2 !== 0;  
  const blankPageIndex = needsBlankPage ? nextIndex++ : -1;
  const insideBackIndex = nextIndex++;         
  const backCoverIndex = nextIndex++;          

  const isFlipping = bookState !== 'read' || isJumping;
  const isResting = bookState === 'read';

  let shiftX = '0px';
  if (currentPage === 0 && isResting && !isZoomed) shiftX = '-200px'; 
  else if (currentPage === backCoverIndex && isResting && !isZoomed) shiftX = '200px';  

  const getBaseIndex = (index: number) => (index === 0) ? 0 : (index % 2 !== 0 ? index : index - 1);

  const handleStateChange = (e: any) => {
    setBookState(e.data);
    if (bookRef.current) {
      // @ts-ignore
      const actualCurrent = bookRef.current.pageFlip().getCurrentPageIndex();
      setCurrentPage(actualCurrent);
      if (e.data === 'read' && targetPageRef.current !== null) {
        const target = targetPageRef.current;
        const baseActual = getBaseIndex(actualCurrent);
        const baseTarget = getBaseIndex(target);
        const isForward = baseTarget > baseActual;
        if (baseActual === baseTarget) {
          targetPageRef.current = null;
          isAnimating.current = false;
          setIsJumping(false);
          if (pendingUpdateRef.current) { pendingUpdateRef.current = false; fetchEntries(); }
        } else {
          flipCountRef.current += 1;
          if (flipCountRef.current === maxFlipsRef.current) {
            let warpIndex = isForward ? baseTarget - 2 : baseTarget + 2;
            warpIndex = getBaseIndex(warpIndex);
            if (warpIndex < 0) warpIndex = 0;
            if (warpIndex > backCoverIndex) warpIndex = getBaseIndex(backCoverIndex - 1);
            // @ts-ignore
            if (typeof bookRef.current.pageFlip().turnToPage === 'function') {
              // @ts-ignore
              bookRef.current.pageFlip().turnToPage(warpIndex);
            }
            setTimeout(() => {
              // @ts-ignore
              if (isForward) bookRef.current.pageFlip().flipNext();
              // @ts-ignore
              else bookRef.current.pageFlip().flipPrev();
            }, 150); 
          } else {
            setTimeout(() => {
              // @ts-ignore
              if (isForward) bookRef.current.pageFlip().flipNext();
              // @ts-ignore
              else bookRef.current.pageFlip().flipPrev();
            }, 20);
          }
        }
      }
    }
  };

  const jumpToPage = (e: React.MouseEvent | React.PointerEvent | null, targetIndex: number) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.preventDefault) e.preventDefault();
    if (isAnimating.current) return;
    
    // ★ ページを移動する時は、編集モードを強制終了する
    setIsEditingProfile(false);

    if (bookRef.current) {
      // @ts-ignore
      const current = bookRef.current.pageFlip().getCurrentPageIndex();
      const baseCurrent = getBaseIndex(current);
      const baseTarget = getBaseIndex(targetIndex);
      if (baseCurrent === baseTarget) {
        if (pendingUpdateRef.current) { pendingUpdateRef.current = false; fetchEntries(); }
        return;
      }
      const diff = Math.abs(baseTarget - baseCurrent);
      const neededFlips = diff / 2; 
      isAnimating.current = true;
      setIsJumping(true); 
      targetPageRef.current = targetIndex;
      flipCountRef.current = 1; 
      maxFlipsRef.current = neededFlips >= 4 ? 4 : neededFlips; 
      const isForward = baseTarget > baseCurrent;
      // @ts-ignore
      if (isForward) bookRef.current.pageFlip().flipNext();
      // @ts-ignore
      else bookRef.current.pageFlip().flipPrev();
    }
  };

  const handleOpenFromFront = (e: React.MouseEvent) => { e.stopPropagation(); if (isAnimating.current) return; isAnimating.current = true; /* @ts-ignore */ bookRef.current?.pageFlip().flipNext(); setTimeout(() => { setIsZoomed(true); setTimeout(() => isAnimating.current = false, 800); }, 800); };
  const handleCloseToFront = (e: React.MouseEvent) => { e.stopPropagation(); if (isAnimating.current) return; isAnimating.current = true; setIsZoomed(false); /* @ts-ignore */ setTimeout(() => { bookRef.current?.pageFlip().flipPrev(); setTimeout(() => isAnimating.current = false, 800); }, 800); };
  const handleOpenFromBack = (e: React.MouseEvent) => { e.stopPropagation(); if (isAnimating.current) return; isAnimating.current = true; /* @ts-ignore */ bookRef.current?.pageFlip().flipPrev(); setTimeout(() => { setIsZoomed(true); setTimeout(() => isAnimating.current = false, 800); }, 800); };
  const handleCloseToBack = (e: React.MouseEvent) => { e.stopPropagation(); if (isAnimating.current) return; isAnimating.current = true; setIsZoomed(false); /* @ts-ignore */ setTimeout(() => { bookRef.current?.pageFlip().flipNext(); setTimeout(() => isAnimating.current = false, 800); }, 800); };
  const goNext = (e: React.MouseEvent) => { if (isAnimating.current) return; if (currentPage === 0) handleOpenFromFront(e); else if (currentPage === insideBackIndex - 1) handleCloseToBack(e); else { /* @ts-ignore */ bookRef.current?.pageFlip().flipNext(); } };
  const goPrev = (e: React.MouseEvent) => { if (isAnimating.current) return; if (currentPage === 1) handleCloseToFront(e); else if (currentPage === backCoverIndex) handleOpenFromBack(e); else { /* @ts-ignore */ bookRef.current?.pageFlip().flipPrev(); } };

  // --- 日記の保存・削除（変更なし） ---
  const handleSaveEntry = async () => {
    const titleVal = titleRef.current?.value || '';
    const contentVal = contentRef.current?.value || '';
    if (!titleVal.trim() || !contentVal.trim()) { alert("題名と本文を刻まねばならない。"); return; }
    try {
      const response = await fetch('http://localhost:5000/api/entries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry_date: new Date().toISOString().split('T')[0], title: titleVal, content: contentVal })
      });
      if (response.ok) {
        if (titleRef.current) titleRef.current.value = '';
        if (contentRef.current) contentRef.current.value = '';
        pendingUpdateRef.current = true;
        jumpToPage(null, 2); 
      } else { alert("契約に失敗したようだ。"); }
    } catch (error) { console.error('保存エラー:', error); }
  };

  const handleDeleteEntry = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!window.confirm("この記録を忘却の彼方へ消し去りますか？\n（一度消えたインクは二度と元には戻りません）")) return;
    const targetElement = e.currentTarget as HTMLElement;
    const contentWrapper = targetElement.closest('.page-content-wrapper') as HTMLElement;
    if (contentWrapper) { contentWrapper.style.opacity = '0'; contentWrapper.style.filter = 'blur(10px)'; contentWrapper.style.transform = 'scale(0.95)'; }
    setTimeout(async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/entries/${id}`, { method: 'DELETE' });
        if (response.ok) { pendingUpdateRef.current = true; jumpToPage(null, 2); } 
        else { alert("忘却に失敗したようだ。"); if (contentWrapper) { contentWrapper.style.opacity = '1'; contentWrapper.style.filter = 'blur(0px)'; contentWrapper.style.transform = 'scale(1)'; } }
      } catch (error) { console.error('消去エラー:', error); if (contentWrapper) { contentWrapper.style.opacity = '1'; contentWrapper.style.filter = 'blur(0px)'; contentWrapper.style.transform = 'scale(1)'; } }
    }, 1500); 
  };

  // ==========================================
  // ★ マイページの編集魔法（処理）
  // ==========================================
  const startEditingProfile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditProfileData({ name: userProfile.name, bio: userProfile.bio });
    setIsEditingProfile(true);
  };

  const cancelEditingProfile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditingProfile(false);
  };

  const saveProfile = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editProfileData.name.trim()) { alert("真名（ユーザー名）を失うことは許されない。"); return; }
    
    try {
      const response = await fetch('http://localhost:5000/api/user', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: editProfileData.name, bio: editProfileData.bio })
      });
      if (response.ok) {
        // 保存に成功したら画面の表示を更新し、編集モードを閉じる
        setUserProfile(prev => ({ ...prev, name: editProfileData.name, bio: editProfileData.bio }));
        setIsEditingProfile(false);
      } else { alert("情報の書き換えに失敗したようだ。"); }
    } catch (error) { console.error('プロフ更新エラー:', error); }
  };


  const bookPages = [];
  const tocItemStyle = { cursor: 'pointer', borderBottom: '1px dotted #a67b5b', paddingBottom: '6px', fontSize: '1.2rem', transition: 'all 0.2s' };

  bookPages.push(
    <Page key="cover-front" pageIndex={0} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true} title="生贄の記録">暗闇に浮かぶ矢印、または表紙をクリックして開くのだ。</Page>,
    <Page key="cover-inside" pageIndex={1} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true}>【 契約の儀式 】{'\n\n'}※ログインフォーム実装予定地{'\n\n'}<span style={{ fontSize: '0.85rem', opacity: 0.7 }}>（ここをクリックして本を閉じる）</span></Page>,
    <Page key="toc" pageIndex={2} currentPage={currentPage} isFlipping={isFlipping} title="目次">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px' }}>
        <div onClick={(e) => jumpToPage(e, myPageLeftIndex)} onPointerDown={(e) => jumpToPage(e, myPageLeftIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ マイページ</div>
        <div onClick={(e) => jumpToPage(e, diaryStartIndex)} onPointerDown={(e) => jumpToPage(e, diaryStartIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 日々の記憶</div>
        <div onClick={(e) => jumpToPage(e, createPageIndex)} onPointerDown={(e) => jumpToPage(e, createPageIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 新たなる記録を刻む</div>
        <div onClick={(e) => jumpToPage(e, settingsPageIndex)} onPointerDown={(e) => jumpToPage(e, settingsPageIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 魔導書の設定</div>
        <div onClick={(e) => jumpToPage(e, insideBackIndex)} onPointerDown={(e) => jumpToPage(e, insideBackIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 契約の終わり（ログアウト）</div>
      </div>
    </Page>
  );

  // ==========================================
  // ★ マイページ（左：プロフィール 編集機能付き）
  // ==========================================
  bookPages.push(
    <Page key="my-page-left" pageIndex={myPageLeftIndex} currentPage={currentPage} isFlipping={isFlipping} title="マイページ">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '10px', height: '100%' }}>
        
        <div style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px double #a67b5b', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(166, 123, 91, 0.1)', marginBottom: '20px', boxShadow: '0 0 15px rgba(166,123,91,0.2)', flexShrink: 0 }}>
          <span style={{ fontSize: '3rem', opacity: 0.8 }}>👤</span>
        </div>

        <div style={{ width: '100%', padding: '0 10px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          {/* ★ ステート分離されたコンポーネントを配置 */}
          <ProfileContent initialProfile={userProfile} onUpdate={(newData) => setUserProfile(newData)} />
        </div>
      </div>
    </Page>
  );

  // ==========================================
  // ★ マイページ（右：統計データ）
  // ==========================================
  bookPages.push(
    <Page key="my-page-right" pageIndex={myPageRightIndex} currentPage={currentPage} isFlipping={isFlipping}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '50px' }}>
        <div style={{ textAlign: 'center', width: '100%' }}>
           <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>アカウント作成日時</div>
           <div style={{ fontSize: '1.2rem', color: '#3a1c15', marginTop: '10px' }}>{userProfile.createdAt}</div>
        </div>
        <div style={{ textAlign: 'center', width: '100%' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>総ページ数</div>
          <div style={{ fontSize: '4rem', color: '#d4af37', fontFamily: 'serif', textShadow: '1px 1px 3px rgba(0,0,0,0.1)', marginTop: '10px' }}>
            {entries.length} <span style={{ fontSize: '1.5rem', color: '#3a1c15' }}>頁</span>
          </div>
        </div>
      </div>
    </Page>
  );

  entries.forEach((entry, index) => {
    bookPages.push(
      <Page key={`entry-${entry.id || index}`} pageIndex={diaryStartIndex + index} currentPage={currentPage} isFlipping={isFlipping} number={formatDate(new Date(entry.entry_date))} title={entry.title}>
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ position: 'absolute', bottom: '0px', left: '0px', zIndex: 10 }}>
            <button
              onClick={(e) => handleDeleteEntry(e, entry.id)}
              onPointerDown={(e) => e.stopPropagation()}
              style={{ background: 'transparent', border: 'none', color: '#8b4513', fontSize: '0.9rem', fontFamily: 'serif', cursor: 'pointer', opacity: 0.5, transition: 'all 0.3s', padding: '0' }}
              onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#800000'; e.currentTarget.style.textShadow = '0 0 5px rgba(128,0,0,0.5)'; }}
              onMouseOut={e => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.color = '#8b4513'; e.currentTarget.style.textShadow = 'none'; }}
              title="この記録を忘却する"
            >
              ◆ 忘却
            </button>
          </div>
          <div style={{ flexGrow: 1 }}>{entry.content}</div>
        </div>
      </Page>
    );
  });

  bookPages.push(
    <Page key="new-entry" pageIndex={createPageIndex} currentPage={currentPage} isFlipping={isFlipping} title="記録の刻印">
      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, height: '100%', position: 'relative' }}>
        <input ref={titleRef} type="text" placeholder="新たなる章の題名..." style={{ background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '1.5rem', fontFamily: 'serif', outline: 'none', width: '100%', paddingBottom: '8px', marginBottom: '15px' }} />
        <textarea ref={contentRef} placeholder="ここに記録を刻むのだ..." style={{ background: 'transparent', border: 'none', color: '#2c1e16', fontSize: '1.05rem', fontFamily: 'serif', lineHeight: '2', outline: 'none', width: '100%', flexGrow: 1, resize: 'none' }} />
        <button onClick={handleSaveEntry} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', padding: '8px 16px', fontSize: '1rem', fontFamily: 'serif', cursor: 'pointer', alignSelf: 'flex-end', marginTop: '10px', transition: 'all 0.3s' }} onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(166, 123, 91, 0.1)'} onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>記録を刻む</button>
      </div>
    </Page>
  );

  bookPages.push(
    <Page key="settings" pageIndex={settingsPageIndex} currentPage={currentPage} isFlipping={isFlipping} title="設定">
      魔導書のテーマ変更や、アカウント設定を行う予定地。
    </Page>
  );

  if (needsBlankPage) {
    bookPages.push(
      <Page key="blank-page" pageIndex={blankPageIndex} currentPage={currentPage} isFlipping={isFlipping}><div style={{ opacity: 0.5, fontStyle: 'italic', textAlign: 'center', marginTop: '50%' }}>（白紙のページ）</div></Page>
    );
  }

  bookPages.push(
    <Page key="back-inside" pageIndex={insideBackIndex} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true}>【 契約の終わり 】{'\n\n'}※ログアウト処理実装予定地{'\n\n'}<span style={{ fontSize: '0.85rem', opacity: 0.7 }}>（ここをクリックして本を閉じる）</span></Page>,
    <Page key="back-cover" pageIndex={backCoverIndex} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true} title="完">裏表紙だ。{'\n'}矢印、またはここをクリックして再び本を開く。</Page>
  );

  const safeCurrentPage = Math.min(currentPage, bookPages.length > 0 ? bookPages.length - 1 : 0);
  const startPageNum = getBaseIndex(safeCurrentPage); 

  if (isLoading) return <div style={{ backgroundColor: '#000', height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#d4af37', fontFamily: 'serif', fontSize: '1.2rem', letterSpacing: '0.2em' }}>魔導書を召喚中...</div>;

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100vw', height: '100vh', backgroundColor: '#000000', overflow: 'hidden', position: 'relative' }}>
      
      {currentPage > 2 && (
        <button onClick={(e) => jumpToPage(e, 2)} style={{ position: 'absolute', left: '8%', top: '35%', transform: 'translateY(-50%)', background: 'transparent', border: '1px solid #a67b5b', color: '#d4af37', padding: '8px 16px', fontSize: '1rem', cursor: 'pointer', fontFamily: 'serif', zIndex: 100, opacity: 0.6, transition: 'all 0.3s', borderRadius: '4px', letterSpacing: '0.1em' }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.backgroundColor = 'rgba(166, 123, 91, 0.1)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.backgroundColor = 'transparent'; }}>◆ 目次へ戻る</button>
      )}
      {currentPage > 0 && (
        <button onClick={goPrev} style={{ position: 'absolute', left: '8%', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: '#d4af37', fontSize: '5rem', cursor: 'pointer', fontFamily: 'serif', zIndex: 100, opacity: 0.5, transition: 'all 0.3s', textShadow: '0 0 20px rgba(212, 175, 55, 0.5)' }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.transform = 'translateY(-50%) scale(1)'; }}>&#10094;</button>
      )}
      {currentPage < backCoverIndex && (
        <button onClick={goNext} style={{ position: 'absolute', right: '8%', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: '#d4af37', fontSize: '5rem', cursor: 'pointer', fontFamily: 'serif', zIndex: 100, opacity: 0.5, transition: 'all 0.3s', textShadow: '0 0 20px rgba(212, 175, 55, 0.5)' }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.transform = 'translateY(-50%) scale(1)'; }}>&#10095;</button>
      )}

      <div style={{ position: 'relative', transform: `translateX(${shiftX}) scale(${isZoomed ? 1.35 : 1})`, transition: 'transform 0.8s cubic-bezier(0.25, 1, 0.5, 1)', width: '800px', height: '550px' }}>
        
        {currentPage === 0 && bookState === 'read' && <div style={{ position: 'absolute', top: 0, right: 0, width: '400px', height: '100%', zIndex: 50, cursor: 'pointer' }} onClick={handleOpenFromFront} />}
        {currentPage === 1 && bookState === 'read' && <div style={{ position: 'absolute', top: 0, left: 0, width: '400px', height: '100%', zIndex: 50, cursor: 'pointer' }} onClick={handleCloseToFront} />}
        {currentPage === (insideBackIndex - 1) && bookState === 'read' && <div style={{ position: 'absolute', top: 0, right: 0, width: '400px', height: '100%', zIndex: 50, cursor: 'pointer' }} onClick={handleCloseToBack} />}
        {currentPage === backCoverIndex && bookState === 'read' && <div style={{ position: 'absolute', top: 0, left: 0, width: '400px', height: '100%', zIndex: 50, cursor: 'pointer' }} onClick={handleOpenFromBack} />}

        {/* @ts-ignore */}
        <HTMLFlipBook 
          key={entries.length} 
          startPage={startPageNum} 
          ref={bookRef} width={400} height={550} size="fixed" flippingTime={500} maxShadowOpacity={0.5} showCover={true} mobileScrollSupport={false} useMouseEvents={false} 
          onFlip={(e: any) => setCurrentPage(e.data)} onChangeState={handleStateChange} 
        >
          {bookPages}
        </HTMLFlipBook>
      </div>
    </div>
  );
}

export default App;