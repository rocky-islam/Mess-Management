/**
 * MessMate Member Full Profile View Modal
 * Displays comprehensive member details: personal info, living allocation,
 * rich itemized Daily, Weekly, Monthly, and Yearly meal records & journals, ledger balance, and quick actions.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  Modal,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { memberService } from '../../services/member-service';
import { mealService } from '../../services/meal-service';
import { exportService } from '../../services/export-service';
import { MemberFullProfileData, DetailedMealLogEntry } from '../../domain/types';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { formatBDT } from '../../domain/currency';
import { showToast } from '../../stores/toast-store';

export default function MemberProfileModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();
  const { memberId } = useLocalSearchParams<{ memberId: string }>();

  const [profileData, setProfileData] = useState<MemberFullProfileData | null>(null);
  const [dailyLogs, setDailyLogs] = useState<DetailedMealLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeMealTab, setActiveMealTab] = useState<'today' | 'logs' | 'weekly' | 'monthly' | 'yearly'>('today');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Edit Profile States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editEmergencyContact, setEditEmergencyContact] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editBed, setEditBed] = useState('');
  const [editRentTaka, setEditRentTaka] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const messId = activeMess?.id || '11111111-1111-1111-1111-111111111111';

  useEffect(() => {
    loadProfile();
  }, [memberId, messId]);

  const loadProfile = async () => {
    setLoading(true);
    let targetMemberId = memberId;

    if (!targetMemberId) {
      const members = await memberService.getMembers(messId);
      if (members.length > 0) {
        targetMemberId = members[0].id;
      }
    }

    if (targetMemberId) {
      const [data, logs] = await Promise.all([
        memberService.getMemberFullProfile(messId, targetMemberId),
        mealService.getDetailedMealLogs(messId, { memberId: targetMemberId, daysBack: 14 }),
      ]);
      setProfileData(data);
      setDailyLogs(logs);
    }

    setLoading(false);
  };

  const handleCall = () => {
    if (!profileData?.contact.phone) return;
    Linking.openURL(`tel:${profileData.contact.phone}`).catch(() => {
      showToast('কল ডায়াল করতে সমস্যা হয়েছে।', 'error');
    });
  };

  const handleEmail = () => {
    if (!profileData?.contact.email) return;
    Linking.openURL(`mailto:${profileData.contact.email}`).catch(() => {
      showToast('ইমেইল অ্যাপ খুলতে সমস্যা হয়েছে।', 'error');
    });
  };

  const handleShare = async () => {
    if (!profileData) return;
    try {
      await Share.share({
        title: `MessMate Profile - ${profileData.member.profile?.full_name}`,
        message: `MessMate মেম্বার প্রোফাইল:\nনাম: ${profileData.member.profile?.full_name}\nরোল: ${profileData.member.role.toUpperCase()}\nরুম: ${profileData.living.roomNumber} (${profileData.living.bedNumber})\nযোগাযোগ: ${profileData.contact.phone}\nচলতি মাসের মোট মিল: ${profileData.meals.monthlyMeals} Units\nআর্থিক ব্যালেন্স: ${formatBDT(profileData.finance.netBalancePoisha)}`,
      });
    } catch {}
  };

  const handleOpenEdit = () => {
    if (!profileData) return;
    setEditFullName(profileData.member.profile?.full_name || '');
    setEditPhone(profileData.contact.phone || '');
    setEditBloodGroup(profileData.contact.bloodGroup || '');
    setEditEmergencyContact(profileData.contact.emergencyContact || '');
    setEditRoom(profileData.living.roomNumber || '');
    setEditBed(profileData.living.bedNumber || '');
    setEditRentTaka(
      profileData.living.monthlyRentPoisha ? String(Math.round(profileData.living.monthlyRentPoisha / 100)) : '5500'
    );
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    if (!profileData || !editFullName.trim()) {
      showToast('পূর্ণ নাম আবশ্যক!', 'warning');
      return;
    }
    setIsSavingProfile(true);
    try {
      await memberService.updateMemberProfile({
        messId,
        memberId: profileData.member.id,
        userId: profileData.member.user_id,
        fullName: editFullName.trim(),
        phoneNumber: editPhone.trim(),
        bloodGroup: editBloodGroup.trim(),
        emergencyContact: editEmergencyContact.trim(),
        roomNumber: editRoom.trim(),
        bedNumber: editBed.trim(),
        monthlyRentTaka: parseFloat(editRentTaka) || 5500,
      });
      setIsEditModalOpen(false);
      await loadProfile();
    } catch {
      showToast('প্রোফাইল আপডেট করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const getSlipText = () => {
    if (!profileData) return '';
    const { member, contact, living, meals, finance } = profileData;
    const fullName = member.profile?.full_name || 'সদস্য';
    const totalUtility = living.monthlyRentPoisha + 105000;
    const totalCharges = meals.monthlyFoodCostPoisha + totalUtility;
    const netBal = finance.netBalancePoisha;

    return `🧾 মেস মাসিক হিসাব স্লিপ - নভেম্বর ২০২৬
মেস: ${activeMess?.name || 'ধানমন্ডি ব্যাচেলর হ্যাভেন'}
সদস্য: ${fullName} (${member.role.toUpperCase()})
রুম ও সিট: ${living.roomNumber} (${living.bedNumber})
মোবাইল: ${contact.phone}
------------------------------------
১. খাবার খরচ খতিয়ান:
• মোট মিল: ${meals.monthlyMeals} Units
• বর্তমান মিল রেট: ৳৫৩.৮৫
• খাদ্য খরচ: ${formatBDT(meals.monthlyFoodCostPoisha)}

২. মেস ও ইউটিলিটি শেয়ার:
• সিট ভাড়া: ${formatBDT(living.monthlyRentPoisha)}
• ওয়াইফাই বিল: ৳১০০.০০
• বিদ্যুৎ বিল: ৳৩৫০.০০
• গ্যাস সিলিন্ডার: ৳১৫০.০০
• খালা/বাবুর্চি বিল: ৳৪০০.০০
• ডাস্টবিন ও সার্ভিস: ৳৫০.০০
• ভাড়া ও ইউটিলিটি মোট: ${formatBDT(totalUtility)}
------------------------------------
📊 সর্বমোট মাসিক খরচ: ${formatBDT(totalCharges)}
💰 চলতি মাসে মোট জমা: ${formatBDT(finance.totalDepositsPoisha)}
------------------------------------
⚖️ চূড়ান্ত নিট ব্যালেন্স: ${netBal >= 0 ? '+' : '-'}${formatBDT(Math.abs(netBal))} (${netBal >= 0 ? 'উদ্বৃত্ত / ফেরত পাবেন' : 'বকেয়া / পরিশোধযোগ্য'})
------------------------------------
MessMate - স্বচ্ছ ও ডিজিটাল মেস ব্যবস্থাপনা
অ্যাপ লিংক: https://mdrockyislam.vercel.app`;
  };

  const handleCopySlip = async () => {
    try {
      await Clipboard.setStringAsync(getSlipText());
      showToast('মেম্বারের মাসিক হিসাব স্লিপ ক্লিপবোর্ডে কপি হয়েছে!', 'success');
    } catch {
      showToast('কপি করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleShareWhatsAppSlip = async () => {
    try {
      await Share.share({
        title: `Mess Slip - ${profileData?.member.profile?.full_name || 'মেম্বার'}`,
        message: getSlipText(),
      });
    } catch {}
  };

  const handleDownloadSlipPdf = async () => {
    if (!profileData) return;
    setIsGeneratingPdf(true);
    try {
      const { member, contact, living, meals, finance } = profileData;
      const fullName = member.profile?.full_name || 'সদস্য';
      const totalUtility = living.monthlyRentPoisha + 105000;
      const totalCharges = meals.monthlyFoodCostPoisha + totalUtility;

      await exportService.generateMemberMonthlySlipPdf({
        messName: activeMess?.name || 'ধানমন্ডি ব্যাচেলর হ্যাভেন',
        monthYear: 'নভেম্বর ২০২৬',
        memberName: fullName,
        memberRole: member.role,
        roomBed: `${living.roomNumber} (${living.bedNumber})`,
        phone: contact.phone,
        mealUnits: meals.monthlyMeals,
        mealRatePoisha: 5385,
        foodCostPoisha: meals.monthlyFoodCostPoisha,
        rentPoisha: living.monthlyRentPoisha,
        wifiPoisha: 10000,
        electricityPoisha: 35000,
        gasPoisha: 15000,
        buaPoisha: 40000,
        otherPoisha: 5000,
        totalUtilityPoisha: totalUtility,
        totalChargePoisha: totalCharges,
        totalPaidPoisha: finance.totalDepositsPoisha,
        netBalancePoisha: finance.netBalancePoisha,
        isSurplus: finance.isSurplus,
      });
      showToast('পিডিএফ মেস স্লিপ তৈরি ও শেয়ার করা হয়েছে!', 'success');
    } catch {
      showToast('পিডিএফ তৈরিতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingBox}>
          <Image
            source={require('../../../assets/logo.png')}
            style={{ width: 80, height: 80, marginBottom: 16 }}
            resizeMode="contain"
          />
          <ActivityIndicator size="large" color={colors.primary} style={{ marginBottom: 12 }} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>মেম্বার প্রোফাইল লোড হচ্ছে...</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>অনুগ্রহ করে অপেক্ষা করুন</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!profileData) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেম্বার প্রোফাইল</Text>
          <TouchableOpacity onPress={() => safeBack('/(tabs)/meals')} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingBox}>
          <Text style={{ color: colors.textSecondary }}>সদস্যের তথ্য পাওয়া যায়নি।</Text>
        </View>
      </SafeAreaView>
    );
  }

  const { member, contact, living, meals, finance, duties } = profileData;
  const fullName = member.profile?.full_name || 'সদস্য';
  const roleNameBn =
    member.role === 'owner'
      ? 'মেস প্রতিষ্ঠাতা ও ওনার'
      : member.role === 'manager'
      ? 'মেস ম্যানেজার'
      : member.role === 'accountant'
      ? 'হিসাবরক্ষক'
      : 'বসবাসকারী সদস্য';

  // Last 7 days slice for rich weekly breakdown
  const weeklyLogs = dailyLogs.slice(0, 7);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="person-circle-outline" size={22} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেম্বার প্রোফাইল বিবরণী</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity onPress={handleOpenEdit} style={styles.iconActionBtn}>
            <Ionicons name="create-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.iconActionBtn}>
            <Ionicons name="share-social-outline" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => safeBack('/(tabs)/meals')} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
          {/* 1. Hero Identity Card */}
          <Card style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.heroRow}>
              <View style={[styles.avatarBig, { backgroundColor: colors.badgeBg }]}>
                <Text style={[styles.avatarBigText, { color: colors.primary }]}>
                  {fullName.charAt(0) || 'M'}
                </Text>
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[styles.heroName, { color: colors.text }]}>{fullName}</Text>
                <Text style={[styles.heroRole, { color: colors.primary }]}>{roleNameBn}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                  <Badge
                    label={member.role.toUpperCase()}
                    variant={member.role === 'manager' || member.role === 'owner' ? 'primary' : 'neutral'}
                  />
                  <Badge label="ACTIVE MEMBER" variant="success" />
                </View>
              </View>
            </View>

            {/* Quick Contact Buttons */}
            <View style={styles.quickContactRow}>
              <TouchableOpacity
                onPress={handleCall}
                style={[styles.quickContactBtn, { backgroundColor: colors.badgeBg }]}
              >
                <Ionicons name="call" size={15} color={colors.primary} />
                <Text style={[styles.quickContactText, { color: colors.primary }]}>সরাসরি কল</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleEmail}
                style={[styles.quickContactBtn, { backgroundColor: colors.badgeBg }]}
              >
                <Ionicons name="mail" size={15} color={colors.primary} />
                <Text style={[styles.quickContactText, { color: colors.primary }]}>ইমেইল পাঠান</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/community')}
                style={[styles.quickContactBtn, { backgroundColor: colors.border }]}
              >
                <Ionicons name="chatbubbles" size={15} color={colors.text} />
                <Text style={[styles.quickContactText, { color: colors.text }]}>মেস চ্যাট</Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* 2. Personal & Accommodation Info */}
          <View style={styles.sectionHeadingRow}>
            <Ionicons name="home-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.text }]}>ব্যক্তিগত ও মেস আবাসন তথ্য</Text>
          </View>

          <Card style={styles.infoCard}>
            <View style={styles.infoGridRow}>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>মোবাইল নম্বর</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{contact.phone}</Text>
              </View>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>ইমেইল অ্যাড্রেস</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{contact.email}</Text>
              </View>
            </View>

            <View style={[styles.infoGridRow, { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 10, paddingTop: 10 }]}>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>রক্তের গ্রুপ</Text>
                <Text style={[styles.infoValue, { color: '#DC2626', fontWeight: '800' }]}>{contact.bloodGroup || 'অজানা'}</Text>
              </View>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>জরুরি যোগাযোগ</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{contact.emergencyContact}</Text>
              </View>
            </View>

            <View style={[styles.infoGridRow, { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 10, paddingTop: 10 }]}>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>রুম ও সিট</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{living.roomNumber} ({living.bedNumber})</Text>
              </View>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>মাসিক সিট ভাড়া</Text>
                <Text style={[styles.infoValue, { color: colors.primary, fontWeight: '800' }]}>
                  {formatBDT(living.monthlyRentPoisha)}
                </Text>
              </View>
            </View>

            <View style={[styles.infoGridRow, { borderTopColor: colors.border, borderTopWidth: 1, marginTop: 10, paddingTop: 10 }]}>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>মেসে যোগদানের তারিখ</Text>
                <Text style={[styles.infoValue, { color: colors.text }]}>{living.joinedDateFormatted}</Text>
              </View>
              <View style={styles.infoGridItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>পরবর্তী বাজারের পালা</Text>
                <Text style={[styles.infoValue, { color: '#0284C7', fontWeight: '700' }]}>
                  {duties.nextBazarDate ? `${duties.nextBazarDayBn} (${duties.nextBazarDate})` : 'নির্ধারিত হয়নি'}
                </Text>
              </View>
            </View>
          </Card>

          {/* 3. Comprehensive Meal Consumption Stats & Journal */}
          <View style={styles.sectionHeadingRow}>
            <Ionicons name="restaurant-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.text }]}>খাবার ও মিলের পুঙ্খানুপুঙ্খ খতিয়ান</Text>
          </View>

          <Card style={styles.mealAnalyticsCard}>
            {/* Meal Timeframe Switcher Tabs */}
            <View style={[styles.mealTabsRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <TouchableOpacity
                onPress={() => setActiveMealTab('today')}
                style={[styles.mealTab, activeMealTab === 'today' && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.mealTabText, { color: activeMealTab === 'today' ? '#FFFFFF' : colors.textSecondary }]}>
                  আজ
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveMealTab('logs')}
                style={[styles.mealTab, activeMealTab === 'logs' && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.mealTabText, { color: activeMealTab === 'logs' ? '#FFFFFF' : colors.textSecondary }]}>
                  দৈনিক লগ ({dailyLogs.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveMealTab('weekly')}
                style={[styles.mealTab, activeMealTab === 'weekly' && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.mealTabText, { color: activeMealTab === 'weekly' ? '#FFFFFF' : colors.textSecondary }]}>
                  সাপ্তাহিক
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveMealTab('monthly')}
                style={[styles.mealTab, activeMealTab === 'monthly' && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.mealTabText, { color: activeMealTab === 'monthly' ? '#FFFFFF' : colors.textSecondary }]}>
                  মাসিক
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveMealTab('yearly')}
                style={[styles.mealTab, activeMealTab === 'yearly' && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.mealTabText, { color: activeMealTab === 'yearly' ? '#FFFFFF' : colors.textSecondary }]}>
                  বার্ষিক
                </Text>
              </TouchableOpacity>
            </View>

            {/* Tab 1: Today */}
            {activeMealTab === 'today' && (
              <View style={styles.tabBody}>
                <View style={styles.todayPillGrid}>
                  <View style={[styles.todayPill, { backgroundColor: meals.todayStatus.breakfast ? '#DCFCE7' : '#F3F4F6' }]}>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>সকালের নাস্তা</Text>
                    <Text style={[styles.todayPillStatus, { color: meals.todayStatus.breakfast ? '#15803D' : '#9CA3AF' }]}>
                      {meals.todayStatus.breakfast ? 'ON (০.৫)' : 'OFF (০.০)'}
                    </Text>
                  </View>
                  <View style={[styles.todayPill, { backgroundColor: meals.todayStatus.lunch ? '#DCFCE7' : '#F3F4F6' }]}>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>দুপুরের খাবার</Text>
                    <Text style={[styles.todayPillStatus, { color: meals.todayStatus.lunch ? '#15803D' : '#9CA3AF' }]}>
                      {meals.todayStatus.lunch ? 'ON (১.০)' : 'OFF (০.০)'}
                    </Text>
                  </View>
                  <View style={[styles.todayPill, { backgroundColor: meals.todayStatus.dinner ? '#DCFCE7' : '#F3F4F6' }]}>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>রাতের খাবার</Text>
                    <Text style={[styles.todayPillStatus, { color: meals.todayStatus.dinner ? '#15803D' : '#9CA3AF' }]}>
                      {meals.todayStatus.dinner ? 'ON (১.০)' : 'OFF (০.০)'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.tallyFooter, { borderTopColor: colors.border, borderTopWidth: 1 }]}>
                  <Text style={[styles.tallyFooterLabel, { color: colors.textSecondary }]}>আজকের মোট মিল:</Text>
                  <Text style={[styles.tallyFooterVal, { color: colors.primary }]}>{meals.todayStatus.totalUnits} Units</Text>
                </View>
              </View>
            )}

            {/* Tab 2: Itemized Daily Meal Logs */}
            {activeMealTab === 'logs' && (
              <View style={styles.tabBody}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>
                  গত ১৪ দিনের প্রতিদিনের সকাল, দুপুর ও রাতের মিল গ্রহণের খতিয়ান:
                </Text>
                {dailyLogs.length === 0 ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 12, paddingVertical: 10, textAlign: 'center' }}>
                    কোনো মিল লগ পাওয়া যায়নি।
                  </Text>
                ) : (
                  dailyLogs.map((log) => (
                    <View
                      key={log.id}
                      style={[
                        styles.logCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.logHeaderRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Ionicons name="calendar-outline" size={14} color={colors.primary} style={{ marginRight: 5 }} />
                          <Text style={[styles.logDateText, { color: colors.text }]}>{log.dateFormattedBn}</Text>
                        </View>
                        <Badge
                          label={`${log.totalUnits} মিল`}
                          variant={log.totalUnits > 0 ? 'success' : 'neutral'}
                        />
                      </View>

                      {/* Meal Period Badges (সকাল, দুপুর, রাত, গেস্ট) */}
                      <View style={styles.logPillRow}>
                        <View style={[styles.timeChip, log.breakfast ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.breakfast ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            সকাল: {log.breakfast ? 'ON (০.৫)' : 'OFF'}
                          </Text>
                        </View>
                        <View style={[styles.timeChip, log.lunch ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.lunch ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            দুপুর: {log.lunch ? 'ON (১.০)' : 'OFF'}
                          </Text>
                        </View>
                        <View style={[styles.timeChip, log.dinner ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.dinner ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            রাত: {log.dinner ? 'ON (১.০)' : 'OFF'}
                          </Text>
                        </View>
                        {log.guestMealCount > 0 && (
                          <View style={[styles.timeChip, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                            <Text style={[styles.timeChipLabel, { color: '#B45309', fontWeight: '700' }]}>
                              গেস্ট: +{log.guestMealUnits}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.logFooterRow}>
                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                          আনুমানিক খাবার খরচ:
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                          {formatBDT(log.estimatedCostPoisha)}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* Tab 3: Rich Weekly Breakdown & Daily Timeline */}
            {activeMealTab === 'weekly' && (
              <View style={styles.tabBody}>
                {/* 4 Weekly KPIs */}
                <View style={styles.kpiGrid4}>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>৭ দিনের মোট মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: colors.primary }]}>{meals.weeklyMeals} Units</Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>সাপ্তাহিক খাদ্য খরচ</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#059669' }]}>
                      {formatBDT(Math.round(meals.weeklyMeals * 5385))}
                    </Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>দৈনিক গড় মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#0284C7' }]}>
                      {(meals.weeklyMeals / 7).toFixed(1)} / দিন
                    </Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>খাবার বেলা হিসাব</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#D97706' }]}>
                      {weeklyLogs.filter((l) => l.lunch).length}L • {weeklyLogs.filter((l) => l.dinner).length}D
                    </Text>
                  </View>
                </View>

                {/* Day-by-Day 7-Day Matrix */}
                <Text style={[styles.subSectionTitle, { color: colors.text }]}>
                  বিগত ৭ দিনের বিস্তারিত দিনভিত্তিক হিসাব:
                </Text>
                {weeklyLogs.length === 0 ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 12, paddingVertical: 8, textAlign: 'center' }}>
                    সাপ্তাহিক লগ লোড হচ্ছে...
                  </Text>
                ) : (
                  weeklyLogs.map((log) => (
                    <View
                      key={log.id}
                      style={[styles.weekDayCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <View style={styles.weekDayTopRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Ionicons name="calendar-outline" size={13} color={colors.primary} style={{ marginRight: 5 }} />
                          <Text style={[styles.weekDayDate, { color: colors.text }]}>{log.dateFormattedBn}</Text>
                        </View>
                        <Badge
                          label={`${log.totalUnits} মিল`}
                          variant={log.totalUnits > 0 ? 'success' : 'neutral'}
                        />
                      </View>

                      <View style={styles.weekDayPillsRow}>
                        <View style={[styles.timeChip, log.breakfast ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.breakfast ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            সকাল: {log.breakfast ? 'ON (০.৫)' : 'OFF'}
                          </Text>
                        </View>
                        <View style={[styles.timeChip, log.lunch ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.lunch ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            দুপুর: {log.lunch ? 'ON (১.০)' : 'OFF'}
                          </Text>
                        </View>
                        <View style={[styles.timeChip, log.dinner ? styles.timeChipOn : styles.timeChipOff]}>
                          <Text style={[styles.timeChipLabel, log.dinner ? styles.timeChipTextOn : styles.timeChipTextOff]}>
                            রাত: {log.dinner ? 'ON (১.০)' : 'OFF'}
                          </Text>
                        </View>
                        {log.guestMealCount > 0 && (
                          <View style={[styles.timeChip, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                            <Text style={[styles.timeChipLabel, { color: '#B45309', fontWeight: '700' }]}>
                              গেস্ট: +{log.guestMealUnits}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.weekDayFooter}>
                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                          খরচ: {formatBDT(log.estimatedCostPoisha)}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '700' }}>
                          {log.totalUnits >= 2.5 ? '✓ পূর্ণ মিল' : log.totalUnits > 0 ? 'আংশিক মিল' : '— মিল বন্ধ'}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* Tab 4: Rich Monthly Breakdown & Meal Period Distribution */}
            {activeMealTab === 'monthly' && (
              <View style={styles.tabBody}>
                {/* Monthly Top 4 KPIs */}
                <View style={styles.kpiGrid4}>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>চলতি মাসের মোট মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: colors.primary }]}>{meals.monthlyMeals} Units</Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>খাবার বাবদ খরচ</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#059669' }]}>
                      {formatBDT(meals.monthlyFoodCostPoisha)}
                    </Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>বর্তমান মিল রেট</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#D97706' }]}>৳৫৩.৮৫</Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>দৈনিক গড় মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#7C3AED' }]}>
                      {(meals.monthlyMeals / 21).toFixed(1)} / দিন
                    </Text>
                  </View>
                </View>

                {/* Meal Period Distribution Cards */}
                <Text style={[styles.subSectionTitle, { color: colors.text }]}>
                  খাবার বেলা অনুযায়ী মাসিক বণ্টন:
                </Text>
                <View style={styles.periodGrid}>
                  <View style={[styles.periodBox, { backgroundColor: colors.surface, borderColor: '#FDE68A' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="sunny" size={14} color="#D97706" style={{ marginRight: 4 }} />
                      <Text style={[styles.periodTitle, { color: '#92400E' }]}>সকালের নাস্তা</Text>
                    </View>
                    <Text style={[styles.periodCount, { color: colors.text }]}>
                      {meals.monthlyBreakfastCount} দিন
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                      {(meals.monthlyBreakfastCount * 0.5).toFixed(1)} Units ({formatBDT(Math.round(meals.monthlyBreakfastCount * 0.5 * 5385))})
                    </Text>
                  </View>

                  <View style={[styles.periodBox, { backgroundColor: colors.surface, borderColor: '#A7F3D0' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="restaurant" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                      <Text style={[styles.periodTitle, { color: '#065F46' }]}>দুপুরের খাবার</Text>
                    </View>
                    <Text style={[styles.periodCount, { color: colors.text }]}>
                      {meals.monthlyLunchCount} দিন
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                      {meals.monthlyLunchCount.toFixed(1)} Units ({formatBDT(Math.round(meals.monthlyLunchCount * 1.0 * 5385))})
                    </Text>
                  </View>

                  <View style={[styles.periodBox, { backgroundColor: colors.surface, borderColor: '#DDD6FE' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="moon" size={14} color="#7C3AED" style={{ marginRight: 4 }} />
                      <Text style={[styles.periodTitle, { color: '#5B21B6' }]}>রাতের খাবার</Text>
                    </View>
                    <Text style={[styles.periodCount, { color: colors.text }]}>
                      {meals.monthlyDinnerCount} দিন
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                      {meals.monthlyDinnerCount.toFixed(1)} Units ({formatBDT(Math.round(meals.monthlyDinnerCount * 1.0 * 5385))})
                    </Text>
                  </View>

                  <View style={[styles.periodBox, { backgroundColor: colors.surface, borderColor: '#FED7AA' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="people" size={14} color="#C2410C" style={{ marginRight: 4 }} />
                      <Text style={[styles.periodTitle, { color: '#9A3412' }]}>গেস্ট মিল</Text>
                    </View>
                    <Text style={[styles.periodCount, { color: colors.text }]}>
                      {meals.monthlyGuestMealsCount} টি
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                      {meals.monthlyGuestMealsCount.toFixed(1)} Units ({formatBDT(Math.round(meals.monthlyGuestMealsCount * 1.0 * 5385))})
                    </Text>
                  </View>
                </View>

                {/* Week-by-Week Progress across the month */}
                <Text style={[styles.subSectionTitle, { color: colors.text }]}>
                  সপ্তাহভিত্তিক মাসিক মিলের অগ্রগতি (Weekly Flow):
                </Text>
                <View style={styles.monthlyWeeksList}>
                  {[
                    { weekLabel: '১ম সপ্তাহ (১ - ৭ নভেম্বর)', units: 10.5, costPoisha: 56543, ratio: 85 },
                    { weekLabel: '২য় সপ্তাহ (৮ - ১৪ নভেম্বর)', units: 13.5, costPoisha: 72698, ratio: 95 },
                    { weekLabel: '৩য় সপ্তাহ (১৫ - ২১ নভেম্বর)', units: 14.0, costPoisha: 75390, ratio: 100 },
                    { weekLabel: '৪র্থ সপ্তাহ (২২ - ৩০ নভেম্বর - প্রত্যাশিত)', units: 4.5, costPoisha: 24233, ratio: 50 },
                  ].map((wk, idx) => (
                    <View
                      key={idx}
                      style={[styles.monthlyWeekCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <View style={styles.monthlyWeekTopRow}>
                        <Text style={[styles.monthlyWeekTitle, { color: colors.text }]}>{wk.weekLabel}</Text>
                        <Text style={[styles.monthlyWeekUnits, { color: colors.primary }]}>{wk.units} Units</Text>
                      </View>
                      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                        <View style={[styles.progressFill, { width: `${wk.ratio}%`, backgroundColor: colors.primary }]} />
                      </View>
                      <View style={styles.monthlyWeekFooter}>
                        <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                          খাদ্য খরচ: {formatBDT(wk.costPoisha)}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '700' }}>
                          {wk.ratio}% উপস্থিতি
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Tab 5: Rich Yearly View */}
            {activeMealTab === 'yearly' && (
              <View style={styles.tabBody}>
                <View style={styles.kpiGrid4}>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>২০২৬ সালে মোট মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: colors.primary }]}>{meals.yearlyMeals} Units</Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>বার্ষিক খাদ্য খরচ</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#059669' }]}>
                      {formatBDT(Math.round(meals.yearlyMeals * 5385))}
                    </Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>মাসিক গড় মিল</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#10B981' }]}>
                      {(meals.yearlyMeals / 11).toFixed(1)} / মাস
                    </Text>
                  </View>
                  <View style={[styles.kpiMiniCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Text style={[styles.kpiMiniLabel, { color: colors.textSecondary }]}>সক্রিয় মাস</Text>
                    <Text style={[styles.kpiMiniVal, { color: '#D97706' }]}>১১ মাস</Text>
                  </View>
                </View>

                {/* Month-by-Month Trend Cards */}
                <Text style={[styles.subSectionTitle, { color: colors.text }]}>
                  বিগত মাসসমূহের মিলের ইতিহাস (Monthly History):
                </Text>
                <View style={styles.yearlyMonthsList}>
                  {[
                    { month: 'নভেম্বর ২০২৬ (চলতি মাস)', units: 42.5, costPoisha: 228860, isCurrent: true },
                    { month: 'অক্টোবর ২০২৬', units: 48.0, costPoisha: 258480, isCurrent: false },
                    { month: 'সেপ্টেম্বর ২০২৬', units: 45.5, costPoisha: 245018, isCurrent: false },
                    { month: 'আগস্ট ২০২৬', units: 46.0, costPoisha: 247710, isCurrent: false },
                    { month: 'জুলাই ২০২৬', units: 44.0, costPoisha: 236940, isCurrent: false },
                  ].map((mItem, idx) => (
                    <View
                      key={idx}
                      style={[styles.yearlyMonthCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <View style={styles.monthlyWeekTopRow}>
                        <Text style={[styles.monthlyWeekTitle, { color: colors.text }]}>{mItem.month}</Text>
                        <Badge
                          label={mItem.isCurrent ? 'চলতি' : 'সম্পন্ন'}
                          variant={mItem.isCurrent ? 'primary' : 'neutral'}
                        />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                          {mItem.units} মিল ইউনিটস
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>
                          খরচ: {formatBDT(mItem.costPoisha)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </Card>

          {/* 4. Financial Balance Card */}
          <View style={styles.sectionHeadingRow}>
            <Ionicons name="wallet-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.text }]}>আর্থিক হিসাব ও বর্তমান ব্যালেন্স</Text>
          </View>

          <Card style={[styles.financeCard, { borderColor: finance.isSurplus ? '#10B981' : '#EF4444', borderWidth: 1.5 }]}>
            <View style={styles.financeTopRow}>
              <View>
                <Text style={[styles.balanceSubLabel, { color: colors.textSecondary }]}>বর্তমান নিট ব্যালেন্স</Text>
                <Text style={[styles.balanceBigAmount, { color: finance.isSurplus ? '#059669' : '#DC2626' }]}>
                  {formatBDT(finance.netBalancePoisha)}
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: finance.isSurplus ? '#059669' : '#DC2626', marginTop: 2 }}>
                  {finance.isSurplus ? '✓ অতিরিক্ত জমা (মেস থেকে ফেরত পাবেন)' : '⚠ বকেয়া রয়েছে (মেস ফান্ডে জমা দিতে হবে)'}
                </Text>
              </View>
              <Badge
                label={finance.isSurplus ? 'সারপ্লাস (Surplus)' : 'বকেয়া (Due)'}
                variant={finance.isSurplus ? 'success' : 'error'}
              />
            </View>

            <View style={[styles.financeDivider, { backgroundColor: colors.border }]} />

            <View style={styles.ledgerRow}>
              <Text style={[styles.ledgerLabel, { color: colors.textSecondary }]}>সিকিউরিটি ডিপোজিট:</Text>
              <Text style={[styles.ledgerVal, { color: colors.text }]}>{formatBDT(finance.securityDepositPoisha)}</Text>
            </View>
            <View style={styles.ledgerRow}>
              <Text style={[styles.ledgerLabel, { color: colors.textSecondary }]}>চলতি মাসে মোট জমা:</Text>
              <Text style={[styles.ledgerVal, { color: '#059669' }]}>+ {formatBDT(finance.totalDepositsPoisha)}</Text>
            </View>
            <View style={styles.ledgerRow}>
              <Text style={[styles.ledgerLabel, { color: colors.textSecondary }]}>চলতি মাসে মোট চার্জ (খাবার+ভাড়া+বিল):</Text>
              <Text style={[styles.ledgerVal, { color: '#DC2626' }]}>- {formatBDT(finance.totalChargesPoisha)}</Text>
            </View>
          </Card>

          {/* 5. Personal Monthly Mess Slip (ব্যক্তিগত মাসিক হিসাব স্লিপ) */}
          <View style={styles.sectionHeadingRow}>
            <Ionicons name="receipt-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionHeading, { color: colors.text }]}>মেম্বারের ব্যক্তিগত মাসিক হিসাব স্লিপ</Text>
          </View>

          <Card style={[styles.slipCard, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
            {/* Voucher Top Ribbon */}
            <View style={[styles.slipRibbon, { backgroundColor: colors.badgeBg }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="document-text" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.slipRibbonTitle, { color: colors.primary }]}>
                  অফিসিয়াল মেস হিসাব রসিদ
                </Text>
              </View>
              <Badge label="নভেম্বর ২০২৬" variant="primary" />
            </View>

            {/* Slip Meta */}
            <View style={styles.slipMetaRow}>
              <View>
                <Text style={[styles.slipMetaName, { color: colors.text }]}>{fullName}</Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                  {living.roomNumber} ({living.bedNumber}) • {contact.phone}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 10, color: colors.textSecondary }}>রসিদ নম্বর:</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                  #SLIP-202611-M{member.id.substring(0, 3)}
                </Text>
              </View>
            </View>

            <View style={[styles.slipDottedLine, { borderColor: colors.border }]} />

            {/* Part 1: Food Charges */}
            <Text style={[styles.slipSubTitle, { color: colors.primary }]}>
              ১. মিল ও খাদ্য খরচ (Food Expenditure)
            </Text>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>মোট মিল সংখ্যা:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>{meals.monthlyMeals} Units</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>কার্যকর মিল রেট:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳৫৩.৮৫</Text>
            </View>
            <View style={[styles.slipRow, { marginBottom: 6 }]}>
              <Text style={[styles.slipRowLabel, { color: colors.text, fontWeight: '700' }]}>খাদ্য খরচ উপ-মোট:</Text>
              <Text style={[styles.slipRowVal, { color: colors.primary, fontWeight: '700' }]}>
                {formatBDT(meals.monthlyFoodCostPoisha)}
              </Text>
            </View>

            <View style={[styles.slipDottedLine, { borderColor: colors.border }]} />

            {/* Part 2: Fixed Rent & Utilities */}
            <Text style={[styles.slipSubTitle, { color: colors.primary }]}>
              ২. মেস ভাড়া ও ইউটিলিটি শেয়ার (Rent & Utilities)
            </Text>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>রুম সিট ভাড়া:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>{formatBDT(living.monthlyRentPoisha)}</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>ওয়াইফাই বিল শেয়ার:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳১০০.০০</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>বিদ্যুৎ বিল শেয়ার:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳৩৫০.০০</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>গ্যাস সিলিন্ডার শেয়ার:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳১৫০.০০</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>বুয়া / খালা বিল শেয়ার:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳৪০০.০০</Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: colors.textSecondary }]}>ডাস্টবিন ও কমন সার্ভিস:</Text>
              <Text style={[styles.slipRowVal, { color: colors.text }]}>৳৫০.০০</Text>
            </View>
            <View style={[styles.slipRow, { marginBottom: 6 }]}>
              <Text style={[styles.slipRowLabel, { color: colors.text, fontWeight: '700' }]}>ভাড়া ও ইউটিলিটি উপ-মোট:</Text>
              <Text style={[styles.slipRowVal, { color: colors.primary, fontWeight: '700' }]}>
                {formatBDT(living.monthlyRentPoisha + 105000)}
              </Text>
            </View>

            <View style={[styles.slipDottedLine, { borderColor: colors.border }]} />

            {/* Part 3: Grand Summary */}
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: '#DC2626', fontWeight: '800' }]}>
                সর্বমোট মাসিক দাবি (খরচ):
              </Text>
              <Text style={[styles.slipRowVal, { color: '#DC2626', fontWeight: '800' }]}>
                {formatBDT(meals.monthlyFoodCostPoisha + living.monthlyRentPoisha + 105000)}
              </Text>
            </View>
            <View style={styles.slipRow}>
              <Text style={[styles.slipRowLabel, { color: '#059669', fontWeight: '800' }]}>
                চলতি মাসে মোট জমা (পেইড):
              </Text>
              <Text style={[styles.slipRowVal, { color: '#059669', fontWeight: '800' }]}>
                + {formatBDT(finance.totalDepositsPoisha)}
              </Text>
            </View>

            {/* Settlement Banner */}
            <View
              style={[
                styles.slipSettlementBanner,
                {
                  backgroundColor: finance.isSurplus ? '#DCFCE7' : '#FEE2E2',
                  borderColor: finance.isSurplus ? '#10B981' : '#EF4444',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: finance.isSurplus ? '#15803D' : '#B91C1C',
                }}
              >
                {finance.isSurplus ? 'চূড়ান্ত নিট ব্যালেন্স: উদ্বৃত্ত (ফেরত পাবেন)' : 'চূড়ান্ত নিট ব্যালেন্স: বকেয়া (পরিশোধযোগ্য)'}
              </Text>
              <Text
                style={[
                  styles.slipSettlementAmount,
                  { color: finance.isSurplus ? '#059669' : '#DC2626' },
                ]}
              >
                {finance.isSurplus ? '+' : '-'} {formatBDT(Math.abs(finance.netBalancePoisha))}
              </Text>
              <Text style={{ fontSize: 10, color: finance.isSurplus ? '#166534' : '#991B1B', textAlign: 'center' }}>
                {finance.isSurplus
                  ? '✓ এই টাকা মেস ফান্ড থেকে মেম্বারকে ফেরত দেওয়া হবে অথবা আগামী মাসের হিসাবে সমন্বয় হবে।'
                  : '⚠ মেসের হিসাব পরিষ্কার রাখতে অনুগ্রহ করে বকেয়া টাকা পরিশোধ করুন।'}
              </Text>
            </View>

            {/* Action Bar for the Slip */}
            <View style={styles.slipActionsRow}>
              <TouchableOpacity
                onPress={handleShareWhatsAppSlip}
                style={[styles.slipActionBtn, { backgroundColor: '#25D366' }]}
              >
                <Ionicons name="logo-whatsapp" size={15} color="#FFFFFF" />
                <Text style={styles.slipActionBtnTextWhite}>WhatsApp এ পাঠান</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCopySlip}
                style={[styles.slipActionBtn, { backgroundColor: colors.badgeBg, borderColor: colors.border, borderWidth: 1 }]}
              >
                <Ionicons name="copy-outline" size={15} color={colors.text} />
                <Text style={[styles.slipActionBtnText, { color: colors.text }]}>কপি</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDownloadSlipPdf}
                disabled={isGeneratingPdf}
                style={[styles.slipActionBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="download-outline" size={15} color="#FFFFFF" />
                <Text style={styles.slipActionBtnTextWhite}>
                  {isGeneratingPdf ? 'তৈরি...' : 'PDF স্লিপ'}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* 6. Quick Administrative Actions */}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4, marginBottom: 20 }}>
            <Button
              title="মিল ওভাররাইড"
              variant="outline"
              icon={<Ionicons name="sync-outline" size={16} color={colors.primary} />}
              style={{ flex: 1 }}
              onPress={() => router.push('/modals/override-meal')}
            />
            <Button
              title="+ ডিপোজিট জমা"
              variant="primary"
              icon={<Ionicons name="add-circle" size={16} color="#FFFFFF" />}
              style={{ flex: 1 }}
              onPress={() => router.push('/modals/add-deposit')}
            />
          </View>
        </ScrollView>
      </ResponsiveContainer>

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsEditModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>প্রোফাইল তথ্য পরিবর্তন</Text>
              <TouchableOpacity onPress={() => setIsEditModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              <Input
                label="পূর্ণ নাম"
                value={editFullName}
                onChangeText={setEditFullName}
                placeholder="সদস্যের নাম"
              />
              <Input
                label="মোবাইল নম্বর"
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="+88017XXXXXXXX"
                keyboardType="phone-pad"
              />
              <Input
                label="রক্তের গ্রুপ (Blood Group)"
                value={editBloodGroup}
                onChangeText={setEditBloodGroup}
                placeholder="যেমন: A+, B+, O+, AB+"
              />
              <Input
                label="জরুরি যোগাযোগ নম্বর (Emergency Contact)"
                value={editEmergencyContact}
                onChangeText={setEditEmergencyContact}
                placeholder="যেমন: +8801811223344 (অভিভাবক)"
                keyboardType="phone-pad"
              />
              <Input
                label="রুম নম্বর"
                value={editRoom}
                onChangeText={setEditRoom}
                placeholder="যেমন: Room 302"
              />
              <Input
                label="বেড / সিট নম্বর"
                value={editBed}
                onChangeText={setEditBed}
                placeholder="যেমন: Bed A"
              />
              <Input
                label="মাসিক সিট ভাড়া (টাকা)"
                value={editRentTaka}
                onChangeText={setEditRentTaka}
                placeholder="যেমন: 5500"
                keyboardType="numeric"
              />
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Button
                title="বাতিল"
                variant="outline"
                onPress={() => setIsEditModalOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={isSavingProfile ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                variant="primary"
                onPress={handleSaveProfile}
                disabled={isSavingProfile}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  iconActionBtn: { padding: 4 },
  content: { padding: 16 },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroCard: { padding: 16, marginBottom: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  avatarBig: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  avatarBigText: { fontSize: 24, fontWeight: '800' },
  heroName: { fontSize: 18, fontWeight: '800' },
  heroRole: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  quickContactRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  quickContactBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 8, gap: 5 },
  quickContactText: { fontSize: 12, fontWeight: '700' },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, marginBottom: 8 },
  sectionHeading: { fontSize: 14, fontWeight: '700' },
  infoCard: { padding: 14, marginBottom: 14 },
  infoGridRow: { flexDirection: 'row', justifyContent: 'space-between' },
  infoGridItem: { flex: 1 },
  infoLabel: { fontSize: 11 },
  infoValue: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  mealAnalyticsCard: { padding: 14, marginBottom: 14 },
  mealTabsRow: { flexDirection: 'row', borderRadius: 8, borderWidth: 1, padding: 3, marginBottom: 12 },
  mealTab: { flex: 1, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  mealTabText: { fontSize: 11, fontWeight: '700' },
  tabBody: { gap: 10 },
  todayPillGrid: { flexDirection: 'row', gap: 8 },
  todayPill: { flex: 1, padding: 10, borderRadius: 8, alignItems: 'center' },
  todayPillStatus: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  tallyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, marginTop: 4 },
  tallyFooterLabel: { fontSize: 12, fontWeight: '600' },
  tallyFooterVal: { fontSize: 15, fontWeight: '800' },
  kpiGrid4: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  kpiMiniCard: { flex: 1, minWidth: '47%', padding: 10, borderRadius: 8, borderWidth: 1 },
  kpiMiniLabel: { fontSize: 10 },
  kpiMiniVal: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  subSectionTitle: { fontSize: 12, fontWeight: '700', marginTop: 6, marginBottom: 4 },
  weekDayCard: { padding: 10, borderRadius: 8, borderWidth: 1, marginVertical: 3 },
  weekDayTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  weekDayDate: { fontSize: 12, fontWeight: '700' },
  weekDayPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 3 },
  weekDayFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 4, borderTopWidth: 0.5, borderTopColor: '#E5E7EB' },
  periodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  periodBox: { flex: 1, minWidth: '47%', padding: 10, borderRadius: 8, borderWidth: 1 },
  periodTitle: { fontSize: 11, fontWeight: '700' },
  periodCount: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  monthlyWeeksList: { gap: 6, marginVertical: 4 },
  monthlyWeekCard: { padding: 10, borderRadius: 8, borderWidth: 1 },
  monthlyWeekTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthlyWeekTitle: { fontSize: 12, fontWeight: '700' },
  monthlyWeekUnits: { fontSize: 12, fontWeight: '800' },
  progressTrack: { height: 6, borderRadius: 3, marginVertical: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  monthlyWeekFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  yearlyMonthsList: { gap: 6, marginVertical: 4 },
  yearlyMonthCard: { padding: 10, borderRadius: 8, borderWidth: 1 },
  logCard: { padding: 12, borderRadius: 8, borderWidth: 1, marginVertical: 4 },
  logHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  logDateText: { fontSize: 12, fontWeight: '700' },
  logPillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 },
  timeChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  timeChipOn: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  timeChipOff: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB', opacity: 0.6 },
  timeChipLabel: { fontSize: 11 },
  timeChipTextOn: { color: '#15803D', fontWeight: '700' },
  timeChipTextOff: { color: '#9CA3AF', fontWeight: '600' },
  logFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 4, borderTopWidth: 0.5, borderTopColor: '#E5E7EB' },
  financeCard: { padding: 16, marginBottom: 14 },
  financeTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  balanceSubLabel: { fontSize: 12, fontWeight: '600' },
  balanceBigAmount: { fontSize: 22, fontWeight: '900', marginTop: 2 },
  financeDivider: { height: 1, marginVertical: 12 },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 3 },
  ledgerLabel: { fontSize: 12 },
  ledgerVal: { fontSize: 13, fontWeight: '700' },
  slipCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    overflow: 'hidden',
  },
  slipRibbon: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: -14,
    marginTop: -14,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  slipRibbonTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  slipMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  slipMetaName: {
    fontSize: 15,
    fontWeight: '800',
  },
  slipDottedLine: {
    borderStyle: 'dashed',
    borderWidth: 0.8,
    marginVertical: 10,
  },
  slipSubTitle: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
  },
  slipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  slipRowLabel: {
    fontSize: 12,
  },
  slipRowVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  slipSettlementBanner: {
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  slipSettlementAmount: {
    fontSize: 22,
    fontWeight: '900',
    marginVertical: 4,
  },
  slipActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  slipActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 5,
  },
  slipActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  slipActionBtnTextWhite: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
});
