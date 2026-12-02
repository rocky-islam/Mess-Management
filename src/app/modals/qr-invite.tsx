/**
 * MessMate QR Invitation Generator Modal
 * Generates secure, expiring QR invitation for instant mess onboarding.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { memberService } from '../../services/member-service';
import { showToast } from '../../stores/toast-store';
import { safeBack } from '../../utils/navigation';

export default function QrInviteModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();

  const joinCode = activeMess?.slug
    ? `MM-${activeMess.slug.toUpperCase()}`
    : (activeMess?.name ? `MM-${activeMess.name.toUpperCase().replace(/\s+/g, '-')}` : 'MM-MESS');

  const qrPayload = useMemo(() => {
    return memberService.generateQrInvitationPayload(
      activeMess?.id || '',
      activeMess?.name || 'MessMate',
      joinCode
    );
  }, [activeMess, joinCode]);

  const handleCopyCode = async () => {
    try {
      await Clipboard.setStringAsync(joinCode);
      showToast(`মেস জয়েন কোড (${joinCode}) ক্লিপবোর্ডে কপি হয়েছে!`, 'success');
    } catch {
      showToast('কপি করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleCopyFullPayload = async () => {
    try {
      await Clipboard.setStringAsync(qrPayload);
      showToast('সম্পূর্ণ কিউআর ইনভাইটেশন লিংক কপি হয়েছে!', 'success');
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
    } catch {
      // ignore
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>মেস কিউআর আমন্ত্রণ (QR Invite)</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          নতুন রুমমেট বা মেম্বারদের এই কিউআর কোডটি স্ক্যান করতে বলুন অথবা কোডটি কপি করে পাঠান।
        </Text>

        <Card style={styles.qrCard}>
          <Text style={[styles.messName, { color: colors.primary }]}>{activeMess?.name || 'MessMate'}</Text>
          <Text style={[styles.messAddress, { color: colors.textSecondary }]}>
            {activeMess?.address || 'House 42, Road 9/A, Dhanmondi, Dhaka'}
          </Text>

          <View style={styles.qrWrapper}>
            <QRCode value={qrPayload} size={220} color={colors.primaryDark} backgroundColor="#FFFFFF" />
          </View>

          {/* Join Code Highlight Box */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleCopyCode}
            style={[styles.codeBox, { backgroundColor: colors.surface, borderColor: colors.primary }]}
          >
            <View>
              <Text style={[styles.codeBoxSub, { color: colors.textSecondary }]}>মেস জয়েন কোড (ট্যাপ করে কপি করুন):</Text>
              <Text style={[styles.codeBoxCode, { color: colors.primary }]}>{joinCode}</Text>
            </View>
            <Ionicons name="copy-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        </Card>

        <View style={styles.btnRow}>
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
            title="QR স্ক্যান"
            variant="primary"
            size="md"
            icon={<Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />}
            style={{ flex: 1, minWidth: 95 }}
            onPress={() => router.push('/modals/qr-scan')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  closeBtn: { padding: 4 },
  content: { padding: 20, alignItems: 'center' },
  sub: { fontSize: 13, textAlign: 'center', marginBottom: 16 },
  qrCard: { width: '100%', alignItems: 'center', padding: 20, marginBottom: 20 },
  messName: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  messAddress: { fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  qrWrapper: { padding: 14, backgroundColor: '#FFFFFF', borderRadius: 16, elevation: 3, marginBottom: 16 },
  codeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: 12, borderRadius: 10, borderWidth: 1.5 },
  codeBoxSub: { fontSize: 11, fontWeight: '600' },
  codeBoxCode: { fontSize: 18, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%' },
});
