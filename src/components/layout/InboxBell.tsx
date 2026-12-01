import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Typography } from '../common/Typography';
import { useMarketTheme } from '../marketplace/useMarketTheme';
import { useUnreadCount } from '../../hooks/useInbox';
import { useAuthStore } from '../../store/auth-store';

/** Bell with the unread count; opens the inbox. Hidden when signed out. */
export const InboxBell: React.FC = () => {
  const t = useMarketTheme();
  const router = useRouter();
  const signedIn = useAuthStore((s) => !!s.token);
  const { data: unread = 0 } = useUnreadCount();
  if (!signedIn) return null;
  return (
    <TouchableOpacity
      onPress={() => router.push('/notifications')}
      style={[styles.btn, { borderColor: t.border, backgroundColor: t.surface }]}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={8}
    >
      <Bell size={18} color={t.ink} />
      {unread > 0 && (
        <View style={[styles.badge, { backgroundColor: t.error, borderColor: t.surface }]}>
          <Typography variant="caption" weight="bold" style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Typography>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, lineHeight: 12 },
});
