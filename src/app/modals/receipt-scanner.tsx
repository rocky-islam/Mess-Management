/**
 * MessMate Receipt OCR & Bangla Voice Entry Modal
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { safeBack } from '../../utils/navigation';
import * as ImagePicker from 'expo-image-picker';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ocrService, ParsedExpenseDraft } from '../../services/ocr-service';
import { financeService } from '../../services/finance-service';
import { memberService } from '../../services/member-service';

export default function ReceiptScannerModal() {
  const { colors } = useThemeStore();
  const { activeMess, activeMembership } = useMessStore();

  const [draft, setDraft] = useState<ParsedExpenseDraft | null>(null);
  const [voiceInput, setVoiceInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleScanReceipt = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setLoading(true);
      const parsed = await ocrService.parseReceiptImage(result.assets[0].uri);
      setLoading(false);
      setDraft(parsed);
    }
  };

  const handleVoiceParse = () => {
    if (!voiceInput.trim()) {
      Alert.alert('ভয়েস টেক্সট প্রয়োজন', 'কথা বলুন বা টেক্সট লিখুন (যেমন: "আজকের বাজার ১২০০ টাকা, আমি দিয়েছি")');
      return;
    }
    const parsed = ocrService.parseVoiceExpense(voiceInput);
    setDraft(parsed);
  };

  const handleConfirmAndSave = async () => {
    if (!draft || !activeMess) return;

    const [members, wallets] = await Promise.all([
      memberService.getMembers(activeMess.id),
      financeService.getWallets(activeMess.id),
    ]);
    const payerId = activeMembership?.id || members[0]?.id || '22222222-2222-2222-2222-222222222221';
    const targetWallet = wallets.find((w) => w.wallet_type === 'bazar') || wallets[0];

    await financeService.addExpense({
      messId: activeMess.id,
      title: draft.title,
      category: draft.category,
      amountTaka: draft.amountTaka,
      date: draft.date,
      payerMemberId: payerId,
      walletId: targetWallet ? targetWallet.id : undefined,
      notes: draft.notes,
    });

    Alert.alert('সফল', 'যাচাইকৃত খরচটি সফলভাবে মেসে সংরক্ষিত হয়েছে।', [
      { text: 'ঠিক আছে', onPress: () => safeBack() },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>রিসিপ্ট OCR ও বাংলা ভয়েস এন্ট্রি</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Method 1: Camera Receipt Scan */}
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>১. বাজারের রসিদ / ভাউচার স্ক্যান করুন</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            কাগজের মেমোর ছবি তুললে স্বয়ংক্রিয়ভাবে পণ্য ও টাকার পরিমাণ শনাক্ত করা হবে।
          </Text>
          <Button
            title="ক্যামেরা দিয়ে ভাউচার স্ক্যান করুন"
            variant="outline"
            icon={<Ionicons name="camera-outline" size={18} color={colors.primary} />}
            onPress={handleScanReceipt}
            style={{ marginTop: 10 }}
          />
        </Card>

        {/* Method 2: Voice Dictation */}
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>২. মুখে বলে বাংলা ভয়েস এন্ট্রি</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            যেমন বলুন: "আজকের বাজার ১২০০ টাকা, আমি দিয়েছি"
          </Text>
          <Input
            placeholder="ভয়েস ডিকটেশন টেক্সট লিখুন বা বলুন..."
            value={voiceInput}
            onChangeText={setVoiceInput}
          />
          <Button
            title="ভয়েস থেকে খরচ রূপান্তর করুন"
            variant="secondary"
            icon={<Ionicons name="mic-outline" size={18} color="#FFFFFF" />}
            onPress={handleVoiceParse}
            style={{ marginTop: 6 }}
          />
        </Card>

        {/* Extracted Review Draft (Mandatory Verification) */}
        {draft && (
          <Card style={[styles.draftCard, { borderColor: colors.primary, borderWidth: 1.5 }]}>
            <View style={styles.draftHeader}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text style={[styles.draftTitle, { color: colors.primary }]}>যাচাইকৃত খরচের ড্রাফট (Review Draft)</Text>
            </View>

            <View style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>শিরোনাম:</Text>
              <Text style={[styles.fieldValue, { color: colors.text }]}>{draft.title}</Text>
            </View>
            <View style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>টাকার পরিমাণ:</Text>
              <Text style={[styles.fieldValue, { color: colors.primary, fontWeight: '800' }]}>
                ৳{draft.amountTaka.toLocaleString()}
              </Text>
            </View>
            <View style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>ক্যাটাগরি:</Text>
              <Text style={[styles.fieldValue, { color: colors.text }]}>{draft.category.toUpperCase()}</Text>
            </View>
            {draft.notes && (
              <View style={styles.fieldRow}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>নোট:</Text>
                <Text style={[styles.fieldValue, { color: colors.textSecondary }]}>{draft.notes}</Text>
              </View>
            )}

            <Button
              title="যাচাই করে খরচে যোগ করুন"
              variant="primary"
              size="lg"
              style={{ marginTop: 14 }}
              onPress={handleConfirmAndSave}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 16 },
  card: { padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  cardSub: { fontSize: 12, marginVertical: 6 },
  draftCard: { padding: 16, marginTop: 10 },
  draftHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 6 },
  draftTitle: { fontSize: 15, fontWeight: '700' },
  fieldRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 },
  fieldLabel: { fontSize: 13 },
  fieldValue: { fontSize: 14, fontWeight: '600' },
});
