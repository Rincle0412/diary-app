import React, { useContext, useEffect, useMemo, useState, useRef } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { auth, db } from './firebase';
import { useBookTouchFlip, type FlipDirection } from './useBookTouchFlip';
import { canLockLandscape, enterLandscapeFullscreen, useViewport } from './useViewport';
import { addInviteDeletion, ensureInviteCode, formatInviteCode, InviteError, joinWithInviteCode, privateInviteRef, rotateInviteCode } from './invites';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
type DiaryEntry = {
  id: string;
  entry_date: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
};

type DiaryData = {
  id: string;
  title: string;
  ownerId: string;
  memberIds: string[];
  isPublic: boolean;
};

type Impression = {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
};

type AuthorProfile = { name: string; bio: string; createdAt: string };
const LOADING_PROFILE: AuthorProfile = { name: '詠唱中...', bio: '...', createdAt: '...' };

type AppUser = {
  uid: string;
  email: string;
  username: string;
};

const formatDate = (date: Date) => {
  if (isNaN(date.getTime())) return '';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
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
  isFlipping: boolean; isLeather?: boolean; keepTextVisible?: boolean; fontScale?: number;
  titleExtra?: React.ReactNode; // 見出しの右側に並べる要素（検索欄など）
  children?: React.ReactNode
}>((props, ref) => {
  const fontScale = props.fontScale ?? 1;
  const isActive = props.pageIndex === props.currentPage || props.pageIndex === props.currentPage + 1;
  // 指でめくると前後の見開きが見えるので、隣の見開きの文字もあらかじめ表示しておく
  const spreadBase = props.currentPage === 0 ? 0 : (props.currentPage % 2 !== 0 ? props.currentPage : props.currentPage - 1);
  const isNearSpread = props.pageIndex >= spreadBase - 2 && props.pageIndex <= spreadBase + 3;
  const shouldBeVisible = props.keepTextVisible ? isActive : (isNearSpread && !props.isFlipping);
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
              transition: showText ? 'all 0.8s cubic-bezier(0.25, 1, 0.5, 1) 0.1s' : 'all 0.4s ease-in-out 0s',
              zoom: fontScale
            }}>
              {props.title && <h2 style={{ color: props.isLeather ? '#d4af37' : '#3a1c15', borderBottom: props.isLeather ? 'none' : '2px solid #a67b5b', paddingBottom: '8px', marginTop: 0, fontSize: props.isLeather ? '2rem' : '1.5rem', fontFamily: 'serif', textShadow: props.isLeather ? '2px 2px 4px rgba(0,0,0,0.8)' : 'none', flexShrink: 0, ...(props.titleExtra ? { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' } : {}) }}>{props.titleExtra ? <><span style={{ whiteSpace: 'nowrap' }}>{props.title}</span>{props.titleExtra}</> : props.title}</h2>}
              {props.children && <div style={{ color: props.isLeather ? '#a67b5b' : '#2c1e16', lineHeight: '2', fontSize: '1.05rem', whiteSpace: 'pre-wrap', fontFamily: 'serif', margin: 0, paddingTop: props.isLeather ? '20px' : '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{props.children}</div>}
            </div>
          </div>
          {props.number && <div style={{ position: 'absolute', bottom: '15px', right: isLeftPage ? 'auto' : '20px', left: isLeftPage ? '20px' : 'auto', color: '#a67b5b', fontSize: '0.9rem', fontFamily: 'serif' }}>{props.number}</div>}
        </div>
      </div>
    </div>
  );
});


const authErrorMessage = (err: any) => {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'このメールアドレスはすでに登録されています。';
  if (code === 'auth/invalid-email') return 'メールアドレスの形式が正しくありません。';
  if (code === 'auth/weak-password') return 'パスワードは6文字以上にしてください。';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'メールアドレスまたはパスワードが違います。';
  return '通信に失敗しました。しばらくしてから再度お試しください。';
};

const SPINE_COLORS = ['#6b1f1f', '#1f3a5f', '#1f4d3a', '#5c4a1f', '#4a1f4d', '#1f4a4a', '#5f2f12'];
const spineColorFor = (id: string) => {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return SPINE_COLORS[sum % SPINE_COLORS.length];
};

const shelfSearchInputStyle: React.CSSProperties = {
  width: '90%', flexShrink: 0, background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(166,123,91,0.5)',
  color: '#d4af37', fontSize: '0.85rem', fontFamily: 'serif', outline: 'none', padding: '6px 10px', boxSizing: 'border-box',
};

// ---- 本棚（ユーザーごとに複数持てる）----
// users/{uid} に shelves（本棚の並び順と名前）と shelfOf（diaryId → 本棚ID）を保存する。
// shelfOf に記録のない本や、削除された本棚を指している本は、最初の本棚に並ぶ。
type Shelf = { id: string; name: string };
const DEFAULT_SHELF: Shelf = { id: 'default', name: '本棚' };
const newShelfId = () => `shelf_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const shelfSmallBtnStyle: React.CSSProperties = {
  background: 'transparent', border: '1px solid rgba(166,123,91,0.5)', color: '#a67b5b', fontSize: '0.75rem',
  fontFamily: 'serif', padding: '2px 8px', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.2s',
};

const BookshelfContent = ({ compact, diaries, shelves, shelfOf, currentUid, onSelect, onCreate, onJoin, onShowPublicList, onLogout, onAddShelf, onRenameShelf, onDeleteShelf, onMoveBook }: {
  compact: boolean, // スマホの横画面など、背の低い画面では左右2列に並べる
  diaries: DiaryData[], shelves: Shelf[], shelfOf: Record<string, string>, currentUid: string,
  onSelect: (id: string) => void, onCreate: () => void, onJoin: (code: string) => void, onShowPublicList: () => void, onLogout: () => void,
  onAddShelf: () => void, onRenameShelf: (shelf: Shelf) => void, onDeleteShelf: (shelf: Shelf) => void, onMoveBook: (diaryId: string, shelfId: string) => void,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [titleFilter, setTitleFilter] = useState('');
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [movingDiary, setMovingDiary] = useState<DiaryData | null>(null);

  const handleJoinClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!joinCode.trim()) return;
    onJoin(joinCode);
    setJoinCode('');
  };

  const shelfIdOf = (diaryId: string) => {
    const id = shelfOf[diaryId];
    return id && shelves.some(s => s.id === id) ? id : shelves[0].id;
  };
  const keyword = titleFilter.trim().toLowerCase();

  const handleSpineClick = (d: DiaryData) => {
    if (isOrganizing) setMovingDiary(d);
    else onSelect(d.id);
  };

  const rowWidth = compact ? '100%' : '90%';

  const header = (
    <h1 style={{ color: '#d4af37', fontSize: compact ? '1.5rem' : '2rem', fontFamily: 'serif', textShadow: '2px 2px 4px rgba(0,0,0,0.8)', margin: compact ? '0 0 8px' : '10px 0 12px', flexShrink: 0, textAlign: 'center' }}>書斎</h1>
  );

  const searchRow = (
    <>
      <div style={{ display: 'flex', gap: '8px', width: rowWidth, flexShrink: 0 }}>
        <input value={titleFilter} onChange={e => setTitleFilter(e.target.value)} placeholder="本のタイトルで探す..." style={{ ...shelfSearchInputStyle, width: 'auto', flexGrow: 1, minWidth: 0 }} />
        <button
          onClick={(e) => { e.stopPropagation(); setIsOrganizing(v => !v); setMovingDiary(null); }}
          style={{ ...authBtnSmallStyle, fontSize: '0.85rem', whiteSpace: 'nowrap', backgroundColor: isOrganizing ? 'rgba(212,175,55,0.2)' : 'transparent', borderColor: isOrganizing ? '#d4af37' : 'rgba(166,123,91,0.5)' }}
        >{isOrganizing ? '整理を終える' : '◆ 整理する'}</button>
      </div>
      {isOrganizing && <div style={{ width: rowWidth, color: '#d4af37', fontSize: '0.8rem', fontFamily: 'serif', marginTop: '6px', flexShrink: 0 }}>移したい本の背表紙をクリックしてください。本棚の名前の変更・削除もできます。</div>}
    </>
  );

  const shelfList = (
      <div className="custom-scroll" style={{ width: '100%', flexGrow: 1, minHeight: 0, overflowY: 'auto', marginTop: compact ? 0 : '10px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {shelves.map(shelf => {
          const shelfBooks = diaries.filter(d => shelfIdOf(d.id) === shelf.id);
          const visibleBooks = keyword ? shelfBooks.filter(d => d.title.toLowerCase().includes(keyword)) : shelfBooks;
          return (
            <div key={shelf.id} style={{ flexShrink: 0, padding: '0 16px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '6px' }}>
                <span style={{ color: '#d4af37', fontFamily: 'serif', fontSize: '1.05rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shelf.name}</span>
                <span style={{ color: '#a67b5b', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{shelfBooks.length} 冊</span>
                <span style={{ flexGrow: 1 }} />
                {isOrganizing && <button onClick={(e) => { e.stopPropagation(); onRenameShelf(shelf); }} style={shelfSmallBtnStyle}>名前を変える</button>}
                {isOrganizing && shelf.id !== DEFAULT_SHELF.id && <button onClick={(e) => { e.stopPropagation(); onDeleteShelf(shelf); }} style={{ ...shelfSmallBtnStyle, color: '#b5651d', borderColor: 'rgba(181,101,29,0.6)' }}>削除</button>}
              </div>
              <div
                className="custom-scroll"
                style={{
                  width: '100%', height: '150px', overflowX: 'auto', overflowY: 'hidden',
                  display: 'flex', alignItems: 'flex-end', gap: '6px', padding: '10px 8px 0',
                  boxSizing: 'border-box', borderBottom: '8px solid #3a2410',
                  boxShadow: '0 6px 8px rgba(0,0,0,0.5), inset 0 -4px 6px rgba(0,0,0,0.3)',
                }}
              >
                {visibleBooks.length === 0 && (
                  <div style={{ color: '#a67b5b', fontStyle: 'italic', width: '100%', textAlign: 'center', alignSelf: 'center', fontSize: '0.85rem' }}>
                    {keyword && shelfBooks.length > 0 ? '条件に合う本はない' : 'まだ本がありません'}
                  </div>
                )}
                {/* 背表紙の幅・高さは絞り込みや移動で変わらないよう、本全体での並び順から決める */}
                {visibleBooks.map(d => [d, diaries.indexOf(d)] as const).map(([d, i]) => (
                  <div
                    key={d.id}
                    title={d.title}
                    onClick={(e) => { e.stopPropagation(); handleSpineClick(d); }}
                    style={{
                      width: i % 4 === 0 ? '38px' : i % 4 === 1 ? '50px' : i % 4 === 2 ? '42px' : '56px',
                      height: i % 3 === 0 ? '120px' : i % 3 === 1 ? '108px' : '132px', flexShrink: 0,
                      backgroundColor: spineColorFor(d.id), borderRadius: '2px 2px 0 0',
                      border: '1px solid rgba(0,0,0,0.5)', borderBottom: 'none',
                      outline: isOrganizing ? '1px dashed rgba(212,175,55,0.7)' : 'none', outlineOffset: '2px',
                      boxShadow: 'inset -4px 0 8px rgba(255,255,255,0.08), inset 4px 0 8px rgba(0,0,0,0.35), 3px 0 6px rgba(0,0,0,0.4)',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      position: 'relative', transition: 'transform 0.15s ease',
                    }}
                    onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-10px)'; }}
                    onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
                  >
                    {d.ownerId !== currentUid && <span style={{ position: 'absolute', top: '6px', fontSize: '0.65rem' }} title="共同執筆者として参加中">👥</span>}
                    {d.isPublic && <span style={{ position: 'absolute', top: '6px', right: '6px', fontSize: '0.65rem' }} title="公開中">🌐</span>}
                    <span style={{ writingMode: 'vertical-rl', color: '#e8d9b0', fontFamily: 'serif', fontSize: '0.8rem', letterSpacing: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxHeight: '80%', marginTop: '10px' }}>{d.title}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <button onClick={(e) => { e.stopPropagation(); onAddShelf(); }} style={{ ...authBtnSmallStyle, alignSelf: 'center', width: '90%', flexShrink: 0, borderStyle: 'dashed', fontSize: '0.9rem', marginBottom: '6px' }} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>＋ 本棚を増やす</button>
      </div>
  );

  const actions = (
    <>
      <button onClick={(e) => { e.stopPropagation(); onCreate(); }} style={{ ...authBtnSmallStyle, width: rowWidth, marginTop: '14px', flexShrink: 0 }} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>＋ 新しい本をつくる</button>
      <div style={{ display: 'flex', gap: '8px', width: rowWidth, marginTop: '10px', flexShrink: 0 }}>
        <input value={joinCode} onChange={e => setJoinCode(e.target.value)} onClick={e => e.stopPropagation()} placeholder="招待コードで参加（共同執筆者）" style={{ flexGrow: 1, minWidth: 0, background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(166,123,91,0.5)', color: '#d4af37', fontSize: '0.85rem', fontFamily: 'serif', outline: 'none', padding: '6px 10px', boxSizing: 'border-box' }} />
        <button onClick={handleJoinClick} style={{ ...authBtnSmallStyle, whiteSpace: 'nowrap' }} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>参加</button>
      </div>
      <button onClick={(e) => { e.stopPropagation(); onShowPublicList(); }} style={{ ...authBtnSmallStyle, width: rowWidth, marginTop: '10px', flexShrink: 0 }} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>◆ 公開本一覧へ</button>
      <button onClick={(e) => { e.stopPropagation(); onLogout(); }} style={{ marginTop: '12px', background: 'transparent', border: 'none', color: '#8b4513', fontSize: '0.85rem', cursor: 'pointer', opacity: 0.7, transition: 'all 0.3s ease', flexShrink: 0 }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#800000'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.7'; e.currentTarget.style.color = '#8b4513'; }}>◆ ログアウト</button>
    </>
  );

  return (
    <div style={{ display: 'flex', flexDirection: compact ? 'row' : 'column', alignItems: compact ? 'stretch' : 'center', gap: compact ? '20px' : 0, width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>
      {compact ? (
        <>
          <div className="custom-scroll" style={{ width: '38%', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', overflowY: 'auto', paddingRight: '4px' }}>
            {header}
            {searchRow}
            {actions}
          </div>
          <div style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {shelfList}
          </div>
        </>
      ) : (
        <>
          {header}
          {searchRow}
          {shelfList}
          {actions}
        </>
      )}

      {movingDiary && (
        <div onClick={() => setMovingDiary(null)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '80%', maxHeight: '80%', display: 'flex', flexDirection: 'column', backgroundColor: '#1f140e', border: '1px solid #a67b5b', boxShadow: '0 0 30px rgba(0,0,0,0.8)', padding: '20px', boxSizing: 'border-box' }}>
            <div style={{ color: '#d4af37', fontFamily: 'serif', fontSize: '1rem', marginBottom: '14px', lineHeight: '1.6', flexShrink: 0 }}>「{movingDiary.title}」を<br />どの本棚へ移しますか？</div>
            <div className="custom-scroll" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: 0 }}>
              {shelves.map(shelf => {
                const isCurrent = shelfIdOf(movingDiary.id) === shelf.id;
                return (
                  <button
                    key={shelf.id} disabled={isCurrent}
                    onClick={(e) => { e.stopPropagation(); onMoveBook(movingDiary.id, shelf.id); setMovingDiary(null); }}
                    style={{ ...authBtnSmallStyle, textAlign: 'left', flexShrink: 0, opacity: isCurrent ? 0.45 : 1, cursor: isCurrent ? 'default' : 'pointer' }}
                    onMouseOver={e => { if (!isCurrent) e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'; }} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}
                  >◆ {shelf.name}{isCurrent ? '（今ここにある）' : ''}</button>
                );
              })}
            </div>
            <button onClick={(e) => { e.stopPropagation(); setMovingDiary(null); }} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.85rem', cursor: 'pointer', marginTop: '14px', alignSelf: 'flex-end', flexShrink: 0 }}>やめる</button>
          </div>
        </div>
      )}
    </div>
  );
};

const PublicListContent = ({ compact, diaries, onSelect, onBack }: { compact: boolean, diaries: DiaryData[], onSelect: (diary: DiaryData) => void, onBack: () => void }) => {
  const [titleFilter, setTitleFilter] = useState('');
  const keyword = titleFilter.trim().toLowerCase();
  const visibleDiaries = keyword ? diaries.filter(d => d.title.toLowerCase().includes(keyword)) : diaries;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', height: '100%', overflow: 'hidden' }}>
      <h1 style={{ color: '#d4af37', fontSize: compact ? '1.5rem' : '2rem', fontFamily: 'serif', textShadow: '2px 2px 4px rgba(0,0,0,0.8)', margin: compact ? '0 0 8px' : '21px 0 15px', flexShrink: 0 }}>公開本一覧</h1>
      {diaries.length > 0 && (
        <input value={titleFilter} onChange={e => setTitleFilter(e.target.value)} placeholder="本のタイトルで探す..." style={{ ...shelfSearchInputStyle, marginBottom: compact ? '8px' : '12px' }} />
      )}
      <div className="custom-scroll" style={{ width: '90%', flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {diaries.length === 0 && <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' }}>まだ公開されている本はありません</div>}
        {diaries.length > 0 && visibleDiaries.length === 0 && <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' }}>条件に合う本がありません</div>}
        {visibleDiaries.map(d => (
          <div
            key={d.id}
            onClick={(e) => { e.stopPropagation(); onSelect(d); }}
            style={{ cursor: 'pointer', border: '1px solid rgba(166,123,91,0.4)', borderRadius: '4px', padding: '12px 16px', color: '#d4af37', fontFamily: 'serif', transition: 'all 0.2s' }}
            onMouseOver={e => { e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.15)'; }}
            onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            🌐 {d.title}
          </div>
        ))}
      </div>
      <button onClick={(e) => { e.stopPropagation(); onBack(); }} style={{ ...authBtnSmallStyle, width: '90%', marginTop: compact ? '10px' : '18px', flexShrink: 0 }} onMouseOver={e => e.currentTarget.style.backgroundColor = 'rgba(166,123,91,0.2)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>◆ 本棚へ戻る</button>
    </div>
  );
};

const CoverContent = ({ currentUser, activeDiaryId, diaryTitle, onAuthSuccess, onOpenBook, onBackToShelf }: {
  currentUser: AppUser | null,
  activeDiaryId: string | null,
  diaryTitle: string,
  onAuthSuccess: (userData: AppUser, initialDiaryId?: string) => void,
  onOpenBook: (e: React.MouseEvent) => void,
  onBackToShelf: () => void,
}) => {
  const [coverMode, setCoverMode] = useState<'menu' | 'login' | 'signup' | 'signup_title'>('menu');
  const [authData, setAuthData] = useState({ email: '', username: '', password: '', confirm: '', bookTitle: '私の日記' });
  const [isFading, setIsFading] = useState(false);

  const switchMode = (mode: 'menu' | 'login' | 'signup' | 'signup_title') => {
    setIsFading(true);
    setTimeout(() => { setCoverMode(mode); setIsFading(false); }, 400);
  };

  const handleLogin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!authData.email || !authData.password) return alert('メールアドレスとパスワードを入力してください。');
    try {
      const cred = await signInWithEmailAndPassword(auth, authData.email, authData.password);
      const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!userSnap.exists()) { alert('ユーザー情報が見つかりません。'); return; }
      const data = userSnap.data();
      const userData: AppUser = { uid: cred.user.uid, email: data.email, username: data.username };
      setIsFading(true); setTimeout(() => { onAuthSuccess(userData); setIsFading(false); }, 400);
    } catch (err) { console.error(err); alert(authErrorMessage(err)); }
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
      const cred = await createUserWithEmailAndPassword(auth, authData.email, authData.password);
      const diaryDoc = await addDoc(collection(db, 'diaries'), {
        title: authData.bookTitle, ownerId: cred.user.uid, memberIds: [cred.user.uid], isPublic: false, createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', cred.user.uid), {
        email: authData.email, username: authData.username, bio: '',
        createdAt: serverTimestamp(),
      });
      const userData: AppUser = { uid: cred.user.uid, email: authData.email, username: authData.username };
      setIsFading(true); setTimeout(() => { onAuthSuccess(userData, diaryDoc.id); setIsFading(false); }, 400);
    } catch (err) { console.error(err); alert(authErrorMessage(err)); }
  };

  return (
    <div onClick={(currentUser && activeDiaryId) ? onOpenBook : undefined} style={{ transition: 'opacity 0.4s ease, filter 0.4s ease', opacity: isFading ? 0 : 1, filter: isFading ? 'blur(10px)' : 'blur(0px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', cursor: (currentUser && activeDiaryId) ? 'pointer' : 'default' }}>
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
      ) : !activeDiaryId ? null : (
        <>
          <h1 style={{ color: '#d4af37', fontSize: '2.5rem', fontFamily: 'serif', textShadow: '2px 2px 4px rgba(0,0,0,0.8)', textAlign: 'center', lineHeight: '1.4' }}>{diaryTitle}</h1>
          <div style={{ position: 'absolute', bottom: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
            <div style={{ color: '#a67b5b', fontSize: '0.9rem', fontFamily: 'serif', animation: 'pulse 3s infinite', pointerEvents: 'none' }}>矢印または表紙をクリックして開きましょう。</div>
            <button onClick={(e) => { e.stopPropagation(); e.preventDefault(); onBackToShelf(); }} onPointerDown={e => { e.stopPropagation(); e.preventDefault(); }} onPointerUp={e => { e.stopPropagation(); e.preventDefault(); }} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.9rem', cursor: 'pointer', opacity: 0.7, transition: 'all 0.3s ease', position: 'relative', zIndex: 100 }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.7'; }}>◆ 本棚に戻る</button>
          </div>
        </>
      )}
    </div>
  );
};


// 著者ページの左側（名前と自己紹介）。書き換えられるのは自分のプロフィールだけ
// （他人のプロフィールはデータベースのルール上保存できないため、ボタン自体を出さない）
const ProfileContent = ({ initialProfile, userId, canEdit }: { initialProfile: AuthorProfile, userId: string | undefined, canEdit: boolean }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempData, setTempData] = useState({ name: initialProfile.name, bio: initialProfile.bio || '' });

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userId || !canEdit) return;
    if (!tempData.name.trim()) { alert("ユーザー名は必須です。"); return; }
    try {
      // 表示はプロフィールの購読で自動的に更新される
      await updateDoc(doc(db, 'users', userId), { username: tempData.name, bio: tempData.bio });
      setIsEditing(false);
    } catch (err) { console.error(err); alert('保存に失敗しました。'); }
  };

  const inputStyle: React.CSSProperties = { width: '100%', background: 'transparent', border: 'none', color: '#3a1c15', fontSize: '1.2rem', fontFamily: 'serif', outline: 'none', padding: 0, margin: 0, boxSizing: 'border-box', cursor: isEditing ? 'text' : 'default', userSelect: isEditing ? 'auto' : 'none' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div style={{ marginBottom: '15px', flexShrink: 0 }}>
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '5px' }}>ユーザー名</div>
        <input type="text" aria-label="ユーザー名" readOnly={!isEditing} value={isEditing ? tempData.name : initialProfile.name} maxLength={50} onChange={e => setTempData({ ...tempData, name: e.target.value })} style={inputStyle} />
      </div>
      <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '8px', flexShrink: 0 }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b' }}>自己紹介</div>
          {isEditing ? (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={(e) => { e.stopPropagation(); setIsEditing(false); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}>破棄</button>
              <button onClick={handleSave} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.8rem', padding: '2px 8px', cursor: 'pointer' }}>保存</button>
            </div>
          ) : canEdit && (
            <button onClick={(e) => { e.stopPropagation(); setTempData({ name: initialProfile.name, bio: initialProfile.bio || '' }); setIsEditing(true); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}>◆ 書き換える</button>
          )}
        </div>
        {isEditing ? (
          <>
            <textarea aria-label="自己紹介" value={tempData.bio} maxLength={200} onChange={e => setTempData({ ...tempData, bio: e.target.value })} className="custom-scroll" style={{ ...antiqueScrollbarStyle, width: '100%', flexGrow: 1, background: 'rgba(255,255,255,0.2)', border: '1px dashed rgba(166,123,91,0.5)', color: '#3a1c15', fontSize: '0.95rem', fontFamily: 'serif', lineHeight: '1.8', outline: 'none', resize: 'none', padding: '8px', boxSizing: 'border-box' }} />
            <div style={{ position: 'absolute', bottom: '5px', right: '10px', fontSize: '0.75rem', color: '#a67b5b', pointerEvents: 'none' }}>{tempData.bio.length} / 200</div>
          </>
        ) : (
          <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, fontSize: '0.95rem', color: '#3a1c15', lineHeight: '1.8', whiteSpace: 'pre-wrap', flexGrow: 1, paddingRight: '10px', paddingBottom: '8px', minHeight: 0 }}>{initialProfile.bio}</div>
        )}
      </div>
    </div>
  );
};


const SettingsContent = ({ diaryData, currentUid, isAuthor, isOwner, onReturnToShelf, onTogglePublic, onDeleteBook }: { diaryData: DiaryData | null, currentUid: string | undefined, isAuthor: boolean, isOwner: boolean, onReturnToShelf: (e: React.MouseEvent) => void, onTogglePublic: () => void, onDeleteBook: () => void }) => {
  const [copied, setCopied] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState(false);
  const diaryId = diaryData?.id;

  // 招待コードは著者だけが読める場所にある。まだ発行していなければ、ここで発行する
  useEffect(() => {
    if (!isAuthor || !diaryId || !currentUid) return;
    return onSnapshot(privateInviteRef(diaryId), snap => {
      if (snap.exists()) { setInviteCode(snap.data().code as string); setInviteError(false); return; }
      ensureInviteCode(diaryId, currentUid).catch(err => { console.error(err); setInviteError(true); });
    }, err => { console.error(err); setInviteError(true); });
  }, [isAuthor, diaryId, currentUid]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(formatInviteCode(inviteCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* クリップボードが使えない環境では何もしない */ }
  };

  const handleRotate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!diaryId || !currentUid) return;
    if (!window.confirm('招待コードを作り直しますか？今のコードは使えなくなります（すでに参加している著者はそのままです）。')) return;
    try { await rotateInviteCode(diaryId, currentUid); }
    catch (err) { console.error(err); alert('招待コードの作り直しに失敗しました。'); }
  };

  return (
    <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, display: 'flex', flexDirection: 'column', gap: '30px', marginTop: '10px', flexGrow: 1, paddingRight: '6px', paddingBottom: '10px' }}>
      {isAuthor && (
        <div>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px' }}>招待コード（共同執筆者として招待する）</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <code style={{ flexGrow: 1, fontSize: '0.9rem', color: '#3a1c15', background: 'rgba(166,123,91,0.1)', padding: '6px 10px', wordBreak: 'break-all', letterSpacing: '1px' }}>
              {inviteCode ? formatInviteCode(inviteCode) : inviteError ? '（読み込みに失敗）' : '発行中...'}
            </code>
            <button onClick={handleCopy} disabled={!inviteCode} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.8rem', padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap' }}>{copied ? 'コピー済' : 'コピー'}</button>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#a67b5b', marginTop: '8px' }}>共同執筆者は本棚の「招待コードで参加」欄にこのコードを入力すると、記録の作成・編集ができる状態でこの日記帳に参加できます。（現在 {diaryData?.memberIds.length ?? 0} 人が参加中）</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
            <span style={{ fontSize: '0.8rem', color: '#a67b5b', flexGrow: 1 }}>コードを知っている人は誰でも参加できます。意図しない人に知られたときは作り直してください。</span>
            <button onClick={handleRotate} disabled={!inviteCode} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.8rem', padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap' }}>コードを作り直す</button>
          </div>
        </div>
      )}
      {isOwner && (
        <div>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px' }}>公開設定</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.9rem', color: '#3a1c15' }}>{diaryData?.isPublic ? '🌐 公開中' : '非公開'}</span>
            <button onClick={(e) => { e.stopPropagation(); onTogglePublic(); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.8rem', padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap' }}>{diaryData?.isPublic ? '非公開にする' : '公開する'}</button>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#a67b5b', marginTop: '8px' }}>公開すると、ログイン済みの誰でも「公開本一覧」からこの日記帳を開き、記録を閲覧して「みんなの感想」ページにコメントできるようになります（記録の作成・編集はできません）。</div>
        </div>
      )}
      <div>
        <button onClick={onReturnToShelf} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.85rem', padding: '6px 14px', cursor: 'pointer' }}>◆ 本棚に戻る</button>
      </div>
      {isOwner && (
        <div>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px' }}>危険な操作</div>
          <button onClick={(e) => { e.stopPropagation(); onDeleteBook(); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #8b4513', color: '#8b4513', fontSize: '0.85rem', padding: '6px 14px', cursor: 'pointer', transition: 'all 0.3s ease' }} onMouseOver={e => { e.currentTarget.style.color = '#800000'; e.currentTarget.style.borderColor = '#800000'; }} onMouseOut={e => { e.currentTarget.style.color = '#8b4513'; e.currentTarget.style.borderColor = '#8b4513'; }}>◆ この日記帳を削除する</button>
        </div>
      )}
    </div>
  );
};

const EntryPageContent = ({ entry, diaryId, canEdit }: { entry: DiaryEntry, diaryId: string, canEdit: boolean }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [temp, setTemp] = useState({ title: entry.title, content: entry.content });

  useEffect(() => {
    if (!isEditing) setTemp({ title: entry.title, content: entry.content });
  }, [entry.title, entry.content, isEditing]);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!temp.title.trim() || !temp.content.trim()) { alert("題名と本文を刻まねばならない。"); return; }
    try {
      await updateDoc(doc(db, 'diaries', diaryId, 'entries', entry.id), { title: temp.title, content: temp.content, updatedAt: serverTimestamp() });
      setIsEditing(false);
    } catch (err) { console.error(err); alert('保存に失敗しました。'); }
  };

  if (isEditing) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <input aria-label="題名" value={temp.title} onChange={e => setTemp({ ...temp, title: e.target.value })} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '1.5rem', fontFamily: 'serif', outline: 'none', width: '100%', paddingBottom: '8px', marginBottom: '8px', flexShrink: 0 }} />
        <div style={{ fontSize: '0.85rem', color: '#a67b5b', marginBottom: '8px', flexShrink: 0 }}>{formatDate(parseEntryDate(entry.entry_date))}{entry.authorName ? `　by ${entry.authorName}` : ''}</div>
        <textarea aria-label="本文" value={temp.content} onChange={e => setTemp({ ...temp, content: e.target.value })} onPointerDown={e => e.stopPropagation()} className="custom-scroll" style={{ ...antiqueScrollbarStyle, background: 'rgba(255,255,255,0.2)', border: '1px dashed rgba(166,123,91,0.5)', color: '#2c1e16', fontSize: '1.05rem', fontFamily: 'serif', lineHeight: '2', outline: 'none', width: '100%', flexGrow: 1, resize: 'none', padding: '8px', boxSizing: 'border-box' }} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', flexShrink: 0 }}>
          <button onClick={(e) => { e.stopPropagation(); setIsEditing(false); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.85rem', cursor: 'pointer' }}>破棄</button>
          <button onClick={handleSave} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontSize: '0.85rem', padding: '4px 12px', cursor: 'pointer' }}>保存</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <h2 style={{ color: '#3a1c15', borderBottom: '2px solid #a67b5b', paddingBottom: '8px', marginTop: 0, fontSize: '1.5rem', fontFamily: 'serif', flexShrink: 0 }}>{entry.title}</h2>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '16px 0 8px', flexShrink: 0 }}>
        <span style={{ fontSize: '0.85rem', color: '#a67b5b' }}>{formatDate(parseEntryDate(entry.entry_date))}{entry.authorName ? `　by ${entry.authorName}` : ''}</span>
        {canEdit && <button onClick={(e) => { e.stopPropagation(); setIsEditing(true); }} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#a67b5b', fontSize: '0.8rem', cursor: 'pointer', padding: 0 }}>◆ 書き換える</button>}
      </div>
      <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, flexGrow: 1, color: '#2c1e16', lineHeight: '2', fontSize: '1.05rem', whiteSpace: 'pre-wrap', fontFamily: 'serif' }}>{entry.content}</div>
    </div>
  );
};

const ImpressionsContent = ({ impressions, onSubmit }: { impressions: Impression[], onSubmit: (text: string) => void }) => {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text.trim()) return;
    onSubmit(text);
    setText('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="custom-scroll" style={{ ...antiqueScrollbarStyle, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '14px', paddingRight: '6px', marginBottom: '10px' }}>
        {impressions.length === 0 && <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' }}>まだ感想は届いていない...</div>}
        {impressions.map(imp => (
          <div key={imp.id} style={{ borderBottom: '1px dotted rgba(166,123,91,0.4)', paddingBottom: '10px' }}>
            <div style={{ fontSize: '0.8rem', color: '#a67b5b', marginBottom: '4px' }}>{imp.authorName}</div>
            <div style={{ fontSize: '0.95rem', color: '#2c1e16', lineHeight: '1.7', whiteSpace: 'pre-wrap' }}>{imp.text}</div>
          </div>
        ))}
      </div>
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(166,123,91,0.3)', paddingTop: '10px' }}>
        <textarea value={text} onChange={e => setText(e.target.value)} onPointerDown={e => e.stopPropagation()} placeholder="感想を書く..." style={{ background: 'rgba(255,255,255,0.2)', border: '1px dashed rgba(166,123,91,0.5)', color: '#2c1e16', fontSize: '0.95rem', fontFamily: 'serif', lineHeight: '1.6', outline: 'none', width: '100%', height: '70px', resize: 'none', padding: '8px', boxSizing: 'border-box' }} />
        <button onClick={handleSubmit} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', padding: '6px 14px', cursor: 'pointer', alignSelf: 'flex-end' }}>投稿する</button>
      </div>
    </div>
  );
};

// ---- 日々の記録の絞り込み ----
// 検索語は「日々の記録」の目次ページすべてで共有する。App本体のstateに置くと入力のたびに
// 本全体（react-pageflip）が再描画されるため、本を包むProviderの中だけで持つ。
const EntryFilterContext = React.createContext<{
  query: string;
  setQuery: (query: string) => void;
} | null>(null);

const EntryFilterProvider = ({ children }: { children: React.ReactNode }) => {
  const [query, setQuery] = useState('');
  const value = useMemo(() => ({ query, setQuery }), [query]);
  return <EntryFilterContext.Provider value={value}>{children}</EntryFilterContext.Provider>;
};

// 題名・本文・著者名のいずれかに、空白で区切ったすべての語が含まれる記録を残す
const filterEntries = (entries: DiaryEntry[], query: string) => {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const indexed = entries.map((entry, index) => ({ entry, index }));
  if (terms.length === 0) return indexed;
  return indexed.filter(({ entry }) => {
    const haystack = `${entry.title}\n${entry.content}\n${entry.authorName ?? ''}`.toLowerCase();
    return terms.every(t => haystack.includes(t));
  });
};

const DiaryTocSearchBox = () => {
  const ctx = useContext(EntryFilterContext);
  if (!ctx) return null;
  return (
    <input
      value={ctx.query} placeholder="記録を探す..."
      onChange={e => ctx.setQuery(e.target.value)}
      onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      style={{ width: '45%', minWidth: 0, background: 'rgba(255,255,255,0.3)', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '0.85rem', fontWeight: 'normal', fontFamily: 'serif', outline: 'none', padding: '3px 6px', boxSizing: 'border-box' }}
    />
  );
};

const DiaryTocList = ({ entries, tocPageNumber, perPage, onJump }: {
  entries: DiaryEntry[];
  tocPageNumber: number;
  perPage: number;
  onJump: (e: React.MouseEvent | React.PointerEvent, entryIndex: number) => void;
}) => {
  const ctx = useContext(EntryFilterContext);
  const query = ctx?.query ?? '';
  const isFiltering = query.trim() !== '';
  const matched = filterEntries(entries, query);
  const pageItems = matched.slice(tocPageNumber * perPage, (tocPageNumber + 1) * perPage);

  const itemStyle: React.CSSProperties = { cursor: 'pointer', borderBottom: '1px dotted rgba(166,123,91,0.5)', paddingBottom: '6px', fontSize: '1.05rem', transition: 'all 0.2s', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' };
  const emptyStyle: React.CSSProperties = { color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '10px' }}>
      {pageItems.map(({ entry, index }) => (
        <div
          key={`toc-item-${entry.id || index}`} onClick={(e) => onJump(e, index)}
          className="toc-link" style={itemStyle}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '65%', fontFamily: 'serif' }}>{entry.title}</span>
          <span style={{ fontSize: '0.85rem', color: '#a67b5b', fontFamily: 'serif' }}>{formatDate(parseEntryDate(entry.entry_date))}</span>
        </div>
      ))}
      {tocPageNumber === 0 && matched.length === 0 && (
        <div style={emptyStyle}>{isFiltering ? '該当する記録は見つからない...' : 'まだ記録は刻まれていない...'}</div>
      )}
    </div>
  );
};

function App() {
  const [currentPage, setCurrentPage] = useState(0);
  const [bookState, setBookState] = useState('read');
  const [isZoomed, setIsZoomed] = useState(false);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [impressions, setImpressions] = useState<Impression[]>([]);
  const [myDiaries, setMyDiaries] = useState<DiaryData[]>([]);
  const [publicDiaries, setPublicDiaries] = useState<DiaryData[]>([]);
  const [showPublicList, setShowPublicList] = useState(false);
  const [openedPublicDiary, setOpenedPublicDiary] = useState<DiaryData | null>(null);
  const [activeDiaryId, setActiveDiaryId] = useState<string | null>(null);
  const diaryData = myDiaries.find(d => d.id === activeDiaryId) ?? openedPublicDiary;
  const [userProfile, setUserProfile] = useState<{ name: string, bio: string, createdAt: string }>({ name: "詠唱中...", bio: "...", createdAt: "..." });
  // 開いている日記帳の著者（共同執筆者）全員のプロフィール。uid → プロフィール
  const [authorProfiles, setAuthorProfiles] = useState<Record<string, AuthorProfile>>({});
  const [authResolved, setAuthResolved] = useState(false);
  // 自分の本棚の一覧と、どの本をどの本棚に置いているか（ユーザーごとの設定として users/{uid} に保存する）
  const [shelves, setShelves] = useState<Shelf[]>([DEFAULT_SHELF]);
  const [shelfOf, setShelfOf] = useState<Record<string, string>>({});

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const isAuthor = !!diaryData && !!currentUser && diaryData.memberIds.includes(currentUser.uid);
  const isOwner = !!diaryData && !!currentUser && diaryData.ownerId === currentUser.uid;

  const [isJumping, setIsJumping] = useState(false);
  const [bookKey, setBookKey] = useState(0);
  const BASE_PAGE_WIDTH = 400;
  const BASE_PAGE_HEIGHT = 550;
  const viewport = useViewport();
  const compact = viewport.isCompact;
  // 背の低い画面では矢印を縦に並べて左右の余白を詰め、本を開いたときの拡大もしない（拡大するとはみ出すため）
  const COMPACT_SIDE_RESERVED = 60;
  const ZOOM_SCALE = compact ? 1 : 1.35;

  // ウィンドウサイズに応じて、本のページ自体の実寸を決める（CSSでの見た目上の縮小ではなく、
  // react-pageflipに渡すwidth/heightそのものを変えることで、内部レイアウトとのズレを防ぐ）
  const pageSize = useMemo(() => {
    const HORIZONTAL_RESERVED = compact ? COMPACT_SIDE_RESERVED * 2 : 260; // 左右の矢印ボタン用の余白
    const VERTICAL_RESERVED = compact ? 12 : 40;
    const MIN_SCALE = 0.4;
    const scale = Math.max(
      MIN_SCALE,
      Math.min(1, (viewport.width - HORIZONTAL_RESERVED) / (BASE_PAGE_WIDTH * 2), (viewport.height - VERTICAL_RESERVED) / BASE_PAGE_HEIGHT)
    );
    // 小刻みな再計算・再マウントを避けるため10px単位に丸める
    return {
      width: Math.round((BASE_PAGE_WIDTH * scale) / 10) * 10,
      height: Math.round((BASE_PAGE_HEIGHT * scale) / 10) * 10,
    };
  }, [viewport.width, viewport.height, compact]);
  const fontScale = pageSize.width / BASE_PAGE_WIDTH;
  const appContainerRef = useRef<HTMLDivElement>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const bookRef = useRef<any>(null);
  const isAnimating = useRef(false);
  const targetPageRef = useRef<number | null>(null);
  const entriesLenRef = useRef<number>(-1);
  const flipCountRef = useRef(0);
  const maxFlipsRef = useRef(0);
  const pendingArriveActionRef = useRef<(() => void) | null>(null);
  const closingToShelfRef = useRef(false);
  const singlePageFlipRef = useRef(false); // 矢印で1ページだけめくっている最中（文字を消さずにめくる）
  const returnToPublicListRef = useRef(false);

  // 全画面表示の切り替えで「全画面」ボタンの表示を更新する
  const [, setFullscreenTick] = useState(0);
  useEffect(() => {
    const onChange = () => setFullscreenTick(t => t + 1);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  // Firebase Authのログイン状態を監視し、対応するユーザー情報を読み込む
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
      if (fbUser) {
        const snap = await getDoc(doc(db, 'users', fbUser.uid));
        if (snap.exists()) {
          const data = snap.data();
          setCurrentUser({ uid: fbUser.uid, email: data.email, username: data.username });
        } else {
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
        setActiveDiaryId(null);
        setShelves([DEFAULT_SHELF]);
        setShelfOf({});
      }
      setAuthResolved(true);
    });
    return unsubscribe;
  }, []);

  // 自分が著者として参加している日記帳の一覧（本棚）をリアルタイムに購読する
  useEffect(() => {
    if (!currentUser) { setMyDiaries([]); return; }
    const myDiariesQuery = query(collection(db, 'diaries'), where('memberIds', 'array-contains', currentUser.uid));
    const unsubscribe = onSnapshot(myDiariesQuery, snap => {
      setMyDiaries(snap.docs.map(d => {
        const data = d.data();
        return { id: d.id, title: data.title, ownerId: data.ownerId, memberIds: data.memberIds || [], isPublic: !!data.isPublic };
      }));
    });
    return unsubscribe;
  }, [currentUser?.uid]);

  // 公開本一覧を表示している間だけ、公開されている日記帳をリアルタイムに購読する
  useEffect(() => {
    if (!currentUser || !showPublicList) { setPublicDiaries([]); return; }
    const publicQuery = query(collection(db, 'diaries'), where('isPublic', '==', true));
    const unsubscribe = onSnapshot(publicQuery, snap => {
      setPublicDiaries(snap.docs.map(d => {
        const data = d.data();
        return { id: d.id, title: data.title, ownerId: data.ownerId, memberIds: data.memberIds || [], isPublic: !!data.isPublic };
      }));
    });
    return unsubscribe;
  }, [currentUser?.uid, showPublicList]);

  // 自分のプロフィールをリアルタイムに購読する
  useEffect(() => {
    if (!currentUser) return;
    const unsubscribe = onSnapshot(doc(db, 'users', currentUser.uid), snap => {
      if (snap.exists()) {
        const data = snap.data();
        const createdAt: Timestamp | undefined = data.createdAt;
        setUserProfile({ name: data.username, bio: data.bio || '', createdAt: createdAt ? formatDate(createdAt.toDate()) : '' });
        if (Array.isArray(data.shelves)) {
          const stored = data.shelves as Shelf[];
          setShelves(stored.some(s => s.id === DEFAULT_SHELF.id) ? stored : [DEFAULT_SHELF, ...stored]);
          setShelfOf(data.shelfOf || {});
        } else {
          // 以前の版の「分類」（shelfCategories: diaryId → 分類名）があれば、同じ名前の本棚に移し替える
          const oldCategories: Record<string, string> = data.shelfCategories || {};
          const names = [...new Set(Object.values(oldCategories))];
          const migratedShelves = [DEFAULT_SHELF, ...names.map(name => ({ id: newShelfId(), name }))];
          const migratedShelfOf = Object.fromEntries(Object.entries(oldCategories).map(([diaryId, name]) => [diaryId, migratedShelves.find(s => s.name === name)!.id]));
          setShelves(migratedShelves);
          setShelfOf(migratedShelfOf);
          if (names.length > 0) {
            updateDoc(doc(db, 'users', currentUser.uid), { shelves: migratedShelves, shelfOf: migratedShelfOf, shelfCategories: deleteField() })
              .catch(err => console.error('本棚データの移行に失敗しました', err));
          }
        }
      }
    });
    return unsubscribe;
  }, [currentUser?.uid]);

  // 日記帳の著者（共同執筆者）全員のプロフィールをリアルタイムに購読する。
  // 著者ごとに見開きがあるので、めくった先の著者もすぐ表示でき、プロフィールの書き換えも即座に反映される
  const memberIdsKey = diaryData?.memberIds.join(',') ?? '';
  useEffect(() => {
    if (!memberIdsKey) return;
    const unsubscribes = memberIdsKey.split(',').map(uid => onSnapshot(
      doc(db, 'users', uid),
      snap => {
        const data = snap.data();
        const createdAt: Timestamp | undefined = data?.createdAt;
        const profile: AuthorProfile = data
          ? { name: data.username, bio: data.bio || '', createdAt: createdAt ? formatDate(createdAt.toDate()) : '' }
          : { name: '（不明な著者）', bio: '', createdAt: '' };
        setAuthorProfiles(prev => ({ ...prev, [uid]: profile }));
      },
      err => {
        console.error(`著者情報の取得に失敗しました (uid: ${uid})`, err);
        setAuthorProfiles(prev => ({ ...prev, [uid]: { name: '（読み込みに失敗）', bio: '', createdAt: '' } }));
      },
    ));
    return () => unsubscribes.forEach(unsubscribe => unsubscribe());
  }, [memberIdsKey]);

  // 開く日記帳が切り替わったら、必ず表紙（閉じた状態）から表示し直す
  // （別の日記帳の途中のページ番号が残っていると、ページ数の少ない新しい日記帳などで表示が崩れるため）
  useEffect(() => {
    setCurrentPage(0);
    setIsZoomed(false);
    setIsJumping(false);
    isAnimating.current = false;
    targetPageRef.current = null;
    appContainerRef.current?.classList.remove('is-pre-flipping');
  }, [activeDiaryId]);

  // 開いている日記帳の記録一覧をリアルタイムに購読する（他のメンバーの更新も即座に反映される）
  useEffect(() => {
    if (!activeDiaryId) { setEntries([]); return; }
    entriesLenRef.current = -1;
    const entriesQuery = query(collection(db, 'diaries', activeDiaryId, 'entries'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(entriesQuery, snap => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() })) as DiaryEntry[];
      setEntries(list);
      if (list.length !== entriesLenRef.current) { entriesLenRef.current = list.length; setBookKey(k => k + 1); }
    });
    return unsubscribe;
  }, [activeDiaryId]);

  // 開いている日記帳の感想一覧をリアルタイムに購読する
  useEffect(() => {
    if (!activeDiaryId) { setImpressions([]); return; }
    const impressionsQuery = query(collection(db, 'diaries', activeDiaryId, 'impressions'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(impressionsQuery, snap => {
      setImpressions(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Impression[]);
    });
    return unsubscribe;
  }, [activeDiaryId]);

  const authorListLeftIndex = 3;
  const authorListRightIndex = 4;
  // 著者一覧の後に、著者1人につき1見開き（左：名前と自己紹介、右：作成日と執筆した頁数）を置く
  const authorIds = diaryData?.memberIds ?? [];
  const authorSpreadCount = Math.max(1, authorIds.length); // 読み込み前でも見開きを1つ確保してページ番号を安定させる
  const authorPageLeftIndex = (i: number) => 5 + i * 2;

  const ENTRIES_PER_TOC_PAGE = 7;
  let diaryTocPagesCount = Math.max(2, Math.ceil(entries.length / ENTRIES_PER_TOC_PAGE));
  if (diaryTocPagesCount % 2 !== 0) diaryTocPagesCount++;

  const diaryTocStartIndex = authorPageLeftIndex(authorSpreadCount);
  const diaryStartIndex = diaryTocStartIndex + diaryTocPagesCount;
  const createPageIndex = isAuthor ? diaryStartIndex + entries.length : -1;
  const impressionsPageIndex = (isAuthor ? createPageIndex + 1 : diaryStartIndex + entries.length);

  // 設定ページは（存在する場合）必ず最後のコンテンツページ＝裏表紙見返しの直前になるようにする。
  // そのための白紙埋めページは、設定ページの「前」に必要な場合だけ挿入する。
  let nextIndex = impressionsPageIndex + 1;
  let blankPageIndex = -1;
  let settingsPageIndex = -1;
  if (isAuthor) {
    if (nextIndex % 2 === 0) { blankPageIndex = nextIndex; nextIndex++; }
    settingsPageIndex = nextIndex;
    nextIndex++;
  } else if (nextIndex % 2 !== 0) {
    blankPageIndex = nextIndex;
    nextIndex++;
  }
  const insideBackIndex = nextIndex++;
  const backCoverIndex = nextIndex++;

  const isFlipping = bookState !== 'read' || isJumping;
  const isResting = bookState === 'read';

  let shiftX = '0px';
  if (currentPage === 0 && isResting && !isZoomed) shiftX = `-${pageSize.width / 2}px`;
  else if (currentPage === backCoverIndex && isResting && !isZoomed) shiftX = `${pageSize.width / 2}px`;

  const getBaseIndex = (index: number) => (index === 0) ? 0 : (index % 2 !== 0 ? index : index - 1);

  const sections = [0, 2, authorListLeftIndex, diaryTocStartIndex, ...(isAuthor ? [createPageIndex, impressionsPageIndex, settingsPageIndex] : [impressionsPageIndex]), insideBackIndex];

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
    // 指でめくっている間と、矢印で1ページだけめくっている間は再描画せず、文字も表示したままにする
    if (e.data === 'user_fold') return;
    if (singlePageFlipRef.current && e.data !== 'read') return;
    if (e.data === 'read') { singlePageFlipRef.current = false; bookTouch.onBookSettled(); }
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
            if (pendingArriveActionRef.current) {
              const action = pendingArriveActionRef.current;
              pendingArriveActionRef.current = null;
              action();
            }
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
          if (closingToShelfRef.current) {
            closingToShelfRef.current = false;
            setCurrentPage(0);
            setActiveDiaryId(null);
            if (returnToPublicListRef.current) {
              returnToPublicListRef.current = false;
              setShowPublicList(true);
            }
            setOpenedPublicDiary(null);
          }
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
      if (baseCurrent === baseTarget) { return; }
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
    if (!currentUser || !activeDiaryId) return;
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
    else turnSinglePage('next');
  };

  // 隣の見開きへ1ページめくる。指でめくるときと同じく、文字を見せたまま影を付けてめくる
  // （フェードアウトは、途中のページを何枚も高速にめくる「遠くへ飛ぶ」ときと表紙の開閉だけに使う）
  const turnSinglePage = (direction: 'next' | 'prev') => {
    const pageFlip = bookRef.current?.pageFlip();
    if (!pageFlip) return;
    changeFlipSpeed(700);
    bookTouch.enableFoldShadow();
    singlePageFlipRef.current = true;
    isAnimating.current = true;
    if (direction === 'next') pageFlip.flipNext('bottom'); else pageFlip.flipPrev('bottom');
  };

  const goPrev = (e: React.MouseEvent) => {
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;
    if (currentPage === 1) { handleCloseToFront(e); }
    else if (currentPage === backCoverIndex) { handleOpenFromBack(e); }
    else turnSinglePage('prev');
  };


  // 通常のページは指に追従してめくる。表紙の開閉は本の移動と拡大を伴うので、スワイプで既存の動きを再生する
  const getTouchCoverAction = (direction: FlipDirection) => {
    if (direction === 'forward') {
      if (currentPage === backCoverIndex) return 'none';
      return currentPage === 0 || currentPage === insideBackIndex - 1 ? 'cover' : 'page';
    }
    if (currentPage === 0) return 'none';
    return currentPage === 1 || currentPage === backCoverIndex ? 'cover' : 'page';
  };

  const bookTouch = useBookTouchFlip({
    getPageFlip: () => bookRef.current?.pageFlip(),
    isBusy: () => isAnimating.current || !!appContainerRef.current?.classList.contains('is-pre-flipping'),
    setBusy: (busy) => { isAnimating.current = busy; },
    getCoverAction: getTouchCoverAction,
    onCoverSwipe: (direction, e) => { if (direction === 'forward') goNext(e); else goPrev(e); },
  });

  const handleSaveEntry = async () => {
    const titleVal = titleRef.current?.value || '';
    const contentVal = contentRef.current?.value || '';
    if (!titleVal.trim() || !contentVal.trim()) { alert("題名と本文を刻まねばならない。"); return; }
    if (!currentUser || !activeDiaryId) return;
    try {
      await addDoc(collection(db, 'diaries', activeDiaryId, 'entries'), {
        entry_date: new Date().toISOString().split('T')[0],
        title: titleVal,
        content: contentVal,
        authorId: currentUser.uid,
        authorName: userProfile.name,
        createdAt: serverTimestamp(),
      });
      if (titleRef.current) titleRef.current.value = '';
      if (contentRef.current) contentRef.current.value = '';
      jumpToPage(null, diaryTocStartIndex);
    } catch (error) { console.error(error); alert('保存に失敗しました。'); }
  };

  const handleDeleteEntry = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!activeDiaryId) return;
    if (!window.confirm("記録を消し去りますか？")) return;
    const contentWrapper = (e.currentTarget as HTMLElement).closest('.page-content-wrapper') as HTMLElement;
    if (contentWrapper) { contentWrapper.style.opacity = '0'; contentWrapper.style.filter = 'blur(10px)'; contentWrapper.style.transform = 'scale(0.95)'; }
    setTimeout(async () => {
      try {
        await deleteDoc(doc(db, 'diaries', activeDiaryId, 'entries', id));
        jumpToPage(null, diaryTocStartIndex);
      } catch (error) { console.error(error); alert('削除に失敗しました。'); }
    }, 1500);
  };

  const handleAddImpression = async (text: string) => {
    if (!currentUser || !activeDiaryId) return;
    if (!text.trim()) return;
    try {
      await addDoc(collection(db, 'diaries', activeDiaryId, 'impressions'), {
        text: text.trim(),
        authorId: currentUser.uid,
        authorName: userProfile.name,
        createdAt: serverTimestamp(),
      });
    } catch (error) { console.error(error); alert('感想の投稿に失敗しました。'); }
  };

  const handleJoinDiary = async (code: string) => {
    if (!currentUser || !code.trim()) return;
    try {
      const joinedDiaryId = await joinWithInviteCode(code, currentUser.uid);
      setActiveDiaryId(joinedDiaryId);
      alert('日記帳に参加しました。');
    } catch (err) {
      console.error(err);
      alert(err instanceof InviteError ? err.message : '参加に失敗しました。招待コードを確認してください。');
    }
  };

  const handleTogglePublic = async () => {
    if (!currentUser || !diaryData || !isOwner) return;
    try {
      await updateDoc(doc(db, 'diaries', diaryData.id), { isPublic: !diaryData.isPublic });
    } catch (err) { console.error(err); alert('公開設定の変更に失敗しました。'); }
  };

  const handleDeleteBook = async () => {
    if (!currentUser || !diaryData || !isOwner) return;
    if (!window.confirm('この日記帳を完全に削除しますか？記録や感想もすべて消え、元に戻せません。')) return;
    try {
      const [entriesSnap, impressionsSnap] = await Promise.all([
        getDocs(collection(db, 'diaries', diaryData.id, 'entries')),
        getDocs(collection(db, 'diaries', diaryData.id, 'impressions')),
      ]);
      const batch = writeBatch(db);
      entriesSnap.forEach(d => batch.delete(d.ref));
      impressionsSnap.forEach(d => batch.delete(d.ref));
      await addInviteDeletion(batch, diaryData.id);
      batch.delete(doc(db, 'diaries', diaryData.id));
      if (shelfOf[diaryData.id]) {
        batch.update(doc(db, 'users', currentUser.uid), { [`shelfOf.${diaryData.id}`]: deleteField() });
      }
      await batch.commit();
      setActiveDiaryId(null);
      setOpenedPublicDiary(null);
    } catch (err) { console.error(err); alert('削除に失敗しました。'); }
  };

  const SHELF_NAME_MAX = 20;
  const askShelfName = (message: string, initial: string) => {
    const input = window.prompt(message, initial);
    if (input === null) return null;
    const name = input.trim().slice(0, SHELF_NAME_MAX);
    if (!name) { alert('本棚の名前を入力してください。'); return null; }
    return name;
  };

  const handleAddShelf = async () => {
    if (!currentUser) return;
    const name = askShelfName(`新しい本棚の名前を入力してください（${SHELF_NAME_MAX}文字まで）`, '新しい本棚');
    if (!name) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), { shelves: [...shelves, { id: newShelfId(), name }] });
    } catch (err) { console.error(err); alert('本棚の追加に失敗しました。'); }
  };

  const handleRenameShelf = async (shelf: Shelf) => {
    if (!currentUser) return;
    const name = askShelfName(`本棚の新しい名前を入力してください（${SHELF_NAME_MAX}文字まで）`, shelf.name);
    if (!name || name === shelf.name) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), { shelves: shelves.map(s => s.id === shelf.id ? { ...s, name } : s) });
    } catch (err) { console.error(err); alert('名前の変更に失敗しました。'); }
  };

  const handleDeleteShelf = async (shelf: Shelf) => {
    if (!currentUser || shelf.id === DEFAULT_SHELF.id) return;
    if (!window.confirm(`本棚「${shelf.name}」を削除しますか？\n中の本は消えずに「${shelves[0].name}」へ戻ります。`)) return;
    // この本棚に置いていた本の記録を消すと、その本は最初の本棚に並ぶ
    const releasedBooks = Object.entries(shelfOf).filter(([, shelfId]) => shelfId === shelf.id).map(([diaryId]) => diaryId);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        shelves: shelves.filter(s => s.id !== shelf.id),
        ...Object.fromEntries(releasedBooks.map(diaryId => [`shelfOf.${diaryId}`, deleteField()])),
      });
    } catch (err) { console.error(err); alert('本棚の削除に失敗しました。'); }
  };

  const handleMoveBook = async (diaryId: string, shelfId: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        // 本棚一覧がまだ保存されていない（最初の本棚しかない）場合に備えて、一覧も一緒に保存する
        shelves,
        [`shelfOf.${diaryId}`]: shelfId === DEFAULT_SHELF.id ? deleteField() : shelfId,
      });
    } catch (err) { console.error(err); alert('本の移動に失敗しました。'); }
  };

  const handleCreateBook = async () => {
    if (!currentUser) return;
    const title = window.prompt('新しい日記のタイトルを入力してください', '新しい日記');
    if (!title || !title.trim()) return;
    try {
      const newDoc = await addDoc(collection(db, 'diaries'), {
        title: title.trim(), ownerId: currentUser.uid, memberIds: [currentUser.uid], isPublic: false, createdAt: serverTimestamp(),
      });
      setActiveDiaryId(newDoc.id);
    } catch (err) { console.error(err); alert('作成に失敗しました。'); }
  };

  const handleSelectPublicDiary = (diary: DiaryData) => {
    setOpenedPublicDiary(diary);
    setShowPublicList(false);
    setActiveDiaryId(diary.id);
  };

  const handleReturnToShelf = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAnimating.current || appContainerRef.current?.classList.contains('is-pre-flipping')) return;

    returnToPublicListRef.current = !!openedPublicDiary;

    const baseCur = getBaseIndex(currentPage);
    if (baseCur === 0) {
      // 表紙が閉じた状態（開いていない）なので、そのまま本棚（または公開本一覧）に戻る
      setActiveDiaryId(null);
      setOpenedPublicDiary(null);
      if (returnToPublicListRef.current) { returnToPublicListRef.current = false; setShowPublicList(true); }
      return;
    }
    if (baseCur === 1) {
      // 表紙のすぐ手前なので、そのまま閉じるアニメーションを再生する
      closingToShelfRef.current = true;
      handleCloseToFront(e);
      return;
    }
    // 表紙から離れたページ（設定ページなど）にいる場合は、まず表紙手前までワープしてから閉じる
    closingToShelfRef.current = true;
    pendingArriveActionRef.current = () => handleCloseToFront(e);
    jumpToPage(e, 1);
  };

  const bookPages = [];
  const tocItemStyle = { cursor: 'pointer', borderBottom: '1px dotted #a67b5b', paddingBottom: '6px', fontSize: '1.2rem', transition: 'all 0.2s' };

  bookPages.push(
    <Page key="cover-front" pageIndex={0} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} isLeather={true} keepTextVisible={true}>
      <CoverContent
        currentUser={currentUser}
        activeDiaryId={activeDiaryId}
        diaryTitle={diaryData?.title || ''}
        onAuthSuccess={(data, initialDiaryId) => { setCurrentUser(data); if (initialDiaryId) setActiveDiaryId(initialDiaryId); }}
        onOpenBook={handleOpenFromFront}
        onBackToShelf={() => setActiveDiaryId(null)}
      />
    </Page>,
    <Page key="cover-inside" pageIndex={1} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} isLeather={true}></Page>,
    <Page key="toc" pageIndex={2} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="目次">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px' }}>
        <div onClick={(e) => jumpToPage(e, authorListLeftIndex)} className="toc-link" style={tocItemStyle}>◆ 著者</div>
        <div onClick={(e) => jumpToPage(e, diaryTocStartIndex)} className="toc-link" style={tocItemStyle}>◆ 日々の記録</div>        {isAuthor && <div onClick={(e) => jumpToPage(e, createPageIndex)} className="toc-link" style={tocItemStyle}>◆ 新しい記録を書く</div>}
        <div onClick={(e) => jumpToPage(e, impressionsPageIndex)} className="toc-link" style={tocItemStyle}>◆ みんなの感想</div>
        {isAuthor ? (
          <div onClick={(e) => jumpToPage(e, settingsPageIndex)} className="toc-link" style={tocItemStyle}>◆ 設定</div>
        ) : (
          <div onClick={handleReturnToShelf} className="toc-link" style={tocItemStyle}>◆ 本棚に戻る</div>
        )}
      </div>
    </Page>
  );

  bookPages.push(
    <Page key="author-list-left" pageIndex={authorListLeftIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="著者一覧">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px' }}>
        {authorIds.map((uid, i) => (
          <div
            key={uid}
            onClick={(e) => jumpToPage(e, authorPageLeftIndex(i))}
            className="toc-link" style={tocItemStyle}
          >
            ◆ {(authorProfiles[uid] ?? LOADING_PROFILE).name}{uid === diaryData?.ownerId ? '（所有者）' : ''}
          </div>
        ))}
        {authorIds.length === 0 && <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', marginTop: '30px' }}>著者情報を読み込み中...</div>}
      </div>
    </Page>
  );

  bookPages.push(
    <Page key="author-list-right" pageIndex={authorListRightIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '50px' }}>
        <div style={{ textAlign: 'center', width: '100%' }}>
          <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>共同執筆者数</div>
          <div style={{ fontSize: '4rem', color: '#d4af37', fontFamily: 'serif', textShadow: '1px 1px 3px rgba(0,0,0,0.1)', marginTop: '10px' }}>{authorIds.length} <span style={{ fontSize: '1.5rem', color: '#3a1c15' }}>人</span></div>
        </div>
        <div style={{ color: '#a67b5b', fontStyle: 'italic', textAlign: 'center', fontSize: '0.9rem' }}>名前をクリックすると、そのページが開く。</div>
      </div>
    </Page>
  );

  for (let i = 0; i < authorSpreadCount; i++) {
    const uid = authorIds[i] as string | undefined; // 著者一覧の読み込み前は undefined
    const profile = (uid && authorProfiles[uid]) || LOADING_PROFILE;
    const writtenPages = uid ? entries.filter(entry => entry.authorId === uid).length : 0;
    bookPages.push(
      <Page key={`author-left-${uid ?? i}`} pageIndex={authorPageLeftIndex(i)} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="著者">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '10px', height: '100%' }}>
          <div style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px double #a67b5b', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(166, 123, 91, 0.1)', marginBottom: '20px', boxShadow: '0 0 15px rgba(166,123,91,0.2)', flexShrink: 0, overflow: 'hidden' }}>
            <span style={{ fontSize: '3rem', opacity: 0.8 }}>👤</span>
          </div>
          <div style={{ width: '100%', padding: '0 10px', display: 'flex', flexDirection: 'column', flexGrow: 1, overflow: 'hidden' }}>
            {/* key を著者ごとに分け、書き換え途中の内容が別の著者のページに混ざらないようにする */}
            <ProfileContent key={uid ?? 'loading'} initialProfile={profile} userId={uid} canEdit={!!uid && uid === currentUser?.uid} />
          </div>
        </div>
      </Page>,
      <Page key={`author-right-${uid ?? i}`} pageIndex={authorPageLeftIndex(i) + 1} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '50px' }}>
          {authorIds.length > 1 && <div style={{ color: '#a67b5b', fontSize: '0.85rem', fontFamily: 'serif' }}>{i + 1} / {authorIds.length} 人目</div>}
          <div style={{ textAlign: 'center', width: '100%' }}>
            <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>アカウント作成日</div>
            <div style={{ fontSize: '1.2rem', color: '#3a1c15', marginTop: '10px' }}>{profile.createdAt}</div>
          </div>
          <div style={{ textAlign: 'center', width: '100%' }}>
            <div style={{ fontSize: '0.85rem', color: '#a67b5b', borderBottom: '1px solid rgba(166,123,91,0.3)', paddingBottom: '3px', marginBottom: '10px', margin: '0 40px' }}>この本で執筆した頁</div>
            <div style={{ fontSize: '4rem', color: '#d4af37', fontFamily: 'serif', textShadow: '1px 1px 3px rgba(0,0,0,0.1)', marginTop: '10px' }}>{writtenPages} <span style={{ fontSize: '1.5rem', color: '#3a1c15' }}>頁</span></div>
          </div>
        </div>
      </Page>
    );
  }

  // 目次のページ数は（絞り込みに関係なく）全記録数から決める。絞り込み中は一致した記録を
  // 先頭の目次ページから詰めて表示し、余ったページは空欄になる。こうすると入力のたびに
  // 本のページ構成が変わらず、各記録ページの位置もずれない。
  const handleJumpToEntry = (e: React.MouseEvent | React.PointerEvent, entryIndex: number) => jumpToPage(e, diaryStartIndex + entryIndex);

  for (let i = 0; i < diaryTocPagesCount; i++) {
    const pageIndex = diaryTocStartIndex + i;
    const pageTitle = (i % 2 === 0) ? "日々の記録" : "　";

    bookPages.push(
      <Page key={`diary-toc-${i}`} pageIndex={pageIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title={pageTitle} titleExtra={i === 0 ? <DiaryTocSearchBox /> : undefined}>
        <DiaryTocList entries={entries} tocPageNumber={i} perPage={ENTRIES_PER_TOC_PAGE} onJump={handleJumpToEntry} />
      </Page>
    );
  }

  entries.forEach((entry, index) => {
    bookPages.push(
      <Page key={`entry-${entry.id || index}`} pageIndex={diaryStartIndex + index} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale}>
        {activeDiaryId && <EntryPageContent entry={entry} diaryId={activeDiaryId} canEdit={isAuthor} />}
        {isAuthor && (
          <div style={{ position: 'absolute', bottom: '0px', left: '0px', zIndex: 10 }}>
            <button onClick={(e) => handleDeleteEntry(e, entry.id)} onPointerDown={e => e.stopPropagation()} style={{ background: 'transparent', border: 'none', color: '#8b4513', fontSize: '0.9rem', cursor: 'pointer', opacity: 0.5, transition: 'all 0.3s ease' }} onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#800000'; e.currentTarget.style.textShadow = '0 0 10px rgba(179, 0, 0, 0.8)'; }} onMouseOut={e => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.color = '#8b4513'; e.currentTarget.style.textShadow = 'none'; }}>◆ 忘却</button>
          </div>
        )}
      </Page>
    );
  });

  if (isAuthor) {
    bookPages.push(
      <Page key="new-entry" pageIndex={createPageIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="新しい記録">
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, height: '100%' }}>
          <input ref={titleRef} type="text" placeholder="題名..." style={{ background: 'transparent', border: 'none', borderBottom: '1px dashed #a67b5b', color: '#3a1c15', fontSize: '1.5rem', fontFamily: 'serif', outline: 'none', width: '100%', paddingBottom: '8px' }} />
          <textarea ref={contentRef} placeholder="記録..." style={{ background: 'transparent', border: 'none', color: '#2c1e16', fontSize: '1.05rem', fontFamily: 'serif', lineHeight: '2', outline: 'none', width: '100%', flexGrow: 1, resize: 'none' }} />
          <button onClick={handleSaveEntry} style={{ background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', padding: '8px 16px', cursor: 'pointer', alignSelf: 'flex-end' }}>記録を保存</button>
        </div>
      </Page>
    );
  }

  bookPages.push(
    <Page key="impressions" pageIndex={impressionsPageIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="みんなの感想">
      <ImpressionsContent impressions={impressions} onSubmit={handleAddImpression} />
    </Page>
  );

  // 見開きをそろえるための埋めページ。文字は置かず、紙だけを表示する
  if (blankPageIndex !== -1) { bookPages.push(<Page key="blank-page" pageIndex={blankPageIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} />); }
  if (isAuthor) {
    bookPages.push(
      <Page key="settings" pageIndex={settingsPageIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} title="設定">
        <SettingsContent key={diaryData?.id} diaryData={diaryData} currentUid={currentUser?.uid} isAuthor={isAuthor} isOwner={isOwner} onReturnToShelf={handleReturnToShelf} onTogglePublic={handleTogglePublic} onDeleteBook={handleDeleteBook} />
      </Page>
    );
  }
  bookPages.push(
    <Page key="back-inside" pageIndex={insideBackIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} isLeather={true}>【 END 】</Page>,
    <Page key="back-cover" pageIndex={backCoverIndex} currentPage={currentPage} isFlipping={isFlipping} fontScale={fontScale} isLeather={true} keepTextVisible={true} title="完">完</Page>
  );

  const startPageNum = getBaseIndex(Math.min(currentPage, bookPages.length - 1));
  if (!authResolved) return <div style={{ backgroundColor: '#000', height: `${viewport.height}px`, display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#d4af37' }}>読み込み中...</div>;

  if (currentUser && !activeDiaryId) {
    const handleShelfLogout = () => {
      if (window.confirm('ログアウトしますか？')) signOut(auth);
    };
    return (
      <>
        <style>{`
          .custom-scroll::-webkit-scrollbar { height: 4px; width: 4px; }
          .custom-scroll::-webkit-scrollbar-track { background: transparent; }
          .custom-scroll::-webkit-scrollbar-thumb { background: #a67b5b; border-radius: 10px; }
        `}</style>
        <div style={{ width: '100vw', height: `${viewport.height}px`, backgroundColor: '#1a1a1a', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={compact
            ? { width: `${viewport.width - 32}px`, maxWidth: '900px', height: `${viewport.height - 24}px` }
            : { width: '480px', maxWidth: '90vw', height: '620px', maxHeight: `${Math.round(viewport.height * 0.9)}px` }}>
            {showPublicList ? (
              <PublicListContent compact={compact} diaries={publicDiaries} onSelect={handleSelectPublicDiary} onBack={() => setShowPublicList(false)} />
            ) : (
              <BookshelfContent compact={compact} diaries={myDiaries} shelves={shelves} shelfOf={shelfOf} onAddShelf={handleAddShelf} onRenameShelf={handleRenameShelf} onDeleteShelf={handleDeleteShelf} onMoveBook={handleMoveBook} currentUid={currentUser.uid} onSelect={setActiveDiaryId} onCreate={handleCreateBook} onJoin={handleJoinDiary} onShowPublicList={() => setShowPublicList(true)} onLogout={handleShelfLogout} />
            )}
          </div>
        </div>
      </>
    );
  }

  const staticLeatherStyle: React.CSSProperties = {
    position: 'absolute', top: 0, height: '100%', width: `${pageSize.width}px`, zIndex: 0,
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
        /* touch-action はスクロール領域の内側へ引き継がれないので、本の中のすべての要素に指定する。
           横の動きはページめくりに使い、ブラウザの「戻る」操作が割り込まないようにする */
        .book-touch-area, .book-touch-area * { touch-action: pan-y; }
        html, body { overscroll-behavior-x: none; }
        /* 色はCSSの:hoverで付ける。JSのmouseoutは、クリックでページがめくれて項目が隠れると届かず、色が残ってしまう。
           タッチ端末ではタップ後に:hoverが残るので、マウスなどポインタのある環境に限定する */
        @media (hover: hover) { .toc-link:hover { color: #d4af37; border-color: #d4af37 !important; } }
        .is-pre-flipping .page-content-wrapper { opacity: 0 !important; filter: blur(8px) !important; transform: scale(0.98) !important; transition: all 0.3s ease-out 0s !important; }
        @keyframes pulse { 0% { opacity: 0.4; } 50% { opacity: 1; text-shadow: 0 0 10px rgba(212,175,55,0.5); } 100% { opacity: 0.4; } }
      `}</style>
      <div
      ref={appContainerRef}
      style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100vw', height: `${viewport.height}px`, backgroundColor: '#333', overflow: 'hidden', position: 'relative' }}
    >
      {currentPage > 2 && (compact ? (
        // 背の低い画面では本と重ならないよう、左上の余白に小さく置く
        <button onClick={(e) => jumpToPage(e, 2)} style={{ position: 'absolute', left: '6px', top: '8px', width: `${COMPACT_SIDE_RESERVED - 12}px`, background: 'transparent', border: '1px solid #a67b5b', color: '#d4af37', padding: '4px 0', cursor: 'pointer', fontFamily: 'serif', fontSize: '0.75rem', lineHeight: 1.3, zIndex: 100 }}>◆<br />目次</button>
      ) : (
        <button onClick={(e) => jumpToPage(e, 2)} style={{ position: 'absolute', left: '8%', top: '35%', transform: 'translateY(-50%)', background: 'transparent', border: '1px solid #a67b5b', color: '#d4af37', padding: '8px 16px', cursor: 'pointer', fontFamily: 'serif', zIndex: 100 }}>◆ 目次へ戻る</button>
      ))}
      {compact && canLockLandscape() && !document.fullscreenElement && (
        <button onClick={enterLandscapeFullscreen} title="全画面・横向きで開く" style={{ position: 'absolute', right: '6px', top: '8px', width: `${COMPACT_SIDE_RESERVED - 12}px`, background: 'transparent', border: '1px solid #a67b5b', color: '#d4af37', padding: '4px 0', cursor: 'pointer', fontFamily: 'serif', fontSize: '0.75rem', lineHeight: 1.3, zIndex: 100 }}>⛶<br />全画面</button>
      )}

      {currentPage > 0 && (
        <div style={compact
          ? { position: 'absolute', left: 0, width: `${COMPACT_SIDE_RESERVED}px`, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', gap: '2px', zIndex: 100 }
          : { position: 'absolute', left: '5%', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '15px', zIndex: 100 }}>
          <button
            onClick={jumpToPrevSection}
            style={{
              background: 'transparent', border: 'none', color: '#d4af37', fontSize: compact ? '1.4rem' : '2.5rem', padding: compact ? '4px' : undefined,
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
            style={{ background: 'transparent', border: 'none', color: '#d4af37', fontSize: compact ? '2.6rem' : '5rem', padding: compact ? '4px' : undefined, cursor: 'pointer', opacity: 0.8, transition: 'all 0.3s ease' }}
            onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 15px rgba(212,175,55,1)'; }} 
            onMouseOut={e => { e.currentTarget.style.opacity = '0.8'; e.currentTarget.style.textShadow = 'none'; }}
          >
            &#10094;
          </button>
        </div>
      )}

      {currentPage < backCoverIndex && (currentPage !== 0 || (currentUser && activeDiaryId)) && (
        <div style={compact
          ? { position: 'absolute', right: 0, width: `${COMPACT_SIDE_RESERVED}px`, top: '50%', transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', zIndex: 100 }
          : { position: 'absolute', right: '5%', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '15px', zIndex: 100 }}>
          <button
            onClick={goNext}
            style={{ background: 'transparent', border: 'none', color: '#d4af37', fontSize: compact ? '2.6rem' : '5rem', padding: compact ? '4px' : undefined, cursor: 'pointer', opacity: 0.8, transition: 'all 0.3s ease' }}
            onMouseOver={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.textShadow = '0 0 15px rgba(212,175,55,1)'; }} 
            onMouseOut={e => { e.currentTarget.style.opacity = '0.8'; e.currentTarget.style.textShadow = 'none'; }}
          >
            &#10095;
          </button>
          <button
            onClick={jumpToNextSection}
            style={{
              background: 'transparent', border: 'none', color: '#d4af37', fontSize: compact ? '1.4rem' : '2.5rem', padding: compact ? '4px' : undefined,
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
      
      <div {...bookTouch.handlers} className="book-touch-area" style={{ position: 'relative', transform: `translateX(${shiftX}) scale(${isZoomed ? ZOOM_SCALE : 1})`, transition: 'transform 0.8s', width: `${pageSize.width * 2}px`, height: `${pageSize.height}px` }}>
        {currentUser && (
          <>
            <div style={{ ...staticLeatherStyle, left: 0, opacity: currentPage > 1 ? 1 : 0, border: '2px solid #0a0402', borderRight: 'none' }} />
            <div style={{ ...staticLeatherStyle, right: 0, opacity: currentPage < insideBackIndex - 1 ? 1 : 0, border: '2px solid #0a0402', borderLeft: 'none' }} />
          </>
        )}

        <EntryFilterProvider key={activeDiaryId ?? 'no-diary'}>
        <HTMLFlipBook
          // 記録の数・著者の人数・画面の大きさが変わってページ構成が変わったら、本を作り直す
          key={`${bookKey}-${authorSpreadCount}-${pageSize.width}-${pageSize.height}`}
          className=""
          style={{ zIndex: 1, position: 'relative' }}
          startPage={startPageNum}
          ref={bookRef}
          width={pageSize.width}
          height={pageSize.height}
          minWidth={pageSize.width}
          maxWidth={pageSize.width}
          minHeight={pageSize.height}
          maxHeight={pageSize.height}
          size="fixed"
          flippingTime={500}
          showCover={true}
          useMouseEvents={false}
          drawShadow={false}
          usePortrait={true}
          startZIndex={0}
          autoSize={true}
          maxShadowOpacity={1}
          mobileScrollSupport={true}
          swipeDistance={30}
          showPageCorners={true}
          disableFlipByClick={false}
          clickEventForward={true}
          onFlip={(e: any) => setCurrentPage(e.data)}
          onChangeState={handleStateChange}
        >
          {bookPages}
        </HTMLFlipBook>
        </EntryFilterProvider>
      </div>
      </div>
    </>
  );
}

export default App;