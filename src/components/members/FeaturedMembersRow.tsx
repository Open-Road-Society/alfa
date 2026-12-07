import {
  View, ScrollView, StyleSheet,
} from 'react-native';
import { useShuffled } from '../../hooks/useShuffled';
import { useGetSiteSettingsQuery } from '../../api/apiService';
import RowEndSpacer from '../ui/RowEndSpacer';
import { GUTTER } from '../../constants/config';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { FeaturedMemberCard } from '../gandini/featuredCards';
import { useCardWidth } from '../../hooks/useCardWidth';
import { useLayout } from 'gandini';

const CARD_GAP = 10;
/** The row's inset — the app's gutter, as the heading and tools above and below it. */
const ROW_PAD = GUTTER;
/** A tablet's cap — about what a large phone draws, rather than 60% of an iPad. */
const TABLET_MAX = 260;

interface Props {
  /** `origin` is the card's rect, so a summary can grow out of it. */
  onMemberPress: (userId: string, username: string, origin: SummaryOrigin | null) => void;
}

export default function FeaturedMembersRow({ onMemberPress }: Props) {
  const { isPhone } = useLayout();
  // Uncapped on a phone, as before.
  const cardWidth = useCardWidth(0.6, isPhone ? Infinity : TABLET_MAX);
  const { data } = useGetSiteSettingsQuery();
  // A fresh order on every visit, for the same reason as the featured cars
  // row — see FeaturedCarsRow and useShuffled.
  const members = useShuffled(data?.featured_users);

  if (!members.length) return null;

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        snapToInterval={cardWidth + CARD_GAP}
        decelerationRate="fast"
        pagingEnabled={false}
      >
        {members.map((member) => (
          <View key={member.user_id} style={{ width: cardWidth }}>
            <FeaturedMemberCard member={member} onPress={(origin) => onMemberPress(member.user_id, member.username, origin)} />
          </View>
        ))}
        <RowEndSpacer width={ROW_PAD} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Transparent: on the page's own ground, not a black band across it.
  container:  { paddingTop: 2, paddingBottom: 4 },
  scroll:     { gap: CARD_GAP, paddingLeft: ROW_PAD },
});
