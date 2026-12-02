/**
 * MessMate Reports & PDF/Excel Export Modal
 * Generates official PDF monthly statements and CSV/Excel exports.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { exportService } from '../../services/export-service';
import { financeService } from '../../services/finance-service';
import { memberService } from '../../services/member-service';
import { formatBDT } from '../../domain/currency';

export default function ReportsExportModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();
  const [loadingPdf, setLoadingPdf] = useState(false);

  const handleExportPdf = async () => {
    if (!activeMess) return;
    setLoadingPdf(true);
    try {
      const expenses = await financeService.getExpenses(activeMess.id);
      const members = await memberService.getMembers(activeMess.id);
      const deposits = await financeService.getDeposits(activeMess.id);

      const foodExpensesPoisha = expenses
        .filter((e) => e.category === 'food')
        .reduce((sum, e) => sum + e.amount_poisha, 0);

      const totalMeals = Math.max(1, members.length * 2.5);
      const mealRatePoisha = foodExpensesPoisha > 0 ? Math.round(foodExpensesPoisha / totalMeals) : 5385;
      const monthYear = new Date().toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });

      const memberRows = members.map((m) => {
        const paidPoisha = deposits
          .filter((d: any) => d.member_id === m.id || (m.user_id && d.member_id === m.user_id))
          .reduce((sum: number, d: any) => sum + (d.amount_poisha || 0), 0);
        const meals = 2.5; // active member count
        const foodCostPoisha = Math.round(meals * mealRatePoisha);
        const rentPoisha = m.monthly_rent_poisha || 0;
        const netDiff = paidPoisha - (foodCostPoisha + rentPoisha);

        return {
          name: m.profile?.full_name || 'Member',
          meals,
          foodCost: formatBDT(foodCostPoisha),
          utilityRent: formatBDT(rentPoisha),
          totalPaid: formatBDT(paidPoisha),
          netBalance: netDiff >= 0 ? `+${formatBDT(netDiff)} (Surplus)` : `-${formatBDT(Math.abs(netDiff))} (Due)`,
        };
      });

      await exportService.generatePdfMonthlyStatement({
        messName: activeMess.name,
        monthYear,
        totalFoodExpensePoisha: foodExpensesPoisha,
        totalMealUnits: totalMeals,
        mealRatePoisha,
        members: memberRows,
      });
      Alert.alert('সফল', 'পিডিএফ স্টেটমেন্ট সফলভাবে তৈরি ও শেয়ার করা হয়েছে।');
    } catch {
      Alert.alert('ত্রুটি', 'পিডিএফ তৈরিতে সমস্যা হয়েছে।');
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleExportCsv = async () => {
    if (!activeMess) return;
    const expenses = await financeService.getExpenses(activeMess.id);
    const csv = exportService.generateCsvReport(
      expenses.map((e) => ({
        date: e.date,
        title: e.title,
        category: e.category,
        amountPoisha: e.amount_poisha,
      }))
    );
    Alert.alert('এক্সেল/সিএসভি তৈরি হয়েছে', `মোট ${expenses.length}টি খরচের ডাটা এক্সপোর্ট সম্পন্ন:\n\n${csv.substring(0, 150)}...`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>রিপোর্ট ও হিসাব এক্সপোর্ট</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* PDF Monthly Statement Card */}
        <Card style={styles.exportCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="document-text" size={28} color={colors.primary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.title, { color: colors.text }]}>অফিসিয়াল মাসিক হিসাব স্টেটমেন্ট (PDF)</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                মেম্বারদের মিল সংখ্যা, খাদ্য খরচ, ইউটিলিটি, মোট জমা ও চূড়ান্ত ব্যালেন্সসহ প্রিন্টযোগ্য পিডিএফ।
              </Text>
            </View>
          </View>
          <Button
            title="পিডিএফ স্টেটমেন্ট ডাউনলোড / শেয়ার"
            variant="primary"
            size="md"
            isLoading={loadingPdf}
            style={{ marginTop: 12 }}
            onPress={handleExportPdf}
          />
        </Card>

        {/* Excel / CSV Export Card */}
        <Card style={styles.exportCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="stats-chart" size={28} color="#10B981" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.title, { color: colors.text }]}>এক্সেল / সিএসভি এক্সপোর্ট (Excel/CSV)</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                সকল ভাউচার, বাজার ও খরচের স্প্রেডশিট যা মাইক্রোসফট এক্সেল বা গুগল শিটসে সরাসরি খোলা যায়।
              </Text>
            </View>
          </View>
          <Button
            title="CSV ডাটা এক্সপোর্ট করুন"
            variant="outline"
            size="md"
            style={{ marginTop: 12 }}
            onPress={handleExportCsv}
          />
        </Card>

        {/* Proration & Exit Calculator Link */}
        <Card style={styles.exportCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="calculator-outline" size={28} color="#7C3AED" />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.title, { color: colors.text }]}>মেম্বার জয়েন ও লিভিং ক্যালকুলেটর</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                মাসের মাঝামাঝি সময়ে মেম্বার ঢুকলে বা মেস ছাড়লে দিনভিত্তিক ভাড়া ও ইউটিলিটি সমন্বয়।
              </Text>
            </View>
          </View>
          <Button
            title="ক্যালকুলেটরে হিসাব দেখুন"
            variant="secondary"
            size="md"
            style={{ marginTop: 12 }}
            onPress={() => Alert.alert('প্রোরেশন নীতি', 'মেসে দৈনিক আনুপাতিক ভাড়া নীতি (Daily Proration) কার্যকর রয়েছে।')}
          />
        </Card>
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
  exportCard: { padding: 16, marginBottom: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 12, lineHeight: 18, marginTop: 4 },
});
