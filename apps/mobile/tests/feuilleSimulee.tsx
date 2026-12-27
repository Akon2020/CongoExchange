import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';

interface Commandes {
  present: () => void;
  dismiss: () => void;
}

interface PropsModale {
  ref?: Ref<Commandes>;
  children: ReactNode;
  onDismiss?: () => void;
}

export function BottomSheetModal({ ref, children, onDismiss }: PropsModale) {
  const [visible, setVisible] = useState(false);
  useImperativeHandle(ref, () => ({
    present: () => setVisible(true),
    dismiss: () => {
      setVisible(false);
      onDismiss?.();
    },
  }));
  return visible ? <View>{children}</View> : null;
}

export const BottomSheetModalProvider = ({ children }: { children: ReactNode }) => children;
export const BottomSheetScrollView = ({ children }: { children: ReactNode }) => <View>{children}</View>;
export const BottomSheetBackdrop = () => null;
