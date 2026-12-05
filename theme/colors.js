// Centralized single source of truth for all application colors:
// Import: import { colors } from '../theme/colors'; or from '../../theme/colors';

export const colors = {
  // --- 1. Core Brand Colors ---
  // Main brand color (Indigo): used for primary buttons, links and active highlights
  primary: '#5B4BDB',

  // Darker indigo: used for headings, headers and pressed button states
  secondary: '#312E81',

  // Light pink/violet: used sparingly for small accents and decorations
  accent: '#F0ABFC',

  // --- 2. Canvas & Surfaces ---
  // Very light lavender: used as the background of screens
  background: '#F8F7FF',

  // Pure white: used for card backgrounds and text on primary buttons
  surface: '#FFFFFF',
  white: '#FFFFFF',

  // Soft lavender-grey: used for input field borders and divider lines
  border: '#D9D6F5',
  borderSubtle: '#E4E1F5',
  line: '#CFC9F5',

  // Soft tints for chips, pills and background gradients
  tint: '#EEEBFF',
  gradientEnd: '#E9E4FF',
  lightPurple: '#ECEAFF',
  lightPink: '#FBE9FF',

  // --- 3. Typography ---
  // Dark purple-grey: used for normal body text (softer than pure black)
  text: '#24213B',

  // Muted grey: used for secondary text, hints, placeholders, and timestamps
  textMuted: '#6B7280',
  textSecondary: '#77738F',
  muted: '#77738F',

  // --- 4. Semantic Feedback (Toasts, Badges, Status Alerts) ---
  // Success (Green)
  success: '#16A34A',
  successSoft: '#E8F7EE',

  // Warning (Amber)
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  amber: '#B45309',

  // Error / Danger (Red)
  error: '#DC2626',
  errorSoft: '#FEF2F2',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',

  // Information (Blue)
  info: '#2563EB',
  infoSoft: '#EFF6FF',

  // --- 5. Interactive & Utility ---
  star: '#F59E0B',
  greySoft: '#F1F0F7',
  grey: '#6B7280',
  disabled: '#D1D5DB',
  disabledText: '#9CA3AF',
  modalOverlay: 'rgba(0, 0, 0, 0.45)',
black: '#000000',
surfaceMuted: '#FBFBFE',
successText: '#166534',
warningText: '#B45309',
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