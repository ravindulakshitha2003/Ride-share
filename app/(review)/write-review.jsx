// app/(review)/write-review.jsx
// =============================================================================
// "Rate your trip" page. Creates a new review, or edits my existing one for
// the same booking. All logic lives in hooks/useReviewForm.jsx.
//
// Open it from a COMPLETED booking with:
//   router.push({ pathname: '/write-review', params: { bookingId } })
//
// The server decides who is being reviewed (driver or passenger) from the
// booking, so only the bookingId is passed.
// =============================================================================

import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import useReviewForm from '../../hooks/useReviewForm';
import StarPicker from '../../components/review/StarPicker';
import {
  Avatar,
  Card,
  Chip,
  LoadingPill,
  MAX_W,
  PageShell,
  PressScale,
  R,
  RoleChip,
  RouteTimeline,
  SectionTitle,
  SHADOW,
  ShimmerCard,
  SkelBox,
  SP,
  StarRow,
  StateView,
  ui,
} from '../../components/review/reviewUi';
import { COMMENT_MAX, RATING_LABELS } from '../../config/reviewConfig';
import { firstName, formatShortDate } from '../../utils/reviewFormat';
import { dashboardColors as C } from '../../theme/colors';

/* ---------- Loading skeleton (same blocks as the real form) ---------- */
function FormSkeleton() {
  return (
    <View>
      <LoadingPill text="Loading trip..." />
      <ShimmerCard>
        <View style={ui.row}>
          <SkelBox width={44} height={44} radius={22} strong />
          <View style={[ui.flex, { marginLeft: SP.md }]}>
            <SkelBox width={120} height={9} radius={4} />
            <SkelBox width="50%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
        <SkelBox width="70%" height={16} radius={6} style={{ marginTop: SP.xl }} />
        <SkelBox width="60%" height={16} radius={6} style={{ marginTop: SP.lg }} />
      </ShimmerCard>
      <ShimmerCard style={{ alignItems: 'center' }}>
        <SkelBox width={110} height={16} radius={6} />
        <SkelBox width={250} height={46} radius={R.md} strong style={{ marginTop: SP.lg }} />
        <SkelBox width={100} height={32} radius={16} style={{ marginTop: SP.md }} />
      </ShimmerCard>
      <ShimmerCard>
        <SkelBox width={130} height={16} radius={6} />
        <SkelBox width="100%" height={120} radius={R.md} style={{ marginTop: SP.lg }} />
      </ShimmerCard>
    </View>
  );
}

/* ---------- Shown after a successful save ---------- */
function SuccessView({ review, wasEdit, onDone, onSeeReviews, onEdit }) {
  return (
    <Card style={styles.success}>
      <View style={styles.successIcon}>
        <Icon name="check-circle-outline" size={40} color={C.success} />
      </View>
      <Text style={styles.successTitle}>{wasEdit ? 'Review updated' : 'Thanks for your feedback!'}</Text>
      <StarRow rating={review.rating} size={22} style={{ marginTop: SP.md }} />
      <Text style={styles.successMessage}>
        Your review helps keep Share-Ride safe and friendly for everyone.
      </Text>

      {/* Full-width wrapper so the buttons stretch inside the centered card */}
      <View style={styles.fullWidth}>
        <PressScale onPress={onDone} style={[styles.primaryBtn, styles.fullBtn]} label="Done">
          <Icon name="check" size={20} color={C.white} />
          <Text style={styles.primaryText}>Done</Text>
        </PressScale>
        <PressScale onPress={onSeeReviews} style={[styles.outlineBtn, styles.fullBtn]} label="See my reviews">
          <Icon name="star-circle-outline" size={20} color={C.primary} />
          <Text style={styles.outlineText}>See my reviews</Text>
        </PressScale>
      </View>
      <Pressable onPress={onEdit} accessibilityRole="button" style={styles.linkBtn}>
        <Text style={styles.linkText}>Edit review</Text>
      </Pressable>
    </Card>
  );
}

