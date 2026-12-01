import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Stack } from 'expo-router';
import { MessageSquare, FileText, Mail, ChevronDown, ChevronUp, ChevronRight, Shield } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';
import { useSellerSummary } from '@/src/hooks/useWorkspace';
import { openWebPage, LEGAL } from '@/src/utils/legal';
import { notify } from '@/src/utils/notify';

/** Same address the API's legal pages use (SUPPORT_EMAIL) */
const SUPPORT_EMAIL = 'support@kuwana.co.zw';

function emailSupport(storeName?: string) {
  const subject = encodeURIComponent(`Seller support — ${storeName ?? 'my store'}`);
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() =>
    notify('No email app found', `Write to ${SUPPORT_EMAIL} from any email account.`),
  );
}

const FAQS = [
  {
    category: 'Orders',
    items: [
      {
        q: 'Why is an order taking so long to deliver?',
        a: 'Store orders are delivered by a Kuwana driver, usually the same day. Delays come from no driver being free nearby, traffic, or the buyer not being home. Open the order in Orders to see where it is right now.',
      },
      {
        q: 'What do I do if a buyer refuses an order?',
        a: 'The driver brings the parcel back to your branch. Confirm it in Orders under “Coming back”; the stock goes back on sale and Kuwana refunds the buyer.',
      },
      {
        q: 'Can I accept orders only from certain areas?',
        a: 'Kuwana works out who can buy from you from your branch’s map pin and the maximum delivery distance. Buyers too far away see another store, or none.',
      },
    ],
  },
  {
    category: 'Stock & Inventory',
    items: [
      {
        q: 'How do I update my stock levels?',
        a: 'Open the Catalog tab and use + and − (or type the count) on any product. Changes apply to new orders straight away.',
      },
      {
        q: 'What happens if I run out of stock after an order arrives?',
        a: 'If you mark an order "Out of Stock", Kuwana tries to find another branch with the item. If none can fill it, the buyer is refunded automatically.',
      },
      {
        q: 'How long should prep time be?',
        a: 'Set how long your staff really need to pick and pack an order. Buyers see delivery times based on it, and packing later than that lowers your on-time score.',
      },
    ],
  },
  {
    category: 'Payments & Payouts',
    items: [
      {
        q: 'When do I get paid?',
        a: 'Each sale is held for 48 hours after delivery (Kuwana can change this) in case the buyer reports a problem. Then it moves to “Ready to withdraw” and you can request a payout.',
      },
      {
        q: 'What fees does Kuwana charge?',
        a: 'Kuwana keeps a commission on each sale; the rate depends on the product’s category. Stock kept in a Kuwana hub also pays a fulfilment fee. Delivery is paid by the buyer and Kuwana pays the driver, so it doesn’t come out of your earnings. Every sale in Earnings shows the fees taken.',
      },
      {
        q: 'How do I check my earnings?',
        a: 'Open the Earnings tab: your balances, then every sale, refund, fee and payout. Filter by period, branch or the currency the buyer paid in, and download it as a spreadsheet (CSV). Balances are kept in USD; ZiG sales are converted at the rate on the day.',
      },
    ],
  },
  {
    category: 'Account & KYC',
    items: [
      {
        q: 'Why is my account suspended?',
        a: 'Kuwana suspends a store when something needs checking, for example verification documents or repeated problems with orders. Your Account tab shows the status and any note from Kuwana; email support to resolve it.',
      },
      {
        q: 'How do I improve my SLA score?',
        a: 'Your on-time score counts orders accepted and packed in time against ones you missed or marked out of stock. Keep stock counts right, accept new orders quickly and close your branch when you can’t take orders.',
      },
      {
        q: 'What is KYC and why do I need it?',
        a: 'Verification (KYC) confirms your business is real before buyers can order. Kuwana needs your ID number (or ZIMRA BP number for registered businesses), a branch with a map pin, and a payout account. The Account tab shows what’s still missing.',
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
        a: 'Yes. Everything in the store portal (orders, stock, earnings and branches) works in a web browser as well as in the app.',
      },
      {
        q: 'How do I update my password?',
        a: 'Open the Account tab, then Privacy & security, and use Change password.',
      },
    ],
  },
];

export default function SellerSupport() {
  const t = useMarketTheme();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const storeName = useSellerSummary().data?.store.name;

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Help & support' }} />

      <Panel title="Contact seller support">
        <TouchableOpacity onPress={() => emailSupport(storeName)} style={[styles.contact, { backgroundColor: t.surfaceVariant }]} accessibilityRole="button" accessibilityLabel={`Email ${SUPPORT_EMAIL}`}>
          <Mail size={22} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">Email us</Typography>
            <Typography variant="caption" color={t.textSecondary}>{SUPPORT_EMAIL}</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <Typography variant="caption" color={t.textSecondary}>Include the order or parcel reference if your question is about an order.</Typography>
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

      <Panel title="Still stuck?">
        <Typography variant="bodySm" color={t.textSecondary}>
          Send us a message and we’ll reply by email. Your store name is added to the subject for you.
        </Typography>
        <Button label="Email seller support" icon={<MessageSquare size={16} color="#fff" />} onPress={() => emailSupport(storeName)} />
      </Panel>

      <Panel title="Policies">
        <TouchableOpacity style={[styles.resourceLink, { borderColor: t.border }]} onPress={() => openWebPage(LEGAL.terms)} accessibilityRole="link">
          <FileText size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Terms of use</Typography>
            <Typography variant="caption" color={t.textSecondary}>Includes the rules for selling on Kuwana</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.resourceLink, { borderColor: t.border }]} onPress={() => openWebPage(LEGAL.privacy)} accessibilityRole="link">
          <Shield size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Privacy policy</Typography>
            <Typography variant="caption" color={t.textSecondary}>How buyer and seller data is handled</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  contact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md, padding: spacing.md, minHeight: 56 },
  section: { marginTop: spacing.md },
  faqItem: { borderWidth: 1, borderRadius: radius.md, marginBottom: spacing.sm, overflow: 'hidden' },
  faqQuestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 44 },
  flex: { flex: 1 },
  faqAnswer: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, borderTopWidth: 1, paddingTop: spacing.md },
  resourceLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 44 },
});
