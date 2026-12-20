import { collection, addDoc, query, where, orderBy, onSnapshot, updateDoc, doc, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';

export interface AppNotification {
  id?: string;
  recipientId: string; // 'admin' or specific userId
  recipientRole?: 'admin' | 'doctor' | 'pharmacist' | 'patient';
  title: string;
  message: string;
  type: 'professional_registered' | 'account_approved' | 'account_rejected' | 'system';
  read: boolean;
  createdAt: string;
  metadata?: {
    applicantId?: string;
    applicantName?: string;
    applicantRole?: string;
    applicantEmail?: string;
  };
}

/**
 * Sends a notification to all admins (or tagged for recipientId 'admin')
 */
export async function notifyAdminOnRegistration(data: {
  applicantId: string;
  applicantName: string;
  applicantRole: 'doctor' | 'pharmacist';
  applicantEmail: string;
}) {
  if (!auth.currentUser) return;
  try {
    const notification: Omit<AppNotification, 'id'> = {
      recipientId: 'admin',
      recipientRole: 'admin',
      title: `New ${data.applicantRole === 'doctor' ? 'Doctor' : 'Pharmacist'} Registration`,
      message: `${data.applicantName} (${data.applicantEmail}) has registered as a ${data.applicantRole} and is awaiting administrative approval.`,
      type: 'professional_registered',
      read: false,
      createdAt: new Date().toISOString(),
      metadata: data,
    };

    await addDoc(collection(db, 'notifications'), notification);
  } catch (error) {
    console.warn('Could not send admin notification:', error);
  }
}

/**
 * Sends a notification to a specific user (e.g. professional when approved or rejected)
 */
export async function notifyUserOnStatusChange(
  userId: string,
  role: string,
  newStatus: 'active' | 'rejected'
) {
  if (!auth.currentUser) return;
  try {
    const isApproved = newStatus === 'active';
    const notification: Omit<AppNotification, 'id'> = {
      recipientId: userId,
      title: isApproved ? 'Account Approved 🎉' : 'Registration Status Updated',
      message: isApproved
        ? `Congratulations! Your ${role} profile has been verified and approved by the system admin. You now have full platform access.`
        : `Your request for ${role} registration was not approved. Please contact administrative support for details.`,
      type: isApproved ? 'account_approved' : 'account_rejected',
      read: false,
      createdAt: new Date().toISOString(),
      metadata: {
        applicantId: userId,
        applicantRole: role,
      },
    };

    await addDoc(collection(db, 'notifications'), notification);
  } catch (error) {
    console.warn('Could not send user notification:', error);
  }
}

/**
 * Subscribe to notifications for a user or admin
 */
export function subscribeToNotifications(
  userId: string,
  userRole: string,
  callback: (notifications: AppNotification[]) => void
) {
  const targetId = userRole === 'admin' ? 'admin' : userId;
  
  // If in demo session or unauthenticated in Firebase Auth, deliver local notifications safely
  if (!auth.currentUser || userId.startsWith('demo-') || userId.startsWith('admin-goyal-')) {
    callback([
      {
        id: 'system-status-ok',
        recipientId: targetId,
        recipientRole: userRole as any,
        title: 'System Online',
        message: 'Drug safety engine, clinical database, and real-time alerts are operational.',
        type: 'system',
        read: false,
        createdAt: new Date().toISOString(),
      }
    ]);
    return () => {};
  }

  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', targetId)
    );

    return onSnapshot(q, (snapshot) => {
      const items: AppNotification[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AppNotification, 'id'>),
      }));
      
      // Sort client side by createdAt descending
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      callback(items);
    }, (err) => {
      console.warn('Firestore notification subscription notice:', err.message);
      callback([]);
    });
  } catch (err: any) {
    console.warn('Failed to start notification listener:', err?.message || err);
    callback([]);
    return () => {};
  }
}

/**
 * Mark a single notification as read
 */
export async function markNotificationAsRead(notificationId: string) {
  if (!auth.currentUser || notificationId.startsWith('demo-') || notificationId.startsWith('system-')) {
    return;
  }
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    console.warn('Could not mark notification as read:', error);
  }
}

