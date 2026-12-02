/**
 * MessMate Community & Social Service
 * Manages group chat, notice boards, member polls, complaints, and kitchen/chore rotas.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { storage } from '../offline/storage';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { showToast } from '../stores/toast-store';
import { getInitialOrEmpty, isMessDemoCleared } from '../config/demo-data';
import { dispatchMessAuditBroadcast } from './audit-notification-service';
import { generateUUID, isValidUUID } from '../utils/uuid';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId?: string;
  senderName: string;
  content: string;
  isSystemMessage: boolean;
  createdAt: string;
}

export interface Notice {
  id: string;
  messId: string;
  title: string;
  content: string;
  isPinned: boolean;
  authorName: string;
  createdAt: string;
}

export interface Poll {
  id: string;
  messId: string;
  question: string;
  options: { id: string; text: string; votesCount: number }[];
  userVotedOptionId?: string;
  totalVotes: number;
}

export interface ChoreItem {
  id: string;
  messId: string;
  title: string;
  assignedMemberName: string;
  dueDate: string;
  isCompleted: boolean;
  choreType: 'cooking' | 'shopping' | 'cleaning' | 'maintenance';
}

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg_1',
    conversationId: '44444444-4444-4444-4444-444444444441',
    senderName: 'System',
    content: '📢 [System] Welcome to MessMate Group Chat. Keep communication transparent!',
    isSystemMessage: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'msg_2',
    conversationId: '44444444-4444-4444-4444-444444444441',
    senderId: '00000000-0000-0000-0000-000000000001',
    senderName: 'Md Rocky Islam',
    content: 'সবাইকে স্বাগতম। আজকের বাজার হয়ে গেছে। রাতে খাসির মাংসের স্পেশাল মিল হবে।',
    isSystemMessage: false,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

export const INITIAL_NOTICES: Notice[] = [
  {
    id: 'not_1',
    messId: '11111111-1111-1111-1111-111111111111',
    title: 'নভেম্বর মাসের মিল বুকিং সময়সূচী',
    content: 'সকালের নাস্তা রাত ১০টা, দুপুরের খাবার সকাল ৯টা এবং রাতের খাবার বিকাল ৪টার মধ্যে নিশ্চিত করুন।',
    isPinned: true,
    authorName: 'Md Rocky Islam',
    createdAt: new Date().toISOString(),
  },
];

export const INITIAL_POLLS: Poll[] = [
  {
    id: 'poll_1',
    messId: '11111111-1111-1111-1111-111111111111',
    question: 'শুক্রবার দুপুরে কী স্পেশাল রান্না হবে?',
    options: [
      { id: 'opt_1', text: 'কাচ্চি বিরিয়ানি (Kacchi Biryani)', votesCount: 3 },
      { id: 'opt_2', text: 'ভুনা খিচুড়ি ও ইলিশ মাছ', votesCount: 1 },
      { id: 'opt_3', text: 'চিকেন ফ্রাইড রাইস', votesCount: 0 },
    ],
    totalVotes: 4,
    userVotedOptionId: 'opt_1',
  },
];

export const INITIAL_CHORES: ChoreItem[] = [
  {
    id: 'ch_1',
    messId: '11111111-1111-1111-1111-111111111111',
    title: 'Friday Bazar Duty (শুক্রবার বাজার করার দায়িত্ব)',
    assignedMemberName: 'Rahim Khan',
    dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    isCompleted: false,
    choreType: 'shopping',
  },
  {
    id: 'ch_2',
    messId: '11111111-1111-1111-1111-111111111111',
    title: 'Kitchen Cleaning (রান্নাঘর পরিষ্কার)',
    assignedMemberName: 'Karim Ahmed',
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    isCompleted: false,
    choreType: 'cleaning',
  },
];

class CommunityService {
  async getOrCreateGroupConversation(messId: string): Promise<string> {
    const defaultId = `conv_${messId}`;
    if (isLiveSupabaseConfigured) {
      try {
        const { data } = await supabase
          .from('conversations')
          .select('id')
          .eq('mess_id', messId)
          .limit(1);

        if (data && data.length > 0) {
          return data[0].id;
        }

        // Create new group conversation
        const newId = generateUUID();
        const { data: created, error } = await supabase
          .from('conversations')
          .insert({
            id: newId,
            mess_id: messId,
            name: 'মেস গ্রুপ চ্যাট',
            is_group: true,
          })
          .select('id')
          .single();

        if (!error && created) {
          return created.id;
        }
      } catch {
        // Fall back to local
      }
    }
    return defaultId;
  }

  async getMessages(conversationId: string): Promise<ChatMessage[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*, sender:profiles(full_name)')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true });

        if (!error && data) {
          const mapped: ChatMessage[] = data.map((d: any) => ({
            id: d.id,
            conversationId: d.conversation_id,
            senderId: d.sender_id,
            senderName: d.sender?.full_name || 'সদস্য',
            content: d.content,
            isSystemMessage: d.is_system_message || d.sender_id === null,
            createdAt: d.created_at,
          }));
          await storage.set(`chat_${conversationId}`, mapped);
          return mapped;
        }
      } catch {
        // Fall back to local
      }
    }
    const cached = await storage.get<ChatMessage[]>(`chat_${conversationId}`);
    return cached || [];
  }

  async sendMessage(conversationId: string, senderName: string, content: string, senderId?: string): Promise<ChatMessage> {
    const messages = await this.getMessages(conversationId);
    const newMsg: ChatMessage = {
      id: generateUUID(),
      conversationId,
      senderId: senderId && isValidUUID(senderId) ? senderId : undefined,
      senderName,
      content,
      isSystemMessage: false,
      createdAt: new Date().toISOString(),
    };
    messages.push(newMsg);
    await storage.set(`chat_${conversationId}`, messages);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('messages').insert({
          id: newMsg.id,
          conversation_id: conversationId,
          sender_id: senderId && isValidUUID(senderId) ? senderId : null,
          content,
          is_system_message: false,
          created_at: newMsg.createdAt,
        });
      } catch {
        // offline fallback
      }
    }

    return newMsg;
  }

  subscribeToMessages(conversationId: string, onNewMessage: (msg: ChatMessage) => void) {
    if (!isLiveSupabaseConfigured) return () => {};

    const channel = supabase
      .channel(`chat_${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload: any) => {
          if (payload.new) {
            onNewMessage({
              id: payload.new.id,
              conversationId: payload.new.conversation_id,
              senderId: payload.new.sender_id,
              senderName: 'Member',
              content: payload.new.content,
              isSystemMessage: payload.new.sender_id === null,
              createdAt: payload.new.created_at,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  async getNotices(messId: string): Promise<Notice[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('notices')
          .select('*')
          .eq('mess_id', messId)
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false });

        if (!error && data) {
          const mapped: Notice[] = data.map((d: any) => ({
            id: d.id,
            messId: d.mess_id,
            title: d.title,
            content: d.content,
            isPinned: d.is_pinned ?? false,
            authorName: d.author_name || 'ম্যানেজার',
            createdAt: d.created_at,
          }));
          await storage.set(`notices_${messId}`, mapped);
          return mapped;
        }
      } catch {
        // Fallback to local
      }
    }

    const cached = await storage.get<Notice[]>(`notices_${messId}`);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];

    return getInitialOrEmpty(INITIAL_NOTICES);
  }

  async addNotice(
    messId: string,
    notice: { title: string; content: string; isPinned?: boolean; authorName?: string }
  ): Promise<Notice[]> {
    const list = await this.getNotices(messId);
    const newNotice: Notice = {
      id: generateUUID(),
      messId: isValidUUID(messId) ? messId : '11111111-1111-1111-1111-111111111111',
      title: notice.title.trim(),
      content: notice.content.trim(),
      isPinned: Boolean(notice.isPinned),
      authorName: notice.authorName || 'ম্যানেজার',
      createdAt: new Date().toISOString(),
    };

    // If pinned, insert at front; else after other pinned items
    const pinnedItems = list.filter((n) => n.isPinned);
    const normalItems = list.filter((n) => !n.isPinned);

    const updatedList = newNotice.isPinned
      ? [newNotice, ...pinnedItems, ...normalItems]
      : [...pinnedItems, newNotice, ...normalItems];

    await storage.set(`notices_${messId}`, updatedList);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('notices').insert({
          mess_id: messId,
          title: newNotice.title,
          content: newNotice.content,
          is_pinned: newNotice.isPinned,
          author_name: newNotice.authorName,
          created_at: newNotice.createdAt,
        });
      } catch {
        // Stored locally
      }
    }

    showToast(`নতুন নোটিশ "${newNotice.title}" সফলভাবে প্রকাশ করা হয়েছে!`, 'success');

    await dispatchMessAuditBroadcast({
      messId,
      actorName: newNotice.authorName || 'মেস নোটিশ বোর্ড',
      eventType: 'notice_posted',
      title: 'নতুন মেস নোটিশ প্রকাশ',
      description: `"${newNotice.title}" - ${newNotice.content.substring(0, 60)}...`,
      newValue: newNotice.title,
    });

    return updatedList;
  }

  async updateNotice(messId: string, noticeId: string, updates: Partial<Notice>): Promise<Notice[]> {
    const list = await this.getNotices(messId);
    const updatedList = list.map((n) => (n.id === noticeId ? { ...n, ...updates } : n));
    await storage.set(`notices_${messId}`, updatedList);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('notices').update(updates).eq('id', noticeId);
      } catch {
        // Updated locally
      }
    }

    const target = updatedList.find((n) => n.id === noticeId);
    if (target) {
      await dispatchMessAuditBroadcast({
        messId,
        actorName: 'মেস প্রশাসন',
        eventType: 'notice_posted',
        title: 'মেস নোটিশ আপডেট / পরিমার্জন',
        description: `"${target.title}" নোটিশটি সফলভাবে পরিবর্তন করা হয়েছে।`,
        newValue: target.title,
      });
    }

    return updatedList;
  }

  async deleteNotice(messId: string, noticeId: string): Promise<Notice[]> {
    const list = await this.getNotices(messId);
    const target = list.find((n) => n.id === noticeId);
    const updatedList = list.filter((n) => n.id !== noticeId);

    await storage.set(`notices_${messId}`, updatedList);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('notices').delete().eq('id', noticeId);
      } catch {
        // Deleted locally
      }
    }

    if (target) {
      await dispatchMessAuditBroadcast({
        messId,
        actorName: 'মেস প্রশাসন',
        eventType: 'notice_posted',
        title: 'মেস নোটিশ অপসারণ',
        description: `"${target.title}" নোটিশটি বোর্ড থেকে মুছে ফেলা হয়েছে।`,
        oldValue: target.title,
      });
    }

    showToast(`নোটিশ "${target?.title || ''}" সফলভাবে মুছে ফেলা হয়েছে!`, 'info');
    return updatedList;
  }

  async getPolls(messId: string): Promise<Poll[]> {
    const cached = await storage.get<Poll[]>(`polls_${messId}`);
    return cached && cached.length > 0 ? cached : INITIAL_POLLS;
  }

  async votePoll(messId: string, pollId: string, optionId: string): Promise<Poll[]> {
    const polls = await this.getPolls(messId);
    const poll = polls.find((p) => p.id === pollId);
    if (!poll) return polls;

    if (poll.userVotedOptionId) {
      const prevOpt = poll.options.find((o) => o.id === poll.userVotedOptionId);
      if (prevOpt) prevOpt.votesCount = Math.max(0, prevOpt.votesCount - 1);
    } else {
      poll.totalVotes += 1;
    }

    const nextOpt = poll.options.find((o) => o.id === optionId);
    if (nextOpt) nextOpt.votesCount += 1;
    poll.userVotedOptionId = optionId;

    await storage.set(`polls_${messId}`, polls);
    return polls;
  }

  async getChores(messId: string): Promise<ChoreItem[]> {
    const cached = await storage.get<ChoreItem[]>(`chores_${messId}`);
    return cached && cached.length > 0 ? cached : INITIAL_CHORES;
  }
}

export const communityService = new CommunityService();
