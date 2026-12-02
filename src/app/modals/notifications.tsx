/**
 * MessMate Realtime Notification Center Modal
 * Full transparency feed for manager overrides, new expenses, and deadline alerts.
 * Features customizable audible notification sound preferences and instant sound preview.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { safeBack } from '../../utils/navigation';
import { useThemeStore } from '../../stores/theme-store';
import { useNotificationStore } from '../../stores/notification-store';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ResponsiveContainer } from '../../components/ui/ResponsiveContainer';
import { showToast } from '../../stores/toast-store';
import {
  SOUND_OPTIONS,
  NotificationSoundType,
  getNotificationSoundPreference,
  setNotificationSoundPreference,
  playTone,
} from '../../utils/sound';

export default function NotificationsModal() {
  const { colors } = useThemeStore();
  const { notifications, markAsRead, markAllAsRead } = useNotificationStore();
  const [selectedSound, setSelectedSound] = useState<NotificationSoundType>('bell');
  const [isPlayingTest, setIsPlayingTest] = useState(false);

  useEffect(() => {
    getNotificationSoundPreference().then((sound) => {
      setSelectedSound(sound);
    });
  }, []);

  const handleSelectSound = async (soundId: NotificationSoundType) => {
    setSelectedSound(soundId);
    await setNotificationSoundPreference(soundId);
    await playTone(soundId);
    const opt = SOUND_OPTIONS.find((s) => s.id === soundId);
    showToast(`নোটিফিকেশন সাউন্ড "${opt?.title || soundId}" সংরক্ষিত হয়েছে!`, 'success');
  };

  const handleTestSound = async () => {
    setIsPlayingTest(true);
    await playTone(selectedSound);
    setTimeout(() => setIsPlayingTest(false), 500);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="notifications" size={22} color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>মেস নোটিফিকেশন সেন্টার</Text>
        </View>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ResponsiveContainer>
        <ScrollView contentContainerStyle={styles.content}>
          {/* Notification Sound Settings Card */}
          <Card style={[styles.soundSettingsCard, { borderColor: colors.primary, borderWidth: 1 }]}>
            <View style={styles.soundHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="volume-high" size={20} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.soundSectionTitle, { color: colors.text }]}>
                  নোটিফিকেশন সাউন্ড সেটিংস (Notification Alert Sound)
                </Text>
              </View>
              <Button
                title={isPlayingTest ? 'বাজছে...' : 'টেস্ট করুন'}
                size="sm"
                variant="outline"
                icon={<Ionicons name="play" size={13} color={colors.primary} />}
                onPress={handleTestSound}
              />
            </View>
            <Text style={[styles.soundSectionSub, { color: colors.textSecondary }]}>
              মেসে যেকেউ কোনো পরিবর্তন (বাজার খরচ, মিল, দায়িত্ব) করলে সাথে সাথে আপনার ফোনে এই রিংটোন বাজবে:
            </Text>

            <View style={styles.soundOptionsGrid}>
              {SOUND_OPTIONS.map((opt) => {
                const isSelected = selectedSound === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.soundChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surface,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectSound(opt.id)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={16}
                      color={isSelected ? '#FFFFFF' : colors.text}
                      style={{ marginRight: 6 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.soundChipTitle,
                          { color: isSelected ? '#FFFFFF' : colors.text, fontWeight: '700' },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.title}
                      </Text>
                      <Text
                        style={[
                          styles.soundChipDesc,
                          { color: isSelected ? '#F3F4F6' : colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.description}
                      </Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" style={{ marginLeft: 4 }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Notifications Feed Header */}
          <View style={styles.topActions}>
            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              মেসের পরিবর্তন ও আপডেট ({notifications.length}টি)
            </Text>
            {notifications.length > 0 && (
              <TouchableOpacity onPress={markAllAsRead}>
                <Text style={[styles.markAllText, { color: colors.primary }]}>সব পড়া হয়েছে হিসেবে চিহ্নিত করুন</Text>
              </TouchableOpacity>
            )}
          </View>

          {notifications.length === 0 ? (
            <Card style={{ padding: 24, alignItems: 'center' }}>
              <Ionicons name="notifications-off-outline" size={36} color={colors.textSecondary} style={{ marginBottom: 6 }} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>কোনো নতুন নোটিফিকেশন নেই</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
                মেসের সব আপডেট ও অ্যাক্টিভিটি এখানে রিয়েল-টাইমে প্রদর্শিত হবে
              </Text>
            </Card>
          ) : (
            notifications.map((n) => (
              <TouchableOpacity key={n.id} activeOpacity={0.8} onPress={() => markAsRead(n.id)}>
                <Card
                  style={[
                    styles.notifCard,
                    {
                      backgroundColor: n.is_read ? colors.card : colors.surface,
                      borderLeftColor:
                        n.event_type === 'meal_override'
                          ? '#F59E0B'
                          : n.event_type === 'expense_updated'
                          ? '#10B981'
                          : colors.primary,
                      borderLeftWidth: 4,
                    },
                  ]}
                >
                  <View style={styles.notifHeader}>
                    <Text style={[styles.notifTitle, { color: colors.text }]}>{n.title}</Text>
                    {!n.is_read && <Badge label="NEW" variant="warning" />}
                  </View>
                  <Text style={[styles.notifBody, { color: colors.text }]}>{n.body}</Text>
                  <View style={styles.notifFooter}>
                    <Text style={[styles.notifTime, { color: colors.textSecondary }]}>
                      {new Date(n.created_at).toLocaleString('bn-BD', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </Text>
                    <Badge label="রিয়েল-টাইম" variant="neutral" />
                  </View>
                </Card>
              </TouchableOpacity>
            ))
          )}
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
  soundSettingsCard: { padding: 14, marginBottom: 16 },
  soundHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  soundSectionTitle: { fontSize: 13, fontWeight: '700' },
  soundSectionSub: { fontSize: 11, marginBottom: 12, lineHeight: 16 },
  soundOptionsGrid: { gap: 8 },
  soundChip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  soundChipTitle: { fontSize: 12 },
  soundChipDesc: { fontSize: 10, marginTop: 1 },
  topActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 4 },
  countText: { fontSize: 12 },
  markAllText: { fontSize: 12, fontWeight: '700' },
  notifCard: { padding: 14, marginVertical: 4 },
  notifHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  notifTitle: { fontSize: 14, fontWeight: '700' },
  notifBody: { fontSize: 13, lineHeight: 19, marginBottom: 6 },
  notifFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  notifTime: { fontSize: 11 },
});
