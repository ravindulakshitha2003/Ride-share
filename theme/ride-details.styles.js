import { StyleSheet } from 'react-native';
import { dashboardColors as colors, freshMobility } from './colors';
import { MAX_W } from '../components/ui';
import { withFont } from '../components/ride/rideDesign';

const styles = StyleSheet.create(withFont({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* HEADER */

  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8, backgroundColor: colors.surface },

  headerBack: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' },

  headerTitle: { flex: 1, textAlign: 'center', fontSize: 22, fontWeight: '800', color: colors.textPrimary },

  headerPlaceholder: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* SCROLL */

  scroll: { flex: 1 },
  scrollContent: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },

  /* CARDS */

  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 12 },

  heroCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, marginBottom: 12, overflow: 'hidden' },

  /* PRICE */

  summaryBand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },

  tripPriceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8, paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 },

  heroFare: { flexGrow: 1, flexBasis: 120, maxWidth: '100%', backgroundColor: freshMobility.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },

  priceLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },


  price: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', marginTop: 2 },

  seatsBadge: { flexGrow: 1, flexBasis: 120, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.subtleSurface },

  seatsText: { fontSize: 16, fontWeight: '700', flexShrink: 1 },

  distanceSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },

  distanceLabel: { flexGrow: 1, flexShrink: 1, color: colors.textSecondary, fontSize: 15, fontWeight: '600' },

  distanceValue: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', flexShrink: 1 },

  /* JOURNEY */

  journeyContainer: { gap: 4, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },

  journeyStop: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 40 },

  journeyIconColumn: { width: 24, alignSelf: 'stretch', alignItems: 'center', paddingTop: 4 },

  originDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.surface, marginTop: 3 },

  destinationDot: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: freshMobility.accent,
    alignItems: 'center', justifyContent: 'center',
  },

  journeyLine: { position: 'absolute', top: 19, bottom: -4, width: 2, backgroundColor: colors.line },

  journeyTextColumn: { flex: 1, minWidth: 0, paddingLeft: 8, paddingBottom: 8 },

  locationLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },

  locationName: { fontSize: 19, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },

  /* DEPARTURE */

  departureLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },

  departureText: { fontSize: 22, fontWeight: '800', color: colors.textPrimary, marginTop: 2 },

  /* SECTION HEADERS */

  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },

  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: freshMobility.warningSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  sectionHeadingText: { flex: 1, minWidth: 0 },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },

  sectionSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },

  /* DETAIL ROWS */

  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },

  detailLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 9,
    flexShrink: 1,
  },

  detailValue: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    flex: 1,
  },

  /* DRIVER */




  driverName: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
  },

  verificationBadge: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },

  driverStatus: { fontSize: 12, fontWeight: '600', flexShrink: 1 },

  /* VEHICLE */



  vehicleName: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },


  vehicleTypeText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  vehicleQuickInfo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },


  quickInfoText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },



  /* EXPAND BUTTON */

  moreCard: { paddingVertical: 4 },
  disclosure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  disclosureLabel: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: '600', color: colors.primaryDark },
  directRide: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  directRideText: { flex: 1, color: colors.successForeground, fontSize: 14, fontWeight: '600' },

  /* MEETING POINTS */

  meetingDivider: { height: 1, backgroundColor: freshMobility.accent, marginHorizontal: 8 },
  meetingPoints: { borderRadius: 12, padding: 4, gap: 4, marginBottom: 4 },
  meetingPoint: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60,
    backgroundColor: colors.surface, padding: 8, borderRadius: 10,
  },
  selectedMeetingPoint: { backgroundColor: freshMobility.warningSurface },
  meetingIcon: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: colors.successForeground,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  selectedMeetingIcon: { backgroundColor: freshMobility.accent },
  meetingLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  meetingName: { color: freshMobility.warningForeground, fontSize: 18, fontWeight: '700' },
  meetingMap: { marginTop: 4, marginBottom: 8 },

  /* MAP */

  mapContainer: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.secondary,
  },

  map: {
    width: '100%',
    height: '100%',
  },

  mapFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  fallbackText: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 9,
  },

  mapCaption: { color: colors.textSecondary, fontSize: 15, fontWeight: '600', marginTop: 2 },

  /* LOADING */





  /* ERRORS */

  errorNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerSurface,
    padding: 14,
    borderRadius: 12,
    marginBottom: 15,
  },

  errorNoticeText: {
    color: colors.textPrimary,
    fontSize: 12,
    flex: 1,
    marginLeft: 9,
  },

  errorScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 25,
  },

  errorContent: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 16 },

  errorTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.textPrimary,
    marginTop: 14,
  },

  errorMessage: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },

  backButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 25,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 20,
  },

  backButtonText: {
    color: colors.surface,
    fontWeight: '800',
  },

  /* FIXED BOOKING BAR */

  bookingContainer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },

  bookButton: { backgroundColor: colors.primaryDark, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48 },

  disabledBookButton: { backgroundColor: colors.secondary },

  bookButtonText: { color: colors.surface, fontSize: 18, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  vehicleDivider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  vehicleSummary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vehicleThumbnail: { width: 64, height: 56, borderRadius: 12, backgroundColor: colors.secondary },
  vehicleThumbnailPlaceholder: {
    width: 64, height: 56, borderRadius: 12, backgroundColor: colors.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  disabledBookButtonText: { color: colors.textSecondary },
}));

export default styles;
