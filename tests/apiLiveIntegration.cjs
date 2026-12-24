const assert = require('node:assert/strict');
const fs = require('fs'),
  path = require('path'),
  {
    createRequire
  } = require('module'),
  {
    pathToFileURL
  } = require('url'),
  {
    randomBytes
  } = require('crypto'),
  {
    once
  } = require('events');
const root = path.resolve(__dirname, '../../../backend/Ride_share_Backend');
const b = path.join(root, 'bookin_service'),
  r = path.join(root, 'rideshare_service'),
  a = path.join(root, 'authentication_service'),
  n = path.join(root, 'Notification_service');
const breq = createRequire(path.join(b, 'package.json')),
  areq = createRequire(path.join(a, 'package.json')),
  nreq = createRequire(path.join(n, 'package.json'));
const { Client } = breq('pg');
const loader = require('./apiTestLoader.cjs');
const cfg = breq('dotenv').parse(fs.readFileSync(path.join(b, '.env')));
const original = new URL(process.env.DATABASE_URL || cfg.DATABASE_URL);
const tmp = 'share_ride_api_test_' + randomBytes(5).toString('hex');
const mongo = areq('mongoose'),
  mongoN = nreq('mongoose');
const srv = [],
  pools = [];
const load = (dir, file) => import(pathToFileURL(path.join(dir, file)).href);
async function listen(app) {
  const s = app.listen(0, '127.0.0.1');
  srv.push(s);
  await once(s, 'listening');
  return 'http://127.0.0.1:' + s.address().port;
}
async function main() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(original.hostname)) throw Error('Local PostgreSQL required');
  const admin = new Client({
    connectionString: original.href,
    connectionTimeoutMillis: 5000
  });
  await admin.connect();
  let created = false;
  try {
    await admin.query('CREATE DATABASE "' + tmp + '"');
    created = true;
    const db = new URL(original);
    db.pathname = '/' + tmp;
    const conn = new Client({
      connectionString: db.href
    });
    await conn.connect();
    try {
      for (const dir of [path.join(r, 'src/migrations'), path.join(b, 'database/migrations')]) for (const file of fs.readdirSync(dir).sort()) if (file.endsWith('.sql')) await conn.query(fs.readFileSync(path.join(dir, file), 'utf8'));
    } finally {
      await conn.end();
    }
    Object.assign(process.env, {
      DATABASE_URL: db.href,
      PG_HOST: db.hostname,
      PG_PORT: db.port || '5432',
      PG_DATABASE: tmp,
      PG_USER: decodeURIComponent(db.username),
      PG_PASSWORD: decodeURIComponent(db.password),
      JWT_SECRET: randomBytes(32).toString('hex'),
      DEV_SKIP_RIDE_SERVICE: 'false'
    });
    const rideApp = (await load(r, 'src/app.js')).default;
    pools.push((await load(r, 'src/db/pool.js')).default);
    process.env.RIDE_SERVICE_URL = await listen(rideApp);
    await mongo.connect('mongodb://127.0.0.1:27017/', {
      dbName: tmp,
      serverSelectionTimeoutMS: 5000
    });
    const User = (await load(a, 'models/User.js')).default;
    const Vehicle = (await load(a, 'models/Vehicle.js')).default;
    const password = 'ApiTestPassword123!';
    const passwordHash = await areq('bcrypt').hash(password, 10);
    const driver = await User.create({
      name: 'API Driver',
      mobile: '0710000001',
      email: 'driver@example.com',
      passwordHash,
      role: 'driver',
      emailVerified: true,
      profilePhotoUrl: 'https://example.invalid/driver.png',
      profilePhotoPublicId: 'test-driver'
    });
    const passenger = await User.create({
      name: 'API Passenger',
      mobile: '0710000002',
      email: 'passenger@example.com',
      passwordHash,
      role: 'passenger',
      emailVerified: true,
      profilePhotoUrl: 'https://example.invalid/passenger.png',
      profilePhotoPublicId: 'test-passenger'
    });
    const driverId = String(driver._id),
      passengerId = String(passenger._id);
    const driverProfileId = new mongo.Types.ObjectId();
    await (await load(a, 'models/Driver.js')).default.collection.insertOne({
      _id: driverProfileId,
      driverId: driver._id,
      verificationStatus: 'approved',
      nicNumber: 'test-nic',
      drivingLicenceNumber: 'test-license'
    });
    const vehicleId = String(new mongo.Types.ObjectId());
    // Insert a synthetic approved vehicle without invoking external image storage.
    await Vehicle.collection.insertOne({
      _id: new mongo.Types.ObjectId(vehicleId),
      driver: driverProfileId,
      vehicleType: 'car',
      brand: 'Test',
      model: 'Car',
      passengerSeats: 3,
      status: 'approved',
      plateNumber: 'TEST-001'
    });
    const identity = areq('express')();
    identity.use(areq('express').json());
    identity.use('/api/auth', (await load(a, 'routes/authRoute.js')).default);
    identity.use('/api/vehicles', (await load(a, 'routes/vehicleRoute.js')).default);
    identity.use('/api/drivers', (await load(a, 'routes/driverRoute.js')).default);
    identity.use('/api/reviews', (await load(a, 'routes/reviewRoute.js')).default);
    process.env.AUTH_SERVICE_URL = await listen(identity);
    const bookingApp = (await load(b, 'src/app.js')).default;
    pools.push((await load(b, 'src/config/db.js')).pool);
    const bookingURL = await listen(bookingApp);
    await mongoN.connect('mongodb://127.0.0.1:27017/', {
      dbName: tmp + '_notifications',
      serverSelectionTimeoutMS: 5000
    });
    const notificationApp = nreq('express')();
    notificationApp.use('/api/notifications', (await load(n, 'src/notificationRoutes.js')).default);
    const nURL = await listen(notificationApp);
    const {
      load: api,
      setToken
    } = loader.loadApi();
    const clients = api('api/client.js');
    clients.identityClient.defaults.baseURL = process.env.AUTH_SERVICE_URL;
    clients.rideClient.defaults.baseURL = process.env.RIDE_SERVICE_URL;
    clients.bookingClient.defaults.baseURL = bookingURL;
    clients.notificationClient.defaults.baseURL = nURL;
    const auth = api('api/auth.js'),
      ride = api('api/rideApi.js'),
      booking = api('api/bookingApi.js'),
      vehicle = api('api/vehicleApi.js'),
      reviews = api('api/reviewApi.js'),
      notifications = api('api/notificationApi.js');
    const driverLogin = await auth.loginUser({
      email: driver.email,
      password
    });
    assert.ok(driverLogin.token);
    setToken(driverLogin.token);
    assert.equal((await auth.getMe()).id, driverId);
    assert.ok(await vehicle.getMyVehicles());
    assert.ok((await vehicle.getDriverVehicleDetails(driverId, vehicleId)).vehicle);
    console.log('PASS real identity login, profile, vehicle list');
    const origin = {
        placeName: 'Colombo',
        latitude: 6.9271,
        longitude: 79.8612
      },
      destination = {
        placeName: 'Moratuwa',
        latitude: 6.7951,
        longitude: 79.9009
      };
    const departureDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const published = await ride.publishRide({
      vehicleId,
      origin,
      destination,
      geometry: {
        type: 'LineString',
        coordinates: [[79.8612, 6.9271], [79.88, 6.86], [79.9009, 6.7951]]
      },
      distanceMeters: 18000,
      durationSeconds: 2500,
      departureDate,
      departureTime: '12:00',
      availableSeats: 3,
      pricePerSeat: 800
    });
    const rideId = String(published.route_id ?? published.routeId);
    assert.ok(rideId && rideId !== 'undefined');
    console.log('PASS actual ride publish');
    const passengerLogin = await auth.loginUser({
      email: passenger.email,
      password
    });
    setToken(passengerLogin.token);
    const results = await ride.searchAvailableRides({
      pickup: origin,
      dropoff: destination,
      departureDate,
      seats: 1,
      maxDistanceMeters: 5000
    });
    const match = results.find(v => String(v.route_id ?? v.routeId ?? v.id) === rideId);
    if (!match) {
      console.log('Search response keys', Object.keys(results[0] || {}));
      throw Error('Published ride not returned');
    }
    console.log('PASS actual ride search');
    const detail = await ride.fetchRideDetails(rideId);
    assert.equal(Number(detail.available_seats ?? detail.availableSeats), 3);
    const originPoint = {
        ...origin,
        name: origin.placeName
      },
      destinationPoint = {
        ...destination,
        name: destination.placeName
      };
    const pickupPoint = {
      name: origin.placeName,
      longitude: match.suggested_pickup.coordinates[0],
      latitude: match.suggested_pickup.coordinates[1]
    };
    const dropoffPoint = {
      name: destination.placeName,
      longitude: match.suggested_dropoff.coordinates[0],
      latitude: match.suggested_dropoff.coordinates[1]
    };
    const booked = await booking.bookRideSeat({
      routeId: rideId,
      seats: 1,
      driver: driverId,
      passengerOrigin: originPoint,
      passengerDestination: destinationPoint,
      pickupPoint,
      dropoffPoint
    });
    assert.equal(booked.status, 'PENDING');
    const bookingId = booked.bookingId;
    assert.ok((await booking.getAllPassengerRequests()).some(v => (v.booking_id ?? v.bookingId) === bookingId));
    assert.equal((await booking.getPassengerBookingById(bookingId)).status, 'PENDING');
    console.log('PASS actual booking and passenger details');
    setToken(driverLogin.token);
    assert.ok((await booking.getIncomingRequests({
      rideId
    })).some(v => v.bookingId === bookingId));
    assert.equal((await booking.getRequestDetails(bookingId)).status, 'PENDING');
    assert.equal((await booking.acceptRequest(bookingId)).status, 'CONFIRMED');
    assert.equal(Number((await ride.fetchRideDetails(rideId)).available_seats), 2);
    console.log('PASS driver acceptance and seat reservation');
    setToken(passengerLogin.token);
    const {
      code
    } = await booking.revealCompletionCode(bookingId);
    assert.match(code, /^\d{6}$/);
    setToken(driverLogin.token);
    assert.equal((await booking.completeBooking(bookingId, code)).status, 'COMPLETED');
    assert.equal(Number((await ride.fetchRideDetails(rideId)).available_seats), 2);
    console.log('PASS OTP trip completion');
    setToken(passengerLogin.token);
    const context = await reviews.getReviewContext(bookingId);
    assert.equal(context.bookingId, bookingId);
    if (context.canReview === undefined) console.log('Review eligibility missing from existing backend response');
    const review = await reviews.createReview({
      bookingId,
      revieweeId: driverId,
      rating: 5,
      comment: 'Integration test'
    });
    assert.ok(review);
    console.log('PASS real review creation');
    setToken(driverLogin.token);
    const driverReview = await reviews.createReview({
      bookingId,
      revieweeId: passengerId,
      rating: 5,
      comment: 'Integration test'
    });
    assert.ok(driverReview);
    setToken(passengerLogin.token);
    const {
      createNotification
    } = await load(n, 'src/services/notificationService.js');
    const {
      getNotificationData
    } = await load(n, 'src/rabbitmq.js');
    const event = {
      eventId: randomBytes(16).toString('hex'),
      eventType: 'booking.completed',
      recipientUserId: passengerId,
      title: 'Trip completed',
      body: 'Trip completed successfully',
      data: {
        bookingId,
        rideId,
        driverId,
        passengerId,
        status: 'COMPLETED',
        requestedSeats: 1
      }
    };
    await createNotification({
      eventId: event.eventId,
      ...getNotificationData(event)
    });
    const feed = await notifications.fetchNotifications();
    assert.equal(feed.notifications.length, 1);
    assert.equal(await notifications.fetchUnreadCount(), 1);
    await notifications.markNotificationAsRead(feed.notifications[0]._id);
    assert.equal(await notifications.fetchUnreadCount(), 0);
    console.log('PASS real notification HTTP and persistence (fixture event, not broker)');
  } finally {
    for (const s of srv.reverse()) await new Promise(resolve => s.close(resolve));
    for (const p of pools) await p.end();
    if (mongoN.connection.name === tmp + '_notifications') await mongoN.connection.dropDatabase();
    await mongoN.disconnect();
    if (mongo.connection.name === tmp) await mongo.connection.dropDatabase();
    await mongo.disconnect();
    if (created) await admin.query('DROP DATABASE "' + tmp + '"');
    await admin.end();
  }
}
main().catch(e => {
  console.error('INTEGRATION FAILURE:', e.message, e.status || '', e.code || '', e.response?.data?.message || '', e.config?.url || '');
  process.exitCode = 1;
});
