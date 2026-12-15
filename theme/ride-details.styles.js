import { StyleSheet } from 'react-native';
import { freshMobility as colors } from './colors';
import { MAX_W, withAlpha } from '../components/ui';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  /* HEADER */

  header: {
    minHeight: 58,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  headerBack: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  headerPlaceholder: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* SCROLL */

  scroll: { flex: 1 },
  scrollContent: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: 16,
  },

  /* CARDS */

  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },

  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.primary,
  },

  /* PRICE */

  priceHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },

  heroFare: { maxWidth: '100%', padding: 12, borderRadius: 12, backgroundColor: colors.accent },

  priceLabel: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },

  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  price: {
    fontSize: 27,
    fontWeight: '900',
    color: colors.textPrimary,
  },

  seatsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondary,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
    maxWidth: '100%',
  },

  seatsText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 5,
    flexShrink: 1,
  },

  /* JOURNEY */

  journeyContainer: {
    backgroundColor: withAlpha(colors.textPrimary, 0.20),
    padding: 12,
    borderRadius: 12,
  },

  journeyStop: { flexDirection: 'row', minHeight: 42 },

  journeyIconColumn: {
    width: 25,
    alignItems: 'center',
    paddingTop: 2,
  },

  originDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: colors.secondary,
  },

  journeyLine: {
    position: 'absolute',
    top: 8,
    bottom: -10,
    width: 2,
    backgroundColor: colors.border,
  },

  journeyTextColumn: {
    flex: 1,
    paddingLeft: 8,
    paddingBottom: 8,
  },

  locationLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 1,
    marginBottom: 5,
  },

  locationName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.surface,
  },

  /* DEPARTURE */

  departureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  departureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  departureLabel: {
    color: colors.surface,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  departureText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },

  /* SECTION HEADERS */

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderCompact: { marginBottom: 0 },
  directBanner: { backgroundColor: colors.secondary },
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

  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  driverIcon: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  driverText: {
    flex: 1,
    marginLeft: 13,
  },

  driverName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.secondary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 7,
  },

  driverStatus: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 5,
    textTransform: 'capitalize',
  },
  pendingBadge: { backgroundColor: colors.warningSurface },
  pendingStatus: { color: colors.warningForeground },
  rejectedBadge: { backgroundColor: colors.dangerSurface },

  /* VEHICLE */

  vehicleImage: {
    width: '100%',
    height: 175,
    borderRadius: 14,
    backgroundColor: colors.background,
    marginBottom: 13,
  },

  vehicleImageFallback: {
    width: '100%',
    height: 145,
    borderRadius: 14,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  vehicleName: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 9,
  },

  vehicleTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.secondary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },

  vehicleTypeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 6,
  },

  vehicleQuickInfo: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.subtleSurface,
  },

  quickInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  quickInfoText: {
    fontSize: 12,
    color: colors.textPrimary,
    fontWeight: '700',
    marginLeft: 7,
    flexShrink: 1,
  },

  descriptionContainer: {
    paddingTop: 17,
    marginTop: 5,
  },

  vehicleDescription: {
    fontSize: 13,
    lineHeight: 21,
    color: colors.textPrimary,
    marginTop: 10,
  },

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

  distanceRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  distanceTile: {
    flex: 1, minWidth: 0, backgroundColor: colors.subtleSurface, borderRadius: 12, padding: 12, gap: 4,
  },
  distanceLabel: { color: colors.textSecondary, fontSize: 12 },
  distanceValue: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },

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

  mapCaption: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 10,
  },

  /* LOADING */

  detailsLoadingBanner: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: colors.secondary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  detailsLoadingText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 9,
  },

  loadingContainer: {
    minHeight: 65,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    color: colors.textSecondary,
    fontSize: 12,
    marginLeft: 10,
  },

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

  bookingContainer: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  bookingPrice: {
    flexGrow: 1,
    flexBasis: 112,
  },

  bookingPriceLabel: {
    color: colors.textSecondary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },

  bookingPriceValue: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '900',
    marginTop: 4,
  },

  bookButton: {
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    flexBasis: 168,
    minHeight: 48,
    maxWidth: '100%',
  },

  disabledBookButton: {
    backgroundColor: colors.disabled,
    borderColor: colors.border,
  },

  bookButtonText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    marginRight: 9,
    flexShrink: 1,
  },
});

export default styles;
