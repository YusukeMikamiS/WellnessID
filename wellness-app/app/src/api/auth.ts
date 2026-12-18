/**
 * 認証とユーザー情報のデータアクセス
 *
 * 企画書 Rev.3 ⑫：signUp / signIn / signOut / updateProfile
 *
 * 【メモ】role（guest / free）の正は Custom Claims。付与は Functions の実装時に行う
 * （サインアップ時に free を付ける）。それまでは users/{uid}.role に 'free' を書くだけ。
 */

import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile as updateAuthProfile,
  type User as AuthUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import type { AgeBand, Area, ExerciseFreq, Gender, User, UserProfile } from '@/types';

import { auth, db, functions } from './firebase';

export interface SignUpInput {
  nickname: string;
  email: string;
  password: string;
  /** オンボーディングで入力したプロフィール（そろっていること） */
  profile: UserProfile;
}

/** 新規登録：Auth のアカウントを作り、users/{uid} にプロフィールを保存する */
export async function signUp({ nickname, email, password, profile }: SignUpInput): Promise<void> {
  const credential = await createUserWithEmailAndPassword(auth(), email, password);
  await updateAuthProfile(credential.user, { displayName: nickname });
  const now = Date.now();
  const user: User = {
    ...profile,
    uid: credential.user.uid,
    nickname,
    email,
    role: 'free',
    // 規約への同意（App Store / Google Play 審査要件）。登録ボタンの押下が同意にあたる
    termsAgreedAt: now,
    blockedUids: [],
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db(), 'users', user.uid), user);
}

export interface UpdateProfileInput {
  ageBand: AgeBand;
  gender: Gender;
  exerciseFreq: ExerciseFreq;
  area: Area | null;
}

/** プロフィール（年代・性別・運動の頻度・エリア）を更新する。初めての口コミ投稿の前に呼ぶ */
export async function updateProfile(uid: string, patch: UpdateProfileInput): Promise<void> {
  await updateDoc(doc(db(), 'users', uid), { ...patch, updatedAt: Date.now() });
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth(), email, password);
}

/**
 * 退会（Callable：deleteAccount ★）
 * アカウントとプロフィールを削除し、口コミは「退会したユーザー」として匿名で残す（TODO-A）。
 * サーバー側で Auth のアカウントも消えるので、最後に端末のログイン状態も消す。
 */
export async function deleteAccount(): Promise<{ anonymizedReviews: number }> {
  const call = httpsCallable<void, { anonymizedReviews: number }>(functions(), 'deleteAccount');
  const result = await call();
  await firebaseSignOut(auth()).catch(() => undefined);
  return result.data;
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth());
}

/**
 * パスワード再設定メールを送る。
 * 登録の有無を外部から判別できないよう、未登録のメールアドレスでもエラーにしない。
 */
export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth(), email);
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'auth/user-not-found') return;
    throw error;
  }
}

/** ログイン状態の変化を受け取る。戻り値を呼ぶと購読をやめる */
export function watchAuth(callback: (user: AuthUser | null) => void): () => void {
  return onAuthStateChanged(auth(), callback);
}

/** 自分の users/{uid}。まだ作られていなければ null */
export async function getMyUser(uid: string): Promise<User | null> {
  const snapshot = await getDoc(doc(db(), 'users', uid));
  return snapshot.exists() ? (snapshot.data() as User) : null;
}

/** Firebase のエラーを、画面に出す日本語の文言にする */
export function authErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'メールアドレスの形式が正しくありません。';
    case 'auth/email-already-in-use':
      return 'このメールアドレスはすでに登録されています。ログインしてください。';
    case 'auth/weak-password':
      return 'パスワードは8文字以上にしてください。';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'メールアドレスまたはパスワードが違います。';
    case 'auth/too-many-requests':
      return '試行回数が多すぎます。しばらく待ってからもう一度お試しください。';
    case 'auth/network-request-failed':
      return 'ネットワークに接続できませんでした。通信状況を確認してください。';
    default:
      return 'うまくいきませんでした。時間をおいてもう一度お試しください。';
  }
}
