import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Stack } from 'expo-router';
import { MessageSquare, HelpCircle, FileText, Phone, Mail, ChevronDown, ChevronUp } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

const FAQS = [
  {
    category: 'Orders',
    items: [
      {
        q: 'Why is an order taking so long to deliver?',
        a: 'Orders typically take 24-48 hours for delivery in Harare. Delays can be due to traffic, failed delivery attempts, or customer unavailability. Check the order details in your dashboard for real-time status.',
      },
      {
        q: 'What do I do if a buyer refuses an order?',
        a: 'If a driver reports a failed delivery, the order returns to your branch. You can either restock it or contact the buyer. The refund process depends on how they paid.',
      },
      {
        q: 'Can I accept orders only from certain areas?',
        a: 'Your delivery radius is set by Kuwana based on your branch location. We automatically exclude areas too far for cost-effective delivery.',
      },
    ],
  },
  {
    category: 'Stock & Inventory',
    items: [
      {
        q: 'How do I update my stock levels?',
        a: 'Go to Inventory Management to view all products. Click on any product to quickly update stock units. Changes take effect immediately for new orders.',
      },
      {
        q: 'What happens if I run out of stock after an order arrives?',
        a: 'If you mark an order "Out of Stock", Kuwana tries to find another branch with the item. If none can fill it, the buyer is refunded automatically.',
      },
      {
        q: 'How long should prep time be?',
        a: 'Set realistic prep times based on how long it takes your staff to pick and pack an order. This affects your SLA score and buyer expectations.',
      },
    ],
  },
  {
    category: 'Payments & Payouts',
    items: [
      {
        q: 'When do I get paid?',
        a: 'Your earnings are held in escrow for 24-48 hours after delivery to allow time for returns. After that period, you can request a payout.',
      },
      {
        q: 'What fees does Kuwana charge?',
        a: 'Commission is charged per sale by category (typically 15-25%). Driver fees and fulfillment fees are taken from your earnings. See your ledger for detailed breakdown.',
      },
      {
        q: 'How do I check my earnings?',
        a: 'Go to Earnings & Payouts to see your balance, ledger entries, and transaction history. All earnings are in USD.',
      },
    ],
  },
  {
    category: 'Account & KYC',
    items: [
      {
        q: 'Why is my account suspended?',
        a: 'Accounts may be suspended for low SLA scores, too many order cancellations, or pending KYC review. Check your account status or contact support.',
      },
      {
        q: 'How do I improve my SLA score?',
        a: 'Your SLA score reflects % of orders packed on time. Accept more orders, reduce prep times, and avoid cancellations to improve your score.',
      },
      {
        q: 'What is KYC and why do I need it?',
        a: 'Know Your Customer (KYC) verification confirms your business is legitimate. We need tax registration, ID, and business details to approve your account.',
      },
    ],
  },
  {
    category: 'Technical & App',
    items: [
      {
        q: 'The app keeps crashing or freezing. What should I do?',
        a: 'Try closing the app and reopening it. If it persists, restart your phone. Make sure you have the latest version of the app installed.',
      },
      {
        q: 'Can I manage my store from a web browser?',
        a: 'Currently, store management is only available on the Kuwana app. You can view your account from a browser but can\'t accept orders there.',
      },
      {
        q: 'How do I update my password?',
        a: 'Go to Account Settings in your profile. Select "Change Password" and enter your current password and new password.',
      },
    ],
  },
];

const SUPPORT_CHANNELS = [
  {
    type: 'Phone',
    value: '+263 71 123 4567',
    icon: Phone,
    action: () => Linking.openURL('tel:+263711234567'),
  },
  {
    type: 'Email',
    value: 'seller-support@kuwana.zw',
    icon: Mail,
    action: () => Linking.openURL('mailto:seller-support@kuwana.zw'),
  },
];

export default function SellerSupport() {
  const t = useMarketTheme();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Seller Support' }} />

      {/* Quick Help */}
      <Panel title="Need quick help?">
        <View style={styles.supportGrid}>
          {SUPPORT_CHANNELS.map((channel) => {
            const Icon = channel.icon;
            return (
              <TouchableOpacity
                key={channel.type}
                onPress={channel.action}
                style={[styles.supportCard, { backgroundColor: t.surfaceVariant }]}
              >
                <Icon size={24} color={t.accent} />
                <Typography variant="caption" weight="bold">{channel.type}</Typography>
                <Typography variant="caption" color={t.textSecondary} align="center">
                  {channel.value}
                </Typography>
              </TouchableOpacity>
            );
          })}
        </View>
      </Panel>

      {/* FAQ Sections */}
      {FAQS.map((section, sectionIdx) => (
        <View key={section.category} style={styles.section}>
          <Typography variant="bodySm" weight="bold" style={{ marginBottom: spacing.sm }}>
            {section.category}
          </Typography>
          {section.items.map((item, itemIdx) => {
            const id = `${sectionIdx}-${itemIdx}`;
            const isExpanded = expandedId === id;

            return (
              <TouchableOpacity
                key={id}
                onPress={() => setExpandedId(isExpanded ? null : id)}
                style={[styles.faqItem, { backgroundColor: t.surface, borderColor: t.border }]}
                activeOpacity={0.7}
              >
                <View style={styles.faqQuestion}>
                  <Typography variant="bodySm" weight="semibold" style={styles.flex}>
                    {item.q}
                  </Typography>
                  {isExpanded ? (
                    <ChevronUp size={18} color={t.accent} />
                  ) : (
                    <ChevronDown size={18} color={t.textSecondary} />
                  )}
                </View>
                {isExpanded && (
                  <View style={[styles.faqAnswer, { borderTopColor: t.border }]}>
                    <Typography variant="bodySm" color={t.textSecondary}>
                      {item.a}
                    </Typography>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {/* Support Ticket */}
      <Panel title="Need more help?">
        <Typography variant="bodySm" color={t.textSecondary} style={{ marginBottom: spacing.md }}>
          If you can't find an answer, contact our seller support team.
        </Typography>
        <Button
          label="Open a support ticket"
          icon={MessageSquare}
          onPress={() => alert('Support tickets coming soon')}
        />
      </Panel>

      {/* Resource Links */}
      <Panel title="Resources">
        <TouchableOpacity style={styles.resourceLink}>
          <FileText size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Seller agreement</Typography>
            <Typography variant="caption" color={t.textSecondary}>Terms and conditions</Typography>
          </View>
          <ChevronDown size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.resourceLink}>
          <FileText size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Fee structure</Typography>
            <Typography variant="caption" color={t.textSecondary}>Commissions and charges</Typography>
          </View>
          <ChevronDown size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.resourceLink}>
          <FileText size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Seller handbook</Typography>
            <Typography variant="caption" color={t.textSecondary}>Best practices and tips</Typography>
          </View>
          <ChevronDown size={16} color={t.textSecondary} />
        </TouchableOpacity>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  supportGrid: { flexDirection: 'row', gap: spacing.sm },
  supportCard: { flex: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
  section: { marginTop: spacing.md },
  faqItem: { borderWidth: 1, borderRadius: radius.md, marginBottom: spacing.sm, overflow: 'hidden' },
  faqQuestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  flex: { flex: 1 },
  faqAnswer: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, borderTopWidth: 1, paddingTop: spacing.md },
  resourceLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1 },
});
