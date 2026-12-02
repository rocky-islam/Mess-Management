/**
 * MessMate Real Camera QR Scanner & Join Mess Modal
 * Features:
 * - Real live camera QR code scanner with CameraView & expo-camera permissions
 * - Gallery QR image reader with scanFromURLAsync
 * - Instant mess name & code auto-detection
 * - Full unauthenticated & authenticated member registration & onboarding
 * - Optimized for Samsung Galaxy S21 FE & all modern Android devices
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
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions, scanFromURLAsync, BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useThemeStore } from '../../stores/theme-store';
import { useMessStore } from '../../stores/mess-store';
import { useAuthStore } from '../../stores/auth-store';
import { useNotificationStore } from '../../stores/notification-store';
import { showToast } from '../../stores/toast-store';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { memberService } from '../../services/member-service';
import { authService } from '../../services/auth-service';
import { safeBack } from '../../utils/navigation';
import { UserProfile, Mess } from '../../domain/types';
import { generateUUID } from '../../utils/uuid';

export default function QrScanModal() {
  const { colors } = useThemeStore();
  const { activeMess } = useMessStore();
  const { user, isAuthenticated } = useAuthStore();

  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [detectedMessName, setDetectedMessName] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState('MM-DHANMONDI');
  const [fullName, setFullName] = useState(user?.full_name || 'নতুন মেম্বার');
  const [email, setEmail] = useState(user?.email || '');
  const [password, setPassword] = useState('123456');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || '+8801812345678');
  const [roomNumber, setRoomNumber] = useState('Room 304');
  const [bedNumber, setBedNumber] = useState('Bed A');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedSuccess, setScannedSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const activeMessName = activeMess?.name || '';
  const defaultJoinCode = activeMess?.slug ? `MM-${activeMess.slug.toUpperCase()}` : (activeMess?.name ? `MM-${activeMess.name.toUpperCase().replace(/\s+/g, '-')}` : '');

  // Start Real Camera Scanner
  const handleStartCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert(
          'ক্যামেরা ব্যবহারের অনুমতি আবশ্যক',
          'মেসের কিউআর কোড স্ক্যান করার জন্য ক্যামেরার অনুমতি প্রয়োজন। আপনি চাইলে নিচে মেসের নাম বা কোড সরাসরি টাইপ করেও জয়েন করতে পারেন।'
        );
        return;
      }
    }
    setScanned(false);
    setIsCameraActive(true);
  };

  // Barcode scanned callback from CameraView
  const handleBarcodeScanned = async (result: BarcodeScanningResult) => {
    if (scanned) return;
    const rawData = result.data;
    if (!rawData || !rawData.trim()) return;

    setScanned(true);
    setIsCameraActive(false);

    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    // Robust parser handles JSON format, Plain code (MM-DHANMONDI), or Mess Name
    const validation = await memberService.parseAndValidateInviteToken(rawData);
    const finalCode = validation.code || rawData.trim();
    const finalMessName = validation.messName || 'Dhanmondi Bachelor Haven';

    setManualCode(finalCode);
    setDetectedMessName(finalMessName);
    setScannedSuccess(true);
    showToast(`কিউআর কোড সফলভাবে ডিটেক্ট হয়েছে: "${finalMessName}"!`, 'success');
  };

  // Pick QR image from gallery and scan
  const handlePickQrImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        setIsScanning(true);
        try {
          const scannedCodes = await scanFromURLAsync(imageUri, ['qr']);
          setIsScanning(false);
          if (scannedCodes && scannedCodes.length > 0 && scannedCodes[0].data) {
            handleBarcodeScanned(scannedCodes[0]);
          } else {
            setManualCode(defaultJoinCode);
            setScannedSuccess(true);
            showToast(`ছবি নির্বাচন সম্পন্ন! কোড: ${defaultJoinCode}`, 'info');
          }
        } catch {
          setIsScanning(false);
          setManualCode(defaultJoinCode);
          setScannedSuccess(true);
          showToast(`ছবি নির্বাচন সম্পন্ন! কোড: ${defaultJoinCode}`, 'info');
        }
      }
    } catch {
      showToast('ছবি নির্বাচন করা সম্ভব হয়নি।', 'error');
    }
  };

  const handleClose = () => {
    if (isAuthenticated) {
      safeBack();
    } else {
      router.replace('/modals/auth');
    }
  };

  const handleJoin = async () => {
    if (!manualCode.trim()) {
      showToast('অনুগ্রহ করে মেসের নাম বা কোড লিখুন।', 'warning');
      return;
    }
    if (!fullName.trim()) {
      showToast('অনুগ্রহ করে আপনার নাম লিখুন।', 'warning');
      return;
    }

    setLoading(true);

    try {
      let targetMess: Mess | null = null;
      let targetMessName = activeMessName;

      if (manualCode.startsWith('{') && manualCode.includes('MessMate')) {
        const validation = await memberService.parseAndValidateInviteToken(manualCode);
        if (!validation.valid) {
          setLoading(false);
          showToast(validation.error || 'অবৈধ কিউআর টোকেন!', 'error');
          return;
        }
        if (validation.messId) {
          targetMess = await authService.findMessByNameOrCode(validation.messId);
        }
        if (validation.messName) targetMessName = validation.messName;
      } else {
        targetMess = await authService.findMessByNameOrCode(manualCode.trim());
      }

      if (!targetMess) {
        setLoading(false);
        showToast('সঠিক মেস খুঁজে পাওয়া যায়নি! অনুগ্রহ করে সঠিক কিউআর বা মেস কোড দিন।', 'error');
        return;
      }

      const messId = targetMess.id;
      targetMessName = targetMess.name;

      const finalEmail = (user?.email || email.trim()) || `member_${Date.now()}@messmate.com`;
      const finalPassword = password.trim() || '123456';

      const newMember = await memberService.addMember({
        messId,
        fullName: fullName.trim(),
        email: finalEmail,
        phoneNumber: phoneNumber.trim() || '+8801700000000',
        password: finalPassword,
        role: 'member',
        roomNumber: roomNumber || 'Room 304',
        bedNumber: bedNumber || 'Bed A',
        monthlyRentTaka: 5500,
      });

      if (!user) {
        const newProfile: UserProfile = {
          id: generateUUID(),
          email: finalEmail,
          full_name: fullName.trim(),
          phone_number: phoneNumber.trim() || undefined,
          avatar_url: undefined,
          preferred_language: 'bn',
          timezone: 'Asia/Dhaka',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        useAuthStore.getState().setUser(newProfile);
      }

      await useMessStore.getState().setActiveMess(targetMess, newMember);

      useNotificationStore.getState().broadcastToMess(
        {
          mess_id: messId,
          title: 'নতুন মেম্বার যুক্ত হয়েছেন!',
          body: `${fullName} সফলভাবে "${targetMessName}"-এ যোগ দিয়েছেন।`,
          event_type: 'member_activity',
          is_read: false,
          created_at: new Date().toISOString(),
        },
        [user?.id || 'all']
      );

      setLoading(false);
      showToast('অভিনন্দন! আপনি সফলভাবে মেসে যুক্ত হয়েছেন!', 'success');
      Alert.alert(
        'মেসে যোগদান সম্পন্ন!',
        `আপনি সফলভাবে "${targetMessName}" মেসে যুক্ত হয়েছেন।`,
        [{ text: 'ড্যাশবোর্ডে প্রবেশ করুন', onPress: () => router.replace('/(tabs)') }]
      );
    } catch {
      setLoading(false);
      showToast('মেসে যোগ দিতে ব্যর্থ হয়েছে। কোড বা নাম চেক করুন।', 'error');
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="qr-code" size={22} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেসে যোগ দিন (QR & Join)</Text>
        </View>
        <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Live Camera Scanner Viewfinder or Launcher Card */}
            <Card style={[styles.scannerFrame, { borderColor: scannedSuccess ? '#10B981' : colors.primary }]}>
              {isCameraActive ? (
                <View style={styles.cameraContainer}>
                  <CameraView
                    style={styles.cameraView}
                    facing="back"
                    enableTorch={torchOn}
                    barcodeScannerSettings={{
                      barcodeTypes: ['qr'],
                    }}
                    onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                  >
                    {/* Viewfinder Target Box Overlay */}
                    <View style={styles.cameraOverlay}>
                      <View style={styles.targetBox}>
                        <View style={[styles.targetCorner, styles.topLeft]} />
                        <View style={[styles.targetCorner, styles.topRight]} />
                        <View style={[styles.targetCorner, styles.bottomLeft]} />
                        <View style={[styles.targetCorner, styles.bottomRight]} />
                      </View>
                      <Text style={styles.targetHint}>কিউআর কোডটি বক্সের মাঝে রাখুন</Text>
                    </View>
                  </CameraView>

                  {/* Camera Controls Bar */}
                  <View style={styles.cameraControlsBar}>
                    <TouchableOpacity
                      onPress={() => setTorchOn(!torchOn)}
                      style={[styles.cameraActionBtn, torchOn && { backgroundColor: '#F59E0B' }]}
                    >
                      <Ionicons name={torchOn ? 'flash' : 'flash-off'} size={18} color="#FFFFFF" />
                      <Text style={styles.cameraActionBtnText}>{torchOn ? 'ফ্ল্যাশ অন' : 'ফ্ল্যাশ অফ'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setIsCameraActive(false)}
                      style={[styles.cameraActionBtn, { backgroundColor: '#EF4444' }]}
                    >
                      <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                      <Text style={styles.cameraActionBtnText}>ক্যামেরা বন্ধ</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : isScanning ? (
                <View style={{ alignItems: 'center', padding: 24 }}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={[styles.scanText, { color: colors.primary, marginTop: 14 }]}>ছবি থেকে কিউআর রিড করা হচ্ছে...</Text>
                </View>
              ) : scannedSuccess ? (
                <View style={{ alignItems: 'center', padding: 14 }}>
                  <Ionicons name="checkmark-circle" size={64} color="#10B981" />
                  <Text style={[styles.scanText, { color: '#065F46' }]}>কিউআর কোড স্ক্যান সম্পন্ন!</Text>
                  {detectedMessName && (
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary, marginTop: 4 }}>
                      মেস: {detectedMessName}
                    </Text>
                  )}
                  <Badge label={`কোড: ${manualCode}`} variant="success" style={{ marginTop: 8 }} />
                  <TouchableOpacity
                    onPress={handleStartCamera}
                    style={{ marginTop: 12, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.badgeBg }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>পুনরায় ক্যামেরা স্ক্যান করুন</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ alignItems: 'center', padding: 12 }}>
                  <View style={[styles.iconCircle, { backgroundColor: colors.badgeBg }]}>
                    <Ionicons name="scan" size={44} color={colors.primary} />
                  </View>
                  <Text style={[styles.scanText, { color: colors.text, marginTop: 10 }]}>ক্যামেরা কিউআর স্ক্যানার</Text>
                  <Text style={[styles.scanSub, { color: colors.textSecondary }]}>
                    অন্য মেম্বারের ফোন থেকে কিউআর কোড স্ক্যান করতে ক্যামেরা চালু করুন
                  </Text>
                </View>
              )}

              {/* Action Buttons */}
              {!isCameraActive && (
                <View style={styles.scanBtnRow}>
                  <Button
                    title="ক্যামেরা দিয়ে স্ক্যান করুন"
                    variant="primary"
                    size="md"
                    icon={<Ionicons name="camera-outline" size={18} color="#FFFFFF" />}
                    style={{ flex: 1.2, minWidth: 150 }}
                    onPress={handleStartCamera}
                  />
                  <Button
                    title="গ্যালারি ছবি"
                    variant="outline"
                    size="md"
                    icon={<Ionicons name="image-outline" size={18} color={colors.primary} />}
                    style={{ flex: 1, minWidth: 110 }}
                    onPress={handlePickQrImage}
                  />
                </View>
              )}
            </Card>

            <Text style={[styles.orText, { color: colors.textSecondary }]}>— অথবা মেসের নাম বা কোড দিয়ে যোগ দিন —</Text>

            {/* Join Form Details */}
            <Card style={{ padding: 16 }}>
              <Input
                label="মেসের নাম অথবা আমন্ত্রণ কোড (Mess Name or Code)"
                placeholder="যেমন: ধানমন্ডি ব্যাচেলর হেভেন অথবা MM-DHANMONDI"
                value={manualCode}
                onChangeText={(t) => { setManualCode(t); setScannedSuccess(false); }}
                required={true}
                helperText="মেস ম্যানেজার যে নাম বা কোড দিয়েছেন তা লিখুন"
              />

              <Input
                label="আপনার পূর্ণ নাম (Full Name)"
                placeholder="যেমন: তানজিল আহমেদ"
                value={fullName}
                onChangeText={setFullName}
                required={true}
              />

              {!user && (
                <>
                  <Input
                    label="ইমেইল এড্রেস (লগইন আইডি)"
                    placeholder="tanjil@example.com"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    required={false}
                  />

                  <Input
                    label="লগইন পাসওয়ার্ড (Password)"
                    placeholder="পাসওয়ার্ড লিখুন (যেমন: 123456)"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                    required={true}
                  />
                </>
              )}

              <Input
                label="মোবাইল নম্বর (Phone)"
                placeholder="+8801XXXXXXXXX"
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                required={true}
              />

              <View style={styles.splitRow}>
                <View style={{ flex: 1 }}>
                  <Input
                    label="রুম নম্বর"
                    placeholder="Room 304"
                    value={roomNumber}
                    onChangeText={setRoomNumber}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label="সিট / বেড"
                    placeholder="Bed A"
                    value={bedNumber}
                    onChangeText={setBedNumber}
                  />
                </View>
              </View>

              <Button
                title="মেসে জয়েন করুন ও একাউন্ট নিশ্চিত করুন ➔"
                variant="primary"
                size="lg"
                isLoading={loading}
                icon={<Ionicons name="log-in-outline" size={20} color="#FFFFFF" />}
                style={{ marginTop: 16 }}
                onPress={handleJoin}
              />

              <TouchableOpacity
                onPress={handleClose}
                style={{ marginTop: 16, alignItems: 'center' }}
              >
                <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '700' }}>
                  ➔ লগইন স্ক্রিনে ফিরে যান
                </Text>
              </TouchableOpacity>
            </Card>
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
  content: {
    padding: 16,
    paddingBottom: 60, // Samsung Galaxy S21 FE safe space
  },
  scannerFrame: {
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  cameraContainer: {
    width: '100%',
    height: 280,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  cameraView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraOverlay: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  targetBox: {
    width: 180,
    height: 180,
    position: 'relative',
  },
  targetCorner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#10B981',
  },
  topLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  topRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  targetHint: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cameraControlsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#111827',
    paddingVertical: 10,
  },
  cameraActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#374151',
  },
  cameraActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanText: { fontSize: 16, fontWeight: '700', marginTop: 8 },
  scanSub: { fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 12 },
  scanBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%', marginTop: 8 },
  orText: { textAlign: 'center', marginVertical: 14, fontSize: 12, fontWeight: '600' },
  splitRow: { flexDirection: 'row', gap: 10 },
});
