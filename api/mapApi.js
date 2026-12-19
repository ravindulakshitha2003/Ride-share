import { mapClient, getErrorMessage } from './client';

// Place search uses the separately configured geocoding service.
export async function searchPlaces(query) {
  try {
    const { data } = await mapClient.get('/api/geocode/search', { params: { q: query } });
    return data.results ?? [];
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
