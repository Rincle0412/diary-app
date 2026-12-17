import { arrayUnion, doc, getDoc, runTransaction, serverTimestamp, writeBatch, type WriteBatch } from 'firebase/firestore';
import { db } from './firebase';

// 共同執筆者を招待するためのコード。
// 以前は日記帳のIDそのものを共有コードにしていたが、公開した本では読者にもIDが見えるため、
// 誰でも著者として参加できてしまっていた。そこで、日記帳のIDとは別の推測できないコードを発行し、
// 参加するときは「正しいコードを持っていること」をデータベースのルールで確かめる（firestore.rules）。
//
//   invites/{コード}                     … コードがどの日記帳のものか（コードを知っている人だけが読める）
//   diaries/{日記帳ID}/private/invite     … 今のコード（著者だけが読める。設定ページに表示する）
//   joinRequests/{日記帳ID}_{ユーザーID}  … 参加するときに書く、コードを持っていることの証明

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O・1/I など見間違えやすい文字は使わない（32文字）
const CODE_LENGTH = 16; // 32^16 ≒ 80ビット。総当たりで当てるのは現実的に不可能

export class InviteError extends Error {}

const inviteRef = (code: string) => doc(db, 'invites', code);
export const privateInviteRef = (diaryId: string) => doc(db, 'diaries', diaryId, 'private', 'invite');

const newInviteCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join(''); // 256 は 32 で割り切れるので偏りはない
};

// 入力された文字の揺れを吸収する（小文字、区切りのハイフンや空白）
export const normalizeInviteCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, '');

// 表示用に4文字ずつ区切る（例：ABCD-EFGH-JKLM-NPQR）
export const formatInviteCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? code;

// 日記帳の招待コードを返す。まだなければ発行する（設定ページが同時に2つ開いても1つだけ作られる）
export function ensureInviteCode(diaryId: string, uid: string): Promise<string> {
  return runTransaction(db, async tx => {
    const current = await tx.get(privateInviteRef(diaryId));
    if (current.exists()) return current.data().code as string;
    const code = newInviteCode();
    tx.set(inviteRef(code), { diaryId, createdBy: uid, createdAt: serverTimestamp() });
    tx.set(privateInviteRef(diaryId), { code });
    return code;
  });
}

// コードを作り直す。古いコードは使えなくなる（コードが漏れたときなどに使う）
export function rotateInviteCode(diaryId: string, uid: string): Promise<string> {
  return runTransaction(db, async tx => {
    const current = await tx.get(privateInviteRef(diaryId));
    const code = newInviteCode();
    if (current.exists()) tx.delete(inviteRef(current.data().code as string));
    tx.set(inviteRef(code), { diaryId, createdBy: uid, createdAt: serverTimestamp() });
    tx.set(privateInviteRef(diaryId), { code });
    return code;
  });
}

// 招待コードで日記帳に参加し、その日記帳のIDを返す
export async function joinWithInviteCode(input: string, uid: string): Promise<string> {
  const code = normalizeInviteCode(input);
  if (code.length !== CODE_LENGTH) throw new InviteError('招待コードの形式が正しくありません。');
  const invite = await getDoc(inviteRef(code));
  if (!invite.exists()) throw new InviteError('この招待コードは使えません。コードを確認してください。');
  const diaryId = invite.data().diaryId as string;

  // すでに著者なら、何も書き込まずにその本を開く
  try {
    const diary = await getDoc(doc(db, 'diaries', diaryId));
    if (diary.exists() && (diary.data().memberIds as string[]).includes(uid)) return diaryId;
  } catch { /* 著者でも公開本でもなければ読めないので、そのまま参加に進む */ }

  // 参加の申請と、著者への追加を同時に書き込む（ルールは、申請に正しいコードがあるときだけ追加を許可する）
  const batch = writeBatch(db);
  batch.set(doc(db, 'joinRequests', `${diaryId}_${uid}`), { uid, diaryId, code, createdAt: serverTimestamp() });
  batch.update(doc(db, 'diaries', diaryId), { memberIds: arrayUnion(uid) });
  await batch.commit();
  return diaryId;
}

// 日記帳を削除するときに、その招待コードも一緒に削除する
export async function addInviteDeletion(batch: WriteBatch, diaryId: string) {
  const current = await getDoc(privateInviteRef(diaryId));
  if (!current.exists()) return;
  batch.delete(inviteRef(current.data().code as string));
  batch.delete(privateInviteRef(diaryId));
}
