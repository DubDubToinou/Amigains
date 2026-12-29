import { router } from 'expo-router';

import { AvatarEditor } from '@/ui/avatar-editor';

export default function AvatarScreen() {
  return <AvatarEditor onSaved={() => router.back()} />;
}
