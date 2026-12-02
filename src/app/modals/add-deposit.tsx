/**
 * MessMate Member Deposit Modal
 * Records deposits & advances directly crediting member balance and target wallet.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { showToast } from '../../stores/toast-store';
import { financeService } from '../../services/finance-service';
import { memberService } from '../../services/member-service';
import { MessMember, Wallet } from '../../domain/types';
import { safeBack } from '../../utils/navigation';

export default function AddDepositModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();

  const [members, setMembers] = useState<MessMember[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [amountTaka, setAmountTaka] = useState('');
  const [walletId, setWalletId] = useState('');
  const [isAdvance, setIsAdvance] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeMess) {
      Promise.all([
        memberService.getMembers(activeMess.id),
        financeService.getWallets(activeMess.id),
      ]).then(([mList, wList]) => {
        setMembers(mList);
        setWallets(wList);
        if (mList.length > 0) setSelectedMemberId(mList[0].id);
        const defaultW = wList.find((w) => w.wallet_type === 'bazar') || wList[0];
        if (defaultW) setWalletId(defaultW.id);
      });
    }
  }, [activeMess]);

  const handleSave = async () => {
    const amountNum = parseFloat(amountTaka);
    if (isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('ভুল তথ্য', 'সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    if (!activeMess) return;

    setLoading(true);
    await financeService.addDeposit({
      messId: activeMess.id,
      memberId: selectedMemberId,
      amountTaka: amountNum,
      walletId,
      isAdvance,
      date: new Date().toISOString().split('T')[0],
      notes,
    });

    setLoading(false);
    showToast(`ডিপোজিট ৳${amountNum} সফলভাবে জমা হয়েছে!`, 'success');
    safeBack();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>মেম্বার ডিপোজিট / অ্যাডভান্স জমা</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
        {/* Member Selector */}
        <Text style={[styles.label, { color: colors.text }]}>মেম্বার নির্বাচন করুন * (আবশ্যক)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberScroll}>
          {members.map((m) => {
            const isSelected = m.id === selectedMemberId;
            return (
              <TouchableOpacity
                key={m.id}
                onPress={() => setSelectedMemberId(m.id)}
                style={[
                  styles.memberChip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700' }}>
                  {m.profile?.full_name || 'সদস্য'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Input
          label="জমার পরিমাণ (BDT)"
          placeholder="0.00"
          keyboardType="numeric"
          value={amountTaka}
          onChangeText={setAmountTaka}
          required={true}
          helperText="মেম্বারের ব্যালেন্সে সরাসরি যোগ হবে"
        />

        {/* Quick Deposit Chips */}
        <View style={styles.quickAmountRow}>
          {[500, 1000, 2000, 3000, 5000].map((amt) => (
            <TouchableOpacity
              key={amt}
              style={[styles.quickAmountChip, { borderColor: colors.border, backgroundColor: colors.surface }]}
              onPress={() => {
                const current = parseFloat(amountTaka) || 0;
                setAmountTaka((current + amt).toString());
              }}
            >
              <Text style={[styles.quickAmountText, { color: colors.primary }]}>+৳{amt}</Text>
            </TouchableOpacity>
          ))}
          {amountTaka !== '' && (
            <TouchableOpacity
              style={[styles.quickAmountChip, { borderColor: colors.error, backgroundColor: '#FEE2E2' }]}
              onPress={() => setAmountTaka('')}
            >
              <Text style={[styles.quickAmountText, { color: colors.error }]}>রিসেট</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Target Wallet */}
        <Text style={[styles.label, { color: colors.text }]}>জমা হওয়ার ওয়ালেট * (আবশ্যক)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memberScroll}>
          {wallets.map((w) => {
            const isSelected = w.id === walletId;
            return (
              <TouchableOpacity
                key={w.id}
                onPress={() => setWalletId(w.id)}
                style={[
                  styles.walletChoice,
                  {
                    backgroundColor: isSelected ? colors.badgeBg : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                    minWidth: 120,
                    marginRight: 8,
                  },
                ]}
              >
                <Text style={{ color: isSelected ? colors.primary : colors.text, fontWeight: '700' }}>
                  {w.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Input
          label="মন্তব্য (ঐচ্ছিক)"
          placeholder="যেমন: bKash ট্রানজেকশন আইডি"
          value={notes}
          onChangeText={setNotes}
        />

        <Button
          title="ডিপোজিট নিশ্চিত করুন"
          variant="primary"
          size="lg"
          isLoading={loading}
          style={{ marginTop: 20 }}
          onPress={handleSave}
        />
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 16 },
  label: { fontSize: 13, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  memberScroll: { flexDirection: 'row', marginBottom: 12 },
  memberChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  quickAmountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14, marginTop: 4 },
  quickAmountChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  quickAmountText: { fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  walletChoice: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
});
