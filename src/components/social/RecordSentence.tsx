import React from 'react';
import { type StyleProp, type TextStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Text } from '../../theme/Text';
import { COLOR_LINK_BLUE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type { recordParts } from './useRecordCar';

/**
 * "added a **maintenance record** for their **2017 Subaru Forester**" — the
 * kind of record in bold, the car in bold link blue, and a tap on the car
 * opens it.
 */
export default function RecordSentence({ parts, carId, who, style, numberOfLines = 2 }: {
  /**
   * The pieces. `lead` and `join` default to the record's wording — "added a "
   * and " for " — and a mod or gallery card passes its own: "added " **3
   * photos** " to ".
   */
  parts: ReturnType<typeof recordParts> & { lead?: string; join?: string };
  carId: string;
  /** Who added it, leading the sentence — where no byline beside it says so. */
  who?: string | null;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const nav = useNavigation<any>();
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {who ? <Text style={{ fontFamily: FONT_INTER.bold }}>{who} </Text> : null}{parts.lead ?? 'added a '}<Text style={{ fontFamily: FONT_INTER.bold }}>{parts.kind}</Text>{parts.join ?? ' for '}{parts.whose}
      <Text
        style={{ fontFamily: FONT_INTER.bold, color: COLOR_LINK_BLUE }}
        onPress={() => nav.navigate('CarDetail', { carId })}
        suppressHighlighting
        accessibilityRole="link"
      >
        {parts.name}
      </Text>
    </Text>
  );
}
