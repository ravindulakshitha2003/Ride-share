import { StyleSheet } from 'react-native';
import { dashboardColors as colors, freshMobility } from './colors';
import { MAX_W, withAlpha } from '../components/ui';
import { withFont } from '../components/ride/rideDesign';

const styles = StyleSheet.create(withFont({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* HEADER */

  header: { minHeight: 60, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },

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

  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },

  heroCard: { borderRadius: 20, padding: 16, marginBottom: 12, gap: 14, overflow: 'hidden' },

  /* PRICE */

  priceHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },

  heroFare: { maxWidth: '100%', backgroundColor: withAlpha(freshMobility.accent, 0.34), paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },

  priceLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '600', marginBottom: 2 },


  price: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },

  seatsBadge: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12 },

  seatsText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },

  /* JOURNEY */

  journeyContainer: { gap: 2 },

  journeyStop: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 44 },

  journeyIconColumn: { width: 24, alignSelf: 'stretch', alignItems: 'center', paddingTop: 4 },

  originDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.surface, marginTop: 3 },

  journeyLine: { position: 'absolute', top: 19, bottom: -4, width: 2, backgroundColor: withAlpha(colors.primary, 0.24) },

  journeyTextColumn: { flex: 1, minWidth: 0, paddingLeft: 8, paddingBottom: 8 },

  locationLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },

  locationName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginTop: 2 },

  /* DEPARTURE */

  departureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  departureIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: withAlpha(colors.primary, 0.11), alignItems: 'center', justifyContent: 'center' },

  departureLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },

  departureText: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginTop: 2 },

  /* SECTION HEADERS */

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderCompact: { marginBottom: 0 },
  subsectionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 12 },
  subsectionDivider: { height: 1, backgroundColor: colors.border, marginVertical: 16 },

  sectionIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  sectionHeadingText: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 4,
  },

  /* DETAIL ROWS */

  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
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
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 9,
    flexShrink: 1,
  },

  detailValue: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
    flex: 1,
  },

  /* DRIVER */




  driverName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  verificationBadge: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },

  driverStatus: { fontSize: 12, fontWeight: '600', flexShrink: 1 },

  /* VEHICLE */



  vehicleName: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },


  vehicleTypeText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  vehicleQuickInfo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 5 },


  quickInfoText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },



  /* EXPAND BUTTON */

  expandButton: {
    backgroundColor: colors.secondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  expandButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  expandIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  expandTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.textPrimary,
  },

  expandSubtitle: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 4,
  },

  /* MAP TABS */

  distanceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  distanceTile: { flexGrow: 1, flexBasis: 128, minWidth: 0, padding: 10, borderRadius: 12, gap: 3 },
  distanceLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  distanceValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },

  locationTabs: {
    flexDirection: 'row',
    backgroundColor: colors.secondary,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },

  locationTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 9,
  },

  activeLocationTab: {
    backgroundColor: colors.primary,
  },

  locationTabText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 6,
    flexShrink: 1,
  },

  activeLocationTabText: {
    color: colors.surface,
  },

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
    fontSize: 12,
    textAlign: 'center',
    marginTop: 9,
  },

  mapCaption: { color: colors.textSecondary, fontSize: 12 },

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

  bookingContainer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },

  bookingPrice: { flexGrow: 1, flexBasis: 92 },

  bookingPriceLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },

  bookingPriceValue: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', marginTop: 2 },

  bookButton: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexGrow: 1, flexBasis: 168, minHeight: 48, maxWidth: '100%' },

  disabledBookButton: { backgroundColor: colors.secondary },

  bookButtonText: { color: colors.surface, fontSize: 15, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  vehicleSummary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vehicleThumbnail: { width: 64, height: 56, borderRadius: 12, backgroundColor: colors.secondary },
  vehicleThumbnailPlaceholder: {
    width: 64, height: 56, borderRadius: 12, backgroundColor: colors.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  disclosure: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  disabledBookButtonText: { color: colors.textSecondary },
}));

export default styles;
