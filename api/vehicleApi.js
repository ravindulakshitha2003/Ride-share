import client, { getErrorMessage } from './client';

// Vehicle management and driver details from the identity service.
export async function getMyVehicles() {
  const { data } = await client.get('/api/vehicles/me');
  return data;
}

export async function createVehicle(formData) {
  const { data } = await client.post('/api/vehicles', formData);
  return data;
}

export async function getDriverVehicleDetails(driverID, vehicalID) {
  if (!driverID || !vehicalID) throw new Error('Both driverID and vehicalID are required to fetch details.');
  try {
    const { data } = await client.post('/api/drivers/getDriver&Vehical', {
      driverID: String(driverID).trim(), vehicalID: String(vehicalID).trim(),
    });
    if (!data?.data) throw new Error(data?.message || 'Unable to retrieve driver and vehicle details.');
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
