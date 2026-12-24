export const PROFILE_GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const MIN_PROFILE_BIRTH_DATE = new Date(1920, 0, 1);

// Match the minimum age used by the registration form.
export function adultProfileBirthDate(today = new Date()) {
  return new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
}

// Make an editable copy of the account without including credentials or role.
export function createProfileDraft(user) {
  return {
    name: user.name ?? '',
    mobile: user.mobile ?? '',
    gender: user.gender ?? '',
    dateOfBirth: user.dateOfBirth?.slice(0, 10) ?? '',
  };
}

// Preserve optional legacy values and send only fields that changed.
export function getProfileChanges(original, draft, photo) {
  const changes = {};
  for (const key of Object.keys(original)) {
    const value = draft[key].trim();
    if (value !== original[key].trim()) changes[key] = value;
  }
  if (photo) changes.photo = photo;
  return changes;
}

// Reject impossible dates and keep date-only values independent of UTC offsets.
export function parseProfileBirthDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

// Validate changed fields with the identity service and sign-up rules.
export function validateProfileChanges(changes, today = new Date()) {
  const errors = {};
  if (changes.name !== undefined && (!changes.name || changes.name.length > 100)) {
    errors.name = 'Enter a name of 1 to 100 characters.';
  }
  if (changes.mobile !== undefined && !/^(?:0\d{9}|\+94\d{9})$/.test(changes.mobile)) {
    errors.mobile = 'Use a Sri Lankan mobile number, such as +94771234567.';
  }
  if (changes.gender !== undefined && !PROFILE_GENDERS.some(({ value }) => value === changes.gender)) {
    errors.gender = 'Choose a gender option.';
  }
  if (changes.dateOfBirth) {
    const date = parseProfileBirthDate(changes.dateOfBirth);
    if (!date || date < MIN_PROFILE_BIRTH_DATE) {
      errors.dateOfBirth = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (date > adultProfileBirthDate(today)) {
      errors.dateOfBirth = 'You must be at least 18 years old.';
    }
  }
  return errors;
}

const PHOTO_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Build a native multipart file, enforcing the same limit and formats as Multer.
export function prepareProfilePhoto(asset) {
  const extension = (/\.([a-z0-9]+)(?:\?.*)?$/i.exec(asset.uri || '')?.[1]
    || /\.([a-z0-9]+)$/i.exec(asset.fileName || '')?.[1])?.toLowerCase();
  const inferredType = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[extension];
  const type = asset.mimeType || asset.file?.type || inferredType;
  if (!asset.uri || !PHOTO_EXTENSIONS[type]) {
    throw new Error('Choose a JPEG, PNG or WebP image.');
  }
  const size = asset.fileSize ?? asset.file?.size;
  if (typeof size === 'number' && size > 5 * 1024 * 1024) {
    throw new Error('Choose an image that is 5 MB or smaller.');
  }
  return { uri: asset.uri, type, name: `profile.${PHOTO_EXTENSIONS[type]}`, file: asset.file };
}
