/**
 * MessMate Add/Edit Expense & Bazar Modal
 * Supports itemized entries, manager editing, category selection, and Integer Poisha precision.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { showToast } from '../../stores/toast-store';
import { financeService } from '../../services/finance-service';
import { memberService } from '../../services/member-service';
import { ExpenseCategory, Expense, MessMember, Wallet } from '../../domain/types';
import { safeBack } from '../../utils/navigation';

export default function AddExpenseModal() {
  const { colors } = useThemeStore();
  const { activeMess, activeMembership } = useMessStore();
  const { expenseId } = useLocalSearchParams<{ expenseId?: string }>();

  const [existingExpense, setExistingExpense] = useState<Expense | null>(null);
  const [members, setMembers] = useState<MessMember[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [amountTaka, setAmountTaka] = useState('');
  const [payerMemberId, setPayerMemberId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isEditMode = Boolean(expenseId);

  useEffect(() => {
    if (activeMess) {
      Promise.all([
        memberService.getMembers(activeMess.id),
        financeService.getWallets(activeMess.id),
      ]).then(([mList, wList]) => {
        setMembers(mList);
        setWallets(wList);
        if (!expenseId) {
          if (activeMembership?.id) {
            setPayerMemberId(activeMembership.id);
          } else if (mList.length > 0) {
            setPayerMemberId(mList[0].id);
          }
          const defaultW = wList.find((w) => w.wallet_type === 'bazar') || wList[0];
          if (defaultW) setWalletId(defaultW.id);
        }
      });
    }
  }, [activeMess, activeMembership, expenseId]);

  useEffect(() => {
    if (expenseId && activeMess) {
      financeService.getExpenses(activeMess.id).then((expenses) => {
        const found = expenses.find((e) => e.id === expenseId);
        if (found) {
          setExistingExpense(found);
          setTitle(found.title);
          setCategory(found.category);
          setAmountTaka((found.amount_poisha / 100).toString());
          setPayerMemberId(found.payer_member_id);
          setWalletId(found.wallet_id || '');
          setNotes(found.notes || '');
        }
      });
    }
  }, [expenseId, activeMess]);

  const pickReceipt = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setReceiptImage(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    const amountNum = parseFloat(amountTaka);
    if (!title.trim() || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('ভুল তথ্য', 'অনুগ্রহ করে সঠিক শিরোনাম এবং টাকার পরিমাণ লিখুন।');
      return;
    }

    if (!activeMess) return;

    setLoading(true);

    if (isEditMode && expenseId) {
      await financeService.updateExpense({
        messId: activeMess.id,
        expenseId,
        title,
        amountTaka: amountNum,
        category,
        date: existingExpense?.date || new Date().toISOString().split('T')[0],
        notes: receiptImage ? `${notes} (ভাউচার সংযুক্ত)` : notes,
        updaterName: activeMembership?.role === 'manager' ? 'মেস ম্যানেজার' : 'সদস্য',
      });
    } else {
      await financeService.addExpense({
        messId: activeMess.id,
        title,
        category,
        amountTaka: amountNum,
        date: new Date().toISOString().split('T')[0],
        payerMemberId,
        walletId,
        notes: receiptImage ? `${notes} (ভাউচার সংযুক্ত)` : notes,
      });
    }

    setLoading(false);
    safeBack('/(tabs)/grocery');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons
            name={isEditMode ? 'create-outline' : 'cart-outline'}
            size={22}
            color={colors.primary}
            style={{ marginRight: 8 }}
          />
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {isEditMode ? 'বাজার / খরচ এডিট করুন' : 'নতুন খরচ / বাজার যোগ করুন'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => safeBack('/(tabs)/grocery')} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
          <Input
            label="খরচের শিরোনাম"
            placeholder="যেমন: মুরগি ও সবজি বাজার / ওয়াইফাই বিল"
            value={title}
            onChangeText={setTitle}
            required={true}
          />

          <Input
            label="টাকার পরিমাণ (BDT)"
            placeholder="0.00"
            keyboardType="numeric"
            value={amountTaka}
            onChangeText={setAmountTaka}
            required={true}
            helperText="সঠিক পূর্ণাঙ্গ টাকা লিখুন (পূর্ণাঙ্গ পয়সা নির্ভুল হিসাব)"
          />

          {/* Quick Amount Suggestion Chips */}
          <View style={styles.quickAmountRow}>
            {[100, 250, 500, 1000, 2000].map((amt) => (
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

          {/* Payer Member Picker */}
          {members.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <Text style={[styles.label, { color: colors.text }]}>কে বাজার করেছে / পরিশোধ করেছে *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
                {members.map((m) => {
                  const isSelected = m.id === payerMemberId;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => setPayerMemberId(m.id)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: isSelected ? colors.primary : colors.surface,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                        {m.profile?.full_name || 'সদস্য'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Wallet / Fund Picker */}
          {wallets.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <Text style={[styles.label, { color: colors.text }]}>কোন ফান্ড থেকে পরিশোধ হয়েছে *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
                {wallets.map((w) => {
                  const isSelected = w.id === walletId;
                  return (
                    <TouchableOpacity
                      key={w.id}
                      onPress={() => setWalletId(w.id)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: isSelected ? colors.badgeBg : colors.surface,
                          borderColor: isSelected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: isSelected ? colors.primary : colors.text, fontWeight: '700', fontSize: 12 }}>
                        {w.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Category Picker */}
          <Text style={[styles.label, { color: colors.text }]}>খরচের ক্যাটাগরি * (আবশ্যক)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
            {([
              { id: 'food', name: 'বাজার ও খাবার (Food)' },
              { id: 'internet', name: 'ওয়াইফাই (Internet)' },
              { id: 'electricity', name: 'বিদ্যুৎ বিল (Electricity)' },
              { id: 'gas', name: 'গ্যাস বিল (Gas)' },
              { id: 'cleaning', name: 'খালা ও পরিচ্ছন্নতা' },
              { id: 'water', name: 'পানি বিল' },
              { id: 'rent', name: 'বাড়ি ভাড়া (Rent)' },
              { id: 'other', name: 'অন্যান্য (Other)' },
            ] as { id: ExpenseCategory; name: string }[]).map((c) => {
              const isSelected = c.id === category;
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setCategory(c.id)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surface,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Receipt Attachment */}
          <Card style={styles.receiptCard}>
            <View style={styles.receiptRow}>
              <Ionicons name="receipt-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.receiptTitle, { color: colors.text }]}>
                  {receiptImage ? 'ভাউচার সংযুক্ত হয়েছে' : 'রিসিপ্ট / ভাউচার ছবি যুক্ত করুন'}
                </Text>
                <Text style={[styles.receiptSub, { color: colors.textSecondary }]}>
                  {receiptImage ? 'ছবি আপলোড প্রস্তুত' : 'ক্যামেরা বা গ্যালারি থেকে যুক্ত করুন'}
                </Text>
              </View>
              <Button
                title={receiptImage ? 'পরিবর্তন' : 'যুক্ত করুন'}
                size="sm"
                variant="outline"
                onPress={pickReceipt}
              />
            </View>
          </Card>

          <Input
            label="মন্তব্য বা দোকান পরিচিতি (ঐচ্ছিক)"
            placeholder="যেমন: কারওয়ান বাজার, দোকান নং ৩"
            value={notes}
            onChangeText={setNotes}
          />

          <Button
            title={isEditMode ? 'খরচ আপডেট করুন (Update Expense)' : 'খরচ সংরক্ষণ করুন'}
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
  catScroll: { flexDirection: 'row', marginBottom: 12 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, marginRight: 8 },
  quickAmountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14, marginTop: 4 },
  quickAmountChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  quickAmountText: { fontSize: 12, fontWeight: '700' },
  receiptCard: { padding: 12, marginVertical: 10 },
  receiptRow: { flexDirection: 'row', alignItems: 'center' },
  receiptTitle: { fontSize: 13, fontWeight: '700' },
  receiptSub: { fontSize: 11, marginTop: 2 },
});
