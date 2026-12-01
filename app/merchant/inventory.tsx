import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

/** Stock management now lives in the Catalog tab; old links land there */
export default function InventoryRedirect() {
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  return <Redirect href={(filter ? { pathname: '/merchant/catalog', params: { filter } } : '/merchant/catalog') as never} />;
}
