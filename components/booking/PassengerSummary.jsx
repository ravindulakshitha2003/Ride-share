import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { dashboardColors as C } from '../../theme/colors';

// Display the requesting passenger, explicitly distinguishing missing and unreviewed profiles.
export default function PassengerSummary({ passenger }) {
  const [failedPhoto, setFailedPhoto] = useState(null);
  const photo = passenger?.profilePhotoUrl;
  const rating = passenger?.rating;
  const ratingLabel = rating?.count === 0 ? 'No reviews yet' :
    rating?.average != null ? `${rating.average} (${rating.count} reviews)` : 'Rating unavailable';
  const verification = passenger?.emailVerified === true ? 'Email verified' :
    passenger?.emailVerified === false ? 'Email not verified' : 'Verification unavailable';
  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        {photo && photo !== failedPhoto ? (
          <Image source={{ uri: photo }} style={styles.photo} onError={() => setFailedPhoto(photo)} />
        ) : <Icon name="account-outline" size={26} color={C.primary} />}
      </View>
      <View style={styles.copy}>
        <Text style={styles.name}>{passenger?.name || 'Passenger profile unavailable'}</Text>
        <Text style={styles.meta}>{ratingLabel}</Text>
        <Text style={[styles.meta, passenger?.emailVerified === true && { color: C.success }]}>{verification}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: 48, height: 48 },
  copy: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: C.textPrimary },
  meta: { fontSize: 12, color: C.textSecondary, marginTop: 3 },
});
