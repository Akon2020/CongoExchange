import { useEffect, useEffectEvent, useImperativeHandle, useState, type Ref } from 'react';
import { View } from 'react-native';

export const permission = {
  actuelle: { granted: true, status: 'granted', canAskAgain: true },
  apresDemande: { granted: true, status: 'granted', canAskAgain: true },
};
export const prendre = jest.fn(() => Promise.resolve({ uri: 'file:///photo' }));

export function useCameraPermissions() {
  const [etat, setEtat] = useState(permission.actuelle);
  const [fonctions] = useState(() => ({
    demander: () => Promise.resolve(setEtat(permission.apresDemande)),
    relire: () => Promise.resolve(),
  }));
  return [etat, fonctions.demander, fonctions.relire];
}

interface PropsCamera {
  ref: Ref<{ takePictureAsync: typeof prendre }>;
  facing: string;
  enableTorch?: boolean;
  onCameraReady?: () => void;
  onBarcodeScanned?: (code: { data: string }) => void;
}

export function CameraView({ ref, facing, enableTorch, onCameraReady, onBarcodeScanned }: PropsCamera) {
  useImperativeHandle(ref, () => ({ takePictureAsync: prendre }));
  const signaler = useEffectEvent(() => onCameraReady?.());
  useEffect(() => signaler(), []);
  return <View testID={`camera-${facing}${enableTorch ? '-lampe' : ''}`} {...{ onBarcodeScanned }} />;
}
