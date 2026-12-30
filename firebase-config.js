// Firebase 設定（2027 月報獨立專案 monthly-report；公開資訊，資料保護靠 Firestore 權限規則）
export const firebaseConfig = {
  apiKey: "AIzaSyBBAp4CzWlWWtqpmaUOanH55pOSWKdq2ec",
  authDomain: "monthly-report-8ff45.firebaseapp.com",
  projectId: "monthly-report-8ff45",
  storageBucket: "monthly-report-8ff45.firebasestorage.app",
  messagingSenderId: "1093801730780",
  appId: "1:1093801730780:web:d869ed42e2322c561bca19"
};

// 管理員：唯一寫死的帳號（Firestore 規則裡也寫同一個），只有他能改人員權限
export const ADMIN = 'chengmaomao0317@gmail.com';

// 初始名單：管理員第一次登入匯入頁時寫進 mr_settings/access。
// 之後一律在匯入頁「設定 → 人員權限」增刪，改這裡不會生效。
export const DEFAULT_EDITORS = [
  'chengmaomao0317@gmail.com',
  'jatw14701@gmail.com',
  'lalueur.marketing@gmail.com',
];
export const DEFAULT_VIEWERS = [
  'tingweikk@gmail.com',
  'mina52000000@gmail.com',
  'workliao0827@gmail.com',
  'lalueur.tracy@gmail.com',
  'fionana0801@gmail.com',
  'as281811@gmail.com',
  'sabrina328.chen@gmail.com',
  'ihsiu0304@gmail.com',
  'betsy22013@gmail.com',
];
