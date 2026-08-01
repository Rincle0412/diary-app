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

const parseEntryDate = (dateStr: string) => {
  const d = dateStr.split('T')[0];
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
};


const antiqueScrollbarStyle: React.CSSProperties = {
  overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: '#a67b5b transparent',
};

const authInputStyle: React.CSSProperties = {
  background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b',
  color: '#d4af37', fontSize: '1.2rem', fontFamily: 'serif', outline: 'none',
  width: '80%', marginBottom: '25px', paddingBottom: '5px', textAlign: 'center'
};

const authBtnStyle: React.CSSProperties = {
  background: 'transparent', border: '1px solid rgba(166, 123, 91, 0.5)', color: '#d4af37',
  fontSize: '1.2rem', fontFamily: 'serif', cursor: 'pointer', padding: '10px 40px',
  marginBottom: '15px', width: '80%', transition: 'all 0.3s ease', whiteSpace: 'nowrap',
  display: 'flex', justifyContent: 'center', alignItems: 'center'
};

const authBtnSmallStyle: React.CSSProperties = {
  background: 'transparent', border: '1px solid rgba(166, 123, 91, 0.5)', color: '#d4af37',
  fontSize: '1rem', fontFamily: 'serif', cursor: 'pointer', padding: '5px 15px', transition: 'all 0.3s ease'
};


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

  const isLeftPage = props.pageIndex % 2 !== 0;

  const outerStyle: React.CSSProperties = props.isLeather ? {
    width: '100%', height: '100%', position: 'relative',
    backgroundColor: '#2c140d', 
    backgroundImage: 'radial-gradient(circle at 50% 50%, #3a1c15 0%, #1a0b07 100%)',
    boxShadow: 'inset 0 0 60px rgba(0,0,0,0.8), inset 0 0 10px rgba(0,0,0,0.6)', 
    border: '2px solid #0a0402',
    boxSizing: 'border-box'
  } : {
    width: '100%', height: '100%', position: 'relative',
    backgroundColor: 'transparent',
    boxSizing: 'border-box'
  };

  const innerStyle: React.CSSProperties = props.isLeather ? {
    width: '100%', height: '100%', padding: '40px 40px', boxSizing: 'border-box', color: '#d4af37'
  } : {
    position: 'absolute',
    top: '12px', bottom: '12px',
    left: isLeftPage ? '16px' : '0px',
    right: isLeftPage ? '0px' : '16px',
    backgroundColor: '#f0e6d2', 
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(210, 198, 166, 0.1) 0%, rgba(210, 198, 166, 0) 100%)',
    boxShadow: isLeftPage 
      ? 'inset -15px 0 30px rgba(139, 69, 19, 0.1), -5px 5px 15px rgba(0,0,0,0.4)' 
      : 'inset 15px 0 30px rgba(139, 69, 19, 0.1), 5px 5px 15px rgba(0,0,0,0.4)',
    borderTop: '1px solid rgba(255,255,255,0.4)',
    borderBottom: '1px solid rgba(255,255,255,0.4)',
    borderLeft: isLeftPage ? '1px solid rgba(255,255,255,0.4)' : 'none',
    borderRight: isLeftPage ? 'none' : '1px solid rgba(255,255,255,0.4)',
    color: '#2c1e16',
    padding: '25px 30px', 
    boxSizing: 'border-box'
  };

  return (
    <div className="page" ref={ref}>
      <div style={outerStyle}>
        <div style={innerStyle}>
          <div style={{ overflow: 'hidden', height: '100%' }}>
            <div className="page-content-wrapper" style={{
              height: '100%', display: 'flex', flexDirection: 'column',
              justifyContent: props.isLeather ? 'center' : 'flex-start', alignItems: props.isLeather ? 'center' : 'stretch', textAlign: props.isLeather ? 'center' : 'left',
              opacity: showText ? 1 : 0, filter: showText ? 'blur(0px)' : 'blur(10px)', transform: showText ? 'scale(1)' : 'scale(0.98)',
              transition: showText ? 'all 0.8s cubic-bezier(0.25, 1, 0.5, 1) 0.1s' : 'all 0.4s ease-in-out 0s'
            }}>
              {props.title && <h2 style={{ color: props.isLeather ? '#d4af37' : '#3a1c15', borderBottom: props.isLeather ? 'none' : '2px solid #a67b5b', paddingBottom: '8px', marginTop: 0, fontSize: props.isLeather ? '2rem' : '1.5rem', fontFamily: 'serif', textShadow: props.isLeather ? '2px 2px 4px rgba(0,0,0,0.8)' : 'none', flexShrink: 0 }}>{props.title}</h2>}
              {props.children && <div style={{ color: props.isLeather ? '#a67b5b' : '#2c1e16', lineHeight: '2', fontSize: '1.05rem', whiteSpace: 'pre-wrap', fontFamily: 'serif', margin: 0, paddingTop: props.isLeather ? '20px' : '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{props.children}</div>}
            </div>
          </div>
          {props.number && <div style={{ position: 'absolute', bottom: '15px', right: isLeftPage ? 'auto' : '20px', left: isLeftPage ? '20px' : 'auto', color: '#a67b5b', fontSize: '0.9rem', fontFamily: 'serif' }}>{props.number}</div>}
        </div>
      </div>
    </div>
  );
});


const CoverContent = ({ currentUser, onAuthSuccess, onLogout, onOpenBook }: { currentUser: any, onAuthSuccess: (userData: any) => void, onLogout: () => void, onOpenBook: (e: React.MouseEvent) => void }) => {
  const [coverMode, setCoverMode] = useState<'menu' | 'login' | 'signup' | 'signup_title'>('menu');
  const [authData, setAuthData] = useState({ email: '', username: '', password: '', confirm: '', bookTitle: '私の日記' });
  const [isFading, setIsFading] = useState(false);

  const switchMode = (mode: 'menu' | 'login' | 'signup' | 'signup_title') => {
    setIsFading(true);
    setTimeout(() => { setCoverMode(mode); setIsFading(false); }, 400);
  };

  const handleLogout = () => {
    if (window.confirm("ログアウトしますか？")) {
      setIsFading(true);
      setTimeout(() => { onLogout(); setCoverMode('menu'); setAuthData({ email: '', username: '', password: '', confirm: '', bookTitle: '私の日記' }); setIsFading(false); }, 400);
    }
  };

  const handleLogin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authData.email || !authData.password) return alert('メールアドレスとパスワードを入力してください。');
    try {
      const res = await fetch('http://localhost:5000/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: authData.email, password: authData.password }) });
      const data = await res.json();
      if (res.ok) { setIsFading(true); setTimeout(() => { onAuthSuccess(data); setIsFading(false); }, 400); } else alert(data.error);
    } catch (err) { console.error(err); }
  };

  const handleSignupNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authData.email || !authData.username || !authData.password) return alert('メールアドレス・ユーザー名・パスワードを入力してください。');
    if (authData.password !== authData.confirm) return alert('パスワードが一致しません。');
    switchMode('signup_title');
  };

  const handleSignup = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authData.bookTitle) return alert('日記のタイトルを入力してください。');
    try {
      const res = await fetch('http://localhost:5000/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: authData.email, username: authData.username, password: authData.password, bookTitle: authData.bookTitle }) });
      const data = await res.json();
      if (res.ok) { setIsFading(true); setTimeout(() => { onAuthSuccess(data); setIsFading(false); }, 400); } else alert(data.error);
    } catch (err) { console.error(err); }
  };

  return (
    <div onClick={currentUser ? onOpenBook : undefined} style={{ transition: 'opacity 0.4s ease, filter 0.4s ease', opacity: isFading ? 0 : 1, filter: isFading ? 'blur(10px)' : 'blur(0px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', cursor: currentUser ? 'pointer' : 'default' }}>
      {!currentUser ? (
        coverMode === 'menu' ? (
          <>
            <h1 style={{ color: '#d4af37', fontSize: '3rem', fontFamily: 'serif', textShadow: '2px 2px 4px rgba(0,0,0,0.8)', marginBottom: '50px' }}>日記録</h1>
            <button onClick={(e) => { e.stopPropagation(); switchMode('login'); }} style={authBtnStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>◆ ログイン</button>
            <button onClick={(e) => { e.stopPropagation(); switchMode('signup'); }} style={authBtnStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>◆ 新規登録</button>
          </>
        ) : coverMode === 'login' ? (
          <>
            <h2 style={{ color: '#d4af37', fontFamily: 'serif', marginBottom: '40px', textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>ログイン</h2>
            <input placeholder="メールアドレス" value={authData.email} onChange={e => setAuthData({...authData, email: e.target.value})} style={authInputStyle} />
            <input type="password" placeholder="パスワード" value={authData.password} onChange={e => setAuthData({...authData, password: e.target.value})} style={authInputStyle} />
            <div style={{ display: 'flex', gap: '20px', marginTop: '30px' }}>
              <button onClick={(e) => { e.stopPropagation(); switchMode('menu'); }} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>戻る</button>
              <button onClick={handleLogin} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>ログイン</button>
            </div>
          </>
        ) : coverMode === 'signup' ? (
          <>
            <h2 style={{ color: '#d4af37', fontFamily: 'serif', marginBottom: '40px', textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>新規登録</h2>
            <input placeholder="メールアドレス" value={authData.email} onChange={e => setAuthData({...authData, email: e.target.value})} style={authInputStyle} />
            <input placeholder="ユーザー名" value={authData.username} onChange={e => setAuthData({...authData, username: e.target.value})} style={authInputStyle} />
            <input type="password" placeholder="パスワード" value={authData.password} onChange={e => setAuthData({...authData, password: e.target.value})} style={authInputStyle} />
            <input type="password" placeholder="パスワード（確認）" value={authData.confirm} onChange={e => setAuthData({...authData, confirm: e.target.value})} style={authInputStyle} />
            <div style={{ display: 'flex', gap: '20px', marginTop: '30px' }}>
              <button onClick={(e) => { e.stopPropagation(); switchMode('menu'); }} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>戻る</button>
              <button onClick={handleSignupNext} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>次へ</button>
            </div>
          </>
        ) : (
          <>
            <h2 style={{ color: '#d4af37', fontFamily: 'serif', marginBottom: '40px', textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>日記のタイトルを決める</h2>
            <input placeholder="日記のタイトル" value={authData.bookTitle} onChange={e => setAuthData({...authData, bookTitle: e.target.value})} style={authInputStyle} />
            <div style={{ display: 'flex', gap: '20px', marginTop: '30px' }}>
              <button onClick={(e) => { e.stopPropagation(); switchMode('signup'); }} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>戻る</button>
              <button onClick={handleSignup} style={authBtnSmallStyle} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>登録する</button>
            </div>
          </>
        )
      ) : (
        <>
          <h1 style={{ color: '#d4af37', fontSize: '2.5rem', fontFamily: 'serif', textShadow: '2px 2px 4px rgba(0,0,0,0.8)', textAlign: 'center', lineHeight: '1.4' }}>{currentUser.bookTitle}</h1>
          <div style={{ position: 'absolute', bottom: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '25px' }}>
            <div style={{ color: '#a67b5b', fontSize: '0.9rem', fontFamily: 'serif', animation: 'pulse 3s infinite', pointerEvents: 'none' }}>矢印または表紙をクリックして開きましょう。</div>
            <button onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleLogout(); }} onPointerDown={e => { e.stopPropagation(); e.preventDefault(); }} onPointerUp={e => { e.stopPropagation(); e.preventDefault(); }} style={{ background: 'transparent', border: 'none', color: '#8b4513', fontSize: '0.9rem', cursor: 'pointer', opacity: 0.7, transition: 'all 0.3s ease', position: 'relative', zIndex: 100 }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#800000'; e.currentTarget.style.textShadow = '0 0 10px rgba(179, 0, 0, 0.8)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.7'; e.currentTarget.style.color = '#8b4513'; e.currentTarget.style.textShadow = 'none'; }}>◆ ログアウト</button>
          </div>
        </>
      )}
    </div>
  );
};


const ProfileContent = ({ initialProfile, userId, onUpdate }: { initialProfile: any, userId: number | undefined, onUpdate: (newData: any) => void }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempData, setTempData] = useState({ name: initialProfile.name, bio: initialProfile.bio || '' });

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userId) return;
    if (!tempData.name.trim()) { alert("ユーザー名は必須です。"); return; }
    try {
      const res = await fetch('http://localhost:5000/api/user', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: tempData.name, bio: tempData.bio, user_id: userId }) });
      if (res.ok) { onUpdate({ ...initialProfile, name: tempData.name, bio: tempData.bio }); setIsEditing(false); }
    } catch (err) { console.error(err); }
  };

  const inputStyle: React.CSSProperties = { width: '100%', background: 'transparent', border: 'none', color: '#3a1c15', fontSize: '1.2rem', fontFamily: 'serif', outline: 'none', padding: 0, margin: 0, boxSizing: 'border-box', cursor: isEditing ? 'text' : 'default', userSelect: isEditing ? 'auto' : 'none' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div style={{ marginBottom: '15px', flexShrink: 0 }}>
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '5px' }}>ユーザー名</div>
        <input type="text" readOnly={!isEditing} value={isEditing ? tempData.name : initialProfile.name} maxLength={50} onChange={e => setTempData({ ...tempData, name: e.target.value })} style={inputStyle} />
      </div>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '8px', flexShrink: 0 }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b' }}>自己紹介</div>
          {isEditing ? (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={(e) => { e.stopPropagation(); setIsEditing(false); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}>破棄</button>
              <button onClick={handleSave} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.8rem', padding: '2px 8px', cursor: 'pointer' }}>保存</button>
            </div>
          ) : (
            <button onClick={(e) => { e.stopPropagation(); setTempData({ name: initialProfile.name, bio: initialProfile.bio || '' }); setIsEditing(true); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}>◆ 書き換える</button>
          )}
        </div>
        {isEditing ? (
          <>
            <textarea value={tempData.bio} maxLength={200} onChange={e => setTempData({ ...tempData, bio: e.target.value })} className="custom-scroll" style={{ ...antiqueScrollbarStyle, width: '100%', flexGrow: 1, background: 'rgba(255,255,255,0.2)', border: '1px dashed rgba(166,123,91,0.5)', color: '#3a1c15', fontSize: '0.95rem', fontFamily: 'serif', lineHeight: '1.8', outline: 'none', resize: 'none', padding: '8px', boxSizing: 'border-box' }} />
            <div style={{ position: 'absolute', bottom: '5px', right: '10px', fontSize: '0.75rem', color: '#a67b5b', pointerEvents: 'none' }}>{tempData.bio.length} / 200</div>
          </>
        ) : (
          <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, fontSize: '0.95rem', color: '#3a1c15', lineHeight: '1.8', whiteSpace: 'pre-wrap', flexGrow: 1, paddingRight: '10px', paddingBottom: '8px', minHeight: 0 }}>{initialProfile.bio}</div>
        )}
      </div>
    </div>
  );
};


