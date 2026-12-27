import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { motion } from '@/theme';

const PressableAnime = Animated.createAnimatedComponent(Pressable);

export interface PropsPression extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Surface tactile du design system : elle se réduit légèrement sous le doigt. */
export function Pression({ style, onPressIn, onPressOut, ...props }: PropsPression) {
  const [appuyee, setAppuyee] = useState(false);
  const mouvementReduit = useReducedMotion();

  return (
    <PressableAnime
      accessibilityRole="button"
      {...props}
      onPressIn={(evenement) => {
        setAppuyee(true);
        onPressIn?.(evenement);
      }}
      onPressOut={(evenement) => {
        setAppuyee(false);
        onPressOut?.(evenement);
      }}
      style={[
        style,
        {
          transform: [{ scale: appuyee && !mouvementReduit ? motion.pressScale : 1 }],
          transitionProperty: 'transform',
          transitionDuration: motion.fast,
        },
      ]}
    />
  );
}
