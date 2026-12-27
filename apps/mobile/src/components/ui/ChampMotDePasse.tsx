import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { Champ, type PropsChamp } from './Champ';
import { Pression } from './Pression';
import { EyeIcon, EyeSlashIcon, LockSimpleIcon } from './icones';

type PropsMotDePasse = Omit<PropsChamp, 'icone' | 'apres' | 'secureTextEntry'>;

export function ChampMotDePasse(props: PropsMotDePasse) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const [visible, setVisible] = useState(false);
  const Oeil = visible ? EyeSlashIcon : EyeIcon;
  return (
    <Champ
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      icone={LockSimpleIcon}
      secureTextEntry={!visible}
      apres={
        <Pression
          accessibilityLabel={t(visible ? 'motDePasse.masquer' : 'motDePasse.afficher')}
          hitSlop={14}
          onPress={() => setVisible(!visible)}
        >
          <Oeil size={20} color={couleurs.text2} />
        </Pression>
      }
    />
  );
}