function App() {
  const [currentPage, setCurrentPage] = useState(0);
  const [bookState, setBookState] = useState('read');
  const [isZoomed, setIsZoomed] = useState(false);
  const [entries, setEntries] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<{ name: string, bio: string, createdAt: string, avatar: string | null }>({ name: "詠唱中...", bio: "...", createdAt: "...", avatar: null });
  const [isLoading, setIsLoading] = useState(true);

  const [currentUser, setCurrentUser] = useState<any>(() => {
    const saved = localStorage.getItem('currentUser');
    return saved ? JSON.parse(saved) : null;
  });

  const [isJumping, setIsJumping] = useState(false);
  const [bookKey, setBookKey] = useState(0);
  const appContainerRef = useRef<HTMLDivElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const bookRef = useRef<any>(null);
  const isAnimating = useRef(false);
  const targetPageRef = useRef<number | null>(null);
  const pendingUpdateRef = useRef<boolean>(false);
  const flipCountRef = useRef(0);
  const maxFlipsRef = useRef(0);

  const fetchEntries = (userId: number, remount = false) => {
    return fetch(`http://localhost:5000/api/entries?user_id=${userId}`).then(res => res.json()).then(data => { if (Array.isArray(data)) { setEntries(data); if (remount) setBookKey(k => k + 1); } });
  };

  const fetchUserProfile = (userId: number) => {
    return fetch(`http://localhost:5000/api/user?user_id=${userId}`).then(res => res.json()).then(data => {
      if (data && !data.error) setUserProfile({ name: data.username, bio: data.bio, createdAt: formatDate(new Date(data.created_at)), avatar: data.avatar || null });
    });
  };

  useEffect(() => {
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    setIsLoading(false);
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  useEffect(() => {
    if (currentUser) {
      setIsLoading(true);
      Promise.all([fetchEntries(currentUser.id), fetchUserProfile(currentUser.id)]).then(() => { setIsLoading(false); });
    }
  }, [currentUser]);

  const myPageLeftIndex = 3;
  const myPageRightIndex = 4;

  const ENTRIES_PER_TOC_PAGE = 7;
  let diaryTocPagesCount = Math.max(2, Math.ceil(entries.length / ENTRIES_PER_TOC_PAGE));
  if (diaryTocPagesCount % 2 !== 0) diaryTocPagesCount++; 

  const diaryTocStartIndex = 5;
  const diaryStartIndex = diaryTocStartIndex + diaryTocPagesCount; 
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

  const sections = [0, 2, myPageLeftIndex, diaryTocStartIndex, createPageIndex, settingsPageIndex, insideBackIndex];

  const jumpToNextSection = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    const nextSection = sections.find(sec => getBaseIndex(sec) > getBaseIndex(currentPage));
    if (nextSection !== undefined) {
      if (currentPage === 0) handleOpenFromFront(e); 
      else jumpToPage(null, nextSection);
    }
  };

  const jumpToPrevSection = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    const prevSections = sections.filter(sec => getBaseIndex(sec) < getBaseIndex(currentPage));
    if (prevSections.length > 0) {
      const prevSection = prevSections[prevSections.length - 1];
      if (prevSection === 0) handleCloseToFront(e); 
      else jumpToPage(null, prevSection);
    }
  };

  const baseCurrent = getBaseIndex(currentPage);
  const nextBase = baseCurrent === 0 ? 1 : baseCurrent + 2;
  const prevBase = baseCurrent === 1 ? 0 : baseCurrent - 2;

  const nextSectionForUI = sections.find(sec => getBaseIndex(sec) > baseCurrent);
  const canJumpNext = nextSectionForUI !== undefined && getBaseIndex(nextSectionForUI) > nextBase;

  const prevSectionsForUI = sections.filter(sec => getBaseIndex(sec) < baseCurrent);
  const prevSectionForUI = prevSectionsForUI.length > 0 ? prevSectionsForUI[prevSectionsForUI.length - 1] : undefined;
  const canJumpPrev = prevSectionForUI !== undefined && getBaseIndex(prevSectionForUI) < prevBase;
  const changeFlipSpeed = (speed: number) => {
    if (bookRef.current) {
      try {
        const pageFlip = bookRef.current.pageFlip();
        if (pageFlip && pageFlip.setting) {
          pageFlip.setting.flippingTime = speed;
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleStateChange = (e: any) => {
    setBookState(e.data);
    if (bookRef.current) {
      const actualCurrent = bookRef.current.pageFlip().getCurrentPageIndex();
      setCurrentPage(actualCurrent);
      if (e.data === 'read') {
        if (targetPageRef.current !== null) {
          const target = targetPageRef.current;
          const baseActual = getBaseIndex(actualCurrent);
          const baseTarget = getBaseIndex(target);
          if (baseActual === baseTarget) {
            targetPageRef.current = null;
            isAnimating.current = false;
            setIsJumping(false);
            appContainerRef.current?.classList.remove('is-pre-flipping');
            if (pendingUpdateRef.current) { pendingUpdateRef.current = false; fetchEntries(currentUser.id, true); }
          } else {
            flipCountRef.current += 1;
            const isForward = baseTarget > baseActual;
            if (flipCountRef.current === maxFlipsRef.current) {
              let warpIndex = getBaseIndex(isForward ? baseTarget - 2 : baseTarget + 2);
              if (warpIndex < 0) warpIndex = 0;
              if (warpIndex > backCoverIndex) warpIndex = getBaseIndex(backCoverIndex - 1);
              bookRef.current.pageFlip().turnToPage(warpIndex);
              setTimeout(() => {
                if (isForward) bookRef.current.pageFlip().flipNext(); else bookRef.current.pageFlip().flipPrev();
              }, 150);
            } else {
              setTimeout(() => {
                if (isForward) bookRef.current.pageFlip().flipNext(); else bookRef.current.pageFlip().flipPrev();
              }, 20); 
            }
          }
        } else {
          isAnimating.current = false;
          appContainerRef.current?.classList.remove('is-pre-flipping');
        }
      }
    }
  };

  const jumpToPage = (e: React.MouseEvent | React.PointerEvent | null, targetIndex: number) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (e && e.preventDefault) e.preventDefault();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    if (!isZoomed) setIsZoomed(true);
    if (bookRef.current) {
      const current = bookRef.current.pageFlip().getCurrentPageIndex();
      const baseCurrent = getBaseIndex(current);
      const baseTarget = getBaseIndex(targetIndex);
      if (baseCurrent === baseTarget) { if (pendingUpdateRef.current) { pendingUpdateRef.current = false; fetchEntries(currentUser.id); } return; }
      const diff = Math.abs(baseTarget - baseCurrent);

      changeFlipSpeed(300);
      
      appContainerRef.current?.classList.add('is-pre-flipping'); 
      setTimeout(() => {
        isAnimating.current = true; setIsJumping(true); targetPageRef.current = targetIndex;
        flipCountRef.current = 1; maxFlipsRef.current = Math.min(4, diff / 2);
        const isForward = baseTarget > baseCurrent;
        if (isForward) bookRef.current.pageFlip().flipNext(); else bookRef.current.pageFlip().flipPrev();
      }, 350); 
    }
  };

  const handleOpenFromFront = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return; 
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    
    changeFlipSpeed(1200);
    
    appContainerRef.current?.classList.add('is-pre-flipping');
    setTimeout(() => {
      isAnimating.current = true;
      bookRef.current?.pageFlip().flipNext();
      setTimeout(() => { setIsZoomed(true); }, 1200);
    }, 350);
  };

  const handleCloseToFront = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    
    changeFlipSpeed(1200);
    
    appContainerRef.current?.classList.add('is-pre-flipping');
    setTimeout(() => {
      isAnimating.current = true; setIsZoomed(false);
      setTimeout(() => { bookRef.current?.pageFlip().flipPrev(); }, 800);
    }, 350);
  };

  const handleOpenFromBack = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    
    changeFlipSpeed(1200);
    
    appContainerRef.current?.classList.add('is-pre-flipping');
    setTimeout(() => {
      isAnimating.current = true;
      bookRef.current?.pageFlip().flipPrev();
      setTimeout(() => { setIsZoomed(true); }, 1200);
    }, 350);
  };

  const handleCloseToBack = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    
    changeFlipSpeed(1200);
    
    appContainerRef.current?.classList.add('is-pre-flipping');
    setTimeout(() => {
      isAnimating.current = true; setIsZoomed(false);
      setTimeout(() => { bookRef.current?.pageFlip().flipNext(); }, 800);
    }, 350);
  };

  const goNext = (e: React.MouseEvent) => {
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    if (currentPage === 0) { handleOpenFromFront(e); }
    else if (currentPage === insideBackIndex - 1) { handleCloseToBack(e); }
    else {
      changeFlipSpeed(500);
      appContainerRef.current?.classList.add('is-pre-flipping');
      isAnimating.current = true;
      setTimeout(() => { bookRef.current?.pageFlip().flipNext(); }, 350);
    }
  };

  const goPrev = (e: React.MouseEvent) => {
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    if (currentPage === 1) { handleCloseToFront(e); }
    else if (currentPage === backCoverIndex) { handleOpenFromBack(e); }
    else {
      changeFlipSpeed(500);
      appContainerRef.current?.classList.add('is-pre-flipping');
      isAnimating.current = true;
      setTimeout(() => { bookRef.current?.pageFlip().flipPrev(); }, 350);
    }
  };

  const handleAvatarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert('画像は2MB以下にしてください。'); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        const res = await fetch('http://localhost:5000/api/user', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: userProfile.name, bio: userProfile.bio, user_id: currentUser.id, avatar: base64 })
        });
        if (res.ok) setUserProfile(prev => ({ ...prev, avatar: base64 }));
      } catch (err) { console.error(err); }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEntry = async () => {
    const titleVal = titleRef.current?.value || '';
    const contentVal = contentRef.current?.value || '';
    if (!titleVal.trim() || !contentVal.trim()) { alert("題名と本文を刻まねばならない。"); return; }
    try {
      const response = await fetch('http://localhost:5000/api/entries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry_date: new Date().toISOString().split('T')[0], title: titleVal, content: contentVal, user_id: currentUser.id })
      });
      if (response.ok) {
        if (titleRef.current) titleRef.current.value = '';
        if (contentRef.current) contentRef.current.value = '';
        pendingUpdateRef.current = true; jumpToPage(null, diaryTocStartIndex);
      }
    } catch (error) { console.error(error); }
  };

  const handleDeleteEntry = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!window.confirm("記録を消し去りますか？")) return;
    const contentWrapper = (e.currentTarget as HTMLElement).closest('.page-content-wrapper') as HTMLElement;
    if (contentWrapper) { contentWrapper.style.opacity = '0'; contentWrapper.style.filter = 'blur(10px)'; contentWrapper.style.transform = 'scale(0.95)'; }
    setTimeout(async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/entries/${id}?user_id=${currentUser.id}`, { method: 'DELETE' });
        if (response.ok) { pendingUpdateRef.current = true; jumpToPage(null, diaryTocStartIndex); }
      } catch (error) { console.error(error); }
    }, 1500);
  };

  const bookPages = [];
  const tocItemStyle = { cursor: 'pointer', borderBottom: '1px dotted #a67b5b', paddingBottom: '6px', fontSize: '1.2rem', transition: 'all 0.2s' };

  bookPages.push(
    <Page key="cover-front" pageIndex={0} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true}>
      <CoverContent currentUser={currentUser} onAuthSuccess={(data) => { localStorage.setItem('currentUser', JSON.stringify(data)); setCurrentUser(data); }} onLogout={() => { localStorage.removeItem('currentUser'); setCurrentUser(null); setIsZoomed(false); }} onOpenBook={handleOpenFromFront} />
    </Page>,
    <Page key="cover-inside" pageIndex={1} currentPage={currentPage} isFlipping={isFlipping} isLeather={true}></Page>,
    <Page key="toc" pageIndex={2} currentPage={currentPage} isFlipping={isFlipping} title="目次">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px' }}>
        <div onClick={(e) => jumpToPage(e, myPageLeftIndex)} onPointerDown={(e) => jumpToPage(e, myPageLeftIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 著者</div>
        <div onClick={(e) => jumpToPage(e, diaryTocStartIndex)} onPointerDown={(e) => jumpToPage(e, diaryTocStartIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 日々の記録</div>
        <div onClick={(e) => jumpToPage(e, createPageIndex)} onPointerDown={(e) => jumpToPage(e, createPageIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 新しい記録を書く</div>
        <div onClick={(e) => jumpToPage(e, settingsPageIndex)} onPointerDown={(e) => jumpToPage(e, settingsPageIndex)} style={tocItemStyle} onMouseOver={e => e.currentTarget.style.color = '#d4af37'} onMouseOut={e => e.currentTarget.style.color = '#2c1e16'}>◆ 設定</div>
      </div>
    </Page>
  );

  bookPages.push(
    <Page key="my-page-left" pageIndex={myPageLeftIndex} currentPage={currentPage} isFlipping={isFlipping} title="著者">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '10px', height: '100%' }}>
        <div onClick={handleAvatarClick} style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px double #a67b5b', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(166, 123, 91, 0.1)', marginBottom: '20px', boxShadow: '0 0 15px rgba(166,123,91,0.2)', flexShrink: 0, cursor: 'pointer', overflow: 'hidden' }}>
          {userProfile.avatar
            ? <img src={userProfile.avatar} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <span style={{ fontSize: '3rem', opacity: 0.8 }}>👤</span>
          }
          <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
        </div>
        <div style={{ width: '100%', padding: '0 10px', display: 'flex', flexDirection: 'column', flexGrow: 1, overflow: 'hidden' }}>
          <ProfileContent initialProfile={userProfile} userId={currentUser?.id} onUpdate={(newData) => setUserProfile(newData)} />
        </div>
      </div>
    </Page>
  );

  bookPages.push(
    <Page key="my-page-right" pageIndex={myPageRightIndex} currentPage={currentPage} isFlipping={isFlipping}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '50px' }}>
        <div style={{ textAlign: 'center', width: '100%' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>アカウント作成日</div>
          <div style={{ fontSize: '1.2rem', color: '#3a1c15', marginTop: '10px' }}>{userProfile.createdAt}</div>
        </div>
        <div style={{ textAlign: 'center', width: '100%' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>総ページ数</div>
          <div style={{ fontSize: '4rem', color: '#d4af37', fontFamily: 'serif', textShadow: '1px 1px 3px rgba(0,0,0,0.1)', marginTop: '10px' }}>{entries.length} <span style={{ fontSize: '1.5rem', color: '#3a1c15' }}>頁</span></div>
        </div>
      </div>
    </Page>
  );

  const diaryTocItemStyle = { cursor: 'pointer', borderBottom: '1px dotted rgba(166,123,91,0.5)', paddingBottom: '6px', fontSize: '1.05rem', transition: 'all 0.2s', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' };

  for (let i = 0; i < diaryTocPagesCount; i++) {
    const pageIndex = diaryTocStartIndex + i;
    const startIndex = i * ENTRIES_PER_TOC_PAGE;
    const pageEntries = entries.slice(startIndex, startIndex + ENTRIES_PER_TOC_PAGE);
    const pageTitle = (i % 2 === 0) ? "日々の記録" : "　";

    bookPages.push(
      <Page key={`diary-toc-${i}`} pageIndex={pageIndex} currentPage={currentPage} isFlipping={isFlipping} title={pageTitle}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '10px' }}>
          {pageEntries.map((entry, idx) => {
            const actualEntryIndex = startIndex + idx;
            const targetPageIndex = diaryStartIndex + actualEntryIndex;
            return (
              <div 
                key={`toc-item-${entry.id || idx}`} onClick={(e) => jumpToPage(e, targetPageIndex)} onPointerDown={(e) => jumpToPage(e, targetPageIndex)} 
                style={diaryTocItemStyle} onMouseOver={e => { e.currentTarget.style.color = '#d4af37'; e.currentTarget.style.borderColor = '#d4af37'; }} onMouseOut={e => { e.currentTarget.style.color = '#2c1e16'; e.currentTarget.style.borderColor = 'rgba(166,123,91,0.5)'; }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65%', fontFamily: 'serif' }}>{entry.title}</span>
                <span style={{ fontSize: '0.85rem', color: '#a67b5b', fontFamily: 'serif' }}>{formatDate(parseEntryDate(entry.entry_date))}</span>
              </div>
            );
          })}
          {pageEntries.length === 0 && i === 0 && <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' }}>まだ記録は刻まれていない...</div>}
        </div>
      </Page>
    );
  }

  entries.forEach((entry, index) => {
    bookPages.push(
      <Page key={`entry-${entry.id || index}`} pageIndex={diaryStartIndex + index} currentPage={currentPage} isFlipping={isFlipping} title={entry.title}>
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', marginBottom: '8px', flexShrink: 0 }}>{formatDate(parseEntryDate(entry.entry_date))}</div>
        <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, flexGrow: 1 }}>{entry.content}</div>
        <div style={{ position: 'absolute', bottom: '0px', left: '0px', zIndex: 10 }}>
          <button onClick={(e) => handleDeleteEntry(e, entry.id)} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#8b4513', fontSize: '0.9rem', cursor: 'pointer', opacity: 0.5, transition: 'all 0.3s ease' }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#800000'; e.currentTarget.style.textShadow = '0 0 10px rgba(179, 0, 0, 0.8)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.color = '#8b4513'; e.currentTarget.style.textShadow = 'none'; }}>◆ 忘却</button>
        </div>
      </Page>
    );
  });

  bookPages.push(
    <Page key="new-entry" pageIndex={createPageIndex} currentPage={currentPage} isFlipping={isFlipping} title="新しい記録">
      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, height: '100%' }}>
        <input ref={titleRef} type="text" placeholder="題名..." style={{ background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '1.5rem', fontFamily: 'serif', outline: 'none', width: '100%', paddingBottom: '8px' }} />
        <textarea ref={contentRef} placeholder="記録..." style={{ background: 'transparent', border: 'none', color: '#2c1e16', fontSize: '1.05rem', fontFamily: 'serif', lineHeight: '2', outline: 'none', width: '100%', flexGrow: 1, resize: 'none' }} />
        <button onClick={handleSaveEntry} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', padding: '8px 16px', cursor: 'pointer', alignSelf: 'flex-end' }}>記録を保存</button>
      </div>
    </Page>
  );

  bookPages.push(<Page key="settings" pageIndex={settingsPageIndex} currentPage={currentPage} isFlipping={isFlipping} title="設定">設定予定地</Page>);
  if (needsBlankPage) { bookPages.push(<Page key="blank-page" pageIndex={blankPageIndex} currentPage={currentPage} isFlipping={isFlipping}><div style={{ opacity: 0.5, fontStyle: 'italic', textAlign: 'center', marginTop: '50%' }}>（白紙）</div></Page>); }
  bookPages.push(
    <Page key="back-inside" pageIndex={insideBackIndex} currentPage={currentPage} isFlipping={isFlipping} isLeather={true}>【 END 】</Page>,
    <Page key="back-cover" pageIndex={backCoverIndex} currentPage={currentPage} isFlipping={isFlipping} isLeather={true} keepTextVisible={true} title="完">完</Page>
  );

  const startPageNum = getBaseIndex(Math.min(currentPage, bookPages.length - 1));
  if (isLoading) return <div style={{ backgroundColor: '#000', height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#d4af37' }}>読み込み中...</div>;

  const staticLeatherStyle: React.CSSProperties = {
    position: 'absolute', top: 0, height: '100%', width: '400px', zIndex: 0,
    backgroundColor: '#2c140d', backgroundImage: 'radial-gradient(circle at 50% 50%, #3a1c15 0%, #1a0b07 100%)',
    boxShadow: 'inset 0 0 60px rgba(0,0,0,0.8), inset 0 0 10px rgba(0,0,0,0.6)', 
    boxSizing: 'border-box', pointerEvents: 'none'
  };

  return (
    <>
      <style>{`
        .custom-scroll::-webkit-scrollbar { width: 4px; }
        .custom-scroll::-webkit-scrollbar-track { background: transparent; }
        .custom-scroll::-webkit-scrollbar-thumb { background: #a67b5b; border-radius: 10px; }
        .is-pre-flipping .page-content-wrapper { opacity: 0 !important; filter: blur(8px) !important; transform: scale(0.98) !important; transition: all 0.3s ease-out 0s !important; }
        @keyframes pulse { 0% { opacity: 0.4; } 50% { opacity: 1; text-shadow: 0 0 10px rgba(212,175,55,0.5); } 100% { opacity: 0.4; } }
      `}</style>
      <div
      ref={appContainerRef}
      style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100vw', height: '100vh', backgroundColor: '#333', overflow: 'hidden', position: 'relative' }}
    >
      {currentPage > 2 && <button onClick={(e) => jumpToPage(e, 2)} style={{ position: 'absolute', left: '8%', top: '35%', transform: 'translateY(-50%)', background: 'transparent', border: '1px solid #a67b5b', color: '#d4af37', padding: '8px 16px', cursor: 'pointer', fontFamily: 'serif', zIndex: 100 }}>◆ 目次へ戻る</button>}
      
      {currentPage > 0 && (
        <div style={{ position: 'absolute', left: '5%', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '15px', zIndex: 100 }}>
          <button
            onClick={jumpToPrevSection}
            style={{
              background: 'transparent', border: 'none', color: '#d4af37', fontSize: '2.5rem',
              transition: 'all 0.4s ease',
              opacity: canJumpPrev ? 0.5 : 0,
              pointerEvents: canJumpPrev ? 'auto' : 'none',
              cursor: canJumpPrev ? 'pointer' : 'default'
            }} 
            onMouseOver={e => { if (canJumpPrev) { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 10px rgba(212,175,55,0.8)'; } }} 
            onMouseOut={e => { if (canJumpPrev) { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.textShadow = 'none'; } }}
          >
            &#10094;&#10094;
          </button>
          <button 
            onClick={goPrev} 
            style={{ background: 'transparent', border: 'none', color: '#d4af37', fontSize: '5rem', cursor: 'pointer', opacity: 0.8, transition: 'all 0.3s ease' }} 
            onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 15px rgba(212,175,55,1)'; }} 
            onMouseOut={e => { e.currentTarget.style.opacity = '0.8'; e.currentTarget.style.textShadow = 'none'; }}
          >
            &#10094;
          </button>
        </div>
      )}

      {currentPage < backCoverIndex && (currentPage !== 0 || currentUser) && (
        <div style={{ position: 'absolute', right: '5%', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '15px', zIndex: 100 }}>
          <button 
            onClick={goNext} 
            style={{ background: 'transparent', border: 'none', color: '#d4af37', fontSize: '5rem', cursor: 'pointer', opacity: 0.8, transition: 'all 0.3s ease' }} 
            onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 15px rgba(212,175,55,1)'; }} 
            onMouseOut={e => { e.currentTarget.style.opacity = '0.8'; e.currentTarget.style.textShadow = 'none'; }}
          >
            &#10095;
          </button>
          <button
            onClick={jumpToNextSection} 
            style={{ 
              background: 'transparent', border: 'none', color: '#d4af37', fontSize: '2.5rem', 
              transition: 'all 0.4s ease', 
              opacity: canJumpNext ? 0.5 : 0, 
              pointerEvents: canJumpNext ? 'auto' : 'none',
              cursor: canJumpNext ? 'pointer' : 'default'
            }} 
            onMouseOver={e => { if (canJumpNext) { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 10px rgba(212,175,55,0.8)'; } }} 
            onMouseOut={e => { if (canJumpNext) { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.textShadow = 'none'; } }}
          >
            &#10095;&#10095;
          </button>
        </div>
      )}
      
      <div style={{ position: 'relative', transform: `translateX(${shiftX}) scale(${isZoomed ? 1.35 : 1})`, transition: 'transform 0.8s', width: '800px', height: '550px' }}>        
        {currentUser && (
          <>
            <div style={{ ...staticLeatherStyle, left: 0, opacity: currentPage > 1 ? 1 : 0, border: '2px solid #0a0402', borderRight: 'none' }} />
            <div style={{ ...staticLeatherStyle, right: 0, opacity: currentPage < insideBackIndex - 1 ? 1 : 0, border: '2px solid #0a0402', borderLeft: 'none' }} />
          </>
        )}

        <HTMLFlipBook 
          key={bookKey}
          style={{ zIndex: 1, position: 'relative' }} 
          startPage={startPageNum} 
          ref={bookRef} 
          width={400} 
          height={550} 
          size="fixed"
          flippingTime={500} 
          showCover={true} 
          useMouseEvents={false} 
          drawShadow={false} 
          onFlip={(e: any) => setCurrentPage(e.data)} 
          onChangeState={handleStateChange}
        >
          {bookPages}
        </HTMLFlipBook>
      </div>
      </div>
    </>
  );
}

export default App;