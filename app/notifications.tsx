import React from 'react';
import { View, StyleSheet, Switch, Platform, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useAppStore } from '@/src/store/app-store';
import { useInbox, useMarkRead, openNotification, InboxItem } from '@/src/hooks/useInbox';
import { formatDateTime } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

/** Inbox of past notifications, with the push on/off switch on top */
export default function NotificationsScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { notificationsEnabled, setNotificationsEnabled } = useAppStore();
  const { data, isLoading, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useInbox();
  const markRead = useMarkRead();
  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const unread = data?.pages[0]?.unread ?? 0;

  const open = (n: InboxItem) => {
    if (!n.readAt) markRead.mutate([n.id]);
    openNotification(router, n.data);
  };

  return (
    <FlatList
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
      onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={[styles.toggle, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.flex}>
              <Typography variant="body" weight="semibold">Push notifications</Typography>
              <Typography variant="caption" color={t.textSecondary}>
                {Platform.OS === 'web' ? 'Pushes only arrive in the mobile app; your inbox is below.' : 'Order updates, delivery progress and, for stores and drivers, new work.'}
              </Typography>
            </View>
            <Switch value={notificationsEnabled} onValueChange={setNotificationsEnabled} />
          </View>
          {unread > 0 && (
            <View style={styles.rowBetween}>
              <Typography variant="bodySm" color={t.textSecondary}>{unread} unread</Typography>
              <Button label="Mark all as read" size="sm" variant="ghost" onPress={() => markRead.mutate(undefined)} />
            </View>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          onPress={() => open(item)}
          style={[styles.item, { backgroundColor: item.readAt ? t.surface : t.surfaceVariant, borderColor: t.border }]}
          accessibilityRole="button"
          accessibilityLabel={`${item.readAt ? '' : 'Unread. '}${item.title}. ${item.body}`}
        >
          {!item.readAt && <View style={[styles.dot, { backgroundColor: t.accent }]} />}
          <View style={styles.flex}>
            <Typography variant="bodySm" weight={item.readAt ? 'medium' : 'bold'}>{item.title}</Typography>
            <Typography variant="bodySm" color={t.textSecondary}>{item.body}</Typography>
            <Typography variant="caption" color={t.textSecondary}>{formatDateTime(item.createdAt)}</Typography>
          </View>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        isLoading ? <ActivityIndicator color={t.accent} style={styles.empty} /> : (
          <View style={styles.empty}>
            <Bell size={36} color={t.textSecondary} />
            <Typography variant="body" weight="semibold">No notifications yet</Typography>
            <Typography variant="bodySm" color={t.textSecondary} align="center">Order updates will appear here.</Typography>
          </View>
        )
      }
      ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: 60 },
});
