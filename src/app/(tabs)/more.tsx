/**
 * MessMate More & Settings Screen
 * Member Directory, QR Mess Invite, PDF Reports, AI Assistant, Theme, Language, and Developer Attribution
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { useI18nStore } from '../../stores/i18n-store';
import { useAuthStore } from '../../stores/auth-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Header } from '../../components/ui/Header';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { authService } from '../../services/auth-service';
import { showToast } from '../../stores/toast-store';

export default function MoreScreen() {
  const { colors, mode, toggleMode } = useThemeStore();
  const { t, language, toggleLanguage } = useI18nStore();
  const { user, logout } = useAuthStore();
  const { activeMess, activeMembership } = useMessStore();

  const isManagerOrOwner =
    activeMembership?.role === 'manager' || activeMembership?.role === 'owner';

  // Password Change State
  const [showPassModal, setShowPassModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  const handleChangePassword = async () => {
    if (!newPassword.trim()) {
      showToast('অনুগ্রহ করে নতুন পাসওয়ার্ড লিখুন', 'warning');
      return;
    }
    if (newPassword.length < 6) {
      showToast('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('উভয় পাসওয়ার্ড হুবহু এক হতে হবে!', 'error');
      return;
    }

    const email = user?.email || 'rocky@messmate.com';
    setIsUpdatingPass(true);
    const res = await authService.resetPassword(email, newPassword.trim());
    setIsUpdatingPass(false);

    if (res.success) {
      setShowPassModal(false);
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert(
        'পাসওয়ার্ড আপডেট সফল!',
        `আপনার নতুন পাসওয়ার্ড সফলভাবে সংরক্ষিত হয়েছে। পরবর্তী লগইনে এই পাসওয়ার্ডটি ব্যবহার করুন।`
      );
    }
  };

  const openDeveloperWebsite = () => {
    Linking.openURL('https://mdrockyislam.vercel.app').catch(() => {
      Alert.alert('Error', 'Unable to open website in external browser.');
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        onNotificationPress={() => router.push('/modals/notifications')}
        onMessPress={() => {}}
      />

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* User Profile Card */}
          <Card style={styles.profileCard}>
            <View style={styles.profileRow}>
              <View style={[styles.avatar, { backgroundColor: colors.badgeBg }]}>
                <Text style={[styles.avatarText, { color: colors.primary }]}>
                  {user?.full_name?.charAt(0) || 'R'}
                </Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12, minWidth: 140 }}>
                <Text style={[styles.profileName, { color: colors.text }]}>{user?.full_name || 'Md Rocky Islam'}</Text>
                <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>{user?.email || 'rocky@messmate.com'}</Text>
                <Badge
                  label={`${activeMembership?.role.toUpperCase() || 'OWNER'} • ${activeMembership?.room_number || 'Room 301'}`}
                  variant="primary"
                  style={{ marginTop: 4 }}
                />
              </View>
              <Button
                title="অ্যাকাউন্ট / মেস"
                size="sm"
                variant="outline"
                onPress={() => router.push('/modals/auth')}
              />
            </View>
          </Card>

          {/* Member & Mess Management Group */}
          <Text style={[styles.groupTitle, { color: colors.text }]}>মেম্বার ও মেস পরিচালনা (Management)</Text>
          <Card style={{ padding: 4 }}>
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push('/modals/members-management')}
            >
              <Ionicons name="people" size={20} color={colors.primary} style={styles.menuIcon} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>মেম্বার ম্যানেজমেন্ট</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>সদস্য যোগ, অপসারণ, রোল পরিবর্তন ও মেস ত্যাগ</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => router.push('/modals/mess-settings')}
            >
              <Ionicons name="settings-sharp" size={20} color="#0D9488" style={styles.menuIcon} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>মেস সেটিংস ও ডেডলাইন পলিসি</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>মিল বুকিং ডেডলাইন, মিল ইউনিট ও খরচ নীতি</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => setShowPassModal(true)}
            >
              <Ionicons name="key" size={20} color="#D97706" style={styles.menuIcon} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>পাসওয়ার্ড পরিবর্তন ও রিসেট</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>আপনার বর্তমান অ্যাকাউন্টের লগইন পাসওয়ার্ড আপডেট করুন</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {isManagerOrOwner && (
              <TouchableOpacity
                style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
                onPress={() => router.push('/modals/override-meal')}
              >
                <Ionicons name="shield-checkmark" size={20} color="#EA580C" style={styles.menuIcon} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuTitle, { color: colors.text }]}>মিল ওভাররাইড ও অডিট ট্রেইল</Text>
                  <Text style={[styles.menuSub, { color: colors.textSecondary }]}>লক মিলের জরুরি পরিবর্তন এবং অডিট লগ</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </Card>

          {/* Feature Tools Group */}
          <Text style={[styles.groupTitle, { color: colors.text, marginTop: 14 }]}>স্মার্ট টুলস ও সার্ভিসেস</Text>
          <Card style={{ padding: 4 }}>
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push('/modals/ai-assistant')}
            >
              <Ionicons name="sparkles" size={20} color="#0284C7" style={styles.menuIcon} />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.aiAssistant}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => router.push('/modals/receipt-scanner')}
            >
              <Ionicons name="camera" size={20} color="#D97706" style={styles.menuIcon} />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.receiptScanner} & ভয়েস এন্ট্রি</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => router.push('/modals/reports-export')}
            >
              <Ionicons name="document-text" size={20} color={colors.primary} style={styles.menuIcon} />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.reports}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => router.push('/modals/qr-invite')}
            >
              <Ionicons name="qr-code" size={20} color="#7C3AED" style={styles.menuIcon} />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.qrInvite}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={() => router.push('/modals/qr-scan')}
            >
              <Ionicons name="scan-circle" size={20} color="#059669" style={styles.menuIcon} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>কিউআর স্ক্যান করে মেসে যোগ দিন</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>নতুন মেসে যুক্ত হতে কিউআর স্ক্যান বা কোড লিখুন</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </Card>

          {/* Preferences Group */}
          <Text style={[styles.groupTitle, { color: colors.text, marginTop: 14 }]}>অ্যাপ সেটিংস</Text>
          <Card style={{ padding: 4 }}>
            <TouchableOpacity style={styles.menuRow} onPress={toggleLanguage}>
              <Ionicons name="globe-outline" size={20} color={colors.text} style={styles.menuIcon} />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.language}</Text>
              <Badge label={language === 'bn' ? 'বাংলা' : 'English'} variant="primary" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: colors.border }]}
              onPress={toggleMode}
            >
              <Ionicons
                name={mode === 'dark' ? 'moon' : 'sunny'}
                size={20}
                color={colors.text}
                style={styles.menuIcon}
              />
              <Text style={[styles.menuTitle, { color: colors.text }]}>{t.settings.theme}</Text>
              <Badge label={mode.toUpperCase()} variant="neutral" />
            </TouchableOpacity>
          </Card>

          {/* Developer Attribution Card (Mandatory Requirement) */}
          <Text style={[styles.groupTitle, { color: colors.text, marginTop: 14 }]}>ডেভেলপার ও পরিচিতি</Text>
          <Card style={[styles.devCard, { borderColor: colors.primary, borderWidth: 1 }]}>
            <View style={styles.devRow}>
              <Ionicons name="code-slash" size={24} color={colors.primary} />
              <View style={{ flex: 1, marginLeft: 12, minWidth: 140 }}>
                <Text style={[styles.devLabel, { color: colors.textSecondary }]}>Application Developer & Creator</Text>
                <Text style={[styles.devName, { color: colors.text }]}>Md Rocky Islam</Text>
                <TouchableOpacity onPress={openDeveloperWebsite} style={styles.webLink}>
                  <Ionicons name="open-outline" size={14} color={colors.primary} style={{ marginRight: 4 }} />
                  <Text style={[styles.webText, { color: colors.primary }]}>https://mdrockyislam.vercel.app</Text>
                </TouchableOpacity>
              </View>
            </View>
            <Button
              title="ডেভেলপার ওয়েবসাইট দেখুন ➔"
              size="sm"
              variant="outline"
              style={{ marginTop: 10 }}
              onPress={openDeveloperWebsite}
            />
          </Card>

          {/* About MessMate Modal Link */}
          <TouchableOpacity
            style={styles.aboutRow}
            onPress={() => router.push('/modals/about-developer')}
          >
            <Text style={[styles.aboutText, { color: colors.textSecondary }]}>MessMate v1.0.0 Production Release • About & Credits</Text>
          </TouchableOpacity>

          {/* Logout Button */}
          <Button
            title={t.settings.logout}
            variant="danger"
            style={{ marginTop: 12, marginBottom: 30 }}
            onPress={logout}
          />
        </ScrollView>
      </ResponsiveContainer>

      {/* Password Change / Reset Modal */}
      <Modal
        visible={showPassModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowPassModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Card style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="key" size={22} color={colors.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>পাসওয়ার্ড পরিবর্তন</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPassModal(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
              অ্যাকাউন্ট: <Text style={{ fontWeight: '700', color: colors.text }}>{user?.email || 'rocky@messmate.com'}</Text>
            </Text>

            <Input
              label="নতুন পাসওয়ার্ড"
              placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
              required={true}
            />

            <Input
              label="নতুন পাসওয়ার্ড নিশ্চিত করুন"
              placeholder="পুনরায় পাসওয়ার্ড লিখুন"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              required={true}
            />

            <Button
              title="পাসওয়ার্ড সংরক্ষণ করুন ➔"
              variant="primary"
              size="lg"
              isLoading={isUpdatingPass}
              style={{ marginTop: 14 }}
              onPress={handleChangePassword}
            />

            <Button
              title="বাতিল"
              variant="outline"
              size="sm"
              style={{ marginTop: 8 }}
              onPress={() => setShowPassModal(false)}
            />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  profileCard: { padding: 14, marginBottom: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '800' },
  profileName: { fontSize: 16, fontWeight: '700' },
  profileEmail: { fontSize: 12, marginTop: 1 },
  groupTitle: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  menuRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  menuIcon: { marginRight: 12 },
  menuTitle: { fontSize: 14, fontWeight: '600' },
  menuSub: { fontSize: 11, marginTop: 2 },
  devCard: { padding: 14, marginTop: 4 },
  devRow: { flexDirection: 'row', alignItems: 'center' },
  devLabel: { fontSize: 11, textTransform: 'uppercase', fontWeight: '700' },
  devName: { fontSize: 16, fontWeight: '800', marginVertical: 2 },
  webLink: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  webText: { fontSize: 12, fontWeight: '600', textDecorationLine: 'underline' },
  aboutRow: { alignItems: 'center', paddingVertical: 12 },
  aboutText: { fontSize: 11 },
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
