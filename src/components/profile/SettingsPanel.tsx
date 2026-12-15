import React from 'react';
import SharedModal from '../ui/SharedModal';
import SettingsScreen from '../../screens/profile/SettingsScreen';

/**
 * Settings, from the cog on your profile banner — the profile's only way in
 * now (no Edit profile button), in the app's slide-up pane (SharedModal)
 * rather than a panel grown out of the cog.
 *
 * The same settings as the Settings screen — that component, unchanged. The
 * screen still exists for the menu and anywhere else that navigates to it.
 */
export default function SettingsPanel({ visible, onClose }: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <SharedModal visible={visible} onClose={onClose} title="Settings" fullHeight showClose>
      <SettingsScreen />
    </SharedModal>
  );
}
