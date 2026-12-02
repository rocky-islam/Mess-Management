/**
 * MessMate Community Screen
 * Group Chat, Bazar Duty Roster & Calendar (Dynamic Free Swap),
 * Dynamic Notice Board (Add & Delete), Mess Rules & Code of Conduct (Add & Delete), and Polls.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useI18nStore } from '../../stores/i18n-store';
import { useAuthStore } from '../../stores/auth-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Header } from '../../components/ui/Header';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { showToast } from '../../stores/toast-store';
import {
  communityService,
  INITIAL_MESSAGES,
  INITIAL_POLLS,
  Notice,
  ChatMessage,
} from '../../services/community-service';
import {
  extendedFeaturesService,
  INITIAL_BAZAR_ROSTER,
  INITIAL_MESS_RULES,
} from '../../services/extended-features-service';
import { memberService } from '../../services/member-service';
import { BazarRosterItem, MessRule, MessMember } from '../../domain/types';
import { formatBDT, toPoisha } from '../../domain/currency';

export default function CommunityScreen() {
  const { colors } = useThemeStore();
  const { t } = useI18nStore();
  const { user } = useAuthStore();
  const { activeMess } = useMessStore();

  const [activeTab, setActiveTab] = useState<'chat' | 'roster' | 'notices' | 'rules' | 'polls'>('chat');
  const [conversationId, setConversationId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [polls, setPolls] = useState(INITIAL_POLLS);
  const [bazarRoster, setBazarRoster] = useState<BazarRosterItem[]>([]);
  const [rules, setRules] = useState<MessRule[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [members, setMembers] = useState<MessMember[]>([]);
  const [rulesAccepted, setRulesAccepted] = useState(true);

  // --- Modal States ---
  // 1. Swap Duty Modal
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [selectedRosterItem, setSelectedRosterItem] = useState<BazarRosterItem | null>(null);
  const [selectedTargetMemberId, setSelectedTargetMemberId] = useState('');
  const [swapReason, setSwapReason] = useState('');

  // 2. Add Bazar Duty Modal
  const [addRosterModalVisible, setAddRosterModalVisible] = useState(false);
  const [newRosterMemberId, setNewRosterMemberId] = useState('');
  const [newRosterDate, setNewRosterDate] = useState(
    new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0]
  );
  const [newRosterDayBn, setNewRosterDayBn] = useState('মঙ্গলবার');
  const [newRosterBudgetTaka, setNewRosterBudgetTaka] = useState('2000');
  const [newRosterNotes, setNewRosterNotes] = useState('');

  // 3. Notice Modal (Create & Edit)
  const [noticeModalVisible, setNoticeModalVisible] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [newNoticeTitle, setNewNoticeTitle] = useState('');
  const [newNoticeContent, setNewNoticeContent] = useState('');
  const [newNoticePinned, setNewNoticePinned] = useState(false);

  // 4. Rule Modal (Create & Edit)
  const [ruleModalVisible, setRuleModalVisible] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleDesc, setNewRuleDesc] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState<'conduct' | 'meal' | 'cleanliness' | 'bills' | 'visitors'>('conduct');
  const [newRuleMandatory, setNewRuleMandatory] = useState(true);

  const messId = activeMess?.id || '11111111-1111-1111-1111-111111111111';
  const chatScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    loadCommunityData();
  }, [messId]);

  useEffect(() => {
    if (!conversationId) return;
    const unsub = communityService.subscribeToMessages(conversationId, (newMsg) => {
      setMessages((prev) => {
        if (prev.find((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });
    return () => unsub();
  }, [conversationId]);

  useEffect(() => {
    if (activeTab === 'chat' && messages.length > 0) {
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length, activeTab]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const showSub = Keyboard.addListener(showEvent, () => {
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });
    return () => {
      showSub.remove();
    };
  }, []);

  const loadCommunityData = async () => {
    const [rosterData, rulesData, noticesData, membersData, convId] = await Promise.all([
      extendedFeaturesService.getBazarRoster(messId),
      extendedFeaturesService.getMessRules(messId),
      communityService.getNotices(messId),
      memberService.getMembers(messId),
      communityService.getOrCreateGroupConversation(messId),
    ]);
    setBazarRoster(rosterData);
    setRules(rulesData);
    setNotices(noticesData);
    setMembers(membersData);
    setConversationId(convId);

    const msgs = await communityService.getMessages(convId);
    setMessages(msgs);
  };

  // --- Chat Handlers ---
  const handleSendMessage = async () => {
    if (!messageText.trim() || !conversationId) return;
    const content = messageText.trim();
    setMessageText('');
    const newMsg = await communityService.sendMessage(
      conversationId,
      user?.full_name || 'সদস্য',
      content,
      user?.id
    );
    setMessages((prev) => {
      if (prev.find((m) => m.id === newMsg.id)) return prev;
      return [...prev, newMsg];
    });
    setTimeout(() => {
      chatScrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleVote = async (pollId: string, optionId: string) => {
    const updated = await communityService.votePoll(messId, pollId, optionId);
    setPolls([...updated]);
  };

  // --- Bazar Duty Handlers ---
  const handleMarkBazarDone = async (rosterId: string) => {
    const updated = await extendedFeaturesService.markBazarCompleted(messId, rosterId, 2450);
    setBazarRoster([...updated]);
  };

  const openSwapModal = (item?: BazarRosterItem) => {
    const targetItem = item || bazarRoster[0];
    if (!targetItem) {
      showToast('কোনো শিডিউল পাওয়া যায়নি!', 'error');
      return;
    }
    setSelectedRosterItem(targetItem);
    // Default to first member who is not the current shopper
    const candidate = members.find((m) => m.id !== targetItem.member_id) || members[0];
    if (candidate) {
      setSelectedTargetMemberId(candidate.id);
    }
    setSwapReason('');
    setSwapModalVisible(true);
  };

  const handleConfirmSwap = async () => {
    if (!selectedRosterItem || !selectedTargetMemberId) {
      showToast('অনুগ্রহ করে সদস্য নির্বাচন করুন!', 'error');
      return;
    }

    const targetMember = members.find((m) => m.id === selectedTargetMemberId);
    if (!targetMember) return;

    const targetName = targetMember.profile?.full_name || 'সদস্য';
    const updated = await extendedFeaturesService.swapBazarDutyWithMember(
      messId,
      selectedRosterItem.id,
      selectedTargetMemberId,
      targetName,
      swapReason.trim() || undefined
    );

    setBazarRoster([...updated]);
    setSwapModalVisible(false);
  };

  const handleCreateRosterItem = async () => {
    if (!newRosterMemberId) {
      showToast('সদস্য নির্বাচন করুন!', 'error');
      return;
    }
    const member = members.find((m) => m.id === newRosterMemberId);
    if (!member) return;

    const updated = await extendedFeaturesService.addBazarRosterItem(messId, {
      member_id: member.id,
      member_name: member.profile?.full_name || 'সদস্য',
      date: newRosterDate,
      day_name_bn: newRosterDayBn,
      status: 'pending',
      estimated_budget_poisha: toPoisha(parseFloat(newRosterBudgetTaka) || 2000),
      notes: newRosterNotes.trim() || undefined,
    });

    setBazarRoster([...updated]);
    setAddRosterModalVisible(false);
    setNewRosterNotes('');
  };

  const handleDeleteRosterItem = (rosterId: string, memberName: string) => {
    Alert.alert(
      'বাজারের পালা মুছবেন?',
      `আপনি কি নিশ্চিত ${memberName}-এর শিডিউলটি মুছে ফেলতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            const updated = await extendedFeaturesService.deleteBazarRosterItem(messId, rosterId);
            setBazarRoster([...updated]);
          },
        },
      ]
    );
  };

  // --- Notice Board Handlers ---
  const handleOpenCreateNotice = () => {
    setEditingNoticeId(null);
    setNewNoticeTitle('');
    setNewNoticeContent('');
    setNewNoticePinned(false);
    setNoticeModalVisible(true);
  };

  const handleOpenEditNotice = (n: Notice) => {
    setEditingNoticeId(n.id);
    setNewNoticeTitle(n.title);
    setNewNoticeContent(n.content);
    setNewNoticePinned(n.isPinned);
    setNoticeModalVisible(true);
  };

  const handleCreateNotice = async () => {
    if (!newNoticeTitle.trim() || !newNoticeContent.trim()) {
      showToast('নোটিশের শিরোনাম ও বিবরণ উভয়ই পূরণ করুন!', 'error');
      return;
    }

    if (editingNoticeId) {
      const updated = await communityService.updateNotice(messId, editingNoticeId, {
        title: newNoticeTitle.trim(),
        content: newNoticeContent.trim(),
        isPinned: newNoticePinned,
      });
      setNotices([...updated]);
      showToast('নোটিশ সফলভাবে আপডেট করা হয়েছে!', 'success');
    } else {
      const updated = await communityService.addNotice(messId, {
        title: newNoticeTitle.trim(),
        content: newNoticeContent.trim(),
        isPinned: newNoticePinned,
        authorName: user?.full_name || 'ম্যানেজার',
      });
      setNotices([...updated]);
      showToast('নতুন নোটিশ সফলভাবে প্রকাশ করা হয়েছে!', 'success');
    }

    setNoticeModalVisible(false);
    setEditingNoticeId(null);
    setNewNoticeTitle('');
    setNewNoticeContent('');
    setNewNoticePinned(false);
  };

  const handleDeleteNotice = (notice: Notice) => {
    Alert.alert(
      'নোটিশ মুছে ফেলবেন?',
      `আপনি কি নিশ্চিত "${notice.title}" নোটিশটি ডিলিট করতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            const updated = await communityService.deleteNotice(messId, notice.id);
            setNotices([...updated]);
          },
        },
      ]
    );
  };

  // --- Mess Rules Handlers ---
  const handleOpenCreateRule = () => {
    setEditingRuleId(null);
    setNewRuleTitle('');
    setNewRuleDesc('');
    setNewRuleCategory('conduct');
    setNewRuleMandatory(true);
    setRuleModalVisible(true);
  };

  const handleOpenEditRule = (r: MessRule) => {
    setEditingRuleId(r.id);
    setNewRuleTitle(r.title);
    setNewRuleDesc(r.description);
    setNewRuleCategory(r.category);
    setNewRuleMandatory(r.is_mandatory);
    setRuleModalVisible(true);
  };

  const handleCreateRule = async () => {
    if (!newRuleTitle.trim() || !newRuleDesc.trim()) {
      showToast('নিয়মের শিরোনাম ও বিবরণ উভয়ই পূরণ করুন!', 'error');
      return;
    }

    if (editingRuleId) {
      const updated = await extendedFeaturesService.updateMessRule(messId, editingRuleId, {
        title: newRuleTitle.trim(),
        description: newRuleDesc.trim(),
        category: newRuleCategory,
        is_mandatory: newRuleMandatory,
      });
      setRules([...updated]);
    } else {
      const updated = await extendedFeaturesService.addMessRule(messId, {
        title: newRuleTitle.trim(),
        description: newRuleDesc.trim(),
        category: newRuleCategory,
        is_mandatory: newRuleMandatory,
      });
      setRules([...updated]);
    }

    setRuleModalVisible(false);
    setEditingRuleId(null);
    setNewRuleTitle('');
    setNewRuleDesc('');
  };

  const handleDeleteRule = (rule: MessRule) => {
    Alert.alert(
      'নিয়মটি মুছে ফেলবেন?',
      `আপনি কি নিশ্চিত "${rule.title}" নিয়মটি মুছে ফেলতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'মুছে ফেলুন',
          style: 'destructive',
          onPress: async () => {
            const updated = await extendedFeaturesService.deleteMessRule(messId, rule.id);
            setRules([...updated]);
          },
        },
      ]
    );
  };

  const todayShopper = bazarRoster[0];
  const tomorrowShopper = bazarRoster[1];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => router.push('/(tabs)/more')}
      />

      <ResponsiveContainer>
        {/* Tabs Switcher */}
        <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabScroll}
          >
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'chat' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('chat')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'chat' ? colors.primary : colors.textSecondary }]}>
                {t.community.groupChat}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'roster' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('roster')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'roster' ? colors.primary : colors.textSecondary }]}>
                বাজারের পালা ({bazarRoster.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'notices' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('notices')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'notices' ? colors.primary : colors.textSecondary }]}>
                {t.community.noticeBoard} ({notices.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'rules' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('rules')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'rules' ? colors.primary : colors.textSecondary }]}>
                মেস রুলস ({rules.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'polls' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('polls')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'polls' ? colors.primary : colors.textSecondary }]}>
                {t.community.polls}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* TAB 1: CHAT VIEW */}
        {activeTab === 'chat' && (
          <KeyboardAvoidingView
            style={styles.chatContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 80}
          >
            <ScrollView
              ref={chatScrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={styles.chatScroll}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
            >
              {messages.map((m) => {
                if (m.isSystemMessage) {
                  return (
                    <View key={m.id} style={styles.systemMsgWrapper}>
                      <Text style={[styles.systemMsgText, { color: colors.textSecondary }]}>{m.content}</Text>
                    </View>
                  );
                }
                const isMe = m.senderId === user?.id || m.senderName.includes('Rocky') || m.senderName.includes('আরিফ');
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.msgBubble,
                      isMe
                        ? [styles.myBubble, { backgroundColor: colors.primary }]
                        : [styles.otherBubble, { backgroundColor: colors.surface }],
                    ]}
                  >
                    {!isMe && <Text style={[styles.msgSender, { color: colors.primary }]}>{m.senderName}</Text>}
                    <Text style={[styles.msgContent, { color: isMe ? '#FFFFFF' : colors.text }]}>{m.content}</Text>
                  </View>
                );
              })}
            </ScrollView>

            <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
              <TextInput
                placeholder="মেস গ্রুপে লিখুন..."
                placeholderTextColor={colors.textSecondary}
                value={messageText}
                onChangeText={setMessageText}
                style={[styles.chatInput, { backgroundColor: colors.background, color: colors.text }]}
                multiline
                textAlignVertical="center"
              />
              <TouchableOpacity
                onPress={handleSendMessage}
                style={[
                  styles.sendBtn,
                  { backgroundColor: messageText.trim() ? colors.primary : colors.primary + '80' }
                ]}
                disabled={!messageText.trim()}
              >
                <Ionicons name="send" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}

        {/* TAB 2: BAZAR DUTY ROSTER & CALENDAR */}
        {activeTab === 'roster' && (
          <ScrollView contentContainerStyle={styles.tabContent}>
            {/* Action Bar */}
            <View style={styles.tabActionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>বাজারের পালা ও ডিউটি রোস্টার</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>যেকোনো সদস্যের সাথে যেকোনো দিনের পালা অদলবদল করুন</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => {
                    const candidate = members[0];
                    if (candidate) setNewRosterMemberId(candidate.id);
                    setAddRosterModalVisible(true);
                  }}
                  style={[styles.actionHeaderBtn, { backgroundColor: colors.badgeBg }]}
                >
                  <Ionicons name="add" size={16} color={colors.primary} />
                  <Text style={[styles.actionBtnText, { color: colors.primary }]}>নতুন শিডিউল</Text>
                </TouchableOpacity>

                {bazarRoster.length > 0 && (
                  <TouchableOpacity
                    onPress={() => openSwapModal()}
                    style={[styles.actionHeaderBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="swap-horizontal" size={16} color="#FFFFFF" />
                    <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>পালা বদল</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Highlight Banner: Today's and Tomorrow's Shopper */}
            {todayShopper && (
              <View style={styles.rosterHighlightGrid}>
                <Card style={[styles.rosterHighlightCard, { borderLeftColor: colors.primary, borderLeftWidth: 4 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                    <Ionicons name="cart" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                    <Text style={[styles.rosterCardSub, { color: colors.textSecondary }]}>আজকের বাজারকারী</Text>
                  </View>
                  <Text style={[styles.rosterMemberName, { color: colors.primary }]}>{todayShopper.member_name}</Text>
                  <Badge
                    label={todayShopper.status === 'completed' ? 'সম্পন্ন (DONE)' : 'চলমান (PENDING)'}
                    variant={todayShopper.status === 'completed' ? 'success' : 'warning'}
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
                  />
                </Card>

                {tomorrowShopper && (
                  <Card style={[styles.rosterHighlightCard, { borderLeftColor: '#D97706', borderLeftWidth: 4 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="time-outline" size={16} color="#D97706" style={{ marginRight: 6 }} />
                      <Text style={[styles.rosterCardSub, { color: colors.textSecondary }]}>আগামীকাল বাজার করবেন</Text>
                    </View>
                    <Text style={[styles.rosterMemberName, { color: '#D97706' }]}>{tomorrowShopper.member_name}</Text>
                    <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 4 }}>
                      বাজেট: {formatBDT(tomorrowShopper.estimated_budget_poisha || 0)}
                    </Text>
                  </Card>
                )}
              </View>
            )}

            {/* Empty State */}
            {bazarRoster.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="calendar-outline" size={44} color={colors.textSecondary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>কোনো বাজারের পালা নির্ধারিত নেই</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  সদস্যদের জন্য নতুন বাজারের পালা নির্ধারণ করতে উপরের "+ নতুন শিডিউল" বোতাম চাপুন।
                </Text>
              </Card>
            ) : (
              bazarRoster.map((item) => (
                <Card key={item.id} style={styles.rosterItemCard}>
                  <View style={styles.rosterItemRow}>
                    <View style={[styles.rosterAvatar, { backgroundColor: item.status === 'completed' ? '#D1FAE5' : colors.badgeBg }]}>
                      <Text style={[styles.rosterAvatarText, { color: item.status === 'completed' ? '#065F46' : colors.primary }]}>
                        {item.member_name[0] || 'ম'}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={[styles.rosterRowName, { color: colors.text }]}>{item.member_name}</Text>
                        {item.swapped_with_name && (
                          <Text style={{ fontSize: 10, color: '#0284C7', marginLeft: 6 }}>
                            ({item.swapped_with_name}-এর সাথে বদল)
                          </Text>
                        )}
                      </View>
                      <Text style={[styles.rosterRowDate, { color: colors.textSecondary }]}>
                        {item.day_name_bn} • {item.date}
                      </Text>
                      {item.notes && <Text style={[styles.rosterRowNotes, { color: colors.textSecondary }]}>{item.notes}</Text>}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <Badge
                        label={item.status === 'completed' ? 'সম্পন্ন' : item.status === 'swapped' ? 'বদলকৃত' : 'অপেক্ষায়'}
                        variant={item.status === 'completed' ? 'success' : item.status === 'swapped' ? 'neutral' : 'warning'}
                      />
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {item.status !== 'completed' && (
                          <>
                            <TouchableOpacity
                              onPress={() => openSwapModal(item)}
                              style={[styles.miniBtn, { backgroundColor: '#E0F2FE' }]}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#0284C7' }}>পালা বদল</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleMarkBazarDone(item.id)}
                              style={[styles.miniBtn, { backgroundColor: colors.badgeBg }]}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>সম্পন্ন</Text>
                            </TouchableOpacity>
                          </>
                        )}
                        <TouchableOpacity
                          onPress={() => handleDeleteRosterItem(item.id, item.member_name)}
                          style={[styles.miniBtn, { backgroundColor: '#FEE2E2' }]}
                        >
                          <Ionicons name="trash-outline" size={13} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </Card>
              ))
            )}
          </ScrollView>
        )}

        {/* TAB 3: NOTICES VIEW */}
        {activeTab === 'notices' && (
          <ScrollView contentContainerStyle={styles.tabContent}>
            {/* Action Bar */}
            <View style={styles.tabActionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>মেস ডিজিটাল নোটিশ বোর্ড</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>জরুরি নির্দেশনা ও ঘোষণা সবার জন্য প্রদর্শিত</Text>
              </View>
              <TouchableOpacity
                onPress={handleOpenCreateNotice}
                style={[styles.actionHeaderBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="add-circle" size={16} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>নতুন নোটিশ দিন</Text>
              </TouchableOpacity>
            </View>

            {/* Empty State */}
            {notices.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="notifications-off-outline" size={44} color={colors.textSecondary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>কোনো নোটিশ নেই</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  মেম্বারদের জন্য জরুরি নোটিশ পোস্ট করতে উপরের "+ নতুন নোটিশ দিন" বোতাম ব্যবহার করুন।
                </Text>
              </Card>
            ) : (
              notices.map((n) => (
                <Card key={n.id} style={styles.noticeCard}>
                  <View style={styles.noticeHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                      {n.isPinned && <Ionicons name="pin" size={16} color={colors.primary} style={{ marginRight: 6 }} />}
                      <Text style={[styles.noticeTitle, { color: colors.text }]}>{n.title}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {n.isPinned && <Badge label="পিন্ড" variant="warning" />}
                      <TouchableOpacity
                        onPress={() => handleOpenEditNotice(n)}
                        style={styles.deleteIconButton}
                      >
                        <Ionicons name="create-outline" size={16} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteNotice(n)}
                        style={styles.deleteIconButton}
                      >
                        <Ionicons name="trash-outline" size={16} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={[styles.noticeBody, { color: colors.textSecondary }]}>{n.content}</Text>
                  <Text style={[styles.noticeAuthor, { color: colors.textSecondary }]}>
                    প্রচারক: {n.authorName} • {new Date(n.createdAt).toLocaleDateString('bn-BD')}
                  </Text>
                </Card>
              ))
            )}
          </ScrollView>
        )}

        {/* TAB 4: MESS RULES & CODE OF CONDUCT */}
        {activeTab === 'rules' && (
          <ScrollView contentContainerStyle={styles.tabContent}>
            {/* Action Bar */}
            <View style={styles.tabActionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>মেসের অভ্যন্তরীণ নীতিমালা ও আচরণবিধি</Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>সকল সদস্যের শৃঙ্খলা ও শান্তিপূর্ণ বসবাসের জন্য প্রযোজ্য</Text>
              </View>
              <TouchableOpacity
                onPress={handleOpenCreateRule}
                style={[styles.actionHeaderBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>নতুন নিয়ম যোগ</Text>
              </TouchableOpacity>
            </View>

            {/* Empty State */}
            {rules.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="shield-outline" size={44} color={colors.textSecondary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>কোনো মেস রুলস নির্ধারিত নেই</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  মেসের শৃঙ্খলা রক্ষায় নতুন নিয়ম যোগ করতে উপরের বোতাম চাপুন।
                </Text>
              </Card>
            ) : (
              rules.map((r, index) => (
                <Card key={r.id} style={styles.ruleCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                    <View style={[styles.ruleIndexCircle, { backgroundColor: colors.badgeBg }]}>
                      <Text style={[styles.ruleIndexText, { color: colors.primary }]}>{index + 1}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <Text style={[styles.ruleTitle, { color: colors.text }]}>{r.title}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          {r.is_mandatory && <Badge label="বাধ্যতামূলক" variant="error" />}
                          <TouchableOpacity
                            onPress={() => handleOpenEditRule(r)}
                            style={styles.deleteIconButton}
                          >
                            <Ionicons name="create-outline" size={15} color={colors.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDeleteRule(r)}
                            style={styles.deleteIconButton}
                          >
                            <Ionicons name="trash-outline" size={15} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={[styles.ruleDesc, { color: colors.textSecondary }]}>{r.description}</Text>
                    </View>
                  </View>
                </Card>
              ))
            )}

            {/* Digital Agreement Box */}
            <Card style={[styles.agreementCard, { backgroundColor: colors.surface, borderColor: '#10B981', borderWidth: 1.5 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Ionicons name="shield-checkmark" size={24} color="#10B981" style={{ marginRight: 8 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.agreementTitle, { color: '#065F46' }]}>ডিজিটাল মেস অঙ্গীকারনামা</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>সদস্য হিসেবে নীতিমালার স্বীকৃতি</Text>
                </View>
              </View>
              <Text style={[styles.agreementText, { color: colors.text }]}>
                "আমি মেসের সকল নিয়ম, মিল ডেডলাইন, পরিচ্ছন্নতা এবং সময়মতো বিল পরিশোধের বিধান মেনে চলার শপথ নিচ্ছি।"
              </Text>
              <Button
                title={rulesAccepted ? 'অঙ্গীকারনামা গৃহীত হয়েছে ✓' : 'আমি মেস রুলস মেনে চলব (Agree)'}
                variant={rulesAccepted ? 'outline' : 'primary'}
                size="md"
                style={{ marginTop: 10 }}
                onPress={() => {
                  setRulesAccepted(true);
                  showToast('মেসের নিয়মাবলীতে আপনার সম্মতি রেকর্ড করা হয়েছে!', 'success');
                }}
              />
            </Card>
          </ScrollView>
        )}

        {/* TAB 5: POLLS VIEW */}
        {activeTab === 'polls' && (
          <ScrollView contentContainerStyle={styles.tabContent}>
            {polls.map((p) => (
              <Card key={p.id} style={styles.pollCard}>
                <Text style={[styles.pollQuestion, { color: colors.text }]}>{p.question}</Text>
                <Text style={[styles.pollTotal, { color: colors.textSecondary }]}>মোট ভোট পড়েছে: {p.totalVotes}</Text>

                {p.options.map((opt) => {
                  const isSelected = p.userVotedOptionId === opt.id;
                  const percent = p.totalVotes > 0 ? Math.round((opt.votesCount / p.totalVotes) * 100) : 0;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.8}
                      onPress={() => handleVote(p.id, opt.id)}
                      style={[
                        styles.pollOptRow,
                        {
                          backgroundColor: isSelected ? colors.badgeBg : colors.surface,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pollOptText, { color: colors.text }]}>{opt.text}</Text>
                        <Text style={[styles.pollOptCount, { color: colors.textSecondary }]}>
                          {opt.votesCount} ভোট ({percent}%)
                        </Text>
                      </View>
                      {isSelected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </Card>
            ))}
          </ScrollView>
        )}
      </ResponsiveContainer>

      {/* ============================================================== */}
      {/* MODAL 1: BAZAR DUTY SWAP MODAL (ফ্রি পালা বদল) */}
      {/* ============================================================== */}
      <Modal
        visible={swapModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSwapModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="swap-horizontal" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>বাজারের পালা বদল (Swap)</Text>
              </View>
              <TouchableOpacity onPress={() => setSwapModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {selectedRosterItem && (
                <View style={[styles.dutyInfoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={[styles.dutyInfoLabel, { color: colors.textSecondary }]}>বর্তমান বাজারের শিডিউল:</Text>
                  <Text style={[styles.dutyInfoMain, { color: colors.primary }]}>
                    {selectedRosterItem.member_name} ({selectedRosterItem.day_name_bn})
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    তারিখ: {selectedRosterItem.date}
                  </Text>
                </View>
              )}

              <Text style={[styles.formLabel, { color: colors.text }]}>কার সাথে পালা বদল করতে চান?</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 8 }}>
                মেসের যেকোনো মেম্বারের ওপর ট্যাপ করুন:
              </Text>

              <View style={styles.memberChipsContainer}>
                {members.map((m) => {
                  const isCurrent = selectedRosterItem?.member_id === m.id;
                  const isSelected = selectedTargetMemberId === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => setSelectedTargetMemberId(m.id)}
                      style={[
                        styles.memberChip,
                        {
                          backgroundColor: isSelected ? colors.primary : colors.background,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.memberChipText,
                          { color: isSelected ? '#FFFFFF' : colors.text },
                        ]}
                      >
                        {m.profile?.full_name || 'সদস্য'} {isCurrent ? '(বর্তমান)' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 14 }]}>
                পালা বদলের কারণ / নোট (ঐচ্ছিক):
              </Text>
              <TextInput
                placeholder="যেমন: জরুরি পরীক্ষা বা অফিস ট্যুর..."
                placeholderTextColor={colors.textSecondary}
                value={swapReason}
                onChangeText={setSwapReason}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <Button
                  title="বাতিল"
                  variant="outline"
                  onPress={() => setSwapModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="পালা বদল নিশ্চিত করুন"
                  variant="primary"
                  onPress={handleConfirmSwap}
                  style={{ flex: 2 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================== */}
      {/* MODAL 2: ADD BAZAR DUTY MODAL */}
      {/* ============================================================== */}
      <Modal
        visible={addRosterModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddRosterModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="cart" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>নতুন বাজারের শিডিউল যোগ</Text>
              </View>
              <TouchableOpacity onPress={() => setAddRosterModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Text style={[styles.formLabel, { color: colors.text }]}>বাজারকারী সদস্য নির্বাচন করুন:</Text>
              <View style={styles.memberChipsContainer}>
                {members.map((m) => {
                  const isSelected = newRosterMemberId === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => setNewRosterMemberId(m.id)}
                      style={[
                        styles.memberChip,
                        {
                          backgroundColor: isSelected ? colors.primary : colors.background,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.memberChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                        {m.profile?.full_name || 'সদস্য'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>বাজারের তারিখ (YYYY-MM-DD):</Text>
              <TextInput
                placeholder="2026-11-25"
                placeholderTextColor={colors.textSecondary}
                value={newRosterDate}
                onChangeText={setNewRosterDate}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>দিনের নাম (বাংলায়):</Text>
              <TextInput
                placeholder="মঙ্গলবার / বুধবার"
                placeholderTextColor={colors.textSecondary}
                value={newRosterDayBn}
                onChangeText={setNewRosterDayBn}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>আনুমানিক বাজেট (টাকা):</Text>
              <TextInput
                placeholder="2000"
                keyboardType="numeric"
                placeholderTextColor={colors.textSecondary}
                value={newRosterBudgetTaka}
                onChangeText={setNewRosterBudgetTaka}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>বাজারে কী কী লাগবে (নোট):</Text>
              <TextInput
                placeholder="যেমন: মাছ, মুরগি, আলু, পেঁয়াজ ও তেল..."
                placeholderTextColor={colors.textSecondary}
                value={newRosterNotes}
                onChangeText={setNewRosterNotes}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <Button
                  title="বাতিল"
                  variant="outline"
                  onPress={() => setAddRosterModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="শিডিউল যোগ করুন"
                  variant="primary"
                  onPress={handleCreateRosterItem}
                  style={{ flex: 2 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================== */}
      {/* MODAL 3: ADD NOTICE MODAL */}
      {/* ============================================================== */}
      <Modal
        visible={noticeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNoticeModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="megaphone" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingNoticeId ? 'নোটিশ সম্পাদনা / পরিমার্জন' : 'নতুন নোটিশ প্রকাশ করুন'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setNoticeModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Text style={[styles.formLabel, { color: colors.text }]}>নোটিশের শিরোনাম:</Text>
              <TextInput
                placeholder="যেমন: আগামী শুক্রবারের বিশেষ কাচ্চি মিল বুকিং"
                placeholderTextColor={colors.textSecondary}
                value={newNoticeTitle}
                onChangeText={setNewNoticeTitle}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>বিস্তারিত নোটিশ:</Text>
              <TextInput
                placeholder="সকল মেম্বারদের অবগতির জন্য জানানো যাচ্ছে যে..."
                placeholderTextColor={colors.textSecondary}
                value={newNoticeContent}
                onChangeText={setNewNoticeContent}
                multiline
                numberOfLines={4}
                style={[
                  styles.inputBox,
                  { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, height: 90, textAlignVertical: 'top' },
                ]}
              />

              <View style={[styles.switchRow, { borderColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.switchLabel, { color: colors.text }]}>শীর্ষে পিন করে রাখুন (Pinned)</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>গুরুত্বপূর্ণ হলে নোটিশ বোর্ডের শুরুতে দেখাবে</Text>
                </View>
                <Switch
                  value={newNoticePinned}
                  onValueChange={setNewNoticePinned}
                  trackColor={{ false: '#D1D5DB', true: colors.primary }}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <Button
                  title="বাতিল"
                  variant="outline"
                  onPress={() => setNoticeModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={editingNoticeId ? 'আপডেট করুন' : 'পোস্ট করুন'}
                  variant="primary"
                  onPress={handleCreateNotice}
                  style={{ flex: 2 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================== */}
      {/* MODAL 4: ADD MESS RULE MODAL */}
      {/* ============================================================== */}
      <Modal
        visible={ruleModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRuleModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="shield-checkmark" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingRuleId ? 'মেস নিয়ম সম্পাদনা / পরিমার্জন' : 'নতুন মেস রুল যোগ করুন'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setRuleModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Text style={[styles.formLabel, { color: colors.text }]}>নিয়মের শিরোনাম:</Text>
              <TextInput
                placeholder="যেমন: রাত ১১:০০ টার পর প্রধান গেট বন্ধ থাকবে"
                placeholderTextColor={colors.textSecondary}
                value={newRuleTitle}
                onChangeText={setNewRuleTitle}
                style={[styles.inputBox, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>বিস্তারিত নিয়ম ও জরিমানা:</Text>
              <TextInput
                placeholder="দেরি হলে ম্যানেজারকে আগে জানাতে হবে। ব্যত্যয় ঘটলে ৫০ টাকা জরিমানা ধার্য হবে।"
                placeholderTextColor={colors.textSecondary}
                value={newRuleDesc}
                onChangeText={setNewRuleDesc}
                multiline
                numberOfLines={3}
                style={[
                  styles.inputBox,
                  { backgroundColor: colors.background, color: colors.text, borderColor: colors.border, height: 80, textAlignVertical: 'top' },
                ]}
              />

              <Text style={[styles.formLabel, { color: colors.text, marginTop: 12 }]}>ক্যাটাগরি:</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {[
                  { key: 'conduct', label: 'শৃঙ্খলা' },
                  { key: 'meal', label: 'মিল/খাবার' },
                  { key: 'cleanliness', label: 'পরিচ্ছন্নতা' },
                  { key: 'bills', label: 'বিল/আর্থিক' },
                  { key: 'visitors', label: 'অতিথি' },
                ].map((c) => (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setNewRuleCategory(c.key as any)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: newRuleCategory === c.key ? colors.primary : colors.background,
                        borderColor: newRuleCategory === c.key ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: newRuleCategory === c.key ? '#FFFFFF' : colors.text }}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[styles.switchRow, { borderColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.switchLabel, { color: colors.text }]}>বাধ্যতামূলক নিয়ম (Mandatory)</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary }}>ভঙ্গ করলে জরিমানা বা লাল দাগ প্রযোজ্য হবে</Text>
                </View>
                <Switch
                  value={newRuleMandatory}
                  onValueChange={setNewRuleMandatory}
                  trackColor={{ false: '#D1D5DB', true: '#EF4444' }}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <Button
                  title="বাতিল"
                  variant="outline"
                  onPress={() => setRuleModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={editingRuleId ? 'নিয়ম আপডেট করুন' : 'নিয়ম সংরক্ষণ করুন'}
                  variant="primary"
                  onPress={handleCreateRule}
                  style={{ flex: 2 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabScroll: { flexDirection: 'row', paddingHorizontal: 6 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  chatContainer: { flex: 1 },
  chatScroll: { padding: 14, gap: 10, flexGrow: 1, justifyContent: 'flex-end' },
  systemMsgWrapper: { alignSelf: 'center', backgroundColor: '#F3F4F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  systemMsgText: { fontSize: 11, fontStyle: 'italic' },
  msgBubble: { maxWidth: '80%', padding: 12, borderRadius: 14 },
  myBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  otherBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 2 },
  msgSender: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  msgContent: { fontSize: 14, lineHeight: 20 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1 },
  chatInput: { flex: 1, minHeight: 40, maxHeight: 100, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, fontSize: 14 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginLeft: 8, marginBottom: 0 },
  tabContent: { padding: 16 },
  tabActionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  sub: { fontSize: 11, marginTop: 2 },
  actionHeaderBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, gap: 4 },
  actionBtnText: { fontSize: 12, fontWeight: '700' },
  emptyCard: { padding: 24, alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  emptySub: { fontSize: 12, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  // Bazar Roster Styles
  rosterHighlightGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  rosterHighlightCard: { flex: 1, padding: 12 },
  rosterCardSub: { fontSize: 11, fontWeight: '600' },
  rosterMemberName: { fontSize: 16, fontWeight: '800', marginVertical: 3 },
  rosterItemCard: { padding: 12, marginVertical: 4 },
  rosterItemRow: { flexDirection: 'row', alignItems: 'center' },
  rosterAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  rosterAvatarText: { fontSize: 16, fontWeight: '800' },
  rosterRowName: { fontSize: 14, fontWeight: '700' },
  rosterRowDate: { fontSize: 11, marginTop: 2 },
  rosterRowNotes: { fontSize: 10, fontStyle: 'italic', marginTop: 2 },
  miniBtn: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  // Notice Styles
  noticeCard: { padding: 14, marginVertical: 6 },
  noticeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  noticeTitle: { fontSize: 14, fontWeight: '700' },
  noticeBody: { fontSize: 13, lineHeight: 20, marginBottom: 8 },
  noticeAuthor: { fontSize: 11, fontStyle: 'italic' },
  deleteIconButton: { padding: 4 },
  // Rules Styles
  ruleCard: { padding: 14, marginVertical: 5 },
  ruleIndexCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ruleIndexText: { fontSize: 13, fontWeight: '800' },
  ruleTitle: { fontSize: 13, fontWeight: '700', flex: 1 },
  ruleDesc: { fontSize: 12, lineHeight: 18, marginTop: 2 },
  agreementCard: { padding: 14, marginTop: 14 },
  agreementTitle: { fontSize: 14, fontWeight: '700' },
  agreementText: { fontSize: 12, fontStyle: 'italic', lineHeight: 18, marginVertical: 6 },
  // Polls Styles
  pollCard: { padding: 14, marginVertical: 6 },
  pollQuestion: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  pollTotal: { fontSize: 11, marginBottom: 12 },
  pollOptRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginVertical: 4 },
  pollOptText: { fontSize: 13, fontWeight: '600' },
  pollOptCount: { fontSize: 11, marginTop: 2 },
  // Modal Common Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  dutyInfoCard: { padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 14 },
  dutyInfoLabel: { fontSize: 11, fontWeight: '600' },
  dutyInfoMain: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  formLabel: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  inputBox: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  memberChipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1 },
  memberChipText: { fontSize: 12, fontWeight: '600' },
  categoryChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, marginTop: 14 },
  switchLabel: { fontSize: 13, fontWeight: '700' },
});
