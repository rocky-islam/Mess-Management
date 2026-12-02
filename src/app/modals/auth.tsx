/**
 * MessMate Authentication & Registration Modal
 * Features:
 * - Smooth tabs (Sign In, Join Member, Create Mess, Demo Roles)
 * - 1-Click quick test autofill chips for fast demonstration
 * - Secure password visibility toggle (show/hide eye)
 * - Self-service password reset & individual manager password management
 * - Responsive layout optimized for Samsung Galaxy S21 FE and all Android devices
 *
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useAuthStore } from '../../stores/auth-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { authService } from '../../services/auth-service';
import { showToast } from '../../stores/toast-store';

export default function AuthModal() {
  const { colors } = useThemeStore();
  const { user, isAuthenticated } = useAuthStore();
  const { activeMess } = useMessStore();

  const [activeTab, setActiveTab] = useState<'login' | 'join_member' | 'create_mess' | 'reset_pass'>('login');

  // Password Visibility States
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showMemberPass, setShowMemberPass] = useState(false);
  const [showManagerPass, setShowManagerPass] = useState(false);
  const [showResetPass, setShowResetPass] = useState(false);

  // Member Registration Form State (Normal Member Join)
  const [memberFullName, setMemberFullName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberMessCode, setMemberMessCode] = useState(
    activeMess?.slug ? `MM-${activeMess.slug.toUpperCase()}` : (activeMess?.name || '')
  );
  const [memberRoom, setMemberRoom] = useState('');
  const [memberBed, setMemberBed] = useState('Bed A');
  const [memberRent, setMemberRent] = useState('5500');
  const [isSubmittingMember, setIsSubmittingMember] = useState(false);

  // Manager Registration Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [messName, setMessName] = useState('');
  const [messAddress, setMessAddress] = useState('');
  const [roomNumber, setRoomNumber] = useState('Room 101');
  const [bedNumber, setBedNumber] = useState('Bed A');
  const [monthlyRent, setMonthlyRent] = useState('6000');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sign In State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Forgot Password State
  const [isForgotPassView, setIsForgotPassView] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [isResettingPass, setIsResettingPass] = useState(false);

  const handleRegisterMember = async () => {
    if (!memberFullName.trim() || !memberEmail.trim()) {
      showToast('নাম এবং ইমেইল অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }

    if (!memberMessCode.trim()) {
      showToast('মেসের নাম অথবা জয়েন কোড অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }

    setIsSubmittingMember(true);
    const result = await authService.registerMemberAndJoinMess({
      fullName: memberFullName,
      email: memberEmail,
      phoneNumber: memberPhone,
      password: memberPassword || '123456',
      messCode: memberMessCode,
      roomNumber: memberRoom,
      bedNumber: memberBed,
      monthlyRentTaka: parseFloat(memberRent) || 5500,
    });
    setIsSubmittingMember(false);
    if (result.success) {
      router.replace('/(tabs)');
    }
  };

  const handleRegisterManager = async () => {
    if (!fullName.trim() || !email.trim() || !messName.trim()) {
      showToast('নাম, ইমেইল এবং মেসের নাম অবশ্যই পূরণ করতে হবে!', 'error');
      return;
    }

    setIsSubmitting(true);
    const result = await authService.registerManagerAndCreateMess({
      fullName,
      email,
      phoneNumber: phone,
      password: password || '123456',
      messName,
      messAddress: messAddress || 'Dhaka, Bangladesh',
      roomNumber,
      bedNumber,
      monthlyRentTaka: parseFloat(monthlyRent) || 6000,
    });

    setIsSubmitting(false);
    if (result.success) {
      router.replace('/(tabs)');
    }
  };

  const handleLogin = async () => {
    if (!loginEmail.trim()) {
      showToast('অনুগ্রহ করে আপনার ইমেইল এড্রেস লিখুন।', 'warning');
      return;
    }

    setIsLoggingIn(true);
    const result = await authService.login(loginEmail, loginPassword);
    setIsLoggingIn(false);
    if (result.success) {
      router.replace('/(tabs)');
    }
  };

  const handleResetPassword = async () => {
    if (!resetEmail.trim() || !resetNewPassword.trim()) {
      showToast('ইমেইল ও নতুন পাসওয়ার্ড লিখুন।', 'warning');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      showToast('উভয় পাসওয়ার্ড হুবহু এক হতে হবে!', 'error');
      return;
    }

    setIsResettingPass(true);
    const res = await authService.resetPassword(resetEmail, resetNewPassword);
    setIsResettingPass(false);
    if (res.success) {
      setLoginEmail(resetEmail.trim());
      setLoginPassword(resetNewPassword);
      setIsForgotPassView(false);
      showToast('পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে! এবার লগইন করুন।', 'success');
    }
  };


  const fillQuickAuth = (userEmail: string, userPass: string) => {
    setLoginEmail(userEmail);
    setLoginPassword(userPass);
    showToast(`ক্রেডেনশিয়ালস ফিল করা হয়েছে! (${userEmail})`, 'info');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="person-circle" size={24} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>অ্যাকাউন্ট ও মেস পরিচালনা</Text>
        </View>
        {isAuthenticated && (
          <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      <ResponsiveContainer>
        {/* Navigation Tabs (Scrollable for compact screens like S21 FE) */}
        <View style={[styles.tabBarContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScrollContent}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'login' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
              onPress={() => { setActiveTab('login'); setIsForgotPassView(false); }}
            >
              <Text style={[styles.tabText, { color: activeTab === 'login' ? colors.primary : colors.textSecondary }]}>
                লগইন (Sign In)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'join_member' && { borderBottomColor: '#10B981', borderBottomWidth: 3 }]}
              onPress={() => setActiveTab('join_member')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'join_member' ? '#10B981' : colors.textSecondary }]}>
                + মেম্বার জয়েন
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'create_mess' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
              onPress={() => setActiveTab('create_mess')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'create_mess' ? colors.primary : colors.textSecondary }]}>
                + মেস তৈরি (Manager)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'reset_pass' && { borderBottomColor: '#D97706', borderBottomWidth: 3 }]}
              onPress={() => setActiveTab('reset_pass')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'reset_pass' ? '#D97706' : colors.textSecondary }]}>
                পাসওয়ার্ড রিসেট
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Official Branding Logo Header */}
            <View style={styles.brandingHeader}>
              <Image
                source={require('../../../assets/logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <Text style={[styles.brandTitle, { color: colors.text }]}>MessMate</Text>
              <Text style={[styles.brandTagline, { color: colors.textSecondary }]}>
                স্মার্ট মেস ও ডিজিটাল মিল ব্যবস্থাপনা সিস্টেম
              </Text>
              <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700', marginTop: 4 }}>
                Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
              </Text>
            </View>

            {/* Quick QR Join Mess Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/modals/qr-scan')}
              style={[styles.qrJoinBanner, { backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}
            >
              <Ionicons name="qr-code" size={26} color="#059669" style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.qrJoinTitle, { color: '#065F46' }]}>লাইভ ক্যামেরা দিয়ে কিউআর স্ক্যান করবেন?</Text>
                <Text style={[styles.qrJoinSub, { color: '#047857' }]}>
                  ক্যামেরা ভিউফাইন্ডার দিয়ে স্ক্যান করতে ট্যাপ করুন ➔
                </Text>
              </View>
            </TouchableOpacity>

            {/* TAB 1: Existing User Sign-In & Password Reset */}
            {activeTab === 'login' && (
              <Card style={styles.formCard}>
                {!isForgotPassView ? (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: 12 }}>
                      <Text style={[styles.formHeading, { color: colors.primary }]}>মেসে লগইন করুন</Text>
                      <Text style={[styles.formSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                        ম্যানেজার বা মেম্বার হিসেবে আপনার নিবন্ধিত ইমেইল ও পাসওয়ার্ড লিখুন
                      </Text>
                    </View>

                    {/* Quick 1-Click Autofill Demo Credential Chips */}
                    <View style={styles.quickFillSection}>
                      <Text style={[styles.quickFillHeader, { color: colors.textSecondary }]}>
                        দ্রুত টেস্ট লগইন ফিল করুন (১-ক্লিক):
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickFillRow}>
                        <TouchableOpacity
                          onPress={() => fillQuickAuth('rocky@messmate.com', '123456')}
                          style={[styles.quickChip, { borderColor: colors.primary, backgroundColor: colors.badgeBg }]}
                        >
                          <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
                          <Text style={[styles.quickChipText, { color: colors.primary }]}>মোঃ রকি ইসলাম (Owner)</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => fillQuickAuth('rahim@messmate.com', '123456')}
                          style={[styles.quickChip, { borderColor: '#F59E0B', backgroundColor: '#FEF3C7' }]}
                        >
                          <Ionicons name="briefcase" size={13} color="#D97706" />
                          <Text style={[styles.quickChipText, { color: '#B45309' }]}>রহিম খান (Manager)</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => fillQuickAuth('hasan@messmate.com', '123456')}
                          style={[styles.quickChip, { borderColor: '#10B981', backgroundColor: '#D1FAE5' }]}
                        >
                          <Ionicons name="person" size={13} color="#059669" />
                          <Text style={[styles.quickChipText, { color: '#047857' }]}>হাসান মাহমুদ (Member)</Text>
                        </TouchableOpacity>
                      </ScrollView>
                    </View>

                    <Input
                      label="ইমেইল এড্রেস"
                      placeholder="যেমন: rocky@messmate.com বা member@messmate.com"
                      keyboardType="email-address"
                      value={loginEmail}
                      onChangeText={setLoginEmail}
                      required={true}
                    />

                    <Input
                      label="লগইন পাসওয়ার্ড"
                      placeholder="পাসওয়ার্ড লিখুন (যেমন: 123456)"
                      secureTextEntry={!showLoginPass}
                      value={loginPassword}
                      onChangeText={setLoginPassword}
                      required={true}
                      rightIcon={
                        <TouchableOpacity onPress={() => setShowLoginPass(!showLoginPass)}>
                          <Ionicons
                            name={showLoginPass ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                      }
                    />

                    <View style={{ alignItems: 'flex-end', marginTop: -2, marginBottom: 12 }}>
                      <TouchableOpacity onPress={() => setActiveTab('reset_pass')}>
                        <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700' }}>
                          পাসওয়ার্ড ভুলে গেছেন? রিসেট করুন
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <Button
                      title="লগইন করুন ➔"
                      variant="primary"
                      size="lg"
                      isLoading={isLoggingIn}
                      style={{ marginTop: 4 }}
                      onPress={handleLogin}
                    />

                    <View style={{ marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center', gap: 12 }}>
                      <TouchableOpacity onPress={() => setActiveTab('join_member')}>
                        <Text style={{ fontSize: 13, color: '#10B981', fontWeight: '700' }}>
                          নতুন মেম্বার হিসেবে জয়েন করতে চান? + মেম্বার জয়েন
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity onPress={() => setActiveTab('create_mess')}>
                        <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700' }}>
                          নতুন মেস খুলতে চান? + মেস তৈরি (Manager)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: 14 }}>
                      <Ionicons name="key-outline" size={44} color={colors.primary} />
                      <Text style={[styles.formHeading, { color: colors.primary, marginTop: 8 }]}>পাসওয়ার্ড রিসেট করুন</Text>
                      <Text style={[styles.formSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                        আপনার নিবন্ধিত ইমেইল দিয়ে সহজেই নতুন পাসওয়ার্ড সেট করুন
                      </Text>
                    </View>

                    <Input
                      label="নিবন্ধিত ইমেইল এড্রেস"
                      placeholder="your-email@example.com"
                      keyboardType="email-address"
                      value={resetEmail}
                      onChangeText={setResetEmail}
                      required={true}
                    />

                    <Input
                      label="নতুন পাসওয়ার্ড"
                      placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                      secureTextEntry={!showResetPass}
                      value={resetNewPassword}
                      onChangeText={setResetNewPassword}
                      required={true}
                      rightIcon={
                        <TouchableOpacity onPress={() => setShowResetPass(!showResetPass)}>
                          <Ionicons
                            name={showResetPass ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                      }
                    />

                    <Input
                      label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
                      placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                      secureTextEntry={!showResetPass}
                      value={resetConfirmPassword}
                      onChangeText={setResetConfirmPassword}
                      required={true}
                    />

                    <Button
                      title="পাসওয়ার্ড আপডেট করুন"
                      variant="primary"
                      size="lg"
                      isLoading={isResettingPass}
                      style={{ marginTop: 12 }}
                      onPress={handleResetPassword}
                    />

                    <TouchableOpacity
                      onPress={() => setIsForgotPassView(false)}
                      style={{ marginTop: 16, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '700' }}>
                        ➔ লগইনে ফিরে যান
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </Card>
            )}

            {/* TAB 2: Normal Member Register & Join Mess */}
            {activeTab === 'join_member' && (
              <Card style={styles.formCard}>
                <View style={{ alignItems: 'center', marginBottom: 14 }}>
                  <Text style={[styles.formHeading, { color: '#10B981' }]}>মেম্বার হিসেবে জয়েন করুন</Text>
                  <Text style={[styles.formSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                    মেসের নাম বা কোড লিখে সরাসরি মেম্বার হিসেবে যুক্ত হোন
                  </Text>
                </View>

                <Text style={[styles.sectionTitle, { color: colors.text }]}>১. মেম্বারের তথ্য ও লগইন পাসওয়ার্ড</Text>
                <Input
                  label="আপনার পূর্ণ নাম"
                  placeholder="যেমন: মোঃ সাকিব হাসান"
                  value={memberFullName}
                  onChangeText={setMemberFullName}
                  required={true}
                />

                <Input
                  label="ইমেইল এড্রেস (লগইন ইউজারনেম)"
                  placeholder="member@example.com"
                  keyboardType="email-address"
                  value={memberEmail}
                  onChangeText={setMemberEmail}
                  required={true}
                />

                <Input
                  label="মোবাইল নম্বর"
                  placeholder="+88017XXXXXXXX"
                  keyboardType="phone-pad"
                  value={memberPhone}
                  onChangeText={setMemberPhone}
                  required={false}
                />

                <Input
                  label="লগইন পাসওয়ার্ড"
                  placeholder="আপনার পছন্দের পাসওয়ার্ড (যেমন: 123456)"
                  secureTextEntry={!showMemberPass}
                  value={memberPassword}
                  onChangeText={setMemberPassword}
                  required={true}
                  rightIcon={
                    <TouchableOpacity onPress={() => setShowMemberPass(!showMemberPass)}>
                      <Ionicons
                        name={showMemberPass ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  }
                />

                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>২. মেস ও সিটের তথ্য</Text>
                <Input
                  label="মেসের নাম অথবা কোড (Mess Name or Code)"
                  placeholder="যেমন: ধানমন্ডি ব্যাচেলর হেভেন অথবা MM-DHANMONDI"
                  value={memberMessCode}
                  onChangeText={setMemberMessCode}
                  required={true}
                  helperText="মেস ম্যানেজার যে নাম বা কোড দিয়েছেন তা লিখুন (উভয়ই কাজ করবে)"
                />

                <View style={styles.row}>
                  <Input
                    label="রুম নম্বর"
                    placeholder="Room 303"
                    value={memberRoom}
                    onChangeText={setMemberRoom}
                    style={{ flex: 1 }}
                  />
                  <Input
                    label="বেড নম্বর"
                    placeholder="Bed A"
                    value={memberBed}
                    onChangeText={setMemberBed}
                    style={{ flex: 1 }}
                  />
                </View>

                <Input
                  label="মাসিক সিট ভাড়া (BDT)"
                  placeholder="5500"
                  keyboardType="numeric"
                  value={memberRent}
                  onChangeText={setMemberRent}
                  required={true}
                />

                <Button
                  title="মেম্বার হিসেবে জয়েন সম্পন্ন করুন ➔"
                  variant="primary"
                  size="lg"
                  isLoading={isSubmittingMember}
                  style={{ marginTop: 14, backgroundColor: '#059669' }}
                  onPress={handleRegisterMember}
                />

                <View style={{ marginTop: 16, alignItems: 'center' }}>
                  <TouchableOpacity onPress={() => router.push('/modals/qr-scan')}>
                    <Text style={{ fontSize: 13, color: '#059669', fontWeight: '700' }}>
                      অথবা লাইভ কিউআর ক্যামেরা দিয়ে স্ক্যান করবেন? স্ক্যানার খুলুন ➔
                    </Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}

            {/* TAB 3: Manager Registration & Mess Creation */}
            {activeTab === 'create_mess' && (
              <Card style={styles.formCard}>
                <View style={{ alignItems: 'center', marginBottom: 14 }}>
                  <Text style={[styles.formHeading, { color: colors.primary }]}>ম্যানেজার হিসেবে নতুন মেস খুলুন</Text>
                  <Text style={[styles.formSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                    নতুন মেস তৈরি করলে আপনি স্বয়ংক্রিয়ভাবে মেসের ওনার ও ম্যানেজার হবেন
                  </Text>
                </View>

                <Text style={[styles.sectionTitle, { color: colors.text }]}>১. ম্যানেজারের তথ্য</Text>
                <Input
                  label="ম্যানেজারের পূর্ণ নাম"
                  placeholder="যেমন: মোঃ রকি ইসলাম"
                  value={fullName}
                  onChangeText={setFullName}
                  required={true}
                />

                <Input
                  label="লগইন ইমেইল এড্রেস"
                  placeholder="rocky@messmate.com"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  required={true}
                />

                <Input
                  label="মোবাইল নম্বর"
                  placeholder="+8801700000000"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  required={false}
                />

                <Input
                  label="লগইন পাসওয়ার্ড"
                  placeholder="পাসওয়ার্ড (যেমন: 123456)"
                  secureTextEntry={!showManagerPass}
                  value={password}
                  onChangeText={setPassword}
                  required={true}
                  rightIcon={
                    <TouchableOpacity onPress={() => setShowManagerPass(!showManagerPass)}>
                      <Ionicons
                        name={showManagerPass ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  }
                />

                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>২. মেসের বিবরণ</Text>
                <Input
                  label="মেসের নাম"
                  placeholder="যেমন: ধানমন্ডি ব্যাচেলর হেভেন"
                  value={messName}
                  onChangeText={setMessName}
                  required={true}
                />

                <Input
                  label="মেসের ঠিকানা"
                  placeholder="বাড়ি ৪২, রোড ৯/এ, ধানমন্ডি, ঢাকা"
                  value={messAddress}
                  onChangeText={setMessAddress}
                  required={false}
                />

                <View style={styles.row}>
                  <Input
                    label="ম্যানেজারের রুম নম্বর"
                    placeholder="Room 101"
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
                  label="ম্যানেজারের মাসিক সিট ভাড়া (BDT)"
                  placeholder="6000"
                  keyboardType="numeric"
                  value={monthlyRent}
                  onChangeText={setMonthlyRent}
                  required={true}
                />

                <Button
                  title="মেস তৈরি ও ম্যানেজার চালু করুন ➔"
                  variant="primary"
                  size="lg"
                  isLoading={isSubmitting}
                  style={{ marginTop: 16 }}
                  onPress={handleRegisterManager}
                />
              </Card>
            )}

            {/* TAB: Password Reset */}
            {activeTab === 'reset_pass' && (
              <Card style={styles.formCard}>
                <View style={{ alignItems: 'center', marginBottom: 14 }}>
                  <Ionicons name="key" size={44} color="#D97706" />
                  <Text style={[styles.formHeading, { color: '#D97706', marginTop: 8 }]}>পাসওয়ার্ড রিসেট করুন</Text>
                  <Text style={[styles.formSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                    আপনার নিবন্ধিত ইমেইল দিয়ে সহজেই নতুন পাসওয়ার্ড সেট করুন
                  </Text>
                </View>

                <Input
                  label="নিবন্ধিত ইমেইল এড্রেস"
                  placeholder="your-email@example.com"
                  keyboardType="email-address"
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  required={true}
                />

                <Input
                  label="নতুন পাসওয়ার্ড"
                  placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                  secureTextEntry={!showResetPass}
                  value={resetNewPassword}
                  onChangeText={setResetNewPassword}
                  required={true}
                  rightIcon={
                    <TouchableOpacity onPress={() => setShowResetPass(!showResetPass)}>
                      <Ionicons
                        name={showResetPass ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  }
                />

                <Input
                  label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
                  placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                  secureTextEntry={!showResetPass}
                  value={resetConfirmPassword}
                  onChangeText={setResetConfirmPassword}
                  required={true}
                />

                <Button
                  title="পাসওয়ার্ড আপডেট করুন ➔"
                  variant="primary"
                  size="lg"
                  isLoading={isResettingPass}
                  style={{ marginTop: 14, backgroundColor: '#D97706' }}
                  onPress={handleResetPassword}
                />

                <TouchableOpacity
                  onPress={() => setActiveTab('login')}
                  style={{ marginTop: 16, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '700' }}>
                    ➔ লগইনে ফিরে যান
                  </Text>
                </TouchableOpacity>
              </Card>
            )}


          </ScrollView>
        </KeyboardAvoidingView>
      </ResponsiveContainer>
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
  tabBarContainer: {
    borderBottomWidth: 1,
  },
  tabScrollContent: {
    paddingHorizontal: 8,
    flexDirection: 'row',
  },
  tabBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 13, fontWeight: '700' },
  content: {
    padding: 16,
    paddingBottom: 60, // Samsung S21 FE safe space
  },
  qrJoinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 14,
  },
  qrJoinTitle: { fontSize: 13, fontWeight: '700' },
  qrJoinSub: { fontSize: 11, marginTop: 2 },
  formCard: { padding: 16 },
  formHeading: { fontSize: 16, fontWeight: '800' },
  formSub: { fontSize: 11, marginTop: 2, marginBottom: 12 },
  sectionTitle: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10 },
  quickFillSection: {
    marginBottom: 10,
    paddingVertical: 6,
  },
  quickFillHeader: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  quickFillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  roleSwitchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    marginVertical: 6,
  },
  roleTitle: { fontSize: 14, fontWeight: '700' },
  roleDesc: { fontSize: 11, marginTop: 4, paddingRight: 8 },
  brandingHeader: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 6,
  },
  logoImage: {
    width: 64,
    height: 64,
    borderRadius: 16,
    marginBottom: 6,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  brandTagline: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },
});
