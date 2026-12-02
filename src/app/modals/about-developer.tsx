/**
 * MessMate Developer Attribution & About Screen with App Logo
 * Mandatory Attribution: Developed by Md Rocky Islam, Website: https://mdrockyislam.vercel.app
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useThemeStore } from '../../stores/theme-store';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { safeBack } from '../../utils/navigation';

export default function AboutDeveloperModal() {
  const { colors } = useThemeStore();

  const openWebsite = () => {
    Linking.openURL('https://mdrockyislam.vercel.app').catch(() => {
      Alert.alert('Error', 'Unable to open website in external browser.');
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>About MessMate & Developer</Text>
        <TouchableOpacity onPress={() => safeBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* App Info Card with New Logo */}
        <Card style={styles.appCard}>
          <Image
            source={require('../../../assets/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={[styles.appName, { color: colors.primary }]}>MessMate</Text>
          <Text style={[styles.appTagline, { color: colors.textSecondary }]}>
            Smart Bachelor Mess & Shared Living Management
          </Text>
          <Text style={[styles.version, { color: colors.textSecondary }]}>Version 1.0.0 (Production Release)</Text>
        </Card>

        {/* Developer Attribution Card */}
        <Card style={[styles.devCard, { borderColor: colors.primary, borderWidth: 1.5 }]}>
          <Text style={[styles.sectionHeading, { color: colors.primary }]}>APPLICATION DEVELOPER / CREATOR</Text>
          <Text style={[styles.devName, { color: colors.text }]}>Md Rocky Islam</Text>
          <Text style={[styles.devRole, { color: colors.textSecondary }]}>
            Lead Software Architect & Full-Stack Mobile Engineer
          </Text>

          <TouchableOpacity onPress={openWebsite} style={styles.webContainer}>
            <Ionicons name="globe-outline" size={18} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.webUrl, { color: colors.primary }]}>https://mdrockyislam.vercel.app</Text>
          </TouchableOpacity>

          <Button
            title="Visit Developer Website ➔"
            variant="primary"
            size="md"
            style={{ marginTop: 14 }}
            onPress={openWebsite}
          />
        </Card>

        {/* Vision & Mission */}
        <Card style={styles.infoCard}>
          <Text style={[styles.infoTitle, { color: colors.text }]}>About the Vision</Text>
          <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
            MessMate was engineered to eradicate conflicts, manual calculation errors, and lack of transparency in bachelor messes, student hostels, and shared roommate living.
            Built with strict integer Poisha financial accounting, automated meal deadline locking, real-time audit logs, and smart debt settlements.
          </Text>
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
  content: { padding: 20 },
  appCard: { alignItems: 'center', padding: 24, marginBottom: 16 },
  logoImage: { width: 80, height: 80, borderRadius: 16, marginBottom: 12 },
  appName: { fontSize: 24, fontWeight: '800' },
  appTagline: { fontSize: 13, textAlign: 'center', marginTop: 4 },
  version: { fontSize: 11, marginTop: 8 },
  devCard: { padding: 20, marginBottom: 16 },
  sectionHeading: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginBottom: 4 },
  devName: { fontSize: 20, fontWeight: '800' },
  devRole: { fontSize: 13, marginTop: 2 },
  webContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  webUrl: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  infoCard: { padding: 18 },
  infoTitle: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  infoBody: { fontSize: 13, lineHeight: 20 },
});
