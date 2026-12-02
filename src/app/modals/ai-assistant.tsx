/**
 * MessMate AI Assistant Interactive Modal
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { aiService, AiChatMessage } from '../../services/ai-service';

export default function AiAssistantModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();

  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'ai_welcome',
      sender: 'assistant',
      text: 'স্বাগতম! আমি মেসমেট এআই সহকারী। আপনি মেসের বর্তমান খরচ, মিল রেট, স্টক বা কে কত পাবে সে বিষয়ে যেকোনো প্রশ্ন করতে পারেন।',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (questionText?: string) => {
    const q = (questionText || inputText).trim();
    if (!q || !activeMess) return;

    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    const reply = await aiService.askQuestion(activeMess.id, q);
    setLoading(false);
    setMessages((prev) => [...prev, reply]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="sparkles" size={20} color="#0284C7" style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেসমেট এআই সহকারী (AI Assistant)</Text>
        </View>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Suggested Quick Questions */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickQuestions}>
        {['চলতি মাসে মেসের মোট খরচ কত?', 'বর্তমান মিল রেট কত?', 'কে কাকে কত টাকা দেবে?', 'রান্নাঘরের স্টক কেমন?'].map((q, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => handleSend(q)}
            style={[styles.quickChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.quickText, { color: colors.primary }]}>{q}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Messages */}
      <ScrollView contentContainerStyle={styles.chatScroll}>
        {messages.map((m) => {
          const isUser = m.sender === 'user';
          return (
            <View
              key={m.id}
              style={[
                styles.bubble,
                isUser
                  ? [styles.userBubble, { backgroundColor: colors.primary }]
                  : [styles.assistantBubble, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }],
              ]}
            >
              <Text style={[styles.bubbleText, { color: isUser ? '#FFFFFF' : colors.text }]}>{m.text}</Text>
              {m.isEstimate && (
                <Text style={[styles.estimateTag, { color: '#F59E0B' }]}>* আনুমানিক হিসাব (Estimate)</Text>
              )}
            </View>
          );
        })}
        {loading && (
          <View style={[styles.bubble, styles.assistantBubble, { backgroundColor: colors.card }]}>
            <Text style={{ color: colors.textSecondary, fontStyle: 'italic' }}>এআই তথ্য বিশ্লেষণ করছে...</Text>
          </View>
        )}
      </ScrollView>

      {/* Input */}
      <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.text }]}
          placeholder="প্রশ্ন লিখুন (যেমন: চলতি মাসের খরচ কত?)..."
          placeholderTextColor={colors.textSecondary}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => handleSend()}
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: colors.primary }]}
          onPress={() => handleSend()}
        >
          <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  quickQuestions: { maxHeight: 50, paddingHorizontal: 14, paddingVertical: 8 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, marginRight: 8 },
  quickText: { fontSize: 12, fontWeight: '600' },
  chatScroll: { padding: 16, gap: 10 },
  bubble: { maxWidth: '85%', padding: 14, borderRadius: 14 },
  userBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  assistantBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 2 },
  bubbleText: { fontSize: 14, lineHeight: 21 },
  estimateTag: { fontSize: 11, fontStyle: 'italic', marginTop: 4 },
  inputBar: { flexDirection: 'row', alignItems: 'center', padding: 10, borderTopWidth: 1 },
  input: { flex: 1, height: 42, borderRadius: 21, paddingHorizontal: 16, fontSize: 14 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
});
