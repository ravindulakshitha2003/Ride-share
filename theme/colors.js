// Centralized single source of truth for all application colors:
// Import: import { colors } from '../theme/colors'; or from '../../theme/colors';

export const colors = {
  // --- 1. Core Brand Colors ---
  // Main brand color (Indigo): used for primary buttons, links and active highlights
  primary: '#203B60',

  // Darker indigo: used for headings, headers and pressed button states
  secondary: '#203B60',

  // Light pink/violet: used sparingly for small accents and decorations
  accent: '#E88D72',
  accentSoft: '#FBE5DD',
  accentDark: '#A8503A',

  // --- 2. Canvas & Surfaces ---
  // Very light lavender: used as the background of screens
  background: '#F5F3EE',

  // Pure white: used for card backgrounds and text on primary buttons
  surface: '#FFFFFF',
  white: '#FFFFFF',

  // Soft lavender-grey: used for input field borders and divider lines
  border: '#DAD6CC',
  borderSubtle: '#E8E4DB',
  line: '#D9D4C8',

  // Soft tints for chips, pills and background gradients
  tint: '#E6EBF3',
  gradientEnd: '#ECE8DF',
  lightPurple: '#ECEAFF',
  lightPink: '#FBE9FF',

  // --- 3. Typography ---
  // Dark purple-grey: used for normal body text (softer than pure black)
  text: '#1B2430',

  // Muted grey: used for secondary text, hints, placeholders, and timestamps
  textMuted: '#8A93A0',
  textSecondary: '#5B6676',
  muted: '#77738F',

  // --- 4. Semantic Feedback (Toasts, Badges, Status Alerts) ---
  // Success (Green)
  success: '#2F7D5B',
  successSoft: '#E3F1EA',

  // Warning (Amber)
  warning: '#B7791F',
  warningSoft: '#FBF0DC',
  amber: '#B7791F',

  // Error / Danger (Red)
  error: '#DC2626',
  errorSoft: '#FEF2F2',
  danger: '#C0392B',
  dangerSoft: '#FBE4E0',

  // Information (Blue)
  info: '#2F5D9E',
  infoSoft: '#E3ECF8',

  // --- 5. Interactive & Utility ---
  star: '#F59E0B',
  greySoft: '#ECEBE7',
  grey: '#6B7280',
  disabled: '#D1D5DB',
  disabledText: '#9CA3AF',
  modalOverlay: 'rgba(0, 0, 0, 0.45)',
black: '#000000',
surfaceMuted: '#FBFBFE',
successText: '#166534',
warningText: '#B45309',
};

// Keep the original place input colors for screens using its default appearance.
export const legacyPlaceInputColors = {
  blue: '#1F6FEB',
  placeholder: '#9AA7B4',
  border: '#E3E9EF',
  muted: '#6B7B8C',
  text: '#12263A',
  success: '#1F9D63',
  control: '#F1F5F9',
  divider: '#EEF2F6',
};

// Fresh Mobility is opt-in while legacy screens migrate to the approved palette.
const freshMobilityMint = '#f4f4f4';

export const freshMobility = {
  primary: '#167D8D',
  accent: '#FFB45B',
  secondary: freshMobilityMint,
  searchAction: freshMobilityMint,
  background: '#F5FAF9',
  surface: colors.white,
  textPrimary: '#202D32',
  textSecondary: '#52636A',
  subtleSurface: '#EAF3F1',
  border: '#ffffff',
  success: '#16835D',
  danger: '#DC3545',
  warning: '#FFB45B',
  disabled: '#CBD5D8',
  successSurface: freshMobilityMint,
  warningSurface: '#FFF0D8',
  dangerSurface: '#FDE9E7',
  warningForeground: '#844C13',
  successForeground: colors.successText,
  dangerForeground: colors.danger,
};

// White dashboard surfaces and semantic feedback, shared by the connected ride flows.
export const dashboardColors = {
  ...colors,
  ...freshMobility,
  primaryDark: '#0F4F6E',
  background: colors.white,
  gradientEnd: colors.white,
  secondary: freshMobility.secondary,
  accent: freshMobility.secondary,
  border: '#E3E8E7',
  borderSubtle: '#E3E8E7',
  line: '#D5DDDB',
  text: freshMobility.textPrimary,
  textMuted: freshMobility.textSecondary,
  tint: freshMobility.subtleSurface,
  grey: freshMobility.textSecondary,
  greySoft: freshMobility.secondary,
  warning: freshMobility.textSecondary,
  warningForeground: freshMobility.textSecondary,
  warningSurface: freshMobility.secondary,
  warningSoft: freshMobility.secondary,
  amber: freshMobility.textSecondary,
  successSurface: '#D9F4EB',
  successSoft: '#D9F4EB',
  success: freshMobility.successForeground,
  danger: freshMobility.dangerForeground,
  dangerSoft: freshMobility.dangerSurface,
  error: freshMobility.dangerForeground,
  info: freshMobility.primary,
  infoSoft: freshMobility.subtleSurface,
  lightPink: freshMobility.secondary,
  star: freshMobility.primary,
  disabledText: freshMobility.textSecondary,
  green: freshMobility.successForeground,
  lightBlue: freshMobility.subtleSurface,
};

