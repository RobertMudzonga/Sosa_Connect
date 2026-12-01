import React, { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { OptionPicker } from '@/src/components/common/OptionPicker';
import { Field, Panel, Tabs } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOnboardSeller } from '@/src/hooks/useMerchant';
import { useCities } from '@/src/hooks/useCatalog';
import { useAuthStore } from '@/src/store/auth-store';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

type Step = 'account' | 'business' | 'location' | 'ready';

export default function MerchantOnboarding() {
  const t = useMarketTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data: cities } = useCities();
  const onboard = useOnboardSeller();

  const [step, setStep] = useState<Step>('account');
  const [tier, setTier] = useState<'INFORMAL' | 'REGISTERED'>('REGISTERED');
  const [businessName, setBusinessName] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '+263');
  const [cityId, setCityId] = useState<string | null>(null);
  const [description, setDescription] = useState('');

  const steps: Array<{ key: Step; label: string; completed: boolean }> = [
    { key: 'account', label: 'Account details', completed: !!businessName.trim() },
    { key: 'business', label: 'Business info', completed: !!(tier === 'REGISTERED' ? taxNumber.trim() : nationalId.trim()) && !!phone.trim() },
    { key: 'location', label: 'Location', completed: !!cityId },
    { key: 'ready', label: 'Ready to sell', completed: false },
  ];

  const currentStepIndex = steps.findIndex((s) => s.key === step);
  const progress = (currentStepIndex / (steps.length - 1)) * 100;

  const canProceed = step === 'account'
    ? !!businessName.trim()
    : step === 'business'
      ? !!(tier === 'REGISTERED' ? taxNumber.trim() : nationalId.trim()) && !!phone.trim()
      : step === 'location'
        ? !!cityId
        : true;

  const handleNext = () => {
    if (step === 'account') setStep('business');
    else if (step === 'business') setStep('location');
    else if (step === 'location') setStep('ready');
  };

  const handleBack = () => {
    if (step === 'business') setStep('account');
    else if (step === 'location') setStep('business');
    else if (step === 'ready') setStep('location');
  };

  const submit = async () => {
    try {
      await onboard.mutateAsync({
        businessName: businessName.trim(),
        kycTier: tier,
        taxNumber: tier === 'REGISTERED' ? taxNumber.trim() : undefined,
        nationalId: tier === 'INFORMAL' ? nationalId.trim() : undefined,
        phone: phone.trim(),
        cityId: cityId!,
        description: description.trim() || undefined,
      });
      router.replace('/merchant');
    } catch (e) {
      notify('Could not create your seller account', getErrorMessage(e));
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {/* Progress Indicator */}
      <View>
        <View style={styles.progressContainer}>
          {steps.map((s, i) => (
            <View key={s.key} style={styles.stepItem}>
              <View style={[styles.stepDot, { backgroundColor: s.completed ? t.success : i <= currentStepIndex ? t.primary : t.border }]}>
                {s.completed ? (
                  <CheckCircle2 size={24} color={t.success} />
                ) : (
                  <Typography variant="caption" weight="bold" color={i <= currentStepIndex ? '#fff' : t.textSecondary}>
                    {i + 1}
                  </Typography>
                )}
              </View>
              <Typography variant="caption" color={i === currentStepIndex ? t.primary : t.textSecondary} weight={i === currentStepIndex ? 'bold' : undefined}>
                {s.label}
              </Typography>
            </View>
          ))}
        </View>
        <View style={[styles.progressBar, { backgroundColor: t.border }]}>
          <View style={[styles.progressFill, { backgroundColor: t.primary, width: `${progress}%` }]} />
        </View>
      </View>

      {/* Welcome Message */}
      <View>
        <Typography variant="h2" weight="bold">Sell on Kuwana</Typography>
        <Typography variant="bodySm" color={t.textSecondary}>
          Reach buyers near your shops. List the stock on your shelves; when an order comes in you pack it and a Kuwana driver collects and delivers it.
        </Typography>
      </View>

      {/* Step 1: Account Details */}
      {step === 'account' && (
        <Panel title="Step 1: Account details">
          <Tabs
            value={tier}
            onChange={setTier}
            options={[{ value: 'REGISTERED', label: 'Registered company' }, { value: 'INFORMAL', label: 'Informal trader' }]}
          />
          <Field label="Business name" value={businessName} onChangeText={setBusinessName} placeholder="e.g. Harare Gadget Hub" />
          <Typography variant="caption" color={t.textSecondary} style={styles.stepHint}>
            Your shop name that buyers will see.
          </Typography>
        </Panel>
      )}

      {/* Step 2: Business Info */}
      {step === 'business' && (
        <Panel title="Step 2: Business information">
          {tier === 'REGISTERED' ? (
            <Field label="ZIMRA BP number" value={taxNumber} onChangeText={setTaxNumber} placeholder="e.g. 200123456" hint="From your tax clearance certificate." />
          ) : (
            <Field label="National ID number" value={nationalId} onChangeText={setNationalId} placeholder="e.g. 63-1234567-X-63" hint="Informal traders start with lower limits." />
          )}
          <Field label="Business phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" hint="We'll text new orders and payouts here." />
          <Field label="About your business (optional)" value={description} onChangeText={setDescription} multiline placeholder="What do you sell?" />
        </Panel>
      )}

      {/* Step 3: Location */}
      {step === 'location' && (
        <Panel title="Step 3: Where you trade from">
          <OptionPicker
            label="City"
            placeholder="Choose a town"
            value={cityId}
            options={(cities ?? []).map((c) => ({ value: c.id, label: c.name, hint: c.province }))}
            onChange={setCityId}
          />
          <Typography variant="caption" color={t.textSecondary} style={styles.stepHint}>
            Buyers will see your location. You'll add your store branch address in the next step.
          </Typography>
        </Panel>
      )}

      {/* Step 4: Ready */}
      {step === 'ready' && (
        <Panel title="Ready to go!">
          <View style={[styles.readyBox, { backgroundColor: t.surfaceVariant }]}>
            <CheckCircle2 size={32} color={t.success} />
            <Typography variant="body" weight="bold">Account created</Typography>
            <Typography variant="bodySm" color={t.textSecondary} align="center">
              Kuwana will check your details. Once approved, your offers will go live.
            </Typography>
          </View>
          <View style={styles.nextSteps}>
            <Typography variant="bodySm" weight="bold">What's next:</Typography>
            <Bullet text="Add your store branches with their addresses and hours" />
            <Bullet text="Upload products from our catalog or request new ones" />
            <Bullet text="Set stock levels and pricing" />
            <Bullet text="Start accepting orders and earning" />
          </View>
        </Panel>
      )}

      {/* Navigation Buttons */}
      <View style={styles.buttons}>
        {step !== 'account' && (
          <Button label="Back" variant="outline" size="lg" onPress={handleBack} style={styles.flex} />
        )}
        {step !== 'ready' ? (
          <Button label={step === 'location' ? 'Review' : 'Next'} size="lg" onPress={handleNext} disabled={!canProceed} style={styles.flex} />
        ) : (
          <Button label="Create seller account" size="lg" onPress={submit} loading={onboard.isPending} style={styles.flex} />
        )}
      </View>

      <Typography variant="caption" color={t.textSecondary} align="center">
        Commission is charged per sale, by category.
      </Typography>
    </ScrollView>
  );
}

function Bullet({ text }: { text: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.bulletItem}>
      <Typography color={t.accent}>•</Typography>
      <Typography variant="bodySm" color={t.textSecondary} style={styles.flex}>
        {text}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  progressContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.xs, marginBottom: spacing.md },
  stepItem: { flex: 1, alignItems: 'center', gap: spacing.xs },
  stepDot: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  progressBar: { height: 3, borderRadius: 2, overflow: 'hidden', marginTop: spacing.sm },
  progressFill: { height: '100%', borderRadius: 2 },
  stepHint: { marginTop: spacing.xs, fontStyle: 'italic' },
  flex: { flex: 1 },
  readyBox: { borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', gap: spacing.md },
  nextSteps: { gap: spacing.sm },
  bulletItem: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
