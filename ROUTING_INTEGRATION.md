# Vehicle routing inside the existing OSM map

Status: frontend implementation paired with the Gamma backend directions endpoint; live server verification required before release.
The base map remains Leaflet/OpenStreetMap. Recorded telemetry stays orange;
the proposed road route from Neshan is green. No provider credential is sent to the browser.

## Required Gamma backend contract

`POST /api/v1/devices/{device_code}/directions/`

Authentication: the existing Gamma Bearer token.
Request:

```json
{"origin": [35.74, 51.42]}
```

Resolve the destination on the server from the latest valid GPS fix of a device
accessible to the caller. Never trust a client-supplied device destination or allow
routing to bypass device ownership checks. Validate numeric coordinate bounds.

A successful response contains decoded **[latitude, longitude]** pairs, metres,
seconds, and the original recording time of the destination telemetry:

```json
{
  "origin": [35.74, 51.42],
  "destination": [35.71657, 51.38528],
  "coordinates": [[35.74, 51.42], [35.72, 51.39], [35.71657, 51.38528]],
  "distance_m": 1500,
  "duration_s": 301,
  "destination_recorded_at": "2026-12-14T09:00:00Z"
}
```

Coordinates in this example illustrate the contract; they are not a real routing result.
Handle unavailable GPS data, no route, authentication/ownership failures, rate limits,
provider timeouts and invalid provider responses with safe errors. Use a short upstream
timeout, bounded responses, per-user throttling and no automatic paid retries.

The server reads `NESHAN_API_KEY` from its environment and sends it only to Neshan.
Restrict the service key to the backend's outgoing public IP. Do not log keys,
provider headers or raw upstream exceptions. Verify the traffic-aware routing service
permission and a real request from the production server before enabling the UI in production.

## Frontend behavior

- GPS is requested only after pressing “مسیر تا خودرو”.
- If GPS is denied/unavailable, “انتخاب مبدأ روی نقشه” lets the user choose a point.
- Choosing a routing origin suspends GEO editing without changing saved/unsaved vertices.
- Display the route, distance, estimated duration, and destination recording time in the same map.
- Warn when the device data is old; the route is to a recorded location, not a live prediction.
- Recalculation is explicit. GPS origins are refreshed; manually selected origins are retained.
- Cancel pending requests and ignore delayed GPS callbacks/responses after close or unmount.
- Reset navigation state when the selected device changes.
- This scope does not include voice guidance, continuous navigation or automatic rerouting.

## Validation and release order

Run lint, type-check, unit tests, production build and the active Playwright suite.
`tests/routing.e2e.cjs` uses mocked Gamma responses and cannot verify live Neshan connectivity.
The paired backend includes tests for ownership isolation, coordinate validation, latest GPS selection,
throttling, timeout/error mapping, polyline decoding and safe credential handling.
Deploy/verify the backend before merging and releasing the frontend. A real route must be checked from the server before production activation.
