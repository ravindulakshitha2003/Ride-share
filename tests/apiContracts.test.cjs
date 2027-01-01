const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { loadApi } = require('./apiTestLoader.cjs');

test('all API domains use expected methods, paths, payloads and authentication', async () => {
  const seen = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    seen.push({ method: req.method, url: req.url, token: req.headers.authorization, body });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.includes('/invalid')) {
      res.writeHead(409).end(JSON.stringify({ success: false, message: 'Conflict', code: 'OTP_EXPIRED' }));
      return;
    }
    if (req.method === 'PUT' && req.url === '/api/auth/me') {
      if (body.includes('+94770000000')) {
        res.writeHead(409).end(JSON.stringify({ message: 'Mobile number already registered' }));
        return;
      }
      res.end(JSON.stringify({ user: { id: 'test', name: 'New name', profilePhotoUrl: 'https://example.invalid/photo.jpg' }, token: 'updated-token' }));
      return;
    }
    const data = req.url.includes('/search') ? [] : { code: '012345', id: 'test' };
    res.end(JSON.stringify({ success: true, data, results: [], notifications: [], unreadCount: 4, user: { id: 'test' } }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  try {
    const { load, setToken } = loadApi({ token: 'demo-token' });
    const clients = load('api/client.js');
    for (const client of [clients.identityClient, clients.rideClient, clients.bookingClient, clients.notificationClient, clients.mapClient]) {
      client.defaults.baseURL = 'http://127.0.0.1:' + server.address().port;
    }
    const auth = load('api/auth.js');
    const email = load('api/emailAuth.js');
    const ride = load('api/rideApi.js');
    const booking = load('api/bookingApi.js');
    const review = load('api/reviewApi.js');
    const vehicle = load('api/vehicleApi.js');
    const notification = load('api/notificationApi.js');
    const map = load('api/mapApi.js');
    const point = { name: 'Point', latitude: 6.9, longitude: 79.9 };
    const check = async (call, method, url, secret = 'Bearer demo-token') => {
      await call();
      const req = seen.at(-1);
      assert.equal(req.method, method);
      assert.equal(req.url, url);
      assert.equal(req.token, secret === null ? undefined : secret);
      return req;
    };
    await check(() => auth.loginUser({ email: 'test@example.com', password: 'test' }), 'POST', '/api/auth/login');
    await check(() => auth.getMe(), 'GET', '/api/auth/me');
    let updatedProfile;
    const profileUpdate = await check(async () => {
      updatedProfile = await auth.updateMyProfile({
        name: 'New name', dateOfBirth: '', email: 'ignored@example.invalid', role: 'driver',
      });
    }, 'PUT', '/api/auth/me');
    assert.match(profileUpdate.body, /name="name"\r\n\r\nNew name/);
    assert.match(profileUpdate.body, /name="dateOfBirth"\r\n\r\n\r\n/);
    assert.doesNotMatch(profileUpdate.body, /name="(?:mobile|gender|email|role|profilePhoto)"/);
    assert.equal(updatedProfile.token, 'updated-token');
    assert.equal(updatedProfile.user.photoUrl, updatedProfile.user.profilePhotoUrl);
    const uploadedProfile = await check(() => auth.updateMyProfile({
      photo: { name: 'profile.jpg', file: new Blob(['photo'], { type: 'image/jpeg' }) },
    }), 'PUT', '/api/auth/me');
    assert.match(uploadedProfile.body, /name="profilePhoto"; filename="profile.jpg"/);
    await assert.rejects(auth.updateMyProfile({ mobile: '+94770000000' }), error => error.response?.status === 409);
    await check(() => auth.googleLoginUser('test'), 'POST', '/api/auth/google');
    await check(() => auth.googleCompleteSignupUser({ googleSignupToken: 'test', mobile: '123' }), 'POST', '/api/auth/google/complete');
    // Multipart registration is kept as native FormData; the HTTP server can inspect its fields.
    const registration = await check(() => auth.registerUser({ fullName: 'Test User', mobile: '123', email: 'test@example.com', password: 'test', confirmPassword: 'test' }), 'POST', '/api/auth/register');
    assert.match(registration.body, /name="name"/);
    for (const [method, path, args] of [
      ['sendSignupCode', 'send-signup-code', ['test@example.com']],
      ['verifySignupCode', 'verify-signup-code', ['test@example.com', '123456']],
      ['requestPasswordReset', 'forgot-password', ['test@example.com']],
      ['verifyResetCode', 'verify-reset-code', ['test@example.com', '123456']],
      ['resetPassword', 'reset-password', ['token', 'new-password']],
    ]) await check(() => email[method](...args), 'POST', '/api/auth/' + path);
    await check(() => vehicle.getMyVehicles(), 'GET', '/api/vehicles/me');
    const form = new FormData();
    form.append('brand', 'Test');
    const upload = await check(() => vehicle.createVehicle(form), 'POST', '/api/vehicles');
    assert.match(upload.body, /name="brand"/);
    await check(() => vehicle.getDriverVehicleDetails('driver', 'vehicle'), 'POST', '/api/drivers/getDriver&Vehical');
    await check(() => ride.publishRide({ vehicleId: 'vehicle' }), 'POST', '/api/v1/route-matching/publish');
    await check(() => ride.searchAvailableRides({ pickup: point, dropoff: point, seats: 1 }), 'POST', '/api/v1/route-matching/search');
    await check(() => ride.fetchRideDetails('ride'), 'GET', '/api/v1/route-matching/ride');
    const created = await check(() => booking.bookRideSeat({ routeId: 'ride', seats: 1, driver: 'driver', passengerOrigin: point, passengerDestination: point, pickupPoint: point, dropoffPoint: point }), 'POST', '/api/v1/bookings');
    assert.equal(JSON.parse(created.body).matchedJourney.pickupMode, 'WALK_TO_ROUTE');
    await check(() => booking.getIncomingRequests({ rideId: 'ride' }), 'GET', '/api/v1/bookings/driver/requests?status=PENDING&rideId=ride');
    const submitted = await check(() => booking.bookRideSeat({
      routeId: 'ride', seats: 2, passengerOrigin: { ...point, name: 'Home' },
      passengerDestination: { ...point, name: 'Work' },
      pickupPoint: { ...point, name: 'Meeting point' }, dropoffPoint: { ...point, name: 'Exit point' },
      note: 'Meet at gate', pickupWalkDistanceM: 0, requestedTravel: { date: '2027-01-12', timezone: 'Asia/Colombo' },
      expectedFare: { perSeat: '250.00', currency: 'LKR' },
    }), 'POST', '/api/v1/bookings');
    const submittedBody = JSON.parse(submitted.body);
    assert.equal(submittedBody.passengerJourney.origin.name, 'Home');
    assert.equal(submittedBody.matchedJourney.pickupPoint.name, 'Meeting point');
    assert.equal(submittedBody.matchedJourney.dropoffWalkDistanceM, null);
    assert.equal(submittedBody.note, 'Meet at gate');
    assert.equal(submittedBody.expectedFare.perSeat, '250.00');
    await check(() => booking.getAllPassengerRequests(), 'GET', '/api/v1/bookings/passenger');
    await check(() => booking.getRequestDetails('book'), 'GET', '/api/v1/bookings/driver/requests/book');
    await check(() => booking.getPassengerBookingById('book'), 'GET', '/api/v1/bookings/book');
    for (const [method, suffix, args] of [['acceptRequest','accept',[]], ['rejectRequest','reject',['reason']], ['cancelBooking','cancel',['reason']], ['completeBooking','complete',['012345']]]) {
      await check(() => booking[method]('book', ...args), 'PATCH', '/api/v1/bookings/book/' + suffix);
    }
    await check(() => booking.revealCompletionCode('book'), 'POST', '/api/v1/bookings/book/completion-code');
    await check(() => booking.getRidePeopleDetails('driver','ride'), 'GET', '/api/v1/bookings/ride-details/ride/driver');
    await check(() => review.getReviewContext('book'), 'GET', '/api/reviews/booking/book/context');
    await check(() => review.createReview({ bookingId: 'book', revieweeId: 'driver', rating: 5 }), 'POST', '/api/reviews');
    await check(() => review.updateReview('review', { rating: 4 }), 'PATCH', '/api/reviews/review');
    await check(() => review.getUserReviews('driver'), 'GET', '/api/reviews/user/driver?type=received&page=1&limit=10');
    await check(() => review.getReviewById('review'), 'GET', '/api/reviews/review');
    await check(() => notification.fetchNotifications(), 'GET', '/api/notifications?page=1&limit=20');
    await check(() => notification.fetchUnreadCount(), 'GET', '/api/notifications/unread-count');
    await check(() => notification.markNotificationAsRead('notification'), 'PATCH', '/api/notifications/notification/read');
    await check(() => notification.markAllNotificationsAsRead(), 'PATCH', '/api/notifications/read-all');
    await check(() => map.searchPlaces('Colombo'), 'GET', '/api/geocode/search?q=Colombo', null);
    assert.equal(seen.at(-1).token, undefined);
    await assert.rejects(booking.completeBooking('invalid', '012345'), { status: 409, code: 'OTP_EXPIRED' });
    setToken(null);
    await assert.rejects(auth.updateMyProfile({ name: 'No session' }), { status: 401, code: 'MISSING_TOKEN' });
    await assert.rejects(booking.getAllPassengerRequests(), { status: 401, code: 'MISSING_TOKEN' });
    setToken('new-token');
    await check(() => booking.getAllPassengerRequests(), 'GET', '/api/v1/bookings/passenger', 'Bearer new-token');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('profile editing sends changes only and validates optional fields and photos', () => {
  const { load } = loadApi();
  const { createProfileDraft, getProfileChanges, validateProfileChanges, prepareProfilePhoto } = load('utils/profileEditing.js');
  const original = createProfileDraft({ name: 'Old name', mobile: '+94771234567', email: 'a@example.invalid', role: 'driver' });
  assert.deepEqual(getProfileChanges(original, { ...original, name: ' New name ' }), { name: 'New name' });
  assert.deepEqual(getProfileChanges(original, original), {});
  assert.deepEqual(validateProfileChanges({ name: 'New name', mobile: '0771234567', gender: 'prefer_not_to_say', dateOfBirth: '2000-02-29' }, new Date(2026, 11, 24)), {});
  assert.deepEqual(Object.keys(validateProfileChanges({ name: '', mobile: '123', gender: 'unknown', dateOfBirth: '2020-02-30' })), ['name', 'mobile', 'gender', 'dateOfBirth']);
  assert.ok(validateProfileChanges({ dateOfBirth: '2020-01-01' }, new Date(2026, 11, 24)).dateOfBirth);
  assert.deepEqual(validateProfileChanges({ dateOfBirth: '' }), {});
  const photo = prepareProfilePhoto({ uri: 'file:///photo.png', fileSize: 100 });
  assert.equal(photo.type, 'image/png');
  assert.equal(photo.name, 'profile.png');
  assert.deepEqual(getProfileChanges(original, original, photo), { photo });
  assert.throws(() => prepareProfilePhoto({ uri: 'file:///photo.heic', mimeType: 'image/heic' }), /JPEG, PNG or WebP/);
  assert.throws(() => prepareProfilePhoto({ uri: 'file:///photo.jpg', fileSize: 5 * 1024 * 1024 + 1 }), /5 MB/);
});

test('the profile update refreshes the stored JWT before sharing the returned user', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const babel = require('@babel/core');
  const { code } = babel.transformSync(fs.readFileSync(path.join(__dirname, '../context/authContext.jsx'), 'utf8'), {
    babelrc: false, configFile: false,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  });
  const updated = { id: 'user-1', name: 'New name' };
  const events = [];
  let storageFailed = false;
  let response = { user: updated, token: 'replacement-jwt' };
  const react = {
    createContext: () => ({ Provider: 'AuthProvider' }),
    createElement: (type, props) => props,
    useState: value => [value, next => events.push(['user', next])],
    useCallback: callback => callback,
    useEffect: () => {},
  };
  const modules = {
    react,
    'expo-secure-store': { setItemAsync: async (key, token) => {
      if (storageFailed) throw new Error('Storage unavailable');
      events.push(['token', key, token]);
    } },
    '../api/client': { TOKEN_KEY: 'access_token' },
    '../api/auth': { updateMyProfile: async () => response },
    '../utils/googleSignIn': {},
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => modules[name], module, module.exports);
  const { value: context } = module.exports.AuthProvider({ children: null });
  assert.equal(await context.updateProfile({ name: 'New name' }), updated);
  assert.deepEqual(events, [['token', 'access_token', 'replacement-jwt'], ['user', updated]]);
  storageFailed = true;
  await assert.rejects(context.updateProfile({ name: 'New name' }), /session could not be refreshed/);
  assert.equal(events.length, 2);
  response = { user: updated };
  await assert.rejects(context.updateProfile({ name: 'New name' }), /response was incomplete/);
  assert.equal(events.length, 2);
});

test('gateway URL switches the service origins while keeping the map service independent', () => {
  const previousGateway = process.env.EXPO_PUBLIC_GATEWAY_URL;
  const previousMap = process.env.EXPO_PUBLIC_MAP_API_URL;
  try {
    process.env.EXPO_PUBLIC_GATEWAY_URL = 'http://127.0.0.1:8080/';
    process.env.EXPO_PUBLIC_MAP_API_URL = 'http://127.0.0.1:5000';
    const { load } = loadApi();
    const { API_URLS } = load('config/apiConfig.js');
    for (const service of ['identity', 'rides', 'bookings', 'notifications']) {
      assert.equal(API_URLS[service], 'http://127.0.0.1:8080');
    }
    assert.equal(API_URLS.map, 'http://127.0.0.1:5000');
  } finally {
    if (previousGateway === undefined) delete process.env.EXPO_PUBLIC_GATEWAY_URL;
    else process.env.EXPO_PUBLIC_GATEWAY_URL = previousGateway;
    if (previousMap === undefined) delete process.env.EXPO_PUBLIC_MAP_API_URL;
    else process.env.EXPO_PUBLIC_MAP_API_URL = previousMap;
  }
});