// Form palette: login, register and add-vehicle pages.
// Same look as the "Confirm booking" page. Change a colour here and all of them follow.
export const formColors = {
  ...dashboardColors,
  // Headings. (dashboardColors.secondary is light grey, so a title would be invisible.)
  secondary: freshMobility.textPrimary,
  // Main action button: navy with white text
  button: dashboardColors.primaryDark,
  // Orange highlight: solid orange, soft orange background, and brown text on top of it
  highlight: freshMobility.accent,
  highlightSoft: freshMobility.warningSurface,
  highlightText: freshMobility.warningForeground,
  // Light grey background of small controls, such as the back button
  control: freshMobility.secondary,
  // Slightly darker border, so input boxes are easy to see on white
  border: dashboardColors.line,
  // Hint text inside empty input boxes
  placeholder: '#6B7A81',
  // Background of red error messages
  errorSoft: freshMobility.dangerSurface,
};

export default colors;


// theme/colors.js
// Change ACTIVE to switch the whole app: 'sky' | 'slate' | 'navy'
// const ACTIVE = 'navy';

// // Shared semantic colours (same in every theme)
// const semantic = {
//   success: '#16A34A',
//   successSoft: '#E8F7EE',
//   warning: '#D97706',
//   warningSoft: '#FEF3C7',
//   amber: '#B45309',
//   error: '#DC2626',
//   errorSoft: '#FEF2F2',
//   danger: '#DC2626',
//   dangerSoft: '#FEF2F2',
//   info: '#2563EB',
//   infoSoft: '#EFF6FF',
//   star: '#F59E0B',
//   grey: '#6B7280',
//   greySoft: '#F1F0F7',
//   disabled: '#D1D5DB',
//   disabledText: '#9CA3AF',
//   surface: '#FFFFFF',
//   white: '#FFFFFF',
// };

// const themes = {
//   // 1) #dbf2fc + #072d59 + #fd6e88
//   sky: {
//     primary: '#072D59',
//     secondary: '#0B4A8F',
//     accent: '#FD6E88',
//     highlight: '#FD6E88',
//     background: '#DBF2FC',
//     gradientEnd: '#BFE6F7',
//     border: '#A9CDE3',
//     borderSubtle: '#C3E0F0',
//     line: '#9EC4DC',
//     tint: '#CDEBFA',
//     lightPurple: '#D0ECFA',
//     lightPink: '#FFE0E6',
//     text: '#0A1F3D',
//     textMuted: '#5B6F86',
//     textSecondary: '#5B6F86',
//     muted: '#5B6F86',
//   },

//   // 2) #2e3440 + #D9DEE5 + #FF5F1F
//   slate: {
//     primary: '#2E3440',
//     secondary: '#1F242D',
//     accent: '#FF5F1F',
//     highlight: '#FF5F1F',
//     background: '#D9DEE5',
//     gradientEnd: '#C5CCD6',
//     border: '#B4BCC8',
//     borderSubtle: '#C8CED8',
//     line: '#AAB3C0',
//     tint: '#E6E9EE',
//     lightPurple: '#E1E5EB',
//     lightPink: '#FFE3D6',
//     text: '#1E232B',
//     textMuted: '#5F6773',
//     textSecondary: '#5F6773',
//     muted: '#5F6773',
//   },

//   // 3) #E9F0F5 + #172c45 + #ff693D
//   navy: {
//     primary: '#172C45',
//     secondary: '#0F1D30',
//     accent: '#FF693D',
//     highlight: '#FF693D',
//     background: '#E9F0F5',
//     gradientEnd: '#D3E1EB',
//     border: '#B9CAD8',
//     borderSubtle: '#D0DDE7',
//     line: '#AFC2D2',
//     tint: '#DCE8F0',
//     lightPurple: '#DFE9F0',
//     lightPink: '#FFE4DB',
//     text: '#12202F',
//     textMuted: '#5E6E7E',
//     textSecondary: '#5E6E7E',
//     muted: '#5E6E7E',
//   },
// };

// export const colors = { ...semantic, ...themes[ACTIVE] };

// export default colors;
