import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { isCompactTouchScreen } from './useViewport';

// スマホの横画面で入力欄に触れたときに、画面上部へ重ねて出す入力専用のシート。
// 横画面で画面キーボードを出すと本のページの入力欄が隠れてしまうため、ここで大きく表示して入力してもらう。
//
// ・アプリ内のどの入力欄にも、この1つの部品で対応する（個々の入力欄は変更しなくてよい）
// ・入力した文字はその場で元の入力欄にも反映するので、1文字ごとに絞り込む検索欄もそのまま動く
// ・iPhone では、指で触れた操作の流れの中でしかキーボードを出せないため、シートは最初から
//   見えない状態で置いておき、元の入力欄に触れた瞬間にその場でシートへフォーカスを移す

type Field = HTMLInputElement | HTMLTextAreaElement;

const TEXT_INPUT_TYPES = ['text', 'password', 'email', 'search', 'tel', 'url', ''];
const isEditableField = (el: EventTarget | null): el is Field => {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) return TEXT_INPUT_TYPES.includes(el.type) && !el.readOnly && !el.disabled;
  return false;
};

const labelOf = (el: Field) =>
  el.getAttribute('aria-label') || el.placeholder.replace(/[.…]+$/, '') || (el instanceof HTMLTextAreaElement ? '本文' : '入力');

// React が管理している入力欄にも値を反映させるため、ブラウザ本来の setter で書き込んでから input イベントを送る
const writeValue = (el: Field, value: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

// 同じページ（本の1ページ、またはその画面）の中で、次に入力する欄
const nextFieldAfter = (el: Field): Field | null => {
  const scope = el.closest('.page') ?? document.body;
  const fields = [...scope.querySelectorAll('input, textarea')].filter(
    (f): f is Field => isEditableField(f) && !f.closest('[data-input-sheet]') && (f as HTMLElement).offsetParent !== null);
  const i = fields.indexOf(el);
  return i >= 0 && i < fields.length - 1 ? fields[i + 1] : null;
};

export default function InputSheet() {
  const [target, setTarget] = useState<Field | null>(null);
  const [value, setValue] = useState('');
  const [viewportBox, setViewportBox] = useState(() => ({ top: window.visualViewport?.offsetTop ?? 0, height: window.visualViewport?.height ?? window.innerHeight }));
  const originalRef = useRef('');
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const targetRef = useRef<Field | null>(null);
  const [inputType, setInputType] = useState<'text' | 'password'>('text');

  // refs と state の setter しか使わないので、作り直す必要はない
  const open = useCallback((field: Field) => {
    const multiline = field instanceof HTMLTextAreaElement;
    const sheetField = multiline ? textareaRef.current : inputRef.current;
    if (!sheetField) return;
    // ここは必ず同期的に行う（iPhone でキーボードを出すため）。
    // 1行と複数行の欄を切り替えた直後は、まだ非表示のことがあるので先に表示してからフォーカスする。
    // パスワード欄は、キーボードが出る前に伏せ字の欄にしておく（描き直し後も保つため state にも持たせる）
    const type = !multiline && field.type === 'password' ? 'password' : 'text';
    if (!multiline) inputRef.current!.type = type;
    setInputType(type);
    sheetField.style.display = 'block';
    sheetField.value = field.value;
    sheetField.maxLength = field.maxLength > 0 ? field.maxLength : 100000;
    sheetField.focus({ preventScroll: true });
    targetRef.current = field;
    originalRef.current = field.value;
    setValue(field.value);
    setTarget(field);
  }, []);

  const close = () => {
    targetRef.current = null;
    setTarget(null);
    inputRef.current?.blur();
    textareaRef.current?.blur();
  };

  const handleChange = (next: string) => {
    setValue(next);
    if (targetRef.current) writeValue(targetRef.current, next);
  };

  const handleCancel = () => {
    if (targetRef.current) writeValue(targetRef.current, originalRef.current);
    close();
  };

  const next = target ? nextFieldAfter(target) : null;
  const handleNext = () => { if (next) open(next); };

  // アプリ内の入力欄にフォーカスが来たら、元の欄からフォーカスを外してシートで入力する
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target;
      if (!isEditableField(el) || el.closest('[data-input-sheet]') || !isCompactTouchScreen()) return;
      // シートの欄にフォーカスを移すと、元の欄からは自動でフォーカスが外れる（キーボードは出たまま）
      open(el);
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => document.removeEventListener('focusin', onFocusIn, true);
  }, [open]);

  // キーボードを出すと見える範囲が狭くなるので、シートの高さを見える範囲に合わせる
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setViewportBox({ top: vv.offsetTop, height: vv.height });
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => { vv.removeEventListener('resize', update); vv.removeEventListener('scroll', update); };
  }, []);

  const multiline = target instanceof HTMLTextAreaElement;
  const active = target !== null;
  const btn: CSSProperties = { background: 'transparent', border: '1px solid #a67b5b', color: '#3a1c15', fontFamily: 'serif', fontSize: '15px', padding: '6px 14px', cursor: 'pointer', whiteSpace: 'nowrap' };
  const fieldStyle: CSSProperties = {
    width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.45)', border: '1px dashed #a67b5b',
    color: '#2c1e16', fontFamily: 'serif', fontSize: '17px', lineHeight: 1.7, padding: '8px 10px', outline: 'none',
  };

  return (
    <div
      data-input-sheet
      aria-hidden={!active}
      style={{
        position: 'fixed', left: 0, right: 0, top: viewportBox.top, zIndex: 900,
        maxHeight: viewportBox.height, display: 'flex', flexDirection: 'column', gap: '8px',
        padding: '10px 16px 12px', boxSizing: 'border-box',
        backgroundColor: '#f0e6d2', boxShadow: '0 6px 24px rgba(0,0,0,0.6)', borderBottom: '2px solid #a67b5b',
        // 使っていないときも同じ位置に置いておく（すぐにフォーカスできるように）。透明にして触れない状態にする。
        // 画面外へ動かすと、iPhone がフォーカスした欄を見せようとしてスクロールすることがある
        opacity: active ? 1 : 0, pointerEvents: active ? 'auto' : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ flexGrow: 1, color: '#8a5a3b', fontFamily: 'serif', fontSize: '14px', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          ◆ {target ? labelOf(target) : ''}
        </span>
        <button type="button" tabIndex={active ? 0 : -1} onClick={handleCancel} style={{ ...btn, border: 'none', color: '#8a5a3b' }}>やめる</button>
        {next && <button type="button" tabIndex={active ? 0 : -1} onClick={handleNext} style={btn}>次へ</button>}
        <button type="button" tabIndex={active ? 0 : -1} onClick={close} style={{ ...btn, backgroundColor: '#2c140d', color: '#d4af37', borderColor: '#2c140d' }}>完了</button>
      </div>
      <input
        ref={inputRef}
        type={inputType}
        tabIndex={active ? 0 : -1}
        value={multiline ? '' : value}
        onChange={e => handleChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (next) handleNext(); else close(); } }}
        enterKeyHint={next ? 'next' : 'done'}
        aria-label={target ? labelOf(target) : undefined}
        style={{ ...fieldStyle, display: active && multiline ? 'none' : 'block' }}
      />
      <textarea
        ref={textareaRef}
        tabIndex={active ? 0 : -1}
        value={multiline ? value : ''}
        onChange={e => handleChange(e.target.value)}
        aria-label={target ? labelOf(target) : undefined}
        style={{ ...fieldStyle, display: !active || multiline ? 'block' : 'none', flexGrow: 1, minHeight: '60px', resize: 'none' }}
      />
    </div>
  );
}
