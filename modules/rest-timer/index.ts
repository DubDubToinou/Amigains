import { requireOptionalNativeModule } from 'expo';

export type RestOptions = {
  endsAt: number;
  /** Lien complet ouvert quand on touche la notification. */
  url: string;
  channelId: string;
  endChannelId: string;
  title: string;
  body: string;
  endTitle: string;
  endBody: string;
};

/** Absent sur iPhone, dans le navigateur et dans Expo Go : `expo-notifications` prend alors le relais. */
export default requireOptionalNativeModule<{ set(rest: RestOptions | null): void }>('RestTimer');