export default function WriteReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
 const { bookingId, passengerId, driverId } = useLocalSearchParams();
 const form = useReviewForm(bookingId, { passengerId, driverId });
  const [focused, setFocused] = useState(false); // comment box focus style
  const [justSavedEdit, setJustSavedEdit] = useState(false);

  const { context } = form;
  const reviewee = context?.reviewee;
  const showForm = !form.loading && !form.loadError && context?.canReview && !form.savedReview;

  async function handleSubmit() {
    const wasEdit = form.isEdit;
    const saved = await form.submit();
    if (saved) setJustSavedEdit(wasEdit);
  }

  // ---------- body for each state ----------
  let body;
  if (form.loading) {
    body = <FormSkeleton />;
  } else if (form.loadError) {
    body = <StateView type="error" title="Couldn't load this trip" message={form.loadError} onAction={form.reload} />;
  } else if (form.savedReview) {
    body = (
      <SuccessView
        review={form.savedReview}
        wasEdit={justSavedEdit}
        onDone={() => (router.canGoBack() ? router.back() : router.replace('/reviews'))}
        onSeeReviews={() => router.replace({ pathname: '/reviews', params: { tab: 'written' } })}
        onEdit={form.startEditing}
      />
    );
  } else if (!context?.canReview) {
    body = (
      <StateView
        icon={context?.myReview ? 'eye-off-outline' : 'clock-outline'}
        title="You can't review this trip"
        message={context?.reason || 'Reviews open once the trip is completed.'}
        actionLabel="Go back"
        actionIcon="arrow-left"
        onAction={() => router.back()}
      />
    );
  } else {
    body = (
      <View>
        {/* Who + which trip */}
        <Card>
          <View style={ui.row}>
            <Avatar role={reviewee.role} size={44} />
            <View style={[ui.flex, { marginLeft: SP.md }]}>
              <Text style={styles.eyebrow}>How was your trip with</Text>
              <Text style={styles.name} numberOfLines={1}>
                {firstName(reviewee.name)}
              </Text>
            </View>
            <RoleChip role={reviewee.role} />
          </View>
          {context.ride && (context.ride.from || context.ride.to) && (
            <View style={{ marginTop: SP.lg }}>
              <RouteTimeline from={context.ride.from} to={context.ride.to} />
            </View>
          )}
          {!!context.ride?.date && (
            <Chip
              icon="calendar-blank-outline"
              label={formatShortDate(context.ride.date)}
              tone="grey"
              style={{ marginTop: SP.lg }}
            />
          )}
        </Card>

        {/* Stars */}
        <Card style={{ alignItems: 'center' }}>
          <SectionTitle>Your rating</SectionTitle>
          <StarPicker value={form.rating} onChange={form.setRating} disabled={form.submitting} />
        </Card>

        {/* Comment */}
        <Card>
          <View style={[ui.row, { marginBottom: SP.md }]}>
            <SectionTitle style={{ marginBottom: 0 }}>Add a comment</SectionTitle>
            <Text style={[styles.optional, form.needsComment && { color: C.danger }]}>
              {form.needsComment ? ' required' : ' optional'}
            </Text>
          </View>

          {/* Quick phrases (tap to add / remove) */}
          {form.phrases.length > 0 && (
            <View style={styles.phrases}>
              {form.phrases.map((p) => {
                const selected = form.comment.includes(p);
                return (
                  <Pressable
                    key={p}
                    onPress={() => form.togglePhrase(p)}
                    disabled={form.submitting}
                    style={[styles.phrase, selected && styles.phraseOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${p}`}
                  >
                    <Icon name={selected ? 'check' : 'plus'} size={16} color={selected ? C.white : C.primary} />
                    <Text style={[styles.phraseText, { color: selected ? C.white : C.primary }]}>{p}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <TextInput
            value={form.comment}
            onChangeText={form.setComment}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            editable={!form.submitting}
            placeholder={
              form.rating && form.rating <= 3
                ? 'What could have been better?'
                : `Tell others what ${firstName(reviewee.name)} did well`
            }
            placeholderTextColor={C.textMuted}
            multiline
            maxLength={COMMENT_MAX}
            textAlignVertical="top"
            style={[styles.input, focused && styles.inputFocused, !!form.validationError && styles.inputError]}
            accessibilityLabel="Comment"
          />

          <View style={[ui.row, { marginTop: SP.sm }]}>
            <Text style={styles.errorText}>{form.validationError ?? ''}</Text>
            <Text style={styles.counter}>
              {form.comment.length}/{COMMENT_MAX}
            </Text>
          </View>
        </Card>

        {/* Privacy note */}
        <View style={styles.notice}>
          <Icon name="shield-lock-outline" size={20} color={C.grey} />
          <Text style={styles.noticeText}>
            Only your first name, rating and comment are shown. Please don't include phone numbers or other personal
            details.
          </Text>
        </View>

        {/* Save failed */}
        {!!form.submitError && (
          <View style={[styles.notice, { backgroundColor: C.dangerSoft }]} accessibilityRole="alert">
            <Icon name="alert-circle-outline" size={20} color={C.danger} />
            <Text style={[styles.noticeText, { color: C.danger }]}>{form.submitError}</Text>
          </View>
        )}
      </View>
    );
  }

  const buttonDisabled = form.submitting || (form.isEdit && !form.hasChanges);

  return (
    <PageShell>
      <Stack.Screen options={{ title: form.isEdit && !form.savedReview ? 'Edit review' : 'Rate your trip' }} />
      <KeyboardAvoidingView
        style={ui.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView
          contentContainerStyle={[ui.content, { paddingTop: SP.lg, paddingBottom: SP.xxxl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {body}
        </ScrollView>

        {/* Bottom action bar (only while the form is shown) */}
        {showForm && (
          <View style={[styles.bar, { paddingBottom: insets.bottom + SP.lg }]}>
            <View style={styles.barInner}>
              <PressScale
                onPress={handleSubmit}
                disabled={buttonDisabled}
                style={[styles.primaryBtn, buttonDisabled && styles.btnDisabled]}
                label={form.isEdit ? 'Save changes' : 'Submit review'}
              >
                {form.submitting ? (
                  <ActivityIndicator color={C.white} />
                ) : (
                  <>
                    <Icon name={form.isEdit ? 'content-save-outline' : 'send'} size={20} color={C.white} />
                    <Text style={styles.primaryText}>
                      {form.isEdit ? 'Save changes' : 'Submit review'}
                      {form.rating ? ` · ${RATING_LABELS[form.rating]}` : ''}
                    </Text>
                  </>
                )}
              </PressScale>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </PageShell>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: C.textMuted, textTransform: 'uppercase' },
  name: { fontSize: 16, fontWeight: '800', color: C.text, marginTop: 1 },
  optional: { fontSize: 12, color: C.textMuted, fontWeight: '700' },

  phrases: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: SP.sm },
  phrase: {
    height: 32,
    borderRadius: R.pill,
    paddingHorizontal: SP.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.tint,
    marginRight: SP.sm,
    marginBottom: SP.sm,
  },
  phraseOn: { backgroundColor: C.primary },
  phraseText: { fontSize: 13, fontWeight: '700', marginLeft: 4 },

  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    backgroundColor: C.surface,
    padding: SP.md,
    fontSize: 15,
    lineHeight: 21,
    color: C.text,
  },
  inputFocused: { borderColor: C.primary, borderWidth: 1.5 },
  inputError: { borderColor: C.danger },
  errorText: { flex: 1, fontSize: 12, color: C.danger, fontWeight: '700', marginRight: SP.sm },
  counter: { fontSize: 12, color: C.textMuted },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: C.greySoft,
    borderRadius: R.md,
    padding: SP.md,
    marginBottom: SP.lg,
  },
  noticeText: { flex: 1, marginLeft: SP.sm, fontSize: 13, lineHeight: 19, color: C.textSecondary },

  bar: {
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    paddingTop: SP.lg,
    ...SHADOW,
  },
  barInner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg },
  primaryBtn: {
    height: 50,
    borderRadius: R.md,
    backgroundColor: C.success,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { backgroundColor: C.disabled },
  primaryText: { color: C.white, fontSize: 15, fontWeight: '800', marginLeft: SP.sm },
  outlineBtn: {
    height: 50,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.primary,
    backgroundColor: C.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineText: { color: C.primary, fontSize: 15, fontWeight: '800', marginLeft: SP.sm },
  fullWidth: { alignSelf: 'stretch' },
  fullBtn: { marginTop: SP.md },
  linkBtn: { marginTop: SP.md, padding: SP.sm },
  linkText: { color: C.primary, fontWeight: '800', fontSize: 14 },

  success: { alignItems: 'center', paddingVertical: SP.xxl },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: 20, fontWeight: '800', color: C.textPrimary, marginTop: SP.lg, textAlign: 'center' },
  successMessage: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.md,
    marginBottom: SP.md,
    lineHeight: 20,
  },
});
