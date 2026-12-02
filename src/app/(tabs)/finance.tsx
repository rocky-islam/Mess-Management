/**
 * MessMate Finance Screen
 * Wallets, Expenses, Deposits, Rent & Utility Splitter, Budget Tracker, and Personal Spending Insights
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useI18nStore } from '../../stores/i18n-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Header } from '../../components/ui/Header';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { financeService } from '../../services/finance-service';
import { extendedFeaturesService } from '../../services/extended-features-service';
import { Wallet, Expense, UtilityBillSplitItem, MonthlyBudgetConfig } from '../../domain/types';
import { formatBDT } from '../../domain/currency';

export default function FinanceScreen() {
  const { colors } = useThemeStore();
  const { t } = useI18nStore();
  const { activeMess, activeMembership } = useMessStore();

  const [activeTab, setActiveTab] = useState<'ledger' | 'utility' | 'budget'>('ledger');
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [utilitySplits, setUtilitySplits] = useState<UtilityBillSplitItem[]>([]);
  const [budgetConfig, setBudgetConfig] = useState<MonthlyBudgetConfig | null>(null);
  const [personalInsights, setPersonalInsights] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const isManagerOrOwner =
    activeMembership?.role === 'manager' || activeMembership?.role === 'owner';

  const loadFinanceData = async () => {
    if (!activeMess) return;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const [fetchedWallets, fetchedExpenses, fetchedSplits, fetchedBudget, fetchedInsights] =
      await Promise.all([
        financeService.getWallets(activeMess.id),
        financeService.getExpenses(activeMess.id),
        extendedFeaturesService.getUtilitySplits(activeMess.id, currentMonth),
        extendedFeaturesService.getMonthlyBudget(activeMess.id, currentMonth),
        extendedFeaturesService.getMemberPersonalInsights(
          activeMess.id,
          activeMembership?.id || '22222222-2222-2222-2222-222222222221'
        ),
      ]);
    setWallets(fetchedWallets);
    setExpenses(fetchedExpenses);
    setUtilitySplits(fetchedSplits);
    setBudgetConfig(fetchedBudget);
    setPersonalInsights(fetchedInsights);
  };

  useEffect(() => {
    loadFinanceData();
  }, [activeMess]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFinanceData();
    setRefreshing(false);
  };

  const handleToggleUtilityPaid = async (splitId: string) => {
    if (!activeMess) return;
    const updated = await extendedFeaturesService.toggleUtilityPaid(activeMess.id, new Date().toISOString().slice(0, 7), splitId);
    setUtilitySplits([...updated]);
  };

  // Calculations for Utilities
  const totalRentCollectedPoisha = utilitySplits
    .filter((u) => u.is_paid)
    .reduce((sum, u) => sum + u.total_due_poisha, 0);

  const totalRentPendingPoisha = utilitySplits
    .filter((u) => !u.is_paid)
    .reduce((sum, u) => sum + u.total_due_poisha, 0);

  // Budget calculations
  const foodBudgetPercent = budgetConfig
    ? Math.min(100, Math.round((budgetConfig.spent_food_poisha / budgetConfig.target_food_budget_poisha) * 100))
    : 45;

  const remainingFoodBudgetPoisha = budgetConfig
    ? Math.max(0, budgetConfig.target_food_budget_poisha - budgetConfig.spent_food_poisha)
    : 1355000;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => router.push('/(tabs)/more')}
      />

      <ResponsiveContainer>
        {/* Sub-tabs Header */}
        <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabScroll}
          >
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'ledger' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('ledger')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'ledger' ? colors.primary : colors.textSecondary }]}>
                হিসাব ও ওয়ালেট
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'utility' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('utility')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'utility' ? colors.primary : colors.textSecondary }]}>
                ভাড়া ও ইউটিলিটি
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'budget' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('budget')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'budget' ? colors.primary : colors.textSecondary }]}>
                বাজেট ও অ্যানালিটিক্স
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        >
          {/* TAB 1: LEDGER (WALLETS & EXPENSES) */}
          {activeTab === 'ledger' && (
            <View>
              {/* Title & Quick Add Expense */}
              <View style={styles.topRow}>
                <View>
                  <Text style={[styles.title, { color: colors.text }]}>{t.finance.title}</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>ওয়ালেট তহবিল ও খরচের পূর্ণাঙ্গ হিসাব</Text>
                </View>
                <Button
                  title="+ খরচ যোগ"
                  size="sm"
                  variant="primary"
                  onPress={() => router.push('/modals/add-expense')}
                />
              </View>

              {/* Multi-Wallet Cards Carousel */}
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.finance.wallets}</Text>
                <TouchableOpacity onPress={loadFinanceData} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="refresh" size={13} color={colors.primary} style={{ marginRight: 4 }} />
                  <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '600' }}>হালনাগাদ</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletScroll}>
                {wallets.map((w) => (
                  <Card key={w.id} style={[styles.walletCard, { borderTopColor: colors.primary, borderTopWidth: 3 }]}>
                    <View style={styles.walletHeader}>
                      <Ionicons name="wallet-outline" size={18} color={colors.primary} />
                      <Badge label={w.wallet_type.toUpperCase()} variant="primary" />
                    </View>
                    <Text style={[styles.walletName, { color: colors.text }]} numberOfLines={1}>{w.name}</Text>
                    <Text style={[styles.walletBalance, { color: colors.primary }]}>{formatBDT(w.balance_poisha)}</Text>
                    <Text style={[styles.walletPoisha, { color: colors.textSecondary }]}>Poisha: {w.balance_poisha}</Text>
                  </Card>
                ))}
              </ScrollView>

              {/* Smart Debt Settlement Banner */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push('/modals/smart-debt')}
                style={[styles.debtBanner, { backgroundColor: '#EDE9FE', borderColor: '#8B5CF6' }]}
              >
                <View style={styles.debtIconWrapper}>
                  <Ionicons name="swap-horizontal" size={24} color="#7C3AED" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.debtTitle, { color: '#5B21B6' }]}>স্মার্ট লেনদেন সমন্বয় (Smart Debt)</Text>
                  <Text style={[styles.debtSub, { color: '#6D28D9' }]}>
                    কমপক্ষে ২টি পেমেন্টে মেসের সকল সদস্যদের দেনা-পাওনা শূন্যে আনা সম্ভব।
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#7C3AED" />
              </TouchableOpacity>

              {/* Deposit Quick Action */}
              <View style={styles.actionRow}>
                <Button
                  title="+ মেম্বার ডিপোজিট / অগ্রিম জমা"
                  size="md"
                  variant="outline"
                  icon={<Ionicons name="cash-outline" size={16} color={colors.primary} />}
                  style={{ flex: 1 }}
                  onPress={() => router.push('/modals/add-deposit')}
                />
              </View>

              {/* All Expenses List */}
              <View style={styles.expenseSectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.finance.expenses} ({expenses.length})</Text>
                <TouchableOpacity onPress={() => router.push('/modals/reports-export')}>
                  <Text style={[styles.exportText, { color: colors.primary }]}>রিপোর্ট এক্সপোর্ট ➔</Text>
                </TouchableOpacity>
              </View>

              {expenses.map((e) => (
                <Card key={e.id} style={styles.expenseCard}>
                  <View style={styles.expenseRow}>
                    <View style={[styles.catIcon, { backgroundColor: colors.badgeBg }]}>
                      <Ionicons
                        name={e.category === 'food' ? 'restaurant' : e.category === 'internet' ? 'wifi' : 'cash'}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.expTitle, { color: colors.text }]}>{e.title}</Text>
                      <Text style={[styles.expMeta, { color: colors.textSecondary }]}>
                        {e.date} • ক্যাটাগরি: {e.category}
                      </Text>
                      {e.notes && <Text style={[styles.expNotes, { color: colors.textSecondary }]}>{e.notes}</Text>}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.expAmount, { color: colors.text }]}>{formatBDT(e.amount_poisha)}</Text>
                      <Badge label={e.is_verified ? "APPROVED" : "PENDING"} variant={e.is_verified ? "success" : "warning"} />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}

          {/* TAB 2: UTILITY & RENT BILL SPLITTER */}
          {activeTab === 'utility' && (
            <View>
              <View style={styles.topRow}>
                <View>
                  <Text style={[styles.title, { color: colors.text }]}>ভাড়া ও ইউটিলিটি স্প্লিটার</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>সিট ভাড়া, ওয়াইফাই, বিদ্যুৎ, গ্যাস ও বুয়া বিলের বণ্টন</Text>
                </View>
              </View>

              {/* Collection Summary Banner */}
              <View style={styles.utilitySummaryGrid}>
                <Card style={[styles.summaryMetricCard, { borderLeftColor: '#10B981', borderLeftWidth: 4 }]}>
                  <Text style={[styles.summaryMetricLabel, { color: colors.textSecondary }]}>মোট আদায় হয়েছে</Text>
                  <Text style={[styles.summaryMetricValue, { color: '#10B981' }]}>{formatBDT(totalRentCollectedPoisha)}</Text>
                  <Text style={[styles.summaryMetricSub, { color: colors.textSecondary }]}>পরিশোধিত সদস্যদের থেকে</Text>
                </Card>
                <Card style={[styles.summaryMetricCard, { borderLeftColor: '#EF4444', borderLeftWidth: 4 }]}>
                  <Text style={[styles.summaryMetricLabel, { color: colors.textSecondary }]}>মোট বকেয়া রয়েছে</Text>
                  <Text style={[styles.summaryMetricValue, { color: '#EF4444' }]}>{formatBDT(totalRentPendingPoisha)}</Text>
                  <Text style={[styles.summaryMetricSub, { color: colors.textSecondary }]}>তাগাদা পাঠানো প্রয়োজন</Text>
                </Card>
              </View>

              {/* Utility Member List */}
              <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 14, marginBottom: 8 }]}>
                সদস্যদের ভাড়ার তালিকা ও রশিদ (নভেম্বর ২০২৬)
              </Text>

              {utilitySplits.map((item) => (
                <Card key={item.id} style={styles.utilityCard}>
                  <View style={styles.utilityCardHeader}>
                    <View>
                      <Text style={[styles.utilityMemberName, { color: colors.text }]}>{item.member_name}</Text>
                      <Text style={[styles.utilityRoomText, { color: colors.textSecondary }]}>{item.room_bed}</Text>
                    </View>
                    <Badge
                      label={item.is_paid ? 'পরিশোধিত (PAID)' : 'বকেয়া (DUE)'}
                      variant={item.is_paid ? 'success' : 'error'}
                    />
                  </View>

                  {/* Itemized List */}
                  <View style={[styles.utilityBreakdownBox, { backgroundColor: colors.surface }]}>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>সিট ভাড়া:</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(item.rent_poisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>ওয়াইফাই বিল:</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(item.wifi_poisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>বিদ্যুৎ বিল:</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(item.electricity_poisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>গ্যাস ও বুয়া বিল:</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>
                        {formatBDT(item.gas_poisha + item.maid_poisha)}
                      </Text>
                    </View>
                    <View style={[styles.breakdownRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6, marginTop: 4 }]}>
                      <Text style={[styles.breakdownTotalLabel, { color: colors.text }]}>মোট পাওনা:</Text>
                      <Text style={[styles.breakdownTotalVal, { color: colors.primary }]}>{formatBDT(item.total_due_poisha)}</Text>
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.utilityActionRow}>
                    <Button
                      title={item.is_paid ? 'বকেয়া হিসেবে চিহ্নিত করুন' : 'পরিশোধ সম্পন্ন চিহ্নিত করুন'}
                      size="sm"
                      variant={item.is_paid ? 'outline' : 'primary'}
                      icon={<Ionicons name={item.is_paid ? 'close-circle' : 'checkmark-circle'} size={15} color={item.is_paid ? colors.primary : '#FFFFFF'} />}
                      style={{ flex: 1 }}
                      onPress={() => handleToggleUtilityPaid(item.id)}
                    />
                  </View>
                </Card>
              ))}
            </View>
          )}

          {/* TAB 3: MONTHLY BUDGET & PERSONAL INSIGHTS */}
          {activeTab === 'budget' && (
            <View>
              <View style={styles.topRow}>
                <View>
                  <Text style={[styles.title, { color: colors.text }]}>বাজেট ও অ্যানালিটিক্স</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>মেসের বাজেট ট্র্যাকিং ও ব্যক্তিগত খরচের বিশ্লেষণ</Text>
                </View>
              </View>

              {/* Monthly Budget Card */}
              <Card style={{ padding: 16, marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.budgetCardTitle, { color: colors.text }]}>মাসিক খাবার বাজেট (নভেম্বর ২০২৬)</Text>
                  <Badge label={`${foodBudgetPercent}% খরচ হয়েছে`} variant={foodBudgetPercent > 80 ? 'error' : 'primary'} />
                </View>

                <View style={styles.progressBarWrapper}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${foodBudgetPercent}%`,
                        backgroundColor: foodBudgetPercent > 80 ? '#EF4444' : colors.primary,
                      },
                    ]}
                  />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                  <Text style={[styles.budgetSubText, { color: colors.textSecondary }]}>
                    খরচ হয়েছে: <Text style={{ fontWeight: '700', color: colors.text }}>{formatBDT(budgetConfig?.spent_food_poisha || 0)}</Text>
                  </Text>
                  <Text style={[styles.budgetSubText, { color: colors.textSecondary }]}>
                    বাজেট লিমিট: <Text style={{ fontWeight: '700', color: colors.text }}>{formatBDT(budgetConfig?.target_food_budget_poisha || 0)}</Text>
                  </Text>
                </View>

                <View style={[styles.forecastBox, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                  <Ionicons name="analytics" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.forecastTitle, { color: colors.primary }]}>স্মার্ট পূর্বাভাস (Burn Rate Forecast):</Text>
                    <Text style={[styles.forecastText, { color: colors.textSecondary }]}>
                      বর্তমান হারে বাজার খরচ চলতে থাকলে মাসের শেষে সম্ভাব্য মোট খরচ হবে ৳২৪,১০০ এবং আনুমানিক মিল রেট দাঁড়াবে ৳৫৪.২০।
                    </Text>
                  </View>
                </View>
              </Card>

              {/* Personal Spending Insights Card */}
              {personalInsights && (
                <Card style={{ padding: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <Ionicons name="person-circle-outline" size={24} color={colors.primary} style={{ marginRight: 8 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.personalTitle, { color: colors.text }]}>আমার ব্যক্তিগত খরচের খতিয়ান</Text>
                      <Text style={[styles.personalSub, { color: colors.textSecondary }]}>{personalInsights.memberName} • {personalInsights.monthName}</Text>
                    </View>
                  </View>

                  <View style={[styles.personalBreakdownBox, { backgroundColor: colors.surface }]}>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>খাবার মিল খরচ ({personalInsights.totalMealsConsumed} মিল):</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(personalInsights.foodCostPoisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>গেস্ট মিল খরচ ({personalInsights.guestMealsCount}টি মিল):</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(personalInsights.guestMealsCostPoisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>সিট ভাড়া ও ইউটিলিটি চার্জ:</Text>
                      <Text style={[styles.breakdownVal, { color: colors.text }]}>{formatBDT(personalInsights.seatRentPoisha + personalInsights.utilitySharePoisha)}</Text>
                    </View>
                    <View style={[styles.breakdownRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6, marginTop: 4 }]}>
                      <Text style={[styles.breakdownTotalLabel, { color: colors.text }]}>মোট কর্তনকৃত খরচ:</Text>
                      <Text style={[styles.breakdownTotalVal, { color: '#EF4444' }]}>-{formatBDT(personalInsights.totalChargedPoisha)}</Text>
                    </View>
                    <View style={styles.breakdownRow}>
                      <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>আপনার মোট জমা (ডিপোজিট):</Text>
                      <Text style={[styles.breakdownVal, { color: '#10B981', fontWeight: '700' }]}>+{formatBDT(personalInsights.totalDepositedPoisha)}</Text>
                    </View>
                    <View style={[styles.netResultBox, { backgroundColor: '#D1FAE5' }]}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#065F46' }}>নীট উদ্বৃত্ত ব্যালেন্স:</Text>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#065F46' }}>
                        +{formatBDT(personalInsights.netSurplusPoisha)}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11, color: '#065F46', textAlign: 'center', marginTop: 4 }}>
                      (হিসাব শেষে মেস এই টাকা আপনাকে ফেরত দেবে)
                    </Text>
                  </View>
                </Card>
              )}
            </View>
          )}
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabScroll: { flexDirection: 'row', paddingHorizontal: 8 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  scrollContent: { padding: 16 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  sub: { fontSize: 11, marginTop: 2 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  walletScroll: { gap: 10, paddingBottom: 10 },
  walletCard: { width: 160, padding: 12 },
  walletHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  walletName: { fontSize: 12, fontWeight: '700' },
  walletBalance: { fontSize: 18, fontWeight: '800', marginVertical: 4 },
  walletPoisha: { fontSize: 10 },
  debtBanner: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, marginVertical: 10 },
  debtIconWrapper: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#DDD6FE', alignItems: 'center', justifyContent: 'center' },
  debtTitle: { fontSize: 14, fontWeight: '700' },
  debtSub: { fontSize: 11, marginTop: 2 },
  actionRow: { marginVertical: 6 },
  expenseSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 6 },
  exportText: { fontSize: 12, fontWeight: '600' },
  expenseCard: { padding: 12, marginVertical: 4 },
  expenseRow: { flexDirection: 'row', alignItems: 'center' },
  catIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  expTitle: { fontSize: 13, fontWeight: '700' },
  expMeta: { fontSize: 11, marginTop: 2 },
  expNotes: { fontSize: 10, fontStyle: 'italic', marginTop: 2 },
  expAmount: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  // Utility Splitter Styles
  utilitySummaryGrid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  summaryMetricCard: { flex: 1, padding: 12 },
  summaryMetricLabel: { fontSize: 11, fontWeight: '600' },
  summaryMetricValue: { fontSize: 18, fontWeight: '800', marginVertical: 4 },
  summaryMetricSub: { fontSize: 10 },
  utilityCard: { padding: 14, marginVertical: 6 },
  utilityCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  utilityMemberName: { fontSize: 14, fontWeight: '700' },
  utilityRoomText: { fontSize: 11, marginTop: 2 },
  utilityBreakdownBox: { padding: 12, borderRadius: 8, marginVertical: 6 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 3 },
  breakdownLabel: { fontSize: 12 },
  breakdownVal: { fontSize: 12, fontWeight: '600' },
  breakdownTotalLabel: { fontSize: 13, fontWeight: '700' },
  breakdownTotalVal: { fontSize: 14, fontWeight: '800' },
  utilityActionRow: { marginTop: 8 },
  // Budget Styles
  budgetCardTitle: { fontSize: 14, fontWeight: '700' },
  progressBarWrapper: { height: 10, backgroundColor: '#E5E7EB', borderRadius: 5, overflow: 'hidden', marginTop: 12 },
  progressBarFill: { height: '100%', borderRadius: 5 },
  budgetSubText: { fontSize: 12 },
  forecastBox: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, borderWidth: 1, marginTop: 14 },
  forecastTitle: { fontSize: 12, fontWeight: '700' },
  forecastText: { fontSize: 11, marginTop: 2, lineHeight: 16 },
  // Personal Insights Styles
  personalTitle: { fontSize: 14, fontWeight: '700' },
  personalSub: { fontSize: 11, marginTop: 1 },
  personalBreakdownBox: { padding: 12, borderRadius: 8 },
  netResultBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 6, marginTop: 8 },
});
