/**
 * MessMate TimePicker Component
 * Designed specifically for setting meal deadlines without manual typing errors.
 * Supports quick presets, Bangla 12-hour / 24-hour formats, steppers, and mandatory indicators.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../stores/theme-store';

interface TimePreset {
  time24: string;
  labelBangla: string;
}

interface TimePickerProps {
  label: string;
  subLabel?: string;
  value: string; // "HH:mm" format (e.g. "22:00")
  onChange: (time24: string) => void;
  period?: 'breakfast' | 'lunch' | 'dinner';
  required?: boolean;
}

const PRESETS_BY_PERIOD: Record<'breakfast' | 'lunch' | 'dinner', TimePreset[]> = {
  breakfast: [
    { time24: '21:00', labelBangla: 'রাত ৯:০০' },
    { time24: '22:00', labelBangla: 'রাত ১০:০০' },
    { time24: '23:00', labelBangla: 'রাত ১১:০০' },
    { time24: '06:00', labelBangla: 'ভোর ৬:০০' },
    { time24: '07:00', labelBangla: 'সকাল ৭:০০' },
    { time24: '08:00', labelBangla: 'সকাল ৮:০০' },
  ],
  lunch: [
    { time24: '08:00', labelBangla: 'সকাল ৮:০০' },
    { time24: '08:30', labelBangla: 'সকাল ৮:৩০' },
    { time24: '09:00', labelBangla: 'সকাল ৯:০০' },
    { time24: '09:30', labelBangla: 'সকাল ৯:৩০' },
    { time24: '10:00', labelBangla: 'সকাল ১০:০০' },
    { time24: '11:00', labelBangla: 'সকাল ১১:০০' },
  ],
  dinner: [
    { time24: '15:00', labelBangla: 'বিকাল ৩:০০' },
    { time24: '16:00', labelBangla: 'বিকাল ৪:০০' },
    { time24: '17:00', labelBangla: 'বিকাল ৫:০০' },
    { time24: '18:00', labelBangla: 'সন্ধ্যা ৬:০০' },
    { time24: '19:00', labelBangla: 'সন্ধ্যা ৭:০০' },
    { time24: '20:00', labelBangla: 'রাত ৮:০০' },
  ],
};

export function format12HourBangla(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr || '0', 10);
  const m = parseInt(mStr || '0', 10);

  const isPM = h >= 12;
  let periodLabel = 'সকাল';
  if (h >= 0 && h < 6) periodLabel = 'রাত';
  else if (h >= 6 && h < 12) periodLabel = 'সকাল';
  else if (h >= 12 && h < 15) periodLabel = 'দুপুর';
  else if (h >= 15 && h < 18) periodLabel = 'বিকাল';
  else if (h >= 18 && h < 20) periodLabel = 'সন্ধ্যা';
  else periodLabel = 'রাত';

  if (h === 0) h = 12;
  else if (h > 12) h -= 12;

  const mFormatted = m < 10 ? `0${m}` : `${m}`;
  const hFormatted = h < 10 ? `0${h}` : `${h}`;

  return `${periodLabel} ${hFormatted}:${mFormatted} ${isPM ? 'PM' : 'AM'}`;
}

export const TimePicker: React.FC<TimePickerProps> = ({
  label,
  subLabel,
  value,
  onChange,
  period = 'lunch',
  required = true,
}) => {
  const { colors } = useThemeStore();
  const [showAdjuster, setShowAdjuster] = useState(false);

  const presets = PRESETS_BY_PERIOD[period] || PRESETS_BY_PERIOD.lunch;

  // Split current value
  const [hStr, mStr] = (value || '09:00').split(':');
  let currentHour = parseInt(hStr || '9', 10);
  let currentMinute = parseInt(mStr || '0', 10);

  const adjustTime = (deltaHours: number, deltaMinutes: number) => {
    let totalMinutes = currentHour * 60 + currentMinute + deltaHours * 60 + deltaMinutes;
    if (totalMinutes < 0) totalMinutes += 24 * 60;
    totalMinutes = totalMinutes % (24 * 60);

    const newH = Math.floor(totalMinutes / 60);
    const newM = totalMinutes % 60;

    const formatted = `${newH < 10 ? '0' + newH : newH}:${newM < 10 ? '0' + newM : newM}`;
    onChange(formatted);
  };

  return (
    <View style={styles.container}>
      {/* Label and Required Badge */}
      <View style={styles.labelRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="time-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        </View>
        {required && (
          <View style={styles.requiredContainer}>
            <Text style={[styles.requiredStar, { color: colors.error }]}>*</Text>
            <Text style={[styles.requiredBadge, { color: colors.error, backgroundColor: '#FEE2E2' }]}>
              আবশ্যক
            </Text>
          </View>
        )}
      </View>

      {subLabel && <Text style={[styles.subLabel, { color: colors.textSecondary }]}>{subLabel}</Text>}

      {/* Main Selected Time Display Card */}
      <View style={[styles.displayCard, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
        <View style={styles.timeInfo}>
          <Text style={[styles.formattedBangla, { color: colors.primary }]}>
            {format12HourBangla(value)}
          </Text>
          <Text style={[styles.rawTime24, { color: colors.textSecondary }]}>
            ২৪ ঘণ্টার ফরম্যাট: <Text style={{ fontWeight: '700', color: colors.text }}>{value}</Text>
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.customToggleBtn, { backgroundColor: showAdjuster ? colors.primary : colors.badgeBg }]}
          onPress={() => setShowAdjuster(!showAdjuster)}
        >
          <Ionicons
            name={showAdjuster ? 'close' : 'options-outline'}
            size={16}
            color={showAdjuster ? '#FFFFFF' : colors.primary}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.customToggleText, { color: showAdjuster ? '#FFFFFF' : colors.primary }]}>
            {showAdjuster ? 'বন্ধ করুন' : 'কাস্টম সময়'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quick Preset Chips */}
      <Text style={[styles.presetTitle, { color: colors.textSecondary }]}>
        দ্রুত নির্বাচনের জন্য ক্লিক করুন:
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroll}>
        {presets.map((p) => {
          const isSelected = p.time24 === value;
          return (
            <TouchableOpacity
              key={p.time24}
              activeOpacity={0.7}
              onPress={() => onChange(p.time24)}
              style={[
                styles.presetChip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.surface,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.presetChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>
                {p.labelBangla}
              </Text>
              <Text
                style={[
                  styles.presetChipSub,
                  { color: isSelected ? '#D1FAE5' : colors.textSecondary },
                ]}
              >
                ({p.time24})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Interactive Time Adjuster (Fine Stepper) */}
      {showAdjuster && (
        <View style={[styles.adjusterBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.adjusterHeader, { color: colors.text }]}>
            ঘণ্টা ও মিনিট পরিবর্তন করুন (১ ক্লিকে সময় সেট):
          </Text>
          <View style={styles.stepperRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.stepBtn, { borderColor: colors.border }]}
              onPress={() => adjustTime(-1, 0)}
            >
              <Ionicons name="remove-circle-outline" size={18} color={colors.primary} />
              <Text style={[styles.stepBtnText, { color: colors.text }]}>-১ ঘণ্টা</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.stepBtn, { borderColor: colors.border }]}
              onPress={() => adjustTime(1, 0)}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={[styles.stepBtnText, { color: colors.text }]}>+১ ঘণ্টা</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.stepBtn, { borderColor: colors.border }]}
              onPress={() => adjustTime(0, -15)}
            >
              <Ionicons name="play-back-outline" size={16} color={colors.primary} />
              <Text style={[styles.stepBtnText, { color: colors.text }]}>-১৫ মি.</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.stepBtn, { borderColor: colors.border }]}
              onPress={() => adjustTime(0, 15)}
            >
              <Ionicons name="play-forward-outline" size={16} color={colors.primary} />
              <Text style={[styles.stepBtnText, { color: colors.text }]}>+১৫ মি.</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  requiredContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requiredStar: {
    fontSize: 14,
    fontWeight: '900',
    marginRight: 4,
  },
  requiredBadge: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  subLabel: {
    fontSize: 12,
    marginBottom: 8,
  },
  displayCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  timeInfo: {
    flex: 1,
  },
  formattedBangla: {
    fontSize: 16,
    fontWeight: '800',
  },
  rawTime24: {
    fontSize: 11,
    marginTop: 2,
  },
  customToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  customToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetTitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 6,
  },
  presetScroll: {
    flexDirection: 'row',
  },
  presetChip: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetChipSub: {
    fontSize: 10,
    marginTop: 2,
  },
  adjusterBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  adjusterHeader: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  stepBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
