import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

/** Old job links (notifications, earlier screens) now open the Active Trip screen */
export default function JobRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/drive/trip', params: id ? { job: id } : {} } as never} />;
}
