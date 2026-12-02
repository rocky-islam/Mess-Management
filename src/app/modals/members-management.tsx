/**
 * MessMate Member Management Modal
 * Features: View Directory, Add Member Directly with Password, Change Role, Remove Member,
 * Manager Member Password Reset, and Leave Mess.
 * Optimized for Samsung Galaxy S21 FE & all Android screen sizes.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, Share, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { useAuthStore } from '../../stores/auth-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { memberService } from '../../services/member-service';
import { authService } from '../../services/auth-service';
import { MessMember, UserRole } from '../../domain/types';
import { formatBDT } from '../../domain/currency';
import { showToast } from '../../stores/toast-store';

export default function MembersManagementModal() {
  const { colors } = useThemeStore();
  const { activeMess, activeMembership } = useMessStore();
  const { user } = useAuthStore();

  const [members, setMembers] = useState<MessMember[]>([]);
  const [activeTab, setActiveTab] = useState<'list' | 'qr' | 'add' | 'leave'>('list');

  const joinCode = activeMess?.slug ? `MM-${activeMess.slug.toUpperCase()}` : 'MM-DHANMONDI';

  const qrPayload = useMemo(() => {
    return memberService.generateQrInvitationPayload(
      activeMess?.id || '11111111-1111-1111-1111-111111111111',
      activeMess?.name || 'Dhanmondi Bachelor Haven',
      joinCode
    );
  }, [activeMess, joinCode]);

  const handleCopyCode = async () => {
    try {
      await Clipboard.setStringAsync(joinCode);
      showToast('মেস জয়েন কোড ক্লিপবোর্ডে কপি হয়েছে!', 'success');
    } catch {
      showToast('কপি করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleShareInvite = async () => {
    try {
      await Share.share({
        title: `MessMate এ ${activeMess?.name || 'মেস'}-এ যোগ দিন`,
        message: `আসসালামু আলাইকুম! MessMate অ্যাপে আমাদের "${activeMess?.name || 'ব্যাচেলর মেস'}"-এ যুক্ত হওয়ার আমন্ত্রণ কোড: ${joinCode}\nঅ্যাপ লিংক: https://mdrockyislam.vercel.app`,
      });
    } catch {}
  };

  // Add Member Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('123456');
  const [role, setRole] = useState<UserRole>('member');
  const [roomNumber, setRoomNumber] = useState('Room 303');
  const [bedNumber, setBedNumber] = useState('Bed A');
  const [monthlyRentTaka, setMonthlyRentTaka] = useState('5500');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Member Password Reset State for Manager
  const [resetModalMember, setResetModalMember] = useState<MessMember | null>(null);
  const [newMemberPass, setNewMemberPass] = useState('123456');
  const [isResetting, setIsResetting] = useState(false);

  // Leave Mess State
  const [leaveDay, setLeaveDay] = useState(new Date().getDate().toString());
  const [securityDepositTaka, setSecurityDepositTaka] = useState('6000');
  const [foodCostTaka, setFoodCostTaka] = useState('1850');

  const isManagerOrOwner =
    !activeMembership ||
    activeMembership.role === 'manager' ||
    activeMembership.role === 'owner' ||
    activeMembership.role === 'accountant';

  const loadMembers = async () => {
    if (activeMess) {
      const data = await memberService.getMembers(activeMess.id);
      setMembers(data);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [activeMess]);

  const handleAddMember = async () => {
    if (!fullName.trim()) {
      showToast('সদস্যের নাম অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }

    if (!activeMess) return;

    setIsSubmitting(true);
    const rentNum = parseFloat(monthlyRentTaka) || 5500;
    const sanitizedEmail =
      email.trim() ||
      `${fullName.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now()}@messmate.com`;
    const sanitizedPhone = phoneNumber.trim() || '+8801700000000';
    const memberPass = password.trim() || '123456';

    try {
      await memberService.addMember({
        messId: activeMess.id,
        fullName: fullName.trim(),
        email: sanitizedEmail,
        phoneNumber: sanitizedPhone,
        password: memberPass,
        role,
        roomNumber: roomNumber.trim() || 'Room 303',
        bedNumber: bedNumber.trim() || 'Bed A',
        monthlyRentTaka: rentNum,
      });

      const refreshed = await memberService.getMembers(activeMess.id);
      setMembers(refreshed);
      setIsSubmitting(false);
      setFullName('');
      setEmail('');
      setPhoneNumber('');
      setPassword('123456');
      setActiveTab('list');
      showToast(`${fullName} সফলভাবে মেম্বার হিসেবে যুক্ত হয়েছেন!`, 'success');

      Alert.alert(
        'মেম্বার যুক্ত হয়েছে!',
        `নাম: ${fullName.trim()}\nলগইন আইডি: ${sanitizedEmail}\nপাসওয়ার্ড: ${memberPass}\n\nমেম্বারকে এই তথ্য দিন যেন তিনি অ্যাপে লগইন করতে পারেন।`
      );
    } catch {
      setIsSubmitting(false);
      showToast('মেম্বার যুক্ত করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    }
  };

  const handleResetPassword = async () => {
    if (!resetModalMember || !activeMess) return;
    if (!newMemberPass.trim()) {
      showToast('অনুগ্রহ করে নতুন পাসওয়ার্ড লিখুন', 'error');
      return;
    }

    setIsResetting(true);
    const res = await memberService.resetMemberPassword(
      activeMess.id,
      resetModalMember.id,
      newMemberPass.trim()
    );
    setIsResetting(false);

    if (res.success) {
      showToast(`${resetModalMember.profile?.full_name}-এর পাসওয়ার্ড পরিবর্তিত হয়েছে!`, 'success');
      Alert.alert(
        'পাসওয়ার্ড রিসেট সফল!',
        `মেম্বার: ${resetModalMember.profile?.full_name}\nলগইন ইমেইল: ${resetModalMember.profile?.email}\nনতুন পাসওয়ার্ড: ${newMemberPass.trim()}\n\nমেম্বার এই নতুন পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।`
      );
      setResetModalMember(null);
      setNewMemberPass('123456');
    } else {
      showToast(res.error || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে', 'error');
    }
  };

  const handleRemoveMember = async (member: MessMember) => {
    Alert.alert(
      'মেম্বার অপসারণ নিশ্চিতকরণ',
      `আপনি কি নিশ্চিতভাবে ${member.profile?.full_name || 'এই মেম্বার'}-কে মেস থেকে অপসারণ করতে চান?`,
      [
        { text: 'বাতিল', style: 'cancel' },
        {
          text: 'অপসারণ করুন',
          style: 'destructive',
          onPress: async () => {
            if (activeMess) {
              await memberService.removeMember(activeMess.id, member.id, 'ম্যানেজার কর্তৃক অপসারিত');
              setMembers((prev) => prev.filter((m) => m.id !== member.id));
              showToast(`${member.profile?.full_name} মেস থেকে অপসারিত হয়েছেন`, 'info');
            }
          },
        },
      ]
    );
  };

  const handleRoleChange = async (member: MessMember, newRole: UserRole) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
    );
    showToast(`${member.profile?.full_name}-এর রোল ${newRole.toUpperCase()} এ পরিবর্তিত হয়েছে!`, 'success');
  };

  const handleLeaveMess = async () => {
    if (!activeMess || !activeMembership) return;

    Alert.alert(
      'মেস ত্যাগ নিশ্চিতকরণ',
      'আপনার চলতি মাসের প্রোরেশন ও হিসাব অনুযায়ী চূড়ান্ত ব্যালেন্স সমন্বয় করা হবে। আপনি কি মেস ত্যাগ করতে চান?',
      [
        { text: 'না', style: 'cancel' },
        {
          text: 'হ্যাঁ, মেস ত্যাগ করব',
          style: 'destructive',
          onPress: async () => {
            const res = await memberService.leaveMess({
              messId: activeMess.id,
              memberId: activeMembership.id,
              memberName: user?.full_name || 'Member',
              leaveDay: parseInt(leaveDay, 10) || 15,
              securityDepositTaka: parseFloat(securityDepositTaka) || 0,
              accumulatedFoodCostTaka: parseFloat(foodCostTaka) || 0,
            });
            await authService.leaveMess(activeMess.id, activeMembership.id);
            showToast(`মেস ত্যাগ সম্পন্ন: হিসাব চূড়ান্ত হয়েছে (ফেরত পাবেন ৳${res.netRefundTaka.toFixed(2)})।`, 'success');
            router.replace('/modals/auth');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="people" size={22} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেম্বার ম্যানেজমেন্ট (Members)</Text>
        </View>
        <TouchableOpacity onPress={() => safeBack('/(tabs)/more')} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        {/* Tabs */}
        <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'list' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('list')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'list' ? colors.primary : colors.textSecondary }]}>
                সকল মেম্বার ({members.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'qr' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('qr')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'qr' ? colors.primary : colors.textSecondary }]}>
                কিউআর ইনভাইট
              </Text>
            </TouchableOpacity>
            {isManagerOrOwner && (
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'add' && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
                onPress={() => setActiveTab('add')}
              >
                <Text style={[styles.tabText, { color: activeTab === 'add' ? colors.primary : colors.textSecondary }]}>
                  + মেম্বার যোগ
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'leave' && { borderBottomColor: '#EF4444', borderBottomWidth: 2.5 }]}
              onPress={() => setActiveTab('leave')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'leave' ? '#EF4444' : colors.textSecondary }]}>
                মেস ত্যাগ (Leave)
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Tab 1: Member List */}
          {activeTab === 'list' && (
            <View>
              {/* Quick QR Card Banner */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setActiveTab('qr')}
                style={[styles.qrQuickBanner, { backgroundColor: colors.surface, borderColor: colors.primary }]}
              >
                <View style={[styles.qrIconBox, { backgroundColor: colors.badgeBg }]}>
                  <Ionicons name="qr-code" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.qrBannerTitle, { color: colors.text }]}>মেস কিউআর ও জয়েন কোড: {joinCode}</Text>
                  <Text style={[styles.qrBannerSub, { color: colors.textSecondary }]}>
                    নতুন মেম্বার যুক্ত করতে কিউআর কোড স্ক্যান করান অথবা কোড দিন
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.primary} />
              </TouchableOpacity>

              <View style={styles.topActionRow}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>সক্রিয় মেম্বার ডিরেক্টরি</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Button
                    title="কিউআর দেখুন"
                    size="sm"
                    variant="outline"
                    icon={<Ionicons name="qr-code-outline" size={14} color={colors.primary} />}
                    onPress={() => setActiveTab('qr')}
                  />
                  {isManagerOrOwner && (
                    <Button
                      title="+ নতুন যোগ"
                      size="sm"
                      variant="primary"
                      onPress={() => setActiveTab('add')}
                    />
                  )}
                </View>
              </View>

              {members.map((m, idx) => (
                <Card key={`${m.id}_${idx}`} style={styles.memberCard}>
                  <View style={styles.memberRow}>
                    <TouchableOpacity
                      onPress={() => router.push({ pathname: '/modals/member-profile', params: { memberId: m.id } })}
                      style={[styles.avatar, { backgroundColor: colors.badgeBg }]}
                    >
                      <Text style={[styles.avatarText, { color: colors.primary }]}>
                        {m.profile?.full_name?.charAt(0) || 'M'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => router.push({ pathname: '/modals/member-profile', params: { memberId: m.id } })}
                      style={{ flex: 1, marginLeft: 10, minWidth: 0 }}
                    >
                      <Text style={[styles.memberName, { color: colors.text }]} numberOfLines={1}>{m.profile?.full_name}</Text>
                      <Text style={[styles.memberSub, { color: colors.textSecondary }]} numberOfLines={1}>
                        {m.room_number || 'Room 301'} • {m.bed_number || 'Bed A'} • ভাড়া: {formatBDT(m.monthly_rent_poisha)}
                      </Text>
                      <Text style={[styles.memberEmail, { color: colors.textSecondary }]} numberOfLines={1}>
                        {m.profile?.email || m.profile?.phone_number}
                      </Text>
                    </TouchableOpacity>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Badge
                        label={m.role.toUpperCase()}
                        variant={m.role === 'owner' ? 'primary' : m.role === 'manager' ? 'warning' : 'neutral'}
                      />
                      <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
                        <TouchableOpacity
                          onPress={() => router.push({ pathname: '/modals/member-profile', params: { memberId: m.id } })}
                          style={{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, backgroundColor: colors.badgeBg }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>প্রোফাইল</Text>
                        </TouchableOpacity>

                        {isManagerOrOwner && (
                          <TouchableOpacity
                            onPress={() => setResetModalMember(m)}
                            style={{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, backgroundColor: '#FEF3C7' }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#B45309' }}>পাসওয়ার্ড</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {isManagerOrOwner && m.role !== 'owner' && (
                        <TouchableOpacity onPress={() => handleRemoveMember(m)} style={styles.removeBtn}>
                          <Ionicons name="trash-outline" size={15} color="#EF4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {/* Manager role changer actions */}
                  {isManagerOrOwner && m.role !== 'owner' && (
                    <View style={[styles.roleSwitchRow, { borderTopColor: colors.border, borderTopWidth: 1 }]}>
                      <Text style={[styles.roleSwitchLabel, { color: colors.textSecondary }]}>রোল পরিবর্তন:</Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(['member', 'manager', 'accountant'] as UserRole[]).map((r) => (
                          <TouchableOpacity
                            key={r}
                            onPress={() => handleRoleChange(m, r)}
                            style={[
                              styles.miniRoleBtn,
                              m.role === r && { backgroundColor: colors.primary, borderColor: colors.primary },
                            ]}
                          >
                            <Text style={{ fontSize: 10, color: m.role === r ? '#FFF' : colors.text, fontWeight: '700' }}>
                              {r.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                </Card>
              ))}
            </View>
          )}

          {/* Tab 2: Full QR Code Invitation */}
          {activeTab === 'qr' && (
            <View style={{ alignItems: 'center' }}>
              <Card style={styles.qrCard}>
                <Text style={[styles.qrMessName, { color: colors.primary }]}>{activeMess?.name || 'MessMate'}</Text>
                <Text style={[styles.qrMessAddress, { color: colors.textSecondary }]}>
                  {activeMess?.address || 'House 42, Road 9/A, Dhanmondi, Dhaka'}
                </Text>

                <View style={styles.qrWrapper}>
                  <QRCode value={qrPayload} size={200} color={colors.primaryDark} backgroundColor="#FFFFFF" />
                </View>

                {/* Join Code Highlight Box */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleCopyCode}
                  style={[styles.codeBox, { backgroundColor: colors.surface, borderColor: colors.primary }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.codeBoxSub, { color: colors.textSecondary }]}>মেস জয়েন কোড (ট্যাপ করে কপি করুন):</Text>
                    <Text style={[styles.codeBoxCode, { color: colors.primary }]}>{joinCode}</Text>
                  </View>
                  <Ionicons name="copy-outline" size={22} color={colors.primary} />
                </TouchableOpacity>

                <Text style={[styles.qrHelpText, { color: colors.textSecondary }]}>
                  💡 যেকোনো মেম্বার তার MessMate অ্যাপ থেকে "মেসে যোগ দিন" অপশন ব্যবহার করে এই কিউআর স্ক্যান বা কোড লিখে তাৎক্ষণিক জয়েন করতে পারবে।
                </Text>

                <View style={styles.qrBtnRow}>
                  <Button
                    title="কোড কপি"
                    variant="outline"
                    size="md"
                    icon={<Ionicons name="copy" size={16} color={colors.primary} />}
                    style={{ flex: 1, minWidth: 95 }}
                    onPress={handleCopyCode}
                  />
                  <Button
                    title="শেয়ার করুন"
                    variant="outline"
                    size="md"
                    icon={<Ionicons name="share-social-outline" size={16} color={colors.primary} />}
                    style={{ flex: 1, minWidth: 95 }}
                    onPress={handleShareInvite}
                  />
                  <Button
                    title="QR স্ক্যানার"
                    variant="primary"
                    size="md"
                    icon={<Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />}
                    style={{ flex: 1, minWidth: 95 }}
                    onPress={() => router.push('/modals/qr-scan')}
                  />
                </View>
              </Card>
            </View>
          )}

          {/* Tab 3: Add Member Form with Password */}
          {activeTab === 'add' && (
            <View>
              {/* Quick Jump to QR */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setActiveTab('qr')}
                style={[styles.qrQuickBanner, { backgroundColor: '#ECFDF5', borderColor: '#10B981', marginBottom: 12 }]}
              >
                <Ionicons name="qr-code" size={26} color="#059669" style={{ marginRight: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.qrBannerTitle, { color: '#065F46' }]}>পদ্ধতি ১: কিউআর কোড স্ক্যান করে জয়েন</Text>
                  <Text style={[styles.qrBannerSub, { color: '#047857' }]}>
                    সদস্য নিজে কিউআর কোড স্ক্যান করে তাৎক্ষণিক যোগ হতে পারবে (ট্যাপ করে কিউআর দেখুন ➔)
                  </Text>
                </View>
              </TouchableOpacity>

              <Card style={{ padding: 16 }}>
                <Text style={[styles.formTitle, { color: colors.primary }]}>পদ্ধতি ২: তথ্য লিখে ম্যানুয়ালি মেম্বার যোগ</Text>

                <Input
                  label="পূর্ণ নাম (Full Name)"
                  placeholder="যেমন: আরিফ হাসান"
                  value={fullName}
                  onChangeText={setFullName}
                  required={true}
                />

                <Input
                  label="ইমেইল এড্রেস (লগইন ইউজারনেম)"
                  placeholder="arif@example.com (ফাঁকা রাখলে অটো তৈরি হবে)"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  required={false}
                />

                <Input
                  label="মোবাইল নম্বর (Phone)"
                  placeholder="+88017XXXXXXXX"
                  keyboardType="phone-pad"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  required={true}
                />

                <Input
                  label="প্রাথমিক লগইন পাসওয়ার্ড"
                  placeholder="যেমন: 123456"
                  value={password}
                  onChangeText={setPassword}
                  required={true}
                  helperText="মেম্বার এই পাসওয়ার্ড দিয়ে নিজের ফোনে লগইন করতে পারবে"
                />

                {/* Role Selection */}
                <Text style={[styles.fieldLabel, { color: colors.text }]}>সদস্যের রোল (Role) * (আবশ্যক)</Text>
                <View style={styles.roleGrid}>
                  {(['member', 'accountant', 'manager'] as UserRole[]).map((r) => {
                    const isSelected = r === role;
                    return (
                      <TouchableOpacity
                        key={r}
                        onPress={() => setRole(r)}
                        style={[
                          styles.roleChip,
                          {
                            backgroundColor: isSelected ? colors.primary : colors.surface,
                            borderColor: isSelected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700' }}>
                          {r.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.splitRow}>
                  <Input
                    label="রুম নম্বর"
                    placeholder="Room 303"
                    value={roomNumber}
                    onChangeText={setRoomNumber}
                    style={{ flex: 1 }}
                  />
                  <Input
                    label="বেড নম্বর"
                    placeholder="Bed A"
                    value={bedNumber}
                    onChangeText={setBedNumber}
                    style={{ flex: 1 }}
                  />
                </View>

                <Input
                  label="মাসিক সিট ভাড়া (BDT)"
                  placeholder="5500"
                  keyboardType="numeric"
                  value={monthlyRentTaka}
                  onChangeText={setMonthlyRentTaka}
                  required={true}
                />

                <Button
                  title="মেম্বার যুক্ত করুন ও অ্যাকাউন্ট তৈরি করুন ➔"
                  variant="primary"
                  size="lg"
                  isLoading={isSubmitting}
                  style={{ marginTop: 14 }}
                  onPress={handleAddMember}
                />
              </Card>
            </View>
          )}

          {/* Tab 4: Leave Mess */}
          {activeTab === 'leave' && (
            <View>
              <Card style={[styles.leaveCard, { borderColor: '#EF4444', borderWidth: 1.5 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <Ionicons name="exit-outline" size={24} color="#EF4444" style={{ marginRight: 8 }} />
                  <Text style={[styles.leaveHeading, { color: '#B91C1C' }]}>মেস ত্যাগ ও চূড়ান্ত হিসাব (Exit Calculator)</Text>
                </View>

                <Text style={[styles.leaveDesc, { color: colors.textSecondary }]}>
                  মাসের নির্দিষ্ট দিনে মেস ত্যাগ করলে দৈনিক আনুপাতিক ভাড়া ও ইউটিলিটি কেটে জামানতের টাকা ফেরত দেওয়া হয়।
                </Text>

                <Input
                  label="মেস ছাড়ার তারিখ (দিনের সংখ্যা ১-৩১)"
                  placeholder="15"
                  keyboardType="numeric"
                  value={leaveDay}
                  onChangeText={setLeaveDay}
                  required={true}
                />

                <Input
                  label="জমা দেওয়া সিকিউরিটি ডিপোজিট (BDT)"
                  placeholder="6000"
                  keyboardType="numeric"
                  value={securityDepositTaka}
                  onChangeText={setSecurityDepositTaka}
                  required={true}
                />

                <Input
                  label="চলতি মাসের খাবার খরচ (BDT)"
                  placeholder="1850"
                  keyboardType="numeric"
                  value={foodCostTaka}
                  onChangeText={setFoodCostTaka}
                  required={true}
                />

                <Button
                  title="মেস ত্যাগের হিসাব ও আবেদন নিশ্চিত করুন"
                  variant="danger"
                  size="lg"
                  style={{ marginTop: 16 }}
                  onPress={handleLeaveMess}
                />
              </Card>
            </View>
          )}
        </ScrollView>
      </ResponsiveContainer>

      {/* Modal for Manager Resetting Member Password */}
      <Modal
        visible={!!resetModalMember}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setResetModalMember(null)}
      >
        <View style={styles.modalOverlay}>
          <Card style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="key" size={20} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>মেম্বারের পাসওয়ার্ড রিসেট</Text>
              </View>
              <TouchableOpacity onPress={() => setResetModalMember(null)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 8 }}>
              সদস্য: <Text style={{ fontWeight: '700', color: colors.text }}>{resetModalMember?.profile?.full_name}</Text>
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 14 }}>
              ইমেইল: {resetModalMember?.profile?.email}
            </Text>

            <Input
              label="নতুন পাসওয়ার্ড দিন"
              placeholder="যেমন: 123456"
              value={newMemberPass}
              onChangeText={setNewMemberPass}
              required={true}
            />

            <Button
              title="পাসওয়ার্ড পরিবর্তন সংরক্ষণ করুন"
              variant="primary"
              size="md"
              isLoading={isResetting}
              style={{ marginTop: 12 }}
              onPress={handleResetPassword}
            />

            <Button
              title="বাতিল"
              variant="outline"
              size="sm"
              style={{ marginTop: 8 }}
              onPress={() => setResetModalMember(null)}
            />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 4 },
  tabScroll: { flexDirection: 'row', paddingHorizontal: 6 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
  qrQuickBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 14 },
  qrIconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  qrBannerTitle: { fontSize: 13, fontWeight: '700' },
  qrBannerSub: { fontSize: 11, marginTop: 2 },
  qrCard: { width: '100%', alignItems: 'center', padding: 20, marginBottom: 16 },
  qrMessName: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  qrMessAddress: { fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  qrWrapper: { padding: 14, backgroundColor: '#FFFFFF', borderRadius: 16, elevation: 3, marginBottom: 16 },
  codeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: 12, borderRadius: 10, borderWidth: 1.5 },
  codeBoxSub: { fontSize: 11, fontWeight: '600' },
  codeBoxCode: { fontSize: 18, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  qrHelpText: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginVertical: 12 },
  qrBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%' },
  content: {
    padding: 16,
    paddingBottom: 60, // Samsung S21 FE safe space
  },
  topActionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  memberCard: { padding: 14, marginVertical: 6 },
  memberRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '800' },
  memberName: { fontSize: 14, fontWeight: '700' },
  memberSub: { fontSize: 11, marginTop: 2 },
  memberEmail: { fontSize: 10, marginTop: 2 },
  removeBtn: { padding: 4, marginTop: 2 },
  roleSwitchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 10, paddingTop: 8 },
  roleSwitchLabel: { fontSize: 11, fontWeight: '600' },
  miniRoleBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: '#D1D5DB' },
  formTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  roleGrid: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  roleChip: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  splitRow: { flexDirection: 'row', gap: 10 },
  leaveCard: { padding: 16 },
  leaveHeading: { fontSize: 15, fontWeight: '800' },
  leaveDesc: { fontSize: 12, lineHeight: 18, marginBottom: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    padding: 20,
    borderRadius: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
});
