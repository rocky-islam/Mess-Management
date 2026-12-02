/**
 * MessMate Smart Debt Settlement Visualizer
 * Calculates minimal peer-to-peer cash transfers to balance all member accounts.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { financeService } from '../../services/finance-service';
import { SmartDebtTransfer } from '../../domain/types';
import { formatBDT } from '../../domain/currency';

export default function SmartDebtModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();
  const [transfers, setTransfers] = useState<SmartDebtTransfer[]>([]);

  useEffect(() => {
    if (activeMess) {
      financeService.getSmartDebtTransfers(activeMess.id).then(setTransfers);
    }
  }, [activeMess]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>স্মার্ট লেনদেন সমন্বয় (Smart Debt)</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.infoCard, { backgroundColor: '#EDE9FE', borderColor: '#C4B5FD', borderWidth: 1 }]}>
          <Ionicons name="git-merge-outline" size={24} color="#7C3AED" style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoTitle, { color: '#5B21B6' }]}>মিনিমাল ক্যাশ ফ্লো অ্যালগরিদম</Text>
            <Text style={[styles.infoText, { color: '#6D28D9' }]}>
              প্রতিটি সদস্যের আলাদা হিসাব না করে সরাসরি বড় দেনাদারদের সাথে পাওনাদারদের লেনদেন মিলিয়ে ন্যূনতম পরিশোধ সংখ্যা নির্ধারণ করা হয়েছে।
            </Text>
          </View>
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>প্রস্তাবিত সরাসরি পরিশোধসমূহ</Text>

        {transfers.length === 0 ? (
          <Card style={{ alignItems: 'center', padding: 24 }}>
            <Ionicons name="checkmark-done-circle" size={48} color="#10B981" />
            <Text style={[styles.allSettledTitle, { color: colors.text }]}>সব হিসাব সম্পূর্ণ পরিশোধিত!</Text>
            <Text style={[styles.allSettledSub, { color: colors.textSecondary }]}>
              বর্তমানে কোনো সদস্যের কাছে মেসের বকেয়া বা পাওনা বাকি নেই।
            </Text>
          </Card>
        ) : (
          transfers.map((t, idx) => (
            <Card key={idx} style={styles.transferCard}>
              <View style={styles.transferRow}>
                <View style={styles.userBox}>
                  <Text style={[styles.roleLabel, { color: '#EF4444' }]}>পরিশোধ করবেন</Text>
                  <Text style={[styles.userName, { color: colors.text }]}>{t.from_member_name}</Text>
                </View>

                <View style={styles.arrowBox}>
                  <Text style={[styles.transferAmount, { color: colors.primary }]}>
                    {formatBDT(t.amount_poisha)}
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color={colors.primary} />
                </View>

                <View style={[styles.userBox, { alignItems: 'flex-end' }]}>
                  <Text style={[styles.roleLabel, { color: '#10B981' }]}>গ্রহণ করবেন</Text>
                  <Text style={[styles.userName, { color: colors.text }]}>{t.to_member_name}</Text>
                </View>
              </View>
            </Card>
          ))
        )}

        <Button
          title="ফাইনাল স্টেটমেন্ট ডাউনলোড করুন"
          variant="outline"
          size="lg"
          style={{ marginTop: 20 }}
          onPress={() => router.push('/modals/reports-export')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 16 },
  infoCard: { flexDirection: 'row', padding: 14, marginBottom: 16 },
  infoTitle: { fontSize: 14, fontWeight: '700' },
  infoText: { fontSize: 12, lineHeight: 18, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  transferCard: { padding: 16, marginVertical: 6 },
  transferRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  userBox: { flex: 1 },
  roleLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  userName: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  arrowBox: { alignItems: 'center', paddingHorizontal: 8 },
  transferAmount: { fontSize: 16, fontWeight: '800', marginBottom: 2 },
  allSettledTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  allSettledSub: { fontSize: 13, textAlign: 'center', marginTop: 4 },
});
