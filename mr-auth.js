// 身分判斷：admin（管理員）> editor（編輯者，可寫入）> viewer（檢視者，只能看月報）> none
// 名單存在 Firestore mr_settings/access { editors:[], viewers:[] }，規則照同一份名單判斷
import { ADMIN, DEFAULT_EDITORS, DEFAULT_VIEWERS } from './firebase-config.js';

export const norm = e => String(e || '').trim().toLowerCase();
export const ROLE_LABEL = { admin: '管理員', editor: '編輯者', viewer: '檢視者', none: '沒有權限' };

export async function resolveRole(fs, db, user) {
  if (!user) return { role: 'none', email: '' };
  const email = norm(user.email);
  const isAdmin = email === norm(ADMIN);
  const ref = fs.doc(db, 'mr_settings', 'access');
  let acc = null;
  try {
    const snap = await fs.getDoc(ref);
    acc = snap.exists() ? snap.data() : null;
  } catch (e) {
    // 不在名單上的人連名單都讀不到
    if (!isAdmin) return { role: 'none', email };
  }
  if (!acc && isAdmin) {
    acc = { editors: DEFAULT_EDITORS.map(norm), viewers: DEFAULT_VIEWERS.map(norm) };
    await fs.setDoc(ref, { ...acc, updatedBy: email, updatedAt: fs.serverTimestamp() });
  }
  acc = { editors: (acc && acc.editors) || [], viewers: (acc && acc.viewers) || [] };
  const role = isAdmin ? 'admin' : acc.editors.includes(email) ? 'editor' : acc.viewers.includes(email) ? 'viewer' : 'none';
  return { role, email, access: acc };
}

export const canWrite = role => role === 'admin' || role === 'editor';
export const canView = role => role !== 'none';
