import 'react-native-svg';

// phosphor-react-native transmet `className` à ses SVG pour NativeWind, sans déclarer le type.
declare module 'react-native-svg' {
  interface SvgProps {
    className?: string;
  }
}
