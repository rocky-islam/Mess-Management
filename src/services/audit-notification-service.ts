/**
 * MessMate Realtime Audit Notification Dispatcher
 * Broadcasts transparent notifications to ALL members of a mess whenever
 * ANY change or update occurs (Bazar cost, meal override, duty swap, notice, deposit, rule).
 * Details: WHO changed it, WHAT was changed, WHEN (date & time), and plays the user's chosen sound tone.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { useNotificationStore } from '../stores/notification-store';
import { memberService } from './member-service';
import { pushNotificationService } from './push-notification-service';
import { playNotificationAlertSound } from '../utils/sound';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { generateUUID, isValidUUID } from '../utils/uuid';

export type MessAuditEventType =
  | 'bazar_added'
  | 'expense_updated'
  | 'expense_deleted'
  | 'meal_override'
  | 'bazar_swapped'
  | 'duty_swapped'
  | 'notice_posted'
  | 'rule_updated'
  | 'deposit_received'
  | 'menu_updated'
  | 'menu_deleted';

export interface AuditBroadcastParams {
  messId: string;
  actorName: string;
  eventType: MessAuditEventType;
  title: string;
  description: string;
  oldValue?: string;
  newValue?: string;
}

export async function dispatchMessAuditBroadcast(params: {
  messId: string;
  actorName: string;
  eventType: MessAuditEventType;
  title: string;
  description: string;
  oldValue?: string;
  newValue?: string;
}): Promise<void> {
  const { messId, actorName, eventType, title, description, oldValue, newValue } = params;

  // Format current date and time in Bengali
  const now = new Date();
  const dateFormatted = now.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
  const timeFormatted = now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });

  // Compose transparent body text
  let detailedBody = `${actorName} (${dateFormatted}, ${timeFormatted}): ${description}`;
  if (oldValue && newValue) {
    detailedBody += ` [পূর্বের মান: ${oldValue} ➔ নতুন মান: ${newValue}]`;
  }

  try {
    // 1. Fetch all members in this mess
    const members = await memberService.getMembers(messId);
    const recipientIds = members.map((m) => m.profile?.id || m.user_id || m.id).filter(Boolean) as string[];
    const validSupabaseIds = recipientIds.filter((id) => isValidUUID(id));

    // 2. Dispatch to In-App Notification Store for all members
    useNotificationStore.getState().broadcastToMess(
      {
        mess_id: messId,
        event_type: eventType as any,
        title,
        body: detailedBody,
        is_read: false,
        created_at: now.toISOString(),
      },
      recipientIds.length > 0 ? recipientIds : ['all_members']
    );

    // 3. Persist to Supabase notifications table so ALL devices receive it!
    if (isLiveSupabaseConfigured && validSupabaseIds.length > 0) {
      try {
        const rows = validSupabaseIds.map((userId) => ({
          id: generateUUID(),
          mess_id: messId,
          recipient_id: userId,
          event_type: eventType,
          title,
          body: detailedBody,
          is_read: false,
          created_at: now.toISOString(),
        }));
        await supabase.from('notifications').insert(rows);
      } catch (dbErr) {
        console.warn('Failed to insert notifications to Supabase:', dbErr);
      }
    }

    // 4. Play user-selected alert sound / trigger haptics
    await playNotificationAlertSound();

    // 5. Dispatch push notification to devices
    await pushNotificationService.sendPushNotification({
      recipientUserIds: recipientIds,
      title,
      body: detailedBody,
    });
  } catch {
    // Graceful fallback
  }
}
