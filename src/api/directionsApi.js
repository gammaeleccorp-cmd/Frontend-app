import { apiRequest } from "./client";
import { endpoints } from "../config/endpoints";
import { validCenter } from "../utils/geofence.mjs";
import { normalizeDirections } from "../utils/directions.mjs";

export async function getVehicleDirections(deviceCode, origin, signal) {
  if (!deviceCode || !validCenter(origin)) throw new Error("مبدأ یا دستگاه معتبر نیست.");
  // The backend verifies device ownership and resolves its latest GPS position.
  // Provider keys and provider URLs never enter the browser.
  const value = await apiRequest(endpoints.devices.directions(deviceCode), {
    method: "POST", body: { origin }, signal,
  });
  return normalizeDirections(value);
}
